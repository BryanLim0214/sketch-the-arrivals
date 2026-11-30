// Act 4 — The idea, in blueprint style: classic options -> the mismatch -> building a real 50-byte sketch
// (real rotation, real sign bits from repo-v3's SketchCodec) -> the block diagram of STS -> hybrids.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { T } from "../qa";
import { C, FPS } from "../theme";
import { cue, scene } from "../timeline";
import { prog, vis, E, mix } from "../anim";
import passage from "../data/passage.json";
import example from "../../public/data/example.json";
import { Shelf } from "../sticky";
import { Stage, orbitCam, project, Cam } from "../world/Stage";
import { Library, roomPos } from "../world/Library";
import { Chip } from "../ui";
import { camAt } from "../anim";

const BP = "#0E1620", GRID = "rgba(140,170,200,0.10)", LINE = "#D8E2EC", DIM = "#7F93AB";
const P = passage as unknown as { vec: number[]; rotated: number[]; signs: number[]; alpha: number; q_true: number; q_est: number };

export const ActIdea: React.FC<{ t0?: number }> = ({ t0 = 0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const sI = scene("insight"), sS = scene("sketch"), sA = scene("architecture"), sH = scene("hybrids");
  const pan = Math.sin(t * 0.07) * 18;
  return (
    <AbsoluteFill style={{ background: BP }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${GRID} 1px, transparent 1px), linear-gradient(90deg, ${GRID} 1px, transparent 1px)`,
        backgroundSize: "48px 48px", backgroundPosition: `${pan}px ${pan * 0.6}px` }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, transparent 40%, rgba(5,8,12,0.65))" }} />
      <Insight t={t} a={sI.start} b={scene("kumar_sketch").end} />
      <Sketch t={t} a={sS.start + 0.05} b={sA.start + 0.2} />
      <Architecture t={t} a={sA.start - 0.3} b={scene("kumar_hybrids").start + 0.6} />
      <HybridsWorld t={t} a={scene("kumar_hybrids").start + 0.2} b={sH.end + 0.5} />
    </AbsoluteFill>
  );
};

const Mono: React.FC<{ id: string; children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ id, children, color = LINE, size = 32, style }) => (
  <T id={id} role="label" mono style={{ color, fontSize: size, ...style }}>{children}</T>
);

// ---------------------------------------------------------------- insight
const Insight: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("insight", p, n);
  const tR = c("refresh"), tE = c("hard-to-route"), tP = c("push"), tNone = c("None was best"), tMis = c("mismatch");
  const tSum = c("A summary"), tMiss = c("every miss"), tPoint = c("point at"), tTitle = c("Sketch the arrivals");
  const tLib = c("library terms"), tRewrite = c("instead of rewriting");
  const opts = [
    { k: "refresh", at: tR, label: "Refresh a few summaries" },
    { k: "extra", at: tE, label: "Search a third shard" },
    { k: "push", at: tP, label: "Copy new vectors over" },
  ];
  const phase2 = prog(t, tMis - 0.2, 0.8, E.camera);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 120 }}>
        <Mono id="in-h" color="#F2A65A" style={{ letterSpacing: 2, opacity: 1 - prog(t, b - 0.9, 0.3) }}>WHAT WE TRIED FIRST · OUR EARLIER STUDY</Mono>
      </div>
      <div style={{ position: "absolute", left: 192, top: 180, display: "flex", flexDirection: "column", gap: 18, opacity: 1 - phase2 }}>
        {opts.map((op, i) => (
          <div key={op.k} style={{ width: 1536, height: 170, display: "flex", alignItems: "center", gap: 40, borderBottom: `2px solid rgba(216,226,236,0.25)`, padding: "6px 10px", opacity: Math.max(0.28 * prog(t, a + 2.4, 0.6), prog(t, op.at - 0.2, 0.5)),
            transform: `translateX(${(1 - prog(t, op.at - 0.2, 0.6)) * -24}px)` }}>
            <div style={{ transform: "scale(0.62)", transformOrigin: "left center", width: 270, height: 150 }}><OptionGlyph kind={op.k} p={prog(t, op.at, 1.2)} /></div>
            <T id={`in-o${i}`} role="title" style={{ color: LINE, fontWeight: 680, width: 820, fontSize: 60 }}>{op.label}</T>
            <Mono id={`in-x${i}`} color="#F2A65A" size={40} style={{ opacity: prog(t, tNone + i * 0.15, 0.4), whiteSpace: "nowrap" }}>✗ no single winner</Mono>
          </div>
        ))}
      </div>
      {/* the mismatch, drawn as the library analogy */}
      <div style={{ position: "absolute", left: 192, top: 128, width: 1536, height: 560, opacity: phase2 }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 700, opacity: prog(t, tSum - 0.2, 0.5) }}>
          <Shelf mode="note" w={530} pIn={prog(t, tSum - 0.2, 0.8)} pNote={prog(t, tSum + 0.3, 0.6)} pRewrite={prog(t, tRewrite - 0.1, 1.2)} />
          <T id="in-sum" role="body" style={{ color: LINE, fontWeight: 650, marginTop: 6 }}>A summary describes a whole shard</T>
          <div style={{ position: "relative", height: 48 }}>
            <Mono id="in-sumb" color={DIM} style={{ position: "absolute", left: 0, top: 4, whiteSpace: "nowrap", opacity: 1 - prog(t, tRewrite, 0.4) }}>the room's note: 24,576 bytes</Mono>
            <Mono id="in-sumr" color={C.orange} style={{ position: "absolute", left: 0, top: 4, whiteSpace: "nowrap", opacity: prog(t, tRewrite, 0.4) }}>rewrite the whole note: 24,576 B</Mono>
          </div>
        </div>
        <div style={{ position: "absolute", left: 820, top: 0, width: 716, opacity: prog(t, tMiss - 0.2, 0.5) }}>
          <Shelf mode="sticky" w={530} pIn={prog(t, tMiss - 0.2, 0.8)} pNew={prog(t, tMiss + 0.2, 0.8)} pSticky={prog(t, tLib, 1.6)} />
          <T id="in-miss" role="body" style={{ color: LINE, fontWeight: 650, marginTop: 6 }}>Each miss we care about: one new passage</T>
          <div style={{ position: "relative", height: 48 }}>
            <Mono id="in-missb" color="#F2A65A" style={{ position: "absolute", left: 0, top: 4, whiteSpace: "nowrap", opacity: prog(t, tLib + 0.3, 0.5) }}>a sticky note per new book: 50 B</Mono>
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 192, top: 716, opacity: prog(t, tTitle - 0.1, 0.6) }}>
        <T id="in-title" role="title" style={{ color: "#F7F3EA", fontWeight: 760, fontStretch: "115%", fontSize: 72 }}>
          Sketch the <span style={{ color: C.orange }}>arrivals</span>, not the shards.
        </T>
      </div>
    </AbsoluteFill>
  );
};

const OptionGlyph: React.FC<{ kind: string; p: number }> = ({ kind, p }) => (
  <svg width={424} height={230} viewBox="0 0 424 230">
    <circle cx={212} cy={200} r={20} fill="#0B0D10" stroke="#F2A65A" strokeWidth={3} />
    {[60, 140, 284, 364].map((x, i) => <rect key={i} x={x - 26} y={30} width={52} height={60} rx={8} fill="none" stroke={DIM} strokeWidth={3} />)}
    {kind === "refresh" && <>
      <rect x={258} y={30} width={52} height={60} rx={8} fill="none" stroke={LINE} strokeWidth={3} />
      <path d={`M 284 95 Q 260 150 222 ${mix(95, 182, p)}`} fill="none" stroke={LINE} strokeWidth={4} strokeDasharray="300" strokeDashoffset={300 * (1 - p)} />
      <rect x={196} y={120} width={36} height={44} rx={5} fill={DIM} opacity={p} />
    </>}
    {kind === "extra" && [60, 140, 284].map((x, i) => (
      <path key={i} d={`M 212 182 Q ${(212 + x) / 2} 110 ${x} 92`} fill="none" stroke={i === 2 ? "#F2A65A" : "#5FB3AE"} strokeWidth={4}
        strokeDasharray="300" strokeDashoffset={300 * (1 - Math.min(1, p * (i === 2 ? 1 : 1.5)))} />
    ))}
    {kind === "push" && Array.from({ length: 6 }, (_, i) => (
      <rect key={i} x={mix(352, 200 + i * 4, p)} y={mix(90, 170, p) + i * 3} width={22} height={8} fill={C.orange} opacity={0.4 + 0.1 * i} />
    ))}
  </svg>
);

// ---------------------------------------------------------------- sketch
const Sketch: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("sketch", p, n);
  const tRot = c("rotates"), tSeed = c("shared number"), tSign = c("positive or negative"), tBit = c("one bit each"), tFifty = c("fifty bytes");
  const t492 = c("five hundred"), tEst = c("estimate a match"), t98 = c("ninety-eight percent");
  const rot = prog(t, tRot, 1.6, E.camera), sign = prog(t, tSign, 0.9), bits = prog(t, tBit, 1.0, E.camera);
  const stat = prog(t, tEst - 0.3, 0.6);
  const W = 1536, bw = W / 384;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 120 }}>
        <Mono id="sk-h" color="#F2A65A" style={{ letterSpacing: 2, opacity: prog(t, a + 0.45, 0.3) * (1 - prog(t, b - 0.9, 0.3)) }}>BUILDING A SKETCH · REAL VALUES FROM OUR CODE</Mono>
      </div>
      {/* bars: original -> rotated -> signs; then fold into a 24x16 bit grid */}
      <div style={{ position: "absolute", left: 192, top: 200, width: W, height: 260, opacity: 1 - bits }}>
        {P.vec.map((x, i) => {
          const r = P.rotated[i];
          const v = mix(x, r, rot);
          const h0 = Math.min(120, Math.abs(v) * 1000);
          const h = mix(h0, 60, sign);
          const pos = (sign > 0.5 ? P.signs[i] > 0 : v >= 0);
          return <div key={i} style={{ position: "absolute", left: i * bw, top: 130 - (pos ? h : 0), width: Math.max(1.5, bw - 1), height: h,
            background: pos ? LINE : C.orange, opacity: 0.95 }} />;
        })}
        <div style={{ position: "absolute", left: 0, top: 130, width: W, height: 2, background: DIM }} />
      </div>
      <div style={{ position: "absolute", left: 192, top: 470, width: 1536, height: 60, opacity: 1 - bits }}>
        <Mono id="sk-l1" style={{ position: "absolute", left: 0, top: 0, opacity: 1 - prog(t, tRot, 0.4) }}>384 numbers of one new passage</Mono>
        <Mono id="sk-l2" color="#F2A65A" style={{ position: "absolute", left: 0, top: 0, opacity: vis(t, tRot + 0.3, tSign) }}>rotated by R · R built from a shared seed, never sent</Mono>
        <Mono id="sk-l3" color={LINE} style={{ position: "absolute", left: 0, top: 0, opacity: vis(t, tSign + 0.2, tBit + 0.2) }}>keep only the sign: + or −</Mono>
      </div>
      {/* bit grid */}
      <div style={{ position: "absolute", left: 192, top: 200, opacity: bits * (1 - 0.7 * stat) }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(48, 18px)", gap: 3 }}>
          {P.signs.map((s, i) => <div key={i} style={{ width: 18, height: 18, borderRadius: 3, background: s > 0 ? LINE : C.orange,
            opacity: prog(t, tBit + (i / 384) * 0.8, 0.2) }} />)}
        </div>
        <div style={{ display: "flex", gap: 24, alignItems: "center", marginTop: 26 }}>
          <Mono id="sk-b48" color={LINE} size={40}>384 bits = 48 bytes</Mono>
          <Mono id="sk-b2" color="#F2A65A" size={40} style={{ opacity: prog(t, tFifty - 1.0, 0.4) }}>+ 2-byte scale ({P.alpha.toFixed(3)})</Mono>
          <div style={{ opacity: prog(t, tFifty, 0.4), background: C.orange, borderRadius: 10, padding: "8px 18px" }}>
            <Mono id="sk-50" color="#0E1620" size={40} style={{ fontWeight: 700 }}>= 50 B</Mono>
          </div>
        </div>
      </div>
      {/* scale vs summary */}
      <div style={{ position: "absolute", left: 1210, top: 470, width: 520, opacity: vis(t, t492 - 0.2, tEst - 0.4) }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 26 }}>
          <div style={{ width: 222, height: 222, background: DIM, borderRadius: 6 }} />
          <div style={{ width: 10, height: 10, background: C.orange, borderRadius: 2 }} />
        </div>
        <Mono id="sk-492" color={LINE} style={{ marginTop: 12, whiteSpace: "nowrap" }}>one summary = 491 sketches</Mono>
      </div>
      {/* estimate */}
      <div style={{ position: "absolute", left: 192, top: 500, width: 1536, opacity: stat }}>
        <Mono id="sk-eq" color={LINE} size={38} style={{ whiteSpace: "nowrap" }}>estimated match = how well the question fits the stored signs</Mono>
        <Mono id="sk-eq2" color={DIM} size={32} style={{ marginTop: 6 }}>{"score(q, x) ≈ ⟨Rq, signs⟩ / (√384 · scale)"}</Mono>
        <div style={{ display: "flex", gap: 36, marginTop: 22 }}>
          <div style={{ width: 740 }}>
            <Mono id="sk-ex" color={DIM}>vs the soup question (real)</Mono>
            <Mono id="sk-ex2" color={LINE} size={34} style={{ marginTop: 6, whiteSpace: "nowrap" }}>true {P.q_true.toFixed(3)} · from 50 B: {P.q_est.toFixed(3)}</Mono>
          </div>
          <div style={{ width: 760, opacity: prog(t, t98 - 0.3, 0.5) }}>
            <T id="sk-98" role="title" mono style={{ color: C.orange, fontSize: 72, fontWeight: 600, lineHeight: 1 }}>98.2%</T>
            <Mono id="sk-98b" color={LINE} style={{ marginTop: 6, whiteSpace: "nowrap" }}>the top estimate was a true top-10 match</Mono>
            <Mono id="sk-98c" color={DIM} style={{ whiteSpace: "nowrap" }}>sketch test: 1,000 questions, 20,000 passages</Mono>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- architecture (block diagram / workflow)
const Box: React.FC<{ id: string; x: number; y: number; w: number; h: number; title: string; sub?: string; on: number; hot?: number; accent?: string }> =
  ({ id, x, y, w, h, title, sub, on, hot = 0, accent = "#F2A65A" }) => (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 14, border: `2px solid ${hot > 0.05 ? accent : LINE}`,
      background: `rgba(${hot > 0.05 ? "227,82,5" : "20,30,42"},${0.25 + hot * 0.25})`, opacity: on, padding: "14px 18px",
      boxShadow: hot > 0.05 ? `0 0 ${30 * hot}px rgba(227,82,5,0.45)` : "none" }}>
      <T id={`${id}-t`} role="label" style={{ color: "#F4EFE6", fontWeight: 700 }}>{title}</T>
      {sub && <T id={`${id}-s`} role="label" mono style={{ color: "#AFC0D3", fontSize: 32, marginTop: 4 }}>{sub}</T>}
    </div>
  );

const Arrow: React.FC<{ d: string; p: number; color?: string; pulse?: number }> = ({ d, p, color = LINE, pulse = -1 }) => (
  <>
    <path d={d} fill="none" stroke={color} strokeWidth={3} strokeDasharray="1400" strokeDashoffset={1400 * (1 - p)} markerEnd={p > 0.98 ? "url(#arr)" : undefined} />
    {pulse >= 0 && pulse <= 1 && <path d={d} fill="none" stroke={C.orange} strokeWidth={7} strokeDasharray="40 1400" strokeDashoffset={-pulse * 1400 + 40} />}
  </>
);

const Architecture: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.6);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("architecture", p, n), h = (p: string, n = 0) => cue("hybrids", p, n);
  const tName = c("sketch-triggered"), tQuarter = c("quarter"), tRest = c("The rest"), tUsual = c("usual two"), tBar = c("tenth-best");
  const tRank = c("for every shard"), tStrong = c("The strongest"), tCut = c("clears a cutoff"), tNever = c("never sees");
  const tR = h("STS plus R"), tA = h("STS plus A");
  const on = (x: number) => Math.max(0.22 * prog(t, a + 0.6, 0.8), prog(t, x - 0.2, 0.5));
  const hot = (x: number, d = 2.2) => vis(t, x, x + d, 0.2, 0.5);
  const flow = (x: number) => Math.max(-1, Math.min(2, (t - x) / 1.2));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 112, display: "flex", alignItems: "baseline", gap: 30 }}>
        <Mono id="ar-h" color="#F2A65A" style={{ letterSpacing: 2, opacity: prog(t, a + 0.45, 0.3) }}>PROPOSED DESIGN · ONE ROUND</Mono>
        <T id="ar-name" role="body" style={{ color: "#F7F3EA", fontWeight: 720, opacity: on(tName) }}>Sketch-triggered search (STS)</T>
      </div>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs><marker id="arr" markerWidth={12} markerHeight={12} refX={8} refY={6} orient="auto"><path d="M0,0 L12,6 L0,12 z" fill={LINE} /></marker></defs>
        <Arrow d="M 470 300 L 640 300" p={on(tQuarter) * 1} pulse={flow(tQuarter)} />
        <Arrow d="M 1104 285 L 1150 285" p={on(tQuarter)} pulse={flow(tQuarter + 0.6)} />
        <Arrow d="M 372 655 L 470 655" p={on(tUsual)} />
        <Arrow d="M 790 655 L 900 655" p={on(tBar)} pulse={flow(tBar)} />
        <Arrow d="M 1260 655 L 1360 655" p={on(tRank)} pulse={flow(tRank)} />
        <Arrow d="M 1490 500 L 1490 560" p={on(tCut)} color="#F2A65A" />
        <Arrow d="M 1300 400 L 1300 560" p={on(tRank)} color="#F2A65A" />
      </svg>
      {/* top row: shards -> budget split -> coordinator store */}
      <Box id="ar-shards" x={192} y={220} w={278} h={160} title="32 shards" sub="new passages" on={on(tName)} />
      <div style={{ position: "absolute", left: 640, top: 210, width: 460, opacity: on(tQuarter) }}>
        <T id="ar-bud" role="label" style={{ color: "#F4EFE6", fontWeight: 700, whiteSpace: "nowrap" }}>budget per round (B = 4)</T>
        <div style={{ display: "flex", height: 54, marginTop: 10, borderRadius: 8, overflow: "hidden", border: `2px solid ${LINE}` }}>
          <div style={{ width: `${25 * prog(t, tQuarter, 0.8)}%`, background: C.orange }} />
          <div style={{ flex: 1, background: `rgba(95,179,174,${0.25 + 0.5 * prog(t, tRest, 0.6)})` }} />
        </div>
        <div style={{ marginTop: 8 }}>
          <Mono id="ar-b1" color="#F2A65A" style={{ whiteSpace: "nowrap", lineHeight: 1.05 }}>25%: sketches, now</Mono>
          <Mono id="ar-b2" color="#8FD3CE" style={{ opacity: prog(t, tRest, 0.5), whiteSpace: "nowrap", lineHeight: 1.05, marginTop: 4 }}>75%: extra searches</Mono>
        </div>
      </div>
      <Box id="ar-store" x={1150} y={210} w={578} h={190} title="coordinator" sub="summaries + sketches" on={on(tQuarter)} hot={hot(tQuarter + 0.8)} />
      {/* bottom row: per-question workflow */}
      <Box id="ar-q" x={192} y={580} w={180} h={150} title="question" on={on(tUsual)} />
      <Box id="ar-route" x={470} y={580} w={320} h={150} title="usual route" sub="2 shards" on={on(tUsual)} hot={hot(tUsual)} accent="#5FB3AE" />
      <Box id="ar-tau" x={900} y={580} w={360} h={150} title="the bar" sub="10th-best score" on={on(tBar)} hot={hot(tBar)} />
      <Box id="ar-ev" x={1360} y={560} w={368} h={190} title="extra search" sub="≤ 2 per question" on={on(tRank)} hot={hot(tStrong, 2.6)} />
      <Box id="ar-cut" x={1360} y={430} w={368} h={70} title="cutoff: learned last round" on={on(tCut)} hot={hot(tCut)} />
      {/* the decision, with the real example's numbers (round 19, soup question; repo-v3 trace) */}
      <DecisionMini t={t} on={on(tRank)} tCut={tCut} tStrong={tStrong} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- hybrids, in the 3D library (mixes 3D into the blueprint act)
const HybridsWorld: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.6, 0.45);
  if (o <= 0) return null;
  const h = (p: string, n = 0) => cue("hybrids", p, n);
  const tBoth = h("Both add"), tR = h("STS plus R"), tA = h("STS plus A");
  const R_ROOM = 17, A_YES = 9, A_NO = 3;
  const toward = (r: number, dist = 0.62, hgt = 7.6): Cam => {
    const [x, , z] = roomPos(r);
    return { pos: [x * 0.12 - z * dist, hgt, z * 0.12 + x * dist], target: [x * 0.55, 0.9, z * 0.55], fov: 36 };
  };
  const cam = camAt([
    { t: a, cam: orbitCam(2.2, 24, 12.5, [0, 0.8, 0], 34) },
    { t: tR + 0.3, cam: toward(R_ROOM), d: 2.2 },
    { t: tA - 0.3, cam: orbitCam(3.4, 21, 10.5, [0, 0.8, 0], 34), d: 2.6 },
  ], t);
  const fR = prog(t, tR + 1.4, 1.2), fA = prog(t, tA + 2.3, 1.2);
  const staleRooms: Record<number, number> = {};
  for (let i = 0; i < 32; i++) staleRooms[i] = 0.7;
  if (fR >= 1) staleRooms[R_ROOM] = 0;
  if (fA >= 1) staleRooms[A_YES] = 0;
  const refreshCard = t < tA + 2.2 ? { room: R_ROOM, p: fR } : { room: A_YES, p: fA };
  const tags = t > tBoth - 0.6 ? [R_ROOM, A_YES, A_NO, 22, 12, 26].map((room, k) => ({ room, p: ((t - tBoth) * 0.42 + k * 0.17 + 1) % 1 })) : [];
  const pt = (r: number) => { const [x, , z] = roomPos(r); return project(cam, [x, 3.0, z]); };
  const pR = pt(R_ROOM), pY = pt(A_YES), pN = pt(A_NO);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Stage cam={cam} bloom={0.8} dof={0.6}>
        <Library cardsVisible={1} cardStale={0} staleRooms={staleRooms} refreshCard={refreshCard}
          newCubes={{ [R_ROOM]: 16, [A_YES]: 6, [A_NO]: 3, 22: 3 }} litRooms={{ [R_ROOM]: 0.6 * vis(t, tR, tA, 0.4, 0.4), [A_YES]: 0.6 * prog(t, tA + 1.0, 0.5), [A_NO]: 0.25 * prog(t, tA + 1.0, 0.5) }} tags={tags} />
      </Stage>
      <div style={{ position: "absolute", left: 192, top: 112, background: "rgba(10,11,14,0.82)", borderRadius: 14, padding: "12px 20px", opacity: prog(t, a + 0.3, 0.5) }}>
        <Mono id="hw-h" color="#F2A65A" style={{ letterSpacing: 2 }}>TWO HYBRIDS · SKETCHES + NOTE REFRESHES</Mono>
      </div>
      <Chip id="hw-sk" t={t} a={tBoth + 0.3} b={tR - 0.2} x={960} y={220} text="sketches keep flowing to the desk" color={C.amber} />
      <Chip id="hw-r" t={t} a={tR + 0.6} b={tA - 0.4} x={pR.x} y={Math.max(pR.y - 120, 220)} text="STS+R: refresh the busiest room, every round" color="#F2A65A" />
      <Chip id="hw-y" t={t} a={tA + 1.0} b={b} x={pY.x} y={Math.max(pY.y - 120, 220)} text="worth it? ✓ refresh" color="#8FD3CE" />
      <Chip id="hw-n" t={t} a={tA + 1.4} b={b} x={pN.x} y={Math.max(pN.y - 120, 220)} text="worth it? ✗ skip" color="#D9D3C7" />
    </AbsoluteFill>
  );
};

// Real margins from the worked example (best sketch score minus the bar), and the learned cutoff.
const DecisionMini: React.FC<{ t: number; on: number; tCut: number; tStrong: number }> = ({ t, on, tCut, tStrong }) => {
  const ex = example as unknown as { margins: (number | null)[]; theta: number };
  const rows = [30, 31, 25].map((r) => ({ r, m: ex.margins[r] as number }));
  const X0 = 360, SC = 1700;   // px per unit margin
  const cutOn = prog(t, tCut - 0.2, 0.5), pick = prog(t, tStrong - 0.1, 0.5);
  return (
    <div style={{ position: "absolute", left: 192, top: 414, width: 1100, height: 150, opacity: on }}>
      <Mono id="dm-h" color={DIM} size={32} style={{ whiteSpace: "nowrap", lineHeight: 1 }}>real example: each skipped room vs. the bar</Mono>
      {rows.map((x, i) => {
        const chosen = x.m > ex.theta;
        const col = pick > 0.5 ? (chosen ? "#5FB3AE" : "#F2A65A") : LINE;
        return (
          <div key={x.r} style={{ position: "absolute", left: 0, top: 46 + i * 34, display: "flex", alignItems: "center" }}>
            <Mono id={`dm-r${x.r}`} color={LINE} size={32} style={{ width: X0, whiteSpace: "nowrap", lineHeight: 1 }}>room {x.r}</Mono>
            <div style={{ width: Math.max(4, x.m * SC * prog(t, 0, 1) * on), height: 18, borderRadius: 4, background: col }} />
            <Mono id={`dm-v${x.r}`} color={col} size={32} style={{ marginLeft: 12, whiteSpace: "nowrap", lineHeight: 1, opacity: pick }}>{chosen ? "extra search" : "skip (below cutoff)"}</Mono>
          </div>
        );
      })}
      <div style={{ position: "absolute", left: X0 + ex.theta * SC, top: 42, width: 0, height: 106, borderLeft: "3px dashed #F2A65A", opacity: cutOn }} />
    </div>
  );
};
