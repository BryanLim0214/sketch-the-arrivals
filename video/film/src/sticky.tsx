// The library analogy for STS, drawn as an infographic: one shelf (a shard/room) with either
//  - mode "note": the room's whole note (a summary: 16 centers) that must be rewritten, or
//  - mode "sticky": new books (arrivals) that each get a tiny sticky note (a sketch).
import React from "react";
import { C } from "./theme";
import { mix } from "./anim";

const SLATE = "#5B6B7F", DIMBOOK = "#3A4452", AMBER = "#F2A65A";
// deterministic book layout: 3 shelves x 9 books
const BOOKS = Array.from({ length: 27 }, (_, i) => ({ shelf: Math.floor(i / 9), k: i % 9, h: 62 + ((i * 37) % 5) * 7 }));
const NEW = new Set([3, 7, 12, 20, 24]);

export const Shelf: React.FC<{
  mode: "note" | "sticky"; pIn: number; pNew?: number; pSticky?: number; pNote?: number; pRewrite?: number; w?: number;
}> = ({ mode, pIn, pNew = 0, pSticky = 0, pNote = 0, pRewrite = 0, w = 560 }) => {
  const H = w * (380 / 560);
  return (
    <svg width={w} height={H} viewBox="0 0 560 380" style={{ overflow: "visible" }}>
      {/* the room / shelf frame */}
      <rect x={20} y={20} width={380} height={340} rx={10} fill="rgba(216,226,236,0.04)" stroke="rgba(216,226,236,0.45)" strokeWidth={3} opacity={pIn} />
      {[130, 245].map((y) => <line key={y} x1={20} x2={400} y1={y} y2={y} stroke="rgba(216,226,236,0.35)" strokeWidth={3} opacity={pIn} />)}
      {BOOKS.map((b, i) => {
        const isNew = NEW.has(i) && mode === "sticky";
        const x = 38 + b.k * 40, base = 20 + (b.shelf + 1) * 113 + (b.shelf === 2 ? 2 : 0);
        const appear = isNew ? pNew : pIn;
        const hh = b.h * Math.min(1, appear * 1.2);
        return (
          <g key={i}>
            <rect x={x} y={base - hh} width={30} height={hh} rx={3} fill={isNew ? C.orange : i % 3 === 0 ? SLATE : DIMBOOK} opacity={isNew ? 1 : 0.85} />
            {isNew && (
              // sticky note: pops onto the top of each new book, staggered
              (() => {
                const order = [...NEW].indexOf(i);
                const s = Math.max(0, Math.min(1, pSticky * 1.6 - order * 0.15));
                const pop = s < 1 ? 1 + 0.25 * Math.sin(s * Math.PI) : 1;
                return (
                  <g transform={`translate(${x + 15} ${base - b.h - 22}) rotate(${(order % 2 ? 7 : -6) * s}) scale(${s * pop})`} opacity={s}>
                    <rect x={-17} y={-17} width={34} height={34} rx={3} fill={AMBER} />
                    <path d="M 9 17 L 17 9 L 17 17 Z" fill="#C97F37" />
                    <line x1={-10} x2={8} y1={-6} y2={-6} stroke="#7A4A1C" strokeWidth={2.5} />
                    <line x1={-10} x2={3} y1={2} y2={2} stroke="#7A4A1C" strokeWidth={2.5} />
                  </g>
                );
              })()
            )}
          </g>
        );
      })}
      {mode === "note" && (
        // the room's note: a summary card of 16 centers, rewritten as a whole
        <g opacity={pNote} transform={`translate(${mix(460, 430, pNote)} 70)`}>
          <rect x={0} y={0} width={120} height={150} rx={10} fill="#EEF2F7" />
          {Array.from({ length: 16 }, (_, i) => (
            <circle key={i} cx={22 + (i % 4) * 25} cy={30 + Math.floor(i / 4) * 30} r={6} fill={SLATE} opacity={1 - 0.75 * pRewrite} />
          ))}
          {/* rewrite scribble: the whole card must be redone */}
          {[0, 1, 2, 3, 4].map((k) => (
            <path key={k} d={`M 12 ${26 + k * 26} q 24 -10 48 0 t 48 0`} fill="none" stroke={C.orange} strokeWidth={4}
              strokeDasharray="120" strokeDashoffset={120 * (1 - Math.max(0, Math.min(1, pRewrite * 1.5 - k * 0.12)))} />
          ))}
        </g>
      )}
    </svg>
  );
};
