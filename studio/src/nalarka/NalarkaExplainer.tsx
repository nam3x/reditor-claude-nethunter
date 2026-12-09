import React, { useMemo } from 'react';
import {
  AbsoluteFill, Img, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig,
} from 'remotion';
import data from './aktif.json';
import { Karakter, KARAKTER_BAWAAN } from './Karakter';
import { LAMA_TRANSISI, acak, clamp, easeInOut, easeOut, kontras, maju, nada, pegas, terang } from './gerak';
import type { Adegan, AdeganKarakter, Aktif, Gaya, KataWaktu } from './tipe';

/**
 * Nalarka Explainer — motion graphic explainer ≤60 detik yang durasinya mengikuti voiceover
 * (skill motion-graphics-by-nalarka). Data: src/nalarka/aktif.json dari `reditor nalarka bangun <slug>`.
 * Gaya (palet, font, garis, bayangan, tekstur, tempo) diambil dari video/gambar referensi; karakter dari gambar referensi.
 * Video ini bisu: audio (VO mulai detik ke-1, musik ducking, SFX transisi) dicampur `reditor nalarka render`.
 */

const D = data as unknown as Aktif;
export const NALARKA_TOTAL = Math.max(1, D.totalFrames || 1);
export const NALARKA_W = D.width || 1920;
export const NALARKA_H = D.height || 1080;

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
function muatFont() {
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

const ff = (n: string) => `"${n}", "Poppins", "Inter", system-ui, sans-serif`;

// ------------------------------------------------------------------ util tata letak
type Ctx = { g: Gaya; u: number; tegak: boolean; W: number; H: number; f: number; F: number; a: Adegan };

function panelGaya(c: Ctx, isi: string, tinta = c.g.tinta): React.CSSProperties {
  const { g, u } = c;
  const bay = g.bayangan;
  return {
    background: isi,
    borderRadius: g.sudut * u,
    border: g.garis > 0 ? `${g.garis * u}px solid ${tinta}` : 'none',
    boxShadow: bay <= 0 ? 'none' : g.bayanganKeras ? `${12 * u * bay + 4 * u}px ${12 * u * bay + 4 * u}px 0 ${tinta}` : `0 ${24 * u}px ${60 * u}px rgba(0,0,0,${0.12 + bay * 0.25})`,
  };
}

const teksKapital = (g: Gaya, s: string) => (g.kapital ? s.toLocaleUpperCase('id-ID') : s);

/** Warna teks paling terbaca di atas `bg` dari keluarga warna gaya. */
function tintaDi(bg: string, g: Gaya) {
  const cand = [g.tinta, g.latar, '#141414', '#ffffff'];
  return cand.reduce((b, x) => (Math.abs(terang(x) - terang(bg)) > Math.abs(terang(b) - terang(bg)) + 0.08 ? x : b), cand[0]);
}

/** Kata kunci raksasa bergaris (outline) melayang di belakang teks: lapisan kedalaman ala editorial. */
const KataRaksasa: React.FC<{ c: Ctx }> = ({ c }) => {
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

// ------------------------------------------------------------------ latar & tekstur
const Latar: React.FC<{ c: Ctx; warna: string }> = ({ c, warna }) => {
  const { g, W, H, F, u } = c;
  const orn = g.ornamen;
  const bentuk = useMemo(
    () => Array.from({ length: 6 }, (_, i) => ({
      x: acak(i * 3 + 1) * W, y: acak(i * 7 + 2) * H, s: (120 + acak(i * 11) * 260) * u, jenis: i % 3, rot: acak(i * 5) * 90,
    })),
    [W, H, u],
  );
  return (
    <AbsoluteFill style={{ background: warna }}>
      {orn === 'bentuk' &&
        bentuk.map((b, i) => {
          const dx = Math.sin((F + i * 40) / 90) * 30 * u;
          const dy = Math.cos((F + i * 25) / 110) * 24 * u;
          const col = i % 2 ? nada(warna, terangAtauGelap(warna) * 0.07) : c.g.aksen;
          return (
            <div key={i} style={{
              position: 'absolute', left: b.x + dx - b.s / 2, top: b.y + dy - b.s / 2, width: b.s, height: b.jenis === 2 ? b.s * 0.45 : b.s,
              borderRadius: b.jenis === 0 ? '50%' : b.jenis === 1 ? b.s * 0.22 : b.s, background: col, opacity: i % 2 ? 0.9 : 0.12,
              transform: `rotate(${b.rot + F * 0.05 * (i % 2 ? 1 : -1)}deg)`,
            }} />
          );
        })}
      {orn === 'grid' && (
        <AbsoluteFill style={{
          backgroundImage: `linear-gradient(${nada(warna, -0.08)} ${1.5 * u}px, transparent ${1.5 * u}px), linear-gradient(90deg, ${nada(warna, -0.08)} ${1.5 * u}px, transparent ${1.5 * u}px)`,
          backgroundSize: `${80 * u}px ${80 * u}px`, backgroundPosition: `${(F * 0.4) % (80 * u)}px 0`,
        }} />
      )}
      {orn === 'titik' && (
        <AbsoluteFill style={{ backgroundImage: `radial-gradient(${nada(warna, -0.14)} ${3 * u}px, transparent ${3.5 * u}px)`, backgroundSize: `${46 * u}px ${46 * u}px` }} />
      )}
    </AbsoluteFill>
  );
};

function terangAtauGelap(hex: string) {
  const h = hex.replace('#', '');
  const v = parseInt(h.slice(0, 2), 16) * 0.3 + parseInt(h.slice(2, 4), 16) * 0.59 + parseInt(h.slice(4, 6), 16) * 0.11;
  return v > 140 ? -1 : 1;
}

const Tekstur: React.FC<{ g: Gaya; F: number; W: number; H: number }> = ({ g, F, W, H }) => {
  if (g.tekstur === 'none') return null;
  if (g.tekstur === 'garis') {
    return <AbsoluteFill style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.06) 0 2px, transparent 2px 5px)', pointerEvents: 'none' }} />;
  }
  if (g.tekstur === 'titik') {
    return <AbsoluteFill style={{ backgroundImage: 'radial-gradient(rgba(0,0,0,0.07) 1px, transparent 1.4px)', backgroundSize: '7px 7px', mixBlendMode: 'multiply' }} />;
  }
  const kertas = g.tekstur === 'kertas';
  const seed = kertas ? 3 : Math.floor(F / 2) % 9;
  return (
    <AbsoluteFill style={{ mixBlendMode: 'multiply', opacity: kertas ? 0.35 : 0.22, pointerEvents: 'none' }}>
      <svg width={W} height={H}>
        <filter id={`tx${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency={kertas ? 0.012 : 0.85} numOctaves={kertas ? 4 : 2} seed={seed} />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer><feFuncA type="linear" slope={kertas ? 0.5 : 0.55} /></feComponentTransfer>
        </filter>
        <rect width={W} height={H} filter={`url(#tx${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ tipografi kinetik
const Kinetik: React.FC<{ c: Ctx; kata: KataWaktu[]; ukuran: number; warna?: string; rata?: 'left' | 'center'; bobot?: number; font?: string; lebar?: number }> = ({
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

const Label: React.FC<{ c: Ctx; teks: string; mulai: number }> = ({ c, teks, mulai }) => {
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

const Sub: React.FC<{ c: Ctx; teks?: string; mulai: number; ukuran?: number; rata?: 'left' | 'center' }> = ({ c, teks, mulai, ukuran, rata = 'left' }) => {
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

function waktuAwal(a: Adegan, cadangan: number) {
  return a.layar.length ? a.layar[0].f0 : cadangan;
}

// ------------------------------------------------------------------ karakter di adegan
const LapisanKarakter: React.FC<{ c: Ctx; daftar: AdeganKarakter[]; besar?: boolean }> = ({ c, daftar, besar }) => {
  const { g, u, F, f, a, tegak, W, H } = c;
  return (
    <>
      {daftar.map((k, i) => {
        const spec = D.karakter[k.id] ?? KARAKTER_BAWAAN;
        const tinggi = (tegak ? H * (besar ? 0.62 : 0.46) : H * (besar ? 0.95 : 0.82)) * (k.skala ?? 1);
        const lebar = tinggi / 2;
        const pos = k.posisi ?? (i === 0 ? 'kanan' : 'kiri');
        const x = pos === 'tengah' ? W / 2 - lebar / 2 : pos === 'kiri' ? (tegak ? W * 0.06 : W * 0.06) : W - lebar - (tegak ? W * 0.06 : W * 0.06);
        const masuk = pegas(f, 2 + i * 4, g.tempo);
        const dari = pos === 'kiri' ? -1 : pos === 'kanan' ? 1 : 0;
        const squash = 1 + (1 - Math.min(1, masuk)) * 0.25 - Math.max(0, masuk - 1) * 0.6;
        const buka = k.bicara ? D.mulut[F] ?? 0 : 0;
        const ganti = k.gantiDi !== undefined ? k.gantiDi - a.mulai : Math.round((a.selesai - a.mulai) * 0.5);
        return (
          <div key={i} style={{
            position: 'absolute', left: x, top: tegak ? H - tinggi - H * 0.02 : H - tinggi - H * 0.01, width: lebar, height: tinggi,
            transform: `translateX(${(1 - Math.min(1, masuk)) * dari * 40 * u}%) translateY(${(1 - Math.min(1, masuk)) * (dari ? 0 : 30)}%) scale(${2 - squash}, ${squash})`,
            transformOrigin: 'bottom center', opacity: Math.min(1, masuk * 2),
          }}>
            <Karakter spec={spec} idk={`${a.id}-${k.id}-${i}`} t={F} pose={k.pose} poseAkhir={k.poseAkhir} gantiF={ganti}
              ekspresi={k.ekspresi} buka={buka} hadap={k.hadap ?? (pos === 'kanan' ? -1 : 1)} />
          </div>
        );
      })}
    </>
  );
};

// ------------------------------------------------------------------ jenis adegan
const AdeganIsi: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, g, u, tegak, W, H, F } = c;
  const ada = a.karakter && a.karakter.length > 0;
  const sisiKar = ada ? a.karakter![0].posisi ?? 'kanan' : 'kanan';
  // area teks menghindari karakter
  const areaTeks: React.CSSProperties = tegak
    ? { position: 'absolute', left: W * 0.08, right: W * 0.08, top: H * 0.1, height: ada ? H * 0.42 : H * 0.8, display: 'flex', flexDirection: 'column', justifyContent: ada ? 'flex-start' : 'center', gap: 28 * u }
    : {
        position: 'absolute', top: H * 0.12, bottom: H * 0.12, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 28 * u,
        left: ada && sisiKar === 'kiri' ? W * 0.42 : W * 0.08, right: ada && sisiKar !== 'kiri' ? W * 0.4 : W * 0.08,
      };
  const t0 = waktuAwal(a, a.mulai + 4);
  const besarJudul = (tegak ? 118 : 128) * u;

  switch (a.jenis) {
    case 'judul':
    case 'penutup': {
      const garis = maju(F, t0 + 6, 18, easeInOut);
      return (
        <>
          <div style={{ ...areaTeks, alignItems: ada ? 'flex-start' : 'center', textAlign: ada ? 'left' : 'center' }}>
            {a.label && <Label c={c} teks={a.label} mulai={a.mulai + 2} />}
            <Kinetik c={c} kata={a.layar} ukuran={besarJudul * (a.jenis === 'penutup' ? 0.85 : 1)} rata={ada ? 'left' : 'center'} lebar={ada ? undefined : W * 0.84} />
            <div style={{ height: 14 * u, width: 360 * u * garis, background: g.aksen, borderRadius: 99, border: g.garis > 0 ? `${g.garis * u * 0.5}px solid ${g.tinta}` : 'none' }} />
            <Sub c={c} teks={a.sub} mulai={t0 + 12} rata={ada ? 'left' : 'center'} />
          </div>
          {ada && <LapisanKarakter c={c} daftar={a.karakter!} besar />}
        </>
      );
    }
    case 'angka': {
      const target = parseFloat((a.angka ?? '0').replace(/\./g, '').replace(',', '.')) || 0;
      const desimal = (a.angka ?? '').includes(',') ? (a.angka!.split(',')[1] ?? '').length : 0;
      const p = maju(F, t0, 26, easeOut);
      const nilai = (target * p).toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });
      const cincin = maju(F, t0, 30, easeInOut);
      const R = (tegak ? 300 : 260) * u;
      const pop = pegas(F, a.mulai + 2, g.tempo);
      return (
        <>
          <div style={{ ...areaTeks, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
            <div style={{ position: 'relative', width: R * 2, height: R * 2, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${pop})` }}>
              <svg width={R * 2} height={R * 2} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
                <circle cx={R} cy={R} r={R - 20 * u} fill={g.latar2} stroke={nada(g.latar2, -0.1)} strokeWidth={22 * u} />
                <circle cx={R} cy={R} r={R - 20 * u} fill="none" stroke={g.aksen} strokeWidth={22 * u} strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * (R - 20 * u)} strokeDashoffset={2 * Math.PI * (R - 20 * u) * (1 - cincin)} />
              </svg>
              <div style={{ position: 'relative', fontFamily: ff(g.font), fontWeight: 800, color: tintaDi(g.latar2, g), lineHeight: 0.9 }}>
                <div style={{ fontSize: R * 0.62 * (nilai.length > 5 ? 5 / nilai.length : 1), letterSpacing: -4 * u }}>{nilai}</div>
                {a.satuan && <div style={{ fontSize: 44 * u, fontWeight: 700, marginTop: 12 * u, color: tintaDi(g.latar2, g), opacity: 0.8 }}>{teksKapital(g, a.satuan)}</div>}
              </div>
            </div>
            <Kinetik c={c} kata={a.layar} ukuran={58 * u} rata="center" lebar={W * 0.8} />
          </div>
          {ada && <LapisanKarakter c={c} daftar={a.karakter!} />}
        </>
      );
    }
    case 'daftar': {
      const items = a.daftar ?? [];
      return (
        <>
          <div style={areaTeks}>
            {a.label && <Label c={c} teks={a.label} mulai={a.mulai + 2} />}
            <Kinetik c={c} kata={a.layar} ukuran={78 * u} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 * u, marginTop: 10 * u }}>
              {items.map((it, i) => {
                const p = pegas(F, it.f, g.tempo);
                const cek = maju(F, it.f + 5, 10);
                return (
                  <div key={i} style={{ ...panelGaya(c, g.latar2), display: 'flex', alignItems: 'center', gap: 24 * u, padding: `${20 * u}px ${30 * u}px`,
                    transform: `translateX(${(1 - p) * -60 * u}px) scale(${0.9 + p * 0.1})`, opacity: Math.min(1, p * 1.5), transformOrigin: 'left center' }}>
                    <svg width={54 * u} height={54 * u} viewBox="0 0 54 54">
                      <circle cx={27} cy={27} r={24} fill={g.aksen} stroke={g.tinta} strokeWidth={g.garis > 0 ? 3 : 0} />
                      <path d="M15 28 l8 8 l16 -18" fill="none" stroke={kontras(g.aksen)} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"
                        strokeDasharray={40} strokeDashoffset={40 * (1 - cek)} />
                    </svg>
                    <span style={{ fontFamily: ff(g.fontIsi), fontWeight: 700, fontSize: 46 * u, color: tintaDi(g.latar2, g) }}>{it.teks}</span>
                  </div>
                );
              })}
            </div>
          </div>
          {ada && <LapisanKarakter c={c} daftar={a.karakter!} />}
        </>
      );
    }
    case 'banding': {
      const b = a.banding ?? { kiri: '', kanan: '', f: t0 };
      const pk = pegas(F, b.f, g.tempo);
      const pn = pegas(F, b.f + 6, g.tempo);
      const vs = pegas(F, b.f + 12, g.tempo);
      const panel = (teks: string, sub: string | undefined, warna: string, p: number, dari: number) => (
        <div style={{ ...panelGaya(c, warna), flex: 1, padding: 40 * u, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 * u,
          transform: `translate${tegak ? 'Y' : 'X'}(${(1 - p) * dari * 120 * u}px) rotate(${(1 - p) * dari * 4}deg)`, opacity: Math.min(1, p * 1.4), minHeight: (tegak ? 380 : 460) * u }}>
          <div style={{ fontFamily: ff(g.font), fontWeight: g.bobot, fontSize: 70 * u, color: tintaDi(warna, g), lineHeight: 1.05 }}>{teksKapital(g, teks)}</div>
          {sub && <div style={{ fontFamily: ff(g.fontIsi), fontWeight: 500, fontSize: 36 * u, color: tintaDi(warna, g), opacity: 0.8 }}>{sub}</div>}
        </div>
      );
      return (
        <div style={{ position: 'absolute', inset: 0, padding: `${H * 0.1}px ${W * 0.07}px`, display: 'flex', flexDirection: 'column', gap: 30 * u }}>
          <Kinetik c={c} kata={a.layar} ukuran={70 * u} rata="center" lebar={W * 0.86} />
          <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: tegak ? 'column' : 'row', gap: 50 * u, alignItems: 'stretch', justifyContent: 'center' }}>
            {panel(b.kiri, b.kiriSub, g.latar2, pk, -1)}
            {panel(b.kanan, b.kananSub, g.aksen, pn, 1)}
            <div style={{ position: 'absolute', left: '50%', top: '50%', width: 130 * u, height: 130 * u, marginLeft: -65 * u, marginTop: -65 * u, borderRadius: 99,
              background: g.tinta, color: g.latar, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: ff(g.font), fontWeight: 800,
              fontSize: 54 * u, transform: `scale(${vs}) rotate(${(1 - vs) * 90}deg)` }}>VS</div>
          </div>
        </div>
      );
    }
    case 'karakter': {
      const k = a.karakter?.[0];
      const pos = k?.posisi ?? 'kiri';
      const pop = pegas(F, t0 - 2, g.tempo);
      const bubble: React.CSSProperties = tegak
        ? { position: 'absolute', left: W * 0.07, right: W * 0.07, top: H * 0.12 }
        : { position: 'absolute', top: H * 0.16, [pos === 'kiri' ? 'left' : 'right']: W * 0.36, [pos === 'kiri' ? 'right' : 'left']: W * 0.07 };
      return (
        <>
          <div style={{ ...bubble, ...panelGaya(c, g.latar2), padding: 48 * u, transform: `scale(${pop})`, transformOrigin: tegak ? 'bottom center' : pos === 'kiri' ? 'bottom left' : 'bottom right' }}>
            {a.label && <div style={{ marginBottom: 18 * u }}><Label c={c} teks={a.label} mulai={a.mulai + 2} /></div>}
            <Kinetik c={c} kata={a.layar} ukuran={(tegak ? 70 : 66) * u} warna={tintaDi(g.latar2, g)} />
            <div style={{ position: 'absolute', bottom: -34 * u, [tegak ? 'left' : pos === 'kiri' ? 'left' : 'right']: tegak ? '50%' : 70 * u, width: 0, height: 0,
              borderLeft: `${30 * u}px solid transparent`, borderRight: `${30 * u}px solid transparent`, borderTop: `${36 * u}px solid ${g.garis > 0 ? g.tinta : g.latar2}` }} />
          </div>
          {a.karakter && <LapisanKarakter c={c} daftar={a.karakter} besar />}
        </>
      );
    }
    case 'gambar': {
      const gb = a.gambar ?? [];
      const lokal = F - a.mulai;
      const dur = a.selesai - a.mulai;
      return (
        <>
          <div style={{ position: 'absolute', ...(tegak ? { left: W * 0.08, right: W * 0.08, top: H * 0.1, height: H * 0.5 } : { left: W * 0.05, width: W * 0.5, top: H * 0.12, bottom: H * 0.12 }) }}>
            {gb.map((src, i) => {
              const p = pegas(F, a.mulai + 3 + i * 8, g.tempo);
              const buka = maju(F, a.mulai + 2 + i * 8, 18, easeInOut);
              const zoom = interpolate(lokal, [0, dur], [1.12, 1.0], clamp);
              const n = gb.length;
              const geser = n > 1 ? (i - (n - 1) / 2) * 7 : 0;
              return (
                <div key={i} style={{ position: 'absolute', inset: n > 1 ? `${6 + i * 4}% ${10 - i * 3}% ${6 + (n - i) * 3}% ${4 + i * 5}%` : 0,
                  ...panelGaya(c, g.latar2), overflow: 'hidden', transform: `rotate(${geser * (1 - p * 0.5)}deg) scale(${0.85 + p * 0.15})`,
                  clipPath: `inset(${(1 - buka) * 50}% ${(1 - buka) * 50}% round ${g.sudut * u}px)` }}>
                  <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom}) translateX(${(lokal / dur) * -2}%)` }} />
                </div>
              );
            })}
          </div>
          <div style={{ position: 'absolute', display: 'flex', flexDirection: 'column', gap: 20 * u, ...(tegak ? { left: W * 0.08, right: W * 0.08, top: H * 0.64 } : { left: W * 0.6, right: W * 0.06, top: H * 0.2, bottom: H * 0.2, justifyContent: 'center' }) }}>
            {a.label && <Label c={c} teks={a.label} mulai={a.mulai + 2} />}
            <Kinetik c={c} kata={a.layar} ukuran={(tegak ? 72 : 76) * u} />
            <Sub c={c} teks={a.sub} mulai={t0 + 10} ukuran={34} />
          </div>
        </>
      );
    }
    case 'diagram': {
      const sim = a.simpul ?? [];
      const n = Math.max(1, sim.length);
      return (
        <>
          <div style={areaTeks}>
            <Kinetik c={c} kata={a.layar} ukuran={72 * u} rata={tegak ? 'left' : 'left'} />
            <div style={{ display: 'flex', flexDirection: tegak || ada ? 'column' : 'row', alignItems: tegak || ada ? 'flex-start' : 'center', gap: 0, marginTop: 20 * u }}>
              {sim.map((s, i) => {
                const p = pegas(F, s.f, g.tempo);
                const panah = i < n - 1 ? maju(F, s.f + 8, 12, easeInOut) : 0;
                const vertikal = tegak || ada;
                return (
                  <React.Fragment key={i}>
                    <div style={{ ...panelGaya(c, i === n - 1 ? g.aksen : g.latar2), padding: `${22 * u}px ${30 * u}px`, transform: `scale(${p})`, minWidth: 200 * u,
                      fontFamily: ff(g.fontIsi), fontWeight: 700, fontSize: 40 * u, color: tintaDi(i === n - 1 ? g.aksen : g.latar2, g), textAlign: 'center' }}>{s.teks}</div>
                    {i < n - 1 && (
                      <svg width={vertikal ? 60 * u : 110 * u} height={vertikal ? 70 * u : 60 * u} style={{ marginLeft: vertikal ? 40 * u : 0 }}>
                        {vertikal ? (
                          <path d={`M ${30 * u} ${6 * u} L ${30 * u} ${58 * u} M ${18 * u} ${46 * u} L ${30 * u} ${60 * u} L ${42 * u} ${46 * u}`} stroke={g.tinta} strokeWidth={6 * u} fill="none" strokeLinecap="round" strokeLinejoin="round"
                            strokeDasharray={120 * u} strokeDashoffset={120 * u * (1 - panah)} />
                        ) : (
                          <path d={`M ${8 * u} ${30 * u} L ${98 * u} ${30 * u} M ${84 * u} ${18 * u} L ${100 * u} ${30 * u} L ${84 * u} ${42 * u}`} stroke={g.tinta} strokeWidth={6 * u} fill="none" strokeLinecap="round" strokeLinejoin="round"
                            strokeDasharray={160 * u} strokeDashoffset={160 * u * (1 - panah)} />
                        )}
                      </svg>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
          {ada && <LapisanKarakter c={c} daftar={a.karakter!} />}
        </>
      );
    }
    case 'kutipan': {
      const q = pegas(F, a.mulai + 2, g.tempo);
      return (
        <>
          <div style={areaTeks}>
            <div style={{ fontFamily: ff(g.font), fontWeight: 900, fontSize: 260 * u, lineHeight: 0.6, color: g.aksen, transform: `scale(${q}) rotate(${(1 - q) * -20}deg)`, transformOrigin: 'left bottom', height: 120 * u }}>“</div>
            <Kinetik c={c} kata={a.layar} ukuran={74 * u} bobot={Math.min(g.bobot, 700)} />
            <Sub c={c} teks={a.sub} mulai={t0 + 12} />
          </div>
          {ada && <LapisanKarakter c={c} daftar={a.karakter!} />}
        </>
      );
    }
    default: {
      // 'kata'
      return (
        <>
          {!ada && <KataRaksasa c={c} />}
          <div style={areaTeks}>
            {a.label && <Label c={c} teks={a.label} mulai={a.mulai + 2} />}
            <Kinetik c={c} kata={a.layar} ukuran={(tegak ? 96 : 104) * u} />
            <Sub c={c} teks={a.sub} mulai={t0 + 12} />
          </div>
          {ada && <LapisanKarakter c={c} daftar={a.karakter!} />}
        </>
      );
    }
  }
};

// ------------------------------------------------------------------ transisi
const BungkusAdegan: React.FC<{ a: Adegan; i: number; ov: number; children: React.ReactNode; W: number; H: number; g: Gaya }> = ({ a, i, ov, children, W, H, g }) => {
  const f = useCurrentFrame(); // lokal: 0 = a.mulai - ov
  const lokal = f - ov;
  const dorong = interpolate(lokal, [0, a.selesai - a.mulai], [1, 1.035], clamp); // gerak kamera halus
  let style: React.CSSProperties = {};
  let lapis: React.ReactNode = null;
  const T = ov * 2;
  const p = i === 0 || a.transisi === 'potong' ? 1 : maju(f, 0, T, easeInOut);
  const diag = Math.hypot(W, H);
  switch (i === 0 ? 'potong' : a.transisi) {
    case 'mask':
      style = { clipPath: `circle(${p * 75}% at 50% 50%)` };
      break;
    case 'skala':
      style = { opacity: Math.min(1, p * 1.6), transform: `scale(${1.18 - p * 0.18})` };
      break;
    case 'whip': {
      const q = maju(f, 0, T, easeOut);
      const blur = (1 - q) * 60;
      style = { transform: `translateX(${(1 - q) * 100}%)`, filter: blur > 0.5 ? `url(#whip-${a.id})` : undefined };
      lapis = (
        <svg width={0} height={0} style={{ position: 'absolute' }}>
          <filter id={`whip-${a.id}`} x="-20%" y="0" width="140%" height="100%"><feGaussianBlur stdDeviation={`${blur} 0`} /></filter>
        </svg>
      );
      break;
    }
    case 'geser':
      style = { transform: `translateY(${(1 - p) * 100}%)` };
      break;
    case 'wipe': {
      style = { clipPath: `inset(0 0 0 ${(1 - p) * 100}%)` };
      lapis = p < 1 ? <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${(1 - p) * 100}%`, width: 0.03 * W, marginLeft: -0.015 * W, background: g.aksen, zIndex: 5 }} /> : null;
      break;
    }
    case 'bentuk': {
      if (f < ov) {
        const r = maju(f, 0, ov, easeInOut) * diag * 0.6;
        return (
          <AbsoluteFill>
            <div style={{ position: 'absolute', left: W / 2 - r, top: H / 2 - r, width: r * 2, height: r * 2, borderRadius: '50%', background: g.aksen }} />
          </AbsoluteFill>
        );
      }
      const q = maju(f, ov, ov, easeInOut);
      return (
        <AbsoluteFill style={{ background: g.aksen }}>
          <AbsoluteFill style={{ clipPath: `circle(${q * 75}% at 50% 50%)` }}>
            <AbsoluteFill style={{ transform: `scale(${dorong})` }}>{children}</AbsoluteFill>
          </AbsoluteFill>
        </AbsoluteFill>
      );
    }
    default:
      break;
  }
  return (
    <AbsoluteFill>
      {lapis}
      <AbsoluteFill style={style}>
        <AbsoluteFill style={{ transform: `scale(${dorong})` }}>{children}</AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Gaya per adegan: latar bergantian (latarAlt) / latar khusus; tinta & panel disesuaikan agar tetap terbaca. */
function gayaAdegan(a: Adegan, i: number): Gaya {
  const g = D.gaya;
  const bg = a.latar ?? (g.latarAlt && i % 2 === 1 ? g.latarAlt : g.latar);
  if (bg === g.latar) return g;
  const beda = (x: string, y: string) => Math.abs(terang(x) - terang(y));
  const tinta = beda(g.tinta, bg) > 0.35 ? g.tinta : beda(g.latar, bg) > 0.35 ? g.latar : kontras(bg);
  const latar2 = beda(g.latar2, bg) > 0.08 && beda(g.latar2, tinta) > 0.3 ? g.latar2 : nada(bg, terang(bg) > 0.5 ? -0.07 : 0.12);
  return { ...g, latar: bg, tinta, latar2 };
}

const AdeganRender: React.FC<{ a: Adegan; F0: number; i: number }> = ({ a, F0, i }) => {
  const fl = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const F = F0 + fl;
  const g = gayaAdegan(a, i);
  const u = Math.min(W, H) / 1080;
  const c: Ctx = { g, u, tegak: H > W, W, H, f: F - a.mulai, F, a };
  return (
    <AbsoluteFill>
      <Latar c={c} warna={a.latar ?? g.latar} />
      <AdeganIsi c={c} />
      {a.sumber && (
        <div style={{ position: 'absolute', left: 30 * u, bottom: 24 * u, fontFamily: ff(g.fontIsi), fontSize: 22 * u, color: nada(a.latar ?? g.latar, terangAtauGelap(a.latar ?? g.latar) * 0.55), opacity: maju(F, a.mulai + 8, 10) }}>
          Sumber: {a.sumber}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const NalarkaExplainer: React.FC = () => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const g = D.gaya;
  const ov = LAMA_TRANSISI[g.tempo] ?? 12;
  return (
    <AbsoluteFill style={{ background: g.latar }}>
      {D.adegan.map((a, i) => {
        const pakaiOv = i > 0 && a.transisi !== 'potong' ? ov : 0;
        const dari = Math.max(0, a.mulai - pakaiOv);
        const lama = Math.max(1, a.selesai - dari);
        return (
          <Sequence key={a.id} from={dari} durationInFrames={lama} layout="none">
            <BungkusAdegan a={a} i={i} ov={a.mulai - dari} W={W} H={H} g={g}>
              <AdeganRender a={a} F0={dari} i={i} />
            </BungkusAdegan>
          </Sequence>
        );
      })}
      <Tekstur g={g} F={frame} W={W} H={H} />
    </AbsoluteFill>
  );
};

/** Lembar karakter: semua karakter proyek dalam beberapa pose & ekspresi, berdampingan dengan gambar referensinya. */
export const NalarkaKarakter: React.FC<{ id?: string }> = ({ id }) => {
  const frame = useCurrentFrame();
  const g = D.gaya;
  const ids = id ? [id] : Object.keys(D.karakter);
  const daftar = ids.length ? ids : ['_bawaan'];
  const pose: [string, string][] = [['berdiri', 'netral'], ['lambai', 'senang'], ['tunjuk', 'yakin'], ['pikir', 'bingung'], ['bahu', 'kaget'], ['senang', 'senang']];
  return (
    <AbsoluteFill style={{ background: g.latar, padding: 30, display: 'flex', flexDirection: 'column', gap: 20, fontFamily: ff(g.fontIsi) }}>
      {daftar.map((k) => {
        const spec = D.karakter[k] ?? KARAKTER_BAWAAN;
        return (
          <div key={k} style={{ flex: 1, display: 'flex', gap: 16, alignItems: 'stretch' }}>
            {spec.sumber ? (
              <div style={{ width: 260, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ flex: 1, ...{ background: g.latar2, borderRadius: 16 }, overflow: 'hidden' }}>
                  <Img src={staticFile(spec.sumber)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                </div>
                <div style={{ fontSize: 22, color: g.tinta, fontWeight: 700 }}>Referensi</div>
              </div>
            ) : null}
            {pose.map(([p, e], i) => (
              <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <div style={{ flex: 1, width: '100%' }}>
                  <Karakter spec={spec} idk={`${k}-${i}`} t={frame + i * 7} pose={p as never} ekspresi={e as never} buka={i === 2 ? 0.6 : 0} />
                </div>
                <div style={{ fontSize: 20, color: g.tinta }}>{spec.nama} · {p}/{e}</div>
              </div>
            ))}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
export const NALARKA_SHEET_H = Math.max(1, Object.keys(D.karakter).length || 1) * 560;
