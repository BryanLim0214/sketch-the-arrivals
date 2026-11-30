// Film timeline: scene order, act grouping, and word-level cue lookup from timing.json (real narration timing).
import timingJson from "./timing.json";
import { FPS } from "./theme";

type Word = { w: string; s: number; e: number };
type SceneTiming = { dur: number; speaker: string; words: Word[] };
export const TIMING = timingJson as unknown as Record<string, SceneTiming>;

export type ActId = "miss" | "world" | "survey" | "idea" | "build" | "found" | "close";

// [scene, act, pause after (s)]
const ORDER: [string, ActId, number][] = [
  ["hook", "miss", 0.6], ["title", "miss", 0.4], ["kumar_intro", "miss", 1.0],
  ["vectors", "world", 0.5], ["shards", "world", 0.9], ["summary", "world", 0.6], ["stale", "world", 0.3],
  ["kumar_recall", "world", 0.25], ["recall2", "world", 0.5], ["kumar_bytes", "world", 0.25], ["bytes", "world", 0.6], ["goals", "world", 0.5], ["kumar_survey", "world", 0.9],
  ["survey_intro", "survey", 0.4], ["survey_1", "survey", 0.5], ["survey_2", "survey", 0.5], ["survey_3", "survey", 0.5],
  ["survey_4", "survey", 0.5], ["survey_5", "survey", 0.6], ["survey_gap", "survey", 1.2],
  ["insight", "idea", 0.5], ["kumar_sketch", "idea", 0.25], ["sketch", "idea", 0.6], ["architecture", "idea", 0.4],
  ["kumar_hybrids", "idea", 0.25], ["hybrids", "idea", 1.2],
  ["impl", "build", 0.6], ["example", "build", 0.7], ["setup", "build", 1.2],
  ["results", "found", 0.3], ["kumar_big", "found", 0.25], ["results2", "found", 0.6], ["cost", "found", 0.5],
  ["cameo_q", "found", 0.3], ["cameo_a", "found", 0.5], ["kumar_limits", "found", 0.25], ["limits", "found", 1.2],
  ["cameo_end", "close", 0.3], ["conclusion", "close", 0.6], ["future", "close", 0.8], ["thanks", "close", 0.25], ["kumar_bye", "close", 0.4],
];
export const LEAD_IN = 0.6;      // silence before the first word of the film
export const OUTRO = 13.5;       // references (3 cards) + credits after "thanks"

export type SceneSlot = { id: string; act: ActId; start: number; vo: number; dur: number; end: number };

export const SCENES: SceneSlot[] = (() => {
  let t = LEAD_IN;
  return ORDER.map(([id, act, pause]) => {
    const dur = TIMING[id].dur;
    const slot = { id, act, start: t, vo: t, dur, end: t + dur + pause * 0.6 };
    t = slot.end;
    return slot;
  });
})();

export const TOTAL_S = SCENES[SCENES.length - 1].end + OUTRO;
export const TOTAL_FRAMES = Math.ceil(TOTAL_S * FPS);
export const scene = (id: string) => SCENES.find((s) => s.id === id)!;

// Acts: contiguous ranges (act starts at the start of its first scene; the first act starts at 0)
export const ACTS: { id: ActId; start: number; end: number }[] = (() => {
  const ids: ActId[] = ["miss", "world", "survey", "idea", "build", "found", "close"];
  return ids.map((id, k) => {
    const sc = SCENES.filter((s) => s.act === id);
    const start = k === 0 ? 0 : sc[0].start;
    const end = k === ids.length - 1 ? TOTAL_S : SCENES.filter((s) => s.act === ids[k + 1])[0].start;
    return { id, start, end };
  });
})();

const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9ü']/g, "");

/** Absolute film time (s) when `phrase` starts in scene `id` (nth occurrence, 0-based). Throws if missing. */
export const cue = (id: string, phrase: string, nth = 0): number => {
  const sc = scene(id);
  const words = TIMING[id].words;
  const target = phrase.split(/\s+/).map(norm).filter(Boolean);
  let found = -1;
  for (let i = 0, k = 0; i <= words.length - target.length; i++) {
    let ok = true;
    for (let j = 0; j < target.length; j++) if (norm(words[i + j].w) !== target[j]) { ok = false; break; }
    if (ok) { if (k === nth) { found = i; break; } k++; }
  }
  if (found < 0) throw new Error(`cue not found: ${id} / "${phrase}"`);
  return sc.vo + words[found].s;
};
/** Absolute film time (s) when `phrase` ends. */
export const cueEnd = (id: string, phrase: string, nth = 0): number => {
  const sc = scene(id);
  const words = TIMING[id].words;
  const start = cue(id, phrase, nth) - sc.vo;
  const i = words.findIndex((w) => Math.abs(w.s - start) < 1e-6);
  const n = phrase.split(/\s+/).filter(Boolean).length;
  return sc.vo + words[Math.min(words.length - 1, i + n - 1)].e;
};
