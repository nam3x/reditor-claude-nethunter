import React from 'react';
import { interpolate } from 'remotion';
import { D, ff } from './bersama';
import { clamp, pegas } from './gerak';
import type { Gaya } from './tipe';

/**
 * Takarir karaoke seluruh voiceover (frasa 2–4 kata, kata yang sedang diucapkan disorot).
 * Gaya: `sorot-biru` (kapital putih, kata aktif dalam kotak biru — gaya kolase arsip),
 * `kapital-kuning` (kapital tebal bergaris, kata kunci kuning — gaya animasi motivasi),
 * `putih-tegas` (huruf biasa, kata aktif terang, sisanya redup — gaya editorial).
 */
export const TakarirKaraoke: React.FC<{ g: Gaya; F: number; W: number; H: number }> = ({ g, F, W, H }) => {
  const gaya = g.takarir ?? 'none';
  if (gaya === 'none' || !D.takarir?.length) return null;
  const blok = D.takarir.find((b) => F >= b.f0 && F < b.f1);
  if (!blok) return null;
  const u = Math.min(W, H) / 1080;
  const masuk = pegas(F, blok.f0, 'cepat');
  const keluar = interpolate(F, [blok.f1 - 3, blok.f1], [1, 0.0], clamp);
  const aktif = [...blok.kata].reverse().find((k) => F >= k.f0);
  const dasar: React.CSSProperties = {
    position: 'absolute', left: W * 0.08, right: W * 0.08, top: H * (gaya === 'kapital-kuning' ? 0.7 : 0.76), display: 'flex', flexWrap: 'wrap',
    justifyContent: 'center', alignItems: 'center', columnGap: 14 * u, rowGap: 8 * u, transform: `scale(${0.85 + 0.15 * Math.min(1, masuk)})`, opacity: keluar, zIndex: 50,
  };
  if (gaya === 'sorot-biru') {
    return (
      <div style={dasar}>
        {blok.kata.map((k, i) => {
          const on = k === aktif || k.tekan;
          return (
            <span key={i} style={{ fontFamily: ff('Inter Tight'), fontWeight: 800, fontSize: 60 * u, color: '#fff', textTransform: 'uppercase', letterSpacing: -0.5 * u,
              padding: `${2 * u}px ${10 * u}px`, borderRadius: 6 * u, background: on ? '#1f6fe0' : 'transparent',
              textShadow: on ? 'none' : `0 ${3 * u}px ${10 * u}px rgba(0,0,0,0.85), 0 0 ${2 * u}px #000` }}>{k.w}</span>
          );
        })}
      </div>
    );
  }
  if (gaya === 'kapital-kuning') {
    return (
      <div style={dasar}>
        {blok.kata.map((k, i) => {
          const on = k === aktif;
          return (
            <span key={i} style={{ fontFamily: ff('Poppins'), fontWeight: 800, fontSize: (on ? 84 : 76) * u, textTransform: 'uppercase',
              color: k.tekan || on ? '#ffd23f' : '#ffffff', WebkitTextStroke: `${10 * u}px #121022`, paintOrder: 'stroke fill',
              transform: on ? `translateY(${-6 * u}px)` : 'none' }}>{k.w}</span>
          );
        })}
      </div>
    );
  }
  return (
    <div style={dasar}>
      {blok.kata.map((k, i) => (
        <span key={i} style={{ fontFamily: ff('Inter Tight'), fontWeight: 700, fontSize: 62 * u, letterSpacing: -1.5 * u, color: '#fff',
          opacity: F >= k.f0 ? 1 : 0.45, textShadow: `0 ${3 * u}px ${14 * u}px rgba(0,0,0,0.7)` }}>{k.w}</span>
      ))}
    </div>
  );
};
