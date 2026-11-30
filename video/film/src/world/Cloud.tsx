// Real MS MARCO embedding map (t-SNE 3D of 5,500 passages + the example query and its true top-10).
// Points can recolor by group and morph into the 32 rooms of the library (data -> metaphor match cut).
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import cloudJson from "../data/cloud.json";
import { roomPos, roomAngle } from "./Library";
import { C } from "../theme";

type P = [number, number, number, number, number, number];
const PTS = (cloudJson as unknown as { points: P[] }).points;
export const QUERY_IDX = PTS.findIndex((p) => p[5] === 2);
export const QUERY_POS = PTS[QUERY_IDX].slice(0, 3) as [number, number, number];
export const NEIGHBOR_IDX = PTS.map((p, i) => (p[5] === 1 ? i : -1)).filter((i) => i >= 0);
export const CLOUD_CENTER: [number, number, number] = [0, 3.2, 0];

const prand = (n: number) => { const x = Math.sin(n * 91.7 + 13.3) * 43758.5453; return x - Math.floor(x); };
// muted, perceptually even group tones (grouping only; never the sole carrier of meaning)
export const groupColor = (g: number) => new THREE.Color().setHSL(((g * 0.618034) % 1), 0.55, 0.62);

export type CloudState = {
  visible: number;   // 0..1
  grouped: number;   // 0 neutral color .. 1 group colors
  morph: number;     // 0 map positions .. 1 inside rooms
  shrink?: number;   // 0..1 shrink points into rooms
  highlightNeighbors?: number;  // 0..1 orange the example's true top-10
  dimOthers?: number;           // 0..1 fade non-highlighted points
};

const VERT = `
attribute vec3 color; attribute float size; varying vec3 vColor; varying float vA;
uniform float uScale; uniform float uAlpha;
void main() {
  vColor = color; vA = uAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
varying vec3 vColor; varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5; float d = length(c);
  float core = smoothstep(0.5, 0.18, d);
  float halo = smoothstep(0.5, 0.0, d) * 0.35;
  float a = (core + halo) * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor * (0.9 + core * 0.6), a);
}`;

export const Cloud: React.FC<CloudState> = ({ visible, grouped, morph, shrink = 0, highlightNeighbors = 0, dimOthers = 0 }) => {
  const targets = useMemo(() => PTS.map((p, i) => {
    const g = p[3] < 0 ? 0 : p[3];
    const [x, , z] = roomPos(g);
    const a = roomAngle(g), rot = new THREE.Euler(0, -a - Math.PI / 2, 0);
    const local = new THREE.Vector3((prand(i) - 0.5) * 1.1, 0.4 + prand(i + 7) * 1.3, (prand(i + 3) - 0.5) * 0.7 - 0.05).applyEuler(rot);
    return new THREE.Vector3(x, 0, z).add(local);
  }), []);
  const neighborSet = useMemo(() => new Set(NEIGHBOR_IDX), []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(PTS.length * 3), 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(PTS.length * 3), 3));
    g.setAttribute("size", new THREE.Float32BufferAttribute(new Float32Array(PTS.length), 1));
    return g;
  }, []);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 1200 }, uAlpha: { value: 1 } },
  }), []);
  useLayoutEffect(() => {
    const pos = geo.getAttribute("position") as THREE.BufferAttribute, col = geo.getAttribute("color") as THREE.BufferAttribute;
    const siz = geo.getAttribute("size") as THREE.BufferAttribute;
    const neutral = new THREE.Color("#8FA0B8"), orange = new THREE.Color(C.orange), white = new THREE.Color("#ffffff"), dim = new THREE.Color("#2a3140");
    const v = new THREE.Vector3();
    PTS.forEach((p, i) => {
      const g = p[3] < 0 ? 0 : p[3];
      const k = Math.max(0, Math.min(1, morph * 1.6 - (g / 32) * 0.6));
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      v.set(p[0] + CLOUD_CENTER[0], p[1] + CLOUD_CENTER[1], p[2] + CLOUD_CENTER[2]).lerp(targets[i], e);
      pos.setXYZ(i, v.x, v.y, v.z);
      const isQ = p[5] === 2, isN = neighborSet.has(i);
      const c = neutral.clone().lerp(groupColor(g), grouped);
      if (isN) c.lerp(orange, highlightNeighbors);
      if (isQ) c.copy(white);
      if (!isN && !isQ) c.lerp(dim, dimOthers * 0.8);
      col.setXYZ(i, c.r, c.g, c.b);
      siz.setX(i, (isQ ? 0.5 : isN ? 0.34 + highlightNeighbors * 0.12 : 0.16) * (1 - shrink * 0.7));
    });
    pos.needsUpdate = true; col.needsUpdate = true; siz.needsUpdate = true;
    mat.uniforms.uAlpha.value = visible;
  });
  if (visible <= 0.01) return null;
  return <points geometry={geo} material={mat} frustumCulled={false} />;
};

/** lines from the query to its true top-10 (drawn progressively) */
export const NeighborLines: React.FC<{ p: number }> = ({ p }) => {
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  useLayoutEffect(() => {
    const q = new THREE.Vector3(...QUERY_POS).add(new THREE.Vector3(...CLOUD_CENTER));
    const arr: number[] = [];
    NEIGHBOR_IDX.forEach((i, k) => {
      const kk = Math.max(0, Math.min(1, p * 1.5 - k * 0.05));
      if (kk <= 0) return;
      const n = new THREE.Vector3(PTS[i][0], PTS[i][1], PTS[i][2]).add(new THREE.Vector3(...CLOUD_CENTER));
      const e = q.clone().lerp(n, kk);
      arr.push(q.x, q.y, q.z, e.x, e.y, e.z);
    });
    geo.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
  });
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color={C.orange} transparent opacity={0.9} />
    </lineSegments>
  );
};
