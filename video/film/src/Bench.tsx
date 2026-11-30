import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, Easing, staticFile } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Environment, RoundedBox, ContactShadows } from "@react-three/drei";
import { EffectComposer, Bloom, DepthOfField, Vignette, Noise } from "@react-three/postprocessing";
import { FONT } from "./theme";

const Ring: React.FC<{ t: number }> = ({ t }) => {
  const items = Array.from({ length: 32 }, (_, i) => i);
  return (
    <group rotation={[0, t * 0.15, 0]}>
      {items.map((i) => {
        const a = (i / 32) * Math.PI * 2, r = 6;
        const lit = i === 5 || i === 21;
        return (
          <RoundedBox key={i} args={[0.9, 1.4 + (i % 4) * 0.15, 0.9]} radius={0.12} smoothness={4}
            position={[Math.cos(a) * r, 0.7, Math.sin(a) * r]}>
            <meshPhysicalMaterial color={lit ? "#d97757" : "#e9e4da"} roughness={0.35} clearcoat={1} clearcoatRoughness={0.2}
              emissive={lit ? "#d97757" : "#000000"} emissiveIntensity={lit ? 0.6 : 0} />
          </RoundedBox>
        );
      })}
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.9, 1.1, 1, 48]} />
        <meshPhysicalMaterial color="#141413" roughness={0.25} clearcoat={1} />
      </mesh>
    </group>
  );
};

export const Bench: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const p = interpolate(f, [0, durationInFrames], [0, 1], { easing: Easing.bezier(0.65, 0, 0.35, 1) });
  const camR = 14 - 4 * p, camY = 6 - 2 * p;
  return (
    <AbsoluteFill style={{ background: "#faf9f5" }}>
      <ThreeCanvas width={width} height={height} camera={{ position: [camR, camY, camR * 0.6], fov: 35 }}
        onCreated={({ camera }) => camera.lookAt(0, 0.6, 0)}>
        <Environment files={staticFile("hdri/studio_small_09_2k.hdr")} />
        <Ring t={f / 30} />
        <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={20} blur={2.4} far={4} frames={1} />
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.9} />
          <DepthOfField focusDistance={0.02} focalLength={0.05} bokehScale={2.5} />
          <Vignette eskil={false} offset={0.2} darkness={0.5} />
          <Noise opacity={0.03} />
        </EffectComposer>
      </ThreeCanvas>
      <div style={{ position: "absolute", left: 120, top: 110, fontFamily: FONT.sans, fontSize: 96, color: "#141413",
        opacity: interpolate(f, [10, 30], [0, 1], { extrapolateRight: "clamp" }) }}>
        Sketch the <i>arrivals</i>
      </div>
      <div style={{ position: "absolute", left: 124, top: 230, fontFamily: FONT.mono, fontSize: 30, color: "#d97757", letterSpacing: 1 }}>
        50 bytes · 1 bit per number
      </div>
    </AbsoluteFill>
  );
};
