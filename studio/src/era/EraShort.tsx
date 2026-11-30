import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import timelineJson from '../timeline.generated.json';
import shortCfg from './short.json';
import type { Scene, Source, Timeline } from '../types';
import { EraScene, ERA, eraOf } from './EraScene';
import { KaraokeCaption } from '../components/KaraokeCaption';

/**
 * Shorts 9:16 "Evolusi HP" — potongan adegan video panjang + ajakan menonton versi lengkap.
 * Adegan 16:9 ditampilkan sebagai kartu (1080×608) di tengah; takarir besar di bawahnya.
 * Urutan adegan di short.json; audio diambil per adegan dari VO asli (tidak diubah).
 */
const timeline = timelineJson as unknown as Timeline;
const FPS = timeline.fps || 30;
const byId = new Map(timeline.fullScenes.map((s) => [s.id, s]));
const picked: Scene[] = (shortCfg.ids as string[]).map((id) => byId.get(id)).filter(Boolean) as Scene[];
let cur = 0;
export const shortScenes = picked.map((s) => {
  const out = { ...s, audioStartFrame: s.startFrame, startFrame: cur, ...(s.id === 's06-akhir' ? { label: 'Jawabannya di video lengkap' } : {}) } as Scene;
  cur += s.durationInFrames;
  return out;
});
export const SHORT_BODY = cur;
export const SHORT_CTA = Math.round((shortCfg.ctaSec ?? 4.5) * FPS);
export const SHORT_TOTAL = SHORT_BODY + SHORT_CTA;

const INTER = '"Inter", sans-serif';
const MONO = '"JetBrains Mono", monospace';
const CARD_Y = 430;
const SCALE = 1080 / 1920;

const TopBand: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { mass: 0.7, damping: 13, stiffness: 180 } });
  const blink = 0.75 + 0.25 * Math.sin(frame / 8);
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 150, textAlign: 'center' }}>
      <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 78, lineHeight: 1.05, color: '#F8FAFC', letterSpacing: -1.5, opacity: s, transform: `translateY(${(1 - s) * 30}px)` }}>
        Evolusi HP:<br /><span style={{ color: '#38BDF8' }}>36 kg → di sakumu</span>
      </div>
      <div style={{ display: 'inline-block', marginTop: 22, fontFamily: INTER, fontWeight: 800, fontSize: 36, color: '#06121C', background: '#F59E0B', padding: '8px 24px', borderRadius: 999, opacity: blink }}>
        ▶ Versi lengkap 8 menit di channel
      </div>
    </div>
  );
};

const SceneCard: React.FC<{ scene: Scene; sources: Source[] }> = ({ scene, sources }) => (
  <div style={{ position: 'absolute', left: 0, top: CARD_Y, width: 1080, height: 608, overflow: 'hidden', borderRadius: 0, boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }}>
    <div style={{ position: 'relative', width: 1920, height: 1080, transform: `scale(${SCALE})`, transformOrigin: 'top left', overflow: 'hidden' }}>
      <EraScene scene={scene} sources={sources} />
    </div>
  </div>
);

const Chip: React.FC<{ label: string; dur: number }> = ({ label, dur }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [0, 8, dur - 8, dur], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: CARD_Y + 608 + 24, display: 'flex', justifyContent: 'center', opacity: o }}>
      <div style={{ fontFamily: 'Poppins, Inter, sans-serif', fontWeight: 700, fontSize: 30, color: '#F8FAFC', background: 'rgba(10,12,20,0.7)', border: '1px solid rgba(255,255,255,0.2)', padding: '8px 22px', borderRadius: 999 }}>{label}</div>
    </div>
  );
};

const Cta: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = spring({ frame, fps, config: { mass: 0.6, damping: 11, stiffness: 200 } });
  const b = spring({ frame: frame - 10, fps, config: { mass: 0.6, damping: 11, stiffness: 200 } });
  const pulse = 1 + 0.04 * Math.sin(frame / 5);
  const arrow = Math.sin(frame / 6) * 14;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, #17243A 0%, #0B0F17 70%)' }}>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 380, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 84, lineHeight: 1.08, color: '#F8FAFC', opacity: a, transform: `scale(${0.8 + 0.2 * a})` }}>
        Perbandingan<br />paling <span style={{ color: '#38BDF8' }}>gila</span>-nya<br />ada di versi lengkap
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 880, display: 'flex', justifyContent: 'center', opacity: b }}>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: '#06121C', background: '#38BDF8', padding: '26px 56px', borderRadius: 999, transform: `scale(${(0.7 + 0.3 * b) * pulse})`, boxShadow: '0 20px 60px rgba(56,189,248,0.45)' }}>
          ▶ TONTON VIDEO LENGKAP
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1060, textAlign: 'center', fontFamily: INTER, fontWeight: 800, fontSize: 44, color: 'rgba(248,250,252,0.8)', opacity: b }}>
        ketuk tautan video di bawah
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1140 + arrow, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 110, color: '#F59E0B', opacity: b }}>↓</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1330, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 38, color: 'rgba(248,250,252,0.6)', opacity: b }}>
        Evolusi HP · 8 menit · Cetakinds
      </div>
    </AbsoluteFill>
  );
};

export const EraShort: React.FC = () => {
  const frame = useCurrentFrame();
  const sources = timeline.sources ?? [];
  const active = shortScenes.find((s) => frame >= s.startFrame && frame < s.startFrame + s.durationInFrames) ?? shortScenes[0];
  const era = eraOf(active as unknown as Record<string, unknown>);
  const total = SHORT_TOTAL;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 30%, #17243A 0%, #0B0F17 75%)` }}>
      {/* pita warna era di belakang kartu (ganti saat era berganti) */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: CARD_Y - 14, height: 636, background: ERA[era].accent, opacity: 0.9 }} />
      <TopBand />
      {shortScenes.map((s) => (
        <Sequence key={s.id} from={s.startFrame} durationInFrames={s.durationInFrames} name={s.id}>
          <SceneCard scene={s} sources={sources} />
          {/* takarir besar 9:16 di bawah kartu */}
          <KaraokeCaption words={s.wordTimings} accent={ERA[eraOf(s as unknown as Record<string, unknown>)].accent} backdrop />
          {(() => {
            const hits = sources.filter((src) => src.scenes?.includes(s.id));
            return hits.length ? <Chip label={`Sumber: ${hits.map((h) => h.short).join(' · ')}`} dur={s.durationInFrames} /> : null;
          })()}
          {timeline.audioPath ? <Audio src={staticFile(timeline.audioPath)} startFrom={s.audioStartFrame} endAt={s.audioStartFrame + s.durationInFrames} /> : null}
        </Sequence>
      ))}
      <Sequence from={SHORT_BODY} durationInFrames={SHORT_CTA} name="cta">
        <Cta />
      </Sequence>
      {/* watermark kanan atas (bawah kanan tertutup UI Shorts) */}
      <div style={{ position: 'absolute', top: 70, right: 50, fontFamily: INTER, fontWeight: 800, fontSize: 34, color: 'rgba(255,255,255,0.55)' }}>cetakinds</div>
      {timeline.musicPath ? (
        <Audio src={staticFile(timeline.musicPath)} loop
          volume={(f) => (timeline.musicVolume ?? 0.07) * interpolate(f, [0, 20, SHORT_BODY, SHORT_BODY + 6, total - 20, total], [0, 1, 1, 2.2, 2.2, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
      ) : null}
    </AbsoluteFill>
  );
};
