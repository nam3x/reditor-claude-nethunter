// Gaya "retro komputer 90-an" 9:16: desktop CRT (scanline, kelengkungan, RGB split), jendela abu-abu bergaya OS lama
// generik (tanpa logo/merek OS), disket digambar dengan kode. Proyek 05 "ikon Save gambar disket".
// Data kata: src/retro/dk05.json (editor/align_naskah.py). Audio di-mux terpisah.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, random, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import data from './dk05.json';

const D = data as { fps: number; total: number; words: { w: string; s: number; e: number }[] };
export const RETRO_TOTAL = D.total;

const FONT = 'Inter, sans-serif';
const MONO = '"DejaVu Sans Mono", monospace';
const DESK = '#0E7C7B';
const GREY = '#C3C3C3';
const NAVY = '#0A1F7A';
const GREEN = '#39FF6A';
const RED = '#E5383B';
const YEL = '#FFD23F';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const eOut = Easing.out(Easing.cubic);
const sec = (s: number) => Math.round(s * 30);

const useSp = (from: number, damping = 14) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - from, fps, config: { damping, stiffness: 180 } });
};

// ------------------------------------------------------------- CRT
const CRT: React.FC<{ off?: number }> = ({ off = 0 }) => {
  const f = useCurrentFrame();
  const roll = (f * 6) % 1920;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 2px, transparent 2px, transparent 5px)' }} />
      <div style={{ position: 'absolute', left: 0, top: roll - 120, width: 1080, height: 120, background: 'linear-gradient(transparent, rgba(255,255,255,0.05), transparent)' }} />
      <AbsoluteFill style={{ boxShadow: 'inset 0 0 220px rgba(0,0,0,0.75)', borderRadius: 60 }} />
      <AbsoluteFill style={{ background: '#fff', opacity: 0.02 * random(`c${Math.floor(f / 2)}`) }} />
      {off > 0 && <AbsoluteFill style={{ background: '#000', opacity: off }} />}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------- takarir satu kata (RGB split)
const Caption: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const W = D.words;
  let idx = -1;
  for (let i = 0; i < W.length; i++) {
    const end = i + 1 < W.length ? Math.min(W[i + 1].s, W[i].e + 10) : W[i].e + 8;
    if (f >= W[i].s && f < end) idx = i;
  }
  if (idx < 0) return null;
  const w = W[idx];
  const text = w.w.replace(/[.,:?!"]+$/g, '').replace(/^"/, '');
  const sp = spring({ frame: f - w.s, fps, config: { damping: 13, stiffness: 260 } });
  const split = interpolate(f - w.s, [0, 6], [8, 3], clamp);
  return (
    <div style={{
      position: 'absolute', top: 1390, left: 0, width: 1080, textAlign: 'center', fontFamily: FONT, fontWeight: 800,
      fontSize: text.length > 10 ? 96 : 116, color: '#fff', WebkitTextStroke: '16px #000', paintOrder: 'stroke fill',
      transform: `scale(${interpolate(sp, [0, 1], [0.72, 1])})`,
      textShadow: `${split}px 0 0 rgba(255,0,80,0.75), ${-split}px 0 0 rgba(0,220,255,0.75)`,
    }}>{text}</div>
  );
};

// ------------------------------------------------------------- elemen
const Floppy: React.FC<{ size?: number; rotY?: number; shutter?: number }> = ({ size = 440, rotY = 0, shutter = 0 }) => (
  <div style={{ width: size, height: size, transform: `perspective(1200px) rotateY(${rotY}deg)`, filter: 'drop-shadow(0 30px 30px rgba(0,0,0,0.5))' }}>
    <svg viewBox="0 0 100 100" width={size} height={size}>
      <path d="M4 2 H90 L98 10 V96 Q98 98 96 98 H4 Q2 98 2 96 V4 Q2 2 4 2 Z" fill="#1E2430" stroke="#0b0d12" strokeWidth={1} />
      <rect x={26} y={2} width={46} height={30} fill="#2b3240" />
      <rect x={30 + shutter * 18} y={2} width={36} height={28} rx={1} fill="#C9CDD3" stroke="#8a9099" strokeWidth={0.6} />
      <rect x={52 + shutter * 18} y={6} width={9} height={20} fill="#1E2430" />
      <rect x={16} y={44} width={68} height={50} rx={2} fill="#F3F1EA" />
      {[54, 62, 70, 78].map((y) => <line key={y} x1={22} y1={y} x2={78} y2={y} stroke="#9bb3d6" strokeWidth={0.8} />)}
      <text x={22} y={51} fontFamily="DejaVu Sans Mono" fontWeight={700} fontSize={6} fill="#0A1F7A">TUGAS_AKHIR.DOC</text>
      <rect x={6} y={86} width={6} height={6} fill="#0b0d12" />
      <rect x={88} y={86} width={6} height={6} fill="#0b0d12" />
    </svg>
  </div>
);

const SaveIcon: React.FC<{ size: number; color?: string; stroke?: number }> = ({ size, color = '#fff', stroke = 7 }) => (
  <svg viewBox="0 0 100 100" width={size} height={size}>
    <path d="M14 10 H72 L90 28 V86 Q90 90 86 90 H14 Q10 90 10 86 V14 Q10 10 14 10 Z" fill="none" stroke={color} strokeWidth={stroke} strokeLinejoin="round" />
    <rect x={28} y={10} width={36} height={22} fill="none" stroke={color} strokeWidth={stroke} />
    <rect x={26} y={52} width={48} height={38} fill="none" stroke={color} strokeWidth={stroke} />
  </svg>
);

const Handset: React.FC<{ size: number; color?: string }> = ({ size, color = '#fff' }) => (
  <svg viewBox="0 0 100 100" width={size} height={size}>
    <path d="M22 12 C14 14 10 22 12 32 C18 58 42 82 68 88 C78 90 86 86 88 78 L90 70 C91 66 89 63 85 61 L72 55 C68 53 64 54 62 57 L57 63 C44 57 43 56 37 43 L43 38 C46 36 47 32 45 28 L39 15 C37 11 34 9 30 10 Z" fill={color} />
  </svg>
);

const Win: React.FC<{ title: string; x: number; y: number; w: number; h?: number; p?: number; children?: React.ReactNode }> = ({ title, x, y, w, h, p = 1, children }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, boxSizing: 'border-box', background: GREY,
    border: '4px solid', borderColor: '#fff #404040 #404040 #fff', boxShadow: '6px 6px 0 rgba(0,0,0,0.45)',
    transform: `scale(${interpolate(p, [0, 1], [0.5, 1])})`, opacity: Math.min(1, p * 1.6), transformOrigin: 'center' }}>
    <div style={{ background: `linear-gradient(90deg, ${NAVY}, #2a6fd6)`, color: '#fff', fontFamily: MONO, fontWeight: 700, fontSize: 34,
      padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span>{title}</span>
      <span style={{ background: GREY, color: '#000', width: 40, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: '3px solid', borderColor: '#fff #404040 #404040 #fff', fontSize: 28 }}>×</span>
    </div>
    <div style={{ padding: 28, fontFamily: MONO, color: '#000' }}>{children}</div>
  </div>
);

const Btn: React.FC<{ text: string; pressed?: boolean; w?: number; size?: number }> = ({ text, pressed = false, w = 260, size = 40 }) => (
  <div style={{ width: w, padding: '18px 0', textAlign: 'center', background: GREY, fontFamily: MONO, fontWeight: 700, fontSize: size, color: '#000',
    border: '4px solid', borderColor: pressed ? '#404040 #fff #fff #404040' : '#fff #404040 #404040 #fff', outline: '3px solid #000' }}>{text}</div>
);

const Label: React.FC<{ text: string; p: number; y?: number; size?: number; bg?: string; fg?: string }> = ({ text, p, y = 300, size = 64, bg = YEL, fg = '#000' }) => (
  <div style={{ position: 'absolute', top: y, left: 540, transform: `translateX(-50%) scale(${interpolate(p, [0, 1], [0.6, 1])})`, opacity: Math.min(1, p * 1.5),
    background: bg, color: fg, fontFamily: MONO, fontWeight: 800, fontSize: size, padding: '14px 30px', border: '5px solid #000',
    boxShadow: '8px 8px 0 #000', whiteSpace: 'nowrap' }}>{text}</div>
);

const Desktop: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: DESK, transform: `translate(${3 * Math.sin(f / 27)}px,${2 * Math.cos(f / 33)}px)` }}>
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 80, background: GREY, borderTop: '4px solid #fff', display: 'flex', alignItems: 'center', padding: '0 16px', gap: 16 }}>
        <div style={{ padding: '6px 20px', fontFamily: MONO, fontWeight: 800, fontSize: 30, border: '3px solid', borderColor: '#fff #404040 #404040 #fff' }}>Mulai</div>
        <div style={{ marginLeft: 'auto', fontFamily: MONO, fontSize: 28, padding: '6px 16px', border: '3px solid', borderColor: '#404040 #fff #fff #404040' }}>18.30</div>
      </div>
      {children}
    </AbsoluteFill>
  );
};

// HP modern (layar gelap) dengan toolbar dokumen
const ModernPhone: React.FC<{ zoom?: number; glow?: number; children?: React.ReactNode }> = ({ zoom = 1, glow = 0, children }) => (
  <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, #233046, #0b0f17)' }}>
    <div style={{ position: 'absolute', left: 190, top: 210, width: 700, height: 1180, borderRadius: 80, background: '#0d1117', border: '14px solid #2c3442',
      transform: `scale(${zoom})`, transformOrigin: '30% 18%', overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,0.6)' }}>
      <div style={{ height: 150, background: '#161b22', display: 'flex', alignItems: 'center', gap: 34, padding: '40px 40px 0' }}>
        <div style={{ filter: glow ? `drop-shadow(0 0 ${20 * glow}px ${YEL})` : undefined, background: glow ? 'rgba(255,210,63,0.15)' : 'transparent', borderRadius: 16, padding: 8 }}>
          <SaveIcon size={86} color={glow ? YEL : '#e6edf3'} />
        </div>
        <div style={{ width: 70, height: 12, background: '#3b4452', borderRadius: 6 }} />
        <div style={{ width: 70, height: 12, background: '#3b4452', borderRadius: 6 }} />
      </div>
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} style={{ height: 18, background: '#262d38', borderRadius: 9, margin: '34px 44px 0', width: `${60 + ((i * 29) % 35)}%` }} />
      ))}
    </div>
    {children}
  </AbsoluteFill>
);

// ------------------------------------------------------------- adegan
const SceneHook: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, dur], [1.15, 1.45], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const g = 0.6 + 0.4 * Math.sin(f / 4);
  return (
    <ModernPhone zoom={z} glow={g}>
      <Label text="KOK MASIH DISKET?" p={1} y={110} size={66} />
    </ModernPhone>
  );
};

const SceneNeverHeld: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const l = useSp(sec(3.83) - sec(2.67));
  return (
    <Desktop>
      <div style={{ position: 'absolute', left: 320, top: 520 }}>
        <Floppy rotY={f * 4} size={440} />
      </div>
      <Label text="PERNAH PEGANG?" p={l} y={330} />
      {f < 0 && dur}
    </Desktop>
  );
};

const SceneSaving: React.FC<{ dur: number; inch: number }> = ({ dur, inch }) => {
  const f = useCurrentFrame();
  const w = useSp(4);
  const prog = interpolate(f, [8, dur - 4], [0, 1], clamp);
  const ip = useSp(inch, 11);
  return (
    <Desktop>
      <div style={{ position: 'absolute', left: 330, top: 300 }}><Floppy size={420} shutter={interpolate(f, [0, 20], [0, 1], clamp)} /></div>
      {/* penggaris 3,5" */}
      <div style={{ position: 'absolute', left: 330, top: 740, width: 420, opacity: ip, transform: `scaleX(${ip})` }}>
        <div style={{ height: 6, background: YEL }} />
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><div style={{ width: 6, height: 30, background: YEL }} /><div style={{ width: 6, height: 30, background: YEL }} /></div>
        <div style={{ textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 64, color: YEL, textShadow: '4px 4px 0 #000' }}>3,5"</div>
      </div>
      <Win title="Menyimpan..." x={120} y={900} w={840} p={w}>
        <div style={{ fontSize: 32, marginBottom: 18 }}>Menyimpan ke Disket (A:)</div>
        <div style={{ height: 50, border: '3px solid', borderColor: '#404040 #fff #fff #404040', background: '#fff', padding: 4, display: 'flex', gap: 4 }}>
          {Array.from({ length: Math.floor(prog * 20) }).map((_, i) => <div key={i} style={{ width: 34, background: NAVY }} />)}
        </div>
      </Win>
    </Desktop>
  );
};

const SceneCapacity: React.FC = () => {
  const f = useCurrentFrame();
  const w = useSp(0);
  const n = interpolate(f, [6, 26], [0, 1.44], { ...clamp, easing: eOut });
  return (
    <Desktop>
      <Win title="Properti: Disket (A:)" x={110} y={340} w={860} p={w}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
          <Floppy size={200} />
          <div>
            <div style={{ fontSize: 34 }}>Kapasitas:</div>
            <div style={{ fontSize: 150, fontWeight: 800, color: NAVY, lineHeight: 1 }}>{n.toFixed(2).replace('.', ',')}</div>
            <div style={{ fontSize: 60, fontWeight: 800 }}>MB</div>
          </div>
        </div>
      </Win>
    </Desktop>
  );
};

const SceneBigger: React.FC<{ err: number }> = ({ err }) => {
  const f = useCurrentFrame();
  const a = useSp(0), b = useSp(10);
  const grow = interpolate(f, [12, err], [0.2, 1.25], { ...clamp, easing: eOut });
  const e = useSp(err, 10);
  const shake = f >= err && f < err + 8 ? 8 * Math.sin(f * 3) : 0;
  return (
    <Desktop>
      <div style={{ position: 'absolute', left: 90, top: 330, width: 900, fontFamily: MONO, fontWeight: 800, color: '#fff' }}>
        <div style={{ opacity: a, fontSize: 40 }}>💾 Disket</div>
        <div style={{ height: 70, width: 900 * 0.2 * a, background: GREY, border: '4px solid #000', marginTop: 10 }} />
        <div style={{ opacity: b, fontSize: 40, marginTop: 50 }}>📷 Foto dari kamera HP</div>
        <div style={{ height: 70, width: Math.min(1, grow) * 900, background: YEL, border: '4px solid #000', marginTop: 10, transform: `translateX(${shake}px)` }} />
      </div>
      {f >= err && (
        <Win title="Kesalahan" x={150} y={820} w={780} p={e}>
          <div style={{ display: 'flex', gap: 26, alignItems: 'center' }}>
            <div style={{ width: 90, height: 90, borderRadius: 999, background: RED, color: '#fff', fontSize: 70, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</div>
            <div style={{ fontSize: 40, fontWeight: 700 }}>Disket penuh!<br />File terlalu besar.</div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24 }}><Btn text="OK" w={200} /></div>
        </Win>
      )}
    </Desktop>
  );
};

const SceneSony: React.FC<{ dur: number; year: number }> = ({ dur, year }) => {
  const f = useCurrentFrame();
  const lines = ['> berita.txt', '', 'SONY, salah satu pembuat', 'disket terakhir:', 'produksi disket BERHENTI.'];
  const all = lines.join('\n');
  const n = Math.floor(interpolate(f, [4, year - 6], [0, all.length], clamp));
  const y = useSp(year, 10);
  const offP = interpolate(f, [dur - 10, dur], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#050805' }}>
      <AbsoluteFill style={{ transform: `scaleY(${1 - offP * 0.995}) scaleX(${1 - offP * 0.3})` }}>
        <pre style={{ position: 'absolute', left: 80, top: 260, margin: 0, fontFamily: MONO, fontWeight: 700, fontSize: 54, color: GREEN,
          textShadow: `0 0 14px ${GREEN}`, whiteSpace: 'pre-wrap', width: 920 }}>{all.slice(0, n)}<span style={{ opacity: Math.floor(f / 8) % 2 }}>█</span></pre>
        <div style={{ position: 'absolute', top: 840, left: 540, transform: `translateX(-50%) scale(${y})`, fontFamily: MONO, fontWeight: 800,
          fontSize: 220, color: GREEN, textShadow: `0 0 30px ${GREEN}` }}>2011</div>
      </AbsoluteFill>
      {offP > 0 && <div style={{ position: 'absolute', left: 540 - 400 * (1 - offP), top: 958, width: 800 * (1 - offP) + 4, height: 4, background: '#fff', boxShadow: '0 0 30px #fff' }} />}
    </AbsoluteFill>
  );
};

const SceneSymbol: React.FC<{ sym: number }> = ({ sym }) => {
  const f = useCurrentFrame();
  const on = interpolate(f, [0, 14], [0, 1], { ...clamp, easing: eOut });
  const morph = interpolate(f, [sym - 8, sym + 6], [0, 1], clamp);
  const l = useSp(sym);
  const g = 0.7 + 0.3 * Math.sin(f / 5);
  return (
    <AbsoluteFill style={{ background: '#050805' }}>
      <div style={{ position: 'absolute', left: 290, top: 470, transform: `scale(${on})`, filter: `drop-shadow(0 0 ${30 * g}px ${YEL})` }}>
        <div style={{ position: 'absolute', opacity: 1 - morph }}><Floppy size={500} /></div>
        <div style={{ position: 'absolute', opacity: morph }}><SaveIcon size={500} color={YEL} stroke={6} /></div>
      </div>
      <Label text="SIMBOL &quot;SIMPAN&quot;" p={l} y={260} />
    </AbsoluteFill>
  );
};

const ScenePhoneIcon: React.FC = () => {
  const a = useSp(0), b = useSp(16), c = useSp(28);
  return (
    <Desktop>
      <div style={{ position: 'absolute', top: 470, left: 0, width: 1080, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 60 }}>
        <div style={{ transform: `scale(${a})`, width: 300, height: 300, borderRadius: 70, background: '#2FBF71', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 16px 0 rgba(0,0,0,0.35)' }}>
          <Handset size={190} />
        </div>
        <div style={{ transform: `scale(${b})`, fontFamily: MONO, fontWeight: 800, fontSize: 140, color: '#fff', textShadow: '6px 6px 0 #000' }}>=</div>
        <div style={{ transform: `scale(${c}) rotate(-18deg)`, width: 300, height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Handset size={280} color="#1b1b1b" />
        </div>
      </div>
      <Label text="GAGANG TELEPON JADUL" p={c} y={300} size={56} />
    </Desktop>
  );
};

const SceneMeaning: React.FC = () => {
  const items: [React.ReactNode, string][] = [
    [<SaveIcon key="s" size={130} />, 'Simpan'],
    [<Handset key="h" size={130} />, 'Telepon'],
    [<div key="m" style={{ width: 130, height: 90, border: '8px solid #fff', position: 'relative' }}><div style={{ position: 'absolute', left: 4, top: -24, width: 84, height: 84, borderRight: '8px solid #fff', borderBottom: '8px solid #fff', transform: 'rotate(45deg) scale(0.75)' }} /></div>, 'Surat'],
    [<div key="c" style={{ width: 140, height: 100, border: '8px solid #fff', borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: 46, height: 46, borderRadius: 99, border: '8px solid #fff' }} /></div>, 'Kamera'],
  ];
  return (
    <Desktop>
      <div style={{ position: 'absolute', top: 330, left: 120, width: 840, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 50 }}>
        {items.map(([ic, t], i) => <Cell key={t} i={i} ic={ic} t={t} />)}
      </div>
    </Desktop>
  );
};
const Cell: React.FC<{ i: number; ic: React.ReactNode; t: string }> = ({ i, ic, t }) => {
  const p = useSp(i * 6);
  const ok = useSp(20 + i * 6, 10);
  return (
    <div style={{ height: 300, background: 'rgba(0,0,0,0.35)', border: '4px solid #fff', display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', gap: 16, transform: `scale(${p})`, position: 'relative' }}>
      {ic}
      <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 40, color: '#fff' }}>{t}</div>
      <div style={{ position: 'absolute', right: -18, top: -18, width: 70, height: 70, borderRadius: 99, background: '#2FBF71', border: '4px solid #000',
        transform: `scale(${ok})`, color: '#fff', fontSize: 44, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✓</div>
    </div>
  );
};

const ScenePoll: React.FC = () => {
  const w = useSp(0);
  return (
    <Desktop>
      <Win title="Pertanyaan" x={90} y={380} w={900} p={w}>
        <div style={{ display: 'flex', gap: 26, alignItems: 'center' }}>
          <Floppy size={150} />
          <div style={{ fontSize: 52, fontWeight: 800 }}>Pernah lihat disket asli?</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 40, marginTop: 34 }}>
          <Btn text="PERNAH" w={300} size={46} /><Btn text="BELUM" w={300} size={46} />
        </div>
      </Win>
    </Desktop>
  );
};

const SceneFollow: React.FC<{ tap: number }> = ({ tap }) => {
  const f = useCurrentFrame();
  const w = useSp(0);
  const pressed = f >= tap;
  return (
    <Desktop>
      <Win title="Cetakinds" x={110} y={320} w={860} p={w}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
          <div style={{ width: 210, height: 210, background: '#fff', border: '3px solid', borderColor: '#404040 #fff #fff #404040', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Img src={staticFile('brand/logo.png')} style={{ width: 190, height: 190, objectFit: 'contain' }} />
          </div>
          <div>
            <div style={{ fontSize: 54, fontWeight: 800 }}>Cetakinds</div>
            <div style={{ fontSize: 32, marginTop: 8 }}>1 "kok bisa" tiap hari</div>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 34 }}><Btn text={pressed ? 'DIIKUTI ✓' : 'IKUTI'} pressed={pressed} w={440} size={52} /></div>
      </Win>
      {f > tap - 16 && f < tap + 14 && (
        <svg width={70} height={90} style={{ position: 'absolute', left: 560, top: 850 + interpolate(f, [tap - 16, tap - 2], [160, 0], clamp) }}>
          <path d="M5 5 L5 75 L22 58 L34 85 L46 80 L34 53 L58 53 Z" fill="#fff" stroke="#000" strokeWidth={5} />
        </svg>
      )}
    </Desktop>
  );
};

const Chip: React.FC<{ text: string; from: number; dur: number }> = ({ text, from, dur }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [from, from + 8, from + dur - 8, from + dur], [0, 1, 1, 0], clamp);
  if (op <= 0) return null;
  return (
    <div style={{ position: 'absolute', top: 1590, left: 540, transform: 'translateX(-50%)', opacity: op, background: 'rgba(0,0,0,0.78)', color: '#fff',
      fontFamily: 'Poppins, Inter, sans-serif', fontWeight: 700, fontSize: 30, padding: '10px 24px', borderRadius: 999, whiteSpace: 'nowrap' }}>{text}</div>
  );
};

// ------------------------------------------------------------- susunan
type Sc = { from: number; to: number; el: (dur: number) => React.ReactNode; glitch?: boolean };
const SCENES: Sc[] = [
  { from: 0, to: sec(2.67), el: (d) => <SceneHook dur={d} /> },
  { from: sec(2.67), to: sec(5.83), el: (d) => <SceneNeverHeld dur={d} />, glitch: true },
  { from: sec(5.83), to: sec(9.23), el: (d) => <SceneSaving dur={d} inch={sec(6.27) - sec(5.83)} /> },
  { from: sec(9.23), to: sec(11.83), el: () => <SceneCapacity /> },
  { from: sec(11.83), to: sec(15.03), el: () => <SceneBigger err={sec(14.03) - sec(11.83)} /> },
  { from: sec(15.03), to: sec(19.2), el: (d) => <SceneSony dur={d} year={sec(18.33) - sec(15.03)} />, glitch: true },
  { from: sec(19.2), to: sec(22.73), el: () => <SceneSymbol sym={sec(21.87) - sec(19.2)} /> },
  { from: sec(22.73), to: sec(25.37), el: () => <ScenePhoneIcon /> },
  { from: sec(25.37), to: sec(27.73), el: () => <SceneMeaning /> },
  { from: sec(27.73), to: sec(30.73), el: () => <ScenePoll /> },
  { from: sec(30.73), to: sec(34.07), el: () => <SceneFollow tap={sec(31.07) - sec(30.73)} /> },
  { from: sec(34.07), to: D.total, el: (d) => <SceneHook dur={d} />, glitch: true },
];

const Glitch: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const k = f - at;
  if (k < -2 || k > 6) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} style={{ position: 'absolute', left: 0, top: random(`g${at}-${i}-${k}`) * 1920, width: 1080, height: 20 + random(`h${at}-${i}`) * 70,
          background: i % 2 ? 'rgba(255,0,80,0.35)' : 'rgba(0,220,255,0.35)', transform: `translateX(${(random(`x${at}-${i}-${k}`) - 0.5) * 120}px)` }} />
      ))}
    </AbsoluteFill>
  );
};

export const RetroPC: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {SCENES.map((s, i) => (
        <Sequence key={i} from={s.from} durationInFrames={Math.max(1, s.to - s.from)} layout="none">
          <AbsoluteFill>{s.el(s.to - s.from)}</AbsoluteFill>
        </Sequence>
      ))}
      {SCENES.slice(1).map((s, i) => (s.glitch ? <Glitch key={i} at={s.from} /> : (() => {
        const o = interpolate(f, [s.from - 1, s.from, s.from + 4], [0, 0.3, 0], clamp);
        return o > 0 ? <AbsoluteFill key={i} style={{ background: '#fff', opacity: o }} /> : null;
      })()))}
      <CRT />
      <Caption />
      <Chip text="Sumber: eWeek · Sony to End Production of Floppy Disks" from={sec(9.23)} dur={sec(2.6)} />
      <Chip text="Sumber: Computerworld · Sony to halt floppy disk sales in 2011" from={sec(15.03)} dur={sec(4.1)} />
      <div style={{ position: 'absolute', right: 40, top: 60, color: '#fff', opacity: 0.55, fontFamily: FONT, fontWeight: 800, fontSize: 34, textShadow: '0 2px 6px #000' }}>cetakinds</div>
    </AbsoluteFill>
  );
};
