// Act 5 — Implementation (rubric: 7 marks with Act 6): tools, real code snapshots (repo-v3), the real per-query trace
// (epoch 19, "how long does chicken tortilla soup last in fridge"), and the benchmark setup.
import React from "react";
import { AbsoluteFill, useCurrentFrame, staticFile, Img } from "remotion";
import { Stage, orbitCam, project, Cam } from "../world/Stage";
import { Library, roomPos } from "../world/Library";
import { T } from "../qa";
import { Chip, Panel } from "../ui";
import { C, FPS } from "../theme";
import { cue, scene } from "../timeline";
import { camAt, prog, vis, E, mix, drift } from "../anim";
import example from "../../public/data/example.json";
import passage from "../data/passage.json";

const INK = "#0E0F12";
const EX = example as unknown as { margins: (number | null)[]; theta: number; tau: number; chosen: number[]; base_shards: number[]; gt: { id: number; shard: number; returned: boolean }[] };
const PSG = passage as unknown as { returned_text: Record<string, string>; returned_order: string[] };

const SKETCH_CODE = [
  "def encode(self, vectors):",
  "    x = np.ascontiguousarray(vectors, dtype=np.float32)",
  "    y = x @ self.rotation.T                       # rotate",
  "    signs = np.where(y >= 0.0, 1, -1)            # keep the signs",
  "    corr = np.sum(np.abs(y), axis=1) * self.inv_sqrt_d",
  "    return signs, corr",
];
const DECIDE_CODE = [
  "def decide(self, q_idx, margins_row, searched_row):",
  "    cand = np.where(~searched_row & np.isfinite(margins_row))[0]",
  "    order = cand[np.argsort(-margins_row[cand])]",
  "    top = order[: self.variant.max_extra_per_query]",
  "    for s in top:",
  "        if self.used >= self.allowed: break",
  "        if margins_row[s] >= self.theta:",
  "            chosen.append(int(s)); self.used += 1",
];

export const ActBuild: React.FC<{ t0?: number }> = ({ t0 = 0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const sImpl = scene("impl"), sEx = scene("example"), sSet = scene("setup");
  return (
    <AbsoluteFill style={{ background: INK }}>
      <Impl t={t} a={sImpl.start} b={sEx.start - 0.1} />
      <Example t={t} a={sEx.start} b={sSet.start - 0.1} />
      <AbsoluteFill style={{ transform: drift(t) }}><Setup t={t} a={sSet.start} b={sSet.end} /></AbsoluteFill>
    </AbsoluteFill>
  );
};

const CodeWindow: React.FC<{ id: string; lines: string[]; x: number; y: number; w: number; o: number; hl: number[]; file: string; tilt: number; big?: boolean }> = ({ id, lines, x, y, w, o, hl, file, tilt, big }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, transform: `perspective(1600px) rotateY(${tilt}deg)`, transformOrigin: "left center",
    background: "#15171C", borderRadius: 18, border: "1px solid rgba(255,255,255,0.10)", boxShadow: "0 40px 80px rgba(0,0,0,0.55)", overflow: "hidden" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 20px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
      {["#E35205", "#C9A227", "#1F8A84"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c, opacity: 0.85 }} />)}
      <T id={`${id}-file`} role="label" mono style={{ color: "#A9B3C1", fontSize: 32, marginLeft: 12 }}>{file}</T>
    </div>
    <div style={{ padding: "16px 0" }}>
      {lines.map((l, i) => (
        <div key={i} style={{ display: "flex", background: hl.includes(i) ? "rgba(227,82,5,0.16)" : "transparent", padding: "3px 22px" }}>
          <T id={`${id}-ln${i}`} role="code" mono style={{ color: "#5D6675", width: 50, fontSize: 32, flexShrink: 0 }}>{i + 1}</T>
          <T id={`${id}-l${i}`} role="code" mono style={{ color: hl.includes(i) ? "#FFD9C2" : "#D7DEE8", fontSize: big ? 34 : 32, whiteSpace: "pre" }}>{l}</T>
        </div>
      ))}
    </div>
  </div>
);

const Impl: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("impl", p, n);
  const tPy = c("Python"), tFaiss = c("Faiss"), tHnsw = c("HNSW"), tBus = c("message bus"), tCode = c("real sketch code"), tRot = c("rotate"),
    tSign = c("keep the signs"), tScale = c("one scale"), tRule = c("decision rule"), tTests = c("Twenty-nine");
  const stages: [string, string, string, number][] = [
    ["MS MARCO", "", "100,000 passages", a + 0.3],
    ["Sentence-Transformers", "", "384 numbers each", a + 0.6],
    ["Faiss", "", "shards + exact answers", tFaiss],
    ["hnswlib", "", "HNSW per shard", tHnsw],
    ["Python", "logos/python.svg", "simulator + byte bus", tPy],
  ];
  const codeOn = prog(t, tCode - 0.3, 0.6);
  const hlA = t < tRot ? [] : t < tSign ? [2] : t < tScale ? [3] : [4];
  const ruleOn = prog(t, tRule - 0.2, 0.6);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 112 }}>
        <T id="im-h" role="label" mono style={{ color: C.amber, letterSpacing: 2 }}>IMPLEMENTATION · REPO-V3</T>
      </div>
      <div style={{ position: "absolute", left: 192, top: 190, width: 1536, display: "flex", gap: 34, opacity: (1 - codeOn) * (1 - 0.65 * prog(t, tBus - 0.2, 0.5)) }}>
        {stages.map(([name, logo, sub, at], i) => (
          <div key={name} style={{ width: 280, height: 270, background: "#F6F3EC", borderRadius: 18, padding: "22px 20px", position: "relative", overflow: "hidden",
            opacity: prog(t, Math.max(at, a + 2.7 + i * 0.12) - 0.2, 0.5), transform: `translateY(${(1 - prog(t, Math.max(at, a + 2.7 + i * 0.12) - 0.2, 0.6)) * 22}px)`, boxShadow: "0 30px 60px rgba(0,0,0,0.45)" }}>
            <T id={`im-n${i}`} role="label" mono style={{ color: "#9A3A0A", fontSize: 32 }}>{`0${i + 1}`}</T>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
              {logo && <Img src={staticFile(logo)} style={{ height: 40 }} />}
              <T id={`im-t${i}`} role="label" style={{ color: C.ink, fontWeight: 720, fontSize: 36, lineHeight: 1.08 }}>{name}</T>
            </div>
            <T id={`im-s${i}`} role="label" style={{ color: "#4a4741", marginTop: 12 }}>{sub}</T>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 192, top: 500, width: 1536, opacity: vis(t, tBus, tCode - 0.2), background: "rgba(10,11,14,0.82)",
        borderRadius: 18, padding: "20px 28px", border: "1px solid rgba(255,255,255,0.10)" }}>
        <T id="im-bus" role="body" style={{ color: "#F4EFE6", fontWeight: 650 }}>Message bus: every charged byte is logged.</T>
        <T id="im-bus2" role="body" style={{ color: "#D9D3C7", marginTop: 8 }}>A budgeted method that overspends stops the run.</T>
      </div>
      <CodeWindow id="code-a" lines={SKETCH_CODE} x={192} y={210} w={1536} o={codeOn * (1 - ruleOn)} hl={hlA} file="dvs/sketch.py · SketchCodec.encode" tilt={mix(8, 3, codeOn)} />
      <CodeWindow id="code-b" lines={DECIDE_CODE} x={192} y={190} w={1536} o={ruleOn} hl={t < tRule + 1.2 ? [2] : [5, 6, 7]} file="dvs/evidence.py · EvidenceController.decide" tilt={0} />
      <Chip id="im-tests" t={t} a={tTests - 0.2} b={b} x={192} y={720} align="left" text="29 test functions · 37 pytest cases" color="#8FD3CE" />
    </AbsoluteFill>
  );
};

const Example: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("example", p, n);
  const tEp = c("Round nineteen"), tQ = c("A real question"), tAll = c("All ten"), tRoute = c("usual route"), tNone = c("hold none");
  const tSk = c("But sketches"), tTwo = c("Two extra"), tTenth = c("Two extra") + 2.2, tRR = c("Recent recall");
  const S1 = EX.base_shards, S2 = EX.chosen;
  const cam: Cam = camAt([
    { t: a, cam: orbitCam(2.2, 20, 11, [0, 0.8, 0], 36) },
    { t: tRoute - 0.2, cam: orbitCam(2.5, 17, 8.5, [0, 1.0, 0], 36), d: 2.2 },
    { t: tSk - 0.2, cam: orbitCam(-1.2, 15, 9.5, [roomPos(30)[0] * 0.4, 1, roomPos(30)[2] * 0.4], 36), d: 2.4 },
  ], t);
  const route = prog(t, tRoute, 0.9), extra = prog(t, tTwo - 0.3, 0.9);
  const lit: Record<number, number> = { 30: prog(t, tAll, 1), 31: prog(t, tAll, 1), 25: prog(t, tAll, 1) };
  const cubes: Record<number, number> = { 31: 7 * prog(t, tAll, 1.4), 30: 2 * prog(t, tAll, 1.4), 25: 1 * prog(t, tAll, 1.4) };
  const showBars = prog(t, tSk - 0.1, 0.6) * (1 - prog(t, tTwo + 0.1, 0.5));
  const found = t >= tTwo + 0.8;
  const p30 = project(cam, [roomPos(30)[0], 2.6, roomPos(30)[2]]), p31 = project(cam, [roomPos(31)[0], 2.6, roomPos(31)[2]]);
  const p25 = project(cam, [roomPos(25)[0], 2.6, roomPos(25)[2]]);
  const cx = (x: number) => Math.min(1560, Math.max(360, x));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Stage cam={cam} focus={[0, 1, 0]}>
        <Library cardsVisible={1} cardStale={0.6} litRooms={lit} newCubes={cubes}
          routeRooms={{ [S1[0]]: route * (1 - extra * 0.6), [S1[1]]: route * (1 - extra * 0.6), [S2[0]]: extra, [S2[1]]: extra }}
          orb={t >= tRoute - 0.8 ? { p: prog(t, tRoute - 0.8, 0.8), targets: t < tTwo - 0.3 ? S1 : [...S1, ...S2], arc: t < tTwo - 0.3 ? route : 1 } : null} />
      </Stage>
      <div style={{ position: "absolute", left: 192, top: 112, background: "rgba(10,11,14,0.82)", borderRadius: 14, padding: "12px 20px", opacity: prog(t, a, 0.5) }}>
        <T id="ex-h" role="label" mono style={{ color: C.amber }}>REAL TRACE · round 19 · seed 42 · budget 4 · plain STS</T>
        <T id="ex-h2" role="label" style={{ color: "#D9D3C7", marginTop: 4, opacity: 1 - prog(t, a + 4, 0.6) }}>eight busy shards · a brand-new topic arriving</T>
      </div>
      <div style={{ position: "absolute", left: 192, top: 230, width: 1180, opacity: vis(t, tQ - 0.2, tSk - 0.2) }}>
        <Panel x={0} y={0} w={1180} o={1}>
          <T id="ex-qlab" role="label" mono style={{ color: C.slate }}>MS MARCO question 251172</T>
          <T id="ex-q" role="title" style={{ color: C.ink, fontWeight: 720, fontSize: 60, marginTop: 8 }}>“how long does chicken tortilla soup last in fridge”</T>
          <T id="ex-all" role="body" style={{ color: "#B43F00", fontWeight: 650, marginTop: 14, opacity: prog(t, tAll, 0.5) }}>all 10 true answers came in this round</T>
        </Panel>
      </div>
      <Chip id="ex-none" t={t} a={tNone} b={tSk - 0.3} x={192} y={700} align="left" text={`usual route: shards ${S1[0]} and ${S1[1]} · 0 of 10 found`} />
      {/* real evidence margins for all 32 shards */}
      <MarginBars t={t} o={showBars} tSk={tSk} />
      <Chip id="ex-30" t={t} a={tTwo + 0.4} b={tRR + 0.5} x={cx(p30.x)} y={Math.min(440, Math.max(300, p30.y - 88))} text="shard 30 ✓" color="#8FD3CE" />
      <Chip id="ex-31" t={t} a={tTwo + 0.4} b={tRR + 0.5} x={cx(p31.x)} y={Math.min(440, Math.max(300, p31.y - 88)) + 70} text="shard 31 ✓" color="#8FD3CE" />
      <Chip id="ex-25" t={t} a={tTenth} b={tRR + 0.5} x={1300} y={300} text="shard 25 · just under the cutoff" color={C.amber} />
      <div style={{ position: "absolute", left: 192, top: 470, width: 960, opacity: vis(t, tTwo + 0.6, tRR + 1.5) }}>
        {PSG.returned_order.slice(0, 2).map((id) => [id, PSG.returned_text[id]] as [string, string]).map(([id, txt], i) => (
          <div key={id} style={{ background: "rgba(246,243,236,0.95)", borderRadius: 12, padding: "10px 16px", marginBottom: 10, opacity: prog(t, tTwo + 0.7 + i * 0.25, 0.4) }}>
            <T id={`ex-ans${i}`} role="label" style={{ color: C.ink }}>✓ {txt.split("?")[0].length <= 54 && txt.includes("?") ? txt.split("?")[0] + "?" : txt.slice(0, 52).replace(/\s+\S*$/, "") + "…"}</T>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 1240, top: 470, opacity: prog(t, tRR - 0.1, 0.5), background: "rgba(10,11,14,0.85)", borderRadius: 20, padding: "22px 30px" }}>
        <T id="ex-rr" role="label" style={{ color: "#D9D3C7" }}>recent recall for this question</T>
        <T id="ex-rr2" role="title" mono style={{ color: "#F7F3EA", fontSize: 72, fontWeight: 600, marginTop: 6 }}>
          0% → <span style={{ color: "#8FD3CE" }}>{found ? "90%" : "0%"}</span>
        </T>
      </div>
    </AbsoluteFill>
  );
};

const MarginBars: React.FC<{ t: number; o: number; tSk: number }> = ({ t, o, tSk }) => {
  if (o <= 0.01) return null;
  const W = 1536, H = 230, base = 140, sc = 520;
  const m = EX.margins.map((x) => (x === null ? NaN : x));
  return (
    <div style={{ position: "absolute", left: 192, top: 190, width: W, opacity: o, background: "rgba(10,11,14,0.86)", borderRadius: 18, padding: "18px 24px",
      border: "1px solid rgba(255,255,255,0.10)" }}>
      <T id="mb-t" role="label" style={{ color: "#F4EFE6", fontWeight: 650 }}>how far each skipped shard's best sketch beats the bar (real values)</T>
      <div style={{ position: "relative", height: H, marginTop: 10 }}>
        {m.map((v, i) => {
          const skipped = !EX.base_shards.includes(i) && Number.isFinite(v);
          if (!skipped) return null;
          const h = Math.abs(v) * sc * prog(t, tSk + i * 0.02, 0.5);
          const chosen = EX.chosen.includes(i), near = i === 25;
          return (<React.Fragment key={i}>
            <div style={{ position: "absolute", left: 12 + i * 46, width: 32, top: v >= 0 ? base - h : base, height: h,
              background: chosen ? "#8FD3CE" : near ? C.amber : "#5B6B7F", borderRadius: 3 }} />
            {(chosen || near) && <T id={`mb-id${i}`} role="label" mono style={{ position: "absolute", left: 12 + i * 46 - 4, top: base + (i === 31 ? 92 : 46), width: 44, textAlign: "center",
              color: chosen ? "#8FD3CE" : C.amber, fontSize: 32 }}>{i}</T>}
          </React.Fragment>);
        })}
        <div style={{ position: "absolute", left: 0, right: 0, top: base, height: 2, background: "#D9D3C7" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: base - EX.theta * sc, height: 0, borderTop: `3px dashed ${C.amber}` }} />
        <T id="mb-theta" role="label" mono style={{ position: "absolute", left: 0, top: base - EX.theta * sc - 44, color: C.amber, fontSize: 32 }}>cutoff = {EX.theta.toFixed(3)}: enough evidence to search</T>
        <T id="mb-zero" role="label" mono style={{ position: "absolute", left: 0, top: base + 6, color: "#D9D3C7", fontSize: 32 }}>0 = the bar</T>
      </div>
    </div>
  );
};

const Setup: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.6);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("setup", p, n);
  const tTwo = c("In two"), tTwelve = c("In twelve"), tMeth = c("Twelve methods"), tPilot = c("two practice"), tLock = c("locked"), tBest = c("in each scenario");
  const cell = (on: number, label: string, id: string, w = 150) => (
    <div style={{ width: w, height: 64, borderRadius: 10, background: `rgba(246,243,236,${0.16 + 0.8 * on})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <T id={id} role="label" mono style={{ color: on > 0.5 ? C.ink : "#A9A398", fontSize: 32 }}>{label}</T>
    </div>
  );
  return (
    <AbsoluteFill style={{ opacity: o, background: INK }}>
      <div style={{ position: "absolute", left: 192, top: 112 }}>
        <T id="su-h" role="label" mono style={{ color: C.amber, letterSpacing: 2 }}>BENCHMARK · 14 TEST SCENARIOS</T>
      </div>
      <div style={{ position: "absolute", left: 192, top: 180 }}>
        <T id="su-rh" role="label" style={{ color: "#D9D3C7", marginBottom: 10 }}>where new data lands × what arrives × budget · St = steady mix, NT = new topic</T>
        {[["nearest topic", ["B=4"], tTwo], ["1 busy shard", ["B=2", "B=4", "B=8"], tTwelve], ["8 busy shards", ["B=2", "B=4", "B=8"], tTwelve + 0.4]].map(([name, bs, at], r) => (
          <div key={String(name)} style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 12, opacity: 0.45 + 0.55 * prog(t, Number(at) - 0.2, 0.5) }}>
            <T id={`su-p${r}`} role="label" style={{ width: 300, color: "#F4EFE6", fontWeight: 650 }}>{String(name)}</T>
            {["steady", "new topic"].map((s) => (
              <div key={s} style={{ display: "flex", gap: 8 }}>
                {(bs as string[]).map((bb) => cell(prog(t, Number(at), 0.6), `${s === "steady" ? "St" : "NT"} ${bb}`, `su-c${r}-${s}-${bb}`, 160))}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 192, top: 470, display: "flex", gap: 30, alignItems: "center" }}>
        <div style={{ opacity: prog(t, tMeth - 0.2, 0.5), background: "rgba(246,243,236,0.95)", borderRadius: 16, padding: "16px 22px" }}>
          <T id="su-m" role="body" style={{ color: C.ink, fontWeight: 700 }}>12 earlier methods, reused unchanged</T>
          <T id="su-m2" role="label" mono style={{ color: C.slate, marginTop: 6, fontSize: 32 }}>refresh rules · extra search · push · references</T>
        </div>
      </div>
      <div style={{ position: "absolute", left: 192, top: 610, display: "flex", alignItems: "center", gap: 20 }}>
        {[["2 practice runs", tPilot, "#5B6B7F"], ["rules locked", tLock, C.amber], ["5 test runs", tLock + 0.6, "#1F8A84"]].map(([l, at, col], i) => (
          <React.Fragment key={String(l)}>
            <div style={{ opacity: prog(t, Number(at) - 0.2, 0.5), background: String(col), borderRadius: 12, padding: "12px 20px" }}>
              <T id={`su-s${i}`} role="label" style={{ color: "#F7F3EA", fontWeight: 700 }}>{String(l)}</T>
            </div>
            {i < 2 && <T id={`su-ar${i}`} role="label" style={{ color: "#D9D3C7", opacity: prog(t, Number(at), 0.4) }}>→</T>}
          </React.Fragment>
        ))}
      </div>
      <Chip id="su-best" t={t} a={tBest} b={b} x={192} y={720} align="left" text="each scenario: vs whichever rival did best there" color="#8FD3CE" />
    </AbsoluteFill>
  );
};
