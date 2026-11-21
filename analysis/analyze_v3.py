"""v3 analysis: arrival-sketch search vs all stored baselines on the main seeds.

Loads per-query outputs (queries.npz) from the stored main runs (analysis_root/main/*) and from the
new v3 runs, then reports per-condition means and paired hierarchical bootstrap gaps (queries within
seeds, then seeds; same estimator as analysis/analyze.py) for the primary method against every
baseline and against the best equal-byte baseline of each condition.

Usage:
    python analysis/analyze_v3.py --roots <dir> [<dir> ...] --out <out_dir> [--primary sketch_search_f75]
"""

from __future__ import annotations

import argparse
import glob
import json
import sys
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from analyze import paired_hierarchical_bootstrap_ci  # noqa: E402

EXP_OF_PLACEMENT = {"nearest_initial": "M1", "time_segment": "M2", "time_segment_g": "M3"}
REFRESH = ["round_robin", "data_change", "recovered_neighbor", "ql", "ss", "new_count"]
ALTERNATIVES = ["extra_search", "extra_search_online", "push_vectors", "exemplar_search"]
REFERENCES = ["never_refresh", "always_fresh", "oracle_routing", "all_shards"]
SEEDS = (42, 43, 44, 45, 46)


def load_runs(roots: List[str]) -> Dict[Tuple, Dict[int, Dict]]:
    idx: Dict[Tuple, Dict[int, Dict]] = {}
    for root in roots:
        for f in glob.glob(str(Path(root) / "**" / "summary.json"), recursive=True):
            run_dir = Path(f).parent
            qz = run_dir / "queries.npz"
            if not qz.exists():
                continue
            s = json.load(open(f, encoding="utf-8"))
            if s.get("charge_dc_scores_to_budget") or s.get("charge_setup_to_budget"):
                continue
            if s.get("starvation_cap_mode", "arithmetic") != "arithmetic":
                continue
            if int(s["seed"]) not in SEEDS:
                continue
            key = (
                EXP_OF_PLACEMENT[s["placement_mode"]],
                s["stream_mode"],
                int(s["budget_summaries"]),
                int(s["queries_per_epoch"]),
                s["policy"],
            )
            seed = int(s["seed"])
            if seed in idx.get(key, {}):
                continue  # first root wins (stored runs listed first)
            with np.load(qz) as z:
                rec = z["recent_recall_at_10"].astype(np.float64)
                ov = z["recall_at_10"].astype(np.float64)
            idx.setdefault(key, {})[seed] = {"recent": rec, "overall": ov, "summary": s, "dir": str(run_dir)}
    return idx


def cond_table(idx) -> pd.DataFrame:
    rows = []
    for (exp, stream, b, q, pol), runs in idx.items():
        if set(runs) != set(SEEDS):
            continue
        rec = np.concatenate([runs[s]["recent"] for s in SEEDS])
        ov = np.concatenate([runs[s]["overall"] for s in SEEDS])
        sm = [runs[s]["summary"] for s in SEEDS]
        ne = sm[0]["num_epochs"]
        rows.append(
            {
                "exp": exp,
                "stream": stream,
                "B": b,
                "Q": q,
                "policy": pol,
                "recent": float(np.nanmean(rec)),
                "overall": float(np.mean(ov)),
                "recent_seed_sd": float(np.std([np.nanmean(runs[s]["recent"]) for s in SEEDS], ddof=1)),
                "budget_bytes_per_epoch": float(np.mean([x["total_budget_bytes_spent"] for x in sm]) / ne),
                "extra_per_epoch": float(np.mean([x["total_extra_searches"] for x in sm]) / ne),
                "sketches_per_epoch": float(np.mean([x.get("total_sketches_sent", 0) for x in sm]) / ne),
                "pushed_per_epoch": float(np.mean([x["total_pushed_vectors"] for x in sm]) / ne),
                "summaries_per_epoch": float(np.mean([x["total_summaries_refreshed"] for x in sm]) / ne),
                "cpu_method_s": float(np.mean([x["cpu_total_s"] for x in sm])),
                "cpu_query_s": float(np.mean([x["cpu_query_s_total"] for x in sm])),
            }
        )
    return pd.DataFrame(rows).sort_values(["exp", "stream", "B", "Q", "policy"]).reset_index(drop=True)


def gap(idx, key_a, key_b) -> Dict[str, float]:
    ra, rb = idx[key_a], idx[key_b]
    rec = paired_hierarchical_bootstrap_ci(
        {s: ra[s]["recent"] for s in SEEDS}, {s: rb[s]["recent"] for s in SEEDS}, seed=42, check_nan_mask=True
    )
    ov = paired_hierarchical_bootstrap_ci(
        {s: ra[s]["overall"] for s in SEEDS}, {s: rb[s]["overall"] for s in SEEDS}, seed=42, check_nan_mask=False
    )
    per_seed = [
        float(np.nanmean(ra[s]["recent"]) - np.nanmean(rb[s]["recent"])) for s in SEEDS
    ]
    return {
        "recent_gap": 100 * rec["mean_diff"],
        "recent_lo": 100 * rec["ci_low"],
        "recent_hi": 100 * rec["ci_high"],
        "recent_t_lo": 100 * rec["t_ci_low"],
        "recent_t_hi": 100 * rec["t_ci_high"],
        "recent_min_seed_gap": 100 * min(per_seed),
        "recent_pos_seeds": int(sum(g > 0 for g in per_seed)),
        "overall_gap": 100 * ov["mean_diff"],
        "overall_lo": 100 * ov["ci_low"],
        "overall_hi": 100 * ov["ci_high"],
        "n_queries": rec["n_paired_queries"],
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--roots", nargs="+", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--primary", default="sketch_search_f75")
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    idx = load_runs(args.roots)
    ct = cond_table(idx)
    ct.to_csv(out / "conditions.csv", index=False)

    # Headline tests (H5, H6) for the primary and every other sketch method present.
    head_rows = []
    for (exp, stream, b, q), g in ct.groupby(["exp", "stream", "B", "Q"]):
        means = g.set_index("policy")
        budgeted = [p for p in REFRESH + ALTERNATIVES if p in means.index]
        if not budgeted:
            continue
        best_rec = max(budgeted, key=lambda p: means.loc[p, "recent"])
        best_ov = max(budgeted, key=lambda p: means.loc[p, "overall"])
        for meth in [p for p in means.index if p.startswith("sketch_search")]:
            key_m = (exp, stream, b, q, meth)
            r1 = gap(idx, key_m, (exp, stream, b, q, best_rec))
            r2 = gap(idx, key_m, (exp, stream, b, q, best_ov))
            r3 = gap(idx, key_m, (exp, stream, b, q, "always_fresh")) if "always_fresh" in means.index else {}
            head_rows.append(
                {
                    "exp": exp, "stream": stream, "B": b, "Q": q, "method": meth,
                    "method_recent": 100 * means.loc[meth, "recent"],
                    "method_overall": 100 * means.loc[meth, "overall"],
                    "best_recent_baseline": best_rec,
                    "best_recent_value": 100 * means.loc[best_rec, "recent"],
                    "h5_gap": r1["recent_gap"], "h5_lo": r1["recent_lo"], "h5_hi": r1["recent_hi"],
                    "h5_t_lo": r1["recent_t_lo"], "h5_t_hi": r1["recent_t_hi"],
                    "h5_pos_seeds": r1["recent_pos_seeds"], "h5_pass": bool(r1["recent_lo"] > 0),
                    "best_overall_baseline": best_ov,
                    "best_overall_value": 100 * means.loc[best_ov, "overall"],
                    "h6_gap": r2["overall_gap"], "h6_lo": r2["overall_lo"], "h6_hi": r2["overall_hi"],
                    "h6_pass": bool(r2["overall_lo"] > -1.0),
                    "vs_af_recent_gap": r3.get("recent_gap", float("nan")),
                    "vs_af_recent_lo": r3.get("recent_lo", float("nan")),
                    "vs_af_recent_hi": r3.get("recent_hi", float("nan")),
                    "vs_af_overall_gap": r3.get("overall_gap", float("nan")),
                }
            )
    head = pd.DataFrame(head_rows)
    head.to_csv(out / "headline.csv", index=False)
    if len(head):
        print(head[["exp", "stream", "B", "Q", "method", "method_recent", "best_recent_baseline", "h5_gap", "h5_lo",
                    "h5_hi", "h5_pass", "h6_gap", "h6_lo", "h6_pass"]].round(2).to_string(index=False))

    comp_rows = []
    for (exp, stream, b, q), g in ct.groupby(["exp", "stream", "B", "Q"]):
        pols = set(g.policy)
        prim = args.primary
        if prim not in pols:
            continue
        key_p = (exp, stream, b, q, prim)
        means = g.set_index("policy")
        budgeted = [p for p in REFRESH + ALTERNATIVES if p in pols]
        refresh_avail = [p for p in REFRESH if p in pols]
        best_ref = max(refresh_avail, key=lambda p: means.loc[p, "recent"]) if refresh_avail else None
        best_eq = max(budgeted, key=lambda p: means.loc[p, "recent"]) if budgeted else None
        targets = sorted(pols - {prim})
        for tgt in targets:
            r = gap(idx, key_p, (exp, stream, b, q, tgt))
            r.update(
                {
                    "exp": exp,
                    "stream": stream,
                    "B": b,
                    "Q": q,
                    "a": prim,
                    "b": tgt,
                    "b_is_best_refresh": tgt == best_ref,
                    "b_is_best_equal_bytes": tgt == best_eq,
                }
            )
            comp_rows.append(r)
    comp = pd.DataFrame(comp_rows)
    comp.to_csv(out / "paired_vs_primary.csv", index=False)

    pd.set_option("display.width", 250)
    pd.set_option("display.max_rows", 500)
    piv = ct.pivot_table(index=["exp", "stream", "B", "Q"], columns="policy", values="recent")
    (100 * piv).round(2).to_csv(out / "recent_pivot.csv")
    (100 * ct.pivot_table(index=["exp", "stream", "B", "Q"], columns="policy", values="overall")).round(2).to_csv(
        out / "overall_pivot.csv"
    )
    print((100 * piv).round(1).to_string())
    if len(comp):
        sel = comp[comp.b_is_best_equal_bytes | comp.b.isin(["always_fresh", "oracle_routing", "extra_search_online", "push_vectors"])]
        cols = ["exp", "stream", "B", "Q", "b", "recent_gap", "recent_lo", "recent_hi", "recent_pos_seeds",
                "overall_gap", "overall_lo", "overall_hi"]
        print(sel[cols].round(2).to_string(index=False))


if __name__ == "__main__":
    main()
