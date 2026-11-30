// Act 3 — Literature survey (rubric: 5 marks). Six verified 2023–2025 papers as editorial cards on a timeline,
// camera dollies card to card in CSS 3D; each card reveals contribution / what's new / finding / gap.
// Then a gap matrix. All card text comes from the verified abstracts (see CLAIMS.md).
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { T } from "../qa";
import { C, FPS } from "../theme";
import { cue, scene } from "../timeline";
import { prog, vis, E, mix, drift } from "../anim";
import { GLYPHS } from "../glyphs";

type Paper = { id: string; venue: string; year: string; title: string; who: string; fields: [string, string][] };
const PAPERS: Paper[] = [
  { id: "survey_1", venue: "SOSP", year: "2023", title: "SPFresh", who: "Xu et al.", fields: [
    ["Contribution", "updates a vector index in place"],
    ["Novelty", "no rebuild; only border vectors move"],
    ["Finding", "beats rebuilds; 1% of the memory at peak"],
    ["Gap", "one machine, no summaries"]] },
  { id: "survey_2", venue: "ICCV", year: "2023", title: "DeDrift", who: "Baranchuk et al.", fields: [
    ["Contribution", "refreshes stale group centers"],
    ["Novelty", "updates centers, no rebuild"],
    ["Finding", "drift loss nearly gone; up to 100× faster"],
    ["Gap", "sees every vector; no byte cost"]] },
  { id: "survey_3", venue: "PVLDB", year: "2025", title: "Graph partitioning + routing", who: "Gottesbüren et al.", fields: [
    ["Contribution", "routes by a small sample per shard"],
    ["Novelty", "works with any partitioning"],
    ["Finding", "up to 1.72× more queries/sec at 90% recall"],
    ["Gap", "built once, static data"]] },
  { id: "survey_4", venue: "WWW", year: "2025", title: "LIRA", who: "Zeng et al.", fields: [
    ["Contribution", "learned choice of partitions"],
    ["Novelty", "searches only the parts each query needs"],
    ["Finding", "better balance of accuracy and speed"],
    ["Gap", "trained ahead of time; streams make it stale"]] },
  { id: "survey_5", venue: "SIGMOD", year: "2024", title: "RaBitQ", who: "Gao & Long", fields: [
    ["Contribution", "1 bit per number, proven error limit"],
    ["Novelty", "random rotation, then keep signs"],
    ["Finding", "clearly beats the usual method"],
    ["Gap", "for indexes, not network messages"]] },
];
const BG = "#13120F";
// cue phrases per paper: [contribution, novelty, finding, gap] + optional relation cue/text
const CUES: Record<string, { f: [string, string, string, string]; rel?: [string, string] }> = {
  survey_1: { f: ["keeps a large", "by updating", "It beat", "But it runs"] },
  survey_2: { f: ["handles drift", "Updating them", "up to a hundred", "But DeDrift's"], rel: ["That's our problem", "our problem in miniature"] },
  survey_3: { f: ["route queries", "using a small", "They reach", "But the shards"], rel: ["closest vector-search", "the closest vector-search work to ours"] },
  survey_4: { f: ["learns which", "so each query", "It improved", "But it's trained"], rel: ["Like our coordinator", "like our coordinator's choice"] },
  survey_5: { f: ["compresses a vector", "with a proven", "clearly beat", "But it was built"], rel: ["We borrow", "we reuse it for our sketches"] },
};

export const ActSurvey: React.FC<{ t0?: number }> = ({ t0 = 0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const tIntro = scene("survey_intro").start, tGap = scene("survey_gap").start, tEnd = scene("survey_gap").end;
  const starts = PAPERS.map((p) => scene(p.id).start);
  // camera index: continuous position along the card row, eased between papers
  let pos = 0;
  starts.forEach((s, k) => { if (k > 0) pos = mix(pos, k, prog(t, s - 0.45, 1.0, E.camera)); });
  const gapMode = prog(t, tGap - 0.2, 1.2, E.camera);
  const intro = prog(t, starts[0] - 0.6, 1.0);
  const out = 1 - prog(t, tEnd - 0.5, 0.5, E.exit);
  return (
    <AbsoluteFill style={{ background: BG, opacity: out }}>
      <AbsoluteFill style={{ transform: drift(t) }}>
      {/* paper grain + timeline */}
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(ellipse at 50% 30%, rgba(255,240,220,0.08), transparent 60%)" }} />
      <div style={{ position: "absolute", left: 192, top: 120, opacity: prog(t, tIntro + 2.2, 0.4) * (1 - prog(t, starts[0] - 0.7, 0.3)) }}>
        <T id="sv-h" role="label" mono style={{ color: C.amber, letterSpacing: 2 }}>LITERATURE SURVEY · 5 PAPERS · 2023–2025</T>
      </div>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, perspective: 1800, perspectiveOrigin: "50% 40%", opacity: 1 - gapMode }}>
        <div style={{ position: "absolute", left: 960, top: 470, transformStyle: "preserve-3d",
          transform: `translateZ(${-120 + intro * 120}px) translateX(${-pos * 1320}px)` }}>
          {PAPERS.map((p, k) => {
            const d = Math.abs(k - pos);
            const active = Math.max(0, 1 - d);
            return (
              <div key={p.id} style={{ position: "absolute", left: k * 1320 - 640, top: -354, width: 1280, transformStyle: "preserve-3d",
                transform: `translateZ(${-d * 380}px) rotateY(${(k - pos) * -10}deg)`, opacity: prog(t, starts[0] - 0.6 + k * 0.12, 0.6) * (0.08 + 0.92 * active * active),
                filter: `blur(${Math.min(5, d * 5)}px)` }}>
                <Card p={p} t={t} start={starts[k]} active={active} />
              </div>
            );
          })}
        </div>
      </div>
      <GapMatrix t={t} a={tGap} o={gapMode} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Card: React.FC<{ p: Paper; t: number; start: number; active: number }> = ({ p, t, start, active }) => {
  const words = p.fields.map(([, v]) => v);
  const cs = CUES[p.id];
  const at = cs.f.map((ph) => cue(p.id, ph));
  const relAt = cs.rel ? cue(p.id, cs.rel[0]) : Infinity;
  const cur = at.reduce((k, x, i) => (t >= x - 0.1 ? i : k), -1);
  const Glyph = GLYPHS[p.id as keyof typeof GLYPHS];
  return (
    <div style={{ background: "#F3EEE4", borderRadius: 18, padding: "28px 40px", boxShadow: `0 ${30 + active * 30}px ${60 + active * 40}px rgba(0,0,0,0.55)` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <T id={`${p.id}-venue`} role="label" mono style={{ color: "#9A3A0A", fontWeight: 600 }}>{p.venue} {p.year}</T>
        <T id={`${p.id}-who`} role="label" style={{ color: "#5C574E" }}>{p.who}</T>
      </div>
      <T id={`${p.id}-title`} role="title" style={{ color: C.ink, fontWeight: 760, fontStretch: "112%", fontSize: 60, marginTop: 10, lineHeight: 1.05 }}>{p.title}</T>
      <div style={{ height: 3, background: C.ink, opacity: 0.12, margin: "20px 0 16px" }} />
      <div style={{ display: "flex", gap: 26, alignItems: "flex-start" }}>
      <div style={{ width: 874 }}>
      {p.fields.map(([k, v], i) => {
        const isGap = k === "Gap";
        const hl = cur === i && t < relAt ? 1 : 0;
        return (
          <div key={k} style={{ display: "flex", gap: 22, marginBottom: 12, opacity: prog(t, at[i] - 0.1, 0.45), transform: `translateY(${(1 - prog(t, at[i] - 0.1, 0.45)) * 10}px)`,
            background: `rgba(227,82,5,${0.10 * hl * active})`, borderRadius: 10, padding: "3px 8px", margin: "0 -8px 8px" }}>
            <T id={`${p.id}-k${i}`} role="label" mono style={{ color: isGap ? "#9A3A0A" : "#6B665C", width: 292, flexShrink: 0, fontSize: 34 }}>{k}</T>
            <T id={`${p.id}-v${i}`} role="body" style={{ color: isGap ? "#9A3A0A" : C.ink, fontWeight: isGap ? 700 : 500, fontSize: 42 }}>{v}</T>
          </div>
        );
      })}
      </div>
      <div style={{ width: 300, flexShrink: 0, marginTop: 4, borderRadius: 14, background: "#F3EEE4", border: "2px solid rgba(20,20,19,0.08)" }}>
        {Glyph && <Glyph p={Math.max(0, Math.min(1, (t - start - 0.3) / 5.5))} t={t} />}
      </div>
      </div>
      {cs.rel && (
        <div style={{ marginTop: 10, opacity: prog(t, relAt - 0.1, 0.4), display: "inline-block", background: "#14231F", borderRadius: 10, padding: "8px 16px" }}>
          <T id={`${p.id}-rel`} role="label" style={{ color: "#8FD3CE", fontWeight: 700 }}>↳ related: {cs.rel[1]}</T>
        </div>
      )}
      <div style={{ display: "none" }}>{words.join(" ")}</div>
    </div>
  );
};

const GapMatrix: React.FC<{ t: number; a: number; o: number }> = ({ t, a, o }) => {
  if (o <= 0.01) return null;
  const cols = ["streaming inserts", "routing across shards", "network byte budget"];
  const rows: [string, (0 | 1 | 2)[]][] = [
    ["SPFresh", [1, 0, 0]], ["DeDrift", [1, 0, 0]], ["Gottesbüren et al.", [0, 1, 0]], ["LIRA", [0, 1, 0]],
    ["RaBitQ (compression)", [0, 0, 0]], ["This project", [1, 1, 1]],
  ];
  const tLast = cue("survey_gap", "To our knowledge");
  const tFresh = cue("survey_gap", "freshness work"), tRoute = cue("survey_gap", "routing work"), tTake = cue("survey_gap", "That's the gap");
  const colHl = [vis(t, tFresh, tRoute, 0.3, 0.3), vis(t, tRoute, tLast, 0.3, 0.3), vis(t, tLast, tTake + 2.5, 0.3, 0.3)];
  return (
    <div style={{ position: "absolute", left: 192, top: 120, width: 1536, opacity: o }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <T id="gm-title" role="title" style={{ color: "#F7F3EA", fontWeight: 720, fontStretch: "110%" }}>The gap</T>
        <T id="gm-key" role="label" style={{ color: "#D9D3C7" }}>● studied in that paper   — not studied</T>
      </div>
      <div style={{ marginTop: 20, background: "#F3EEE4", borderRadius: 20, padding: "22px 34px" }}>
        <div style={{ display: "flex", borderBottom: "2px solid rgba(20,20,19,0.15)", paddingBottom: 10 }}>
          <div style={{ width: 520 }} />
          {cols.map((c, j) => <T key={c} id={`gm-c-${c}`} role="label" style={{ width: 320, textAlign: "center", color: colHl[j] > 0.5 ? "#9A3A0A" : "#5C574E", fontWeight: 700,
            background: `rgba(227,82,5,${0.12 * colHl[j]})`, borderRadius: 8 }}>{c}</T>)}
        </div>
        {rows.map(([name, v], i) => {
          const me = name === "This project";
          const at = me ? tLast + 1.0 : a + 0.4 + i * 0.25;
          return (
            <div key={name} style={{ display: "flex", alignItems: "center", height: 66, borderBottom: i < rows.length - 1 ? "1px solid rgba(20,20,19,0.08)" : "none",
              opacity: prog(t, at, 0.4), background: me ? `rgba(227,82,5,${0.10 + 0.12 * vis(t, tTake, tTake + 3, 0.3, 0.6)})` : "transparent", borderRadius: me ? 10 : 0 }}>
              <T id={`gm-r${i}`} role="label" style={{ width: 520, color: me ? "#9A3A0A" : C.ink, fontWeight: me ? 760 : 560 }}>{name}</T>
              {v.map((x, j) => (
                <div key={j} style={{ width: 320, display: "flex", justifyContent: "center", alignSelf: "stretch", alignItems: "center", background: `rgba(227,82,5,${0.08 * colHl[j]})` }}>
                  {x ? <div style={{ width: 30, height: 30, borderRadius: 15, background: me ? C.orange : C.ink }} />
                     : <div style={{ width: 26, height: 4, borderRadius: 2, background: "rgba(20,20,19,0.25)" }} />}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};
