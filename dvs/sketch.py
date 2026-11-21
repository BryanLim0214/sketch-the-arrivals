"""One-bit arrival sketches for coordinator-side evidence about where new vectors live.

Each shard encodes every newly inserted vector x as a 1-bit code of a shared random rotation
(RaBitQ-style): b = sign(R x) packed into D/8 = 48 bytes, plus a 2-byte float16 correction
factor <x, x_hat> with x_hat = R^T sign(R x) / sqrt(D). The rotation R is generated from a fixed
shared seed, so it costs no network bytes. The coordinator never receives the vector or its
document ID; it only learns that shard s holds a vector whose estimated similarity to the query is

    est<q, x> = <R q, sign(R x)> / (sqrt(D) * <x, x_hat>),

an unbiased-style estimator with error O(1/sqrt(D)) (Gao & Long, SIGMOD 2024).

Sketch wire size: SKETCH_BYTES = 48 + 2 = 50 bytes per vector (shard ID and epoch are implied by
the sender and the epoch of the message).
"""

from __future__ import annotations

from typing import List, Optional, Tuple

import numpy as np

from dvs.bus import DIM

SKETCH_CODE_BYTES: int = DIM // 8  # 48
SKETCH_CORR_BYTES: int = 2  # float16 correction factor
SKETCH_BYTES: int = SKETCH_CODE_BYTES + SKETCH_CORR_BYTES  # 50
SKETCH_ROTATION_SEED: int = 20261121


def make_rotation(dim: int = DIM, seed: int = SKETCH_ROTATION_SEED) -> np.ndarray:
    """Return a deterministic random orthogonal matrix of shape (dim, dim)."""
    rng = np.random.default_rng(int(seed))
    g = rng.standard_normal((dim, dim))
    q, r = np.linalg.qr(g)
    q = q * np.sign(np.diag(r))[None, :]
    return np.ascontiguousarray(q.astype(np.float32))


class SketchCodec:
    """Encode vectors to 1-bit rotated sign codes and estimate inner products from them."""

    def __init__(self, dim: int = DIM, seed: int = SKETCH_ROTATION_SEED) -> None:
        self.dim = int(dim)
        self.rotation = make_rotation(self.dim, seed)
        self.inv_sqrt_d = np.float32(1.0 / np.sqrt(self.dim))

    def encode(self, vectors: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """Return (signs int8 of shape (N, D) in {-1, +1}, corr float16 of shape (N,))."""
        x = np.ascontiguousarray(vectors, dtype=np.float32)
        if len(x) == 0:
            return np.empty((0, self.dim), dtype=np.int8), np.empty(0, dtype=np.float16)
        y = x @ self.rotation.T
        signs = np.where(y >= 0.0, 1, -1).astype(np.int8)
        corr = (np.sum(np.abs(y), axis=1) * self.inv_sqrt_d).astype(np.float16)
        return signs, corr

    def rotate_queries(self, queries: np.ndarray) -> np.ndarray:
        q = np.ascontiguousarray(queries, dtype=np.float32)
        if q.ndim == 1:
            q = q.reshape(1, -1)
        return np.ascontiguousarray(q @ self.rotation.T, dtype=np.float32)

    def estimate(self, rotated_queries: np.ndarray, signs: np.ndarray, corr: np.ndarray) -> np.ndarray:
        """Estimated inner products of shape (Q, N)."""
        if signs.shape[0] == 0:
            return np.empty((rotated_queries.shape[0], 0), dtype=np.float32)
        dots = rotated_queries @ signs.astype(np.float32).T
        denom = np.maximum(corr.astype(np.float32), 1e-3) / self.inv_sqrt_d
        return (dots / denom[None, :]).astype(np.float32)


class SketchStore:
    """Coordinator-side store of arrival sketches grouped by shard."""

    def __init__(self, num_shards: int, codec: SketchCodec) -> None:
        self.num_shards = int(num_shards)
        self.codec = codec
        self._signs: List[np.ndarray] = []
        self._corr: List[np.ndarray] = []
        self._shards: List[np.ndarray] = []
        self._epochs: List[np.ndarray] = []
        self._cache: Optional[Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]] = None

    def add(self, signs: np.ndarray, corr: np.ndarray, shard_ids: np.ndarray, epoch: int) -> None:
        if len(signs) == 0:
            return
        self._signs.append(np.ascontiguousarray(signs, dtype=np.int8))
        self._corr.append(np.ascontiguousarray(corr, dtype=np.float16))
        self._shards.append(np.asarray(shard_ids, dtype=np.int64))
        self._epochs.append(np.full(len(signs), int(epoch), dtype=np.int64))
        self._cache = None

    @property
    def size(self) -> int:
        return int(sum(len(s) for s in self._shards))

    def arrays(self) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        if self._cache is None:
            if not self._signs:
                self._cache = (
                    np.empty((0, self.codec.dim), dtype=np.int8),
                    np.empty(0, dtype=np.float16),
                    np.empty(0, dtype=np.int64),
                    np.empty(0, dtype=np.int64),
                )
            else:
                signs = np.vstack(self._signs)
                corr = np.concatenate(self._corr)
                shards = np.concatenate(self._shards)
                epochs = np.concatenate(self._epochs)
                order = np.argsort(shards, kind="mergesort")
                self._cache = (
                    np.ascontiguousarray(signs[order]),
                    corr[order],
                    shards[order],
                    epochs[order],
                )
        return self._cache

    def per_shard_max_estimates(self, queries: np.ndarray, chunk: int = 8192) -> np.ndarray:
        """Return (Q, S) matrix of max estimated similarity over each shard's sketches (-inf if none)."""
        q_rot = self.codec.rotate_queries(queries)
        num_q = q_rot.shape[0]
        out = np.full((num_q, self.num_shards), -np.inf, dtype=np.float32)
        signs, corr, shards, _ = self.arrays()
        n = len(shards)
        if n == 0:
            return out
        for start in range(0, n, chunk):
            stop = min(n, start + chunk)
            est = self.codec.estimate(q_rot, signs[start:stop], corr[start:stop])
            sh = shards[start:stop]
            # shards are sorted, so reduce over contiguous runs
            boundaries = np.flatnonzero(np.diff(sh)) + 1
            starts = np.concatenate(([0], boundaries))
            run_max = np.maximum.reduceat(est, starts, axis=1)
            run_sids = sh[starts]
            out[:, run_sids] = np.maximum(out[:, run_sids], run_max)
        return out
