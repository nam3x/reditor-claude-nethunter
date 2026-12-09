import React, { useMemo } from 'react';
import { Img, interpolate, staticFile } from 'remotion';
import { Kinetik, Label, ff, type Ctx } from '../bersama';
import { acak, clamp, easeInOut, easeOut, maju, pegas } from '../gerak';

/**
 * Dunia "kolase arsip" — kertas tua & peta lama, lembar koran, potongan foto bertepi robek, selotip,
 * pin, cap tinta merah, label tag ketikan, dan benang merah yang menghubungkan titik-titik bukti
 * (meniru gaya video sejarah/ekonomi bergaya papan investigasi). Foto berasal dari aset pengguna;
 * peta, kertas, cap, dan benang digambar kode.
 */

/** Poligon tepi robek deterministik dalam satuan persen (untuk clip-path). */
function robek(seed: number, kasar = 2.2) {
  const pts: string[] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) pts.push(`${(i / n) * 100}% ${acak(seed + i) * kasar}%`);
  for (let i = 0; i <= n; i++) pts.push(`${100 - acak(seed + 40 + i) * kasar}% ${(i / n) * 100}%`);
  for (let i = n; i >= 0; i--) pts.push(`${(i / n) * 100}% ${100 - acak(seed + 80 + i) * kasar}%`);
  for (let i = n; i >= 0; i--) pts.push(`${acak(seed + 120 + i) * kasar}% ${(i / n) * 100}%`);
  return `polygon(${pts.join(',')})`;
}

/** Peta lama prosedural: pulau-pulau berbentuk acak halus, garis lintang/bujur, tulisan tipis. */
const PetaLama: React.FC<{ w: number; h: number; seed: number; u: number }> = ({ w, h, seed, u }) => {
  const pulau = useMemo(() => Array.from({ length: 7 }, (_, k) => {
    const cx = acak(seed + k * 3) * w, cy = acak(seed + k * 5 + 1) * h, r = (120 + acak(seed + k) * 260) * u;
    const n = 14;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (0.55 + acak(seed + k * 31 + i) * 0.6);
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.75];
    });
    const d = pts.map((p, i) => {
      const q = pts[(i + 1) % n];
      const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      return `${i === 0 ? `M ${mx} ${my}` : ''} Q ${q[0]} ${q[1]} ${(q[0] + pts[(i + 2) % n][0]) / 2} ${(q[1] + pts[(i + 2) % n][1]) / 2}`;
    }).join(' ');
    return { d, warna: ['#d9c38f', '#c9b98a', '#d8b9a0', '#bfc59a'][k % 4] };
  }), [w, h, seed, u]);
  return (
    <svg width={w} height={h} style={{ position: 'absolute', inset: 0 }}>
      <rect width={w} height={h} fill="#b9c4b4" />
      {pulau.map((p, i) => <path key={i} d={p.d} fill={p.warna} stroke="#8a7a5a" strokeWidth={2 * u} />)}
      {Array.from({ length: 9 }, (_, i) => <line key={`a${i}`} x1={0} x2={w} y1={(h * (i + 1)) / 10} y2={(h * (i + 1)) / 10 + 30 * u} stroke="#6b6b5a" strokeWidth={1.2 * u} opacity={0.35} />)}
      {Array.from({ length: 6 }, (_, i) => <line key={`b${i}`} y1={0} y2={h} x1={(w * (i + 1)) / 7} x2={(w * (i + 1)) / 7 - 40 * u} stroke="#6b6b5a" strokeWidth={1.2 * u} opacity={0.35} />)}
    </svg>
  );
};

/** Lembar koran: kolom-kolom baris abu. */
const Koran: React.FC<{ u: number; seed: number }> = ({ u, seed }) => (
  <div style={{ position: 'absolute', inset: 0, background: '#e6dcc7', padding: 24 * u, display: 'flex', gap: 16 * u }}>
    {Array.from({ length: 3 }, (_, k) => (
      <div key={k} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 * u }}>
        <div style={{ height: 22 * u, background: '#5b5347', width: `${60 + acak(seed + k) * 40}%`, opacity: 0.8 }} />
        {Array.from({ length: 34 }, (_, i) => <div key={i} style={{ height: 5 * u, background: '#7b7366', opacity: 0.45, width: `${70 + acak(seed + k * 50 + i) * 30}%` }} />)}
      </div>
    ))}
  </div>
);

const Selotip: React.FC<{ u: number; x: string; y: string; rot: number }> = ({ u, x, y, rot }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: 150 * u, height: 44 * u, marginLeft: -75 * u, marginTop: -22 * u,
    background: 'rgba(236,226,196,0.78)', transform: `rotate(${rot}deg)`, boxShadow: `0 ${2 * u}px ${6 * u}px rgba(0,0,0,0.15)`,
    clipPath: 'polygon(0 6%, 4% 0, 8% 8%, 12% 0, 100% 4%, 96% 50%, 100% 96%, 90% 100%, 0 94%, 3% 50%)' }} />
);

const Pin: React.FC<{ u: number; x: number; y: number }> = ({ u, x, y }) => (
  <div style={{ position: 'absolute', left: x - 13 * u, top: y - 13 * u, width: 26 * u, height: 26 * u, borderRadius: 99,
    background: 'radial-gradient(circle at 35% 30%, #f3d27a, #b8872a 70%)', boxShadow: `0 ${4 * u}px ${6 * u}px rgba(0,0,0,0.4)`, zIndex: 6 }} />
);

/** Latar meja arsip: peta + koran + lembar kertas bertumpuk. Dipakai juga untuk jenis adegan umum dalam preset arsip. */
export const LatarArsip: React.FC<{ c: Ctx }> = ({ c }) => {
  const { u, W, H, F, a } = c;
  const seed = a.id.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const geser = (F - a.mulai) * 0.25 * u;
  return (
    <div style={{ position: 'absolute', inset: -40 * u, background: '#cdb98f', transform: `translate(${-geser}px, ${-geser * 0.4}px)` }}>
      <div style={{ position: 'absolute', left: -60 * u, top: H * 0.05, width: W * 1.05, height: H * 0.62, transform: `rotate(${acak(seed) * 6 - 3}deg)`,
        clipPath: robek(seed, 1.2), boxShadow: '0 10px 30px rgba(0,0,0,0.3)' }}>
        <PetaLama w={W * 1.05} h={H * 0.62} seed={seed} u={u} />
      </div>
      <div style={{ position: 'absolute', left: W * 0.25, top: H * 0.62, width: W * 0.95, height: H * 0.45, transform: `rotate(${acak(seed + 2) * 8 - 2}deg)`, clipPath: robek(seed + 7, 1.6) }}>
        <Koran u={u} seed={seed} />
      </div>
      <div style={{ position: 'absolute', left: -W * 0.1, top: H * 0.7, width: W * 0.55, height: H * 0.36, background: '#e9dec4', transform: `rotate(${acak(seed + 4) * 10 - 6}deg)`,
        clipPath: robek(seed + 13, 2.5), boxShadow: '0 6px 18px rgba(0,0,0,0.25)' }} />
      {/* noda & serat kertas */}
      <svg width={W + 80 * u} height={H + 80 * u} style={{ position: 'absolute', inset: 0, mixBlendMode: 'multiply', opacity: 0.45 }}>
        <filter id={`ser-${a.id}`}><feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves={4} seed={seed % 50} /><feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0 0.2  0 0 0 0.9 -0.25" /></filter>
        <rect width="100%" height="100%" filter={`url(#ser-${a.id})`} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%, transparent 50%, rgba(60,40,15,0.45) 100%)' }} />
    </div>
  );
};

const Cap: React.FC<{ c: Ctx; teks: string; f: number; x: number; y: number; rot: number }> = ({ c, teks, f, x, y, rot }) => {
  const { u, F } = c;
  if (F < f) return null;
  const p = interpolate(F, [f, f + 6], [2.2, 1], { ...clamp, easing: easeOut });
  const gun = F < f + 9 ? Math.sin((F - f) * 3) * 6 * u * (1 - (F - f) / 9) : 0;
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) translate(${gun}px, 0) rotate(${rot}deg) scale(${p})`, zIndex: 7,
      border: `${7 * u}px double #b3261e`, color: '#b3261e', padding: `${8 * u}px ${24 * u}px`, fontFamily: ff('Inter Tight'), fontWeight: 800,
      fontSize: 58 * u, letterSpacing: 4 * u, opacity: interpolate(F, [f, f + 3], [0, 0.88], clamp), mixBlendMode: 'multiply',
      WebkitMaskImage: 'repeating-radial-gradient(circle at 30% 40%, #000 0 3px, rgba(0,0,0,0.75) 3px 5px)' }}>
      {teks.toLocaleUpperCase('id-ID')}
    </div>
  );
};

/** Adegan kolase: foto bertepi robek + selotip/pin, cap, tag, benang merah, dokumen ketikan. */
export const AdeganArsip: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, u, W, H, F, g } = c;
  const seed = a.id.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const foto = a.gambar ?? [];
  const lokal = F - a.mulai;
  const dur = a.selesai - a.mulai;
  const zoom = interpolate(lokal, [0, dur], [1.0, 1.06], clamp);
  // tata letak foto: satu besar di tengah, sisanya kecil mengelilingi
  const slot = [
    { x: 0.5, y: 0.4, w: 0.66, r: -2 },
    { x: 0.25, y: 0.15, w: 0.4, r: -7 },
    { x: 0.76, y: 0.17, w: 0.38, r: 6 },
    { x: 0.8, y: 0.6, w: 0.34, r: 4 },
    { x: 0.2, y: 0.62, w: 0.34, r: -5 },
  ];
  const titik = Array.isArray(a.benang) ? a.benang : a.benang ? slot.slice(0, Math.max(3, foto.length)).map((s) => [s.x, s.y - 0.08]) : [];
  const pusat = titik.length ? [titik.reduce((s, p) => s + p[0], 0) / titik.length, titik.reduce((s, p) => s + p[1], 0) / titik.length] : [0.5, 0.4];
  const bf = a.benangF ?? a.mulai + 12;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${zoom})` }}>
        <LatarArsip c={c} />
        {/* dokumen ketikan bila tanpa foto */}
        {foto.length === 0 && (
          <div style={{ position: 'absolute', left: W * 0.14, top: H * 0.14, width: W * 0.72, height: H * 0.44, background: '#efe6cf', padding: 50 * u,
            transform: `rotate(-2deg) scale(${pegas(F, a.mulai + 2, g.tempo)})`, clipPath: robek(seed + 3, 1.5), boxShadow: '0 20px 40px rgba(0,0,0,0.35)',
            fontFamily: ff('JetBrains Mono'), color: '#2b2620', fontSize: 30 * u, lineHeight: 1.5 }}>
            {(a.dokumen ?? []).map((t, i) => {
              const tampil = Math.floor(interpolate(F, [a.mulai + 6 + i * 14, a.mulai + 20 + i * 14], [0, t.length], clamp));
              return <div key={i}>{t.slice(0, tampil)}</div>;
            })}
            {!a.dokumen && Array.from({ length: 12 }, (_, i) => <div key={i} style={{ height: 8 * u, margin: `${18 * u}px 0`, background: '#8b8172', opacity: 0.4, width: `${55 + acak(seed + i) * 45}%` }} />)}
          </div>
        )}
        {foto.map((src, i) => {
          const s = slot[i % slot.length];
          const p = pegas(F, a.mulai + 2 + i * 7, g.tempo);
          const lebar = W * s.w;
          return (
            <div key={i} style={{ position: 'absolute', left: W * s.x - lebar / 2, top: H * s.y - lebar * (i === 0 ? 0.54 : 0.41), width: lebar, zIndex: i === 0 ? 3 : 2,
              transform: `rotate(${s.r + (1 - p) * 14}deg) scale(${0.6 + p * 0.4})`, opacity: Math.min(1, p * 1.6) }}>
              <div style={{ background: '#f4efe4', padding: 14 * u, clipPath: robek(seed + i * 17, 1.4), filter: 'drop-shadow(0 18px 24px rgba(0,0,0,0.45))' }}>
                <Img src={staticFile(src)} style={{ width: '100%', height: lebar * (i === 0 ? 1.08 : 0.82), objectFit: 'cover', display: 'block', filter: 'grayscale(0.85) sepia(0.35) contrast(1.15) brightness(1.02)' }} />
              </div>
              {i === 0 ? <><Selotip u={u} x="12%" y="2%" rot={-24} /><Selotip u={u} x="88%" y="98%" rot={-20} /></> : <Pin u={u} x={lebar / 2} y={10 * u} />}
            </div>
          );
        })}
        {/* benang merah */}
        {titik.length > 1 && (
          <svg width={W} height={H} style={{ position: 'absolute', inset: 0, zIndex: 5 }}>
            {titik.map((p, i) => {
              const q = maju(F, bf + i * 5, 14, easeInOut);
              const x1 = pusat[0] * W, y1 = pusat[1] * H, x2 = p[0] * W, y2 = p[1] * H;
              return <line key={i} x1={x1} y1={y1} x2={x1 + (x2 - x1) * q} y2={y1 + (y2 - y1) * q} stroke="#c0221b" strokeWidth={4 * u} strokeLinecap="round" opacity={0.92} />;
            })}
          </svg>
        )}
        {titik.length > 1 && titik.map((p, i) => F >= bf + i * 5 + 12 && <Pin key={i} u={u} x={p[0] * W} y={p[1] * H} />)}
        {titik.length > 1 && F >= bf && <Pin u={u} x={pusat[0] * W} y={pusat[1] * H} />}
        {a.tag && (
          <div style={{ position: 'absolute', left: W * 0.08, top: H * 0.58, zIndex: 6, transform: `rotate(-5deg) scale(${pegas(F, a.tagF ?? a.mulai + 8, g.tempo)})`,
            background: '#e8dcbc', padding: `${10 * u}px ${26 * u}px`, fontFamily: ff('JetBrains Mono'), fontSize: 34 * u, color: '#2a2520',
            clipPath: 'polygon(8% 0, 100% 0, 100% 100%, 8% 100%, 0 50%)', boxShadow: '0 6px 10px rgba(0,0,0,0.25)' }}>
            {a.tag.toLocaleUpperCase('id-ID')}
          </div>
        )}
        {a.cap && <Cap c={c} teks={a.cap} f={a.capF ?? a.mulai + 16} x={W * 0.68} y={H * 0.6} rot={-12} />}
      </div>
      {a.label && <div style={{ position: 'absolute', left: W * 0.07, top: H * 0.06 }}><Label c={c} teks={a.label} mulai={a.mulai + 2} /></div>}
      {a.layar.length > 0 && (
        <div style={{ position: 'absolute', left: W * 0.07, right: W * 0.07, top: H * 0.6, display: 'flex', justifyContent: 'center' }}>
          <div style={{ background: 'rgba(239,230,207,0.95)', padding: `${18 * u}px ${28 * u}px`, transform: `rotate(-1deg) scale(${pegas(F, a.layar[0].f0 - 2, g.tempo)})`, boxShadow: '0 10px 24px rgba(0,0,0,0.3)' }}>
            <Kinetik c={c} kata={a.layar} ukuran={66 * u} rata="center" warna="#1d1a16" font="Inter Tight" />
          </div>
        </div>
      )}
    </div>
  );
};
