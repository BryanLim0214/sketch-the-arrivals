// Act 1 — The miss (hook + title). Night library: a new topic lands in room 17, the stale note sends the question elsewhere.
import React from "react";
import { AbsoluteFill, useCurrentFrame, staticFile, Img } from "remotion";
import { Stage, orbitCam, project, Cam } from "../world/Stage";
import { Library, roomPos, CARD_R } from "../world/Library";
import { T } from "../qa";
import { Chip } from "../ui";
import { C, FONT, FPS } from "../theme";
import { cue, cueEnd, scene } from "../timeline";
import { camAt, prog, vis, E, mix, drift } from "../anim";

const R17 = 17;

const roomCam = (room: number, back = 6.5, h = 3.2): Cam => {
  const [x, , z] = roomPos(room);
  const k = (9 - back) / 9;
  return { pos: [x * k, h, z * k], target: [x, 1.0, z], fov: 38 };
};
const cardCam = (room: number): Cam => {
  const [x, , z] = roomPos(room, CARD_R);
  return { pos: [x * 2.1, 2.3, z * 2.1], target: [x, 1.5, z], fov: 34 };
};

export const ActMiss: React.FC<{ t0?: number }> = ({ t0 = 0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const H = (p: string, n = 0) => cue("hook", p, n);
  const tRooms = H("thirty-two"), tClerk = H("clerk"), tNote = H("note"), tTwo = H("two best");
  const tCart = H("pile"), tOld = H("is old"), tAsk = H("Ask"), tAnswer = H("answer"), tNever = H("never");
  const tSo = H("So can search"), tTitle = scene("title").start;

  const cam = camAt([
    { t: 0, cam: orbitCam(1.05, 7.2, 1.7, [0, 1.1, 0], 40) },
    { t: tRooms - 0.3, cam: orbitCam(1.35, 19, 10.5, [0, 0.6, 0], 36), d: 3.2 },
    { t: tClerk, cam: orbitCam(1.5, 11, 5.6, [0, 1.2, 0], 34), d: 2.2 },
    { t: tCart - 0.2, cam: roomCam(R17), d: 2.0 },
    { t: tOld - 0.1, cam: cardCam(R17), d: 1.6 },
    { t: tAsk - 0.2, cam: orbitCam(2.3, 17, 9.5, [0, 0.8, 0], 36), d: 2.2 },
    { t: tAnswer, cam: roomCam(R17, 7.4, 4.2), d: 2.4 },
    { t: tSo - 0.2, cam: orbitCam(2.9, 24, 14, [0, 0.4, 0], 34), d: 4.0 },
  ], t);

  const roomsIn = prog(t, tRooms - 0.4, 1.6);
  const cards = prog(t, tNote - 0.2, 0.9);
  // first question (old topic): routed fine
  const orb1 = t < tCart ? { p: prog(t, tTwo - 1.0, 1.0), targets: [3, 4], arc: prog(t, tTwo, 0.9) } : null;
  // new books into room 17
  const cubes = 11 * prog(t, tCart, 2.4, E.linear);
  const glow17 = prog(t, tCart + 0.4, 1.2) * (t > tAnswer ? 0.75 + 0.25 * Math.sin((t - tAnswer) * 5) : 1);
  const stale = prog(t, tOld, 0.9);
  // second question (new topic): routed to the same old rooms, misses 17
  const orb2 = t >= tAsk ? { p: prog(t, tAsk, 1.0), targets: [3, 4], arc: prog(t, tAsk + 1.0, 0.9) * (1 - prog(t, tNever, 0.8)) } : null;
  const dim = prog(t, tSo, 1.5);
  const titleFade = prog(t, tTitle - 0.5, 0.5);

  const p17 = project(cam, [roomPos(R17)[0], 2.3, roomPos(R17)[2]]);
  const pc = project(cam, [roomPos(R17, CARD_R)[0], 2.0, roomPos(R17, CARD_R)[2]]);
  const pd = project(cam, [0, 2.2, 0]);

  return (
    <AbsoluteFill style={{ background: C.charcoal }}>
      <AbsoluteFill style={{ opacity: 1 - titleFade }}>
        <Stage cam={cam} focus={t > tOld && t < tAsk ? [roomPos(R17, CARD_R)[0], 1.5, roomPos(R17, CARD_R)[2]] : [0, 1, 0]} bloom={0.9}>
          <Library dark={1} ringOpacity={roomsIn} cardsVisible={cards} cardStale={0}
            staleRooms={{ [R17]: stale }} litRooms={{ [R17]: glow17 }} newCubes={{ [R17]: cubes }}
            routeRooms={{ 3: (orb1?.arc ?? 0) + (orb2?.arc ?? 0), 4: (orb1?.arc ?? 0) + (orb2?.arc ?? 0) }}
            orb={orb2 ?? orb1} />
        </Stage>
        {/* labels: only what the narration names */}
        <Chip id="lbl-clerk" t={t} a={tClerk} b={tCart - 0.3} x={pd.x} y={pd.y - 90} text="the clerk" color={C.amber} />
        <Chip id="lbl-room17" t={t} a={tCart + 0.6} b={tOld + 0.2} x={p17.x} y={p17.y - 90} text="room 17 · new books" color={C.orange} />
        <Chip id="lbl-oldnote" t={t} a={tOld + 0.4} b={tAsk - 0.2} x={pc.x} y={pc.y - 110} text="old note" />
        {/* the question */}
        <div style={{ position: "absolute", left: 192, top: 140, width: 1300, opacity: vis(t, tSo + 0.3, tTitle - 0.2, 0.6, 0.4), background: "rgba(10,11,14,0.86)", borderRadius: 20, padding: "26px 34px", border: "1px solid rgba(255,255,255,0.08)" }}>
          <T id="q1" role="title" style={{ color: "#F4EFE6", fontWeight: 650, fontSize: 64, fontStretch: "112%" }}>
            Can search find new information
          </T>
          <T id="q2" role="title" style={{ color: C.amber, fontWeight: 650, fontSize: 64, fontStretch: "112%", marginTop: 6,
            opacity: prog(t, cue("hook", "without"), 0.5) }}>
            without sending more data over the network?
          </T>
        </div>
        <AbsoluteFill style={{ background: "#000", opacity: dim * 0.25, pointerEvents: "none" }} />
      </AbsoluteFill>
      {t >= tTitle - 0.6 && <TitleCard t={t} />}
    </AbsoluteFill>
  );
};

const TitleCard: React.FC<{ t: number }> = ({ t }) => {
  const s = scene("title");
  const T0 = s.start;
  const tName = cue("title", "Panhapiseth"), tUni = cue("title", "University"), tSketch = cue("title", "Sketch");
  const tNot = cue("title", "Not"), tMany = cue("title", "many"), tFew = cue("title", "few");
  const out = 1 - prog(t, scene("kumar_intro").end - 0.4, 0.6, E.exit);
  const inA = prog(t, T0 - 0.5, 0.7);
  const wTitle = (k: number) => prog(t, T0 + 0.2 + k * 0.12, 0.7);
  // bytes comparison: one 24,576-byte summary vs 491 fifty-byte sketches (same total bytes)
  const tagsShown = Math.round(491 * prog(t, tMany, 2.2, E.linear));
  return (
    <AbsoluteFill style={{ background: C.charcoal, opacity: inA * out, transform: drift(t, 3, 2) }}>
      <div style={{ position: "absolute", left: 192, top: 140, width: 1536 }}>
        <T id="t-final" role="label" mono style={{ color: C.amber, letterSpacing: 2, opacity: prog(t, T0, 0.6) }}>FINAL PROJECT · DECEMBER 2, 2026</T>
        <div style={{ marginTop: 26, display: "flex", flexWrap: "wrap", gap: "0 26px" }}>
          {["Sketch", "the", "Arrivals,"].map((w, k) => (
            <T key={w} id={`t-w${k}`} role="title" style={{ fontSize: 132, fontWeight: 760, fontStretch: "118%", lineHeight: 1.0,
              color: w.startsWith("Arrivals") ? C.orange : "#F4EFE6", opacity: wTitle(k), transform: `translateY(${(1 - wTitle(k)) * 30}px)` }}>{w}</T>
          ))}
        </div>
        <div style={{ display: "flex", gap: "0 26px" }}>
          {["Not", "the", "Shards"].map((w, k) => (
            <T key={w + k} id={`t-n${k}`} role="title" style={{ fontSize: 132, fontWeight: 760, fontStretch: "118%", lineHeight: 1.05,
              color: w === "Shards" ? C.slateLight : "#F4EFE6", opacity: prog(t, T0 + 0.6 + k * 0.12, 0.7),
              transform: `translateY(${(1 - prog(t, T0 + 0.6 + k * 0.12, 0.7)) * 30}px)` }}>{w}</T>
          ))}
        </div>
        <T id="t-sub" role="label" mono style={{ marginTop: 22, fontSize: 34, color: "#BDB6A9", opacity: prog(t, T0 + 1.4, 0.8) }}>
          Byte-budgeted freshness for coordinator-routed vector search
        </T>
      </div>
      {/* author block */}
      <div style={{ position: "absolute", left: 192, top: 640, display: "flex", alignItems: "center", gap: 34, opacity: prog(t, tName - 0.2, 0.7) * (1 - prog(t, tMany - 0.6, 0.5, E.exit)) }}>
        <Img src={staticFile("logos/utpb_white_t.png")} style={{ height: 96 }} />
        <div>
          <T id="t-name" role="body" style={{ color: "#F4EFE6", fontWeight: 650, fontSize: 44 }}>Panhapiseth (Bryan) Lim</T>
          <T id="t-uni" role="label" style={{ color: "#BDB6A9", opacity: prog(t, tUni, 0.6) }}>Computer Science · The University of Texas Permian Basin</T>
        </div>
      </div>
      {/* bytes: 1 summary vs 491 sketches, drawn to scale by area */}
      <div style={{ position: "absolute", left: 192, top: 560, width: 1100, height: 240, opacity: prog(t, tMany - 0.2, 0.5) * out }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 200, height: 200, background: C.slate, borderRadius: 6 }} />
        <T id="t-sumlbl" role="label" mono style={{ position: "absolute", left: 230, top: 60, width: 420, color: C.slateLight, fontSize: 32 }}>1 summary{"\n"}24,576 B</T>
        <div style={{ position: "absolute", left: 560, top: 0, width: 300, height: 200, display: "flex", flexWrap: "wrap", alignContent: "flex-start", gap: 2 }}>
          {Array.from({ length: tagsShown }, (_, i) => <div key={i} style={{ width: 9, height: 9, background: C.orange, borderRadius: 1.5 }} />)}
        </div>
        <T id="t-taglbl" role="label" mono style={{ position: "absolute", left: 890, top: 60, width: 420, color: C.orange, fontSize: 32,
          opacity: prog(t, tFew - 0.3, 0.5) }}>491 sketches{"\n"}50 B each</T>
      </div>
    </AbsoluteFill>
  );
};
