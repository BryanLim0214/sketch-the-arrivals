"""Pilot-only variant selection for v3 (seeds 40-41; never reads evaluation seeds 42-46).

Rule (fixed before reading the pass-3 pilot results): for each sketch variant, compute in every
pilot condition the gap between its mean recent recall@10 and the best budgeted baseline's mean
(budgeted baselines: data_change, new_count, extra_search_online, push_vectors, exemplar_search).
Pick the variant with the largest worst-case (minimum) gap over all 14 conditions; break ties
within 0.25 pp by the larger mean gap. Also report each variant's worst overall-recall gap.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from quick_table import load  # noqa: E402

BASELINES = ["data_change", "new_count", "extra_search_online", "push_vectors", "exemplar_search"]


def main() -> None:
    d = load("results/pilot_v3")
    d = d[d.seed.isin([40, 41])]
    m = d.groupby(["exp", "stream", "B", "Q", "policy"])[["recent", "overall"]].mean().reset_index()
    rows = []
    for key, g in m.groupby(["exp", "stream", "B", "Q"]):
        g = g.set_index("policy")
        base = g.loc[[p for p in BASELINES if p in g.index]]
        best_rec = base.recent.max()
        best_ov = base.overall.max()
        for p in g.index:
            if p.startswith("sketch_search"):
                rows.append({"cond": key, "variant": p, "rec_gap": g.loc[p, "recent"] - best_rec,
                             "ov_gap": g.loc[p, "overall"] - best_ov})
    r = pd.DataFrame(rows)
    n_cond = r.cond.nunique()
    agg = r.groupby("variant").agg(n=("rec_gap", "size"), worst=("rec_gap", "min"), mean=("rec_gap", "mean"),
                                    worst_overall=("ov_gap", "min")).reset_index()
    agg = agg[agg.n == n_cond].sort_values(["worst", "mean"], ascending=False)
    pd.set_option("display.width", 200)
    print(f"{n_cond} pilot conditions")
    print(agg.round(2).to_string(index=False))
    top = agg.iloc[0]
    near = agg[agg.worst >= top.worst - 0.25].sort_values("mean", ascending=False)
    print("\nSELECTED:", near.iloc[0].variant)
    piv = r.pivot_table(index="cond", columns="variant", values="rec_gap")
    print(piv.round(1).to_string())


if __name__ == "__main__":
    main()
