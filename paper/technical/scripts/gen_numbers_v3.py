"""Generate paper_v3/generated/numbers.tex and table files from repo-v3 analysis outputs.

Inputs (written by repo-v3/analysis/analyze_v3.py): conditions.csv, headline.csv.
Every number in the v3 paper that comes from a run is produced here.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
AN = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "repo-v3" / "results" / "analysis_v3"
GEN = ROOT / "paper_v3" / "generated"
PRIMARY = "sketch_search_nc1"
SECONDARY = ["sketch_search_f25", "sketch_search_auto2_g025_x1"]
SHORT = {
    "sketch_search_nc1": "STS+R", "sketch_search_f25": "STS", "sketch_search_auto2_g025_x1": "STS+A",
    "sketch_search_auto2_g010": "STS+A$_{10}$", "sketch_search_f25_x1": "STS$_{x=1}$",
    "round_robin": "RR", "data_change": "DC", "recovered_neighbor": "RN", "ql": "QL", "ss": "SS",
    "new_count": "NC", "extra_search": "ES", "extra_search_online": "ESO", "push_vectors": "PV",
    "exemplar_search": "EX", "never_refresh": "NR", "always_fresh": "AF", "oracle_routing": "OR",
}
PLACE = {"M1": "Cen.", "M2": "1-seg.", "M3": "8-seg."}
STREAM = {"steady": "St.", "new_topic": "NT"}

macros: dict[str, str] = {}


def mac(name: str, val: str) -> None:
    assert name.isalpha(), name
    macros[name] = val


def pp(x: float, sign: bool = True) -> str:
    return f"{x:+.1f}" if sign else f"{x:.1f}"


def ci(g: float, lo: float, hi: float) -> str:
    return f"${g:+.1f}$ $[{lo:+.1f}, {hi:+.1f}]$"


def main() -> None:
    GEN.mkdir(parents=True, exist_ok=True)
    cond = pd.read_csv(AN / "conditions.csv")
    head = pd.read_csv(AN / "headline.csv")
    primary_conds = head[(head.method == PRIMARY) & ((head.exp != "M1") | (head.Q == 200))]
    assert len(primary_conds) == 14, len(primary_conds)

    # ---- headline counts
    for meth, tag in [(PRIMARY, "Prim"), ("sketch_search_f25", "STS"), ("sketch_search_auto2_g025_x1", "STSA")]:
        h = head[(head.method == meth) & ((head.exp != "M1") | (head.Q == 200))]
        mac(f"RNum{tag}HFivePass", str(int(h.h5_pass.sum())))
        mac(f"RNum{tag}HSixPass", str(int(h.h6_pass.sum())))
        mac(f"RNum{tag}MeanGain", pp(h.h5_gap.mean()))
        mac(f"RNum{tag}MinGain", pp(h.h5_gap.min()))
        mac(f"RNum{tag}MaxGain", pp(h.h5_gap.max()))
        mac(f"RNum{tag}MeanGainPlain", f"{h.h5_gap.mean():.1f}")  # unsigned, for plain prose
        mac(f"RNum{tag}MaxGainPlain", f"{h.h5_gap.max():.1f}")
        mac(f"RNum{tag}MinOverallGap", pp(h.h6_gap.min()))
        mac(f"RNum{tag}MinOverallGapAbs", f"{abs(h.h6_gap.min()):.1f}")
        mac(f"RNum{tag}BeatsAF", str(int((h.vs_af_recent_lo > 0).sum())))

    # ---- main table (14 primary conditions + M1 Q 50/800)
    lines = []
    order = [("M1", "steady"), ("M1", "new_topic"), ("M2", "steady"), ("M2", "new_topic"), ("M3", "steady"), ("M3", "new_topic")]
    for exp, st in order:
        h = head[(head.method == PRIMARY) & (head.exp == exp) & (head.stream == st)].sort_values(["B", "Q"])
        for _, r in h.iterrows():
            c = cond[(cond.exp == exp) & (cond.stream == st) & (cond.B == r.B) & (cond.Q == r.Q)].set_index("policy")
            def v(p):
                return f"{100 * c.loc[p, 'recent']:.1f}" if p in c.index else "--"
            setting = f"$B{{=}}{r.B}$" if exp != "M1" else f"$Q{{=}}{r.Q}$"
            mark = "" if (exp != "M1" or r.Q == 200) else "$^\\dagger$"
            lines.append(
                f"{PLACE[exp]} & {STREAM[st]} & {setting}{mark} & {v('never_refresh')} & {v('always_fresh')} & "
                f"{SHORT[r.best_recent_baseline]} {r.best_recent_value:.1f} & {v('sketch_search_f25')} & "
                f"{v('sketch_search_auto2_g025_x1')} & {r.method_recent:.1f} & "
                f"{ci(r.h5_gap, r.h5_lo, r.h5_hi)}{'$^{*}$' if r.h5_pass else ''} & "
                f"{ci(r.h6_gap, r.h6_lo, r.h6_hi)}{'$^{*}$' if r.h6_pass else ''} \\\\"
            )
        if (exp, st) != order[-1]:
            lines.append("\\midrule" if st == "new_topic" else "\\cmidrule(l){2-11}")
    (GEN / "tab_main_rows.tex").write_text("\n".join(lines) + "\n", encoding="utf-8")

    # ---- per-method summary over the 14 conditions (ablation table)
    abl = []
    for meth in ["sketch_search_nc1", "sketch_search_f25", "sketch_search_f25_x1", "sketch_search_auto2_g025_x1",
                 "sketch_search_auto2_g010"]:
        h = head[(head.method == meth) & ((head.exp != "M1") | (head.Q == 200))]
        if len(h) != 14:
            continue
        abl.append(
            f"{SHORT[meth]} & {h.h5_gap.mean():+.1f} & {h.h5_gap.min():+.1f} & {int(h.h5_pass.sum())}/14 & "
            f"{h.h6_gap.mean():+.1f} & {h.h6_gap.min():+.1f} & {int(h.h6_pass.sum())}/14 \\\\"
        )
    (GEN / "tab_ablation_rows.tex").write_text("\n".join(abl) + "\n", encoding="utf-8")

    # ---- per-condition pick-outs used in text
    def pick(exp, st, b, q=200, meth=PRIMARY):
        return head[(head.method == meth) & (head.exp == exp) & (head.stream == st) & (head.B == b) & (head.Q == q)].iloc[0]

    for exp in ("M1", "M2", "M3"):
        for st in ("steady", "new_topic"):
            for b in ([4] if exp == "M1" else [2, 4, 8]):
                r = pick(exp, st, b)
                tag = f"{exp}{'St' if st == 'steady' else 'NT'}B{b}".replace("1", "One").replace("2", "Two").replace("3", "Three").replace("4", "Four").replace("8", "Eight")
                mac(f"RNumGap{tag}", ci(r.h5_gap, r.h5_lo, r.h5_hi))
                mac(f"RNumPt{tag}", f"${r.h5_gap:.1f}$")  # point estimate only, for running text
                mac(f"RNumRec{tag}", f"{r.method_recent:.1f}")
                mac(f"RNumBase{tag}", f"{SHORT[r.best_recent_baseline]} ({r.best_recent_value:.1f})")
                mac(f"RNumOvGap{tag}", ci(r.h6_gap, r.h6_lo, r.h6_hi))

    # ---- costs per epoch
    for meth, tag in [(PRIMARY, "Prim"), ("sketch_search_f25", "STSMeas")]:
        for b in (2, 4, 8):
            c = cond[(cond.policy == meth) & (cond.exp == "M3") & (cond.B == b) & (cond.stream == "steady")].iloc[0]
            bt = {2: "Two", 4: "Four", 8: "Eight"}[b]
            mac(f"RNum{tag}SketchesB{bt}", f"{c.sketches_per_epoch:.0f}")
            mac(f"RNum{tag}SearchesB{bt}", f"{c.extra_per_epoch:.1f}")
            mac(f"RNum{tag}RefreshB{bt}", f"{c.summaries_per_epoch:.2f}")
    a = cond[cond.policy == "sketch_search_auto2_g025_x1"]
    mac("RNumSTSARefreshNTMTwoBTwo", f"{a[(a.exp == 'M2') & (a.stream == 'new_topic') & (a.B == 2)].summaries_per_epoch.iloc[0] * 50:.0f}")
    mac("RNumSTSARefreshStMTwoBTwo", f"{a[(a.exp == 'M2') & (a.stream == 'steady') & (a.B == 2)].summaries_per_epoch.iloc[0] * 50:.0f}")
    cpu = cond.set_index(["exp", "stream", "B", "Q", "policy"]).cpu_query_s
    mac("RNumCPUQueryPrimMThreeBFour", f"{cpu[('M3', 'steady', 4, 200, PRIMARY)]:.0f}")
    mac("RNumCPUQueryNRMThreeBFour", f"{cpu[('M3', 'steady', 4, 200, 'never_refresh')]:.0f}")

    c8 = cond[(cond.policy == PRIMARY) & (cond.exp == "M3") & (cond.B == 8) & (cond.stream == "steady")].iloc[0]
    mac("RNumPrimSearchLoadBEight", f"{100 * c8.extra_per_epoch / (200 * 2):.0f}\\%")
    for st, tg in (("steady", "St"), ("new_topic", "NT")):
        r = head[(head.method == PRIMARY) & (head.exp == "M1") & (head.stream == st) & (head.Q == 50)].iloc[0]
        mac(f"RNumQFiftyGain{tg}", ci(r.h5_gap, r.h5_lo, r.h5_hi))
        mac(f"RNumQFiftyPt{tg}", f"${r.h5_gap:.1f}$")
        r = head[(head.method == PRIMARY) & (head.exp == "M1") & (head.stream == st) & (head.Q == 800)].iloc[0]
        mac(f"RNumQEightHundredGain{tg}", ci(r.h5_gap, r.h5_lo, r.h5_hi))
        mac(f"RNumQEightHundredPt{tg}", f"${r.h5_gap:.1f}$")
    pc = head[(head.method == PRIMARY) & ((head.exp != "M1") | (head.Q == 200))]
    mac("RNumEXBestCount", str(int((pc.best_recent_baseline == "exemplar_search").sum())))
    rr = cond.pivot_table(index=["exp", "stream", "B", "Q"], columns="policy", values="recent")
    rr = rr[[c for c in rr.columns]].dropna(subset=["sketch_search_f25", "exemplar_search"])
    prim_keys = [k for k in rr.index if k[0] != "M1" or k[3] == 200]
    rr = rr.loc[prim_keys]
    mac("RNumSTSBeatsEX", f"{int((rr.sketch_search_f25 > rr.exemplar_search).sum())} of {len(rr)}")

    # ---- seed-level paired diagnostics (analysis/extra_v3.py)
    pairs = pd.read_csv(AN / "pairs_seedlevel.csv")
    pairs = pairs[(pairs.exp != "M1") | (pairs.Q == 200)]

    def pr(a, b):
        return pairs[(pairs.a == a) & (pairs.b == b)]

    # NC - DC only where the two rules can differ (in M2 and at M3 B = 8 both refresh every modified shard)
    nd = pr("new_count", "data_change")
    nd = nd[nd.gap.abs() > 1e-9]
    mac("RNumNCDCConds", str(len(nd)))
    mac("RNumNCminusDCMean", pp(nd.gap.mean()))
    mac("RNumNCminusDCMin", pp(nd.gap.min()))
    mac("RNumNCminusDCMax", pp(nd.gap.max()))
    mac("RNumNCminusDCSig", str(int(((nd.t_lo > 0) | (nd.t_hi < 0)).sum())))
    # Marginal effect of the refresh: STS+R - STS and STS+A - STS
    rs = pr("sketch_search_nc1", "sketch_search_f25")
    mac("RNumSTSbeatsSTSR", str(int((rs.gap < 0).sum())))
    mac("RNumSTSRbeatsSTSSigConds", str(int((rs.t_lo > 0).sum())))
    m2nt = rs[(rs.exp == "M2") & (rs.stream == "new_topic")].sort_values("B")
    mac("RNumSTSRminusSTSMTwoNT", ", ".join(f"{g:+.1f}" for g in m2nt.gap))
    as_ = pr("sketch_search_auto2_g025_x1", "sketch_search_f25")
    r = as_[(as_.exp == "M3") & (as_.stream == "new_topic") & (as_.B == 8)].iloc[0]
    mac("RNumSTSAminusSTSMThreeNTBEight", f"{r.gap:+.1f}")
    # Sketch vs gap triggering with the same refresh (post hoc control) and without refresh
    ctl = pr("sketch_search_nc1", "gap_search_nc1")
    if len(ctl) == 14:
        mac("RNumControlPos", str(int((ctl.t_lo > 0).sum())))
        mac("RNumControlMean", pp(ctl.gap.mean()))
        mac("RNumControlMin", pp(ctl.gap.min()))
        mac("RNumControlMax", pp(ctl.gap.max()))
        n_pos = int((ctl.t_lo > 0).sum())
        n_neg = int((ctl.t_hi < 0).sum())
        verdict = ("so most of the gain comes from the sketches" if n_pos >= 10 and ctl.gap.mean() > 1
                   else "so the sketches and the refresh both matter")
        mac("RNumControlSummary", f"trails STS+R on recent recall in {n_pos} of 14 conditions and leads in {n_neg} "
                                  f"(seed-level $t$-intervals; mean gap {ctl.gap.mean():.1f}~pp), {verdict}")
        gs = pr("gap_search", "extra_search_online")
        mac("RNumGapVsESOMaxAbs", f"{gs.gap.abs().max():.1f}")
    sv = pr("sketch_search_f25", "extra_search_online")
    mac("RNumSTSvsESOPos", str(int((sv.t_lo > 0).sum())))
    mac("RNumSTSvsESOMean", pp(sv.gap.mean()))
    # Extra-search precision (new top-10 results per extra search) at Q = 200
    ex = pd.read_csv(AN / "extra.csv")
    ex2 = ex[(ex.Q == 200) & ex.policy.isin(["sketch_search_f25", "sketch_search_nc1", "sketch_search_auto2_g025_x1"])]
    mac("RNumPrecisionMin", f"{ex2.precision.min():.1f}")
    mac("RNumPrecisionMax", f"{ex2.precision.max():.1f}")
    ar = ex[ex.policy == "sketch_search_auto2_g025_x1"]
    mac("RNumSTSARefreshMaxPerEpoch", f"{(ar.refreshes / 50).max():.2f}")
    # Shard-search load at M3 steady B = 8 (extra searches per 400 routed searches)
    c8 = cond[(cond.exp == "M3") & (cond.stream == "steady") & (cond.B == 8)].set_index("policy").extra_per_epoch
    mac("RNumLoadSTSBEight", f"{100 * c8['sketch_search_f25'] / 400:.0f}\\%")
    mac("RNumLoadESBEight", f"{100 * c8['extra_search'] / 400:.0f}\\%")
    # Recent recall vs m = 2 oracle routing at B = 8 under arrival-time placement
    rec = cond.set_index(["exp", "stream", "B", "Q", "policy"]).recent
    for exp in ("M2", "M3"):
        for st, tg in (("steady", "St"), ("new_topic", "NT")):
            g = 100 * (rec[(exp, st, 8, 200, PRIMARY)] - rec[(exp, st, 8, 200, "oracle_routing")])
            mac(f"RNumVsOR{exp.replace('2', 'Two').replace('3', 'Three')}{tg}", f"{g:+.1f}")

    text = "% Auto-generated by paper_v3/scripts/gen_numbers_v3.py. Do not edit.\n"
    text += "".join(f"\\newcommand{{\\{k}}}{{{v}}}\n" for k, v in sorted(macros.items()))
    extra = GEN / "numbers_static.tex"
    if extra.exists():
        text += extra.read_text(encoding="utf-8")
    (GEN / "numbers.tex").write_text(text, encoding="utf-8")
    print(f"wrote {len(macros)} macros")


if __name__ == "__main__":
    main()
