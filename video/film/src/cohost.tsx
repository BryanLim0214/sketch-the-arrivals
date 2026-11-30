// Dr. Kumar as a recurring co-host: whenever she speaks, the scene dims slightly and her card slides in from the right
// with a voice-reactive avatar ring, her question, and a live waveform. Driven by absolute film time, like Chapter.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { T } from "./qa";
import { C, FPS } from "./theme";
import { prog, vis, E } from "./anim";
import { SCENES, TIMING } from "./timeline";
import wave from "./data/wave.json";
import { Mic } from "lucide-react";
import scriptText from "./data/script_text.json";

const KUMAR = SCENES.filter((s) => TIMING[s.id]?.speaker === "priyanka");
const TEXT = scriptText as Record<string, string>;
// her card goes on the side the scene leaves free (recall demo sits on the right)
const LEFT = new Set(["kumar_recall", "kumar_bytes"]);
// backdrop blur over the closing 3D scene stalled the renderer; a slightly stronger dim reads the same
const NOBLUR = new Set(["cameo_end", "kumar_bye"]);

export const CoHost: React.FC<{ t0: number }> = ({ t0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const s = KUMAR.find((x) => t >= x.vo - 0.35 && t <= x.vo + x.dur + 0.45);
  if (!s) return null;
  const a = s.vo - 0.3, b = s.vo + s.dur + 0.45;
  const o = vis(t, a, b, 0.3, 0.35);
  if (o <= 0) return null;
  const env = ((wave as Record<string, number[]>)[s.id] || []);
  const k = Math.max(0, Math.floor((t - s.vo) * 30));
  const lvl = env.length ? (env[Math.min(k, env.length - 1)] ?? 0) * (t <= s.vo + s.dur ? 1 : 0) : 0;
  const slide = prog(t, a, 0.5, E.enter);
  const text = TEXT[s.id] || "";
  const bars = 36;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {NOBLUR.has(s.id)
        ? <AbsoluteFill style={{ background: "rgba(8,9,11,0.68)", opacity: o }} />
        : <AbsoluteFill style={{ background: "rgba(8,9,11,0.55)", backdropFilter: `blur(${6 * o}px)`, opacity: o }} />}
      <div style={{ position: "absolute", left: LEFT.has(s.id) ? 192 : 940, top: 250, width: 716, opacity: o, transform: `translateX(${(1 - slide) * (LEFT.has(s.id) ? -90 : 90)}px)` }}>
        <div style={{ background: "#F6F3EC", borderRadius: 24, padding: "26px 34px 24px 38px", boxShadow: "0 50px 100px rgba(0,0,0,0.55)", borderLeft: `8px solid ${C.teal}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Mic size={34} color={C.teal} strokeWidth={2.4} style={{ transform: `scale(${1 + 0.12 * lvl})` }} />
            <T id={`kh-n-${s.id}`} role="label" style={{ color: C.ink, fontWeight: 740, whiteSpace: "nowrap" }}>Dr. Priyanka Kumar</T>
            <T id={`kh-r-${s.id}`} role="label" style={{ color: "#6B665C", whiteSpace: "nowrap" }}>· synthetic voice</T>
          </div>
          <T id={`kh-q-${s.id}`} role="body" style={{ color: C.ink, fontWeight: 650, fontSize: text.length > 80 ? 42 : 48, lineHeight: 1.18, marginTop: 18 }}>
            <span style={{ color: C.teal }}>“</span>{text}<span style={{ color: C.teal }}>”</span>
          </T>
          <div style={{ display: "flex", alignItems: "center", gap: 5, height: 44, marginTop: 16 }}>
            {Array.from({ length: bars }, (_, i) => {
              const e = env.length ? (env[Math.min(env.length - 1, Math.max(0, k - (bars - 1 - i)))] ?? 0) : 0;
              const live = t >= s.vo && t <= s.vo + s.dur ? 1 : 0.15;
              return <div key={i} style={{ width: 8, height: 6 + 36 * e * live, borderRadius: 4, background: i > bars - 6 ? C.teal : "#8FC9C4" }} />;
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
