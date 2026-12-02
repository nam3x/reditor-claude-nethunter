// GayaKombinasi: video dari beberapa gaya animasi (editor/gaya) yang dirender terpisah dengan mesin yang paling murah
// untuk tiap bagian naskah (2D GSAP, 2,5D/3D/rute three.js, kartun-3d, kartun-cerah), lalu disatukan di sini.
// Lapisan Remotion hanya: video segmen + push-in pelan (menjaga ritme visual saat frame ditahan) + transisi kit +
// takarir kit + chip sumber. Data: src/gaya/plan.json & words.json (ditulis `reditor produksi`). Tanpa watermark.
import React from 'react';
import { AbsoluteFill, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from 'remotion';
import { clamp, Scenes, SourceChip, WordCaption, type WordsData } from '../kit';
import planJson from './plan.json';
import wordsJson from './words.json';

type Seg = { a: number; b: number; src: string; gaya: string; zoom?: boolean };
type Plan = { fps: number; total: number; segments: Seg[]; chips: { text: string; a: number; b: number }[]; captionTop: number };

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

export const GayaKombinasi: React.FC = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Scenes scenes={PLAN.segments.map((seg) => ({ a: seg.a, b: seg.b, el: (d: number) => <SegVideo seg={seg} dur={d} /> }))} />
    {PLAN.chips.map((c, i) => (
      <SourceChip key={i} text={c.text} from={Math.round(c.a * 30)} dur={Math.max(16, Math.round((c.b - c.a) * 30))} top={230} />
    ))}
    {WORDS.words.length > 0 && <WordCaption data={WORDS} top={PLAN.captionTop} />}
  </AbsoluteFill>
);
