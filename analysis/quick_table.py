"""Quick pivot of run summaries: mean recent / overall recall@10 (pp) by condition and policy."""

from __future__ import annotations

import glob
import json
import sys
from pathlib import Path

import pandas as pd


def load(root: str) -> pd.DataFrame:
    rows = []
    for f in glob.glob(str(Path(root) / "**" / "summary.json"), recursive=True):
        s = json.load(open(f, encoding="utf-8"))
        exp = Path(f).parent.parent.name
        rows.append(
            {
                "exp": exp,
                "stream": s["stream_mode"],
                "B": s["budget_summaries"],
                "Q": s["queries_per_epoch"],
                "policy": s["policy"],
                "seed": s["seed"],
                "recent": 100 * s["recent_recall_at_10_query_mean"],
                "overall": 100 * s["overall_recall_at_10_mean"],
                "extra": s["total_extra_searches"] / s["num_epochs"],
                "sketches": s.get("total_sketches_sent", 0) / s["num_epochs"],
                "pushed": s["total_pushed_vectors"] / s["num_epochs"],
                "cpu": s["cpu_total_s"],
            }
        )
    return pd.DataFrame(rows)


def main() -> None:
    root = sys.argv[1] if len(sys.argv) > 1 else "results/pilot_v3"
    d = load(root)
    pd.set_option("display.width", 250)
    pd.set_option("display.max_rows", 500)
    pd.set_option("display.max_columns", 50)
    for metric in ("recent", "overall"):
        p = d.pivot_table(index=["exp", "stream", "B", "Q"], columns="policy", values=metric, aggfunc="mean")
        print(f"\n=== {metric} recall@10 (pp), mean over seeds ===")
        print(p.round(1).to_string())
    p = d.pivot_table(index=["exp", "stream", "B"], columns="policy", values="extra", aggfunc="mean")
    print("\n=== extra searches / epoch ===")
    print(p.round(1).to_string())
    print("\nseeds per cell:", d.groupby(["exp", "stream", "B", "policy"]).seed.nunique().describe().to_dict())


if __name__ == "__main__":
    main()
