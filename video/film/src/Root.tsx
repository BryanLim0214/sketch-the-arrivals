import React from "react";
import { Composition, Sequence, continueRender, delayRender, Audio, staticFile } from "remotion";
import { fontsReady } from "./fonts";
import { FrameOffset } from "./qa";
import { ACTS, TOTAL_FRAMES, SCENES } from "./timeline";
import { FPS } from "./theme";
import { ActMiss } from "./acts/ActMiss";
import { ActWorld } from "./acts/ActWorld";
import { ActSurvey } from "./acts/ActSurvey";
import { ActIdea } from "./acts/ActIdea";
import { ActBuild } from "./acts/ActBuild";
import { ActFound } from "./acts/ActFound";
import { ActClose } from "./acts/ActClose";
import { Chapter, ActTransition } from "./chapter";
import { CoHost } from "./cohost";

const h = delayRender("fonts");
fontsReady.then(() => continueRender(h));

const ACT_COMPONENTS: Record<string, React.FC<{ t0?: number }>> = { miss: ActMiss, world: ActWorld, survey: ActSurvey, idea: ActIdea, build: ActBuild, found: ActFound, close: ActClose };

const f = (s: number) => Math.round(s * FPS);

// Narration for studio preview only (final audio is mixed in ffmpeg; renders use --muted)
const Narration: React.FC<{ from?: number }> = ({ from = 0 }) => (
  <>{SCENES.map((s) => (
    <Sequence key={s.id} from={f(s.vo) - from} durationInFrames={f(s.dur) + 2}>
      <Audio src={staticFile(`vo/scene_${s.id}.wav`)} />
    </Sequence>
  ))}</>
);

const Film: React.FC = () => (
  <>
    {ACTS.map((a) => {
      const C = ACT_COMPONENTS[a.id];
      if (!C) return null;
      return (
        <Sequence key={a.id} from={f(a.start)} durationInFrames={f(a.end) - f(a.start)}>
          <FrameOffset.Provider value={f(a.start)}><C t0={a.start} /><CoHost t0={a.start} /><Chapter act={a.id} t0={a.start} /><ActTransition t0={a.start} /></FrameOffset.Provider>
        </Sequence>
      );
    })}
    <Narration />
  </>
);

const ActComp: React.FC<{ act: string }> = ({ act }) => {
  const a = ACTS.find((x) => x.id === act)!;
  const C = ACT_COMPONENTS[act];
  return (<FrameOffset.Provider value={f(a.start)}><C t0={a.start} /><CoHost t0={a.start} /><Chapter act={act} t0={a.start} /><ActTransition t0={a.start} /><Narration from={f(a.start)} /></FrameOffset.Provider>);
};

export const Root: React.FC = () => (
  <>
    <Composition id="Film" component={Film} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} />
    {ACTS.filter((a) => ACT_COMPONENTS[a.id]).map((a) => (
      <Composition key={a.id} id={`Act-${a.id}`} component={ActComp} defaultProps={{ act: a.id }}
        durationInFrames={f(a.end) - f(a.start)} fps={FPS} width={1920} height={1080} />
    ))}
  </>
);
