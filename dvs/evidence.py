"""Evidence-triggered shard search (new in v3).

A budgeted maintenance method that splits the per-epoch budget B into two parts:

1. *Arrival evidence* (at most a fraction `payload_frac` of B): shards send compact evidence about
   their newest unsent vectors to the coordinator, newest first.
   - payload "sketch": a 50-byte 1-bit RaBitQ-style code per vector (dvs/sketch.py). The
     coordinator learns only "shard s holds a vector with estimated similarity est<q, x>".
   - payload "vector": the full 1,544-byte vector + ID (same message as push_vectors). The vector
     is then also a result candidate, as in push_vectors.
2. *Evidence-triggered extra searches* (the rest of B, 1,656 bytes each): after a query's base
   top-m search, the coordinator knows the query's current 10th-best score tau_q. For every
   unsearched shard s it computes the evidence margin
        ev(q, s) = max_{x in evidence(s)} est<q, x> - tau_q,
   and searches the unsearched shards with the largest margins, provided the margin clears an
   online threshold theta_e and budget remains. theta_e is the n_e-th largest margin among the
   previous epoch's queries (n_e = extra searches the remaining budget allows), so decisions never
   look at current or future queries (same causal rule as extra_search_online). Epoch 0 uses
   theta_0 = 0, i.e. search only when an arrival is estimated to beat the current 10th result.

The coordinator never needs ground truth: margins come from the sketches and the shard results.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np

from dvs.bus import DIM, PUSH_VECTOR_BYTES, SHARD_SEARCH_BYTES, ByteBus
from dvs.sketch import SKETCH_BYTES, SketchCodec, SketchStore


@dataclass(frozen=True)
class EvidenceVariant:
    payload: str = "sketch"  # "sketch" or "vector"
    payload_frac: float = 0.5  # max share of B spent on arrival evidence
    max_extra_per_query: int = 2
    theta0: float = 0.0


EVIDENCE_VARIANTS: Dict[str, EvidenceVariant] = {
    # Primary method: 1-bit sketches with at most half the budget.
    "sketch_search": EvidenceVariant(payload="sketch", payload_frac=0.5),
    "sketch_search_f25": EvidenceVariant(payload="sketch", payload_frac=0.25),
    "sketch_search_f75": EvidenceVariant(payload="sketch", payload_frac=0.75),
    "sketch_search_x1": EvidenceVariant(payload="sketch", payload_frac=0.5, max_extra_per_query=1),
    "sketch_search_x4": EvidenceVariant(payload="sketch", payload_frac=0.5, max_extra_per_query=4),
    # Ablation: full pushed vectors double as results and as evidence.
    "exemplar_search": EvidenceVariant(payload="vector", payload_frac=0.5),
}


def payload_bytes(variant: EvidenceVariant) -> int:
    return SKETCH_BYTES if variant.payload == "sketch" else PUSH_VECTOR_BYTES


class EvidenceController:
    """Per-run state for an evidence-triggered search policy."""

    def __init__(self, policy: str, budget_bytes: int, num_shards: int, m: int) -> None:
        if policy not in EVIDENCE_VARIANTS:
            raise ValueError(f"Unknown evidence policy {policy}")
        self.policy = policy
        self.variant = EVIDENCE_VARIANTS[policy]
        self.budget_bytes = int(budget_bytes)
        self.num_shards = int(num_shards)
        self.m = int(m)
        self.codec = SketchCodec()
        self.store = SketchStore(num_shards=self.num_shards, codec=self.codec)
        # Unsent arrivals in arrival order: (doc_id, shard_id, vector)
        self._buffer: List[Tuple[int, int, np.ndarray]] = []
        # Exemplar (vector payload) shard labels, aligned with coordinator pushed vectors
        self.exemplar_shards: List[int] = []
        self._prev_margins: Optional[np.ndarray] = None
        self._cur_margins: List[float] = []
        self.theta: float = float(self.variant.theta0)
        self.allowed: int = 0
        self.used: int = 0
        # Diagnostics
        self.epoch_payload_sent: int = 0
        self.epoch_payload_bytes: int = 0
        self.epoch_extra_hits: int = 0
        self.extra_shards_per_query: Dict[int, List[int]] = {}

    # ---------------------------------------------------------------- arrivals
    def record_new_arrivals(self, vectors: np.ndarray, doc_ids: np.ndarray, shard_ids: np.ndarray) -> None:
        for v, did, sid in zip(vectors, doc_ids, shard_ids):
            self._buffer.append((int(did), int(sid), np.ascontiguousarray(v, dtype=np.float32)))

    # ---------------------------------------------------------------- per-epoch maintenance
    def step_epoch(self, epoch: int, coordinator, bus: ByteBus) -> Tuple[int, int]:
        """Send arrival evidence and set this epoch's extra-search allowance and threshold.

        Returns (num_payload_items_sent, payload_bytes_spent).
        """
        per_item = payload_bytes(self.variant)
        cap_bytes = int(np.floor(self.variant.payload_frac * self.budget_bytes))
        n_send = min(len(self._buffer), cap_bytes // per_item)
        picked = [self._buffer.pop() for _ in range(n_send)]  # newest first
        spent = 0
        if picked:
            ids = np.array([p[0] for p in picked], dtype=np.int64)
            sids = np.array([p[1] for p in picked], dtype=np.int64)
            vecs = np.vstack([p[2] for p in picked]).astype(np.float32)
            if self.variant.payload == "sketch":
                signs, corr = self.codec.encode(vecs)  # computed at the shards
                self.store.add(signs, corr, sids, epoch)
                for s_id in np.unique(sids):
                    cnt = int(np.sum(sids == s_id))
                    bus.log(
                        epoch=epoch,
                        category="arrival_sketch",
                        num_bytes=cnt * SKETCH_BYTES,
                        src=f"shard_{int(s_id)}",
                        dst="coordinator",
                        charged_to_budget=True,
                    )
                spent = n_send * SKETCH_BYTES
            else:
                before = len(coordinator.pushed_ids)
                coordinator.receive_pushed_vectors(epoch=epoch, vectors=vecs, doc_ids=ids, shard_ids=sids)
                after = len(coordinator.pushed_ids)
                # receive_pushed_vectors keeps unseen IDs in order; record their shard labels
                kept = after - before
                if kept == n_send:
                    self.exemplar_shards.extend(int(s) for s in sids)
                else:  # pragma: no cover - duplicates never occur in the stream
                    id_to_sid = {int(i): int(s) for i, s in zip(ids, sids)}
                    for did in coordinator.pushed_ids[before:after]:
                        self.exemplar_shards.append(id_to_sid[int(did)])
                spent = n_send * PUSH_VECTOR_BYTES
        self.epoch_payload_sent = n_send
        self.epoch_payload_bytes = spent

        remaining = self.budget_bytes - spent
        self.allowed = max(0, remaining // SHARD_SEARCH_BYTES)
        self.used = 0
        self.epoch_extra_hits = 0
        self.extra_shards_per_query = {}
        self._cur_margins = []
        if self.allowed <= 0:
            self.theta = float("inf")
        elif self._prev_margins is not None and len(self._prev_margins) > 0:
            srt = np.sort(self._prev_margins)[::-1]
            idx = min(self.allowed, len(srt)) - 1
            self.theta = float(srt[idx]) if self.allowed <= len(srt) else -float("inf")
        else:
            self.theta = float(self.variant.theta0)
        return n_send, spent

    # ---------------------------------------------------------------- evidence
    def evidence_matrix(self, queries: np.ndarray, coordinator) -> np.ndarray:
        """(Q, S) max evidence similarity per shard (-inf when a shard has no evidence)."""
        if self.variant.payload == "sketch":
            return self.store.per_shard_max_estimates(queries)
        q = np.ascontiguousarray(queries, dtype=np.float32)
        out = np.full((q.shape[0], self.num_shards), -np.inf, dtype=np.float32)
        p_vecs = coordinator.pushed_vectors
        if len(p_vecs) == 0:
            return out
        labels = np.asarray(self.exemplar_shards, dtype=np.int64)
        scores = q @ p_vecs.T
        for s_id in np.unique(labels):
            out[:, s_id] = np.max(scores[:, labels == s_id], axis=1)
        return out

    def decide(self, q_idx: int, margins_row: np.ndarray, searched_row: np.ndarray) -> List[int]:
        """Choose extra shards for one query given its evidence margins (causal, sequential)."""
        cand = np.where(~searched_row & np.isfinite(margins_row))[0]
        if len(cand) == 0:
            return []
        order = cand[np.argsort(-margins_row[cand], kind="mergesort")]
        top = order[: self.variant.max_extra_per_query]
        self._cur_margins.extend(float(margins_row[s]) for s in top)
        chosen: List[int] = []
        for s in top:
            if self.used >= self.allowed:
                break
            if margins_row[s] >= self.theta:
                chosen.append(int(s))
                self.used += 1
        if chosen:
            self.extra_shards_per_query[int(q_idx)] = chosen
        return chosen

    def finish_epoch(self) -> None:
        self._prev_margins = np.asarray(self._cur_margins, dtype=np.float64)
