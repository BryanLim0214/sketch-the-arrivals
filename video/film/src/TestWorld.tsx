import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate, Easing } from "remotion";
import { Stage, orbitCam, project } from "./world/Stage";
import { Library } from "./world/Library";
import { T } from "./qa";
import { C } from "./theme";
export const TestWorld: React.FC = () => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, 89], [0, 1], { easing: Easing.bezier(0.65, 0, 0.35, 1) });
  const cam = orbitCam(0.9 + p * 0.5, 17 - p * 3, 9 - p * 2, [0, 0.8, 0], 34);
  const lbl = project(cam, [0, 2.4, 0]);
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <Stage cam={cam} focus={[0, 1, 0]}>
        <Library litRooms={{ 17: 1 }} newCubes={{ 17: 8 }} cardStale={0.6} routeRooms={{ 3: 1, 4: 1 }}
          orb={{ p: 1, targets: [3, 4], arc: 1 }} tags={[{ room: 21, p: 0.4 }, { room: 12, p: 0.65 }]} />
      </Stage>
      <T id="desk-label" role="label" style={{ position: "absolute", left: lbl.x - 120, top: lbl.y - 70, width: 240, textAlign: "center", color: C.ink, fontWeight: 600 }}>
        coordinator
      </T>
    </AbsoluteFill>
  );
};
