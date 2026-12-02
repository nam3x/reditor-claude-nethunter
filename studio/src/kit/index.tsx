// Kit bersama untuk semua komposisi Shorts proyek (grid, chat, arsip, retro, berita).
// Satu sumber untuk: takarir kata-per-kata (ikut referensi/active-style.json), chip sumber, hook animasi,
// latar grid bergelombang, flash antar-adegan, dan pengatur adegan. TANPA watermark.
import React from 'react';
import { AbsoluteFill, Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import styleJson from './style.json';

export type Word = { w: string; s: number; e: number };
export type WordsData = { fps: number; total: number; words: Word[] };

export const STYLE = styleJson as {
  slug: string;
  caption: { wordsPerScreen: number; uppercase: boolean; fontSize: number; stroke: number; highlight: string };
  pacing: { targetCutSec: number; maxStaticSec: number };
  hook: { maxSec: number };
  /** Gaya animasi dari `reditor belajar` (referensi aktif). Tanpa blok ini dipakai nilai bawaan di bawah. */
  anim?: {
    energy: 'tenang' | 'sedang' | 'energik';
    captionIn: { damping: number; stiffness: number; fromScale: number };
    transition: { kind: 'flash' | 'fade' | 'cut' | 'whip' };
  };
};

export const ANIM = {
  energy: STYLE.anim?.energy ?? 'sedang',
  captionIn: { damping: 13, stiffness: 260, fromScale: 0.72, ...STYLE.anim?.captionIn },
  transition: { kind: 'flash' as 'flash' | 'fade' | 'cut' | 'whip', ...STYLE.anim?.transition },
};

/** Goyang kamera deterministik (hanya bergantung frame, aman dirender dari frame mana pun).
 *  Pakai saat benturan: `transform: translate(${x}px, ${y}px) rotate(${r}deg)`. Meluruh dalam `dur` frame. */
export const shake = (frame: number, at: number, amp = 18, dur = 9) => {
  const k = frame - at;
  if (k < 0 || k >= dur) return { x: 0, y: 0, r: 0 };
  const d = 1 - k / dur;
  return { x: Math.sin(k * 2.9 + 1) * amp * d, y: Math.cos(k * 3.7) * amp * 0.7 * d, r: Math.sin(k * 2.3) * 1.2 * d };
};

/** Benturan = kilat + gelombang lingkaran di titik (x, y). Pasangkan dengan `shake` di layer yang dibentur. */
export const Impact: React.FC<{ at: number; x?: number; y?: number; color?: string; flash?: number }> = ({ at, x = 540, y = 960, color = '#fff', flash = 0.55 }) => {
  const f = useCurrentFrame();
  const k = f - at;
  if (k < 0 || k > 14) return null;
  const o = interpolate(k, [0, 1, 5], [0, flash, 0], clamp);
  const r = interpolate(k, [0, 14], [40, 520], { ...clamp, easing: eOut });
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: color, opacity: o }} />
      <div style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%',
        border: `${Math.max(2, 14 - k)}px solid ${color}`, opacity: interpolate(k, [0, 14], [0.9, 0], clamp) }} />
    </AbsoluteFill>
  );
};

const WHIP = 6; // setengah durasi whip (frame): 6 keluar + 6 masuk = 0,4 dtk

/** Geser & blur adegan saat whip: adegan lama melesat ke kiri, adegan baru masuk dari kanan. */
const whipStyle = (f: number, a: number, b: number, hasPrev: boolean, hasNext: boolean): React.CSSProperties => {
  let dx = 0;
  let blur = 0;
  if (hasNext && f > b - WHIP) {
    const p = Easing.in(Easing.cubic)(Math.min(1, (f - (b - WHIP)) / WHIP));
    dx = -p * 420; blur = p * 26;
  } else if (hasPrev && f < a + WHIP) {
    const p = 1 - Easing.out(Easing.cubic)(Math.min(1, (f - a) / WHIP));
    dx = p * 420; blur = p * 26;
  }
  return dx ? { transform: `translateX(${dx.toFixed(1)}px)`, filter: `blur(${blur.toFixed(1)}px)` } : {};
};

export const FONT = 'Inter, sans-serif';
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const eOut = Easing.out(Easing.cubic);
export const sec = (s: number) => Math.round(s * 30);

/** spring terkalibrasi (tanpa jitter: damping >= 12, overshoot kecil) mulai di frame `from`. */
export const useSp = (from: number, damping = 14, stiffness = 180) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - from, fps, config: { damping, stiffness } });
};

/** Takarir kata-per-kata. Jumlah kata per layar & kapital mengikuti STYLE (referensi aktif). */
export const WordCaption: React.FC<{
  data: WordsData; top: number; color?: string; strokeColor?: string; shadow?: string; rgbSplit?: boolean;
}> = ({ data, top, color = '#fff', strokeColor = '#000', shadow = '0 6px 18px rgba(0,0,0,0.55)', rgbSplit = false }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const W = data.words;
  const per = Math.max(1, STYLE.caption.wordsPerScreen);
  let idx = -1;
  for (let i = 0; i < W.length; i++) {
    const end = i + 1 < W.length ? Math.min(W[i + 1].s, W[i].e + 10) : W[i].e + 8;
    if (f >= W[i].s && f < end) idx = i;
  }
  if (idx < 0) return null;
  const g0 = Math.floor(idx / per) * per;
  const group = W.slice(g0, g0 + per);
  const clean = (t: string) => t.replace(/[.,:?!"]+$/g, '').replace(/^"/, '');
  const text = group.map((w) => clean(w.w)).join(' ');
  const shown = STYLE.caption.uppercase ? text.toUpperCase() : text;
  const ci = ANIM.captionIn;
  const sp = spring({ frame: f - W[idx].s, fps, config: { damping: Math.max(10, ci.damping), stiffness: ci.stiffness } });
  const base = STYLE.caption.fontSize;
  const size = shown.length > 10 ? Math.round(base * 0.83) : base;
  const split = rgbSplit ? interpolate(f - W[idx].s, [0, 6], [8, 3], clamp) : 0;
  return (
    <div style={{
      position: 'absolute', top, left: 50, width: 980, textAlign: 'center', fontFamily: FONT, fontWeight: 800,
      fontSize: size, color, WebkitTextStroke: `${STYLE.caption.stroke}px ${strokeColor}`, paintOrder: 'stroke fill',
      transform: `scale(${interpolate(sp, [0, 1], [ci.fromScale, 1])})`, lineHeight: 1.1,
      textShadow: rgbSplit ? `${split}px 0 0 rgba(255,0,80,0.75), ${-split}px 0 0 rgba(0,220,255,0.75)` : shadow,
    }}>
      {group.map((w, i) => (
        <span key={i} style={{ color: g0 + i === idx && per > 1 ? STYLE.caption.highlight : undefined }}>
          {(STYLE.caption.uppercase ? clean(w.w).toUpperCase() : clean(w.w)) + (i < group.length - 1 ? ' ' : '')}
        </span>
      ))}
    </div>
  );
};

/** Chip sumber (>= 32 px sesuai visual-tajam.md), fade 0,25 dtk. */
export const SourceChip: React.FC<{ text: string; from: number; dur: number; top: number; bg?: string; fg?: string }> = ({ text, from, dur, top, bg = 'rgba(10,10,12,0.78)', fg = '#fff' }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [from, from + 8, from + dur - 8, from + dur], [0, 1, 1, 0], clamp);
  if (op <= 0) return null;
  return (
    <div style={{ position: 'absolute', top, left: 540, transform: 'translateX(-50%)', opacity: op, background: bg, color: fg,
      fontFamily: 'Poppins, Inter, sans-serif', fontWeight: 700, fontSize: 32, padding: '10px 24px', borderRadius: 999, whiteSpace: 'nowrap' }}>{text}</div>
  );
};

/** Latar grid putih bergelombang (gaya "kisah nyata"). */
export const GridBand: React.FC<{ y0: number; h: number }> = ({ y0, h }) => {
  const t = useCurrentFrame() / 30;
  const step = 92;
  const paths: string[] = [];
  for (let i = -1; i <= 12; i++) {
    let d = '';
    for (let k = 0; k <= 24; k++) {
      const y = (h * k) / 24;
      const x = i * step + 22 * Math.sin(y / 70 + t * 1.3 + i * 0.6) + 8 * Math.sin(t * 0.7 + i);
      d += `${k ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    }
    paths.push(d);
  }
  for (let j = 0; j <= Math.ceil(h / step); j++) {
    let d = '';
    for (let k = 0; k <= 30; k++) {
      const x = (1080 * k) / 30;
      const y = j * step + 14 + 16 * Math.sin(x / 110 + t * 1.1 + j * 0.9);
      d += `${k ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    }
    paths.push(d);
  }
  return (
    <svg width={1080} height={h} style={{ position: 'absolute', top: y0, left: 0 }}>
      {paths.map((d, i) => <path key={i} d={d} stroke="#d9d9d9" strokeOpacity={0.85} strokeWidth={4} fill="none" />)}
    </svg>
  );
};

/** Adegan: rentang detik [a, b) + elemen. `glitch` dipakai komposisi yang punya transisi glitch. */
export type Scene = { a: number; b: number; el: (durFrames: number) => React.ReactNode; glitch?: boolean };

/** Memasang adegan back-to-back + transisi di tiap pergantian (kecuali yang ditandai glitch).
 *  Jenis transisi ikut ANIM.transition.kind: flash (kilat tipis), fade (redup gelap singkat), cut (potong langsung),
 *  whip (geser cepat + blur gerak 0,4 dtk). */
export const Scenes: React.FC<{ scenes: Scene[]; flash?: string; flashOpacity?: number; glitch?: (at: number) => React.ReactNode }> = ({ scenes, flash = '#fff', flashOpacity = 0.32, glitch }) => {
  const f = useCurrentFrame();
  return (
    <>
      {scenes.map((s, i) => (
        <Sequence key={i} from={sec(s.a)} durationInFrames={Math.max(1, sec(s.b) - sec(s.a))} layout="none">
          <AbsoluteFill style={ANIM.transition.kind === 'whip'
            ? whipStyle(f, sec(s.a), sec(s.b), i > 0 && !s.glitch, i < scenes.length - 1 && !scenes[i + 1].glitch) : undefined}>{s.el(sec(s.b) - sec(s.a))}</AbsoluteFill>
        </Sequence>
      ))}
      {scenes.slice(1).map((s, i) => {
        if (s.glitch && glitch) return <React.Fragment key={i}>{glitch(sec(s.a))}</React.Fragment>;
        const kind = ANIM.transition.kind;
        if (kind === 'cut' || kind === 'whip') return null;
        const at = sec(s.a);
        const o = kind === 'fade'
          ? interpolate(f, [at - 5, at, at + 6], [0, 0.85, 0], clamp)
          : interpolate(f, [at - 1, at, at + 4], [0, flashOpacity, 0], clamp);
        return o > 0 ? <AbsoluteFill key={i} style={{ background: kind === 'fade' ? '#000' : flash, opacity: o }} /> : null;
      })}
    </>
  );
};
