// Gerak Nalarka: easing, pegas, dan util deterministik (semua dihitung dari nomor frame saja).
import { Easing, interpolate, spring } from 'remotion';

export type Tempo = 'tenang' | 'sedang' | 'cepat';

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Konfigurasi pegas per tempo gaya referensi. */
export const PEGAS: Record<Tempo, { damping: number; stiffness: number; mass: number }> = {
  tenang: { damping: 18, stiffness: 90, mass: 1 },
  sedang: { damping: 14, stiffness: 140, mass: 0.9 },
  cepat: { damping: 11, stiffness: 220, mass: 0.7 },
};

/** Lama transisi (frame) per tempo. */
export const LAMA_TRANSISI: Record<Tempo, number> = { tenang: 16, sedang: 12, cepat: 8 };

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const easeIn = Easing.bezier(0.7, 0, 0.84, 0);

/** Pegas 0→1 (boleh overshoot) mulai di frame `mulai`. */
export function pegas(frame: number, mulai: number, tempo: Tempo, fps = 30, overshoot = true) {
  const cfg = PEGAS[tempo];
  return spring({
    frame: frame - mulai,
    fps,
    config: overshoot ? cfg : { ...cfg, damping: cfg.damping * 2, overshootClamping: true },
  });
}

/** 0→1 dengan ease-out selama `lama` frame. */
export function maju(frame: number, mulai: number, lama: number, ease = easeOut) {
  return interpolate(frame, [mulai, mulai + Math.max(1, lama)], [0, 1], { ...clamp, easing: ease });
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Bilangan acak deterministik dari seed. */
export function acak(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Gelapkan/terangkan warna hex (amt -1..1). */
export function nada(hex: string, amt: number) {
  const h = hex.replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const v = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
  const o = v.map((c) => (amt < 0 ? c * (1 + amt) : c + (255 - c) * amt));
  return '#' + o.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('');
}

/** Luminansi relatif 0..1. */
export function terang(hex: string) {
  const h = hex.replace('#', '').padEnd(6, '0');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Warna teks yang terbaca di atas `latar`. */
export function kontras(latar: string, gelap = '#141414', putih = '#ffffff') {
  return terang(latar) > 0.55 ? gelap : putih;
}
