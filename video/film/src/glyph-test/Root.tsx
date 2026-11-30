// Standalone test entry for the survey mechanism glyphs (not part of the film).
// npx remotion still src/glyph-test/index.ts GlyphTest out/glyph_test_f30.png --frame=30 --gl=angle
import React from "react";
import { AbsoluteFill, Composition, continueRender, delayRender, useCurrentFrame } from "remotion";
import { fontsReady } from "../fonts";
import { FONT } from "../theme";
import { GLYPHS } from "../glyphs";

const h = delayRender("fonts");
fontsReady.then(() => continueRender(h));

const NAMES: Record<string, string> = {
  survey_1: "SPFresh",
  survey_2: "DeDrift",
  survey_3: "Routing + sample",
  survey_4: "LIRA",
  survey_5: "RaBitQ",
};

const TILE_W = 288, TILE_H = 192, GAP = 10;

const GlyphTest: React.FC = () => {
  const frame = useCurrentFrame();
  const p = Math.max(0, Math.min(1, frame / 90));
  const t = frame / 30;
  return (
    <AbsoluteFill style={{ background: "#1B1A18", fontFamily: FONT.sans }}>
      <div style={{ position: "absolute", left: GAP, top: 24, color: "#ECE7DC", fontSize: 22, fontFamily: FONT.mono }}>
        frame {frame} · p {p.toFixed(2)} · t {t.toFixed(2)}s
      </div>
      {Object.entries(GLYPHS).map(([id, G], i) => (
        <div key={id} style={{ position: "absolute", left: GAP + i * (TILE_W + GAP), top: 110 }}>
          <div style={{ width: TILE_W, height: TILE_H, background: "#F3EEE4", borderRadius: 12, overflow: "hidden" }}>
            <G p={p} t={t} w={TILE_W} h={TILE_H} />
          </div>
          <div style={{ marginTop: 16, color: "#ECE7DC", fontSize: 24, fontWeight: 600 }}>{NAMES[id]}</div>
          <div style={{ marginTop: 4, color: "#9AA7B6", fontSize: 18, fontFamily: FONT.mono }}>{id}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};

// Contact sheet: every glyph at several build stages (one still shows the whole mechanism).
const SHEET_P = [0.2, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const SW_ = 240, SH_ = 160, SG = 8;
const GlyphSheet: React.FC = () => (
  <AbsoluteFill style={{ background: "#1B1A18", fontFamily: FONT.mono }}>
    {SHEET_P.map((p, c) => (
      <div key={c} style={{ position: "absolute", left: SG + c * (SW_ + SG), top: 6, color: "#ECE7DC", fontSize: 18 }}>p {p.toFixed(2)}</div>
    ))}
    {Object.entries(GLYPHS).map(([id, G], r) =>
      SHEET_P.map((p, c) => (
        <div key={`${id}${c}`} style={{ position: "absolute", left: SG + c * (SW_ + SG), top: 34 + r * (SH_ + SG), width: SW_, height: SH_, background: "#F3EEE4", borderRadius: 8, overflow: "hidden" }}>
          <G p={p} t={3 + p} w={SW_} h={SH_} />
        </div>
      )),
    )}
  </AbsoluteFill>
);

export const Root: React.FC = () => (
  <>
    <Composition id="GlyphTest" component={GlyphTest} durationInFrames={150} fps={30} width={1500} height={450} />
    <Composition id="GlyphSheet" component={GlyphSheet} durationInFrames={1} fps={30} width={SG + SHEET_P.length * (SW_ + SG)} height={34 + 5 * (SH_ + SG)} />
  </>
);
