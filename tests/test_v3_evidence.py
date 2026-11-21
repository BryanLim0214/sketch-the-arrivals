"""Tests for v3 additions: arrival sketches, evidence-triggered search, and the new_count rule."""

from __future__ import annotations

import numpy as np
import pytest

from dvs.bus import SHARD_SEARCH_BYTES, SUMMARY_BYTES, ByteBus
from dvs.evidence import EVIDENCE_VARIANTS, EvidenceController
from dvs.policies import ALL_POLICIES, REFRESH_POLICIES
from dvs.sketch import SKETCH_BYTES, SketchCodec, SketchStore


def _unit(rng, n, d=384):
    x = rng.standard_normal((n, d)).astype(np.float32)
    return x / np.linalg.norm(x, axis=1, keepdims=True)


def test_sketch_size_and_estimator_accuracy():
    assert SKETCH_BYTES == 50
    rng = np.random.default_rng(0)
    x = _unit(rng, 500)
    q = _unit(rng, 20)
    # correlated pairs: queries near some vectors
    x[:20] = q + 0.3 * _unit(rng, 20)
    x[:20] /= np.linalg.norm(x[:20], axis=1, keepdims=True)
    codec = SketchCodec()
    signs, corr = codec.encode(x)
    assert signs.dtype == np.int8 and set(np.unique(signs)) <= {-1, 1}
    est = codec.estimate(codec.rotate_queries(q), signs, corr)
    true = q @ x.T
    assert float(np.mean(np.abs(est - true))) < 0.06
    # the planted neighbor is the arg-max estimate for most queries
    assert np.mean(np.argmax(est, axis=1) == np.arange(20)) >= 0.9


def test_sketch_store_per_shard_max_matches_bruteforce():
    rng = np.random.default_rng(1)
    x = _unit(rng, 300)
    q = _unit(rng, 7)
    sids = rng.integers(0, 5, size=300)
    codec = SketchCodec()
    store = SketchStore(num_shards=6, codec=codec)
    s1, c1 = codec.encode(x[:150])
    s2, c2 = codec.encode(x[150:])
    store.add(s1, c1, sids[:150], epoch=0)
    store.add(s2, c2, sids[150:], epoch=1)
    got = store.per_shard_max_estimates(q, chunk=64)
    est = codec.estimate(codec.rotate_queries(q), *codec.encode(x))
    for s in range(6):
        mask = sids == s
        if mask.any():
            np.testing.assert_allclose(got[:, s], est[:, mask].max(axis=1), atol=1e-4)
        else:
            assert np.all(np.isneginf(got[:, s]))


class _FakeCoordinator:
    def __init__(self):
        self.pushed_ids = np.empty(0, dtype=np.int64)
        self.pushed_vectors = np.empty((0, 384), dtype=np.float32)


@pytest.mark.parametrize("policy", ["sketch_search", "sketch_search_f25", "sketch_search_f75"])
@pytest.mark.parametrize("budget_summaries", [2, 4, 8])
def test_evidence_budget_split_never_exceeds_budget(policy, budget_summaries):
    rng = np.random.default_rng(2)
    budget = budget_summaries * SUMMARY_BYTES
    ctl = EvidenceController(policy=policy, budget_bytes=budget, num_shards=32, m=2)
    bus = ByteBus(num_shards=32, num_epochs=3)
    for epoch in range(3):
        x = _unit(rng, 1055)
        ctl.record_new_arrivals(x, np.arange(epoch * 2000, epoch * 2000 + 1055), rng.integers(0, 32, 1055))
        n_sent, spent = ctl.step_epoch(epoch=epoch, coordinator=_FakeCoordinator(), bus=bus)
        assert spent == n_sent * SKETCH_BYTES
        assert spent <= EVIDENCE_VARIANTS[policy].payload_frac * budget
        assert spent + ctl.allowed * SHARD_SEARCH_BYTES <= budget
        assert bus.epoch_budget_bytes(epoch) == spent
        # newest arrivals are sketched first: buffer keeps only the oldest
        assert len(ctl._buffer) == (epoch + 1) * 1055 - ctl.store.size


def test_decide_is_causal_and_respects_threshold_and_allowance():
    ctl = EvidenceController(policy="sketch_search", budget_bytes=4 * SUMMARY_BYTES, num_shards=4, m=2)
    ctl.allowed, ctl.used, ctl.theta = 1, 0, 0.0
    searched = np.array([True, True, False, False])
    # below threshold: nothing granted, margins still recorded for the next epoch's threshold
    assert ctl.decide(0, np.array([0.5, 0.5, -0.2, -0.1], dtype=np.float32), searched) == []
    # best unsearched shard above threshold is chosen; allowance then exhausted
    assert ctl.decide(1, np.array([0.9, 0.9, 0.1, 0.3], dtype=np.float32), searched) == [3]
    assert ctl.decide(2, np.array([0.9, 0.9, 0.5, 0.6], dtype=np.float32), searched) == []
    ctl.finish_epoch()
    assert len(ctl._prev_margins) == 6  # two candidates per query recorded


def test_new_count_registered_as_refresh_rule():
    assert "new_count" in REFRESH_POLICIES
    for p in EVIDENCE_VARIANTS:
        assert p in ALL_POLICIES
