"""Extra v3 diagnostics from stored outputs (seeds 42-46).

Writes results/analysis_v3/extra.csv with, per condition and sketch-family method:
mean extra searches/epoch, extra-search precision (new top-10 results per extra search, from the
coordinator-observable `evidence_extra_hits`), median and share-negative of the epoch threshold
theta_e, refreshes per run, and paired seed-mean gaps between methods (STS+R - STS, STS+A - STS,
STS+R - gap_search_nc1, STS - extra_search_online) with t-intervals over seeds.
"""

from __future__ import annotations

import glob
import json
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import stats

ROOTS = ["../analysis_root/main/M1", "../analysis_root/main/M1_online", "../analysis_root/main/M2",
         "../analysis_root/main/M3", "results/main_v3"]
EXP = {"nearest_initial": "M1", "time_segment": "M2", "time_segment_g": "M3"}
SEEDS = [42, 43, 44, 45, 46]


def main() -> None:
    rows = []
    seedrec = {}
    for root in ROOTS:
        for f in glob.glob(str(Path(root) / "**" / "summary.json"), recursive=True):
            s = json.load(open(f, encoding="utf-8"))
            if int(s["seed"]) not in SEEDS or s.get("charge_dc_scores_to_budget") or s.get("starvation_cap_mode", "arithmetic") != "arithmetic":
                continue
            key = (EXP[s["placement_mode"]], s["stream_mode"], int(s["budget_summaries"]), int(s["queries_per_epoch"]))
            pol = s["policy"]
            seedrec[key + (pol, int(s["seed"]))] = 100 * s["recent_recall_at_10_query_mean"]
            if pol.startswith(("sketch_search", "gap_search")):
                ep = pd.read_parquet(Path(f).parent / "epochs.parquet")
                xs = ep["num_extra_searches"].sum()
                rows.append({"exp": key[0], "stream": key[1], "B": key[2], "Q": key[3], "policy": pol, "seed": int(s["seed"]),
                             "extra_per_epoch": xs / len(ep),
                             "precision": ep["evidence_extra_hits"].sum() / max(xs, 1),
                             "theta_median": float(np.nanmedian(ep["evidence_theta"].replace([np.inf, -np.inf], np.nan))),
                             "theta_neg_share": float((ep["evidence_theta"] < 0).mean()),
                             "refreshes": int(ep["num_summaries_refreshed"].sum()),
                             "sketches_per_epoch": ep["num_sketches_sent"].mean()})
    d = pd.DataFrame(rows).groupby(["exp", "stream", "B", "Q", "policy"]).mean(numeric_only=True).drop(columns="seed").reset_index()

    def paired(a, b):
        out = []
        for key in sorted({k[:4] for k in seedrec}):
            ga = [seedrec.get(key + (a, s)) for s in SEEDS]
            gb = [seedrec.get(key + (b, s)) for s in SEEDS]
            if None in ga or None in gb:
                continue
            diff = np.array(ga) - np.array(gb)
            m, se = diff.mean(), diff.std(ddof=1) / np.sqrt(len(diff))
            t = stats.t.ppf(0.975, len(diff) - 1)
            out.append({"exp": key[0], "stream": key[1], "B": key[2], "Q": key[3], "a": a, "b": b,
                        "gap": m, "t_lo": m - t * se, "t_hi": m + t * se, "pos_seeds": int((diff > 0).sum())})
        return out

    pairs = []
    for a, b in [("sketch_search_nc1", "sketch_search_f25"), ("sketch_search_auto2_g025_x1", "sketch_search_f25"),
                 ("sketch_search_nc1", "gap_search_nc1"), ("sketch_search_f25", "extra_search_online"),
                 ("sketch_search_f25", "gap_search"), ("gap_search", "extra_search_online"),
                 ("new_count", "data_change"), ("sketch_search_f25", "exemplar_search")]:
        pairs += paired(a, b)
    out = Path("results/analysis_v3")
    d.to_csv(out / "extra.csv", index=False)
    pd.DataFrame(pairs).to_csv(out / "pairs_seedlevel.csv", index=False)
    pd.set_option("display.width", 220)
    print(d.round(2).to_string(index=False))
    p = pd.DataFrame(pairs)
    print(p.round(2).to_string(index=False))


if __name__ == "__main__":
    main()
