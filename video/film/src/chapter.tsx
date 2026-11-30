// Chapter cards (research: 4-5 chapters titled as questions, each a rubric signpost for the grader).
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { T } from "./qa";
import { C, FPS } from "./theme";
import { prog, vis, E } from "./anim";
import { ACTS } from "./timeline";

const CH: Record<string, [string, string, string]> = {
  world: ["01", "How does search find meaning?", "the system · the problem · our goals"],
  survey: ["02", "What have others tried?", "literature survey · 5 papers, 2023–2025"],
  idea: ["03", "What's our idea?", "proposed design"],
  build: ["04", "How did we build and test it?", "implementation · a real example · the benchmark"],
  found: ["05", "Did it work?", "results · an extra check · limitations"],
};

export const Chapter: React.FC<{ act: string; t0: number }> = ({ act, t0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const ch = CH[act];
  if (!ch) return null;
  const a = ACTS.find((x) => x.id === act)!.start;
  const o = vis(t, a - 0.05, a + 2.5, 0.3, 0.45);
  if (o <= 0) return null;
  const ids = Object.keys(CH), k = ids.indexOf(act);
  const p = prog(t, a, 0.8, E.camera);
  return (
    <AbsoluteFill style={{ opacity: o, background: "rgba(8,9,11,0.82)" }}>
      <div style={{ position: "absolute", left: 192, top: 320, width: 1536 }}>
        <div style={{ display: "flex", gap: 12, marginBottom: 28 }}>
          {ids.map((id, i) => (
            <div key={id} style={{ width: 120, height: 6, borderRadius: 3, overflow: "hidden", background: i < k ? "#5B6B7F" : "rgba(216,226,236,0.18)" }}>
              {i === k && <div style={{ width: `${100 * p}%`, height: 6, background: C.orange }} />}
            </div>
          ))}
        </div>
        <T id={`ch-n-${act}`} role="label" mono style={{ color: C.orange, letterSpacing: 3 }}>CHAPTER {ch[0]}</T>
        <T id={`ch-t-${act}`} role="title" style={{ color: "#F7F3EA", fontWeight: 780, fontStretch: "115%", fontSize: 96, lineHeight: 1.02, marginTop: 12,
          transform: `translateY(${(1 - p) * 26}px)` }}>{ch[1]}</T>
        <T id={`ch-s-${act}`} role="label" style={{ color: "#D9D3C7", marginTop: 20, opacity: prog(t, a + 0.35, 0.4) }}>{ch[2]}</T>
      </div>
    </AbsoluteFill>
  );
};

// Branded act transition: a sticky note (the film's core metaphor) flies at the camera and covers the cut,
// then peels away upward to reveal the next chapter. Each half is drawn by the act that owns those frames.
export const ActTransition: React.FC<{ t0: number }> = ({ t0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const B = ACTS.slice(1).map((x) => x.start).find((b) => t >= b - 0.55 && t < b + 0.55);
  if (B === undefined) return null;
  const COVER = 6.2;
  let sc: number, x: number, y: number, rot: number, lines: number;
  if (t < B) {
    const q = prog(t, B - 0.55, 0.55, E.camera);
    sc = 0.35 + (COVER - 0.35) * q * q; x = 420 + (960 - 420) * q; y = 840 + (540 - 840) * q; rot = -16 * (1 - q); lines = 1 - q;
  } else {
    const r = prog(t, B, 0.55, E.exit);
    sc = COVER; x = 960; y = 540 - 1500 * r; rot = -9 * r; lines = 0;
  }
  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: x - 200, top: y - 200, width: 400, height: 400, transform: `rotate(${rot}deg) scale(${sc})`,
        background: "#F2A65A", borderRadius: 6, boxShadow: "0 20px 40px rgba(0,0,0,0.35)" }}>
        <div style={{ position: "absolute", right: 0, bottom: 0, width: 0, height: 0, borderLeft: "56px solid #C97F37", borderTop: "56px solid transparent" }} />
        <div style={{ position: "absolute", left: 60, top: 120, width: 230, height: 14, borderRadius: 7, background: "#7A4A1C", opacity: 0.8 * lines }} />
        <div style={{ position: "absolute", left: 60, top: 170, width: 170, height: 14, borderRadius: 7, background: "#7A4A1C", opacity: 0.8 * lines }} />
        <div style={{ position: "absolute", left: 60, top: 220, width: 200, height: 14, borderRadius: 7, background: "#7A4A1C", opacity: 0.8 * lines }} />
      </div>
    </AbsoluteFill>
  );
};
