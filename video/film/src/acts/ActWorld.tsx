// Act 2 — How search finds things: passage -> vector -> real embedding map -> shards (rooms) -> coordinator,
// summaries, staleness + recent recall, the byte budget, and the project's four goals. Dark stage, light panels.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Stage, orbitCam, project, Cam } from "../world/Stage";
import { Library, roomPos } from "../world/Library";
import { Cloud, NeighborLines, QUERY_POS, CLOUD_CENTER } from "../world/Cloud";
import { T } from "../qa";
import { Chip, Term, Panel } from "../ui";
import { C, FPS } from "../theme";
import { cue, scene } from "../timeline";
import { camAt, prog, vis, E, mix } from "../anim";
import passage from "../data/passage.json";
import { IconTiles, Tile } from "../icons";
import { SearchCheck, Coins, Scale, Map as MapIcon } from "lucide-react";

const Q3: [number, number, number] = [QUERY_POS[0] + CLOUD_CENTER[0], QUERY_POS[1] + CLOUD_CENTER[1], QUERY_POS[2] + CLOUD_CENTER[2]];
const ROOM_A = 5, ROOM_B = 6, WRONG = [20, 21];
const NEW_ROOMS = [9, 10, 11, 12, 13, 14, 15, 16];
const INK = "#0E0F12";

export const ActWorld: React.FC<{ t0?: number }> = ({ t0 = 0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const v = (p: string, n = 0) => cue("vectors", p, n), s = (p: string, n = 0) => cue("shards", p, n);
  const m = (p: string, n = 0) => cue("summary", p, n), st = (p: string, n = 0) => cue("stale", p, n);
  const b = (p: string, n = 0) => cue("bytes", p, n), g = (p: string, n = 0) => cue("goals", p, n);
  const T0 = scene("vectors").start;

  const tStrip = v("list of three"), tSimilar = v("similar ideas"), tQuestion = v("question's best"), tNN = v("nearest neighbors"), tMap = v("This map"), tData = v("Our data is"), tWeb = v("web passages");
  const tGroups = s("groups called"), t32 = s("thirty-two"), tRooms = s("those are the rooms"), tCoord = s("coordinator"), tTwo = s("searches only two");
  const tSum = m("summary of each"), tNote = m("clerk's note"), tCompare = m("compares"), tClosest = m("two closest"), tMerge = m("merges"), tNever = m("merges") + 2.6;
  const r2 = (p: string, n = 0) => cue("recall2", p, n);
  const tArrive = st("keep arriving"), tEpoch = st("every round"), tStill = st("summaries still"), tWrong = st("wrong shards");
  const tRecall = st("Recall is"), tRecent = r2("recent recall"), tFour = r2("Four new"), tOne = r2("one returned"), tPct = r2("twenty-five percent");
  const tBytes = b("Bytes"), tOneSum = b("One summary"), tAll = b("Refreshing all"), tAns = b("answering all"), tBudget = b("fixed allowance"), tCounter = b("message counter");
  const tGoals = g("four goals"), tG = [g("One keep"), g("Two spend"), g("Three test"), g("Four show")];
  const tEnd = scene("kumar_survey").end;

  const sumCam = (() => { const [x, , z] = roomPos(ROOM_A); return { pos: [x * 0.1 - z * 0.62, 8.5, z * 0.1 + x * 0.62], target: [x * 0.5, 0.9, z * 0.5], fov: 36 } as Cam; })();
  const cam: Cam = camAt([
    { t: T0, cam: orbitCam(0.4, 15, 4.8, CLOUD_CENTER, 34) },
    { t: tSimilar - 0.5, cam: orbitCam(0.8, 13, 4.4, CLOUD_CENTER, 34), d: 3.5 },
    { t: tQuestion - 0.3, cam: { pos: [Q3[0] + 3.0, Q3[1] + 1.2, Q3[2] + 3.2], target: Q3, fov: 34 }, d: 2.4 },
    { t: tMap, cam: orbitCam(1.3, 15, 5.5, CLOUD_CENTER, 34), d: 2.6 },
    { t: t32 - 0.4, cam: orbitCam(1.6, 22, 12.5, [0, 0.8, 0], 36), d: 3.0 },
    { t: tCoord, cam: orbitCam(1.75, 15, 7.0, [0, 1.0, 0], 35), d: 2.4 },
    { t: tSum - 0.2, cam: sumCam, d: 2.2 },
    { t: tNote + 0.4, cam: orbitCam(1.95, 12, 6.0, [0, 1.3, 0], 34), d: 2.2 },
    { t: tArrive - 0.3, cam: orbitCam(2.4, 18, 9.5, [0, 0.8, 0], 36), d: 3.0 },
    { t: tRecall - 0.3, cam: orbitCam(2.7, 20, 10.5, [-4, 0.8, 0], 36), d: 2.8 },
    { t: tBytes, cam: orbitCam(3.0, 24, 14, [-2, 0.4, 0], 34), d: 4.0 },
    { t: tGoals - 0.2, cam: orbitCam(3.4, 21, 7.5, [4, 1.2, 0], 34), d: 4.0 },
  ], t);

  const cloudVis = prog(t, tSimilar - 0.8, 1.2) * (1 - prog(t, tRooms + 0.6, 0.9));
  const grouped = prog(t, tGroups, 1.2);
  const morph = prog(t, t32 - 0.2, 2.4, E.linear);
  const roomsIn = prog(t, tRooms - 0.4, 1.4);
  const deskCards = prog(t, tNote - 0.6, 1.0);
  const orbFresh = t >= tTwo && t < tArrive ? { p: prog(t, tTwo - 0.2, 0.9), targets: [ROOM_A, ROOM_B], arc: prog(t, tClosest, 0.9) * (1 - prog(t, tNever, 0.6)) } : null;
  const rain = prog(t, tArrive, 6.0, E.linear);
  const cubes: Record<number, number> = {};
  NEW_ROOMS.forEach((r, k) => { cubes[r] = Math.max(0, Math.min(10, rain * 14 - k * 0.6)); });
  const stale = prog(t, tStill, 1.0);
  const orbStale = t >= tWrong - 0.6 && t < tBytes ? { p: prog(t, tWrong - 0.8, 0.8), targets: WRONG, arc: prog(t, tWrong, 0.8) * (1 - prog(t, tBytes - 0.6, 0.5)) } : null;
  const lit: Record<number, number> = {};
  NEW_ROOMS.forEach((r) => { lit[r] = prog(t, tArrive + 1.0, 1.5); });
  const booksDim = prog(t, tNever, 0.8) * (1 - prog(t, tArrive - 0.5, 0.8));
  const panelDim = Math.max(prog(t, tRecall - 0.2, 0.8) * (1 - prog(t, tBytes - 0.3, 0.6)) * 0.45, prog(t, tBytes, 0.8) * 0.6);

  const pq = project(cam, Q3);
  const pDesk = project(cam, [0, 2.5, 0]);
  const pA = project(cam, [roomPos(ROOM_A)[0], 2.6, roomPos(ROOM_A)[2]]);
  const pNew = project(cam, [roomPos(12)[0], 2.6, roomPos(12)[2]]);

  return (
    <AbsoluteFill style={{ background: INK }}>
      <Stage cam={cam} focus={t < tSimilar ? null : t < tRooms ? Q3 : [0, 1, 0]} dof={t < tRooms ? 0.22 : 1} bloom={t < tRooms ? 0.45 : 0.85}>
        <Cloud visible={cloudVis} grouped={grouped} morph={morph} shrink={prog(t, tRooms, 1.2)}
          highlightNeighbors={prog(t, tQuestion + 0.4, 0.8) * (1 - prog(t, tGroups, 0.8))} dimOthers={prog(t, tQuestion, 0.8) * (1 - prog(t, tMap + 0.5, 1.0))} />
        {t > tQuestion && t < tGroups + 1 && <NeighborLines p={prog(t, tNN - 0.3, 1.2) * (1 - prog(t, tGroups, 0.8))} />}
        <Library ringOpacity={roomsIn} cardsVisible={deskCards} cardStale={stale * 0.9} litRooms={lit} newCubes={t >= tArrive ? cubes : {}}
          routeRooms={orbFresh ? { [ROOM_A]: orbFresh.arc, [ROOM_B]: orbFresh.arc } : orbStale ? { [WRONG[0]]: orbStale.arc, [WRONG[1]]: orbStale.arc } : {}}
          orb={orbStale ?? orbFresh} booksOpacity={1 - booksDim * 0.8} deskVisible={prog(t, tCoord - 0.4, 1.0)} />
      </Stage>
      <AbsoluteFill style={{ background: INK, opacity: panelDim, pointerEvents: "none" }} />

      <PassageToVector t={t} tIn={T0 + 2.5} tStrip={tStrip} tVector={v("called a vector")} tOut={tSimilar + 0.4} />

      <Chip id="w-q" t={t} a={tQuestion + 0.2} b={tData} x={pq.x} y={pq.y - 110} text="the question" />
      <Chip id="w-nn" t={t} a={tNN} b={tData} x={pq.x} y={pq.y + 46} text="its 10 true nearest neighbors" color={C.amber} />
      <DatasetCard t={t} a={tData - 0.15} b={tMap + 0.1} tWeb={tWeb} />
      <SourceNote t={t} a={tMap + 0.1} b={tGroups + 0.2} />

      <Term t={t} a={tGroups + 0.3} b={tRooms - 0.1} term="shard" def="a group of passages stored together" />
      <Term t={t} a={tRooms} b={tCoord - 0.2} term="32 shards" def="each one is a room in the library" />
      <Term t={t} a={tCoord} b={tSum - 0.3} term="coordinator" def="sends each question to 2 shards" />
      <Chip id="w-clerk" t={t} a={tCoord + 0.3} b={tSum - 0.4} x={pDesk.x} y={pDesk.y - 84} text="the clerk" color={C.amber} />
      <Term t={t} a={tSum} b={tCompare - 0.2} term="summary" def="16 centers per shard · 24,576 bytes" />
      <SummaryCard t={t} a={tSum + 0.2} tSixteen={m("sixteen points")} tNote={tNote} b={tCompare + 0.3} from={pA} to={pDesk} />
      <TopTen t={t} a={tMerge} b={tNever + 0.4} />

      <Term t={t} a={tEpoch} b={tStill} term="a round" def="~1,000 new passages arrive, 200 questions are asked" />
      <EpochCounter t={t} a={tArrive} b={tRecall - 0.3} />
      <Chip id="w-new" t={t} a={tStill} b={tRecall - 0.3} x={pNew.x} y={pNew.y - 80} text="new passages" color={C.orange} />
      <Chip id="w-stale" t={t} a={tStill + 0.3} b={tRecall - 0.3} x={192} y={620} align="left" text="notes still describe the old shards" />
      <Chip id="w-miss" t={t} a={tWrong + 0.2} b={tRecall - 0.3} x={192} y={700} align="left" text="the route skips the rooms with the new answers" color={C.orange} />
      <RecallPanel t={t} a={tRecall} tRecent={tRecent} tFour={tFour} tOne={tOne} tPct={tPct} b={tBytes - 0.2} />
      <BytesPanel t={t} a={tOneSum - 0.45} tOne={tOneSum} tAll={tAll} tAns={tAns} tBudget={tBudget} tCounter={tCounter} b={tGoals - 0.3} />
      <Goals t={t} a={tGoals} tg={tG} b={tEnd - 0.4} />
    </AbsoluteFill>
  );
};

const SourceNote: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 192, top: 610, opacity: o, background: "rgba(10,11,14,0.82)", borderRadius: 16, padding: "18px 26px",
      border: "1px solid rgba(255,255,255,0.10)" }}>
      <T id="w-src1" role="label" style={{ color: "#F4EFE6", fontWeight: 650 }}>This map: 5,500 passages, squashed from 384 numbers into 3D</T>
      <T id="w-src3" role="label" mono style={{ color: "#A9A398", marginTop: 6, fontSize: 32 }}>meaning by Sentence-Transformers (MiniLM)</T>
    </div>
  );
};

const PassageToVector: React.FC<{ t: number; tIn: number; tStrip: number; tVector: number; tOut: number }> = ({ t, tIn, tStrip, tVector, tOut }) => {
  const o = vis(t, tIn, tOut, 0.5, 0.6);
  if (o <= 0) return null;
  const toStrip = prog(t, tStrip - 0.2, 1.4);
  const vec = (passage as { vec: number[] }).vec;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 170, width: 1220, padding: "34px 40px", background: "#F6F3EC", borderRadius: 20,
        boxShadow: "0 40px 80px rgba(0,0,0,0.5)", opacity: 1 - toStrip * 0.85, transform: `scale(${1 - toStrip * 0.05})`, transformOrigin: "top left" }}>
        <T id="pv-label" role="label" mono style={{ color: C.slate, fontSize: 32 }}>MS MARCO passage 6168521</T>
        <T id="pv-text" role="body" style={{ color: C.ink, marginTop: 14, fontSize: 44, lineHeight: 1.25 }}>
          How long does cooked chicken last in the fridge? While cooked poultry can keep for several days in the refrigerator…
        </T>
      </div>
      <div style={{ position: "absolute", left: 192, top: 470, width: 1536, height: 220, opacity: toStrip, display: "flex", alignItems: "center" }}>
        {vec.map((x, i) => {
          const h = Math.min(104, Math.abs(x) * 900), k = prog(t, tStrip + i * 0.003, 0.4);
          return <div key={i} style={{ width: 4, height: h * k, background: x >= 0 ? "#F4EFE6" : C.amber, transform: `translateY(${x >= 0 ? -h * k / 2 : h * k / 2}px)` }} />;
        })}
      </div>
      <div style={{ position: "absolute", left: 192, top: 690, width: 1536, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <T id="pv-384" role="label" mono style={{ color: "#D9D3C7", opacity: prog(t, tStrip + 0.8, 0.5) }}>384 numbers · this passage's real values</T>
        <T id="pv-vec" role="title" style={{ color: "#F7F3EA", fontWeight: 720, fontStretch: "110%", opacity: prog(t, tVector, 0.5) }}>= a vector</T>
      </div>
    </AbsoluteFill>
  );
};

const SummaryCard: React.FC<{ t: number; a: number; tSixteen: number; tNote: number; b: number; from: { x: number; y: number }; to: { x: number; y: number } }> = ({ t, a, tSixteen, tNote, b, from, to }) => {
  const o = vis(t, a, b, 0.4, 0.5);
  if (o <= 0) return null;
  const fly = prog(t, tNote - 0.2, 1.1, E.camera);
  const x = mix(1300, Math.min(Math.max(to.x - 90, 220), 1500), fly), y = mix(150, Math.min(Math.max(to.y - 270, 140), 480), fly);
  const sc = mix(1, 0.6, fly);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 330, opacity: o, transform: `scale(${sc})`, transformOrigin: "top left" }}>
      <div style={{ width: 300, height: 300, background: "#EEF2F7", borderRadius: 16, boxShadow: "0 30px 60px rgba(0,0,0,0.5)", position: "relative" }}>
        {Array.from({ length: 16 }, (_, i) => (
          <div key={i} style={{ position: "absolute", left: 38 + (i % 4) * 66 + ((i * 37) % 17) - 8, top: 38 + Math.floor(i / 4) * 66 + ((i * 53) % 15) - 7,
            width: 26, height: 26, borderRadius: 13, background: "#3D4C60", opacity: prog(t, tSixteen + i * 0.05, 0.3) }} />
        ))}
      </div>
      <T id="sc-l" role="label" style={{ color: "#F4EFE6", fontWeight: 650, marginTop: 14, fontSize: 42, opacity: Math.max(0, 1 - fly * 2) }}>a shard's note: 16 centers</T>
    </div>
  );
};

const TopTen: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b);
  if (o <= 0) return null;
  return (
    <Panel x={1360} y={150} w={368} o={o}>
      <T id="tt-title" role="label" style={{ color: C.ink, fontWeight: 720, marginBottom: 16 }}>merged top 10</T>
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} style={{ height: 22, marginBottom: 9, width: `${100 - i * 6}%`, background: C.slate, opacity: prog(t, a + i * 0.06, 0.4), borderRadius: 4 }} />
      ))}
    </Panel>
  );
};

const EpochCounter: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b);
  if (o <= 0) return null;
  const ep = 6 + Math.min(3, Math.floor(Math.max(0, t - a) / 2.2));
  return (
    <div style={{ position: "absolute", right: 192, top: 130, opacity: o, background: "rgba(10,11,14,0.82)", borderRadius: 18, padding: "20px 30px",
      border: "1px solid rgba(255,255,255,0.10)", textAlign: "right" }}>
      <T id="ec-label" role="label" mono style={{ color: "#A9A398", textAlign: "right" }}>round</T>
      <T id="ec-n" role="title" mono style={{ color: "#F7F3EA", fontSize: 96, fontWeight: 600, textAlign: "right", lineHeight: 1.0 }}>{ep}</T>
      <T id="ec-new" role="label" style={{ color: C.orange, fontWeight: 650, textAlign: "right", marginTop: 6 }}>+1,000 new passages</T>
    </div>
  );
};

const RecallPanel: React.FC<{ t: number; a: number; tRecent: number; tFour: number; tOne: number; tPct: number; b: number }> = ({ t, a, tRecent, tFour, tOne, tPct, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const isNew = [1, 3, 6, 8];
  const returned = new Set([0, 2, 3, 4, 5]);
  return (
    <Panel x={760} y={140} w={968} o={o}>
      <T id="rp-title" role="body" style={{ color: C.ink, fontWeight: 720 }}>A question's true top 10</T>
      <T id="rp-ill" role="label" mono style={{ color: "#6b675f", fontSize: 32, marginTop: 4 }}>Illustrative example</T>
      <div style={{ display: "flex", gap: 12, marginTop: 26 }}>
        {Array.from({ length: 10 }, (_, i) => {
          const nw = isNew.includes(i) && t >= tRecent;
          const ret = returned.has(i) && t >= tOne;
          return (
            <div key={i} style={{ width: 72, height: 72, borderRadius: 12, background: nw ? C.orange : "#C9C2B5", opacity: prog(t, a + 0.3 + i * 0.05, 0.4),
              display: "flex", alignItems: "center", justifyContent: "center", outline: ret ? `4px solid ${C.teal}` : "none", outlineOffset: 4 }}>
              {ret && <div style={{ width: 18, height: 10, borderLeft: "5px solid #fff", borderBottom: "5px solid #fff", transform: "rotate(-45deg) translate(2px,-2px)" }} />}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 34, marginTop: 22 }}>
        <T id="rp-k1" role="label" style={{ color: "#B43F00", fontWeight: 700, opacity: prog(t, tRecent, 0.4) }}>■ new (last 2 rounds)</T>
        <T id="rp-k2" role="label" style={{ color: "#146B66", fontWeight: 700, opacity: prog(t, tOne, 0.4) }}>✓ returned</T>
      </div>
      <T id="rp-f" role="title" mono style={{ color: C.ink, marginTop: 24, fontSize: 60, opacity: prog(t, tFour, 0.5) }}>
        recent recall = {t >= tOne ? "1" : "?"} / 4 {t >= tPct ? "= 25%" : ""}
      </T>
    </Panel>
  );
};

const BytesPanel: React.FC<{ t: number; a: number; tOne: number; tAll: number; tAns: number; tBudget: number; tCounter: number; b: number }> = (p) => {
  const { t, a, b } = p;
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const W = 1180, scale = W / 786432;
  const bar = (label: string, bytes: number, color: string, at: number, id: string, hatch = false) => (
    <div style={{ marginBottom: 22, opacity: prog(t, at, 0.5) }}>
      <div style={{ display: "flex", justifyContent: "space-between", width: W }}>
        <T id={`${id}-l`} role="label" style={{ color: C.ink, fontWeight: 650 }}>{label}</T>
        <T id={`${id}-v`} role="label" mono style={{ color: C.ink }}>{bytes.toLocaleString("en-US")} B</T>
      </div>
      <div style={{ height: 30, marginTop: 8, width: Math.max(4, bytes * scale * prog(t, at + 0.1, 0.9)), background: color, borderRadius: 4,
        backgroundImage: hatch ? "repeating-linear-gradient(45deg, rgba(255,255,255,0.4) 0 6px, transparent 6px 12px)" : "none" }} />
    </div>
  );
  const B = t < p.tBudget + 1.6 ? 2 : t < p.tBudget + 2.6 ? 4 : 8;
  return (
    <Panel x={192} y={130} w={1260} o={o}>
      <T id="bp-title" role="title" style={{ color: C.ink, fontWeight: 720, fontStretch: "110%", marginBottom: 22 }}>Every byte counts</T>
      {bar("1 summary", 24576, C.slate, p.tOne, "bp-1")}
      {bar("refresh all 32 summaries, every round", 786432, C.slate, p.tAll, "bp-32", true)}
      {bar("answer all 200 questions in a round", 662400, C.ink, p.tAns, "bp-q")}
      <div style={{ opacity: prog(t, p.tBudget, 0.5), marginTop: 6 }}>
        <T id="bp-budget" role="body" style={{ color: C.ink, fontWeight: 720 }}>Budget per round: B = {B} summaries · {(B * 24576).toLocaleString("en-US")} B</T>
      </div>
    </Panel>
  );
};

const Goals: React.FC<{ t: number; a: number; tg: number[]; b: number }> = ({ t, a, tg, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const tiles: Tile[] = [
    { id: "g1", Icon: SearchCheck, label: "Keep new passages findable", sub: "within a fixed byte budget", at: tg[0] },
    { id: "g2", Icon: Coins, label: "Spend bytes on what's new", sub: "not on whole shards", at: tg[1] },
    { id: "g3", Icon: Scale, label: "Test fairly", sub: "rules written before testing", at: tg[2], color: C.teal },
    { id: "g4", Icon: MapIcon, label: "Show where it helps", sub: "and where it doesn't", at: tg[3], color: C.slate },
  ];
  return (
    <div style={{ position: "absolute", left: 192, top: 150, width: 1536, opacity: o, background: "#F6F3EC", borderRadius: 26, padding: "30px 0 34px",
      boxShadow: "0 40px 90px rgba(0,0,0,0.5)" }}>
      <T id="g-title" role="title" style={{ color: C.ink, fontWeight: 760, fontStretch: "110%", margin: "0 36px 24px" }}>Our four goals</T>
      <div style={{ padding: "0 36px" }}><IconTiles t={t} tiles={tiles} w={341} gap={24} previewAt={a + 0.2} /></div>
    </div>
  );
};

const QUERY = "how long does chicken tortilla soup last in fridge";
const DatasetCard: React.FC<{ t: number; a: number; b: number; tWeb: number }> = ({ t, a, b, tWeb }) => {
  const o = vis(t, a, b, 0.35, 0.35);
  if (o <= 0) return null;
  const gt = (passage as { gt_text: Record<string, string> }).gt_text;
  const answers = [gt["6168521"], gt["7911125"]].map((x) => x.split(" ").slice(0, 8).join(" ") + "…");
  const typed = Math.round(QUERY.length * prog(t, a + 0.25, 1.3));
  const caret = Math.floor(t * 2.2) % 2 === 0 && typed < QUERY.length + 1;
  return (
    <AbsoluteFill style={{ opacity: o, background: "rgba(8,9,11,0.55)" }}>
      <div style={{ position: "absolute", left: 192, top: 150, width: 1140 }}>
        <T id="ds-h" role="label" mono style={{ color: C.amber, letterSpacing: 2 }}>OUR DATA · MS MARCO</T>
        <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 22, background: "#F6F3EC", borderRadius: 48, padding: "22px 34px",
          boxShadow: "0 30px 70px rgba(0,0,0,0.55)", transform: `translateY(${(1 - prog(t, a, 0.5)) * 18}px)` }}>
          <svg width={40} height={40} viewBox="0 0 40 40"><circle cx={17} cy={17} r={12} fill="none" stroke={C.slate} strokeWidth={4} /><line x1={26} y1={26} x2={37} y2={37} stroke={C.slate} strokeWidth={4} strokeLinecap="round" /></svg>
          <T id="ds-q" role="body" style={{ color: C.ink, fontSize: 46, whiteSpace: "nowrap" }}>{QUERY.slice(0, typed)}<span style={{ opacity: caret ? 1 : 0, color: C.orange }}>|</span></T>
        </div>
        <div style={{ marginTop: 14, opacity: prog(t, a + 0.6, 0.4) }}>
          <T id="ds-tag" role="label" style={{ color: "#D9D3C7" }}>a real question typed into Bing</T>
        </div>
        <div style={{ marginTop: 30, display: "flex", flexDirection: "column", gap: 16 }}>
          {answers.map((x, i) => (
            <div key={i} style={{ display: "flex", gap: 22, alignItems: "center", opacity: prog(t, tWeb + i * 0.35, 0.45),
              transform: `translateX(${(1 - prog(t, tWeb + i * 0.35, 0.5)) * -24}px)` }}>
              <div style={{ width: 8, alignSelf: "stretch", borderRadius: 4, background: C.orange }} />
              <T id={`ds-a${i}`} role="body" style={{ color: "#F4EFE6", fontSize: 42 }}>{x}</T>
            </div>
          ))}
          <T id="ds-al" role="label" mono style={{ color: C.orange, opacity: prog(t, tWeb + 0.8, 0.4) }}>web passages that answer it</T>
        </div>
      </div>
    </AbsoluteFill>
  );
};
