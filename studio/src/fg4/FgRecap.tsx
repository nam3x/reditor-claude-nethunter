// Family Gathering recap 9:16 (±90 dtk): footage + motion graphic campuran
// M4 infografis (peta 3D, angka, progress hari), M8 glass card, M2 teks kinetik, M5 parallax foto.
// Data: src/fg4/recap.json (dibuat analisis/fg4/prep.py). Audio di-mux terpisah (render --muted).
import React from 'react';
import {
  AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile,
  useCurrentFrame, useVideoConfig,
} from 'remotion';
import data from './recap.json';
import { loadFonts } from '../fonts';

loadFonts();

const GOLD = '#E8C27A';
const NAVY = '#0D1117';
const SAGE = '#7FB7A4';
const ORANGE = '#E07A3C';
const RED = '#C8323C';
const FONT = 'Inter, sans-serif';

type Shot = {
  from: number; dur: number; tr: string; mo: string; dim: number; frame: number; leak?: string | null;
  kind: 'video' | 'image' | 'map'; file?: string; fg?: string; land?: boolean; cardY?: number; cardH?: number;
};
type Word = { w: string; s: number; e: number };
type Kin = { text: string; s: number; style: 'num' | 'word' | 'day' | 'chant'; col?: string; d?: number };
type Chip = { f: number; dur: number; title: string; sub: string; icon: 'pin' | 'cal' };
const D = data as unknown as {
  fps: number; total: number; shots: Shot[]; words: Word[]; kinetic: Kin[]; beats: number[];
  route: [number, number][]; km: number; day2: number;
  chips: Chip[]; hype: [number, number][]; chant: [number, number]; dayA: number; dayB: number;
};
export const FG_TOTAL = D.total;

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const eOut = Easing.out(Easing.cubic);
const eInOut = Easing.inOut(Easing.cubic);
const TR = 9; // frame transisi masuk

// ------------------------------------------------------------------ shot
const ShotLayer: React.FC<{ s: Shot; idx: number }> = ({ s, idx }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = interpolate(f, [0, s.dur], [0, 1], clamp);
  const pe = eInOut(p);
  // motion control (kartu landscape dijaga <=1.06 agar kartu tetap utuh di layar)
  const maxZ = s.land ? 0.05 : 0.09;
  let sc = 1, x = 0, y = 0;
  if (s.mo === 'in') sc = 1 + maxZ * pe;
  else if (s.mo === 'out') sc = 1 + maxZ * (1 - pe);
  else if (s.mo === 'panL') { sc = 1 + maxZ * 0.7; x = interpolate(pe, [0, 1], [26, -26]); }
  else if (s.mo === 'panR') { sc = 1 + maxZ * 0.7; x = interpolate(pe, [0, 1], [-26, 26]); }
  else if (s.mo === 'punch') sc = 1 + 0.12 * (1 - spring({ frame: f, fps, config: { damping: 14, stiffness: 170 } }));
  // transisi masuk
  const t = interpolate(f, [0, TR], [0, 1], clamp);
  const te = eOut(t);
  let op = 1, blur = 0, flash = 0;
  if (s.tr === 'whip') { x += (1 - te) * (idx % 2 ? -420 : 420); blur = (1 - te) * 16; }
  else if (s.tr === 'zoom') { sc *= 1 + (1 - te) * 0.3; blur = (1 - te) * 10; op = Math.min(1, t * 1.6); }
  else if (s.tr === 'blur') { const t2 = interpolate(f, [0, 14], [0, 1], clamp); op = t2; blur = (1 - t2) * 14; }
  else if (s.tr === 'flash') { flash = interpolate(f, [0, 2, 9], [0.85, 0.6, 0], clamp); sc *= 1 + (1 - te) * 0.05; }
  const filt = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : undefined;
  const inner = s.kind === 'video'
    ? <OffthreadVideo src={staticFile(s.file!)} muted style={{ width: 1080, height: 1920 }} />
    : <Img src={staticFile(s.file!)} style={{ width: 1080, height: 1920 }} />;
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <AbsoluteFill style={{ transform: `translate(${x}px,${y}px) scale(${sc})`, filter: filt }}>
        {s.fg ? <Parallax s={s} p={pe} /> : inner}
        {s.frame ? <GoldFrame s={s} /> : null}
      </AbsoluteFill>
      {s.dim ? <AbsoluteFill style={{ background: `rgba(8,10,14,${s.dim})` }} /> : null}
      {flash > 0 ? <AbsoluteFill style={{ background: '#fff', opacity: flash }} /> : null}
    </AbsoluteFill>
  );
};

// M5: latar bergerak pelan, orang (cutout u2net) lebih dekat & lebih cepat
const Parallax: React.FC<{ s: Shot; p: number }> = ({ s, p }) => (
  <AbsoluteFill>
    <Img src={staticFile(s.file!)} style={{ width: 1080, height: 1920, transform: `scale(${1.02 + 0.02 * p})`, filter: 'brightness(0.82) saturate(1.05)' }} />
    <Img src={staticFile(s.fg!)} style={{ position: 'absolute', width: 1080, height: 1920, transformOrigin: '50% 85%',
      transform: `translateY(${interpolate(p, [0, 1], [10, -18])}px) scale(${1.0 + 0.07 * p})`,
      filter: 'drop-shadow(0 18px 30px rgba(0,0,0,0.45))' }} />
  </AbsoluteFill>
);

// garis emas digambar mengelilingi kartu (momen "semua masuk frame")
const GoldFrame: React.FC<{ s: Shot }> = ({ s }) => {
  const f = useCurrentFrame();
  if (!s.cardH) return null;
  const w = 1000, h = s.cardH, per = 2 * (w + h);
  const draw = interpolate(f, [6, 34], [0, 1], { ...clamp, easing: eOut });
  const pulse = 0.55 + 0.45 * Math.sin(f / 5);
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>
      <defs><filter id="gg"><feGaussianBlur stdDeviation="7" /></filter></defs>
      {[0, 1].map((k) => (
        <rect key={k} x={40 - 6} y={s.cardY! - 6} width={w + 12} height={h + 12} rx={40} fill="none"
          stroke={GOLD} strokeWidth={k ? 4 : 12} opacity={k ? 1 : 0.55 * pulse} filter={k ? undefined : 'url(#gg)'}
          strokeDasharray={per} strokeDashoffset={per * (1 - draw)} />
      ))}
    </svg>
  );
};

// ------------------------------------------------------------------ M4 peta 3D (pengganti drone: terbang di atas rute)
const MapFlyover: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const S = 1500;
  const pts = D.route.map(([u, v]) => [u * S, v * S] as [number, number]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  const prog = interpolate(f, [18, dur - 40], [0, 1], { ...clamp, easing: eInOut });
  const target = prog * L;
  let k = cum.findIndex((c) => c >= target); if (k < 1) k = 1;
  const a = pts[k - 1], b = pts[k];
  const tt = (target - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
  const head: [number, number] = [a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt];
  const zoom = interpolate(f, [0, dur * 0.55, dur - 20], [2.1, 1.3, 0.6], { ...clamp, easing: eInOut });
  const tilt = interpolate(f, [0, dur], [58, 42], clamp);
  const xsR = pts.map((q) => q[0]), ysR = pts.map((q) => q[1]);
  const ctr = [(Math.min(...xsR) + Math.max(...xsR)) / 2, (Math.min(...ysR) + Math.max(...ysR)) / 2];
  const camX = interpolate(f, [dur * 0.45, dur - 20], [0, 1], { ...clamp, easing: eInOut });
  const cx = head[0] * (1 - camX) + ctr[0] * camX;
  const cy = head[1] * (1 - camX) + ctr[1] * camX;
  const fade = interpolate(f, [0, 12], [0, 1], clamp);
  const sp = pts[0], ep = pts[pts.length - 1];
  const endIn = interpolate(prog, [0.9, 1], [0, 1], clamp);
  const kmNow = Math.round(D.km * prog);
  const lbl = (txt: string, sub: string, at: [number, number], o: number, col: string) => (
    <div style={{ position: 'absolute', left: at[0], top: at[1], transform: `translate(-50%,-100%) rotateX(${-tilt}deg) scale(${1 / zoom})`,
      transformOrigin: '50% 100%', opacity: o, textAlign: 'center', whiteSpace: 'nowrap', paddingBottom: 26 }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: '#fff', textShadow: '0 4px 14px rgba(0,0,0,.7)' }}>{txt}</div>
      <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 30, color: col }}>{sub}</div>
    </div>
  );
  const path = (n: number) => {
    const out: string[] = [];
    for (let i = 0; i < pts.length && cum[i] <= n; i++) out.push(`${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)}`);
    out.push(`${head[0].toFixed(1)},${head[1].toFixed(1)}`);
    return 'M' + out.join(' L');
  };
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #16202C 0%, ${NAVY} 70%)`, opacity: fade }}>
      <AbsoluteFill style={{ perspective: 1100, perspectiveOrigin: '50% 30%' }}>
        <div style={{ position: 'absolute', left: 540, top: 1060, width: S, height: S, transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt}deg) scale(${zoom}) translate(${-cx}px, ${-cy}px)`, transformOrigin: '0 0' }}>
          <svg width={S} height={S} style={{ position: 'absolute', overflow: 'visible' }}>
            <defs>
              <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
                <path d="M60 0 L0 0 0 60" fill="none" stroke="rgba(127,183,164,0.14)" strokeWidth="1.5" />
              </pattern>
              <filter id="glow"><feGaussianBlur stdDeviation="9" /></filter>
            </defs>
            <rect x={-900} y={-900} width={S + 1800} height={S + 1800} fill="url(#grid)" />
            <polyline points={pts.map((q) => q.join(',')).join(' ')} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={6} strokeLinejoin="round" />
            <path d={path(target)} fill="none" stroke={GOLD} strokeWidth={22} opacity={0.6} filter="url(#glow)" strokeLinejoin="round" strokeLinecap="round" />
            <path d={path(target)} fill="none" stroke={GOLD} strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={sp[0]} cy={sp[1]} r={13} fill="#fff" />
            <circle cx={sp[0]} cy={sp[1]} r={20 + 26 * ((f / 24) % 1)} fill="none" stroke="#fff" strokeWidth={3} opacity={1 - ((f / 24) % 1)} />
            <circle cx={ep[0]} cy={ep[1]} r={14 + 10 * (1 - endIn)} fill={GOLD} opacity={endIn} />
            <circle cx={ep[0]} cy={ep[1]} r={34} fill="none" stroke={GOLD} strokeWidth={4} opacity={endIn} />
            {prog > 0 && prog < 1 ? <circle cx={head[0]} cy={head[1]} r={15} fill={GOLD} stroke="#fff" strokeWidth={4} /> : null}
          </svg>
          {lbl('Tambun Utara', 'Bekasi · titik kumpul', sp, 1, '#C9D1DB')}
          {lbl('Sari Ater', 'Ciater, Subang', ep, endIn, GOLD)}
        </div>
      </AbsoluteFill>
      {/* panel angka (M4) + glass */}
      <div style={{ position: 'absolute', left: 90, right: 90, top: 190, ...glass(), padding: '26px 34px', display: 'flex',
        justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 40, color: '#fff', letterSpacing: 1 }}>BEKASI <span style={{ color: GOLD }}>→</span> CIATER</div>
        <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 30, color: SAGE }}>28 Nov 2026</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 330, textAlign: 'center' }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 150, color: '#fff', lineHeight: 1, textShadow: '0 8px 30px rgba(0,0,0,.5)' }}>
          {kmNow}<span style={{ fontSize: 80, color: GOLD }}> km</span></div>
        <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 34, color: '#B8C1CC', marginTop: 10 }}>jarak tempuh rute darat</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1760, textAlign: 'center', fontFamily: FONT, fontSize: 24, color: 'rgba(200,206,214,.75)' }}>
        Sumber rute: OSRM · © OpenStreetMap contributors</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ M8 glass
function glass(): React.CSSProperties {
  return {
    background: 'linear-gradient(135deg, rgba(255,255,255,0.20), rgba(255,255,255,0.06))',
    border: '1.5px solid rgba(255,255,255,0.35)', borderRadius: 30,
    boxShadow: '0 20px 50px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.4)',
  };
}

const GlassChip: React.FC<{ title: string; sub: string; dur: number; y?: number; icon?: 'pin' | 'cal' }> = ({ title, sub, dur, y = 250, icon = 'pin' }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sIn = spring({ frame: f, fps, config: { damping: 16, stiffness: 140 } });
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center', opacity: sIn * out }}>
      <div style={{ ...glass(), background: 'linear-gradient(135deg, rgba(13,17,23,0.55), rgba(13,17,23,0.30))', padding: '20px 34px', display: 'flex', alignItems: 'center', gap: 22,
        transform: `translateY(${(1 - sIn) * -40}px) scale(${0.9 + 0.1 * sIn})` }}>
        <svg width={44} height={44} viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth={1.8}>
          {icon === 'pin'
            ? <><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.6" /></>
            : <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>}
        </svg>
        <div>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 40, color: '#fff' }}>{title}</div>
          <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 28, color: GOLD }}>{sub}</div>
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ M2 teks kinetik
const Kinetic: React.FC<{ k: Kin }> = ({ k }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dur = 42;
  const sIn = spring({ frame: f, fps, config: { damping: 11, stiffness: 190, mass: 0.7 } });
  const out = interpolate(f, [dur - 9, dur], [1, 0], clamp);
  const yOff = interpolate(f, [dur - 9, dur], [0, -30], clamp);
  let text = k.text;
  if (k.style === 'num') {
    const m = k.text.match(/^(\d+)(.*)$/);
    if (m) text = `${Math.round(Number(m[1]) * interpolate(f, [0, 16], [0, 1], { ...clamp, easing: eOut }))}${m[2]}`;
  }
  const big = k.text.length <= 8 ? 150 : k.text.length <= 12 ? 112 : 84;
  const day = k.style === 'day';
  if (k.style === 'chant') {
    const dd = k.d ?? 60;
    const o2 = interpolate(f, [dd - 5, dd], [1, 0], clamp);
    return (
      <div style={{ position: 'absolute', left: 30, right: 30, top: 1340, textAlign: 'center', opacity: o2, transform: `scale(${0.5 + 0.5 * sIn})` }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: k.text.length > 10 ? 96 : 130, color: GOLD, lineHeight: 1.0, letterSpacing: 2,
          textShadow: `0 0 30px ${GOLD}aa, 0 10px 40px rgba(0,0,0,0.6)` }}>{k.text}</div>
      </div>
    );
  }
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top: 330, textAlign: 'center', opacity: out,
      transform: `translateY(${yOff}px) scale(${0.6 + 0.4 * sIn})` }}>
      {day ? (
        <div style={{ display: 'inline-block', ...glass(), background: `linear-gradient(135deg, ${k.col ?? RED}cc, ${k.col ?? RED}88)`, padding: '18px 46px' }}>
          <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 96, color: '#fff', letterSpacing: 4 }}>{text}</span>
        </div>
      ) : (
        <>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: big, lineHeight: 1.0, color: '#fff', letterSpacing: interpolate(sIn, [0, 1], [18, 2]),
            textShadow: '0 10px 40px rgba(0,0,0,0.55), 0 2px 0 rgba(0,0,0,0.25)' }}>{text}</div>
          <div style={{ margin: '16px auto 0', height: 6, borderRadius: 3, background: GOLD, width: `${interpolate(f, [4, 18], [0, 46], { ...clamp, easing: eOut })}%`,
            boxShadow: `0 0 18px ${GOLD}` }} />
        </>
      )}
    </div>
  );
};

// ------------------------------------------------------------------ takarir karaoke (VO)
const Captions: React.FC = () => {
  const f = useCurrentFrame();
  const lines: Word[][] = [];
  let cur: Word[] = [], len = 0;
  D.words.forEach((w, i) => {
    const gap = i > 0 ? w.s - D.words[i - 1].e : 0;
    if (cur.length && (len + w.w.length > 24 || gap > 15)) { lines.push(cur); cur = []; len = 0; }
    cur.push(w); len += w.w.length + 1;
    if (/[.!?]$/.test(w.w)) { lines.push(cur); cur = []; len = 0; }
  });
  if (cur.length) lines.push(cur);
  const li = lines.findIndex((l) => f >= l[0].s - 3 && f <= l[l.length - 1].e + 12);
  if (li < 0) return null;
  const line = lines[li];
  const o = interpolate(f, [line[0].s - 3, line[0].s + 2, line[line.length - 1].e + 6, line[line.length - 1].e + 12], [0, 1, 1, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 1430, display: 'flex', justifyContent: 'center', opacity: o }}>
      <div style={{ ...glass(), background: 'rgba(10,12,18,0.48)', borderRadius: 24, padding: '14px 28px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 16px' }}>
        {line.map((w, i) => {
          const act = f >= w.s && f < Math.max(w.e, w.s + 4);
          const past = f >= w.e;
          return (
            <span key={i} style={{ fontFamily: FONT, fontWeight: 800, fontSize: 56, lineHeight: 1.3,
              color: act ? GOLD : past ? '#fff' : 'rgba(255,255,255,0.6)',
              transform: act ? 'translateY(-4px) scale(1.06)' : 'none', display: 'inline-block' }}>{w.w}</span>
          );
        })}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ M4 progress hari (atas)
const DayBar: React.FC<{ a: number; b: number }> = ({ a, b }) => {
  const f = useCurrentFrame();
  if (f < a || f > b) return null;
  const p = interpolate(f, [a, b], [0, 1], clamp);
  const d2 = f >= D.day2;
  const o = interpolate(f, [a, a + 15, b - 15, b], [0, 1, 1, 0], clamp);
  const col = d2 ? RED : ORANGE;
  const mid = (D.day2 - a) / (b - a);
  return (
    <div style={{ position: 'absolute', left: 120, right: 120, top: 120, opacity: o }}>
      <div style={{ position: 'relative', height: 4, background: 'rgba(255,255,255,0.25)', borderRadius: 2 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${p * 100}%`, background: `linear-gradient(90deg, ${ORANGE}, ${col})`, borderRadius: 2, boxShadow: `0 0 12px ${col}` }} />
        <div style={{ position: 'absolute', left: `${p * 100}%`, top: -7, width: 18, height: 18, marginLeft: -9, borderRadius: 9, background: '#fff', boxShadow: `0 0 14px ${col}` }} />
      </div>
      <div style={{ position: 'relative', marginTop: 14, height: 34, fontFamily: FONT, fontSize: 26, fontWeight: 700, letterSpacing: 2 }}>
        <span style={{ position: 'absolute', left: 0, color: d2 ? 'rgba(255,255,255,0.55)' : '#fff' }}>HARI 1 · 28 NOV</span>
        <span style={{ position: 'absolute', left: `${mid * 100}%`, color: d2 ? '#fff' : 'rgba(255,255,255,0.55)' }}>HARI 2 · 29 NOV</span>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ outro infografis + judul
const Outro: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stats: [string, number, string][] = [['', D.km, 'km'], ['', 2, 'hari'], ['', 1, 'keluarga besar']];
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: 'absolute', top: 180, left: 0, right: 0, textAlign: 'center' }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 112, color: '#fff', letterSpacing: 3, lineHeight: 1.0,
          opacity: spring({ frame: f, fps, config: { damping: 18 } }), textShadow: '0 10px 40px rgba(0,0,0,.6)' }}>FAMILY<br />GATHERING</div>
        <div style={{ margin: '24px auto', height: 4, background: GOLD, width: interpolate(f, [8, 28], [0, 300], { ...clamp, easing: eOut }), boxShadow: `0 0 16px ${GOLD}` }} />
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 52, color: GOLD }}>Mengejar Berkahmu</div>
        <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 36, color: '#E6E9EE', marginTop: 10 }}>Sari Ater, Ciater · 28–29 November 2026</div>
      </div>
      <div style={{ position: 'absolute', top: 1310, left: 70, right: 70, display: 'flex', gap: 26 }}>
        {stats.map(([, n, unit], i) => {
          const st = spring({ frame: f - 14 - i * 7, fps, config: { damping: 14, stiffness: 150 } });
          const val = Math.round(n * interpolate(f - 14 - i * 7, [0, 22], [0, 1], { ...clamp, easing: eOut }));
          return (
            <div key={i} style={{ flex: 1, ...glass(), padding: '30px 10px', textAlign: 'center', opacity: st, transform: `translateY(${(1 - st) * 60}px)` }}>
              <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 92, color: '#fff', lineHeight: 1 }}>{val}</div>
              <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 30, color: GOLD, marginTop: 10 }}>{unit}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', top: 1620, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, fontSize: 24, color: 'rgba(220,224,230,.7)' }}>
        Jarak: rute OSRM · © OpenStreetMap contributors</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ root
export const FgRecap: React.FC = () => {
  const f = useCurrentFrame();
  const shots = D.shots;
  const iOutro = shots.length - 2;
  const at = (i: number) => shots[i].from;
  const fadeEnd = interpolate(f, [D.total - 24, D.total - 1], [0, 1], clamp);
  let lb = 0;
  for (let k = 0; k < D.beats.length && D.beats[k] <= f; k++) lb = k;
  const a = f - D.beats[lb];
  const inHype = D.hype.some(([x, y]) => f >= x && f < y);
  const inChant = f >= D.chant[0] && f < D.chant[1];
  const amp = inChant ? 0.02 : inHype ? 0.035 : lb % 4 === 0 ? 0.015 : 0.006;
  const pulse = 1 + amp * Math.exp(-a / 3.2);
  const shake = inHype ? 6 * Math.exp(-a / 4) * Math.cos(a * 1.9) * (lb % 2 ? 1 : -1) : 0;
  return (
    <AbsoluteFill style={{ background: NAVY }}>
      <AbsoluteFill style={{ transform: `translateX(${shake.toFixed(2)}px) scale(${pulse.toFixed(4)})` }}>
      {shots.map((s, i) => {
        const tail = i + 1 < shots.length ? TR + 6 : 0;
        return (
          <Sequence key={i} from={s.from} durationInFrames={s.dur + tail} layout="none">
            <AbsoluteFill>
              {s.kind === 'map' ? <MapFlyover dur={s.dur + tail} /> : <ShotLayer s={s} idx={i} />}
            </AbsoluteFill>
          </Sequence>
        );
      })}
      </AbsoluteFill>
      {/* light leak (screen) di transisi tertentu */}
      {shots.map((s, i) => s.leak ? (
        <Sequence key={`l${i}`} from={Math.max(0, s.from - 8)} durationInFrames={48} layout="none">
          <LeakLayer file={s.leak} />
        </Sequence>
      ) : null)}
      {/* vignette */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)', pointerEvents: 'none' }} />
      <DayBar a={D.dayA} b={D.dayB} />
      {/* glass chips lokasi/tanggal */}
      {D.chips.map((c, i) => (
        <Sequence key={`c${i}`} from={c.f} durationInFrames={c.dur} layout="none"><GlassChip title={c.title} sub={c.sub} dur={c.dur} y={1180} icon={c.icon} /></Sequence>
      ))}
      {D.kinetic.map((k, i) => (
        <Sequence key={`k${i}`} from={Math.max(0, k.s)} durationInFrames={k.d ?? (k.style === 'chant' ? 60 : 42)} layout="none"><Kinetic k={k} /></Sequence>
      ))}
      <Captions />
      <Sequence from={at(iOutro)} durationInFrames={shots[iOutro].dur} layout="none"><Outro dur={shots[iOutro].dur} /></Sequence>
      <AbsoluteFill style={{ background: '#000', opacity: fadeEnd }} />
    </AbsoluteFill>
  );
};

const LeakLayer: React.FC<{ file: string }> = ({ file }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 10, 34, 48], [0, 0.55, 0.45, 0], clamp);
  return (
    <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: o }}>
      <OffthreadVideo src={staticFile(`vfx/light-leaks/${file}.mp4`)} muted style={{ width: 1080, height: 1920, objectFit: 'cover' }} />
    </AbsoluteFill>
  );
};
