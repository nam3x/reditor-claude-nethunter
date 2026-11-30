import React from 'react';
import {
  AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import type { Scene } from '../types';

/**
 * Gaya "Evolusi per Era" (proyek Evolusi HP, 16:9).
 * Palet berganti per era: retro (1876–1989) · lcd (1990–2006) · glass (2007–sekarang).
 * Preset adegan lewat scene.er. Waktu animasi mengikuti kata VO: at("kata") = frame kata itu diucapkan.
 * Area aman: konten grafis di y < 730 px (bawahnya untuk chip sumber 756 px & takarir 860–1005 px).
 */
type Any = Record<string, any>;
type EScene = Scene & Any;

export const ERA = {
  retro: { bg: '#F3E7D3', bg2: '#E6D2B2', ink: '#2B2118', text: '#2B2118', sub: 'rgba(43,33,24,0.72)', accent: '#E07A2E', card: '#FFF8EC', line: 'rgba(43,33,24,0.14)' },
  lcd: { bg: '#2B4C7E', bg2: '#1C355C', ink: '#0F380F', text: '#F3F7E9', sub: 'rgba(243,247,233,0.75)', accent: '#9BBC0F', card: '#9BBC0F', line: 'rgba(155,188,15,0.18)' },
  glass: { bg: '#0B0F17', bg2: '#141C2B', ink: '#0B0F17', text: '#F8FAFC', sub: 'rgba(248,250,252,0.72)', accent: '#38BDF8', card: 'rgba(20,28,43,0.78)', line: 'rgba(56,189,248,0.16)' },
};
export type EraKey = keyof typeof ERA;
export const eraOf = (s: Any): EraKey => ((s.era as EraKey) in ERA ? (s.era as EraKey) : 'glass');

const INTER = '"Inter", sans-serif';
const MONO = '"JetBrains Mono", "DejaVu Sans Mono", monospace';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const POP = { mass: 0.6, damping: 12, stiffness: 200 };
const SMOOTH = { mass: 1, damping: 18, stiffness: 120 };

const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** at("kata") → frame mulai kata itu di adegan (kemunculan pertama), fallback fraksi durasi */
function useAt(scene: EScene) {
  const words = scene.wordTimings ?? [];
  const dur = scene.durationInFrames;
  return (tok?: string | number, frac = 0.3): number => {
    if (typeof tok === 'number') return words[tok]?.startFrame ?? Math.round(dur * frac);
    if (tok) {
      const n = norm(tok);
      const hit = words.find((w) => norm(w.word) === n) ?? words.find((w) => norm(w.word).startsWith(n));
      if (hit) return hit.startFrame;
    }
    return Math.round(dur * frac);
  };
}

function usePop(start: number, cfg = POP) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - start, fps, config: cfg });
}

/* ------------------------------------------------------------------ latar per era */
export const EraBackground: React.FC<{ era: EraKey }> = ({ era }) => {
  const f = useCurrentFrame();
  const p = ERA[era];
  const x = 50 + Math.sin(f / 110) * 18;
  if (era === 'retro') {
    return (
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${x}% 40%, ${p.bg} 0%, ${p.bg2} 100%)` }}>
        {/* garis kertas tipis (≥2 px agar tidak moire setelah kompresi) */}
        <AbsoluteFill style={{ backgroundImage: `repeating-linear-gradient(0deg, ${p.line} 0 2px, transparent 2px 48px)`, opacity: 0.6 }} />
      </AbsoluteFill>
    );
  }
  if (era === 'lcd') {
    const d = (f * 0.3) % 36;
    return (
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${x}% 35%, ${p.bg} 0%, ${p.bg2} 100%)` }}>
        <AbsoluteFill style={{
          backgroundImage: `linear-gradient(${p.line} 2px, transparent 2px), linear-gradient(90deg, ${p.line} 2px, transparent 2px)`,
          backgroundSize: '36px 36px', backgroundPosition: `${d}px ${d}px`,
        }} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at ${x}% 30%, #17243A 0%, ${p.bg} 70%)` }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${100 - x}% 85%, rgba(56,189,248,0.16) 0%, rgba(0,0,0,0) 45%)` }} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ elemen bersama */
const Stamp: React.FC<{ text: string; era: EraKey; start?: number }> = ({ text, era, start = 4 }) => {
  const s = usePop(start);
  const p = ERA[era];
  const bg = era === 'glass' ? p.accent : era === 'lcd' ? p.accent : p.accent;
  const fg = era === 'glass' ? '#06121C' : era === 'lcd' ? p.ink : '#FFF8EC';
  return (
    <div style={{
      position: 'absolute', top: 56, right: 64, fontFamily: MONO, fontWeight: 800, fontSize: 52, letterSpacing: 1,
      color: fg, background: bg, padding: '10px 24px', borderRadius: 10, opacity: s,
      transform: `rotate(${(1 - s) * -8 + 2}deg) scale(${0.6 + s * 0.4})`, boxShadow: '0 12px 30px rgba(0,0,0,0.35)',
    }}>{text}</div>
  );
};

const Label: React.FC<{ text: string; era: EraKey; start?: number; onFootage?: boolean }> = ({ text, era, start = 10, onFootage }) => {
  const s = usePop(start, SMOOTH);
  const p = ERA[era];
  const light = era === 'retro' && !onFootage;
  return (
    <div style={{
      position: 'absolute', left: 64, top: 64, maxWidth: 1180, display: 'flex', alignItems: 'center', gap: 16,
      opacity: s, transform: `translateX(${(1 - s) * -40}px)`,
    }}>
      <div style={{ width: 10, height: 58, borderRadius: 4, background: p.accent }} />
      <div style={{
        fontFamily: INTER, fontWeight: 800, fontSize: 44, lineHeight: 1.1, color: light ? p.ink : '#FFFFFF',
        background: light ? 'rgba(255,248,236,0.85)' : 'rgba(8,10,16,0.62)', padding: '10px 22px', borderRadius: 10,
      }}>{text}</div>
    </div>
  );
};

const Tag: React.FC<{ text: string; era: EraKey; start: number; y?: number }> = ({ text, era, start, y = 560 }) => {
  const s = usePop(start);
  const p = ERA[era];
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center' }}>
      <div style={{
        fontFamily: INTER, fontWeight: 900, fontSize: 76, letterSpacing: -1, color: era === 'lcd' ? p.ink : era === 'glass' ? '#06121C' : '#FFF8EC',
        background: p.accent, padding: '12px 36px', borderRadius: 12, opacity: s,
        transform: `rotate(-2deg) scale(${0.5 + s * 0.5})`, boxShadow: '0 18px 40px rgba(0,0,0,0.4)', textTransform: 'uppercase',
      }}>{text}</div>
    </div>
  );
};

/** Pita bab di awal adegan pembuka era (1,8 dtk) */
const Chapter: React.FC<{ text: string; era: EraKey }> = ({ text, era }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = ERA[era];
  const s = spring({ frame, fps, config: SMOOTH });
  const out = interpolate(frame, [fps * 1.8, fps * 2.3], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: out, background: `rgba(0,0,0,${0.35 * out})` }}>
      <div style={{
        fontFamily: MONO, fontWeight: 800, fontSize: 64, letterSpacing: 6, color: era === 'lcd' ? p.ink : era === 'glass' ? '#06121C' : '#FFF8EC',
        background: p.accent, padding: '18px 44px', borderRadius: 14, transform: `scale(${0.8 + s * 0.2})`, opacity: s,
        boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
      }}>{text}</div>
    </AbsoluteFill>
  );
};

const Chips: React.FC<{ chips: { t: string; at: string }[]; at: (t?: string) => number; era: EraKey }> = ({ chips, at, era }) => {
  const p = ERA[era];
  return (
    <div style={{ position: 'absolute', left: 64, right: 64, top: 470, display: 'flex', justifyContent: 'center', gap: 22, flexWrap: 'wrap' }}>
      {chips.map((c, i) => <Chip key={i} text={c.t} start={at(c.at)} accent={p.accent} />)}
    </div>
  );
};
const Chip: React.FC<{ text: string; start: number; accent: string }> = ({ text, start, accent }) => {
  const s = usePop(start);
  return (
    <div style={{
      fontFamily: INTER, fontWeight: 800, fontSize: 46, color: '#FFFFFF', background: 'rgba(8,10,16,0.72)',
      border: `3px solid ${accent}`, padding: '10px 26px', borderRadius: 999, opacity: s, transform: `translateY(${(1 - s) * 30}px) scale(${0.7 + 0.3 * s})`,
    }}>{text}</div>
  );
};

/** Footage per klip, berganti di kata `at` */
const Clips: React.FC<{ scene: EScene; at: (t?: string, f?: number) => number }> = ({ scene, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const clips = (scene.clips ?? []) as unknown as { src: string; in?: number; at?: string }[];
  const dur = scene.durationInFrames;
  const starts = clips.map((c, i) => (i === 0 ? 0 : Math.max(1, Math.min(dur - 2, at(c.at, i / clips.length)))));
  return (
    <AbsoluteFill>
      {clips.map((c, i) => {
        const from = starts[i];
        const to = i + 1 < clips.length ? starts[i + 1] : dur;
        if (to <= from) return null;
        const local = frame - from;
        const z = 1.02 + 0.05 * (local / Math.max(1, to - from)); // dorong pelan
        const punch = spring({ frame: local, fps, config: { mass: 0.5, damping: 14, stiffness: 220 } });
        return (
          <Sequence key={i} from={from} durationInFrames={to - from} layout="none">
            <AbsoluteFill style={{ transform: `scale(${z + (1 - punch) * 0.06})` }}>
              <OffthreadVideo src={staticFile(c.src)} startFrom={Math.round((c.in ?? 0) * fps)} muted
                style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </AbsoluteFill>
          </Sequence>
        );
      })}
      {/* gelap tipis atas (label) & bawah (takarir) agar teks terbaca di footage ramai */}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.62) 100%)' }} />
    </AbsoluteFill>
  );
};

/** Foto produk/arsip di kartu, dengan Ken Burns pelan */
const PhotoCard: React.FC<{ src: string; era: EraKey; x?: number; w?: number; h?: number; start?: number; tilt?: number }> = ({
  src, era, x = 960, w = 880, h = 600, start = 0, tilt = -1.5,
}) => {
  const frame = useCurrentFrame();
  const s = usePop(start, SMOOTH);
  const p = ERA[era];
  const kb = 1 + 0.06 * Math.min(1, Math.max(0, frame - start) / 240);
  return (
    <div style={{
      position: 'absolute', left: x - w / 2, top: 110, width: w, height: h, borderRadius: 18, overflow: 'hidden',
      background: era === 'retro' ? '#FFFDF7' : '#0E1420', boxShadow: '0 30px 70px rgba(0,0,0,0.45)',
      border: `6px solid ${era === 'retro' ? '#FFFDF7' : p.accent}`, opacity: s,
      transform: `translateY(${(1 - s) * 60}px) rotate(${tilt * s}deg) scale(${0.9 + 0.1 * s})`,
    }}>
      <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'contain', transform: `scale(${kb})` }} />
    </div>
  );
};

const Big: React.FC<{ text: string; era: EraKey; start?: number; size?: number; y?: number; color?: string }> = ({ text, era, start = 0, size = 150, y = 300, color }) => {
  const s = usePop(start);
  const p = ERA[era];
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center' }}>
      <span style={{
        display: 'inline-block', fontFamily: INTER, fontWeight: 900, fontSize: size, letterSpacing: -3, lineHeight: 1,
        color: color ?? (era === 'retro' ? p.ink : p.text), opacity: s, transform: `scale(${0.7 + 0.3 * s}) translateY(${(1 - s) * 30}px)`,
        textShadow: era === 'retro' ? 'none' : '0 8px 40px rgba(0,0,0,0.5)',
      }}>{text}</span>
    </div>
  );
};

const Count: React.FC<{ to: number; start: number; dur?: number; prefix?: string; suffix?: string; dec?: number }> = ({ to, start, dur = 45, prefix = '', suffix = '', dec = 0 }) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [start, start + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const v = t >= 0.995 ? to : to * t;
  const s = v.toFixed(dec).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return <>{prefix}{s}{suffix}</>;
};

/* ------------------------------------------------------------------ preset */
const Foot: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => (
  <>
    <Clips scene={s} at={at} />
    {s.label ? <Label text={s.label} era={era} onFootage start={s.chapter ? 60 : 8} /> : null}
    {s.stamp ? <Stamp text={s.stamp} era={era} start={s.stampAt ? at(s.stampAt) : 6} /> : null}
    {s.tag ? <Tag text={s.tag} era={era} start={at(s.tagAt)} /> : null}
    {s.chips ? <Chips chips={s.chips} at={at} era={era} /> : null}
  </>
);

const Photo: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => (
  <>
    <PhotoCard src={s.image as string} era={era} start={s.chapter ? 40 : 0} />
    {s.label ? <Label text={s.label} era={era} start={s.chapter ? 60 : 12} /> : null}
    {s.stamp ? <Stamp text={s.stamp} era={era} start={s.chapter ? 50 : 6} /> : null}
    {s.tag ? <Tag text={s.tag} era={era} start={at(s.tagAt)} y={600} /> : null}
  </>
);

const Spec: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const p = ERA[era];
  const rows: { k: string; v: string; at: string }[] = s.rows ?? [];
  return (
    <>
      <PhotoCard src={s.image as string} era={era} x={560} w={700} h={600} />
      <div style={{ position: 'absolute', left: 1000, top: 150, width: 820, display: 'flex', flexDirection: 'column', gap: 26 }}>
        {rows.map((r, i) => <SpecRow key={i} k={r.k} v={r.v} start={at(r.at, 0.2 + i * 0.25)} era={era} />)}
      </div>
      {void p}
    </>
  );
};
const SpecRow: React.FC<{ k: string; v: string; start: number; era: EraKey }> = ({ k, v, start, era }) => {
  const s = usePop(start);
  const p = ERA[era];
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '22px 30px', borderRadius: 16,
      background: era === 'retro' ? '#FFF8EC' : 'rgba(8,12,20,0.7)', border: `4px solid ${p.accent}`, opacity: s,
      transform: `translateX(${(1 - s) * 80}px)`, boxShadow: '0 14px 30px rgba(0,0,0,0.25)',
    }}>
      <span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 44, color: era === 'retro' ? p.sub : p.sub }}>{k}</span>
      <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 64, color: era === 'retro' ? p.ink : p.accent }}>{v}</span>
    </div>
  );
};

const Price: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const p = ERA[era];
  const st = 6; // hitung sejak awal hook (selesai sebelum kata 'dolar')
  return (
    <>
      <PhotoCard src={s.image as string} era={era} x={560} w={640} h={600} />
      <div style={{ position: 'absolute', left: 980, top: 200, width: 860, textAlign: 'left' }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 48, color: p.sub }}>HP genggam pertama yang dijual</div>
        <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 170, color: p.ink, lineHeight: 1.1 }}>
          <Count to={3995} start={st} dur={36} prefix="$" />
        </div>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 52, color: p.accent }}>≈ hampir 4.000 dolar</div>
      </div>
      {s.stamp ? <Stamp text={s.stamp} era={era} start={6} /> : null}
    </>
  );
};

const Battery: React.FC<{ s: EScene; at: any; era: EraKey; from?: string; to?: string }> = ({ s, at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const st = at('cuma', 0.3);
  const lvl = interpolate(frame, [st, st + 50], [1, 0.08], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const blink = lvl < 0.15 ? (Math.floor(frame / 6) % 2 ? 0.35 : 1) : 1;
  const col = lvl > 0.5 ? '#3FA34D' : lvl > 0.2 ? p.accent : '#D7263D';
  return (
    <>
      <div style={{ position: 'absolute', left: 560, top: 190, width: 700, height: 330, borderRadius: 40, border: `16px solid ${p.ink}` }}>
        <div style={{ position: 'absolute', left: 20, top: 20, bottom: 20, width: `calc(${lvl * 100}% - 40px)`, borderRadius: 18, background: col, opacity: blink }} />
      </div>
      <div style={{ position: 'absolute', left: 1278, top: 290, width: 44, height: 130, borderRadius: 10, background: p.ink }} />
      <Big text="30 MENIT" era={era} start={at('setengah', 0.6)} size={110} y={570} color={p.accent} />
    </>
  );
};

const Rewind: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ era }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = ERA[era];
  const years = [2026, 2007, 1998, 1984, 1973, 1946, 1876];
  const t = interpolate(frame, [6, fps * 1.9], [0, years.length - 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const idx = Math.round(t);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 220, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 230, color: p.ink }}>
        {years[idx]}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 520, textAlign: 'center', fontFamily: INTER, fontWeight: 800, fontSize: 64, color: p.accent }}>
        ◀◀ MUNDUR KE AWAL
      </div>
    </>
  );
};

/** Peta stilistik (tanpa geografi nyata): kartu kota + pin + tanggal */
const MapCard: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const [px, py] = (s.pin as number[]) ?? [0.5, 0.45];
  const drop = usePop(10);
  const pulse = (frame % 45) / 45;
  const W = 1300, H = 560, L = 310, T = 110;
  return (
    <>
      <div style={{
        position: 'absolute', left: L, top: T, width: W, height: H, borderRadius: 24, overflow: 'hidden',
        background: era === 'retro' ? '#EAD9BC' : 'rgba(10,25,50,0.55)', border: `5px solid ${p.accent}`,
        backgroundImage: `linear-gradient(${p.line} 2px, transparent 2px), linear-gradient(90deg, ${p.line} 2px, transparent 2px)`,
        backgroundSize: '65px 65px',
      }}>
        {s.idmap ? <Archipelago color={era === 'retro' ? '#C9B08A' : 'rgba(155,188,15,0.55)'} /> : <Continent color={era === 'retro' ? '#C9B08A' : 'rgba(155,188,15,0.5)'} />}
        <div style={{
          position: 'absolute', left: px * W - 70, top: py * H - 70, width: 140, height: 140, borderRadius: '50%',
          border: `5px solid ${p.accent}`, opacity: 1 - pulse, transform: `scale(${0.4 + pulse})`,
        }} />
        <div style={{
          position: 'absolute', left: px * W - 26, top: py * H - 80 + (1 - drop) * -120, width: 52, height: 52,
          borderRadius: '50% 50% 50% 0', transform: 'rotate(-45deg)', background: p.accent, boxShadow: '0 8px 16px rgba(0,0,0,.35)', opacity: drop,
        }} />
        <div style={{
          position: 'absolute', left: px * W + 50, top: py * H - 70, fontFamily: INTER, fontWeight: 900, fontSize: 64,
          color: era === 'retro' ? p.ink : p.text, opacity: drop,
        }}>{s.place}</div>
        {s.note ? (
          <div style={{ position: 'absolute', left: px * W + 52, top: py * H + 8, fontFamily: INTER, fontWeight: 700, fontSize: 40, color: era === 'retro' ? p.sub : p.sub, opacity: drop }}>{s.note}</div>
        ) : null}
      </div>
      {s.date ? <Stamp text={s.date} era={era} start={at(s.date.split(' ').slice(-1)[0], 0.6)} /> : null}
      {s.chapter ? <Chapter text={s.chapter} era={era} /> : null}
    </>
  );
};
const Continent: React.FC<{ color: string }> = ({ color }) => (
  <svg width="1300" height="560" viewBox="0 0 1300 560" style={{ position: 'absolute' }}>
    <path d="M180 140 C 300 60, 520 70, 700 110 C 860 140, 980 120, 1080 180 C 1120 260, 1010 300, 940 340 C 860 380, 800 460, 690 470 C 580 480, 470 420, 400 380 C 310 330, 200 320, 160 250 C 140 210, 150 170, 180 140 Z" fill={color} />
  </svg>
);
const Archipelago: React.FC<{ color: string }> = ({ color }) => (
  <svg width="1300" height="560" viewBox="0 0 1300 560" style={{ position: 'absolute' }}>
    {[[160, 200, 150, 70, -20], [330, 330, 230, 40, 8], [470, 210, 150, 110, 0], [640, 300, 120, 60, 25], [700, 380, 170, 26, 0], [930, 300, 260, 110, 5], [250, 250, 40, 30, 0], [300, 230, 26, 20, 0]].map(([x, y, w, h, r], i) => (
      <ellipse key={i} cx={x} cy={y} rx={w / 2} ry={h / 2} transform={`rotate(${r} ${x} ${y})`} fill={color} />
    ))}
  </svg>
);

const ChapterMap: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, era }) => {
  const p = ERA[era];
  const sIn = usePop(30, SMOOTH);
  return (
    <>
      <div style={{ position: 'absolute', left: 310, top: 140, width: 1300, height: 560, opacity: sIn, transform: `scale(${0.9 + 0.1 * sIn})` }}>
        <Archipelago color="rgba(155,188,15,0.75)" />
      </div>
      <Big text="INDONESIA" era={era} start={20} size={130} y={330} color={p.text} />
      {s.chapter ? <Chapter text={s.chapter} era={era} /> : null}
    </>
  );
};

const Weight: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const a = at('seberat', 0.2);
  const g = at('galon', 0.7);
  const tilt = interpolate(frame, [g, g + 25], [-9, 0], { ...clamp, easing: Easing.out(Easing.back(1.6)) });
  const sA = usePop(a);
  const sG = usePop(g);
  return (
    <>
      <div style={{ position: 'absolute', left: 960 - 650, top: 440, width: 1300, height: 16, borderRadius: 8, background: p.ink, transform: `rotate(${frame < g ? -9 * sA : tilt}deg)` }}>
        <div style={{ position: 'absolute', left: 60, bottom: 16, width: 420, height: 240, borderRadius: 20, background: p.accent, opacity: sA, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 110, color: '#FFF8EC' }}><Count to={36} start={a} dur={30} /> kg</span>
        </div>
        <div style={{ position: 'absolute', right: 60, bottom: 16, display: 'flex', gap: 20, opacity: sG }}>
          {[0, 1].map((i) => (
            <div key={i} style={{ width: 190, height: 250, borderRadius: '40px 40px 24px 24px', background: 'rgba(56,150,220,0.55)', border: `8px solid ${p.ink}`, position: 'relative' }}>
              <div style={{ position: 'absolute', top: -40, left: 60, width: 54, height: 34, borderRadius: 8, background: p.ink }} />
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 940, top: 456, width: 40, height: 180, background: p.ink, borderRadius: 6 }} />
      <div style={{ position: 'absolute', right: 160, top: 690 - 30, fontFamily: INTER, fontWeight: 800, fontSize: 44, color: p.sub, opacity: sG }}>≈ 2 galon air</div>
    </>
  );
};

const DateCard: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, era }) => {
  const p = ERA[era];
  const sIn = usePop(2);
  return (
    <>
      <div style={{
        position: 'absolute', left: 360, top: 170, width: 1200, height: 420, borderRadius: 26, background: era === 'retro' ? '#FFF8EC' : 'rgba(8,12,20,0.72)',
        border: `6px solid ${p.accent}`, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
        opacity: sIn, transform: `scale(${0.85 + 0.15 * sIn}) rotate(${(1 - sIn) * -4}deg)`, boxShadow: '0 30px 60px rgba(0,0,0,0.35)',
      }}>
        <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 130, color: era === 'retro' ? p.ink : p.text, letterSpacing: 2 }}>{s.big}</div>
        {s.small ? <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 58, color: p.accent, marginTop: 16 }}>{s.small}</div> : null}
      </div>
      {s.chapter ? <Chapter text={s.chapter} era={era} /> : null}
    </>
  );
};

const Quote: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const p = ERA[era];
  const lines: string[] = s.quote ?? [];
  const ats: string[] = s.at ?? [];
  return (
    <div style={{ position: 'absolute', left: 260, top: 120, width: 1400, display: 'flex', flexDirection: 'column', gap: 26 }}>
      {lines.map((l, i) => <Bubble key={i} text={l} start={at(ats[i], 0.2 + i * 0.25)} era={era} right={i % 2 === 1} />)}
      {void p}
    </div>
  );
};
const Bubble: React.FC<{ text: string; start: number; era: EraKey; right?: boolean }> = ({ text, start, era, right }) => {
  const s = usePop(start);
  const p = ERA[era];
  return (
    <div style={{ display: 'flex', justifyContent: right ? 'flex-end' : 'flex-start' }}>
      <div style={{
        fontFamily: INTER, fontWeight: 800, fontSize: 60, color: era === 'retro' ? p.ink : p.text, background: era === 'retro' ? '#FFF8EC' : 'rgba(8,12,20,0.75)',
        border: `5px solid ${p.accent}`, padding: '22px 36px', borderRadius: right ? '36px 36px 8px 36px' : '36px 36px 36px 8px',
        opacity: s, transform: `translateY(${(1 - s) * 40}px) scale(${0.8 + 0.2 * s})`, boxShadow: '0 14px 30px rgba(0,0,0,0.25)', maxWidth: 1250,
      }}>“{text}”</div>
    </div>
  );
};

const Charge: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const a = at('10', 0.05);
  const b = at('setengah', 0.55);
  const wA = interpolate(frame, [a, a + 30], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const wB = interpolate(frame, [b, b + 20], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const Row = ({ k, w, v, col }: { k: string; w: number; v: string; col: string }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 30, marginBottom: 50 }}>
      <div style={{ width: 300, fontFamily: INTER, fontWeight: 800, fontSize: 50, color: p.ink }}>{k}</div>
      <div style={{ height: 110, width: 1200 * w, background: col, borderRadius: 14, display: 'flex', alignItems: 'center', paddingLeft: 24, minWidth: 8 }}>
        <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 60, color: '#FFF8EC', whiteSpace: 'nowrap', opacity: w > 0.05 ? 1 : 0 }}>{v}</span>
      </div>
    </div>
  );
  return (
    <div style={{ position: 'absolute', left: 160, top: 220 }}>
      <Row k="Mengecas" w={wA} v="10 jam" col={p.accent} />
      <Row k="Ngobrol" w={wB * 0.05 + 0.0} v="" col="#3FA34D" />
      <div style={{ position: 'absolute', left: 330 + 1200 * 0.05 + 20, top: 170, fontFamily: MONO, fontWeight: 800, fontSize: 60, color: '#3FA34D', opacity: wB }}>30 menit</div>
    </div>
  );
};

const SimCard: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, era }) => {
  const p = ERA[era];
  const sIn = usePop(4);
  const sub = usePop(30);
  return (
    <>
      <div style={{
        position: 'absolute', left: 560, top: 150, width: 800, height: 500, borderRadius: '28px 110px 28px 28px', background: p.accent,
        opacity: sIn, transform: `rotate(${-6 + 6 * sIn}deg) scale(${0.8 + 0.2 * sIn})`, boxShadow: '0 30px 60px rgba(0,0,0,0.4)',
      }}>
        <div style={{ position: 'absolute', left: 70, top: 150, width: 200, height: 160, borderRadius: 20, background: 'linear-gradient(135deg,#E9D27A,#B99633)', border: '4px solid #7A6420' }} />
        <div style={{ position: 'absolute', left: 320, top: 140, fontFamily: INTER, fontWeight: 900, fontSize: 90, color: p.ink }}>{s.title}</div>
        <div style={{ position: 'absolute', left: 322, top: 250, fontFamily: INTER, fontWeight: 800, fontSize: 46, color: p.ink, opacity: sub }}>{s.sub}</div>
      </div>
    </>
  );
};

const Sms: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const t0 = at(s.typeAt, 0.6);
  const msg: string = s.msg;
  const n = Math.max(0, Math.min(msg.length, Math.floor((frame - t0) / 1.2)));
  const sent = usePop(t0 + Math.ceil(msg.length * 1.2) + 4);
  return (
    <>
      {/* ponsel lama: layar LCD hijau */}
      <div style={{ position: 'absolute', left: 660, top: 90, width: 600, height: 640, borderRadius: 60, background: '#1B2433', border: '8px solid #0B111B', boxShadow: '0 30px 60px rgba(0,0,0,0.45)' }}>
        <div style={{ position: 'absolute', left: 50, top: 60, right: 50, height: 400, borderRadius: 16, background: p.accent, padding: 26 }}>
          <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 34, color: p.ink }}>Ke: {s.to}</div>
          <div style={{ marginTop: 26, fontFamily: MONO, fontWeight: 800, fontSize: 60, color: p.ink, lineHeight: 1.2 }}>
            {msg.slice(0, n)}<span style={{ opacity: Math.floor(frame / 8) % 2 ? 0 : 1 }}>▌</span>
          </div>
          <div style={{ position: 'absolute', bottom: 22, right: 26, fontFamily: MONO, fontWeight: 800, fontSize: 34, color: p.ink, opacity: sent }}>✓ TERKIRIM</div>
        </div>
        <div style={{ position: 'absolute', left: 120, right: 120, top: 500, height: 90, display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 14 }}>
          {[0, 1, 2].map((i) => <div key={i} style={{ borderRadius: 20, background: '#2E3A4F' }} />)}
        </div>
      </div>
      <Stamp text="3 DES 1992" era={era} start={4} />
    </>
  );
};

const Kinetic: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, era }) => {
  const p = ERA[era];
  return (
    <>
      <Big text={s.big} era={era} start={2} size={s.big?.length > 18 ? 110 : 140} y={300} color={p.accent} />
      {s.chapter ? <Chapter text={s.chapter} era={era} /> : null}
    </>
  );
};

/** Game Snake di layar LCD (jalur prosedural, tanpa aset) */
const Snake: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const C = 22, R = 13, cell = 40;
  const path: [number, number][] = [];
  // spiral persegi sederhana yang memutar di dalam grid
  let x = 2, y = 2, dx = 1, dy = 0;
  for (let i = 0; i < 400; i++) {
    path.push([x, y]);
    const nx = x + dx, ny = y + dy;
    if (nx < 1 || nx > C - 2 || ny < 1 || ny > R - 2 || (i % 37 === 36)) { const t = dx; dx = -dy; dy = t; }
    x += dx; y += dy;
    x = Math.max(1, Math.min(C - 2, x)); y = Math.max(1, Math.min(R - 2, y));
  }
  const step = Math.floor(frame / 3);
  const len = 6 + Math.floor(step / 12);
  const body = Array.from({ length: len }, (_, i) => path[Math.max(0, step - i) % path.length]);
  const food = path[(step + 14) % path.length];
  return (
    <>
      <div style={{ position: 'absolute', left: (1920 - C * cell) / 2 - 24, top: 90, width: C * cell + 48, height: R * cell + 48, borderRadius: 22, background: '#1B2433', boxShadow: '0 30px 60px rgba(0,0,0,0.45)' }}>
        <div style={{ position: 'absolute', left: 24, top: 24, width: C * cell, height: R * cell, background: p.accent, borderRadius: 8 }}>
          {body.map(([bx, by], i) => (
            <div key={i} style={{ position: 'absolute', left: bx * cell + 3, top: by * cell + 3, width: cell - 6, height: cell - 6, background: p.ink, borderRadius: 4 }} />
          ))}
          <div style={{ position: 'absolute', left: food[0] * cell + 10, top: food[1] * cell + 10, width: cell - 20, height: cell - 20, background: p.ink, borderRadius: '50%' }} />
          <div style={{ position: 'absolute', right: 16, top: 8, fontFamily: MONO, fontWeight: 800, fontSize: 34, color: p.ink }}>{String(len * 10).padStart(4, '0')}</div>
        </div>
      </div>
      {s.stamp ? <Stamp text={s.stamp} era={era} start={6} /> : null}
      {s.label ? <Label text={s.label} era={era} start={14} /> : null}
    </>
  );
};

const Sales: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const bars: { k: string; v: number; at: string; plus?: boolean }[] = s.bars ?? [];
  const max = 260;
  const left = s.image ? 820 : 300;
  return (
    <>
      {s.image ? <PhotoCard src={s.image as string} era={era} x={420} w={560} h={600} /> : null}
      <div style={{ position: 'absolute', left, top: 170, width: 1700 - left, display: 'flex', flexDirection: 'column', gap: 60 }}>
        {bars.map((b, i) => {
          const st = at(b.at, 0.2 + 0.3 * i);
          const w = interpolate(frame, [st, st + 28], [0, b.v / max], { ...clamp, easing: Easing.out(Easing.cubic) });
          const last = i === bars.length - 1;
          return (
            <div key={i}>
              <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 46, color: p.text, marginBottom: 12 }}>{b.k}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                <div style={{ height: 100, width: (1700 - left - 330) * w, background: last ? p.accent : 'rgba(243,247,233,0.45)', borderRadius: 12 }} />
                <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 64, color: last ? p.accent : p.text, opacity: w > 0.02 ? 1 : 0 }}>
                  {b.plus ? '>' : ''}<Count to={b.v} start={st} dur={28} /> jt
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};

const Buttons: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const e = at(s.eraseAt, 0.8);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
  return (
    <>
      <div style={{ position: 'absolute', left: 660, top: 90, width: 600, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
        {keys.map((k, i) => {
          const gone = interpolate(frame, [e + i * 2, e + i * 2 + 8], [1, 0], clamp);
          return (
            <div key={i} style={{
              height: 120, borderRadius: 30, background: '#1B2433', border: `5px solid ${p.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: MONO, fontWeight: 800, fontSize: 64, color: p.accent, opacity: gone, transform: `scale(${0.6 + 0.4 * gone})`,
            }}>{k}</div>
          );
        })}
      </div>
    </>
  );
};

const Compare: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const p = ERA[era];
  const r = s.right ?? {};
  const sR = usePop(at(r.at, 0.5));
  return (
    <>
      <PhotoCard src={s.left.image} era={era} x={520} w={720} h={560} tilt={-2} />
      <div style={{ opacity: sR }}><PhotoCard src={r.image} era={era} x={1400} w={720} h={560} tilt={2} start={at(r.at, 0.5)} /></div>
      <div style={{ position: 'absolute', left: 340, top: 690 - 20, fontFamily: MONO, fontWeight: 800, fontSize: 50, color: p.text }}>{s.left.k}</div>
      <div style={{ position: 'absolute', left: 1230, top: 690 - 20, fontFamily: MONO, fontWeight: 800, fontSize: 50, color: p.accent, opacity: sR }}>{r.k}</div>
    </>
  );
};

const Chart: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const st = s.valueAt ? at(s.valueAt, 0.6) : 0;
  const max = 8;
  const w = interpolate(frame, [st, st + 45], [s.valueAt ? 0 : s.value / max, s.value / max], { ...clamp, easing: Easing.out(Easing.cubic) });
  const lineX = 300 + (1320 * (s.line ?? 6)) / max;
  const sLine = usePop(10);
  const sRank = usePop(at('tertinggi', 0.2));
  return (
    <>
      <div style={{ position: 'absolute', left: 300, top: 150, fontFamily: INTER, fontWeight: 800, fontSize: 44, color: p.sub }}>Rata-rata waktu di HP per hari (2023)</div>
      <div style={{ position: 'absolute', left: 300, top: 250, width: 1320, height: 150, borderRadius: 16, background: 'rgba(255,255,255,0.06)' }}>
        <div style={{ height: '100%', width: 1320 * w, background: `linear-gradient(90deg, #1E88C8, ${p.accent})`, borderRadius: 16 }} />
      </div>
      <div style={{ position: 'absolute', left: 300, top: 420, fontFamily: INTER, fontWeight: 900, fontSize: 60, color: p.text }}>🇮🇩 Indonesia</div>
      <div style={{ position: 'absolute', left: 300 + 1320 * w - 480, top: 270, width: 450, textAlign: 'right', fontFamily: MONO, fontWeight: 800, fontSize: 86, color: '#06121C', whiteSpace: 'nowrap', opacity: w > 0.25 ? 1 : 0 }}>
        <Count to={6.05} start={st} dur={45} dec={2} /><span style={{ fontSize: 52 }}> jam</span>
      </div>
      {s.line ? (
        <>
          <div style={{ position: 'absolute', left: lineX, top: 220, width: 6, height: 210, background: '#F59E0B', opacity: sLine }} />
          <div style={{ position: 'absolute', left: lineX - 120, top: 170, width: 240, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 38, color: '#F59E0B', opacity: sLine }}>6 jam</div>
        </>
      ) : null}
      {s.rank ? <Tag text="#1 DI DUNIA" era={era} start={at('tertinggi', 0.2)} y={540} /> : null}
      {void sRank}
    </>
  );
};

const Clock: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const a = at(s.sleepAt, 0.3);
  const b = at(s.screenAt, 0.7);
  const sleep = interpolate(frame, [a, a + 30], [0, 8 / 24], clamp);
  const screen = interpolate(frame, [b, b + 30], [0, 6.05 / 24], clamp);
  const R = 230, c = 2 * Math.PI * R;
  return (
    <>
      <svg width="700" height="700" viewBox="-350 -350 700 700" style={{ position: 'absolute', left: 260, top: 40 }}>
        <circle r={R} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth={90} />
        <circle r={R} fill="none" stroke="#6366F1" strokeWidth={90} strokeDasharray={`${c * sleep} ${c}`} transform="rotate(-90)" />
        <circle r={R} fill="none" stroke={p.accent} strokeWidth={90} strokeDasharray={`${c * screen} ${c}`} transform={`rotate(${-90 + 360 * (8 / 24)})`} />
        <text y={20} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={86} fill={p.text}>24 jam</text>
      </svg>
      <div style={{ position: 'absolute', left: 1040, top: 210, display: 'flex', flexDirection: 'column', gap: 34 }}>
        <Legend col="#6366F1" k="Tidur" v="8 jam" o={sleep > 0.01 ? 1 : 0} />
        <Legend col={p.accent} k="Di layar HP" v="6,05 jam" o={screen > 0.01 ? 1 : 0} />
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 62, color: '#F59E0B', opacity: screen > 0.2 ? 1 : 0 }}>&gt; 1/3 waktu bangun</div>
      </div>
    </>
  );
};
const Legend: React.FC<{ col: string; k: string; v: string; o: number }> = ({ col, k, v, o }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 22, opacity: o }}>
    <div style={{ width: 46, height: 46, borderRadius: 10, background: col }} />
    <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 52, color: '#F8FAFC' }}>{k}</span>
    <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 52, color: col }}>{v}</span>
  </div>
);

const Memory: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const a = at(s.aAt, 0.2);
  const b = at(s.bAt, 0.55);
  const sA = usePop(a);
  const grow = interpolate(frame, [b, b + 50], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <>
      <div style={{ position: 'absolute', left: 260, top: 160, textAlign: 'center', opacity: sA }}>
        <div style={{ width: 14, height: 14, background: '#F59E0B', margin: '120px auto 0', borderRadius: 2 }} />
        <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 64, color: '#F59E0B', marginTop: 40 }}>4 KB</div>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 40, color: p.sub }}>Apollo 1969</div>
      </div>
      <div style={{ position: 'absolute', left: 760, top: 110, width: 1000 * grow, height: 470 * grow, background: `linear-gradient(135deg, #1E88C8, ${p.accent})`, borderRadius: 18, opacity: grow > 0.01 ? 1 : 0 }} />
      <div style={{ position: 'absolute', left: 800, top: 610, fontFamily: MONO, fontWeight: 800, fontSize: 64, color: p.accent, opacity: grow }}>8 GB</div>
      <div style={{ position: 'absolute', left: 1060, top: 626, fontFamily: INTER, fontWeight: 700, fontSize: 40, color: p.sub, opacity: grow }}>HP kelas menengah</div>
    </>
  );
};

const Times: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const p = ERA[era];
  const st = at('2', 0.15);
  const echo = usePop(at('juta', 0.85) + 50);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 200, color: p.accent }}>
        × <Count to={2000000} start={st} dur={55} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 500, textAlign: 'center', fontFamily: INTER, fontWeight: 800, fontSize: 56, color: p.text, opacity: echo }}>
        lebih besar dari komputer Apollo
      </div>
      {void s}
    </>
  );
};

const Recap: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ s, at, era }) => {
  const p = ERA[era];
  const steps: { k: string; s: string; at: string }[] = s.steps ?? [];
  const cols = ['#E07A2E', '#E07A2E', '#9BBC0F', '#38BDF8'];
  return (
    <div style={{ position: 'absolute', left: 140, right: 140, top: 230, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      {steps.map((st, i) => <RecapStep key={i} k={st.k} sub={st.s} start={at(st.at, 0.1 + i * 0.22)} col={cols[i % cols.length]} arrow={i < steps.length - 1} text={p.text} />)}
    </div>
  );
};
const RecapStep: React.FC<{ k: string; sub: string; start: number; col: string; arrow: boolean; text: string }> = ({ k, sub, start, col, arrow, text }) => {
  const s = usePop(start);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 26, opacity: s, transform: `scale(${0.7 + 0.3 * s})` }}>
      <div style={{ width: 300, height: 300, borderRadius: 30, border: `8px solid ${col}`, background: 'rgba(8,12,20,0.6)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 62, color: col }}>{k}</div>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 40, color: text, marginTop: 10 }}>{sub}</div>
      </div>
      {arrow ? <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 70, color: text }}>→</div> : null}
    </div>
  );
};

const Years: React.FC<{ s: EScene; at: any; era: EraKey }> = ({ at, era }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const grow = interpolate(frame, [10, 70], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const extend = usePop(at('belum', 0.7));
  return (
    <>
      <Big text="< 80 TAHUN" era={era} start={4} size={150} y={170} color={p.accent} />
      <div style={{ position: 'absolute', left: 260, top: 470, width: 1300 * grow, height: 12, background: p.text, borderRadius: 6 }} />
      <div style={{ position: 'absolute', left: 230, top: 510, fontFamily: MONO, fontWeight: 800, fontSize: 44, color: p.sub }}>1946</div>
      <div style={{ position: 'absolute', left: 1480, top: 510, fontFamily: MONO, fontWeight: 800, fontSize: 44, color: p.sub, opacity: grow }}>2026</div>
      <div style={{ position: 'absolute', left: 1580, top: 448, fontFamily: INTER, fontWeight: 900, fontSize: 56, color: p.accent, opacity: extend }}>→ ?</div>
    </>
  );
};

const End: React.FC<{ s: EScene; at: any; era: EraKey; sources: Any[] }> = ({ at, era, sources }) => {
  const frame = useCurrentFrame();
  const p = ERA[era];
  const btn = usePop(at('pencet', 0.05));
  const press = interpolate(frame, [at('ikuti', 0.3), at('ikuti', 0.3) + 6, at('ikuti', 0.3) + 12], [1, 0.9, 1], clamp);
  const top4 = sources.slice(0, 4);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 120, display: 'flex', justifyContent: 'center' }}>
        <div style={{
          fontFamily: INTER, fontWeight: 900, fontSize: 80, color: '#06121C', background: p.accent, padding: '24px 70px', borderRadius: 999,
          opacity: btn, transform: `scale(${(0.7 + 0.3 * btn) * press})`, boxShadow: '0 20px 50px rgba(56,189,248,0.35)',
        }}>+ IKUTI CETAKINDS</div>
      </div>
      <div style={{ position: 'absolute', left: 260, right: 260, top: 330, fontFamily: INTER, fontWeight: 700, fontSize: 36, color: p.sub, lineHeight: 1.5 }}>
        <div style={{ fontWeight: 800, color: p.text, fontSize: 38 }}>Sumber:</div>
        {top4.map((s, i) => <div key={i}>{s.short}{s.year ? ` (${s.year})` : ''}</div>)}
        <div>+ {Math.max(0, sources.length - 4)} sumber lain di deskripsi</div>
      </div>
    </>
  );
};

/* ------------------------------------------------------------------ adegan */
export const EraScene: React.FC<{ scene: Scene; sources?: Any[] }> = ({ scene, sources = [] }) => {
  const s = scene as EScene;
  const era = eraOf(s);
  const at = useAt(s);
  const er: string = s.er ?? 'foot';
  const P = { s, at, era };
  const body = (() => {
    switch (er) {
      case 'foot': return <Foot {...P} />;
      case 'photo': return <Photo {...P} />;
      case 'spec': return <Spec {...P} />;
      case 'price': return <Price {...P} />;
      case 'battery': return <Battery {...P} />;
      case 'rewind': return <Rewind {...P} />;
      case 'map': return <MapCard {...P} />;
      case 'chapterMap': return <ChapterMap {...P} />;
      case 'weight': return <Weight {...P} />;
      case 'date': return <DateCard {...P} />;
      case 'quote': return <Quote {...P} />;
      case 'charge': return <Charge {...P} />;
      case 'simcard': return <SimCard {...P} />;
      case 'sms': return <Sms {...P} />;
      case 'kinetic': return <Kinetic {...P} />;
      case 'snake': return <Snake {...P} />;
      case 'sales': return <Sales {...P} />;
      case 'buttons': return <Buttons {...P} />;
      case 'compare': return <Compare {...P} />;
      case 'chart': return <Chart {...P} />;
      case 'clock': return <Clock {...P} />;
      case 'memory': return <Memory {...P} />;
      case 'times': return <Times {...P} />;
      case 'recap': return <Recap {...P} />;
      case 'years': return <Years {...P} />;
      case 'end': return <End {...P} sources={sources} />;
      default: return <Foot {...P} />;
    }
  })();
  const hasOwnChapter = ['map', 'chapterMap', 'date', 'kinetic'].includes(er);
  return (
    <AbsoluteFill>
      {er !== 'foot' ? <EraBackground era={era} /> : null}
      {body}
      {s.chapter && !hasOwnChapter ? <Chapter text={s.chapter} era={era} /> : null}
    </AbsoluteFill>
  );
};
