import React from 'react';
import { continueRender, delayRender, staticFile } from 'remotion';
import data from './aktif.json';
import { easeOut, kontras, maju, nada, pegas, terang } from './gerak';
import type { Adegan, Aktif, Gaya, KataWaktu } from './tipe';

/** Bahan bersama komposisi Nalarka & dunia gaya (font, tata letak, tipografi kinetik). */
export const D = data as unknown as Aktif;

// ------------------------------------------------------------------ font
const FAMILI: Record<string, [string, string]> = {
  'poppins-latin-400-normal.woff2': ['Poppins', '400'],
  'poppins-latin-500-normal.woff2': ['Poppins', '500'],
  'poppins-latin-600-normal.woff2': ['Poppins', '600'],
  'Poppins-Bold.ttf': ['Poppins', '700'],
  'inter-500-normal.woff2': ['Inter', '500'],
  'inter-600-normal.woff2': ['Inter', '600'],
  'inter-700-normal.woff2': ['Inter', '700'],
  'inter-tight-latin-700-normal.woff2': ['Inter Tight', '700'],
  'inter-tight-latin-800-normal.woff2': ['Inter Tight', '800'],
  'PixelifySans-700-normal.woff2': ['Pixelify Sans', '700'],
  'jetbrains-mono-latin-500-normal.woff2': ['JetBrains Mono', '500'],
  'Lora-Variable.ttf': ['Lora', '400 700'],
};
let fontMulai = false;
export function muatFont() {
  if (fontMulai || typeof document === 'undefined' || !D.fonts?.length) return;
  fontMulai = true;
  const h = delayRender('font nalarka');
  Promise.all(
    D.fonts.map(async (f) => {
      const fam = FAMILI[f];
      if (!fam) return;
      try {
        const face = new FontFace(fam[0], `url(${staticFile(`${D.dir}/fonts/${f}`)})`, { weight: fam[1] });
        await face.load();
        document.fonts.add(face);
      } catch {
        /* font sistem */
      }
    }),
  ).then(() => continueRender(h));
}
muatFont();

export const ff = (n: string) => `"${n}", "Poppins", "Inter", system-ui, sans-serif`;

// ------------------------------------------------------------------ util tata letak
export type Ctx = { g: Gaya; u: number; tegak: boolean; W: number; H: number; f: number; F: number; a: Adegan };

export function panelGaya(c: Ctx, isi: string, tinta = c.g.tinta): React.CSSProperties {
  const { g, u } = c;
  const bay = g.bayangan;
  return {
    background: isi,
    borderRadius: g.sudut * u,
    border: g.garis > 0 ? `${g.garis * u}px solid ${tinta}` : 'none',
    boxShadow: bay <= 0 ? 'none' : g.bayanganKeras ? `${12 * u * bay + 4 * u}px ${12 * u * bay + 4 * u}px 0 ${tinta}` : `0 ${24 * u}px ${60 * u}px rgba(0,0,0,${0.12 + bay * 0.25})`,
  };
}

export const teksKapital = (g: Gaya, s: string) => (g.kapital ? s.toLocaleUpperCase('id-ID') : s);

/** Warna teks paling terbaca di atas `bg` dari keluarga warna gaya. */
export function tintaDi(bg: string, g: Gaya) {
  const cand = [g.tinta, g.latar, '#141414', '#ffffff'];
  return cand.reduce((b, x) => (Math.abs(terang(x) - terang(bg)) > Math.abs(terang(b) - terang(bg)) + 0.08 ? x : b), cand[0]);
}

/** Kata kunci raksasa bergaris (outline) melayang di belakang teks: lapisan kedalaman ala editorial. */
export const KataRaksasa: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, g, u, F, W, H, tegak } = c;
  const k = a.layar.find((x) => x.tekan) ?? a.layar[a.layar.length - 1];
  if (!k) return null;
  const p = maju(F, k.f0, 22, easeOut);
  const geser = (F - a.mulai) * 1.2 * u;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: tegak ? H * 0.58 : H * 0.52, overflow: 'visible', whiteSpace: 'nowrap', pointerEvents: 'none',
      fontFamily: ff(g.font), fontWeight: 900, fontSize: (tegak ? 300 : 360) * u, lineHeight: 1, color: 'transparent',
      WebkitTextStroke: `${3 * u}px ${g.aksen}`, opacity: 0.55 * p, transform: `translateX(${W * 0.45 - geser - (1 - p) * 200 * u}px)` }}>
      {teksKapital(g, k.w.replace(/[^\p{L}\p{N}%]/gu, ''))}
    </div>
  );
};

export function terangAtauGelap(hex: string) {
  const h = hex.replace('#', '');
  const v = parseInt(h.slice(0, 2), 16) * 0.3 + parseInt(h.slice(2, 4), 16) * 0.59 + parseInt(h.slice(4, 6), 16) * 0.11;
  return v > 140 ? -1 : 1;
}

// ------------------------------------------------------------------ tipografi kinetik
export const Kinetik: React.FC<{ c: Ctx; kata: KataWaktu[]; ukuran: number; warna?: string; rata?: 'left' | 'center'; bobot?: number; font?: string; lebar?: number }> = ({
  c, kata, ukuran, warna, rata = 'left', bobot, font, lebar,
}) => {
  const { g, F, u } = c;
  const tinta = warna ?? g.tinta;
  return (
    <div style={{
      display: 'flex', flexWrap: 'wrap', justifyContent: rata === 'center' ? 'center' : 'flex-start', maxWidth: lebar,
      fontFamily: ff(font ?? g.font), fontWeight: bobot ?? g.bobot, fontSize: ukuran, lineHeight: 1.08, letterSpacing: `${-0.02 * ukuran}px`, color: tinta,
      columnGap: ukuran * 0.26, rowGap: ukuran * 0.08,
    }}>
      {kata.map((k, i) => {
        const p = pegas(F, k.f0, g.tempo);
        const muncul = F >= k.f0 - 1;
        const sorot = k.tekan ? maju(F, k.f0 + 3, 10) : 0;
        const teks = teksKapital(g, k.w);
        return (
          <span key={i} style={{ position: 'relative', display: 'inline-block', overflow: 'hidden', paddingBottom: ukuran * 0.08, paddingTop: ukuran * 0.02 }}>
            {k.tekan && (
              <span style={{
                position: 'absolute', left: -ukuran * 0.08, right: -ukuran * 0.08, top: '18%', bottom: '8%', background: g.aksen,
                borderRadius: g.sudut * u * 0.35, transform: `scaleX(${sorot})`, transformOrigin: 'left center',
              }} />
            )}
            <span style={{
              position: 'relative', display: 'inline-block', opacity: muncul ? 1 : 0,
              transform: `translateY(${(1 - p) * 105}%) rotate(${(1 - p) * 4}deg)`,
              color: k.tekan ? kontras(g.aksen, g.tinta) : tinta,
            }}>{teks}</span>
          </span>
        );
      })}
    </div>
  );
};

export const Label: React.FC<{ c: Ctx; teks: string; mulai: number }> = ({ c, teks, mulai }) => {
  const { g, u, F } = c;
  const p = pegas(F, mulai, g.tempo);
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 12 * u, padding: `${10 * u}px ${22 * u}px`, borderRadius: 999,
      background: g.aksen2, color: kontras(g.aksen2), fontFamily: ff(g.fontIsi), fontWeight: 700, fontSize: 30 * u, letterSpacing: 2 * u,
      transform: `scale(${p}) rotate(${(1 - p) * -8}deg)`, transformOrigin: 'left center', textTransform: 'uppercase',
      border: g.garis > 0 ? `${g.garis * u * 0.6}px solid ${g.tinta}` : 'none',
    }}>
      <span style={{ width: 12 * u, height: 12 * u, borderRadius: 99, background: kontras(g.aksen2) }} />{teks}
    </div>
  );
};

export const Sub: React.FC<{ c: Ctx; teks?: string; mulai: number; ukuran?: number; rata?: 'left' | 'center' }> = ({ c, teks, mulai, ukuran, rata = 'left' }) => {
  if (!teks) return null;
  const { g, u, F } = c;
  const p = maju(F, mulai, 14);
  return (
    <div style={{
      fontFamily: ff(g.fontIsi), fontWeight: 500, fontSize: (ukuran ?? 38) * u, color: nada(g.tinta, 0.25), lineHeight: 1.3,
      opacity: p, transform: `translateY(${(1 - p) * 30 * u}px)`, textAlign: rata, maxWidth: 1400 * u,
    }}>{teks}</div>
  );
};

export function waktuAwal(a: Adegan, cadangan: number) {
  return a.layar.length ? a.layar[0].f0 : cadangan;
}

