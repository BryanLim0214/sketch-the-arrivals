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

Hybrid variants (sketch-guided refresh) may also spend part of the non-sketch budget on whole
summary refreshes, decided at the coordinator from sketches and last epoch's queries only.

The coordinator never needs ground truth: margins come from the sketches and the shard results.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple

import faiss
import numpy as np

from dvs.bus import DIM, PUSH_VECTOR_BYTES, SHARD_SEARCH_BYTES, SUMMARY_BYTES, ByteBus
from dvs.sketch import SKETCH_BYTES, SketchCodec, SketchStore

REFRESH_REQUEST_BYTES: int = 8  # coordinator -> shard "send your summary" (charged to B)


@dataclass(frozen=True)
class EvidenceVariant:
    payload: str = "sketch"  # "sketch" or "vector"
    payload_frac: float = 0.5  # max share of B spent on arrival evidence
    max_extra_per_query: int = 2
    theta0: float = 0.0
    # Sketch-guided refresh: refresh shard s when the coordinator, from sketches alone, predicts
    # that a refreshed summary would route at least gain * (24,576 + 8) / 1,656 of last epoch's
    # queries to s by base routing (each would otherwise need an extra search). 0 disables.
    auto_refresh_gain: float = 0.0
    # Always refresh the k shards with the most unrefreshed vectors (simple hybrid ablation).
    fixed_refresh: int = 0
    # If True, a query counts toward a shard's refresh benefit only if one of the shard's recent
    # sketches is estimated to beat the query's tau_q; if False, the lift test alone decides.
    auto_require_evidence: bool = True
    # Control without sketches (payload_frac = 0): trigger extra searches by the routing-score gap
    # to the (m+1)-th shard, as online extra search does, through the same threshold machinery.
    gap_trigger: bool = False


EVIDENCE_VARIANTS: Dict[str, EvidenceVariant] = {
    # First design: 1-bit sketches with at most half the budget.
    "sketch_search": EvidenceVariant(payload="sketch", payload_frac=0.5),
    "sketch_search_f25": EvidenceVariant(payload="sketch", payload_frac=0.25),
    "sketch_search_f75": EvidenceVariant(payload="sketch", payload_frac=0.75),
    "sketch_search_x1": EvidenceVariant(payload="sketch", payload_frac=0.5, max_extra_per_query=1),
    "sketch_search_x4": EvidenceVariant(payload="sketch", payload_frac=0.5, max_extra_per_query=4),
    # Added after the first M3 pilot (seeds 40-41) showed smaller sketch shares doing better.
    "sketch_search_f10": EvidenceVariant(payload="sketch", payload_frac=0.10),
    "sketch_search_f15": EvidenceVariant(payload="sketch", payload_frac=0.15),
    "sketch_search_f25_x1": EvidenceVariant(payload="sketch", payload_frac=0.25, max_extra_per_query=1),
    # Added after the M2 pilot showed one refresh beating extra searches for single-shard topics.
    "sketch_search_auto": EvidenceVariant(payload="sketch", payload_frac=0.25, auto_refresh_gain=1.0),
    "sketch_search_auto_g05": EvidenceVariant(payload="sketch", payload_frac=0.25, auto_refresh_gain=0.5),
    "sketch_search_nc1": EvidenceVariant(payload="sketch", payload_frac=0.25, fixed_refresh=1),
    # Added after the second M2 pilot: the evidence requirement starves the refresh test when few
    # arrivals are sketched, so these variants use the lift test alone.
    "sketch_search_auto2": EvidenceVariant(
        payload="sketch", payload_frac=0.25, auto_refresh_gain=1.0, auto_require_evidence=False
    ),
    "sketch_search_auto2_g05": EvidenceVariant(
        payload="sketch", payload_frac=0.25, auto_refresh_gain=0.5, auto_require_evidence=False
    ),
    # Added after the third M2 pilot: a refreshed summary keeps routing correctly for many epochs,
    # so its cost is amortized over a horizon H (gain = 1/H): H = 4 and H = 10.
    "sketch_search_auto2_g025": EvidenceVariant(
        payload="sketch", payload_frac=0.25, auto_refresh_gain=0.25, auto_require_evidence=False
    ),
    "sketch_search_auto2_g010": EvidenceVariant(
        payload="sketch", payload_frac=0.25, auto_refresh_gain=0.10, auto_require_evidence=False
    ),
    "sketch_search_auto2_g025_x1": EvidenceVariant(
        payload="sketch", payload_frac=0.25, auto_refresh_gain=0.25, auto_require_evidence=False,
        max_extra_per_query=1,
    ),
    "sketch_search_auto2_x1": EvidenceVariant(
        payload="sketch", payload_frac=0.25, auto_refresh_gain=1.0, auto_require_evidence=False,
        max_extra_per_query=1,
    ),
    # Post hoc controls (added after the evaluation runs, at a reviewer's request): the same
    # one-refresh-per-epoch hybrid and the same causal threshold, but with gap-triggered extra
    # searches and no sketches; gap_search (no refresh) should reproduce online extra search.
    "gap_search": EvidenceVariant(payload="sketch", payload_frac=0.0, max_extra_per_query=1,
                                  theta0=-float("inf"), gap_trigger=True),
    "gap_search_nc1": EvidenceVariant(payload="sketch", payload_frac=0.0, max_extra_per_query=1,
                                      theta0=-float("inf"), gap_trigger=True, fixed_refresh=1),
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
        # Last epoch's queries for the sketch-guided refresh decision (coordinator-side state)
        self._cur_q: List[np.ndarray] = []
        self._cur_tau: List[float] = []
        self._cur_mth: List[float] = []
        self._cur_topm: List[np.ndarray] = []
        self._prev_q: Optional[Dict[str, np.ndarray]] = None
        self.epoch_refreshed: List[int] = []
        self.epoch_refresh_benefit: Dict[int, float] = {}

    # ---------------------------------------------------------------- arrivals
    def record_new_arrivals(self, vectors: np.ndarray, doc_ids: np.ndarray, shard_ids: np.ndarray) -> None:
        for v, did, sid in zip(vectors, doc_ids, shard_ids):
            self._buffer.append((int(did), int(sid), np.ascontiguousarray(v, dtype=np.float32)))

    # ---------------------------------------------------------------- per-epoch maintenance
    def step_epoch(
        self, epoch: int, coordinator, bus: ByteBus, shards: Optional[Sequence] = None
    ) -> Tuple[int, int]:
        """Send arrival evidence, optionally refresh summaries, and set the extra-search allowance.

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

        # Refresh decisions (hybrid variants only), funded from the non-sketch share of B.
        self.epoch_refreshed = []
        self.epoch_refresh_benefit = {}
        v = self.variant
        if shards is not None and (v.fixed_refresh > 0 or v.auto_refresh_gain > 0):
            unit = SUMMARY_BYTES + REFRESH_REQUEST_BYTES
            max_refresh = int((self.budget_bytes - spent) // unit)
            chosen: List[int] = []
            if v.fixed_refresh > 0:
                order = sorted(range(self.num_shards), key=lambda i: (-shards[i].num_new_vectors, i))
                chosen = [i for i in order if shards[i].num_new_vectors > 0][: min(v.fixed_refresh, max_refresh)]
            elif max_refresh > 0:
                benefit = self._predict_refresh_benefit(epoch, coordinator)
                self.epoch_refresh_benefit = benefit
                need = v.auto_refresh_gain * unit / SHARD_SEARCH_BYTES
                ranked = sorted(benefit.items(), key=lambda kv: (-kv[1], kv[0]))
                chosen = [sid for sid, b in ranked if b >= need][:max_refresh]
            for sid in chosen:
                bus.log(
                    epoch=epoch,
                    category="refresh_request",
                    num_bytes=REFRESH_REQUEST_BYTES,
                    src="coordinator",
                    dst=f"shard_{sid}",
                    charged_to_budget=True,
                )
                shards[sid].update_candidate_summary(epoch)
                coordinator.receive_summary(epoch=epoch, shard=shards[sid])
                spent += unit
                self.epoch_refreshed.append(int(sid))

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
        return n_send, self.epoch_payload_bytes

    # ---------------------------------------------------------------- sketch-guided refresh
    def _predict_refresh_benefit(self, epoch: int, coordinator) -> Dict[int, float]:
        """Predict, per shard, how many queries a refresh would pull onto it by base routing.

        Uses only coordinator state: last epoch's query vectors with their 10th-best score tau_q,
        m-th routed shard score, and routed shards; and the sketches received this epoch and last.
        For shard s, a query counts if (i) s was not routed, (ii) a recent sketch of s is estimated
        to beat tau_q, and (iii) s would be lifted into the top m by a summary that adds centers of
        s's recent arrivals, approximated from the sketches (x_hat / alpha, then spherical k-means).
        """
        out: Dict[int, float] = {}
        if self._prev_q is None or len(self._prev_q["q"]) == 0:
            return out
        signs, corr, sk_shards, sk_epochs = self.store.arrays()
        recent = sk_epochs >= int(epoch) - 1
        if not np.any(recent):
            return out
        P = self._prev_q["q"]
        tau = self._prev_q["tau"]
        mth = self._prev_q["mth"]
        topm = self._prev_q["topm"]
        q_rot = self.codec.rotate_queries(P)
        rot = self.codec.rotation
        inv = float(self.codec.inv_sqrt_d)
        for sid in np.unique(sk_shards[recent]):
            mask = recent & (sk_shards == sid)
            n_s = int(mask.sum())
            if n_s < 20:
                continue
            not_routed = ~np.any(topm == sid, axis=1)
            if self.variant.auto_require_evidence:
                est = self.codec.estimate(q_rot, signs[mask], corr[mask]).max(axis=1)
                cand = not_routed & (est >= tau)
            else:
                cand = not_routed
            if not np.any(cand):
                continue
            # Decode sketches: x_hat = R^T b / sqrt(D) has <x, x_hat> = alpha, so x_hat / alpha is
            # centred on x; spherical k-means on the decoded arrivals approximates new centers.
            dec = (signs[mask].astype(np.float32) @ rot) * inv
            dec /= np.maximum(corr[mask].astype(np.float32), 1e-3)[:, None]
            k = max(1, min(4, n_s // 25))
            km = faiss.Kmeans(
                d=DIM, k=k, niter=10, seed=1234 + int(sid), spherical=True, verbose=False,
                min_points_per_centroid=1, max_points_per_centroid=100000,
            )
            km.train(np.ascontiguousarray(dec, dtype=np.float32))
            cent = np.ascontiguousarray(km.centroids, dtype=np.float32)
            cent /= np.maximum(np.linalg.norm(cent, axis=1, keepdims=True), 1e-6)
            pub = coordinator.published_summaries[int(sid)].query_scores(P[cand])
            new_score = np.maximum(pub, (P[cand] @ cent.T).max(axis=1))
            lifted = int(np.sum(new_score > mth[cand]))
            if lifted > 0:
                out[int(sid)] = float(lifted)
        return out

    def record_query(self, q_vec: np.ndarray, tau: float, mth: float, topm_row: np.ndarray) -> None:
        if self.variant.auto_refresh_gain <= 0:
            return
        self._cur_q.append(np.asarray(q_vec, dtype=np.float32))
        self._cur_tau.append(float(tau))
        self._cur_mth.append(float(mth))
        self._cur_topm.append(np.asarray(topm_row, dtype=np.int64))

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
        if self._cur_q:
            self._prev_q = {
                "q": np.vstack(self._cur_q).astype(np.float32),
                "tau": np.asarray(self._cur_tau, dtype=np.float32),
                "mth": np.asarray(self._cur_mth, dtype=np.float32),
                "topm": np.vstack(self._cur_topm).astype(np.int64),
            }
        self._cur_q, self._cur_tau, self._cur_mth, self._cur_topm = [], [], [], []
