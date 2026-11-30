import React from 'react';
import { Composition } from 'remotion';
import timelineJson from './timeline.generated.json';
import { StoryComposition } from './StoryComposition';
import type { Timeline } from './types';
import { loadFonts } from './fonts';
import { ShortsBeat, shortsData } from './shorts/ShortsBeat';
import { EraShort, SHORT_TOTAL } from './era/EraShort';
import { WebLayers, WEB_TOTAL } from './stick/WebLayers';
import { Hp128, HP128_TOTAL } from './stick/Hp128';
import { FgRecap, FG_TOTAL } from './fg4/FgRecap';

loadFonts();

const timeline = timelineJson as unknown as Timeline;
const fps = timeline.fps || 30;

export const RemotionRoot: React.FC = () => (
  <>
    {/* Mode B — YouTube 16:9 */}
    <Composition
      id="MainStory"
      component={StoryComposition}
      durationInFrames={Math.max(1, timeline.fullDurationInFrames)}
      fps={fps}
      width={1920}
      height={1080}
      defaultProps={{ variant: 'full' as const }}
    />
    {/* Mode A / Mode C Full — 9:16 timeline penuh */}
    <Composition
      id="ShortVertical"
      component={StoryComposition}
      durationInFrames={Math.max(1, timeline.fullDurationInFrames)}
      fps={fps}
      width={1080}
      height={1920}
      defaultProps={{ variant: 'full' as const }}
    />
    {/* Mode C Short — hanya adegan highlight */}
    <Composition
      id="HighlightVertical"
      component={StoryComposition}
      durationInFrames={Math.max(1, timeline.highlightDurationInFrames || 1)}
      fps={fps}
      width={1080}
      height={1920}
      defaultProps={{ variant: 'highlight' as const }}
    />
    {/* Shorts 9:16 "Evolusi HP": potongan adegan + ajakan ke video panjang */}
    <Composition id="EraShort" component={EraShort} durationInFrames={Math.max(1, SHORT_TOTAL)} fps={fps} width={1080} height={1920} />
    {/* Shorts stickman "Lapisan Web" (preset Stick-figure Cetakinds) */}
    <Composition id="WebLayers" component={WebLayers} durationInFrames={Math.max(1, WEB_TOTAL)} fps={30} width={1080} height={1920} />
    {/* Shorts stickman "HP 128GB kok sisa segini" (preset S1 Cetakinds) */}
    <Composition id="Hp128" component={Hp128} durationInFrames={Math.max(1, HP128_TOTAL)} fps={30} width={1080} height={1920} />
    {/* Recap Family Gathering 9:16 ±90 dtk (footage + MG M4/M8/M2/M5) */}
    <Composition id="FgRecap" component={FgRecap} durationInFrames={Math.max(1, FG_TOTAL)} fps={30} width={1080} height={1920} />
    {/* Mode Shorts Beat (video-editor-shorts): footage + musik, kartu 3:4, sinkron ketukan */}
    <Composition
      id="ShortsBeat"
      component={ShortsBeat}
      durationInFrames={Math.max(1, shortsData.totalF)}
      fps={shortsData.fps || 30}
      width={1080}
      height={1920}
    />
  </>
);
