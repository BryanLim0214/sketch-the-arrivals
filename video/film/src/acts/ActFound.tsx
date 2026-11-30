// Act 6 — What we found: all 14 conditions with 95% CIs (H5 recent, H6 overall), the best case, STS+A,
// Priyanka's cameo question, the sketch-free control and the exact-vector ablation, and where it doesn't win.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { T } from "../qa";
import { Chip, Panel } from "../ui";
import { C, FPS } from "../theme";
import { cue, scene } from "../timeline";
import { prog, vis, E, mix, drift } from "../anim";
import { IconTiles } from "../icons";
import { Database, Repeat, Timer, Receipt } from "lucide-react";
import results from "../data/results.json";
import wave from "../data/wave.json";

const BG = "#0F1013";
type Row = { place: string; stream: string; setting: string; primary: boolean; NR: number; AF: number; best: string; bestVal: number; STS: number; STSA: number; STSR: number;
  h5: { gap: number; lo: number; hi: number; pass: boolean }; h6: { gap: number; lo: number; hi: number; pass: boolean } };
const ROWS = (results as Row[]).filter((r) => r.primary);
const label = (r: Row) => `${r.place === "Cen." ? "nearest" : r.place === "1-seg." ? "1 busy" : "8 busy"} · ${r.stream === "St." ? "steady" : "new topic"} · ${r.setting.replace("^dagger", "")}`;
const TEAL = "#3FB8B0", VER = "#E0703E";

export const ActFound: React.FC<{ t0?: number }> = ({ t0 = 0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const sR = scene("results"), sC = scene("cost"), sQ = scene("cameo_q"), sA = scene("cameo_a"), sL = scene("limits");
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ transform: drift(t) }}>
      <Forest t={t} a={sR.start} b={scene("cameo_q").end + 0.2} />
      <Control t={t} a={sA.start} b={scene("kumar_limits").end + 0.2} />
      <Limits t={t} a={sL.start} b={sL.end} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Forest: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("results", p, n), c2 = (p: string, n = 0) => cue("results2", p, n), k = (p: string, n = 0) => cue("cost", p, n);
  const tEleven = c("eleven of fourteen"), tAvg = c("On average"), tBest = c2("In that best case"), tMiss = c2("three misses"), tAF = c2("remember updating");
  const tCost = k("But there's a cost"), tNine = k("nine scenarios"), tA = k("STS plus A is"), tRec = k("recommend");
  const bestMode = vis(t, tBest - 0.2, tMiss - 0.2, 0.6, 0.6);
  const ovOn = prog(t, tCost - 0.2, 0.8);                 // overall panel slides in next to the recent panel
  const aMode = prog(t, tA - 0.3, 0.6);                   // panels exit before the STS+A summary enters
  const methodName = "STS+A";
  const rowH = 33, top = 300;
  // panel geometry: labels | recent panel | overall panel
  const LX = 192, LW = 470, R0 = 690, RW = 520, O0 = 1250, OW = 478;
  const pxR = (v: number) => R0 + ((v - -4) / (27 - -4)) * RW;
  const pxO = (v: number) => O0 + ((v - -8) / (8 - -8)) * OW;
  // STS+A per-condition gaps are not in the main table; show STS+A as values only via the stat column
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 112, width: 1536, opacity: 1 - bestMode }}>
        <T id="fo-h" role="label" mono style={{ color: C.amber, letterSpacing: 1 }}>STS+R VS. THE BEST RIVAL · LINES = 95% RANGE</T>
      </div>
      <div style={{ opacity: (1 - bestMode) * (1 - aMode) }}>
        <T id="fo-tr" role="label" style={{ position: "absolute", left: R0, top: 240, width: RW, color: "#F7F3EA", fontWeight: 700 }}>gain in recent recall (points)</T>
        <T id="fo-to" role="label" style={{ position: "absolute", left: O0, top: 240, width: OW, color: "#F7F3EA", fontWeight: 700, opacity: ovOn }}>change in overall recall (points)</T>
        <div style={{ position: "absolute", left: pxR(0), top: top - 8, width: 2, height: rowH * 14 + 12, background: "#D9D3C7" }} />
        {[10, 20].map((v) => <div key={v} style={{ position: "absolute", left: pxR(v), top: top - 8, width: 1, height: rowH * 14 + 12, background: "rgba(217,211,199,0.2)" }} />)}
        <div style={{ opacity: ovOn }}>
          <div style={{ position: "absolute", left: pxO(0), top: top - 8, width: 2, height: rowH * 14 + 12, background: "#D9D3C7" }} />
          <div style={{ position: "absolute", left: pxO(-1), top: top - 8, height: rowH * 14 + 12, borderLeft: `2px dashed ${VER}` }} />
        </div>
        {ROWS.map((r, i) => {
          const y = top + i * rowH;
          const ap = prog(t, a + 2.3 + i * 0.07, 0.4);
          const g5 = r.h5, g6 = r.h6;
          const c5 = g5.pass ? TEAL : "#8C8A84", c6 = g6.pass ? TEAL : VER;
          return (
            <div key={i} style={{ opacity: ap }}>
              {!g6.pass && <div style={{ position: "absolute", left: O0 - 10, top: y - 2, width: OW + 20, height: rowH - 4, borderRadius: 6,
                background: `rgba(224,112,62,${0.16 * ovOn * vis(t, tCost + 0.6, tNine + 1.5, 0.4, 0.6)})` }} />}
              <T id={`fo-l${i}`} role="label" style={{ position: "absolute", left: LX, top: y - 4, width: LW, color: "#D9D3C7", fontSize: 32, lineHeight: 1, whiteSpace: "nowrap" }}>{label(r)}</T>
              <div style={{ position: "absolute", left: pxR(g5.lo), top: y + 10, width: Math.max(3, pxR(g5.hi) - pxR(g5.lo)), height: 6, borderRadius: 3, background: c5 }} />
              <div style={{ position: "absolute", left: pxR(g5.gap) - 11, top: y + 2, width: 22, height: 22, borderRadius: g5.pass ? 11 : 3, background: c5, transform: g5.pass ? "none" : "rotate(45deg)" }} />
              <div style={{ opacity: ovOn }}>
                <div style={{ position: "absolute", left: pxO(g6.lo), top: y + 10, width: Math.max(3, pxO(g6.hi) - pxO(g6.lo)), height: 6, borderRadius: 3, background: c6 }} />
                <div style={{ position: "absolute", left: pxO(g6.gap) - 11, top: y + 2, width: 22, height: 22, borderRadius: g6.pass ? 11 : 3, background: c6, transform: g6.pass ? "none" : "rotate(45deg)" }} />
              </div>
            </div>
          );
        })}
        <T id="fo-axr" role="label" mono style={{ position: "absolute", left: pxR(0) - 10, top: top + rowH * 14 + 8, color: "#D9D3C7", fontSize: 32 }}>0</T>
        <T id="fo-axr2" role="label" mono style={{ position: "absolute", left: pxR(20) - 30, top: top + rowH * 14 + 8, color: "#D9D3C7", fontSize: 32 }}>+20</T>
        <T id="fo-axo" role="label" mono style={{ position: "absolute", left: pxO(-1) - 60, top: top + rowH * 14 + 8, color: VER, fontSize: 32, opacity: ovOn }}>−1</T>
      </div>
      {/* stat column (narrated numbers), replaces the overall panel area until the cost beat */}
      <div style={{ position: "absolute", left: O0, top: 300, width: OW, opacity: vis(t, a + 2.4, tEleven - 0.2, 0.4, 0.3) * (1 - bestMode) }}>
        <div style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 16, padding: "18px 22px" }}>
          <T id="fo-how" role="label" mono style={{ color: C.amber, letterSpacing: 2 }}>HOW TO READ IT</T>
          <T id="fo-how1" role="label" style={{ color: "#F4EFE6", marginTop: 10 }}>each row = one test scenario</T>
          <T id="fo-how2" role="label" style={{ color: "#F4EFE6", marginTop: 6 }}>dot = average gain</T>
          <T id="fo-how3" role="label" style={{ color: "#F4EFE6", marginTop: 6 }}>line = 95% range</T>
          <T id="fo-how4" role="label" style={{ color: "#8FD3CE", marginTop: 6, fontWeight: 700 }}>right of 0 = STS+R ahead</T>
        </div>
      </div>
      <div style={{ position: "absolute", left: O0, top: 300, width: OW, opacity: (1 - bestMode) * (1 - ovOn) * prog(t, tEleven - 0.2, 0.3) }}>
        <StatBlock t={t} at={tEleven} big="11 / 14" small="clear wins · the other 3: too close to call" />
        <StatBlock t={t} at={tAvg} big="+6.4" small="points on average · up to +24.6" />
        <StatBlock t={t} at={tAF} big="13 / 14" small="beats refreshing every summary (4–16× the bytes)" />
      </div>
      <div style={{ position: "absolute", left: 690, top: 180, opacity: (1 - bestMode) * ovOn * (1 - aMode), display: "flex", gap: 40 }}>
        <T id="fo-s1" role="label" style={{ color: VER, fontWeight: 700, opacity: prog(t, tCost + 0.5, 0.4) }}>worst drop: −2.5 points</T>
        <T id="fo-s2" role="label" style={{ color: VER, fontWeight: 700, opacity: prog(t, tNine - 0.2, 0.4) }}>within 1 point in 9 / 14</T>
      </div>
      <div style={{ position: "absolute", left: 192, top: 180, width: 470, opacity: (1 - bestMode) * ovOn * (1 - aMode) * prog(t, tCost + 1.2, 0.4) }}>
        <T id="fo-key" role="label" style={{ color: "#D9D3C7", fontSize: 32, whiteSpace: "nowrap" }}>shaded: more than 1 point worse</T>
      </div>
      {/* STS+A summary */}
      <div style={{ position: "absolute", left: 192, top: 240, width: 1536, opacity: prog(t, tA + 0.35, 0.5) * (1 - bestMode) }}>
        <T id="fo-a-k" role="label" mono style={{ color: C.amber, letterSpacing: 2, marginBottom: 10 }}>NOW CHANGE WHEN WE REFRESH</T>
        <T id="fo-a0" role="title" style={{ color: "#F7F3EA", fontWeight: 760, fontStretch: "110%" }}>{methodName}: refresh only when it pays off</T>
        <div style={{ display: "flex", gap: 80, marginTop: 40 }}>
          <StatBlock t={t} at={k("twelve scenarios")} big="12 / 14" small="wins on recent recall" />
          <StatBlock t={t} at={k("within one point overall")} big="13 / 14" small="within 1 point on overall recall" />
          <StatBlock t={t} at={k("within one point overall") + 0.8} big="−0.8" small="points: worst overall drop" />
        </div>
        <div style={{ opacity: prog(t, tRec - 0.3, 0.5), marginTop: 10, background: TEAL, borderRadius: 14, padding: "12px 22px", display: "inline-block" }}>
          <T id="fo-rec" role="body" style={{ color: "#0F1013", fontWeight: 760 }}>✓ the version we recommend: keeps overall recall close</T>
        </div>
      </div>
      <BestCase t={t} o={bestMode} at={tBest} />
    </AbsoluteFill>
  );
};

const StatBlock: React.FC<{ t: number; at: number; big: string; small: string; color?: string }> = ({ t, at, big, small, color = TEAL }) => (
  <div style={{ marginBottom: 26, opacity: prog(t, at - 0.15, 0.5), transform: `translateY(${(1 - prog(t, at - 0.15, 0.5)) * 14}px)` }}>
    <T id={`st-${big}`} role="title" mono style={{ color, fontSize: 64, fontWeight: 650, lineHeight: 1 }}>{big}</T>
    <T id={`st-s-${big}`} role="label" style={{ color: "#D9D3C7", marginTop: 6 }}>{small}</T>
  </div>
);

const BestCase: React.FC<{ t: number; o: number; at: number }> = ({ t, o, at }) => {
  if (o <= 0.01) return null;
  const tReach = cue("results2", "STS plus R reaches");
  const r = (results as Row[]).find((x) => x.place === "1-seg." && x.stream === "NT" && x.setting.includes("8"))!;
  const bars: [string, number, string][] = [["never refresh", r.NR, "#5B6B7F"], [`best rival (${r.best === "RR" ? "round-robin" : r.best})`, r.bestVal, "#8C8A84"],
    ["STS+R", r.STSR, TEAL]];
  const H = 420, base = 746;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: o }}>
      <div style={{ position: "absolute", left: 1450, top: 746 - (r.STSR / 60) * 420, width: 6, height: ((r.STSR - r.bestVal) / 60) * 420 * prog(t, tReach + 0.6, 0.6),
        background: "#F2A65A" }} />
      <T id="bc-gap" role="title" mono style={{ position: "absolute", left: 1478, top: 746 - ((r.STSR + r.bestVal) / 120) * 420 - 40, color: "#F2A65A", fontSize: 60,
        opacity: prog(t, tReach + 0.9, 0.4) }}>+{(r.STSR - r.bestVal).toFixed(1)}</T>
      <T id="bc-t" role="body" style={{ position: "absolute", left: 192, top: 220, color: "#D9D3C7" }}>best case: a new topic lands in one shard, biggest budget · recent recall (%)</T>
      {bars.map(([name, v, col], i) => {
        const h = (v / 60) * H * prog(t, at + 0.4 + i * 0.35, 0.8);
        return (
          <div key={name}>
            <div style={{ position: "absolute", left: 330 + i * 430, top: base - h, width: 230, height: h, background: col, borderRadius: 6 }} />
            <T id={`bc-v${i}`} role="title" mono style={{ position: "absolute", left: 330 + i * 430, top: base - h - 80, width: 300, color: "#F7F3EA", fontSize: 60,
              opacity: prog(t, at + 0.8 + i * 0.35, 0.4) }}>{v.toFixed(1)}</T>
            <T id={`bc-n${i}`} role="label" style={{ position: "absolute", left: 330 + i * 430, top: base + 14, width: 420, color: "#D9D3C7" }}>{name}</T>
          </div>
        );
      })}
    </div>
  );
};

export const Cameo: React.FC<{ t: number; a: number; b: number; id: "cameo_q" | "cameo_end"; text: string }> = ({ t, a, b, id, text }) => {
  const o = vis(t, a, b + 0.2, 0.35, 0.35);
  if (o <= 0) return null;
  const s = scene(id);
  const env = (wave as Record<string, number[]>)[id];
  const k = Math.floor((t - s.vo) * 30);
  return (
    <AbsoluteFill style={{ opacity: o, background: "rgba(8,9,11,0.55)" }}>
      <div style={{ position: "absolute", left: 360, top: 250, width: 1200, background: "#F6F3EC", borderRadius: 28, padding: "34px 44px",
        boxShadow: "0 50px 100px rgba(0,0,0,0.6)", transform: `translateY(${(1 - prog(t, a, 0.5)) * 30}px)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div style={{ width: 84, height: 84, borderRadius: 42, background: "#1F8A84", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <T id={`${id}-in`} role="body" style={{ color: "#F7F3EA", fontWeight: 760 }}>PK</T>
          </div>
          <div>
            <T id={`${id}-name`} role="body" style={{ color: C.ink, fontWeight: 760 }}>Dr. Priyanka Kumar</T>
            <T id={`${id}-org`} role="label" style={{ color: "#5C574E" }}>The University of Texas Permian Basin · synthetic voice</T>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, height: 90, marginTop: 22 }}>
          {Array.from({ length: 60 }, (_, i) => {
            const v = env[Math.max(0, Math.min(env.length - 1, k - 30 + i))] ?? 0;
            const live = t >= s.vo && t <= s.vo + s.dur;
            return <div key={i} style={{ width: 10, height: 6 + (live ? v * 80 : 0), borderRadius: 5, background: i < 30 ? "#1F8A84" : "#C9C2B5" }} />;
          })}
        </div>
        <T id={`${id}-q`} role="body" style={{ color: C.ink, marginTop: 18, fontSize: 44, lineHeight: 1.25 }}>“{text}”</T>
      </div>
    </AbsoluteFill>
  );
};

const Control: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("cameo_a", p, n);
  const tAfter = c("After the main"), tTrail = c("It trailed"), tExact = c("And plain STS"), tMany = c("Many cheap");
  const tags = Math.round(491 * prog(t, tMany - 0.6, 1.4, E.linear));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 112 }}>
        <T id="co-h" role="label" mono style={{ color: C.amber, letterSpacing: 2 }}>IS IT THE SKETCHES? · ADDED AFTER THE MAIN RESULTS</T>
      </div>
      <Panel x={192} y={180} w={760} o={prog(t, tAfter - 0.2, 0.5)}>
        <T id="co-1" role="body" style={{ color: C.ink, fontWeight: 720 }}>STS+R vs. a control without sketches</T>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 18, rowGap: 6, marginTop: 12 }}>
          {([["✓ same refresh", c("same refresh"), "#146B66"], ["✓ same budget split", c("budget split"), "#146B66"],
             ["✓ same cutoff rule", c("cutoff rule"), "#146B66"], ["✗ no sketches", c("second- and"), "#B43F00"]] as [string, number, string][]).map(([lbl, at, col], i) => (
            <T key={i} id={`co-k${i}`} role="label" style={{ color: col, fontWeight: 700, whiteSpace: "nowrap", opacity: prog(t, at - 0.15, 0.4) }}>{lbl}</T>
          ))}
        </div>
        <T id="co-2" role="title" mono style={{ color: "#146B66", fontSize: 64, marginTop: 14, opacity: prog(t, tTrail, 0.5) }}>14 / 14</T>
        <T id="co-3" role="label" style={{ color: "#4a4741", opacity: prog(t, tTrail, 0.5) }}>STS+R won all 14 · +7.3 points on average</T>
      </Panel>
      <Panel x={1000} y={180} w={728} o={prog(t, tExact - 0.2, 0.5)}>
        <T id="co-4" role="body" style={{ color: C.ink, fontWeight: 720 }}>Plain STS vs. full copies of vectors</T>
        <T id="co-5" role="title" mono style={{ color: "#146B66", fontSize: 64, marginTop: 14 }}>14 / 14</T>
        <T id="co-6" role="label" style={{ color: "#4a4741" }}>plain STS won all 14 · copies: half the budget, untuned</T>
      </Panel>
      <div style={{ position: "absolute", left: 192, top: 560, width: 1536, opacity: prog(t, tMany - 0.6, 0.5) }}>
        <T id="co-7" role="label" style={{ color: "#D9D3C7", marginBottom: 12 }}>at a budget of 4 summaries</T>
        <div style={{ display: "flex", gap: 60 }}>
          <div>
            <div style={{ width: 620, display: "flex", flexWrap: "wrap", gap: 3 }}>
              {Array.from({ length: tags }, (_, i) => <div key={i} style={{ width: 9, height: 9, borderRadius: 2, background: C.orange }} />)}
            </div>
            <T id="co-8" role="label" mono style={{ color: C.orange, marginTop: 10, fontSize: 32, whiteSpace: "nowrap" }}>STS: ¼ budget → 491 sketches</T>
          </div>
          <div>
            <div style={{ width: 400, display: "flex", flexWrap: "wrap", gap: 8 }}>
              {Array.from({ length: 31 }, (_, i) => <div key={i} style={{ width: 40, height: 18, borderRadius: 3, background: "#AFC0D3", opacity: prog(t, tMany - 0.6, 0.6) }} />)}
            </div>
            <T id="co-9" role="label" mono style={{ color: "#AFC0D3", marginTop: 10, fontSize: 32, whiteSpace: "nowrap" }}>exact: ½ budget → 31 vectors</T>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Limits: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.6);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("limits", p, n);
  const t800 = c("eight hundred"), tTopic = c("whole new topic"), tHyb = c("hybrids matter"), tSim = c("simulator"), tBytes = c("counts bytes");
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 112 }}>
        <T id="li-h" role="label" mono style={{ color: C.amber, letterSpacing: 2 }}>WHERE IT DOESN'T WIN · LIMITATIONS</T>
      </div>
      <Panel x={192} y={180} w={740} o={prog(t, t800 - 0.2, 0.5) * (1 - prog(t, tSim - 0.4, 0.5))}>
        <T id="li-1" role="body" style={{ color: C.ink, fontWeight: 720 }}>800 questions per round</T>
        <T id="li-2" role="label" mono style={{ color: "#4a4741", marginTop: 10 }}>STS+R only ties: +0.3 and −0.1 points</T>
        <T id="li-3" role="label" style={{ color: "#4a4741", marginTop: 6 }}>29 extra searches per round (budget 4)</T>
        <Spread t={t} at={t800 + 1.2} />
      </Panel>
      <Panel x={988} y={180} w={740} o={prog(t, tTopic - 0.2, 0.5) * (1 - prog(t, tSim - 0.4, 0.5))}>
        <T id="li-4" role="body" style={{ color: C.ink, fontWeight: 720 }}>a whole new topic in one shard</T>
        <T id="li-5" role="label" style={{ color: "#4a4741", marginTop: 10 }}>at the two smaller budgets, sketches alone fall behind; one refresh reroutes every question</T>
        <T id="li-6" role="label" style={{ color: "#146B66", marginTop: 6, fontWeight: 700, opacity: prog(t, tHyb - 0.2, 0.4) }}>→ why the hybrids exist</T>
      </Panel>
      <div style={{ position: "absolute", left: 192, top: 190, width: 1536, opacity: prog(t, tSim - 0.2, 0.5) }}>
        <T id="li-7" role="title" style={{ color: "#F7F3EA", fontWeight: 760, fontStretch: "110%", marginBottom: 26 }}>What this study can't tell us yet</T>
        <IconTiles t={t} dark w={366} gap={24} tiles={[
          { id: "l1", Icon: Database, label: "One dataset, one model", sub: "other data may differ", at: tSim, color: C.amber },
          { id: "l2", Icon: Repeat, label: "Practice runs share data", sub: "with the test runs", at: tSim + 1.2, color: C.amber },
          { id: "l3", Icon: Timer, label: "Bytes, not delay", sub: "network delay not measured", at: tBytes, color: C.amber },
          { id: "l4", Icon: Receipt, label: "Some costs uncharged", sub: "coordinator memory, extra shard work", at: tBytes + 1.6, color: C.amber },
        ]} />
      </div>
    </AbsoluteFill>
  );
};

// 29 extra searches per epoch (STS+R, B = 4) spread over 200 vs 800 questions: 1 in 7 vs 1 in 28
const Spread: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const rows: [number, string][] = [[200, "200 questions: 1 in 7 gets one"], [800, "800 questions: 1 in 28 gets one"]];
  return (
    <div style={{ marginTop: 16 }}>
      {rows.map(([n, lbl], r) => {
        const p = prog(t, at + r * 1.6, 1.2);
        const lit = new Set(Array.from({ length: 29 }, (_, i) => Math.floor((i + 0.5) * n / 29)));
        return (
          <div key={n} style={{ marginBottom: 12, opacity: prog(t, at + r * 1.6, 0.4) }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 2, width: 660 }}>
              {Array.from({ length: n }, (_, i) => (
                <div key={i} style={{ width: n === 200 ? 8 : 4, height: n === 200 ? 8 : 4, borderRadius: 1,
                  background: lit.has(i) && i / n <= p ? "#1F8A84" : "#CFC8BB" }} />
              ))}
            </div>
            <T id={`sp-${n}`} role="label" style={{ color: "#4a4741", marginTop: 4 }}>{lbl}</T>
          </div>
        );
      })}
    </div>
  );
};
