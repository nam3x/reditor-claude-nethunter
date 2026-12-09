import React, { useMemo } from 'react';
import { Karakter, KARAKTER_BAWAAN } from '../Karakter';
import { D, ff, type Ctx } from '../bersama';
import { acak, clamp, easeInOut, maju, nada, pegas } from '../gerak';
import { interpolate } from 'remotion';
import type { Pose, TokohGali } from '../tipe';

/**
 * Dunia "malam gali" — ilustrasi flat malam hari dengan potongan melintang tanah (meniru gaya video
 * motivasi animasi "siapa yang menggali paling dalam"): langit malam, bulan, rumah berjendela menyala,
 * pohon palem, tiang listrik, pagar; di bawah tanah lapisan coklat → batuan, batu, tulang, fosil,
 * meteran kedalaman; tiap tokoh menggali lubangnya sendiri dengan lentera berwarna, label nama, gelembung
 * ucapan, kata efek suara (KRAK!), guci harta karun bersinar, dan kamera yang turun mengikuti kedalaman.
 */

const AKSI_POSE: Record<string, Pose> = { gali: 'gali', duduk: 'duduk', tidur: 'rebah', rebah: 'rebah', jongkok: 'jongkok', berdiri: 'berdiri', senang: 'senang', lambai: 'lambai', tunjuk: 'tunjuk', bahu: 'bahu', pikir: 'pikir' };

type Geo = { W: number; H: number; u: number; tanah: number; m: number };

export function geoMalam(W: number, H: number, u: number): Geo {
  return { W, H, u, tanah: H * 0.5, m: 150 * u };
}

/** Tepi bergerigi deterministik untuk lubang galian. */
function tepiKasar(x: number, y0: number, y1: number, lebar: number, seed: number) {
  const n = Math.max(4, Math.round((y1 - y0) / 26));
  const kiri: string[] = [];
  const kanan: string[] = [];
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    kiri.push(`${x - lebar / 2 + (acak(seed + i) - 0.5) * 12},${y}`);
    kanan.unshift(`${x + lebar / 2 + (acak(seed + 50 + i) - 0.5) * 12},${y}`);
  }
  const dasar = `${x + lebar / 2 - 6},${y1 + 8} ${x},${y1 + 12} ${x - lebar / 2 + 6},${y1 + 8}`;
  return `M ${kiri.join(' L ')} L ${dasar.split(' ').reverse().join(' L ')} L ${kanan.join(' L ')} Z`;
}

/** Pemandangan malam + tanah (koordinat dunia; y kamera digeser oleh pemanggil). */
export const PemandanganMalam: React.FC<{ g: Geo; F: number; dalamMaks: number; id: string }> = ({ g, F, dalamMaks, id }) => {
  const { W, H, u, tanah, m } = g;
  const tinggiDunia = tanah + (dalamMaks + 6) * m;
  const bintang = useMemo(() => Array.from({ length: 70 }, (_, i) => ({ x: acak(i * 3.1) * W, y: acak(i * 7.7) * tanah * 0.8, r: (1 + acak(i) * 2.2) * u })), [W, tanah, u]);
  const batu = useMemo(
    () => Array.from({ length: Math.round(dalamMaks * 3) + 10 }, (_, i) => ({
      x: acak(i * 5.3 + 1) * W, y: tanah + (0.6 + acak(i * 9.1) * (dalamMaks + 5)) * m, s: (14 + acak(i * 2.2) * 42) * u, j: i % 7,
    })),
    [W, tanah, m, dalamMaks, u],
  );
  const rumah = [
    { x: W * -0.05, w: W * 0.42, h: H * 0.13 },
    { x: W * 0.52, w: W * 0.5, h: H * 0.15 },
  ];
  const batas1 = tanah + 6.5 * m;
  const batas2 = tanah + 12.5 * m;
  const gelombang = (y: number, s: number) => {
    const pts = Array.from({ length: 9 }, (_, i) => `${(W * i) / 8},${y + Math.sin(i * 1.3 + s) * 28 * u}`);
    return `M 0 ${tinggiDunia} L ${pts.join(' L ')} L ${W} ${tinggiDunia} Z`;
  };
  return (
    <svg width={W} height={tinggiDunia} style={{ position: 'absolute', left: 0, top: 0 }}>
      <defs>
        <linearGradient id={`${id}-langit`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10163a" />
          <stop offset="1" stopColor="#3b3f86" />
        </linearGradient>
        <radialGradient id={`${id}-bulan`}>
          <stop offset="0.35" stopColor="#fff6c8" stopOpacity={0.55} />
          <stop offset="1" stopColor="#fff6c8" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-jendela`}>
          <stop offset="0" stopColor="#ffcf6b" stopOpacity={0.55} />
          <stop offset="1" stopColor="#ffcf6b" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}-tanah1`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#80583b" />
          <stop offset="1" stopColor="#5d3f2c" />
        </linearGradient>
        <linearGradient id={`${id}-tanah2`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6c6258" />
          <stop offset="1" stopColor="#4a4652" />
        </linearGradient>
        <linearGradient id={`${id}-tanah3`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#45415a" />
          <stop offset="1" stopColor="#2f2c40" />
        </linearGradient>
      </defs>
      {/* langit */}
      <rect width={W} height={tanah + 4} fill={`url(#${id}-langit)`} />
      {bintang.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r} fill="#fff" opacity={0.35 + 0.45 * Math.abs(Math.sin(F / 18 + i))} />)}
      <circle cx={W * 0.76} cy={tanah - H * 0.33} r={190 * u} fill={`url(#${id}-bulan)`} />
      <circle cx={W * 0.76} cy={tanah - H * 0.33} r={70 * u} fill="#f6efc6" />
      <circle cx={W * 0.74} cy={tanah - H * 0.338} r={14 * u} fill="#e3d9a8" />
      <circle cx={W * 0.785} cy={tanah - H * 0.322} r={10 * u} fill="#e3d9a8" />
      {/* tiang listrik & kabel */}
      <rect x={W * 0.56} y={tanah - H * 0.4} width={10 * u} height={H * 0.4} fill="#1a1d3a" />
      <rect x={W * 0.52} y={tanah - H * 0.385} width={W * 0.09} height={7 * u} fill="#1a1d3a" />
      <path d={`M -20 ${tanah - H * 0.36} Q ${W * 0.28} ${tanah - H * 0.31} ${W * 0.56} ${tanah - H * 0.38} Q ${W * 0.8} ${tanah - H * 0.33} ${W + 20} ${tanah - H * 0.35}`} stroke="#151832" strokeWidth={3 * u} fill="none" />
      <path d={`M -20 ${tanah - H * 0.34} Q ${W * 0.3} ${tanah - H * 0.29} ${W * 0.6} ${tanah - H * 0.375}`} stroke="#151832" strokeWidth={2.5 * u} fill="none" />
      {/* pohon palem */}
      {[W * 0.36, W * 0.9].map((px, k) => (
        <g key={k} transform={`translate(${px} ${tanah}) rotate(${Math.sin(F / 40 + k) * 1.5})`}>
          <path d={`M 0 0 Q ${-14 * u} ${-H * 0.12} ${8 * u} ${-H * 0.24}`} stroke="#1c2c45" strokeWidth={16 * u} fill="none" strokeLinecap="round" />
          {Array.from({ length: 6 }, (_, i) => (
            <path key={i} d={`M ${8 * u} ${-H * 0.24} q ${(i - 2.5) * 40 * u} ${-60 * u} ${(i - 2.5) * 95 * u} ${(Math.abs(i - 2.5) - 1) * 40 * u}`}
              stroke="#1f3d4f" strokeWidth={26 * u} fill="none" strokeLinecap="round" />
          ))}
        </g>
      ))}
      {/* rumah */}
      {rumah.map((r, k) => (
        <g key={k}>
          <path d={`M ${r.x - 20 * u} ${tanah - r.h} L ${r.x + r.w / 2} ${tanah - r.h - H * 0.075} L ${r.x + r.w + 20 * u} ${tanah - r.h} Z`} fill="#262a59" />
          <rect x={r.x} y={tanah - r.h} width={r.w} height={r.h} fill="#30356b" />
          {[0.18, 0.62].map((wx, j) => (
            <g key={j}>
              <circle cx={r.x + r.w * wx + 40 * u} cy={tanah - r.h * 0.55} r={110 * u} fill={`url(#${id}-jendela)`} />
              <rect x={r.x + r.w * wx} y={tanah - r.h * 0.75} width={80 * u} height={90 * u} fill="#f1b24a" />
              <rect x={r.x + r.w * wx + 38 * u} y={tanah - r.h * 0.75} width={4 * u} height={90 * u} fill="#a8742a" />
              <rect x={r.x + r.w * wx} y={tanah - r.h * 0.75 + 43 * u} width={80 * u} height={4 * u} fill="#a8742a" />
            </g>
          ))}
        </g>
      ))}
      {/* pagar */}
      {Array.from({ length: Math.ceil(W / (26 * u)) + 1 }, (_, i) => (
        <rect key={i} x={i * 26 * u} y={tanah - 70 * u} width={9 * u} height={70 * u} rx={3 * u} fill="#191c3b" />
      ))}
      <rect x={0} y={tanah - 56 * u} width={W} height={7 * u} fill="#191c3b" />
      {/* tanah berlapis */}
      <rect x={0} y={tanah} width={W} height={tinggiDunia - tanah} fill={`url(#${id}-tanah1)`} />
      <path d={gelombang(batas1, 0.7)} fill={`url(#${id}-tanah2)`} />
      <path d={gelombang(batas2, 2.1)} fill={`url(#${id}-tanah3)`} />
      <rect x={0} y={tanah - 4 * u} width={W} height={12 * u} fill="#3e2a1d" />
      {Array.from({ length: 22 }, (_, i) => (
        <path key={i} d={`M ${acak(i * 4.4) * W} ${tanah} l ${-6 * u} ${-18 * u} m ${6 * u} ${18 * u} l ${2 * u} ${-24 * u} m ${-2 * u} ${24 * u} l ${8 * u} ${-16 * u}`} stroke="#3d7a3a" strokeWidth={4 * u} strokeLinecap="round" />
      ))}
      {batu.map((b, i) =>
        b.j === 0 ? (
          <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${acak(i) * 60 - 30})`}>
            <rect x={-b.s * 0.6} y={-b.s * 0.1} width={b.s * 1.2} height={b.s * 0.2} rx={b.s * 0.1} fill="#e9e1cf" />
            <circle cx={-b.s * 0.6} cy={-b.s * 0.12} r={b.s * 0.14} fill="#e9e1cf" /><circle cx={-b.s * 0.6} cy={b.s * 0.12} r={b.s * 0.14} fill="#e9e1cf" />
            <circle cx={b.s * 0.6} cy={-b.s * 0.12} r={b.s * 0.14} fill="#e9e1cf" /><circle cx={b.s * 0.6} cy={b.s * 0.12} r={b.s * 0.14} fill="#e9e1cf" />
          </g>
        ) : b.j === 1 ? (
          <path key={i} d={`M ${b.x} ${b.y} m -${b.s * 0.3} 0 a ${b.s * 0.3} ${b.s * 0.3} 0 1 1 ${b.s * 0.3} ${b.s * 0.3} a ${b.s * 0.2} ${b.s * 0.2} 0 1 1 -${b.s * 0.2} -${b.s * 0.2}`} stroke="#7d7367" strokeWidth={4 * u} fill="none" opacity={0.6} />
        ) : (
          <g key={i}>
            <ellipse cx={b.x} cy={b.y} rx={b.s * (b.j > 4 ? 0.25 : 0.7)} ry={b.s * (b.j > 4 ? 0.2 : 0.42)} fill={b.y > batas1 ? '#8e8a93' : '#9b8e80'} />
            {b.j <= 4 && <ellipse cx={b.x - b.s * 0.2} cy={b.y - b.s * 0.15} rx={b.s * 0.3} ry={b.s * 0.12} fill="#fff" opacity={0.25} />}
          </g>
        ),
      )}
      {/* meteran kedalaman */}
      {Array.from({ length: Math.ceil(dalamMaks + 6) }, (_, i) => (
        <g key={i}>
          <rect x={0} y={tanah + i * m} width={(i % 5 === 0 ? 34 : 16) * u} height={3 * u} fill="#fff" opacity={i % 5 === 0 ? 0.8 : 0.35} />
          {i % 5 === 0 && i > 0 && (
            <text x={42 * u} y={tanah + i * m + 10 * u} fill="#fff" fontFamily={ff('Poppins')} fontWeight={700} fontSize={28 * u} opacity={0.85}>{i} m</text>
          )}
        </g>
      ))}
    </svg>
  );
};

/** Judul ala video animasi motivasi: kapital tebal putih bergaris gelap, kata kunci kuning, muncul memantul per kata. */
export const JudulMalam: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, u, F, g } = c;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 22 * u, rowGap: 0 }}>
      {a.layar.map((k, i) => {
        const p = pegas(F, k.f0, g.tempo);
        return (
          <span key={i} style={{ fontFamily: ff('Poppins'), fontWeight: 800, fontSize: 118 * u, lineHeight: 1.05, textTransform: 'uppercase',
            color: k.tekan ? '#ffd23f' : '#ffffff', WebkitTextStroke: `${14 * u}px #13112a`, paintOrder: 'stroke fill', display: 'inline-block',
            transform: `scale(${F >= k.f0 - 1 ? p : 0}) rotate(${(1 - Math.min(1, p)) * -10}deg)`, textShadow: `0 ${10 * u}px 0 rgba(0,0,0,0.35)` }}>{k.w}</span>
        );
      })}
    </div>
  );
};

const Label3D: React.FC<{ teks: string; warna: string; u: number; skala: number }> = ({ teks, warna, u, skala }) => (
  <div style={{
    fontFamily: ff('Poppins'), fontWeight: 800, fontSize: 50 * u, letterSpacing: 1 * u, color: nada(warna, 0.25), whiteSpace: 'nowrap',
    WebkitTextStroke: `${7 * u}px #14122a`, paintOrder: 'stroke fill', textShadow: `0 0 ${18 * u}px ${warna}`, transform: `scale(${skala})`,
  }}>{teks.toLocaleUpperCase('id-ID')}</div>
);

/** Adegan galian: tokoh menggali lubang masing-masing, kamera mengikuti kedalaman. */
export const AdeganGali: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, u, W, H, F, g: gaya } = c;
  const geo = geoMalam(W, H, u);
  const { tanah, m } = geo;
  const tokoh: TokohGali[] = a.tokoh ?? [];
  const p = interpolate(F, [a.mulai, a.selesai], [0, 1], { ...clamp, easing: easeInOut });
  const kam = a.kamera ?? [0, 0];
  const camM = kam[0] + (kam[1] - kam[0]) * p;
  const cam = camM * m;
  const dalamMaks = Math.max(14, a.harta ?? 0, ...tokoh.map((t) => Math.max(...(t.dalam ?? [0, 0]))));
  const n = Math.max(1, tokoh.length);
  const lebarLubang = Math.min(230 * u, (W * 0.86) / n - 16 * u);
  const tinggiTokoh = 440 * u;
  const temukan = a.temukanF;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#10163a' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: W, transform: `translateY(${-cam}px)` }}>
        <PemandanganMalam g={geo} F={F} dalamMaks={dalamMaks} id={`gl-${a.id}`} />
        {/* guci harta karun */}
        {a.harta !== undefined && (
          <svg width={W} height={tanah + (dalamMaks + 6) * m} style={{ position: 'absolute', left: 0, top: 0 }}>
            <defs>
              <radialGradient id={`gl-${a.id}-emas`}>
                <stop offset="0" stopColor="#fff3b0" stopOpacity={0.9} />
                <stop offset="1" stopColor="#ffd34d" stopOpacity={0} />
              </radialGradient>
              <linearGradient id={`gl-${a.id}-guci`} x1="0" x2="1">
                <stop offset="0" stopColor="#f7c531" /><stop offset="0.45" stopColor="#ffe48a" /><stop offset="1" stopColor="#c8901a" />
              </linearGradient>
            </defs>
            {Array.from({ length: 6 }, (_, i) => {
              const x = W * 0.08 + i * (W * 0.84) / 5;
              const y = tanah + a.harta! * m;
              const s = 64 * u;
              const kilau = temukan !== undefined && F >= temukan ? maju(F, temukan, 12) : 0;
              return (
                <g key={i}>
                  <circle cx={x} cy={y} r={s * 2.2} fill={`url(#gl-${a.id}-emas)`} opacity={0.35 + kilau * 0.5} />
                  <path d={`M ${x - s * 0.35} ${y - s} L ${x + s * 0.35} ${y - s} L ${x + s * 0.3} ${y - s * 0.75} Q ${x + s * 0.95} ${y - s * 0.4} ${x + s * 0.7} ${y + s * 0.6} Q ${x} ${y + s * 0.95} ${x - s * 0.7} ${y + s * 0.6} Q ${x - s * 0.95} ${y - s * 0.4} ${x - s * 0.3} ${y - s * 0.75} Z`}
                    fill={`url(#gl-${a.id}-guci)`} stroke="#9a6a10" strokeWidth={3 * u} />
                  <rect x={x - s * 0.6} y={y - s * 0.05} width={s * 1.2} height={s * 0.16} fill="#c8901a" opacity={0.7} />
                </g>
              );
            })}
          </svg>
        )}
        {tokoh.map((t, i) => {
          const spec = { ...(D.karakter[t.id] ?? KARAKTER_BAWAAN) };
          const warna = t.warna ?? spec.aura ?? spec.bajuWarna;
          spec.aura = warna;
          const [d0, d1] = t.dalam ?? [0, 0];
          const pd = interpolate(F, [a.mulai + (t.mulaiF ?? 0), a.selesai], [0, 1], { ...clamp, easing: (x) => x });
          const dalam = d0 + (d1 - d0) * pd;
          const x = W * 0.07 + (i + 0.5) * ((W * 0.86) / n);
          const dasar = tanah + dalam * m;
          const pose = AKSI_POSE[t.aksi ?? 'gali'] ?? 'gali';
          const label = pegas(F, a.mulai + 4 + i * 3, gaya.tempo);
          const gel = t.gelembungF ?? a.mulai + 10;
          const pg = pegas(F, gel, gaya.tempo);
          const sfxF = t.sfxF ?? a.mulai + 14;
          const ps = F >= sfxF ? pegas(F, sfxF, 'cepat') : 0;
          const sfxHabis = interpolate(F, [sfxF + 22, sfxF + 34], [1, 0], clamp);
          const batuPecah = t.batuPecahF !== undefined && F >= t.batuPecahF;
          return (
            <React.Fragment key={i}>
              <svg width={W} height={dasar + 60 * u} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
                <defs>
                  <linearGradient id={`gl-${a.id}-lb${i}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#1f1612" />
                    <stop offset="1" stopColor="#2c2019" />
                  </linearGradient>
                  <radialGradient id={`gl-${a.id}-pend${i}`} cx="0.5" cy="1" r="0.8">
                    <stop offset="0" stopColor={warna} stopOpacity={0.45} />
                    <stop offset="1" stopColor={warna} stopOpacity={0} />
                  </radialGradient>
                </defs>
                {dalam > 0.05 && (
                  <>
                    <path d={tepiKasar(x, tanah - 4 * u, dasar, lebarLubang, i * 31)} fill={`url(#gl-${a.id}-lb${i})`} />
                    <rect x={x - lebarLubang / 2} y={Math.max(tanah, dasar - 3.2 * m)} width={lebarLubang} height={Math.min(3.2 * m, dasar - tanah) + 10 * u} fill={`url(#gl-${a.id}-pend${i})`} />
                  </>
                )}
                {t.batu !== undefined && (
                  <g transform={`translate(${x} ${tanah + t.batu * m + 46 * u})`} opacity={batuPecah ? interpolate(F, [t.batuPecahF!, t.batuPecahF! + 14], [1, 0], clamp) : 1}>
                    <ellipse rx={lebarLubang * 0.62} ry={52 * u} fill="#b9b8c2" stroke="#6f6e7a" strokeWidth={4 * u} />
                    <ellipse cx={-lebarLubang * 0.2} cy={-18 * u} rx={lebarLubang * 0.25} ry={12 * u} fill="#fff" opacity={0.4} />
                    {batuPecah && <path d={`M ${-20 * u} ${-50 * u} l ${18 * u} ${30 * u} l ${-10 * u} ${22 * u} l ${20 * u} ${30 * u}`} stroke="#4a4955" strokeWidth={5 * u} fill="none" />}
                  </g>
                )}
              </svg>
              <div style={{ position: 'absolute', left: x - tinggiTokoh / 4, top: dasar - tinggiTokoh * 0.97, width: tinggiTokoh / 2, height: tinggiTokoh }}>
                <Karakter spec={spec} idk={`gl-${a.id}-${i}`} t={F + i * 9} pose={pose} ekspresi={t.ekspresi} buka={t.bicara ? D.mulut[F] ?? 0 : 0} hadap={t.hadap ?? (i % 2 ? -1 : 1)} />
              </div>
              {t.label && (
                <div style={{ position: 'absolute', left: x, top: dasar - tinggiTokoh * (pose === 'duduk' || pose === 'rebah' ? 0.62 : 1.06), transform: 'translate(-50%, -100%)' }}>
                  <Label3D teks={t.label} warna={warna} u={u} skala={label} />
                </div>
              )}
              {t.gelembung && F >= gel - 1 && (
                <div style={{ position: 'absolute', left: x + 30 * u, top: dasar - tinggiTokoh * 0.82, transform: `translate(0, -100%) scale(${pg})`, transformOrigin: 'left bottom',
                  background: '#fff', color: '#16141f', borderRadius: 18 * u, padding: `${12 * u}px ${20 * u}px`, fontFamily: ff('Poppins'), fontWeight: 800,
                  fontSize: 32 * u, lineHeight: 1.1, boxShadow: `0 ${6 * u}px 0 rgba(0,0,0,0.35)`, maxWidth: 300 * u, zIndex: 3 }}>
                  {t.gelembung.split(/(\*[^*]+\*)/).map((s, k) => s.startsWith('*') ? <span key={k} style={{ color: '#e8452c' }}>{s.slice(1, -1)}</span> : <span key={k}>{s}</span>)}
                  <div style={{ position: 'absolute', left: 16 * u, bottom: -16 * u, borderLeft: `${10 * u}px solid transparent`, borderRight: `${14 * u}px solid transparent`, borderTop: `${18 * u}px solid #fff` }} />
                </div>
              )}
              {t.sfx && F >= sfxF && sfxHabis > 0 && (
                <div style={{ position: 'absolute', left: x - 140 * u, top: dasar - tinggiTokoh * 0.3, transform: `rotate(${-10 + Math.sin(F * 1.7) * (1 - Math.min(1, ps)) * 8}deg) scale(${ps})`,
                  fontFamily: ff('Poppins'), fontWeight: 900, fontSize: 64 * u, color: '#f6a04d', WebkitTextStroke: `${8 * u}px #2a1406`, paintOrder: 'stroke fill',
                  opacity: sfxHabis, letterSpacing: 2 * u, zIndex: 4 }}>{t.sfx}</div>
              )}
            </React.Fragment>
          );
        })}
        {/* sinar penemuan harta */}
        {temukan !== undefined && F >= temukan && a.harta !== undefined && (
          <div style={{ position: 'absolute', left: W * 0.07 + ((a.temukanTokoh ?? 0) + 0.5) * ((W * 0.86) / n) - 500 * u, top: tanah + a.harta * m - 500 * u, width: 1000 * u, height: 1000 * u,
            opacity: maju(F, temukan, 10), transform: `rotate(${(F - temukan) * 0.8}deg)`,
            background: `repeating-conic-gradient(rgba(255,236,150,0.55) 0deg 7deg, rgba(255,236,150,0) 7deg 22deg)`,
            WebkitMaskImage: 'radial-gradient(circle, #000 0%, rgba(0,0,0,0.6) 30%, transparent 68%)', maskImage: 'radial-gradient(circle, #000 0%, rgba(0,0,0,0.6) 30%, transparent 68%)' }} />
        )}
      </div>
      {/* partikel debu/salju halus */}
      {Array.from({ length: 24 }, (_, i) => {
        const y = ((acak(i * 3) * H + (F - a.mulai) * (0.8 + acak(i) * 1.2) * u) % H);
        return <div key={i} style={{ position: 'absolute', left: acak(i * 7) * W + Math.sin((F + i * 20) / 30) * 14 * u, top: y, width: 5 * u, height: 5 * u, borderRadius: 9, background: '#fff', opacity: 0.35 }} />;
      })}
      {/* vinyet malam */}
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(5,6,20,0.55) 100%)' }} />
      {a.layar.length > 0 && (
        <div style={{ position: 'absolute', left: W * 0.06, right: W * 0.06, top: H * 0.07, display: 'flex', justifyContent: 'center' }}>
          <JudulMalam c={c} />
        </div>
      )}
    </div>
  );
};

/** Latar malam untuk jenis adegan umum dalam preset malam (kamera di atas tanah). */
export const LatarMalam: React.FC<{ c: Ctx }> = ({ c }) => {
  const { u, W, H, F, a } = c;
  const geo = geoMalam(W, H, u);
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#10163a' }}>
      <div style={{ position: 'absolute', left: 0, top: H * 0.22, width: W }}>
        <PemandanganMalam g={geo} F={F} dalamMaks={4} id={`lm-${a.id}`} />
      </div>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(16,22,58,0.2), rgba(10,12,30,0.45))' }} />
    </div>
  );
};
