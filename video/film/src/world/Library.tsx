// The recurring 3D metaphor (RULES G2): rooms = shards, desk = coordinator, cards = summaries,
// tags = sketches, orb = query, cubes = passages. Premium dark look: glossy shelf units with lit edge strips,
// reflective floor, emissive accents that bloom. Fully frame-driven (no clocks, no runtime randomness).
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBox, MeshReflectorMaterial } from "@react-three/drei";
import { C } from "../theme";

export const N_ROOMS = 32;
export const RING_R = 9;
export const CARD_R = 3.1;

export const roomAngle = (i: number) => (i / N_ROOMS) * Math.PI * 2 + Math.PI / 2;
export const roomPos = (i: number, r = RING_R): [number, number, number] => {
  const a = roomAngle(i);
  return [Math.cos(a) * r, 0, Math.sin(a) * r];
};
const prand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export type LibraryState = {
  dark?: number;
  litRooms?: Record<number, number>;
  routeRooms?: Record<number, number>;
  newCubes?: Record<number, number>;
  cardStale?: number;
  staleRooms?: Record<number, number>;
  cardsVisible?: number;
  refreshCard?: { room: number; p: number } | null;
  orb?: { p: number; targets: number[]; arc: number; home?: [number, number, number] } | null;
  tags?: { room: number; p: number }[];
  ringOpacity?: number;
  booksOpacity?: number;
  deskVisible?: number;
  reflect?: boolean;
};

const SLAB = "#1E2026", STRIP_OLD = new THREE.Color("#8FA3BF"), STRIP_NEW = new THREE.Color(C.orange);

const Room: React.FC<{ i: number; glow: number; route: number; opacity: number }> = ({ i, glow, route, opacity }) => {
  if (opacity <= 0.01) return null;
  const [x, , z] = roomPos(i);
  const a = roomAngle(i);
  const strip = STRIP_OLD.clone().lerp(STRIP_NEW, Math.min(1, glow));
  const s = 0.6 + 0.4 * opacity;
  return (
    <group position={[x, 0, z]} rotation={[0, -a - Math.PI / 2, 0]} scale={[s, s, s]}>
      <RoundedBox args={[1.56, 0.14, 1.0]} radius={0.05} position={[0, 0.07, -0.1]}>
        <meshPhysicalMaterial color={SLAB} roughness={0.28} clearcoat={1} clearcoatRoughness={0.1} metalness={0.2} />
      </RoundedBox>
      <RoundedBox args={[1.56, 1.9, 0.12]} radius={0.05} position={[0, 1.0, -0.56]}>
        <meshPhysicalMaterial color={SLAB} roughness={0.3} clearcoat={1} clearcoatRoughness={0.12} metalness={0.2} />
      </RoundedBox>
      {[-0.74, 0.74].map((sx) => (
        <RoundedBox key={sx} args={[0.1, 1.9, 0.9]} radius={0.04} position={[sx, 1.0, -0.12]}>
          <meshPhysicalMaterial color={SLAB} roughness={0.3} clearcoat={1} metalness={0.2} />
        </RoundedBox>
      ))}
      {[0.6, 1.1, 1.58].map((y) => (
        <mesh key={y} position={[0, y, -0.32]}>
          <boxGeometry args={[1.36, 0.035, 0.44]} />
          <meshStandardMaterial color="#2B2E35" roughness={0.6} />
        </mesh>
      ))}
      {/* lit edge strip: slate = old content, orange = new passages (always paired with a label) */}
      <mesh position={[0, 1.98, -0.12]}>
        <boxGeometry args={[1.56, 0.05, 0.92]} />
        <meshStandardMaterial color={strip} emissive={strip} emissiveIntensity={0.55 + glow * 2.2} toneMapped={false} />
      </mesh>
      {route > 0.01 && (
        <mesh position={[0, 0.012, 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.95, 1.08, 64]} />
          <meshBasicMaterial color={C.teal} transparent opacity={Math.min(1, route)} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
};

const Books: React.FC<{ opacity: number; ringOpacity: number }> = ({ opacity, ringOpacity }) => {
  const { mats, cols } = useMemo(() => {
    const list: THREE.Matrix4[] = [], colors: THREE.Color[] = [];
    const palette = ["#6E7F96", "#8A7C6E", "#5B6B7F", "#9C8F7E", "#4F5D70", "#7A8899"];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < N_ROOMS; i++) {
      const a = roomAngle(i), rot = new THREE.Euler(0, -a - Math.PI / 2, 0);
      const base = new THREE.Vector3(...roomPos(i));
      [0.62, 1.12, 1.6].forEach((y, row) => {
        let x = -0.62;
        for (let b = 0; b < 11 && x < 0.6; b++) {
          const w = 0.06 + prand(i * 100 + row * 10 + b) * 0.05, h = 0.24 + prand(i * 7 + b * 3 + row) * 0.16;
          const local = new THREE.Vector3(x + w / 2, y + h / 2 + 0.02, -0.36).applyEuler(rot);
          p.copy(base).add(local); q.setFromEuler(rot); s.set(w, h, 0.26);
          m.compose(p, q, s); list.push(m.clone());
          colors.push(new THREE.Color(palette[(i * 7 + b * 3 + row) % palette.length]));
          x += w + 0.014;
        }
      });
    }
    return { mats: list, cols: colors };
  }, []);
  const ref = React.useRef<THREE.InstancedMesh>(null);
  React.useLayoutEffect(() => {
    const im = ref.current; if (!im) return;
    mats.forEach((mm, j) => { im.setMatrixAt(j, mm); im.setColorAt(j, cols[j]); });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.visible = ringOpacity > 0.6 && opacity > 0.02;
    (im.material as THREE.MeshStandardMaterial).opacity = opacity;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, mats.length]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.55} emissive="#20242c" emissiveIntensity={0.4} transparent />
    </instancedMesh>
  );
};

const NewCubes: React.FC<{ room: number; n: number }> = ({ room, n }) => {
  const a = roomAngle(room), rot = new THREE.Euler(0, -a - Math.PI / 2, 0);
  const base = new THREE.Vector3(...roomPos(room));
  const cubes = [];
  const full = Math.floor(n), frac = n - full;
  for (let k = 0; k < Math.ceil(n); k++) {
    const fall = k < full ? 1 : frac;
    const e = 1 - Math.pow(1 - fall, 3);
    const lx = -0.5 + (k % 4) * 0.33, lz = 0.12 + Math.floor(k / 4) * 0.22;
    const y = 0.26 + (1 - e) * 4;
    const local = new THREE.Vector3(lx, y, lz).applyEuler(rot);
    cubes.push(
      <mesh key={k} position={base.clone().add(local)} rotation={[0, -a, 0]}>
        <boxGeometry args={[0.2, 0.2, 0.2]} />
        <meshStandardMaterial color={C.orange} emissive={C.orange} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>,
    );
  }
  return <>{cubes}</>;
};

const cardTexture = (() => {
  let tex: THREE.CanvasTexture | null = null;
  return () => {
    if (tex) return tex;
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 320;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#E9EEF5"; g.fillRect(0, 0, 256, 320);
    g.fillStyle = "#3D4C60";
    for (let k = 0; k < 16; k++) {
      const x = 48 + (k % 4) * 54, y = 70 + Math.floor(k / 4) * 62;
      g.beginPath(); g.arc(x + (prand(k) - 0.5) * 18, y + (prand(k + 9) - 0.5) * 18, 12, 0, Math.PI * 2); g.fill();
    }
    tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  };
})();

const Card: React.FC<{ i: number; stale: number; vis: number; flip: number }> = ({ i, stale, vis, flip }) => {
  if (vis <= 0.01) return null;
  const [x, , z] = roomPos(i, CARD_R);
  const a = roomAngle(i);
  const tint = new THREE.Color("#ffffff").lerp(new THREE.Color("#6d6a64"), stale * 0.8);
  return (
    <group position={[x, 1.75, z]} rotation={[0, -a + Math.PI / 2, 0]}>
      <mesh rotation={[0, flip * Math.PI * 2, 0]} scale={[vis, vis, vis]}>
        <planeGeometry args={[0.44, 0.55]} />
        <meshStandardMaterial map={cardTexture()} color={tint} emissiveMap={cardTexture()} emissive={tint}
          emissiveIntensity={0.16 * (1 - stale * 0.6)} side={THREE.DoubleSide} roughness={0.9} toneMapped={false} />
      </mesh>
    </group>
  );
};

const Desk: React.FC = () => (
  <group>
    <mesh position={[0, 0.6, 0]}>
      <cylinderGeometry args={[1.45, 1.65, 1.2, 96]} />
      <meshPhysicalMaterial color="#0C0D10" roughness={0.18} clearcoat={1} clearcoatRoughness={0.06} metalness={0.4} />
    </mesh>
    <mesh position={[0, 1.215, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[1.45, 0.025, 12, 128]} />
      <meshStandardMaterial color={C.amber} emissive={C.amber} emissiveIntensity={2.2} toneMapped={false} />
    </mesh>
    <mesh position={[0.62, 1.55, 0.2]}>
      <sphereGeometry args={[0.1, 24, 24]} />
      <meshBasicMaterial color="#FFE2B8" toneMapped={false} />
    </mesh>
    <pointLight position={[0.62, 1.7, 0.2]} intensity={7} distance={7} color={C.amber} />
  </group>
);

const arcCurve = (to: [number, number, number]) => {
  const start = new THREE.Vector3(0, 2.0, 0), end = new THREE.Vector3(to[0] * 0.93, 1.2, to[2] * 0.93);
  const mid = start.clone().lerp(end, 0.5); mid.y += 2.6;
  return new THREE.QuadraticBezierCurve3(start, mid, end);
};
const Arc: React.FC<{ room: number; p: number; color: string }> = ({ room, p, color }) => {
  const geo = useMemo(() => {
    if (p <= 0.001) return null;
    const curve = arcCurve(roomPos(room));
    const pts = curve.getPoints(80).slice(0, Math.max(2, Math.round(80 * Math.min(1, p))));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.04, 10, false);
  }, [room, p]);
  if (!geo) return null;
  return (<mesh geometry={geo}><meshBasicMaterial color={color} toneMapped={false} /></mesh>);
};

const Tag: React.FC<{ room: number; p: number }> = ({ room, p }) => {
  const curve = useMemo(() => {
    const [x, , z] = roomPos(room);
    const s = new THREE.Vector3(x * 0.92, 1.4, z * 0.92), e = new THREE.Vector3(x * 0.2, 1.7, z * 0.2);
    const m = s.clone().lerp(e, 0.5); m.y += 1.8;
    return new THREE.QuadraticBezierCurve3(s, m, e);
  }, [room]);
  if (p <= 0 || p >= 1) return null;
  const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  return (
    <mesh position={curve.getPoint(e)} rotation={[0.3, p * 4, 0.2]}>
      <boxGeometry args={[0.26, 0.15, 0.02]} />
      <meshStandardMaterial color={C.orange} emissive={C.orange} emissiveIntensity={2.0} toneMapped={false} />
    </mesh>
  );
};

export const Floor: React.FC<{ reflect?: boolean }> = ({ reflect = true }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
    <circleGeometry args={[60, 128]} />
    {reflect ? (
      <MeshReflectorMaterial blur={[400, 120]} resolution={1024} mixBlur={1} mixStrength={18} roughness={0.9} depthScale={1.1}
        minDepthThreshold={0.4} maxDepthThreshold={1.3} color="#0F1013" metalness={0.55} mirror={0} />
    ) : (
      <meshStandardMaterial color="#0F1013" roughness={0.6} metalness={0.3} />
    )}
  </mesh>
);

export const Library: React.FC<LibraryState> = ({
  litRooms = {}, routeRooms = {}, newCubes = {}, cardStale = 0, staleRooms = {}, cardsVisible = 1, refreshCard = null,
  orb = null, tags = [], ringOpacity = 1, booksOpacity = 1, deskVisible = 1, reflect = true,
}) => {
  const orbPos = useMemo(() => {
    if (!orb) return null;
    const home = new THREE.Vector3(...(orb.home ?? [0, 2.2, 15]));
    const desk = new THREE.Vector3(0, 2.0, 0);
    const k = Math.min(1, orb.p);
    return home.lerp(desk, 1 - Math.pow(1 - k, 3));
  }, [orb]);
  return (
    <group>
      <Floor reflect={reflect} />
      {Array.from({ length: N_ROOMS }, (_, i) => (
        <Room key={i} i={i} glow={litRooms[i] ?? 0} route={routeRooms[i] ?? 0}
          opacity={Math.max(0, Math.min(1, ringOpacity * 1.6 - (i / N_ROOMS) * 0.6))} />
      ))}
      <Books opacity={booksOpacity} ringOpacity={ringOpacity} />
      {Object.entries(newCubes).map(([r, n]) => <NewCubes key={r} room={Number(r)} n={n} />)}
      {deskVisible > 0.01 && <group scale={[1, deskVisible, 1]}><Desk /></group>}
      {Array.from({ length: N_ROOMS }, (_, i) => (
        <Card key={i} i={i} stale={Math.max(cardStale, staleRooms[i] ?? 0)} vis={cardsVisible} flip={refreshCard && refreshCard.room === i ? refreshCard.p : 0} />
      ))}
      {orbPos && (
        <mesh position={orbPos}>
          <sphereGeometry args={[0.2, 32, 32]} />
          <meshBasicMaterial color="#FFF6E8" toneMapped={false} />
        </mesh>
      )}
      {orb && orb.targets.map((r) => <Arc key={r} room={r} p={orb.arc} color={C.teal} />)}
      {tags.map((tg, k) => <Tag key={k} room={tg.room} p={tg.p} />)}
    </group>
  );
};
