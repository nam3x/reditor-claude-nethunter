// TeksLayar: kartu teks besar untuk video TANPA VO (manifest "teksLayar", diteruskan lewat plan.json "teks").
// Teks digambar di Remotion (bukan di mesin 3D) supaya revisi teks tidak memaksa render ulang adegan 3D.
// Jenis kartu: hook | judul (nomor bahaya) | aman (cara aman, centang hijau) | twist (merah, getar) | stat (angka besar) | cta.
// `**kata**` = sorotan warna aksen; '·' di teks memecah jadi daftar bertumpuk. Posisi di sepertiga atas (aksi 3D di tengah).
import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp, FONT } from '../kit';

export type Kartu = { a: number; b: number; teks: string; sub?: string; jenis?: string; no?: number };

const AKSEN: Record<string, string> = { hook: '#FFD23A', judul: '#FFD23A', aman: '#3DDC84', twist: '#FF4A3A', stat: '#FFD23A', cta: '#FFD23A' };

const Kata: React.FC<{ teks: string; at: number; size: number; aksen: string; fps: number; f: number }> = ({ teks, at, size, aksen, fps, f }) => {
  const parts = teks.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  let k = 0;
  return (
    <>
      {parts.map((p, pi) => {
        const hl = p.startsWith('**');
        const ws = p.replace(/\*\*/g, '').split(/(\s+)/);
        return ws.map((w, wi) => {
          if (!w.trim()) return <span key={`${pi}-${wi}`}>{w}</span>;
          const sp = spring({ frame: f - at - 3 * k++, fps, config: { damping: 13, stiffness: 230 } });
          return (
            <span key={`${pi}-${wi}`} style={{ display: 'inline-block', color: hl ? aksen : undefined, opacity: Math.min(1, sp * 1.5),
              transform: `translateY(${(1 - sp) * size * 0.45}px) scale(${0.7 + 0.3 * sp})` }}>{w}</span>
          );
        });
      })}
    </>
  );
};

const Satu: React.FC<{ c: Kartu }> = ({ c }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const A = Math.round(c.a * 30), B = Math.round(c.b * 30);
  if (f < A || f >= B) return null;
  const jenis = c.jenis || 'hook';
  const aksen = AKSEN[jenis] || '#FFD23A';
  const keluar = interpolate(f, [B - 6, B], [1, 0], clamp);
  const masuk = spring({ frame: f - A, fps, config: { damping: 14, stiffness: 200 } });
  const t = f / 30;
  const drift = Math.sin(t * 1.6) * 4;
  const getar = jenis === 'twist' ? Math.sin(f * 2.1) * 6 * Math.exp(-(f - A) / 8) : 0;
  const items = c.teks.split('·').map((s) => s.trim()).filter(Boolean);
  const daftar = items.length > 1;
  const size = jenis === 'stat' ? 84 : daftar ? 58 : c.teks.replace(/\*/g, '').length > 30 ? 70 : 84;
  const stroke = { WebkitTextStroke: '10px #111', paintOrder: 'stroke fill' as const, textShadow: '0 8px 24px rgba(0,0,0,0.45)' };
  return (
    <div style={{ position: 'absolute', top: jenis === 'cta' ? 480 : 210, left: 60, width: 960, textAlign: 'center', fontFamily: FONT, fontWeight: 800, color: '#fff',
      opacity: keluar, transform: `translate(${getar}px, ${drift}px)`, lineHeight: 1.08 }}>
      {jenis === 'judul' && c.no != null && (
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 132, height: 132, borderRadius: 999,
          background: aksen, color: '#111', fontSize: 92, marginBottom: 18, border: '7px solid #111',
          transform: `scale(${masuk}) rotate(${(1 - masuk) * -40}deg)` }}>{c.no}</div>
      )}
      {jenis === 'aman' && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, background: aksen, color: '#0b2a17', fontSize: 40,
          padding: '10px 28px', borderRadius: 999, marginBottom: 20, border: '5px solid #111', transform: `scale(${masuk})` }}>✓ CARA AMAN</div>
      )}
      {daftar ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
          {items.map((it, i) => {
            const sp = spring({ frame: f - A - 10 * i, fps, config: { damping: 14, stiffness: 200 } });
            return (
              <div key={i} style={{ background: 'rgba(12,14,18,0.82)', borderRadius: 26, padding: '14px 30px', fontSize: size, width: 900,
                boxSizing: 'border-box', borderLeft: `14px solid ${aksen}`, textAlign: 'left', opacity: Math.min(1, sp * 1.5),
                transform: `translateX(${(1 - sp) * 120}px)` }}>{it.replace(/\*\*/g, '')}</div>
            );
          })}
        </div>
      ) : (
        <div style={{ fontSize: size, ...stroke, color: jenis === 'twist' ? aksen : '#fff' }}>
          <Kata teks={c.teks} at={A} size={size} aksen={aksen} fps={fps} f={f} />
        </div>
      )}
      {c.sub && (
        <div style={{ marginTop: 18, fontSize: 44, fontWeight: 600, color: '#f2f2f2', ...stroke, WebkitTextStroke: '7px #111',
          opacity: interpolate(f, [A + 8, A + 16], [0, 1], clamp) }}>{c.sub}</div>
      )}
    </div>
  );
};

export const TeksLayar: React.FC<{ kartu: Kartu[] }> = ({ kartu }) => (
  <>{kartu.map((c, i) => <Satu key={i} c={c} />)}</>
);
