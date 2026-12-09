import React from 'react';
import { interpolate } from 'remotion';
import { Kinetik, ff, type Ctx } from '../bersama';
import { acak, clamp, easeInOut, maju, pegas } from '../gerak';

/**
 * Dunia "UI kinetik" — mockup HP generik di atas meja kayu dengan bayangan kerai (layar kunci jam besar + stiker
 * ucapan, chat, atau catatan yang diketik), dan tombol kapsul neon yang menyala satu per satu. UI sengaja generik,
 * bukan tampilan merek mana pun.
 */

export const LatarUI: React.FC<{ c: Ctx }> = ({ c }) => {
  const { W } = c;
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 40%, #1b1f26 0%, #0b0d10 70%)' }}>
      <div style={{ position: 'absolute', inset: 0, background: `repeating-linear-gradient(115deg, rgba(255,255,255,0.025) 0 ${W * 0.06}px, transparent ${W * 0.06}px ${W * 0.12}px)` }} />
    </div>
  );
};

const Meja: React.FC<{ c: Ctx }> = ({ c }) => {
  const { W, F, a } = c;
  const geser = (F - a.mulai) * 0.6;
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, #b7824b 0%, #8e5f31 60%, #6d4521 100%)' }}>
      <div style={{ position: 'absolute', inset: 0, opacity: 0.25, background: 'repeating-linear-gradient(92deg, #5a3816 0 2px, transparent 2px 22px, #5a3816 22px 23px, transparent 23px 61px)' }} />
      {/* bayangan kerai jendela */}
      <div style={{ position: 'absolute', inset: '-20%', transform: `rotate(-28deg) translateX(${geser}px)`,
        background: `repeating-linear-gradient(90deg, rgba(0,0,0,0.38) 0 ${W * 0.09}px, rgba(255,226,170,0.08) ${W * 0.09}px ${W * 0.2}px)` }} />
    </div>
  );
};

const Layar: React.FC<{ c: Ctx; lebar: number }> = ({ c, lebar }) => {
  const { a, F, g } = c;
  const hp = a.hp ?? { mode: 'jam' as const };
  const s = lebar / 400;
  if (hp.mode === 'catatan') {
    const terketik = a.layar.filter((k) => F >= k.f0).map((k) => k.w).join(' ');
    return (
      <div style={{ position: 'absolute', inset: 0, background: '#fff', color: '#111', fontFamily: ff('Inter'), padding: `${28 * s}px ${24 * s}px` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15 * s, fontWeight: 600 }}><span>02:00</span><span>▮▮▮ ◔ ▬</span></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 26 * s, fontSize: 24 * s, color: '#333' }}><span>‹</span><span>↶ ⤴ ⋯</span></div>
        <div style={{ fontSize: 38 * s, fontWeight: 700, marginTop: 22 * s }}>{hp.judul ?? 'Ide'}</div>
        <div style={{ fontSize: 22 * s, marginTop: 16 * s, lineHeight: 1.45, color: '#222' }}>
          {terketik}<span style={{ opacity: Math.floor(F / 8) % 2 ? 1 : 0, color: '#2f7cf6' }}>|</span>
        </div>
      </div>
    );
  }
  if (hp.mode === 'chat') {
    return (
      <div style={{ position: 'absolute', inset: 0, background: '#f2f2f6', fontFamily: ff('Inter'), padding: `${70 * s}px ${16 * s}px`, display: 'flex', flexDirection: 'column', gap: 10 * s, justifyContent: 'flex-end' }}>
        {(hp.pesan ?? []).filter((m) => F >= m.f).map((m, i) => {
          const p = pegas(F, m.f, g.tempo);
          const kanan = (m.dari ?? (i % 2 ? 'kiri' : 'kanan')) === 'kanan';
          return (
            <div key={i} style={{ alignSelf: kanan ? 'flex-end' : 'flex-start', maxWidth: '78%', background: kanan ? '#2f7cf6' : '#e3e3e8', color: kanan ? '#fff' : '#111',
              borderRadius: 20 * s, padding: `${10 * s}px ${14 * s}px`, fontSize: 21 * s, transform: `scale(${p})`, transformOrigin: kanan ? 'right bottom' : 'left bottom' }}>{m.teks}</div>
          );
        })}
      </div>
    );
  }
  // jam (layar kunci)
  const jam = hp.jam ?? '11:54';
  const ps = pegas(F, a.mulai + 14, g.tempo);
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #2b2f36, #121418)', color: '#d9dde3', fontFamily: ff('Inter Tight'), textAlign: 'center' }}>
      <div style={{ marginTop: 48 * s, fontSize: 16 * s, fontWeight: 600, opacity: 0.8 }}>{hp.tanggal ?? 'Min, 8 Des'}</div>
      <div style={{ fontSize: 150 * s, fontWeight: 700, letterSpacing: -9 * s, lineHeight: 0.95, transform: 'scaleY(1.25)', marginTop: 18 * s }}>
        {jam.split(':')[0]}<br />{jam.split(':')[1] ?? ''}
      </div>
      {hp.stiker && (
        <div style={{ position: 'absolute', left: '22%', top: '52%', width: '56%', background: '#fffdf4', color: '#111', fontFamily: ff('JetBrains Mono'), fontWeight: 500,
          fontSize: 26 * s, padding: 14 * s, transform: `rotate(-6deg) scale(${ps})`, boxShadow: '0 6px 0 rgba(0,0,0,0.35)', lineHeight: 1.15,
          clipPath: 'polygon(0 8%, 10% 0, 30% 6%, 52% 0, 75% 5%, 100% 0, 96% 40%, 100% 70%, 92% 100%, 60% 94%, 40% 100%, 30% 88%, 18% 100%, 4% 92%, 0 60%)' }}>
          {hp.stiker.toLocaleUpperCase('id-ID')}
        </div>
      )}
      <div style={{ position: 'absolute', bottom: 22 * s, left: 0, right: 0, display: 'flex', justifyContent: 'space-between', padding: `0 ${40 * s}px`, fontSize: 22 * s, opacity: 0.8 }}>
        <span>◉</span><span>◎</span>
      </div>
    </div>
  );
};

export const AdeganHP: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, u, W, H, F, g } = c;
  const lokal = F - a.mulai;
  const dur = a.selesai - a.mulai;
  const lebar = W * 0.58;
  const tinggi = lebar * 2.08;
  const masuk = pegas(F, a.mulai, g.tempo);
  const ry = interpolate(lokal, [0, dur], [-9, 7], { ...clamp, easing: easeInOut });
  const rx = interpolate(lokal, [0, dur], [14, 6], clamp);
  const gelembung = a.hp?.mode === 'jam' && a.layar.length > 0;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', perspective: 1800 * u }}>
      <Meja c={c} />
      <div style={{ position: 'absolute', left: W / 2 - lebar / 2, top: H * 0.47 - tinggi / 2, width: lebar, height: tinggi,
        transform: `translateY(${(1 - masuk) * 60}%) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${-6 + lokal * 0.03}deg)`, transformStyle: 'preserve-3d' }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: 62 * u, background: '#0c0c0e', boxShadow: `${40 * u}px ${60 * u}px ${70 * u}px rgba(0,0,0,0.55), inset 0 0 0 ${3 * u}px #3a3a40` }} />
        <div style={{ position: 'absolute', inset: 14 * u, borderRadius: 50 * u, overflow: 'hidden' }}>
          <Layar c={c} lebar={lebar - 28 * u} />
          <div style={{ position: 'absolute', left: '50%', top: 14 * u, width: 110 * u, height: 32 * u, marginLeft: -55 * u, borderRadius: 99, background: '#000' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.14) 0%, transparent 35%)' }} />
        </div>
      </div>
      {gelembung && (
        <div style={{ position: 'absolute', left: W * 0.3, top: H * 0.66, maxWidth: W * 0.62, background: '#2f7cf6', borderRadius: 34 * u, padding: `${18 * u}px ${26 * u}px`,
          transform: `scale(${pegas(F, a.layar[0].f0 - 2, g.tempo)})`, transformOrigin: 'left bottom', boxShadow: '0 12px 24px rgba(0,0,0,0.35)' }}>
          <Kinetik c={c} kata={a.layar} ukuran={44 * u} warna="#ffffff" font="Inter" bobot={600} />
        </div>
      )}
      {a.hp?.mode !== 'jam' && a.layar.length > 0 && a.hp?.mode !== 'catatan' && (
        <div style={{ position: 'absolute', left: W * 0.07, right: W * 0.07, top: H * 0.06, display: 'flex', justifyContent: 'center' }}>
          <Kinetik c={c} kata={a.layar} ukuran={78 * u} rata="center" warna="#ffffff" font="Inter Tight" />
        </div>
      )}
    </div>
  );
};

const WARNA_PIL = ['#39ff6a', '#ff3b30', '#ff8a1f', '#39ff6a', '#ff3b30'];

export const AdeganPil: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, u, W, H, F, g } = c;
  const daftar: { teks: string; f: number; warna?: string }[] = a.pil ?? a.layar.map((k) => ({ teks: k.w, f: k.f0 }));
  const lokal = F - a.mulai;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#060708' }}>
      <div style={{ position: 'absolute', left: W * 0.06, right: W * 0.06, top: H * 0.3, display: 'flex', flexWrap: 'wrap', gap: 30 * u, justifyContent: 'center',
        transform: `rotate(-4deg) scale(${1.04 - lokal * 0.0006})` }}>
        {daftar.map((p, i) => {
          const w = p.warna ?? WARNA_PIL[i % WARNA_PIL.length];
          const on = maju(F, p.f, 6);
          const pop = pegas(F, p.f, g.tempo);
          const panah = acak(i * 7) > 0.65;
          const kelip = 0.85 + Math.sin((F + i * 9) / 3) * 0.06;
          return (
            <React.Fragment key={i}>
              <div style={{ border: `${7 * u}px solid ${w}`, borderRadius: 999, padding: `${22 * u}px ${44 * u}px`, fontFamily: ff('Inter Tight'), fontWeight: 800,
                fontSize: 72 * u, letterSpacing: -2 * u, color: on > 0.5 ? w : '#1b1d1f', transform: `scale(${0.7 + 0.3 * Math.min(1, pop)})`,
                boxShadow: on > 0.5 ? `0 0 ${30 * u}px ${w}, inset 0 0 ${24 * u}px ${w}55` : 'none', textShadow: on > 0.5 ? `0 0 ${20 * u}px ${w}` : 'none', opacity: 0.35 + 0.65 * on * kelip }}>
                {p.teks}
              </div>
              {panah && (
                <div style={{ width: 130 * u, height: 130 * u, borderRadius: 99, background: on > 0.5 ? '#ff8a1f' : '#2a1a0c', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 80 * u, color: '#060708', fontWeight: 900, boxShadow: on > 0.5 ? `0 0 ${30 * u}px #ff8a1f` : 'none', transform: `scale(${Math.min(1, pop)})` }}>→</div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
