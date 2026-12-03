// GayaKombinasi: video dari beberapa gaya animasi (editor/gaya) yang dirender terpisah dengan mesin yang paling murah
// untuk tiap bagian naskah (2D GSAP, 2,5D/3D/rute three.js, kartun-3d, kartun-cerah), lalu disatukan di sini.
// Lapisan Remotion hanya: video segmen + push-in pelan (menjaga ritme visual saat frame ditahan) + transisi kit +
// takarir kit + chip sumber + logo di kartu CTA saja. Data: src/gaya/plan.json & words.json (ditulis `reditor produksi`).
// Video tanpa VO: kartu teks layar (TeksLayar) menggantikan takarir. Tanpa watermark di luar CTA.
import React from 'react';
import { AbsoluteFill, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp, Scenes, SourceChip, WordCaption, type WordsData } from '../kit';
import planJson from './plan.json';
import wordsJson from './words.json';
import { TeksLayar, type Kartu } from './TeksLayar';

type Seg = { a: number; b: number; src: string; gaya: string; zoom?: boolean };
type Plan = { fps: number; total: number; segments: Seg[]; chips: { text: string; a: number; b: number }[]; captionTop: number;
  cta?: { a: number; b: number } | null; disclaimer?: string; teks?: Kartu[] };

const PLAN = planJson as unknown as Plan;
const WORDS = wordsJson as unknown as WordsData;
export const GAYA_TOTAL = Math.max(1, PLAN.total);

const SegVideo: React.FC<{ seg: Seg; dur: number }> = ({ seg, dur }) => {
  const f = useCurrentFrame();
  const s = seg.zoom === false ? 1 : interpolate(f, [0, dur], [1, 1.05], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <OffthreadVideo src={staticFile(seg.src)} muted
        style={{ width: 1080, height: 1920, objectFit: 'cover', transform: `scale(${s})` }} />
    </AbsoluteFill>
  );
};

/** Logo Cetakinds di kartu CTA: kartu putih membulat di atas tengah, masuk memantul, keluar bersama video. */
const CtaLogo: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = spring({ frame: f, fps, config: { damping: 11, stiffness: 140 } });
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', top: 170, left: 540, width: 300, height: 260, borderRadius: 40, background: 'rgba(255,255,255,0.94)',
        boxShadow: '0 12px 40px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        opacity: Math.min(1, k * 1.4), transform: `translateX(-50%) scale(${0.6 + 0.4 * k})` }}>
        <Img src={staticFile('brand/logo.png')} style={{ width: 250, height: 206, objectFit: 'contain' }} />
      </div>
    </AbsoluteFill>
  );
};

/** Label kecil "Tokoh ilustrasi" (aturan Sumber Fakta) di atas layar pada 0-3 dtk pertama. */
const Disclaimer: React.FC<{ text: string }> = ({ text }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [0, 8, 80, 90], [0, 1, 1, 0], clamp);
  return (
    <div style={{ position: 'absolute', top: 120, left: 540, transform: 'translateX(-50%)', opacity: op, background: 'rgba(10,10,12,0.62)',
      color: '#fff', fontFamily: 'Poppins, Inter, sans-serif', fontWeight: 600, fontSize: 28, padding: '8px 20px', borderRadius: 999, whiteSpace: 'nowrap' }}>{text}</div>
  );
};

export const GayaKombinasi: React.FC = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Scenes scenes={PLAN.segments.map((seg) => ({ a: seg.a, b: seg.b, el: (d: number) => <SegVideo seg={seg} dur={d} /> }))} />
    {PLAN.chips.map((c, i) => (
      <SourceChip key={i} text={c.text} from={Math.round(c.a * 30)} dur={Math.max(16, Math.round((c.b - c.a) * 30))} top={PLAN.captionTop + 140} />
    ))}
    {PLAN.teks && PLAN.teks.length > 0
      ? <TeksLayar kartu={PLAN.teks} />
      : WORDS.words.length > 0 && <WordCaption data={WORDS} top={PLAN.captionTop} />}
    {PLAN.disclaimer ? <Sequence from={0} durationInFrames={90}><Disclaimer text={PLAN.disclaimer} /></Sequence> : null}
    {PLAN.cta && (
      <Sequence from={Math.round(PLAN.cta.a * 30)} durationInFrames={Math.max(1, Math.round((PLAN.cta.b - PLAN.cta.a) * 30))}>
        <CtaLogo />
      </Sequence>
    )}
  </AbsoluteFill>
);
