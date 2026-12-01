// Gaya "grid kisah nyata" 9:16: latar grid bergelombang atas-bawah, kotak konten 1080x1080 di tengah,
// takarir satu kata (Inter 800 putih + outline hitam). Proyek 01 "lubang di samping colokan HP".
// Data kata: src/grid/g01.json (analisis/grid01/prep.py). Audio di-mux terpisah (render --muted).
import React from 'react';
import {
  AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile,
  useCurrentFrame, useVideoConfig,
} from 'remotion';
import data from './g01.json';

const D = data as { fps: number; total: number; words: { w: string; s: number; e: number }[] };
export const GRID_TOTAL = D.total;

const FONT = 'Inter, sans-serif';
const RED = '#E5383B';
const GREEN = '#2FBF71';
const YEL = '#FFD23F';
const BOX_Y = 420; // kotak konten 420..1500
const BOX = 1080;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const eOut = Easing.out(Easing.cubic);
const sec = (s: number) => Math.round(s * 30);

// ------------------------------------------------------------- grid bergelombang
export const GridBand: React.FC<{ y0: number; h: number }> = ({ y0, h }) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const step = 92;
  const paths: string[] = [];
  for (let i = -1; i <= 12; i++) {
    let d = '';
    for (let k = 0; k <= 24; k++) {
      const y = (h * k) / 24;
      const x = i * step + 22 * Math.sin(y / 70 + t * 1.3 + i * 0.6) + 8 * Math.sin(t * 0.7 + i);
      d += `${k ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    }
    paths.push(d);
  }
  for (let j = 0; j <= Math.ceil(h / step); j++) {
    let d = '';
    for (let k = 0; k <= 30; k++) {
      const x = (1080 * k) / 30;
      const y = j * step + 14 + 16 * Math.sin(x / 110 + t * 1.1 + j * 0.9);
      d += `${k ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    }
    paths.push(d);
  }
  return (
    <svg width={1080} height={h} style={{ position: 'absolute', top: y0, left: 0 }}>
      {paths.map((d, i) => (
        <path key={i} d={d} stroke="#d9d9d9" strokeOpacity={0.85} strokeWidth={4} fill="none" />
      ))}
    </svg>
  );
};

// ------------------------------------------------------------- takarir satu kata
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
  const sc = interpolate(sp, [0, 1], [0.72, 1]);
  return (
    <div
      style={{
        position: 'absolute', top: 1140, left: 0, width: 1080, textAlign: 'center',
        fontFamily: FONT, fontWeight: 800, fontSize: text.length > 10 ? 92 : 112, color: '#fff',
        WebkitTextStroke: '16px #000', paintOrder: 'stroke fill', letterSpacing: -1,
        transform: `scale(${sc})`, lineHeight: 1.1,
        textShadow: '0 6px 18px rgba(0,0,0,0.55)',
      }}
    >
      {text}
    </div>
  );
};

// ------------------------------------------------------------- elemen grafis
const Needle: React.FC<{ x: number; y: number; rot?: number; scale?: number }> = ({ x, y, rot = -35, scale = 1 }) => (
  <g transform={`translate(${x},${y}) rotate(${rot}) scale(${scale})`}>
    {/* ujung di (0,0), batang ke kanan, cincin di ujung belakang */}
    <rect x={0} y={-5} width={330} height={10} rx={5} fill="url(#steel)" />
    <ellipse cx={385} cy={0} rx={62} ry={38} fill="none" stroke="url(#steel)" strokeWidth={14} />
  </g>
);

const Defs: React.FC = () => (
  <defs>
    <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#f2f4f7" />
      <stop offset="0.5" stopColor="#9aa3ad" />
      <stop offset="1" stopColor="#e4e7eb" />
    </linearGradient>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#5a6170" />
      <stop offset="0.45" stopColor="#2b2f38" />
      <stop offset="1" stopColor="#14161b" />
    </linearGradient>
    <radialGradient id="bg" cx="0.5" cy="0.45" r="0.75">
      <stop offset="0" stopColor="#2a2f3a" />
      <stop offset="1" stopColor="#07080b" />
    </radialGradient>
  </defs>
);

// HP dilihat dari sisi bawah: colokan USB-C di tengah, lubang mikrofon kiri, grill speaker kanan
const PhoneBottom: React.FC = () => (
  <g>
    <rect x={90} y={470} width={900} height={150} rx={75} fill="url(#body)" stroke="#6b7280" strokeWidth={3} />
    <rect x={465} y={520} width={150} height={50} rx={25} fill="#050506" stroke="#8a929c" strokeWidth={4} />
    <rect x={490} y={538} width={100} height={14} rx={7} fill="#1d2027" />
    <circle cx={385} cy={545} r={11} fill="#020203" stroke="#7b838e" strokeWidth={3} />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <circle key={i} cx={700 + i * 34} cy={545} r={9} fill="#020203" stroke="#59606a" strokeWidth={2} />
    ))}
  </g>
);

// HP dilihat dari samping: baki SIM bergaris tepi tipis + lubang kecil
const PhoneSide: React.FC<{ trayOut?: number }> = ({ trayOut = 0 }) => (
  <g>
    <rect x={60} y={480} width={960} height={120} rx={60} fill="url(#body)" stroke="#6b7280" strokeWidth={3} />
    {/* baki keluar ke bawah */}
    <g transform={`translate(0,${trayOut * 150})`}>
      {trayOut > 0 && <rect x={380} y={510} width={330} height={60 + trayOut * 0} rx={14} fill="#3a3f4a" stroke="#9aa3ad" strokeWidth={3} />}
      {trayOut > 0.3 && <rect x={470} y={520} width={110} height={40} rx={5} fill="#c9a227" opacity={trayOut} />}
    </g>
    <rect x={380} y={522} width={330} height={36} rx={14} fill="none" stroke="#a4acb6" strokeWidth={3} opacity={1 - trayOut} />
    <circle cx={410} cy={540} r={7} fill="#020203" stroke="#8a929c" strokeWidth={2} opacity={1 - trayOut} />
    <rect x={800} y={516} width={120} height={48} rx={22} fill="#3b404b" stroke="#7b838e" strokeWidth={2} />
  </g>
);

// lingkaran merah yang digambar perlahan
const DrawCircle: React.FC<{ cx: number; cy: number; rx: number; ry: number; p: number; color?: string }> = ({ cx, cy, rx, ry, p, color = RED }) => {
  const len = 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2) + 40;
  return (
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={color} strokeWidth={10} strokeLinecap="round"
      strokeDasharray={len} strokeDashoffset={len * (1 - p)} transform={`rotate(-8 ${cx} ${cy})`} />
  );
};

const Label: React.FC<{ x: number; y: number; text: string; p: number; color?: string; fg?: string; size?: number }> = ({ x, y, text, p, color = RED, fg = '#fff', size = 54 }) => (
  <div style={{
    position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${interpolate(p, [0, 1], [0.6, 1])})`,
    opacity: p, background: color, color: fg, fontFamily: FONT, fontWeight: 800, fontSize: size,
    padding: '10px 26px', borderRadius: 14, whiteSpace: 'nowrap', boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
  }}>{text}</div>
);

const Chip: React.FC<{ text: string; from: number; dur: number }> = ({ text, from, dur }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [from, from + 8, from + dur - 8, from + dur], [0, 1, 1, 0], clamp);
  if (op <= 0) return null;
  return (
    <div style={{
      position: 'absolute', top: 1400, left: 540, transform: 'translateX(-50%)', opacity: op,
      background: 'rgba(10,10,12,0.72)', color: '#fff', fontFamily: 'Poppins, Inter, sans-serif', fontWeight: 700,
      fontSize: 30, padding: '10px 24px', borderRadius: 999, whiteSpace: 'nowrap', border: '1px solid rgba(255,255,255,0.18)',
    }}>{text}</div>
  );
};

const useSp = (from: number, damping = 14) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - from, fps, config: { damping, stiffness: 180 } });
};

// kamera: push-in pelan + drift tangan
const Cam: React.FC<{ dur: number; z0?: number; z1?: number; ox?: number; oy?: number; children: React.ReactNode }> = ({ dur, z0 = 1, z1 = 1.08, ox = 540, oy = 540, children }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, dur], [z0, z1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const dx = 6 * Math.sin(f / 23), dy = 5 * Math.cos(f / 29);
  return (
    <AbsoluteFill style={{ transform: `translate(${dx}px,${dy}px) scale(${z})`, transformOrigin: `${ox}px ${oy}px` }}>
      {children}
    </AbsoluteFill>
  );
};

const Stage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={BOX} height={BOX} style={{ position: 'absolute', inset: 0 }}>
    <Defs />
    <rect width={BOX} height={BOX} fill="url(#bg)" />
    {children}
  </svg>
);

// ------------------------------------------------------------- adegan (frame lokal)
// S1 & S9: jarum mendekati lubang mikrofon lalu berhenti, X merah saat "bukan lubang reset"
const SceneNeedle: React.FC<{ dur: number; xAt?: number; loop?: boolean }> = ({ dur, xAt, loop }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, loop ? dur : 70], [0, 1], { ...clamp, easing: eOut });
  const tipX = interpolate(p, [0, 1], [80, 395]);
  const tipY = interpolate(p, [0, 1], [230, 532]);
  const shake = xAt !== undefined && f > xAt && f < xAt + 8 ? 6 * Math.sin(f * 3) : 0;
  const xp = xAt !== undefined ? interpolate(f, [xAt, xAt + 6], [0, 1], clamp) : 0;
  const glow = 0.5 + 0.5 * Math.sin(f / 5);
  return (
    <Cam dur={dur} z0={loop ? 1 : 1.0} z1={1.16} ox={400} oy={545}>
      <Stage>
        <PhoneBottom />
        <circle cx={385} cy={545} r={26 + glow * 8} fill="none" stroke={YEL} strokeOpacity={0.5 * glow} strokeWidth={4} />
        <g transform={`translate(${shake},0)`}>
          <Needle x={tipX - 10} y={tipY} rot={-145} />
        </g>
        {xp > 0 && (
          <g opacity={xp} transform={`translate(385,545) scale(${interpolate(xp, [0, 1], [1.6, 1])})`}>
            <line x1={-95} y1={-95} x2={95} y2={95} stroke={RED} strokeWidth={26} strokeLinecap="round" />
            <line x1={95} y1={-95} x2={-95} y2={95} stroke={RED} strokeWidth={26} strokeLinecap="round" />
          </g>
        )}
      </Stage>
    </Cam>
  );
};

// S2a: lingkaran merah + label MIKROFON + gelombang suara masuk ke lubang
const SceneMic: React.FC<{ dur: number; at: number }> = ({ dur, at }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [at - 10, at + 10], [0, 1], clamp);
  const lp = useSp(at + 4);
  return (
    <AbsoluteFill>
      <Cam dur={dur} z0={1.25} z1={1.4} ox={385} oy={545}>
        <Stage>
          <PhoneBottom />
          {[0, 1, 2].map((i) => {
            const k = ((f + i * 12) % 36) / 36;
            return <circle key={i} cx={385} cy={545} r={150 - k * 130} fill="none" stroke="#9ad1ff" strokeOpacity={k * 0.6} strokeWidth={5} />;
          })}
          <DrawCircle cx={385} cy={545} rx={62} ry={52} p={p} />
        </Stage>
      </Cam>
      <Label x={385} y={300} text="MIKROFON" p={lp} />
    </AbsoluteFill>
  );
};

// S2b: footage stok orang menelepon + gelombang suara dari mulut ke HP
const SceneCall: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, dur], [1.04, 1.12], clamp);
  const t = interpolate(f, [0, 9], [0, 1], { ...clamp, easing: eOut });
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translateX(${(1 - t) * 300}px) scale(${z})`, filter: `blur(${(1 - t) * 12}px)` }}>
        <OffthreadVideo src={staticFile('grid01/telepon.mp4')} muted style={{ width: 1080, height: 1080, objectFit: 'cover', transform: 'translateY(-120px) scale(1.12)' }} />
      </AbsoluteFill>
      <svg width={BOX} height={BOX} style={{ position: 'absolute', inset: 0 }}>
        {[0, 1, 2].map((i) => {
          const k = ((f + i * 10) % 30) / 30;
          return <path key={i} d={`M ${560 - k * 70} ${430 - k * 10} q 18 -28 0 -56`} transform={`translate(${-k * 0},0)`}
            stroke="#fff" strokeOpacity={1 - k} strokeWidth={8} fill="none" strokeLinecap="round" />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

// S3: gelombang suara mengecil -> serak -> garis datar
const SceneWave: React.FC<{ dur: number; kecil: number; serak: number; hilang: number }> = ({ dur, kecil, serak, hilang }) => {
  const f = useCurrentFrame();
  const amp = f < kecil ? 1 : f < serak ? interpolate(f, [kecil, kecil + 8], [1, 0.45], clamp) : f < hilang ? 0.45 : interpolate(f, [hilang, hilang + 10], [0.45, 0], clamp);
  const noise = f >= serak && f < hilang + 4 ? 1 : 0;
  const bars = 34;
  const l1 = useSp(kecil), l2 = useSp(serak), l3 = useSp(hilang);
  const flat = f >= hilang + 6;
  return (
    <AbsoluteFill>
      <Cam dur={dur} z0={1} z1={1.06}>
        <Stage>
          {Array.from({ length: bars }).map((_, i) => {
            const base = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.9 + f / 4)) * Math.abs(Math.cos(i * 0.37 - f / 7));
            const jit = noise ? (Math.sin(i * 12.9898 + f * 78.233) * 43758.5453 % 1) * 0.6 : 0;
            const h = Math.max(6, 330 * amp * (base + jit));
            return <rect key={i} x={95 + i * 26} y={540 - h / 2} width={16} height={h} rx={8} fill={noise ? '#ffb347' : '#7cc4ff'} />;
          })}
          {flat && <line x1={95} y1={540} x2={985} y2={540} stroke={RED} strokeWidth={8} />}
        </Stage>
      </Cam>
      <Label x={250} y={170} text="KECIL" p={l1} color="#2b6cb0" size={48} />
      <Label x={540} y={170} text="SERAK" p={l2} color="#c05621" size={48} />
      <Label x={830} y={170} text="HILANG" p={l3} size={48} />
    </AbsoluteFill>
  );
};

// S4: pertanyaan
const SceneQuestion: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const sp = useSp(0, 9);
  const rot = 8 * Math.sin(f / 6);
  return (
    <AbsoluteFill>
      <Cam dur={dur} z0={1} z1={1.08}>
        <Stage>
          <PhoneBottom />
        </Stage>
      </Cam>
      <AbsoluteFill style={{ background: 'rgba(0,0,0,0.45)' }} />
      <div style={{
        position: 'absolute', top: 330, width: 1080, textAlign: 'center', fontFamily: FONT, fontWeight: 800,
        fontSize: 330, color: YEL, transform: `scale(${sp}) rotate(${rot}deg)`, WebkitTextStroke: '12px #000', paintOrder: 'stroke fill',
      }}>?</div>
    </AbsoluteFill>
  );
};

// S5: sisi HP, lingkaran di baki SIM + garis tepi berkedip
const SceneSim: React.FC<{ dur: number; baki: number; garis: number }> = ({ dur, baki, garis }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [baki - 6, baki + 14], [0, 1], clamp);
  const g = f >= garis ? 0.5 + 0.5 * Math.sin((f - garis) / 3) : 0;
  const lp = useSp(baki + 6);
  const t = interpolate(f, [0, 9], [0, 1], { ...clamp, easing: eOut });
  return (
    <AbsoluteFill style={{ transform: `translateX(${(1 - t) * -300}px)`, filter: `blur(${(1 - t) * 12}px)` }}>
      <Cam dur={dur} z0={1.1} z1={1.45} ox={545} oy={540}>
        <Stage>
          <PhoneSide />
          {g > 0 && <rect x={380} y={522} width={330} height={36} rx={14} fill="none" stroke={YEL} strokeWidth={6} strokeOpacity={g} />}
          <DrawCircle cx={545} cy={540} rx={205} ry={70} p={p} />
        </Stage>
      </Cam>
      <Label x={540} y={250} text="BAKI KARTU SIM" p={lp} />
    </AbsoluteFill>
  );
};

// S6: jarum masuk ke lubang baki, baki keluar, centang hijau
const SceneEject: React.FC<{ dur: number; push: number; ok: number }> = ({ dur, push, ok }) => {
  const f = useCurrentFrame();
  const inP = interpolate(f, [0, push], [0, 1], { ...clamp, easing: eOut });
  const tray = interpolate(f, [push, push + 14], [0, 1], { ...clamp, easing: eOut });
  const tipX = interpolate(inP, [0, 1], [140, 404]);
  const tipY = interpolate(inP, [0, 1], [260, 538]);
  const okp = useSp(ok, 10);
  return (
    <AbsoluteFill>
      <Cam dur={dur} z0={1.15} z1={1.22} ox={545} oy={600}>
        <Stage>
          <PhoneSide trayOut={tray} />
          <g opacity={1 - tray}>
            <Needle x={tipX} y={tipY} rot={-135} scale={0.8} />
          </g>
        </Stage>
      </Cam>
      <div style={{
        position: 'absolute', left: 540, top: 250, transform: `translate(-50%,-50%) scale(${okp})`,
        width: 170, height: 170, borderRadius: 999, background: GREEN, display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
      }}>
        <svg width={100} height={100}><path d="M18 52 L42 76 L84 26" stroke="#fff" strokeWidth={14} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
    </AbsoluteFill>
  );
};

// S7: kartu komentar dua pilihan
const SceneComment: React.FC = () => {
  const a = useSp(0), b = useSp(8), c = useSp(14);
  const card = (p: number): React.CSSProperties => ({ opacity: p, transform: `translateY(${(1 - p) * 60}px)` });
  return (
    <AbsoluteFill>
      <Stage><g /></Stage>
      <div style={{ position: 'absolute', left: 90, top: 170, width: 900, boxSizing: 'border-box', ...card(a),
        background: '#fff', borderRadius: 34, padding: '36px 40px', fontFamily: FONT, color: '#111' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <div style={{ width: 84, height: 84, borderRadius: 999, background: RED, color: '#fff', fontWeight: 800, fontSize: 46,
            display: 'flex', alignItems: 'center', justifyContent: 'center' }}>C</div>
          <div style={{ fontWeight: 800, fontSize: 40 }}>Cetakinds</div>
        </div>
        <div style={{ fontWeight: 700, fontSize: 56, marginTop: 26, lineHeight: 1.15 }}>Pernah salah tusuk?</div>
      </div>
      <div style={{ position: 'absolute', left: 90, top: 520, width: 900, display: 'flex', gap: 30 }}>
        {[['PERNAH', GREEN, b], ['NGGAK', '#3b82f6', c]].map(([t, col, p]) => (
          <div key={t as string} style={{ flex: 1, ...card(p as number), background: col as string, color: '#fff', fontFamily: FONT,
            fontWeight: 800, fontSize: 52, textAlign: 'center', padding: '30px 0', borderRadius: 26 }}>{t as string}</div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

// S8: tombol ikuti ditekan
const SceneFollow: React.FC<{ tap: number }> = ({ tap }) => {
  const f = useCurrentFrame();
  const a = useSp(0);
  const pressed = f >= tap;
  const press = interpolate(f, [tap - 4, tap, tap + 6], [1, 0.9, 1], clamp);
  const hand = interpolate(f, [tap - 22, tap], [260, 0], { ...clamp, easing: eOut });
  return (
    <AbsoluteFill>
      <Stage><g /></Stage>
      <div style={{ position: 'absolute', left: 90, top: 200, width: 900, boxSizing: 'border-box', opacity: a,
        transform: `scale(${interpolate(a, [0, 1], [0.85, 1])})`, background: '#16181d', border: '2px solid #2c313a',
        borderRadius: 40, padding: 44, fontFamily: FONT, color: '#fff', display: 'flex', alignItems: 'center', gap: 30 }}>
        <div style={{ width: 150, height: 150, borderRadius: 999, background: RED, fontWeight: 800, fontSize: 84,
          display: 'flex', alignItems: 'center', justifyContent: 'center' }}>C</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: 56 }}>Cetakinds</div>
          <div style={{ fontWeight: 500, fontSize: 34, color: '#b8bec8', marginTop: 6 }}>1 "kok bisa" tiap hari</div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 240, top: 520, width: 600, transform: `scale(${press})`,
        background: pressed ? '#3a3f48' : RED, color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 64,
        textAlign: 'center', padding: '34px 0', borderRadius: 999 }}>{pressed ? 'DIIKUTI' : 'IKUTI'}</div>
      <div style={{ position: 'absolute', left: 600, top: 600 + hand, width: 90, height: 90, borderRadius: 999,
        background: 'rgba(255,255,255,0.9)', border: '6px solid #111', opacity: f < tap + 14 ? 1 : 0 }} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------- susunan
type Sc = { from: number; to: number; el: (dur: number) => React.ReactNode; flash?: boolean };
const SCENES: Sc[] = [
  { from: 0, to: sec(5.27), el: (d) => <SceneNeedle dur={d} xAt={sec(3.73)} /> },
  { from: sec(5.27), to: sec(8.5), el: (d) => <SceneMic dur={d} at={sec(7.57) - sec(5.27)} /> },
  { from: sec(8.5), to: sec(12.3), el: (d) => <SceneCall dur={d} /> },
  { from: sec(12.3), to: sec(16.97), el: (d) => <SceneWave dur={d} kecil={sec(14.27) - sec(12.3)} serak={sec(14.93) - sec(12.3)} hilang={sec(15.53) - sec(12.3)} /> },
  { from: sec(16.97), to: sec(19.23), el: (d) => <SceneQuestion dur={d} /> },
  { from: sec(19.23), to: sec(24.9), el: (d) => <SceneSim dur={d} baki={sec(20.07) - sec(19.23)} garis={sec(23.0) - sec(19.23)} /> },
  { from: sec(24.9), to: sec(28.23), el: (d) => <SceneEject dur={d} push={sec(26.3) - sec(24.9)} ok={sec(27.13) - sec(24.9)} />, flash: false },
  { from: sec(28.23), to: sec(31.07), el: () => <SceneComment /> },
  { from: sec(31.07), to: sec(35.4), el: () => <SceneFollow tap={sec(31.5) - sec(31.07)} /> },
  { from: sec(35.4), to: D.total, el: (d) => <SceneNeedle dur={d} loop /> },
];

const Title: React.FC = () => (
  <div style={{ position: 'absolute', top: 200, left: 540, transform: 'translate(-50%,-50%)', background: '#fff',
    color: '#000', fontFamily: FONT, fontWeight: 800, fontSize: 60, padding: '16px 34px', borderRadius: 18,
    whiteSpace: 'nowrap', boxShadow: '0 8px 0 #000' }}>
    LUBANG INI <span style={{ color: RED }}>BUAT APA?</span>
  </div>
);

export const GridKisah: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <GridBand y0={0} h={BOX_Y} />
      <GridBand y0={BOX_Y + BOX} h={1920 - BOX_Y - BOX} />
      <div style={{ position: 'absolute', top: BOX_Y, left: 0, width: BOX, height: BOX, overflow: 'hidden', background: '#000' }}>
        {SCENES.map((s, i) => (
          <Sequence key={i} from={s.from} durationInFrames={Math.max(1, s.to - s.from)} layout="none">
            <AbsoluteFill>{s.el(s.to - s.from)}</AbsoluteFill>
          </Sequence>
        ))}
        {/* flash putih tipis di pergantian adegan */}
        {SCENES.slice(1).map((s, i) => {
          const o = interpolate(f, [s.from - 1, s.from, s.from + 4], [0, 0.35, 0], clamp);
          return o > 0 ? <AbsoluteFill key={i} style={{ background: '#fff', opacity: o }} /> : null;
        })}
      </div>
      <Title />
      <Caption />
      <Chip text="Sumber: Manual Samsung Galaxy S6 · hlm. 7" from={sec(7.4)} dur={sec(4.6)} />
      <Chip text="Sumber: Manual Samsung Galaxy S6 · hlm. 9" from={sec(19.3)} dur={sec(8.8)} />
      <div style={{ position: 'absolute', right: 40, bottom: 60, color: '#fff', opacity: 0.55, fontFamily: FONT,
        fontWeight: 800, fontSize: 34, textShadow: '0 2px 6px #000' }}>cetakinds</div>
    </AbsoluteFill>
  );
};
