import React, { useMemo } from 'react';
import { Img, interpolate, staticFile } from 'remotion';
import { Kinetik, ff, type Ctx } from '../bersama';
import { acak, clamp, easeOut, maju, pegas } from '../gerak';

/**
 * Dunia "editorial" — poster bergerak hitam-putih dengan lingkaran merah besar, garis grid tipis, orbit titik merah,
 * label mikro & barcode, foto potongan grayscale, tipografi campuran (kata kecil + kata kunci raksasa rapat), dan pita
 * teks raksasa abu yang terpotong tepi layar. Juga "dinding teks" (frasa diulang memenuhi layar, satu baris disorot).
 */

const MERAH = '#d40f1d';

export const LatarEditorial: React.FC<{ c: Ctx; gelap?: boolean }> = ({ c, gelap }) => {
  const { W, H, u } = c;
  return (
    <div style={{ position: 'absolute', inset: 0, background: gelap ? '#050505' : 'radial-gradient(ellipse at 50% 40%, #f4f2f1 0%, #d9d5d3 55%, #b3aeab 100%)' }}>
      <div style={{ position: 'absolute', left: W * 0.07, top: 0, bottom: 0, width: 1.5 * u, background: gelap ? '#2a2a2a' : '#8d8885', opacity: 0.5 }} />
      <div style={{ position: 'absolute', right: W * 0.07, top: H * 0.05, height: H * 0.5, width: 1.5 * u, background: gelap ? '#2a2a2a' : '#8d8885', opacity: 0.5 }} />
      <div style={{ position: 'absolute', left: W * 0.07, right: W * 0.07, top: H * 0.06, height: 1.5 * u, background: gelap ? '#2a2a2a' : '#8d8885', opacity: 0.5 }} />
    </div>
  );
};

const Mikro: React.FC<{ c: Ctx; gelap: boolean }> = ({ c, gelap }) => {
  const { W, H, u, F, a } = c;
  const warna = gelap ? '#e8e8e8' : '#141414';
  const teks = a.mikro ?? ['cetakinds', 'vol. 01', 'second track'];
  const seed = a.id.length * 13;
  const muncul = maju(F, a.mulai + 4, 10);
  return (
    <div style={{ position: 'absolute', inset: 0, color: warna, fontFamily: ff('Inter'), opacity: muncul, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: W * 0.09, top: H * 0.085, fontSize: 20 * u, lineHeight: 1.3, fontWeight: 500 }}>{teks[0]}<br />{teks[1] ?? ''}</div>
      {teks[2] && <div style={{ position: 'absolute', right: W * 0.11, top: H * 0.13, fontSize: 18 * u, fontWeight: 500 }}>{teks[2]}</div>}
      <div style={{ position: 'absolute', right: W * 0.1, top: H * 0.075, width: 64 * u, height: 64 * u, borderRadius: 99, border: `${2 * u}px solid ${warna}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 * u, fontWeight: 700, transform: `rotate(${F * 0.6}deg)` }}>
        <span style={{ transform: `rotate(${-F * 0.6}deg)` }}>{(seed % 9) + 1}</span>
      </div>
      <div style={{ position: 'absolute', left: W * 0.3, bottom: H * 0.06, display: 'flex', gap: 3 * u, alignItems: 'flex-end' }}>
        {Array.from({ length: 34 }, (_, i) => <div key={i} style={{ width: (acak(seed + i) > 0.6 ? 6 : 2.5) * u, height: (30 + acak(seed + i * 3) * 18) * u, background: warna }} />)}
      </div>
      <div style={{ position: 'absolute', left: W * 0.3, bottom: H * 0.045, fontSize: 14 * u, letterSpacing: 6 * u }}>{(a.label ?? 'IT IS JUST ME').toLocaleUpperCase('id-ID')}</div>
    </div>
  );
};

/** Tipografi editorial: kata biasa kecil, kata kunci (*kata*) raksasa & rapat; muncul per kata sinkron ucapan. */
const TipografiEditorial: React.FC<{ c: Ctx; warna: string; besar: number }> = ({ c, warna, besar }) => {
  const { a, u, F, g } = c;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 16 * u, rowGap: 0, justifyContent: 'center', color: warna, fontFamily: ff('Inter Tight') }}>
      {a.layar.map((k, i) => {
        const p = pegas(F, k.f0, g.tempo);
        const kunci = !!k.tekan;
        return (
          <span key={i} style={{ display: 'inline-block', overflow: 'hidden', lineHeight: kunci ? 1.18 : 1.2, marginTop: kunci ? -0.12 * besar : 0, marginBottom: kunci ? -0.1 * besar : 0 }}>
            <span style={{ display: 'inline-block', fontSize: kunci ? besar : 58 * u, fontWeight: kunci ? 700 : 500, letterSpacing: kunci ? -0.055 * besar : -1 * u,
              transform: `translateY(${(1 - p) * 110}%)`, opacity: F >= k.f0 - 1 ? 1 : 0 }}>{k.w}</span>
          </span>
        );
      })}
    </div>
  );
};

export const AdeganEditorial: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, u, W, H, F, g } = c;
  const gelap = !!a.gelap;
  const posisi = a.lingkaran ?? 'tengah';
  const cx = posisi === 'kiri' ? W * 0.4 : posisi === 'kanan' ? W * 0.6 : W * 0.5;
  const cy = H * 0.5;
  const R = W * 0.36;
  const pl = pegas(F, a.mulai + 2, g.tempo);
  const lokal = F - a.mulai;
  const gb = a.gambar?.[0];
  const pg = pegas(F, a.mulai + 6, g.tempo);
  const raksasa = a.raksasa;
  const orbit = useMemo(() => Array.from({ length: 46 }, (_, i) => i), []);
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <LatarEditorial c={c} gelap={gelap} />
      {posisi !== 'none' && (
        <>
          <div style={{ position: 'absolute', left: cx - R, top: cy - R, width: R * 2, height: R * 2, borderRadius: '50%', background: MERAH,
            transform: `scale(${pl}) translate(${Math.sin(lokal / 50) * 6 * u}px, ${Math.cos(lokal / 60) * 6 * u}px)` }} />
          <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
            <g transform={`rotate(${lokal * 0.35} ${cx + R * 0.15} ${cy + R * 0.1})`} opacity={maju(F, a.mulai + 8, 12)}>
              {orbit.map((i) => {
                const t = (i / orbit.length) * Math.PI * 2;
                return <circle key={i} cx={cx + R * 0.15 + Math.cos(t) * R * 1.12} cy={cy + R * 0.1 + Math.sin(t) * R * 1.12} r={3.4 * u} fill={MERAH} />;
              })}
            </g>
            <circle cx={cx} cy={cy - R * 0.1} r={R * 1.45} fill="none" stroke={gelap ? '#333' : '#8d8885'} strokeWidth={1.4 * u} opacity={0.6} />
            <circle cx={cx + R * 0.8} cy={cy + R * 1.05} r={R * 0.13 * maju(F, a.mulai + 10, 10)} fill={MERAH} />
          </svg>
        </>
      )}
      {raksasa && (
        <div style={{ position: 'absolute', left: 0, top: H * 0.68, whiteSpace: 'nowrap', fontFamily: ff('Inter Tight'), fontWeight: 800, fontSize: 380 * u,
          letterSpacing: -22 * u, lineHeight: 0.85, color: gelap ? '#5d5d5d' : '#c9c4c1', transform: `translateX(${W * 0.1 - lokal * 2.2 * u}px)`, opacity: maju(F, a.mulai + 4, 12) }}>
          {raksasa}<br />{raksasa}
        </div>
      )}
      {gb && (
        <div style={{ position: 'absolute', left: W * 0.04, right: W * 0.04, bottom: 0, height: H * 0.66, transform: `translateY(${(1 - pg) * 24}%)`, opacity: Math.min(1, pg * 1.5) }}>
          <Img src={staticFile(gb)} style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'bottom center',
            filter: `grayscale(1) contrast(1.12) drop-shadow(0 ${20 * u}px ${30 * u}px rgba(0,0,0,0.35))` }} />
        </div>
      )}
      <Mikro c={c} gelap={gelap} />
      <div style={{ position: 'absolute', left: W * 0.08, right: W * 0.08, top: gb ? H * 0.2 : cy - 120 * u, display: 'flex', justifyContent: 'center' }}>
        <TipografiEditorial c={c} warna={gelap ? '#ffffff' : gb || posisi === 'none' ? '#111111' : '#ffffff'} besar={(gb ? 150 : 190) * u} />
      </div>
    </div>
  );
};

/** Dinding teks: frasa diulang memenuhi layar, baris tengah memuat kata layar yang disorot hijau tua. */
export const AdeganDinding: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, u, W, H, F } = c;
  const frasa = a.dinding ?? a.layar.map((k) => k.w).join(' ');
  const lokal = F - a.mulai;
  const zoom = interpolate(lokal, [0, a.selesai - a.mulai], [1.12, 1.0], { ...clamp, easing: easeOut });
  const baris = 15;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#f3f3f1' }}>
      <div style={{ position: 'absolute', left: -W * 0.3, top: -H * 0.05, width: W * 1.6, transform: `scale(${zoom}) translateY(${-lokal * 0.8 * u}px)`, transformOrigin: '50% 50%' }}>
        {Array.from({ length: baris }, (_, i) => {
          const tengah = i === Math.floor(baris / 2);
          return (
            <div key={i} style={{ whiteSpace: 'nowrap', fontFamily: ff('Inter Tight'), fontWeight: 600, fontSize: 104 * u, letterSpacing: -4 * u, lineHeight: 1.0,
              color: '#cfcfcc', transform: `translateX(${((i % 3) - 1) * 120 * u + (i % 2 ? -1 : 1) * lokal * 1.4 * u}px)`, height: 112 * u }}>
              {tengah ? (
                <div style={{ display: 'flex', justifyContent: 'center', width: W * 1.6 }}>
                  <Kinetik c={c} kata={a.layar} ukuran={104 * u} warna="#191919" font="Inter Tight" bobot={700} />
                </div>
              ) : `${frasa} ${frasa} ${frasa}`}
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 50%, transparent 40%, rgba(243,243,241,0.85) 100%)' }} />
    </div>
  );
};
