import { SpringConfig } from 'remotion';
import timeline from './timeline.generated.json';

// Gaya dipilih per proyek lewat manifest.json -> style.look (diteruskan sync_timeline.py ke timeline.look).
//  - blueprint: "Blueprint teknis" (proyek Pak Darto) — biru cetak biru + grid, garis putih, aksen kuning.
//  - kraft:     "Kraft & CMYK" (proyek percetakan kemasan) — kertas kraft, tinta hitam, aksen C/M/Y.
//  - clean:     Clean Modern Dark (bawaan lama) — bg #0B0F19/#131A2A, aksen #38BDF8/#F59E0B, font Inter.
export type Look = 'blueprint' | 'kraft' | 'clean' | 'era';

const springs = {
  snappy: { mass: 0.8, damping: 14, stiffness: 180 } satisfies Partial<SpringConfig>,
  smooth: { mass: 1.0, damping: 18, stiffness: 120 } satisfies Partial<SpringConfig>,
  bouncy: { mass: 0.7, damping: 10, stiffness: 200 } satisfies Partial<SpringConfig>,
};

const MONO = '"JetBrains Mono", "DejaVu Sans Mono", monospace';
const POPPINS = '"Poppins", "Inter", sans-serif';

const THEMES = {
  blueprint: {
    colors: {
      bgPrimary: '#0B3D91', bgSecondary: '#124AA6', grid: '#1E5BB8',
      surfaceGlass: 'rgba(6, 30, 75, 0.72)', surfaceBorder: 'rgba(255, 255, 255, 0.22)',
      textPrimary: '#FFFFFF', textSecondary: 'rgba(255,255,255,0.72)',
      accentPrimary: '#FFFFFF', accentHighlight: '#F2C14E',
    },
    typography: { fontHeading: MONO, fontBody: MONO, fontMono: MONO },
  },
  kraft: {
    colors: {
      bgPrimary: '#C8A27A', bgSecondary: '#B48C62', grid: '#A57E55',
      surfaceGlass: 'rgba(27, 27, 27, 0.78)', surfaceBorder: 'rgba(255, 255, 255, 0.18)',
      textPrimary: '#FFFFFF', textSecondary: 'rgba(255,255,255,0.75)',
      accentPrimary: '#1B1B1B', accentHighlight: '#FFE600',
    },
    typography: { fontHeading: POPPINS, fontBody: POPPINS, fontMono: MONO },
  },
  era: {
    // "Evolusi per Era" (proyek Evolusi HP) — palet per adegan ada di src/era/EraScene.tsx (ERA)
    colors: {
      bgPrimary: '#0B0F17', bgSecondary: '#141C2B', grid: '#1C2438',
      surfaceGlass: 'rgba(15, 23, 42, 0.72)', surfaceBorder: 'rgba(255, 255, 255, 0.14)',
      textPrimary: '#F8FAFC', textSecondary: 'rgba(248,250,252,0.72)',
      accentPrimary: '#38BDF8', accentHighlight: '#F59E0B',
    },
    typography: { fontHeading: '"Inter", sans-serif', fontBody: '"Inter", sans-serif', fontMono: MONO },
  },
  clean: {
    colors: {
      bgPrimary: '#0B0F19', bgSecondary: '#131A2A', grid: '#1C2438',
      surfaceGlass: 'rgba(15, 23, 42, 0.72)', surfaceBorder: 'rgba(255, 255, 255, 0.14)',
      textPrimary: '#F8FAFC', textSecondary: 'rgba(248,250,252,0.72)',
      accentPrimary: '#38BDF8', accentHighlight: '#F59E0B',
    },
    typography: { fontHeading: '"Inter", sans-serif', fontBody: '"Inter", sans-serif', fontMono: MONO },
  },
};

const look = ((timeline as { look?: string }).look ?? 'blueprint') as Look;
const active = THEMES[look] ?? THEMES.blueprint;

export const theme = {
  look,
  colors: active.colors,
  typography: active.typography,
  springs,
};

// Palet CMYK untuk gaya kraft
export const CMYK = { c: '#00AEEF', m: '#EC008C', y: '#FFE600', k: '#1B1B1B', kraft: '#C8A27A', paper: '#FBF8F1' };
