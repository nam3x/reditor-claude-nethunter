// Video 01 "Lubang kecil di samping colokan HP" — gaya grid kisah nyata 9:16:
// latar grid bergelombang atas-bawah, kotak konten 1080x1080 di tengah, takarir kata-per-kata (kit).
// Struktur retensi: Hook (0-5 dtk) -> Masalah (5-17) -> Mekanisme (17-28) -> Payoff/komentar (28-31) -> CTA (31-35) -> loop.
// Perubahan visual tiap <= 2,5 dtk. Data kata: src/grid/g01.json (ditulis `reditor produksi video-01`). Tanpa watermark.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from 'remotion';
import data from './g01.json';
import { clamp, eOut, FONT, GridBand, Scenes, sec, SourceChip, useSp, WordCaption, type Scene, type WordsData } from '../kit';

const D = data as WordsData;
export const GRID_TOTAL = D.total;

const RED = '#E5383B';
const GREEN = '#2FBF71';
const YEL = '#FFD23F';
const BOX_Y = 420; // kotak konten 420..1500
const BOX = 1080;

// ------------------------------------------------------------- elemen grafis
const Needle: React.FC<{ x: number; y: number; rot?: number; scale?: number }> = ({ x, y, rot = -35, scale = 1 }) => (
  <g transform={`translate(${x},${y}) rotate(${rot}) scale(${scale})`}>
    <rect x={0} y={-5} width={330} height={10} rx={5} fill="url(#steel)" />
    <ellipse cx={385} cy={0} rx={62} ry={38} fill="none" stroke="url(#steel)" strokeWidth={14} />
  </g>
);

const Defs: React.FC = () => (
  <defs>
    <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#f2f4f7" /><stop offset="0.5" stopColor="#9aa3ad" /><stop offset="1" stopColor="#e4e7eb" />
    </linearGradient>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#5a6170" /><stop offset="0.45" stopColor="#2b2f38" /><stop offset="1" stopColor="#14161b" />
    </linearGradient>
    <radialGradient id="bg" cx="0.5" cy="0.45" r="0.75">
      <stop offset="0" stopColor="#2a2f3a" /><stop offset="1" stopColor="#07080b" />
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
    {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={700 + i * 34} cy={545} r={9} fill="#020203" stroke="#59606a" strokeWidth={2} />)}
  </g>
);

// HP dilihat dari samping: baki SIM bergaris tepi tipis + lubang kecil
const PhoneSide: React.FC<{ trayOut?: number }> = ({ trayOut = 0 }) => (
  <g>
    <rect x={60} y={480} width={960} height={120} rx={60} fill="url(#body)" stroke="#6b7280" strokeWidth={3} />
    <g transform={`translate(0,${trayOut * 110})`}>
      {trayOut > 0 && <rect x={380} y={510} width={330} height={60} rx={14} fill="#3a3f4a" stroke="#9aa3ad" strokeWidth={3} />}
      {trayOut > 0.3 && <rect x={470} y={520} width={110} height={40} rx={5} fill="#c9a227" opacity={trayOut} />}
    </g>
    <rect x={380} y={522} width={330} height={36} rx={14} fill="none" stroke="#a4acb6" strokeWidth={3} opacity={1 - trayOut} />
    <circle cx={410} cy={540} r={7} fill="#020203" stroke="#8a929c" strokeWidth={2} opacity={1 - trayOut} />
    <rect x={800} y={516} width={120} height={48} rx={22} fill="#3b404b" stroke="#7b838e" strokeWidth={2} />
  </g>
);

const DrawCircle: React.FC<{ cx: number; cy: number; rx: number; ry: number; p: number; color?: string }> = ({ cx, cy, rx, ry, p, color = RED }) => {
  const len = 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2) + 40;
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={color} strokeWidth={10} strokeLinecap="round"
    strokeDasharray={len} strokeDashoffset={len * (1 - p)} transform={`rotate(-8 ${cx} ${cy})`} />;
};

const Label: React.FC<{ x: number; y: number; text: string; p: number; color?: string; fg?: string; size?: number; rot?: number }> = ({ x, y, text, p, color = RED, fg = '#fff', size = 56, rot = 0 }) => (
  <div style={{
    position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${interpolate(p, [0, 1], [0.6, 1])}) rotate(${rot}deg)`,
    opacity: Math.min(1, p * 1.4), background: color, color: fg, fontFamily: FONT, fontWeight: 800, fontSize: size,
    padding: '10px 26px', borderRadius: 14, whiteSpace: 'nowrap', boxShadow: '0 10px 30px rgba(0,0,0,0.45)', border: '4px solid #000',
  }}>{text}</div>
);

// kamera: micro-zoom (push-in) + drift tangan halus; `punch` = dorongan singkat di frame tertentu
const Cam: React.FC<{ dur: number; z0?: number; z1?: number; ox?: number; oy?: number; punch?: number | number[]; children: React.ReactNode }> = ({ dur, z0 = 1, z1 = 1.08, ox = 540, oy = 540, punch, children }) => {
  const f = useCurrentFrame();
  let z = interpolate(f, [0, dur], [z0, z1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  for (const p of punch === undefined ? [] : Array.isArray(punch) ? punch : [punch]) {
    z *= 1 + 0.12 * interpolate(f, [p, p + 4, p + 16], [0, 1, 0], clamp);
  }
  return (
    <AbsoluteFill style={{ transform: `translate(${6 * Math.sin(f / 23)}px,${5 * Math.cos(f / 29)}px) scale(${z})`, transformOrigin: `${ox}px ${oy}px` }}>
      {children}
    </AbsoluteFill>
  );
};

const Stage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={BOX} height={BOX} style={{ position: 'absolute', inset: 0 }}>
    <Defs /><rect width={BOX} height={BOX} fill="url(#bg)" />{children}
  </svg>
);

// ------------------------------------------------------------- adegan (frame lokal)
// Hook & loop: jarum mendekati lubang mikrofon, cap "JANGAN!", lalu X merah saat "bukan lubang reset"
const SceneNeedle: React.FC<{ dur: number; stampAt?: number; xAt?: number; loop?: boolean }> = ({ dur, stampAt, xAt, loop }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, loop ? dur : 70], [0, 1], { ...clamp, easing: eOut });
  const tipX = interpolate(p, [0, 1], [80, 395]);
  const tipY = interpolate(p, [0, 1], [230, 532]);
  const shake = xAt !== undefined && f > xAt && f < xAt + 8 ? 6 * Math.sin(f * 3) : 0;
  const xp = xAt !== undefined ? interpolate(f, [xAt, xAt + 6], [0, 1], clamp) : 0;
  const st = useSp(stampAt ?? 1e6, 11);
  const glow = 0.5 + 0.5 * Math.sin(f / 5);
  return (
    <AbsoluteFill>
      <Cam dur={dur} z0={1} z1={1.16} ox={400} oy={545} punch={[stampAt, xAt].filter((x): x is number => x !== undefined)}>
        <Stage>
          <PhoneBottom />
          <circle cx={385} cy={545} r={26 + glow * 8} fill="none" stroke={YEL} strokeOpacity={0.5 * glow} strokeWidth={4} />
          <g transform={`translate(${shake},0)`}><Needle x={tipX - 10} y={tipY} rot={-145} /></g>
          {xp > 0 && (
            <g opacity={xp} transform={`translate(385,545) scale(${interpolate(xp, [0, 1], [1.6, 1])})`}>
              <line x1={-95} y1={-95} x2={95} y2={95} stroke={RED} strokeWidth={26} strokeLinecap="round" />
              <line x1={95} y1={-95} x2={-95} y2={95} stroke={RED} strokeWidth={26} strokeLinecap="round" />
            </g>
          )}
        </Stage>
      </Cam>
      {stampAt !== undefined && <Label x={760} y={230} text="JANGAN!" p={st} rot={-8} size={72} />}
    </AbsoluteFill>
  );
};

// Lubang = mikrofon: gelombang suara masuk, lingkaran merah, label
const SceneMic: React.FC<{ dur: number; at: number }> = ({ dur, at }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [at - 10, at + 10], [0, 1], clamp);
  const lp = useSp(at + 4);
  const banyak = useSp(8);
  return (
    <AbsoluteFill>
      <Cam dur={dur} z0={1.25} z1={1.4} ox={385} oy={545} punch={at}>
        <Stage>
          <PhoneBottom />
          {[0, 1, 2].map((i) => {
            const k = ((f + i * 12) % 36) / 36;
            return <circle key={i} cx={385} cy={545} r={150 - k * 130} fill="none" stroke="#9ad1ff" strokeOpacity={k * 0.6} strokeWidth={5} />;
          })}
          <DrawCircle cx={385} cy={545} rx={62} ry={52} p={p} />
        </Stage>
      </Cam>
      <Label x={540} y={150} text="DI BANYAK HP…" p={banyak * (1 - lp)} color="#111" size={50} />
      <Label x={385} y={300} text="MIKROFON" p={lp} size={64} />
    </AbsoluteFill>
  );
};

// Footage stok orang menelepon (Pixabay) + gelombang suara + label pemakaian
const SceneCall: React.FC<{ dur: number; lab: number }> = ({ dur, lab }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, dur], [1.04, 1.12], clamp) * (1 + 0.15 * interpolate(f, [lab, lab + 5, lab + 18], [0, 1, 0.6], clamp));
  const t = interpolate(f, [0, 9], [0, 1], { ...clamp, easing: eOut });
  const l = useSp(lab);
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translateX(${(1 - t) * 300}px) scale(${z})`, filter: `blur(${(1 - t) * 12}px)` }}>
        <OffthreadVideo src={staticFile('grid01/telepon.mp4')} muted style={{ width: 1080, height: 1080, objectFit: 'cover', transform: 'translateY(-120px) scale(1.12)' }} />
      </AbsoluteFill>
      <svg width={BOX} height={BOX} style={{ position: 'absolute', inset: 0 }}>
        {[0, 1, 2].map((i) => {
          const k = ((f + i * 10) % 30) / 30;
          return <path key={i} d={`M ${560 - k * 70} ${430 - k * 10} q 18 -28 0 -56`} stroke="#fff" strokeOpacity={1 - k} strokeWidth={8} fill="none" strokeLinecap="round" />;
        })}
      </svg>
      <Label x={540} y={130} text="TELEPON & VOICE NOTE" p={l} color={YEL} fg="#111" size={52} />
    </AbsoluteFill>
  );
};

// Kalau ditusuk: gelombang suara mengecil -> serak -> garis datar
const SceneWave: React.FC<{ dur: number; tusuk: number; kecil: number; serak: number; hilang: number }> = ({ dur, tusuk, kecil, serak, hilang }) => {
  const f = useCurrentFrame();
  const amp = f < kecil ? 1 : f < serak ? interpolate(f, [kecil, kecil + 8], [1, 0.45], clamp) : f < hilang ? 0.45 : interpolate(f, [hilang, hilang + 10], [0.45, 0], clamp);
  const noise = f >= serak && f < hilang + 4 ? 1 : 0;
  const lt = useSp(tusuk, 10), l1 = useSp(kecil), l2 = useSp(serak), l3 = useSp(hilang);
  const flat = f >= hilang + 6;
  return (
    <AbsoluteFill>
      <Cam dur={dur} z0={1} z1={1.06} punch={[tusuk, kecil, serak, hilang]}>
        <Stage>
          {Array.from({ length: 34 }).map((_, i) => {
            const base = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.9 + f / 4)) * Math.abs(Math.cos(i * 0.37 - f / 7));
            const jit = noise ? ((Math.sin(i * 12.9898 + f * 78.233) * 43758.5453) % 1) * 0.6 : 0;
            const h = Math.max(6, 330 * amp * (base + jit));
            return <rect key={i} x={95 + i * 26} y={540 - h / 2} width={16} height={h} rx={8} fill={noise ? '#ffb347' : '#7cc4ff'} />;
          })}
          {flat && <line x1={95} y1={540} x2={985} y2={540} stroke={RED} strokeWidth={8} />}
        </Stage>
      </Cam>
      <Label x={540} y={935} text="⚠ DITUSUK JARUM" p={lt * (1 - l1)} size={54} />
      <Label x={250} y={170} text="KECIL" p={l1} color="#2b6cb0" size={50} />
      <Label x={540} y={170} text="SERAK" p={l2} color="#c05621" size={50} />
      <Label x={830} y={170} text="HILANG" p={l3} size={50} />
    </AbsoluteFill>
  );
};

const SceneQuestion: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const sp = useSp(0, 9);
  return (
    <AbsoluteFill>
      <Cam dur={dur} z0={1} z1={1.08}><Stage><PhoneBottom /></Stage></Cam>
      <AbsoluteFill style={{ background: 'rgba(0,0,0,0.45)' }} />
      <div style={{ position: 'absolute', top: 330, width: 1080, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 330, color: YEL,
        transform: `scale(${sp}) rotate(${8 * Math.sin(f / 6)}deg)`, WebkitTextStroke: '12px #000', paintOrder: 'stroke fill' }}>?</div>
    </AbsoluteFill>
  );
};

// Baki SIM: lingkaran, zoom ke lubang, garis tepi berkedip + label
const SceneSim: React.FC<{ dur: number; baki: number; zoom: number; garis: number }> = ({ dur, baki, zoom, garis }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [baki - 6, baki + 14], [0, 1], clamp);
  const g = f >= garis ? 0.5 + 0.5 * Math.sin((f - garis) / 3) : 0;
  const lp = useSp(baki + 6), lg = useSp(garis);
  const t = interpolate(f, [0, 9], [0, 1], { ...clamp, easing: eOut });
  return (
    <AbsoluteFill style={{ transform: `translateX(${(1 - t) * -300}px)`, filter: `blur(${(1 - t) * 12}px)` }}>
      <Cam dur={dur} z0={1.1} z1={1.45} ox={545} oy={540} punch={zoom}>
        <Stage>
          <PhoneSide />
          {g > 0 && <rect x={380} y={522} width={330} height={36} rx={14} fill="none" stroke={YEL} strokeWidth={6} strokeOpacity={g} />}
          <DrawCircle cx={545} cy={540} rx={205} ry={70} p={p} />
        </Stage>
      </Cam>
      <Label x={540} y={250} text="BAKI KARTU SIM" p={lp * (1 - lg)} size={60} />
      <Label x={540} y={250} text="ADA GARIS TIPISNYA" p={lg} color={YEL} fg="#111" size={56} />
    </AbsoluteFill>
  );
};

// Jarum masuk ke lubang baki, baki keluar, centang hijau
const SceneEject: React.FC<{ dur: number; satu: number; push: number; ok: number }> = ({ dur, satu, push, ok }) => {
  const f = useCurrentFrame();
  const inP = interpolate(f, [0, push], [0, 1], { ...clamp, easing: eOut });
  const tray = interpolate(f, [push, push + 14], [0, 1], { ...clamp, easing: eOut });
  const okp = useSp(ok, 10), ls = useSp(satu);
  return (
    <AbsoluteFill>
      <Cam dur={dur} z0={1.15} z1={1.22} ox={545} oy={600} punch={[satu, push, ok]}>
        <Stage>
          <PhoneSide trayOut={tray} />
          <g opacity={1 - tray}><Needle x={interpolate(inP, [0, 1], [140, 404])} y={interpolate(inP, [0, 1], [260, 538])} rot={-135} scale={0.8} /></g>
        </Stage>
      </Cam>
      <Label x={540} y={130} text="SATU-SATUNYA YANG BOLEH" p={ls} color={GREEN} size={50} />
      <div style={{ position: 'absolute', left: 540, top: 330, transform: `translate(-50%,-50%) scale(${okp})`, width: 170, height: 170, borderRadius: 999,
        background: GREEN, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.45)', border: '5px solid #000' }}>
        <svg width={100} height={100}><path d="M18 52 L42 76 L84 26" stroke="#fff" strokeWidth={14} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
    </AbsoluteFill>
  );
};

const SceneComment: React.FC = () => {
  const a = useSp(0), b = useSp(8), c = useSp(14);
  const card = (p: number): React.CSSProperties => ({ opacity: p, transform: `translateY(${(1 - p) * 60}px)` });
  return (
    <AbsoluteFill>
      <Stage><g /></Stage>
      <div style={{ position: 'absolute', left: 90, top: 170, width: 900, boxSizing: 'border-box', ...card(a), background: '#fff', borderRadius: 34, padding: '36px 40px', fontFamily: FONT, color: '#111' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <Img src={staticFile('brand/logo.png')} style={{ width: 90, height: 90, objectFit: 'contain' }} />
          <div style={{ fontWeight: 800, fontSize: 40 }}>Cetakinds</div>
        </div>
        <div style={{ fontWeight: 700, fontSize: 60, marginTop: 26, lineHeight: 1.15 }}>Pernah salah tusuk?</div>
      </div>
      <div style={{ position: 'absolute', left: 90, top: 540, width: 900, display: 'flex', gap: 30 }}>
        {([['PERNAH', GREEN, b], ['NGGAK', '#3b82f6', c]] as const).map(([t, col, p]) => (
          <div key={t} style={{ flex: 1, ...card(p), background: col, color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 56,
            textAlign: 'center', padding: '30px 0', borderRadius: 26, border: '4px solid #000' }}>{t}</div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const SceneFollow: React.FC<{ tap: number; tiap: number; hp: number }> = ({ tap, tiap, hp }) => {
  const f = useCurrentFrame();
  const a = useSp(0), lt = useSp(tiap, 11), lh = useSp(hp, 11);
  const pressed = f >= tap;
  const press = interpolate(f, [tap - 4, tap, tap + 6], [1, 0.9, 1], clamp);
  const hand = interpolate(f, [tap - 22, tap], [260, 0], { ...clamp, easing: eOut });
  const bump = 1 + 0.1 * (interpolate(f, [tiap, tiap + 5, tiap + 16], [0, 1, 0], clamp) + interpolate(f, [hp, hp + 5, hp + 16], [0, 1, 0], clamp));
  return (
    <AbsoluteFill style={{ transform: `scale(${bump})` }}>
      <Stage><g /></Stage>
      <div style={{ position: 'absolute', left: 90, top: 150, width: 900, boxSizing: 'border-box', opacity: a, transform: `scale(${interpolate(a, [0, 1], [0.85, 1])})`,
        background: '#fff', borderRadius: 40, padding: 40, fontFamily: FONT, color: '#111', display: 'flex', alignItems: 'center', gap: 30 }}>
        <Img src={staticFile('brand/logo.png')} style={{ width: 170, height: 170, objectFit: 'contain' }} />
        <div style={{ fontWeight: 800, fontSize: 60 }}>Cetakinds</div>
      </div>
      <div style={{ position: 'absolute', left: 240, top: 460, width: 600, transform: `scale(${press})`, background: pressed ? '#3a3f48' : RED, color: '#fff',
        fontFamily: FONT, fontWeight: 800, fontSize: 64, textAlign: 'center', padding: '30px 0', borderRadius: 999, border: '4px solid #000' }}>{pressed ? 'DIIKUTI ✓' : 'IKUTI'}</div>
      <div style={{ position: 'absolute', left: 600, top: 540 + hand, width: 90, height: 90, borderRadius: 999, background: 'rgba(255,255,255,0.9)',
        border: '6px solid #111', opacity: f < tap + 14 ? 1 : 0 }} />
      <Label x={540} y={655} text='1 "KOK BISA" / HARI' p={lt * (1 - lh)} color={YEL} fg="#111" size={56} />
      <Label x={540} y={655} text="DARI HP YANG KAMU PEGANG" p={lh} color={YEL} fg="#111" size={48} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------- susunan (detik dari transkrip VO)
const L = (t: number, a: number) => sec(t) - sec(a); // frame lokal untuk detik t di adegan mulai a
const SCENES: Scene[] = [
  { a: 0, b: 5.27, el: (d) => <SceneNeedle dur={d} stampAt={L(2.3, 0)} xAt={L(3.73, 0)} /> },
  { a: 5.27, b: 8.5, el: (d) => <SceneMic dur={d} at={L(7.57, 5.27)} /> },
  { a: 8.5, b: 12.3, el: (d) => <SceneCall dur={d} lab={L(10.33, 8.5)} /> },
  { a: 12.3, b: 16.97, el: (d) => <SceneWave dur={d} tusuk={L(12.63, 12.3)} kecil={L(14.27, 12.3)} serak={L(14.93, 12.3)} hilang={L(15.53, 12.3)} /> },
  { a: 16.97, b: 19.23, el: (d) => <SceneQuestion dur={d} /> },
  { a: 19.23, b: 24.9, el: (d) => <SceneSim dur={d} baki={L(20.07, 19.23)} zoom={L(21.6, 19.23)} garis={L(22.77, 19.23)} /> },
  { a: 24.9, b: 28.23, el: (d) => <SceneEject dur={d} satu={L(25.27, 24.9)} push={L(26.3, 24.9)} ok={L(27.13, 24.9)} /> },
  { a: 28.23, b: 31.07, el: () => <SceneComment /> },
  { a: 31.07, b: 35.4, el: () => <SceneFollow tap={L(31.5, 31.07)} tiap={L(32.6, 31.07)} hp={L(33.9, 31.07)} /> },
  { a: 35.4, b: D.total / 30, el: (d) => <SceneNeedle dur={d} loop /> },
];

const Title: React.FC = () => (
  <div style={{ position: 'absolute', top: 200, left: 540, transform: 'translate(-50%,-50%)', background: '#fff', color: '#000', fontFamily: FONT,
    fontWeight: 800, fontSize: 64, padding: '16px 34px', borderRadius: 18, whiteSpace: 'nowrap', boxShadow: '0 8px 0 #000' }}>
    LUBANG INI <span style={{ color: RED }}>BUAT APA?</span>
  </div>
);

export const GridKisah: React.FC = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <GridBand y0={0} h={BOX_Y} />
    <GridBand y0={BOX_Y + BOX} h={1920 - BOX_Y - BOX} />
    <div style={{ position: 'absolute', top: BOX_Y, left: 0, width: BOX, height: BOX, overflow: 'hidden', background: '#000' }}>
      <Scenes scenes={SCENES} />
    </div>
    <Title />
    <WordCaption data={D} top={1140} />
    <SourceChip text="Sumber: Manual Samsung Galaxy S6 · hlm. 7" from={sec(7.4)} dur={sec(4.6)} top={1400} />
    <SourceChip text="Sumber: Manual Samsung Galaxy S6 · hlm. 9" from={sec(19.3)} dur={sec(8.8)} top={1400} />
  </AbsoluteFill>
);
