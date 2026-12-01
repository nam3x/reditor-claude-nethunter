import React from 'react';
import { Composition } from 'remotion';
import timelineJson from './timeline.generated.json';
import { StoryComposition } from './StoryComposition';
import type { Timeline } from './types';
import { loadFonts } from './fonts';
import { ShortsBeat, shortsData } from './shorts/ShortsBeat';
import { EraShort, SHORT_TOTAL } from './era/EraShort';
import { WebLayers, WEB_TOTAL } from './stick/WebLayers';
import { StickExplainer, StickThumb, STICK_TOTAL } from './stick/StickExplainer';
import { FgRecap, FG_TOTAL } from './fg4/FgRecap';
import { GridKisah, GRID_TOTAL } from './grid/GridKisah';
import { WaChat, WA_TOTAL } from './wa/WaChat';
import { ArsipSepia, ARSIP_TOTAL } from './arsip/ArsipSepia';
import { RetroPC, RETRO_TOTAL } from './retro/RetroPC';
import { BeritaGrid, BERITA_TOTAL } from './berita/BeritaGrid';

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
    {/* Stick Explainer umum (preset S1 Cetakinds): proyek aktif = src/timeline.stick.json (`reditor stick <slug>`) */}
    <Composition id="StickExplainer" component={StickExplainer} durationInFrames={Math.max(1, STICK_TOTAL)} fps={30} width={1080} height={1920} />
    {/* Thumbnail 16:9 Stick Explainer (`reditor stick thumb`) */}
    <Composition id="StickThumb" component={StickThumb} durationInFrames={1} fps={30} width={1280} height={720} defaultProps={{ text: 'KOK BISA?', variant: 0 }} />
    {/* Recap Family Gathering 9:16 ±90 dtk (footage + MG M4/M8/M2/M5) */}
    <Composition id="FgRecap" component={FgRecap} durationInFrames={Math.max(1, FG_TOTAL)} fps={30} width={1080} height={1920} />
    {/* Gaya grid kisah nyata 9:16 (latar grid bergelombang + takarir satu kata) */}
    <Composition id="GridKisah" component={GridKisah} durationInFrames={Math.max(1, GRID_TOTAL)} fps={30} width={1080} height={1920} />
    {/* UI chat penuh layar 9:16 (tiruan aplikasi chat generik) */}
    <Composition id="WaChat" component={WaChat} durationInFrames={Math.max(1, WA_TOTAL)} fps={30} width={1080} height={1920} />
    {/* Arsip sejarah / sepia 9:16 (kertas tua, cap tinta, mesin tik & telegraf) */}
    <Composition id="ArsipSepia" component={ArsipSepia} durationInFrames={Math.max(1, ARSIP_TOTAL)} fps={30} width={1080} height={1920} />
    {/* Retro komputer 90-an 9:16 (CRT, jendela OS lama generik, disket) */}
    <Composition id="RetroPC" component={RetroPC} durationInFrames={Math.max(1, RETRO_TOTAL)} fps={30} width={1080} height={1920} />
    {/* Grid kisah nyata + screenshot berita asli 9:16 */}
    <Composition id="BeritaGrid" component={BeritaGrid} durationInFrames={Math.max(1, BERITA_TOTAL)} fps={30} width={1080} height={1920} />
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
