// UI primitives with guaranteed contrast (RULES D5): text always sits on its own backplate.
import React from "react";
import { T } from "./qa";
import { C } from "./theme";
import { prog, vis } from "./anim";

/** Dark chip with light text, for labels over 3D. */
export const Chip: React.FC<{ id: string; t: number; a: number; b: number; x: number; y: number; text: string; color?: string; align?: "left" | "center" }> =
  ({ id, t, a, b, x, y, text, color = "#F4EFE6", align = "center" }) => {
    const off = !Number.isFinite(x) || !Number.isFinite(y) || y < -200 || y > 1280 || x < -400 || x > 2320;
    const o = off ? 0 : vis(t, a, b, 0.3, 0.3);
    if (o <= 0) return null;
    const estW = text.length * 18 + 44;   // conservative width estimate so the chip never crosses the safe area
    const cx = align === "center" ? Math.min(1728 - estW / 2, Math.max(192 + estW / 2, x)) : Math.min(1728 - estW, Math.max(192, x));
    const cy = Math.min(740, Math.max(120, y));
    return (
      <div style={{ position: "absolute", left: cx, top: cy, transform: align === "center" ? "translateX(-50%)" : "none", opacity: o }}>
        <T id={id} role="label" style={{ color, fontWeight: 650, background: "rgba(10,11,14,0.82)", padding: "10px 18px", borderRadius: 12,
          border: "1px solid rgba(255,255,255,0.10)", whiteSpace: "nowrap" }}>{text}</T>
      </div>
    );
  };

/** Term definition card (dark glass), fixed top-left. */
export const Term: React.FC<{ t: number; a: number; b: number; term: string; def: string; x?: number; y?: number; accent?: string }> =
  ({ t, a, b, term, def, x = 192, y = 130, accent = C.amber }) => {
    const o = vis(t, a, b, 0.4, 0.4);
    if (o <= 0) return null;
    return (
      <div style={{ position: "absolute", left: x, top: y, maxWidth: 900, opacity: o, transform: `translateY(${(1 - prog(t, a, 0.5)) * 14}px)`,
        background: "rgba(10,11,14,0.80)", border: "1px solid rgba(255,255,255,0.10)", borderRadius: 18, padding: "22px 30px" }}>
        <T id={`term-${term}`} role="title" style={{ color: "#F7F3EA", fontWeight: 720, fontStretch: "110%", fontSize: 60, lineHeight: 1.05 }}>{term}</T>
        <div style={{ height: 4, width: 64, background: accent, borderRadius: 2, margin: "14px 0 12px" }} />
        <T id={`def-${term}`} role="body" style={{ color: "#D9D3C7" }}>{def}</T>
      </div>
    );
  };

/** Light editorial card for data panels on the dark world. */
export const Panel: React.FC<{ x: number; y: number; w: number; o: number; children: React.ReactNode }> = ({ x, y, w, o, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, background: "#F6F3EC", borderRadius: 22, padding: "30px 38px",
    boxShadow: "0 40px 80px rgba(0,0,0,0.45)" }}>{children}</div>
);
