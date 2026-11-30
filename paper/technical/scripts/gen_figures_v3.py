"""Figure 1 of the v3 paper: recent recall@10 per placement and stream, from analyze_v3 output.

Reads <out>/conditions.csv written by repo-v3/analysis/analyze_v3.py and writes
paper_v3/figures/fig_main.pdf. Palette: reference categorical slots 1-6 (validated light mode,
adjacent pairs: worst CVD dE 9.1, normal-vision dE 19.6); slots 3-5 are below 3:1 contrast, so
every series also has its own marker and the paper gives every value in Table II.
"""

from __future__ import annotations

import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
CSV = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "repo-v3" / "results" / "analysis_v3" / "conditions.csv"
OUT = ROOT / "paper_v3" / "figures" / "fig_main.pdf"

SERIES = [  # (policy, label, color, marker, linestyle, width)
    ("sketch_search_nc1", "STS+R", "#2a78d6", "o", "-", 2.0),
    ("sketch_search_f25", "STS", "#eb6834", "s", "-", 1.6),
    ("sketch_search_auto2_g025_x1", "STS+A", "#1baf7a", "^", "-", 1.6),
    ("data_change", "Refresh (DC)", "#eda100", "D", "-", 1.2),
    ("extra_search_online", "Extra search (ESO)", "#e87ba4", "v", "-", 1.2),
    ("push_vectors", "Vector push (PV)", "#008300", "P", "-", 1.2),
    ("always_fresh", "Always fresh (no budget)", "#8a8984", None, "--", 1.0),
    ("oracle_routing", "Oracle routing (no budget)", "#8a8984", None, ":", 1.0),
]
PANELS = [
    ("M1", "steady", "Q", "(a) Centroid, steady ($B{=}4$)"),
    ("M2", "steady", "B", "(b) 1 segment, steady"),
    ("M3", "steady", "B", "(c) 8 segments, steady"),
    ("M1", "new_topic", "Q", "(d) Centroid, new-topic ($B{=}4$)"),
    ("M2", "new_topic", "B", "(e) 1 segment, new-topic"),
    ("M3", "new_topic", "B", "(f) 8 segments, new-topic"),
]


def main() -> None:
    d = pd.read_csv(CSV)
    plt.rcParams.update({"font.size": 7, "axes.titlesize": 7.5, "axes.labelsize": 7, "legend.fontsize": 6.5,
                         "font.family": "serif", "axes.edgecolor": "#8a8984", "axes.linewidth": 0.6,
                         "xtick.color": "#52514e", "ytick.color": "#52514e", "axes.labelcolor": "#0b0b0b"})
    fig, axes = plt.subplots(2, 3, figsize=(7.1, 3.55), constrained_layout=True)
    handles = {}
    for ax, (exp, stream, xvar, title) in zip(axes.ravel(), PANELS):
        sub = d[(d.exp == exp) & (d.stream == stream)]
        sub = sub[sub.Q == 200] if xvar == "B" else sub[sub.B == 4]
        for pol, lab, col, mk, ls, lw in SERIES:
            s = sub[sub.policy == pol].sort_values(xvar)
            if s.empty:
                continue
            h, = ax.plot(s[xvar], 100 * s.recent, color=col, marker=mk, ms=3.6 if mk else 0, lw=lw, ls=ls,
                         markeredgecolor="#fcfcfb", markeredgewidth=0.5, label=lab, zorder=3 if pol.startswith("sketch") else 2)
            handles[lab] = h
        ax.set_title(title, loc="left")
        ax.set_xscale("log", base=2)
        xs = sorted(sub[xvar].unique())
        ax.set_xticks(xs)
        ax.set_xticklabels([str(int(x)) for x in xs])
        ax.minorticks_off()
        ax.set_xlabel("Budget $B$ (summaries/epoch)" if xvar == "B" else "Queries/epoch $Q$")
        ax.grid(axis="y", color="#e4e3df", lw=0.5)
        ax.set_axisbelow(True)
        for sp in ("top", "right"):
            ax.spines[sp].set_visible(False)
    for ax in axes[:, 0]:
        ax.set_ylabel("Recent recall@10 (%)")
    fig.legend([handles[s[1]] for s in SERIES if s[1] in handles], [s[1] for s in SERIES if s[1] in handles],
               loc="lower center", ncol=4, frameon=False, bbox_to_anchor=(0.5, -0.11))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT, bbox_inches="tight")
    fig.savefig(OUT.with_suffix(".png"), dpi=200, bbox_inches="tight")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
