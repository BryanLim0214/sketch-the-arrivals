// Mechanism glyphs for the literature-survey cards (one per paper).
// Each glyph is a pure function of { p, t }:
//   p (0..1)  build progress: draw-in over ~0..0.4, the mechanism plays out as p -> 1
//   t (s)     absolute time, only used for a gentle idle loop once the build is done
// Deterministic by construction: fixed coordinates, no randomness, no internal state.
import React from "react";
import { FONT } from "./theme";

export type GlyphProps = { p: number; t: number; w?: number; h?: number };

const INK = "#141413";
const SLATE = "#5B6B7F";
const LIGHT = "#AFC0D3";
const ORANGE = "#E35205";
const TEAL = "#1F8A84";
const AMBER = "#F2A65A";
const PAPER = "#F3EEE4";
const SW = 3;

// ---------- motion helpers ----------
const cl = (x: number) => Math.max(0, Math.min(1, x));
const ss = (x: number) => {
  const k = cl(x);
  return k * k * (3 - 2 * k);
};
/** linear local progress of p inside [a, b] */
const lin = (p: number, a: number, b: number) => cl((p - a) / (b - a));
/** smoothstep local progress of p inside [a, b] */
const seg = (p: number, a: number, b: number) => ss(lin(p, a, b));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** ease-out with a small overshoot, for things that pop in */
const pop = (x: number) => {
  const k = cl(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};
/** 0 -> 1 -> 0 hump */
const hump = (x: number) => Math.sin(Math.PI * cl(x));
/** weight of the idle loop: fades in at the very end of the build */
const idleW = (p: number) => seg(p, 0.9, 1);
/** tiny per-element wobble so held frames still breathe */
const wob = (t: number, i: number, a: number): [number, number] => [
  a * Math.sin(t * 1.1 + i * 2.3),
  a * Math.cos(t * 0.9 + i * 1.7),
];

// ---------- drawing helpers ----------
const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r},${y} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${y + r} V${y + h - r} A${r},${r} 0 0 1 ${x + w - r},${y + h} ` +
  `H${x + r} A${r},${r} 0 0 1 ${x},${y + h - r} V${y + r} A${r},${r} 0 0 1 ${x + r},${y} Z`;
const circ = (cx: number, cy: number, r: number) =>
  `M${cx - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0`;
/** stroke draw-in props for a path (k = 0..1) */
const drawn = (k: number): React.SVGProps<SVGPathElement> =>
  k >= 0.999
    ? {}
    : { pathLength: 1, strokeDasharray: "1 1", strokeDashoffset: 1 - k, visibility: k <= 0.001 ? "hidden" : "visible" };
const f2 = (n: number) => Math.round(n * 100) / 100;

const Frame: React.FC<{ w?: number; h?: number; children: React.ReactNode }> = ({ w = 300, h = 200, children }) => (
  <svg
    width={w}
    height={h}
    viewBox="0 0 300 200"
    fill="none"
    strokeWidth={SW}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ display: "block", overflow: "hidden" }}
  >
    {children}
  </svg>
);

/** filled dot that pops in with k */
const Dot: React.FC<{ x: number; y: number; r?: number; k?: number; fill: string; opacity?: number }> = ({
  x, y, r = 5, k = 1, fill, opacity = 1,
}) => {
  const rr_ = r * pop(k);
  if (rr_ <= 0.05) return null;
  return <circle cx={f2(x)} cy={f2(y)} r={f2(rr_)} fill={fill} stroke="none" opacity={opacity} />;
};

/** expanding ring used as the shared "this is the new / query thing" idle pulse */
const Halo: React.FC<{ x: number; y: number; t: number; w: number; color?: string; period?: number }> = ({
  x, y, t, w, color = ORANGE, period = 2.2,
}) => {
  if (w <= 0.001) return null;
  const ph = (((t / period) % 1) + 1) % 1;
  return <circle cx={f2(x)} cy={f2(y)} r={f2(7 + ph * 9)} stroke={color} opacity={f2(0.5 * (1 - ph) * w)} />;
};

// =====================================================================
// 1. SPFresh: repair one partition in place, leave the rest alone
// =====================================================================
const SPF_BX = [14, 70, 126, 182, 238];
const SPF_BY = 80, SPF_BW = 48, SPF_BH = 96;
// fixed (non-moving) dots: x, y
const SPF_DOTS: [number, number][] = [
  [27, 102], [47, 120], [31, 146], [49, 160],
  [86, 106], [104, 128], [84, 154],
  [140, 104], [142, 158],
  [212, 104], [214, 156],
  [252, 110], [272, 128], [256, 150],
];
const SPF_MOVERS: { a: [number, number]; b: [number, number]; s: number }[] = [
  { a: [162, 120], b: [196, 122], s: 0.66 },
  { a: [160, 147], b: [197, 147], s: 0.7 },
];
const SPF_NEW: [number, number] = [146, 132];

export const SPFreshGlyph: React.FC<GlyphProps> = ({ p, t, w, h }) => {
  const iw = idleW(p);
  // new dot: appear, fall (gravity), small bounce
  const kAppear = seg(p, 0.38, 0.44);
  const kFall = lin(p, 0.46, 0.58);
  const kBounce = lin(p, 0.58, 0.66);
  const nx = mix(150, SPF_NEW[0], ss(kFall));
  const ny = mix(22, SPF_NEW[1], kFall * kFall) - 6 * hump(kBounce) * (1 - kBounce);
  const guide = 0.45 * seg(p, 0.41, 0.45) * (1 - seg(p, 0.55, 0.6));
  // the overfull block, then its neighbour, flash amber while the dots move
  const amb2 = 0.32 * seg(p, 0.58, 0.63) * (1 - seg(p, 0.84, 0.92));
  const amb3 = 0.32 * seg(p, 0.69, 0.75) * (1 - seg(p, 0.84, 0.92));
  const kTeal = seg(p, 0.86, 0.96);
  const breath = 1 + 0.25 * iw * Math.sin(t * 2.0);
  return (
    <Frame w={w} h={h}>
      {/* blocks */}
      {SPF_BX.map((x, i) => {
        const k = seg(p, 0.02 + i * 0.04, 0.2 + i * 0.04);
        const touched = i === 2 || i === 3;
        const amb = i === 2 ? amb2 : i === 3 ? amb3 : 0;
        return (
          <g key={i}>
            {amb > 0.002 && <path d={rr(x, SPF_BY, SPF_BW, SPF_BH, 8)} fill={AMBER} stroke="none" opacity={f2(amb)} />}
            {touched && kTeal > 0.002 && (
              <path d={rr(x, SPF_BY, SPF_BW, SPF_BH, 8)} fill={TEAL} stroke="none" opacity={f2(0.13 * kTeal * breath)} />
            )}
            <path d={rr(x, SPF_BY, SPF_BW, SPF_BH, 8)} stroke={INK} {...drawn(k)} />
            {touched && kTeal > 0.002 && <path d={rr(x, SPF_BY, SPF_BW, SPF_BH, 8)} stroke={TEAL} opacity={f2(kTeal)} />}
          </g>
        );
      })}
      {/* drop guide */}
      {guide > 0.002 && <path d="M150,32 V72" stroke={ORANGE} strokeDasharray="0.1 7" opacity={f2(guide)} />}
      {/* fixed dots */}
      {SPF_DOTS.map(([x, y], j) => {
        const [dx, dy] = wob(t, j, iw);
        return <Dot key={j} x={x + dx} y={y + dy} k={seg(p, 0.12 + j * 0.01, 0.24 + j * 0.01)} fill={SLATE} />;
      })}
      {/* border dots that slide to the neighbour */}
      {SPF_MOVERS.map((m, j) => {
        const k = seg(p, m.s, m.s + 0.14);
        const x = mix(m.a[0], m.b[0], k);
        const y = mix(m.a[1], m.b[1], k) - 12 * hump(k);
        const [dx, dy] = wob(t, 20 + j, iw);
        const kin = seg(p, 0.27 + j * 0.01, 0.39 + j * 0.01);
        const ring = hump(lin(p, m.s - 0.02, m.s + 0.16));
        return (
          <g key={`m${j}`}>
            {ring > 0.01 && <circle cx={f2(x)} cy={f2(y)} r={9} stroke={AMBER} opacity={f2(ring)} />}
            <Dot x={x + dx} y={y + dy} k={kin} fill={SLATE} />
          </g>
        );
      })}
      {/* the new vector */}
      <Halo x={nx} y={ny} t={t} w={iw} />
      <Dot x={nx} y={ny} r={6} k={kAppear} fill={ORANGE} />
    </Frame>
  );
};

// =====================================================================
// 2. DeDrift: data drifts, the group centres lag, then get updated
// =====================================================================
const DD_SPREAD = 1.35;
const DD_GROUPS: { c: [number, number]; d: [number, number]; off: [number, number][] }[] = [
  { c: [56, 64], d: [128, 4], off: [[-14, -8], [8, -12], [15, 4], [-6, 12], [-2, 4]] },
  { c: [90, 112], d: [120, -2], off: [[-16, 2], [-4, -12], [12, -8], [14, 9], [-4, 11]] },
  { c: [46, 158], d: [134, -6], off: [[-12, -10], [6, -11], [14, 5], [-2, 12], [-8, 2]] },
];

const CrossMark: React.FC<{ x: number; y: number; k: number; teal: number }> = ({ x, y, k, teal }) => {
  const kt = seg(k, 0.5, 1);
  const ticks = `M${x - 15},${y} H${x - 8} M${x + 8},${y} H${x + 15} M${x},${y - 15} V${y - 8} M${x},${y + 8} V${y + 15}`;
  return (
    <g>
      <path d={circ(x, y, 8)} stroke={INK} fill={PAPER} fillOpacity={0.6} {...drawn(seg(k, 0, 0.6))} />
      {kt > 0.002 && <path d={ticks} stroke={INK} opacity={f2(kt)} />}
      {teal > 0.002 && (
        <g opacity={f2(teal)}>
          <path d={circ(x, y, 8)} stroke={TEAL} />
          <path d={ticks} stroke={TEAL} />
        </g>
      )}
    </g>
  );
};

export const DeDriftGlyph: React.FC<GlyphProps> = ({ p, t, w, h }) => {
  const iw = idleW(p);
  const kd = seg(p, 0.4, 0.72);
  // idle: the cloud sways and the centres follow a beat later
  const swayD = 3.5 * iw * Math.sin(0.9 * t);
  const swayC = 3.5 * iw * Math.sin(0.9 * t - 0.8);
  const ax0 = 92, ax1 = 92 + 116 * kd;
  return (
    <Frame w={w} h={h}>
      {/* drift arrow */}
      {kd > 0.01 && (
        <g stroke={SLATE}>
          <path d={`M${ax0},24 H${f2(ax1)}`} />
          {kd > 0.08 && <path d={`M${f2(ax1 - 9)},17 L${f2(ax1)},24 L${f2(ax1 - 9)},31`} />}
        </g>
      )}
      {DD_GROUPS.map((g, gi) => {
        const kc = seg(p, 0.7 + gi * 0.03, 0.86 + gi * 0.03);
        const cx = g.c[0] + g.d[0] * kc + swayC, cy = g.c[1] + g.d[1] * kc;
        const mx = g.c[0] + g.d[0] * kd + swayD, my = g.c[1] + g.d[1] * kd;
        const gap = Math.hypot(mx - cx, my - cy);
        return (
          <g key={`gap${gi}`}>
            {gap > 4 && (
              <path d={`M${f2(cx)},${f2(cy)} L${f2(mx)},${f2(my)}`} stroke={AMBER} strokeDasharray="0.1 7" opacity={f2(cl((gap - 4) / 16))} />
            )}
          </g>
        );
      })}
      {/* data dots */}
      {DD_GROUPS.map((g, gi) =>
        g.off.map(([ox, oy], j) => {
          const n = gi * 5 + j;
          const [dx, dy] = wob(t, n, iw);
          const x = g.c[0] + ox * DD_SPREAD + g.d[0] * kd + swayD + dx;
          const y = g.c[1] + oy * DD_SPREAD + g.d[1] * kd + dy;
          const ghost = 0.65 * seg(p, 0.42, 0.52);
          return (
            <g key={`d${n}`}>
              {ghost > 0.002 && <Dot x={g.c[0] + ox * DD_SPREAD} y={g.c[1] + oy * DD_SPREAD} k={1} fill={LIGHT} opacity={ghost} />}
              <Dot x={x} y={y} k={seg(p, 0.04 + n * 0.014, 0.16 + n * 0.014)} fill={SLATE} />
            </g>
          );
        }),
      )}
      {/* group centres */}
      {DD_GROUPS.map((g, gi) => {
        const kc = seg(p, 0.7 + gi * 0.03, 0.86 + gi * 0.03);
        const cx = g.c[0] + g.d[0] * kc + swayC, cy = g.c[1] + g.d[1] * kc;
        const teal = seg(p, 0.82 + gi * 0.03, 0.9 + gi * 0.03);
        return <CrossMark key={`c${gi}`} x={cx} y={cy} k={seg(p, 0.2 + gi * 0.035, 0.32 + gi * 0.035)} teal={teal} />;
      })}
    </Frame>
  );
};

// =====================================================================
// 3. Routing with a small sample per shard (Gottesbüren et al.)
// =====================================================================
const RT_SX = [14, 86, 158, 230];
const RT_SY = 140, RT_SW = 56, RT_SH = 46;
// per shard: dot offsets (relative to shard top-left) and which two are the samples
const RT_DOTS: { off: [number, number][]; samp: [number, number] }[] = [
  { off: [[13, 13], [30, 11], [44, 23], [17, 32], [37, 34]], samp: [1, 3] },
  { off: [[14, 22], [27, 11], [43, 14], [24, 34], [42, 33]], samp: [0, 4] },
  { off: [[12, 14], [30, 23], [45, 12], [16, 34], [40, 35]], samp: [3, 2] },
  { off: [[15, 12], [33, 14], [44, 30], [14, 31], [29, 35]], samp: [0, 2] },
];
const RT_STRIP_Y = 86;
// sample slots in the router strip: shard s -> x of its two copies (ordered left to right overall)
const rtSlot = (s: number, j: number) => RT_SX[s] + RT_SW / 2 + (j === 0 ? -10 : 10);
const RT_BEST = [3, 4]; // indices into the 8 samples (left to right): shard 1 right, shard 2 left
const RT_Q: [number, number] = [150, 32];

export const RoutingSampleGlyph: React.FC<GlyphProps> = ({ p, t, w, h }) => {
  const iw = idleW(p);
  const kStrip = seg(p, 0.1, 0.28);
  const qk = seg(p, 0.42, 0.54);
  const qx = mix(-10, RT_Q[0], qk), qy = RT_Q[1];
  const kBest = seg(p, 0.68, 0.75);
  const kLight = seg(p, 0.82, 0.92);
  const samples: { x: number; y: number; ox: number; oy: number; s: number }[] = [];
  RT_DOTS.forEach((sd, s) => {
    sd.samp.forEach((di, j) => {
      const [ox, oy] = sd.off[di];
      samples.push({ x: rtSlot(s, j), y: RT_STRIP_Y, ox: RT_SX[s] + ox, oy: RT_SY + oy, s });
    });
  });
  const breath = 1 + 0.3 * iw * Math.sin(t * 2.0);
  return (
    <Frame w={w} h={h}>
      {/* router strip */}
      <path d={rr(14, 70, 272, 32, 10)} stroke={INK} {...drawn(kStrip)} />
      {/* shards */}
      {RT_SX.map((x, s) => {
        const k = seg(p, 0.02 + s * 0.03, 0.18 + s * 0.03);
        const chosen = s === 1 || s === 2;
        const dim = chosen ? 1 : 1 - 0.5 * kLight;
        return (
          <g key={`s${s}`} opacity={f2(dim)}>
            {chosen && kLight > 0.002 && (
              <path d={rr(x, RT_SY, RT_SW, RT_SH, 8)} fill={TEAL} stroke="none" opacity={f2(0.15 * kLight * breath)} />
            )}
            <path d={rr(x, RT_SY, RT_SW, RT_SH, 8)} stroke={INK} {...drawn(k)} />
            {chosen && kLight > 0.002 && <path d={rr(x, RT_SY, RT_SW, RT_SH, 8)} stroke={TEAL} opacity={f2(kLight)} />}
            {RT_DOTS[s].off.map(([ox, oy], j) => {
              const isS = RT_DOTS[s].samp.includes(j);
              return (
                <Dot key={j} x={x + ox} y={RT_SY + oy} r={4.5} k={seg(p, 0.08 + (s * 5 + j) * 0.008, 0.18 + (s * 5 + j) * 0.008)} fill={isS ? SLATE : LIGHT} />
              );
            })}
          </g>
        );
      })}
      {/* sample copies rising into the router strip */}
      {samples.map((sm, i) => {
        const k = seg(p, 0.22 + sm.s * 0.025 + (i % 2) * 0.01, 0.34 + sm.s * 0.025 + (i % 2) * 0.01);
        if (k <= 0.001) return null;
        const x = mix(sm.ox, sm.x, k), y = mix(sm.oy, sm.y, k);
        const trail = 0.4 * Math.min(1, k * 3) * (1 - seg(p, 0.42, 0.5));
        const dimmed = RT_BEST.includes(i) ? 1 : 1 - 0.45 * kLight;
        return (
          <g key={`c${i}`}>
            {trail > 0.002 && <path d={`M${sm.ox},${sm.oy - 6} L${f2(x)},${f2(y + 6)}`} stroke={SLATE} strokeDasharray="0.1 6" opacity={f2(trail)} />}
            <Dot x={x} y={y} r={4.5} k={1} fill={SLATE} opacity={dimmed} />
          </g>
        );
      })}
      {/* comparison flashes from the query to every sample */}
      {samples.map((sm, i) => {
        const a = 0.54 + i * 0.014;
        const o = 0.8 * hump(lin(p, a, a + 0.07));
        const best = RT_BEST.includes(i);
        const dx = sm.x - qx, dy = sm.y - qy, L = Math.hypot(dx, dy) || 1;
        const x0 = qx + (dx / L) * 10, y0 = qy + (dy / L) * 10;
        const x1 = sm.x - (dx / L) * 9, y1 = sm.y - (dy / L) * 9;
        return (
          <g key={`l${i}`}>
            {o > 0.01 && <path d={`M${f2(x0)},${f2(y0)} L${f2(x1)},${f2(y1)}`} stroke={ORANGE} opacity={f2(o)} />}
            {best && kBest > 0.002 && (
              <>
                <path d={`M${f2(x0)},${f2(y0)} L${f2(x1)},${f2(y1)}`} stroke={TEAL} {...drawn(kBest)} />
                <circle cx={sm.x} cy={sm.y} r={9} stroke={TEAL} opacity={f2(kBest)} />
              </>
            )}
          </g>
        );
      })}
      {/* arrows down to the two best shards */}
      {RT_BEST.map((bi, j) => {
        const k = seg(p, 0.74 + j * 0.03, 0.84 + j * 0.03);
        if (k <= 0.001) return null;
        const x = samples[bi].x;
        const y2 = mix(106, 132, k);
        return (
          <g key={`a${j}`} stroke={TEAL}>
            <path d={`M${x},106 L${x},${f2(y2)}`} />
            {k > 0.3 && <path d={`M${x - 6},${f2(y2 - 7)} L${x},${f2(y2)} L${x + 6},${f2(y2 - 7)}`} opacity={f2(seg(k, 0.3, 0.6))} />}
          </g>
        );
      })}
      {/* the query */}
      <Halo x={qx} y={qy} t={t} w={iw} />
      <Dot x={qx} y={qy} r={6} k={seg(p, 0.42, 0.46)} fill={ORANGE} />
    </Frame>
  );
};

// =====================================================================
// 4. LIRA: a small learned model picks which partitions to search
// =====================================================================
const LI_L: { x: number; ys: number[] }[] = [
  { x: 50, ys: [70, 100, 130] },
  { x: 92, ys: [55, 85, 115, 145] },
  { x: 134, ys: [70, 100, 130] },
];
const LI_TX = 194, LI_TW = 94, LI_TH = 24;
const liTY = (i: number) => 14 + i * 30;
const LI_TILE_DOTS: [number, number][][] = [
  [[16, 12], [36, 9], [58, 14], [77, 11]],
  [[14, 10], [33, 14], [55, 10], [76, 13]],
  [[18, 13], [39, 10], [57, 13], [78, 10]],
  [[15, 11], [34, 13], [54, 9], [74, 13]],
  [[17, 14], [37, 10], [59, 12], [79, 14]],
  [[14, 10], [36, 13], [56, 11], [77, 10]],
];
const LI_CHOSEN = [1, 4];
// output node (index in last layer) wired to each chosen tile
const LI_WIRE: { from: number; tile: number }[] = [
  { from: 0, tile: 1 },
  { from: 2, tile: 4 },
];

export const LIRAGlyph: React.FC<GlyphProps> = ({ p, t, w, h }) => {
  const iw = idleW(p);
  const kEdges = seg(p, 0.14, 0.32);
  const act = [seg(p, 0.5, 0.54), seg(p, 0.55, 0.59), seg(p, 0.6, 0.64)];
  const actFade = 1 - seg(p, 0.8, 0.92);
  const flash = [hump(lin(p, 0.51, 0.6)), hump(lin(p, 0.56, 0.65))];
  const kChoose = seg(p, 0.72, 0.8);
  // query: pop in at the left, travel into the first layer, shrink into it
  const qMove = seg(p, 0.44, 0.52);
  const qx = mix(14, LI_L[0].x, qMove), qy = 100;
  const qScale = 1 - seg(p, 0.5, 0.55);
  const edges: { a: [number, number]; b: [number, number]; layer: number }[] = [];
  for (let l = 0; l < 2; l++)
    for (const ya of LI_L[l].ys) for (const yb of LI_L[l + 1].ys) edges.push({ a: [LI_L[l].x, ya], b: [LI_L[l + 1].x, yb], layer: l });
  let n = 0;
  return (
    <Frame w={w} h={h}>
      {/* network edges */}
      {edges.map((e, i) => (
        <g key={`e${i}`}>
          <path d={`M${e.a[0]},${e.a[1]} L${e.b[0]},${e.b[1]}`} stroke={LIGHT} {...drawn(kEdges)} />
          {flash[e.layer] > 0.01 && <path d={`M${e.a[0]},${e.a[1]} L${e.b[0]},${e.b[1]}`} stroke={ORANGE} opacity={f2(0.55 * flash[e.layer])} />}
        </g>
      ))}
      {/* wires from the output to the chosen tiles */}
      {LI_WIRE.map((wr, j) => {
        const k = seg(p, 0.64 + j * 0.02, 0.72 + j * 0.02);
        const x0 = LI_L[2].x + 7, y0 = LI_L[2].ys[wr.from];
        const x1 = LI_TX - 3, y1 = liTY(wr.tile) + LI_TH / 2;
        const kq = seg(p, 0.67 + j * 0.02, 0.77 + j * 0.02);
        const qa = kq > 0.001 && kq < 0.999 ? 1 - seg(kq, 0.75, 1) : 0;
        return (
          <g key={`w${j}`}>
            {k > 0.001 && <path d={`M${x0},${y0} L${x1},${y1}`} stroke={TEAL} {...drawn(k)} />}
            {qa > 0.01 && <Dot x={mix(x0, x1, kq)} y={mix(y0, y1, kq)} r={4.5} fill={ORANGE} opacity={qa} />}
          </g>
        );
      })}
      {/* network nodes */}
      {LI_L.map((L, li) =>
        L.ys.map((y) => {
          const kk = pop(seg(p, 0.04 + n * 0.02, 0.14 + n * 0.02));
          n++;
          if (kk <= 0.01) return null;
          return (
            <g key={`n${li}-${y}`}>
              <circle cx={L.x} cy={y} r={f2(7 * kk)} fill={PAPER} stroke={INK} />
              {act[li] * actFade > 0.01 && <circle cx={L.x} cy={y} r={f2(4.2 * kk)} fill={AMBER} stroke="none" opacity={f2(act[li] * actFade)} />}
            </g>
          );
        }),
      )}
      {/* partition tiles */}
      {Array.from({ length: 6 }, (_, i) => {
        const y = liTY(i);
        const k = seg(p, 0.06 + i * 0.035, 0.2 + i * 0.035);
        const chosen = LI_CHOSEN.includes(i);
        const op = chosen ? 1 : 1 - 0.6 * kChoose;
        return (
          <g key={`t${i}`} opacity={f2(op)}>
            {chosen && kChoose > 0.002 && <path d={rr(LI_TX, y, LI_TW, LI_TH, 6)} fill={TEAL} stroke="none" opacity={f2(0.16 * kChoose)} />}
            <path d={rr(LI_TX, y, LI_TW, LI_TH, 6)} stroke={INK} {...drawn(k)} />
            {chosen && kChoose > 0.002 && <path d={rr(LI_TX, y, LI_TW, LI_TH, 6)} stroke={TEAL} opacity={f2(kChoose)} />}
            {LI_TILE_DOTS[i].map(([dx, dy], j) => (
              <g key={j}>
                <Dot x={LI_TX + dx} y={y + dy} r={4} k={seg(p, 0.2 + (i * 4 + j) * 0.004, 0.3 + (i * 4 + j) * 0.004)} fill={LIGHT} />
                {chosen && kChoose > 0.002 && <Dot x={LI_TX + dx} y={y + dy} r={4} fill={SLATE} opacity={kChoose} />}
              </g>
            ))}
          </g>
        );
      })}
      {/* magnifiers: only the chosen tiles get searched */}
      {LI_CHOSEN.map((ti, j) => {
        const kIn = seg(p, 0.8 + j * 0.02, 0.86 + j * 0.02);
        if (kIn <= 0.001) return null;
        const sweep = seg(p, 0.84 + j * 0.02, 0.98);
        const mx = LI_TX + mix(22, 64, sweep) - iw * 26 * (0.5 + 0.5 * Math.sin(0.8 * t + j * 2.1)) + iw * 13;
        const my = liTY(ti) + 11;
        const s = pop(kIn);
        return (
          <g key={`g${j}`} transform={`translate(${f2(mx)},${f2(my)}) scale(${f2(s)})`} stroke={INK}>
            <circle cx={0} cy={0} r={7} fill={PAPER} fillOpacity={0.35} />
            <path d="M5,5 L10,10" />
          </g>
        );
      })}
      {/* the query */}
      {qScale > 0.01 && <Dot x={qx} y={qy} r={6 * qScale} k={seg(p, 0.38, 0.44)} fill={ORANGE} />}
    </Frame>
  );
};

// =====================================================================
// 5. RaBitQ: rotate, keep only the sign of each number (1 bit each)
// =====================================================================
const RB_V0 = [26, -14, 18, -30, 10, 24, -8, -22, 32, -12, 16, 6, -26, 20, -6, 28];
const RB_V1 = [14, -24, 28, -10, -18, 22, 12, -26, 20, -16, 9, -28, 24, 10, -20, 18];
const RB_BASE = 52, RB_X0 = 22, RB_DX = 16, RB_BW = 10;
const RB_ROW_Y = 100, RB_CELL_W = 12, RB_CELL_H = 14;
const RB_BLK_X = 64, RB_BLK_Y = 122, RB_BLK_C = 10, RB_BLK_G = 2;

export const RaBitQGlyph: React.FC<GlyphProps> = ({ p, t, w, h }) => {
  const iw = idleW(p);
  const kBase = seg(p, 0.0, 0.14);
  const kRot = seg(p, 0.4, 0.56);
  const ang = -9 * hump(lin(p, 0.4, 0.56));
  const kGhost = seg(p, 0.56, 0.66);
  const kFrame = seg(p, 0.87, 0.95);
  const kLabel = seg(p, 0.89, 0.97);
  const cx = RB_X0 + (RB_DX * 15 + RB_BW) / 2;
  return (
    <Frame w={w} h={h}>
      {/* ghost of the full-precision vector, left behind for size comparison */}
      {kGhost > 0.002 && (
        <g opacity={f2(0.22 * kGhost)}>
          {RB_V1.map((v, i) => (
            <rect key={i} x={RB_X0 + i * RB_DX} y={v > 0 ? RB_BASE - v : RB_BASE} width={RB_BW} height={Math.abs(v)} rx={2} fill={v > 0 ? SLATE : ORANGE} stroke="none" />
          ))}
        </g>
      )}
      {/* bars -> sign cells -> 4x4 block (the baseline turns with the bars) */}
      <g transform={`rotate(${f2(ang)} ${f2(cx)} ${RB_BASE})`}>
        <path d={`M14,${RB_BASE} H286`} stroke={INK} opacity={f2(1 - 0.6 * kGhost)} {...drawn(kBase)} />
        {RB_V0.map((v0, i) => {
          const kGrow = seg(p, 0.06 + i * 0.016, 0.2 + i * 0.016);
          const v = mix(v0, RB_V1[i], kRot) * kGrow;
          const kCol = seg(p, 0.56 + i * 0.004, 0.68 + i * 0.004); // bar collapses into a cell
          const kPack = seg(p, 0.7 + i * 0.006, 0.8 + i * 0.006); // cell flies into the block
          const col = i % 4, row = Math.floor(i / 4);
          const wave = iw * 1.3 * Math.sin(2 * t - col * 0.9 - row * 0.4);
          // bar geometry
          const bx = RB_X0 + i * RB_DX, by = v > 0 ? RB_BASE - v : RB_BASE, bw = RB_BW, bh = Math.max(Math.abs(v), 0.01);
          // cell in the row
          const rx = bx - 1, ry = RB_ROW_Y, rw = RB_CELL_W, rh = RB_CELL_H;
          // cell in the block
          const kx = RB_BLK_X + col * (RB_BLK_C + RB_BLK_G), ky = RB_BLK_Y + row * (RB_BLK_C + RB_BLK_G) + wave;
          const x = mix(mix(bx, rx, kCol), kx, kPack);
          const y = mix(mix(by, ry, kCol), ky, kPack);
          const ww = mix(mix(bw, rw, kCol), RB_BLK_C, kPack);
          const hh = mix(mix(bh, rh, kCol), RB_BLK_C, kPack);
          const sign = kCol > 0 ? RB_V1[i] : v;
          if (kGrow <= 0.001) return null;
          return <rect key={i} x={f2(x)} y={f2(y)} width={f2(ww)} height={f2(hh)} rx={2} fill={sign >= 0 ? LIGHT : ORANGE} stroke="none" />;
        })}
      </g>
      {/* block frame + label */}
      <path d={rr(RB_BLK_X - 6, RB_BLK_Y - 6, 4 * RB_BLK_C + 3 * RB_BLK_G + 12, 4 * RB_BLK_C + 3 * RB_BLK_G + 12, 6)} stroke={INK} {...drawn(kFrame)} />
      {kLabel > 0.002 && (
        <text
          x={128}
          y={RB_BLK_Y + 31}
          fill={INK}
          stroke="none"
          fontFamily={FONT.sans}
          fontWeight={650}
          fontSize={24}
          opacity={f2(kLabel)}
          transform={`translate(${f2((1 - kLabel) * -8)},0)`}
        >
          1 bit each
        </text>
      )}
    </Frame>
  );
};

export const GLYPHS: Record<string, React.FC<GlyphProps>> = {
  survey_1: SPFreshGlyph,
  survey_2: DeDriftGlyph,
  survey_3: RoutingSampleGlyph,
  survey_4: LIRAGlyph,
  survey_5: RaBitQGlyph,
};
