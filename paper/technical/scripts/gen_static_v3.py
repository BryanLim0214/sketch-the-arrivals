"""Static numbers for the v3 paper that do not depend on run outputs: sketch estimator accuracy on
the MiniLM data (all 1,000 test queries x the first 20,000 streamed passages), and run counts.
Writes paper_v3/generated/numbers_static.tex (appended to numbers.tex by gen_numbers_v3.py)."""

from __future__ import annotations

import glob
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "repo-v3"))
from dvs.sketch import SketchCodec  # noqa: E402


def main() -> None:
    data = ROOT / "repo-v3" / "data"
    x = np.load(data / "stream_vectors.npy")[:20000]
    q = np.load(data / "test_queries.npy")
    codec = SketchCodec()
    signs, corr = codec.encode(x)
    est = codec.estimate(codec.rotate_queries(q), signs, corr)
    true = q @ x.T
    err = est - true
    top10 = np.argsort(-true, axis=1)[:, :10]
    am = np.argmax(est, axis=1)
    hit = np.mean([am[i] in set(top10[i]) for i in range(len(q))])
    pilot = len(glob.glob(str(ROOT / "repo-v3" / "results" / "pilot_v3" / "**" / "summary.json"), recursive=True))
    all_new = glob.glob(str(ROOT / "repo-v3" / "results" / "main_v3" / "**" / "summary.json"), recursive=True)
    control = [f for f in all_new if Path(f).parent.name.startswith("gap_search")]
    main_new = len(all_new) - len(control)
    out = {
        "RNumSketchErrSd": f"{err.std():.3f}",
        "RNumSketchErrMean": f"{err.mean():+.4f}",
        "RNumSketchTrueSd": f"{true.std():.3f}",
        "RNumSketchCorr": f"{np.corrcoef(est.ravel(), true.ravel())[0, 1]:.2f}",
        "RNumSketchArgmaxInTopTen": f"{100 * hit:.1f}\\%",
        "RNumPilotRuns": f"{pilot:,}".replace(",", "{,}"),
        "RNumMainNewRuns": f"{main_new:,}".replace(",", "{,}"),
        "RNumControlRuns": f"{len(control)}",
    }
    # Share of Q = 200 test queries with >= 1 recent neighbor (from stored never_refresh M1 runs).
    for st, tag in (("steady", "Steady"), ("new_topic", "NewTopic")):
        fr = []
        for f in glob.glob(str(ROOT / "analysis_root" / "main" / "M1" / f"never_refresh_S32_m2_B4_Q200_{st}_*" / "queries.npz")):
            z = np.load(f)["recent_recall_at_10"]
            fr.append(np.isfinite(z).mean())
        assert len(fr) == 5, fr
        out[f"RNumQueriesWithRecentFrac{tag}"] = f"{100 * np.mean(fr):.1f}\\%"
    # STS budget split (f = 0.25): sketches per epoch and extra-search allowance at B = 2, 4, 8.
    out["RNumSTSFrac"] = "0.25"
    for b, tag in ((2, "Two"), (4, "Four"), (8, "Eight")):
        budget = 24576 * b
        n_sk = int(0.25 * budget) // 50
        out[f"RNumSTSSketchesB{tag}"] = f"{n_sk}"
        out[f"RNumSTSSearchesB{tag}"] = f"{(budget - 50 * n_sk) // 1656}"
        out[f"RNumSTSRSearchesB{tag}"] = f"{(budget - 50 * n_sk - 24584) // 1656}"
    txt = "".join(f"\\newcommand{{\\{k}}}{{{v}}}\n" for k, v in out.items())
    (ROOT / "paper_v3" / "generated" / "numbers_static.tex").write_text(txt, encoding="utf-8")
    print(txt)


if __name__ == "__main__":
    main()
