// Gaya "arsip sejarah / sepia" 9:16: kertas tua + grain film + goresan, cap tinta, kliping koran,
// mesin tik & telegraf digambar dengan kode. Proyek 03 "keyboard QWERTY".
// Data kata: src/arsip/kb03.json (editor/align_naskah.py, dari VO olahan). Audio di-mux terpisah.
import React from 'react';
import { AbsoluteFill, Easing, interpolate, random, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import data from './kb03.json';

const D = data as { fps: number; total: number; words: { w: string; s: number; e: number }[] };
export const ARSIP_TOTAL = D.total;

const FONT = 'Inter, sans-serif';
const MONO = '"DejaVu Sans Mono", monospace';
const PAPER = '#E9DCC0';
const INK = '#2B2118';
const BROWN = '#6B4F2E';
const STAMP = '#B0302A';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const eOut = Easing.out(Easing.cubic);
const sec = (s: number) => Math.round(s * 30);

const useSp = (from: number, damping = 14) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - from, fps, config: { damping, stiffness: 180 } });
};

// ------------------------------------------------------------- lapisan kertas & film
const Paper: React.FC<{ color?: number }> = ({ color = 0 }) => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, ${PAPER} 0%, #D8C6A0 60%, #9C8258 100%)`, filter: `saturate(${1 + color})` }} />
);

const Film: React.FC<{ strength?: number }> = ({ strength = 1 }) => {
  const f = useCurrentFrame();
  const flick = 0.04 * strength * random(`fl${Math.floor(f / 2)}`);
  const scratches = [0, 1].map((i) => {
    const seed = Math.floor(f / 9) * 7 + i;
    return { x: random(`sx${seed}`) * 1080, o: random(`so${seed}`) > 0.55 ? 0.35 : 0 };
  });
  const dust = Array.from({ length: 10 }).map((_, i) => ({
    x: random(`dx${f}-${i}`) * 1080, y: random(`dy${f}-${i}`) * 1920, r: 1 + random(`dr${f}-${i}`) * 3,
    o: random(`do${f}-${i}`) > 0.6 ? 0.5 : 0,
  }));
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, opacity: 0.22 * strength, mixBlendMode: 'multiply' }}>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 8} /></filter>
        <rect width={1080} height={1920} filter="url(#grain)" />
      </svg>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {scratches.map((s, i) => <line key={i} x1={s.x} y1={0} x2={s.x + 6} y2={1920} stroke={INK} strokeOpacity={s.o * strength} strokeWidth={2} />)}
        {dust.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={INK} opacity={d.o * strength} />)}
      </svg>
      <AbsoluteFill style={{ background: '#000', opacity: flick }} />
      <AbsoluteFill style={{ boxShadow: 'inset 0 0 260px rgba(40,25,10,0.65)' }} />
    </AbsoluteFill>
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
  return (
    <div style={{
      position: 'absolute', top: 1360, left: 0, width: 1080, textAlign: 'center', fontFamily: FONT, fontWeight: 800,
      fontSize: text.length > 10 ? 96 : 116, color: '#FFF6E2', WebkitTextStroke: `16px ${INK}`, paintOrder: 'stroke fill',
      transform: `scale(${interpolate(sp, [0, 1], [0.72, 1])})`, textShadow: '0 6px 16px rgba(40,25,10,0.5)',
    }}>{text}</div>
  );
};

// ------------------------------------------------------------- elemen
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

const Keyboard: React.FC<{ kind: 'phone' | 'typewriter'; lit?: string; shuffle?: number; y?: number; color?: boolean; tap?: number }> = ({ kind, lit = '', shuffle = 0, y = 640, color = false, tap }) => {
  const f = useCurrentFrame();
  const all = ROWS.join('');
  const perm = (i: number) => {
    if (!shuffle) return all[i];
    const seed = Math.floor(f / 6);
    return all[Math.floor(random(`p${seed}-${i}`) * all.length)];
  };
  const keyW = kind === 'phone' ? 92 : 84;
  let k = 0;
  return (
    <div style={{ position: 'absolute', top: y, left: 0, width: 1080, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: kind === 'phone' ? 18 : 26 }}>
      {ROWS.map((row, r) => (
        <div key={r} style={{ display: 'flex', gap: kind === 'phone' ? 10 : 16, marginLeft: kind === 'typewriter' ? r * 34 : 0 }}>
          {row.split('').map((ch) => {
            const i = k++;
            const letter = perm(i);
            const on = lit.includes(ch) && !shuffle;
            const tapOn = tap !== undefined && (f + i * 7) % 23 < 4;
            const common: React.CSSProperties = {
              width: keyW, height: kind === 'phone' ? 118 : keyW, display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: kind === 'phone' ? FONT : MONO, fontWeight: 800, fontSize: kind === 'phone' ? 50 : 42,
              transform: `scale(${on || tapOn ? 1.12 : 1})`,
            };
            return kind === 'phone' ? (
              <div key={ch} style={{ ...common, borderRadius: 14, background: on ? (color ? '#2F80ED' : STAMP) : tapOn ? '#cfd8e3' : color ? '#fff' : '#F6EDDA',
                color: on ? '#fff' : color ? '#111' : INK, boxShadow: `0 4px 0 ${color ? '#9aa4b1' : '#A68C62'}` }}>{letter}</div>
            ) : (
              <div key={ch} style={{ ...common, borderRadius: 999, background: on ? STAMP : '#1E1813', color: '#F3E7D3',
                border: '6px solid #A88B5A', boxShadow: '0 8px 0 #3a2c1d' }}>{letter}</div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

const Stamp: React.FC<{ text: string; at: number; x?: number; y?: number; rot?: number; size?: number; color?: string }> = ({ text, at, x = 540, y = 500, rot = -10, size = 110, color = STAMP }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const p = interpolate(f, [at, at + 5], [0, 1], { ...clamp, easing: eOut });
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(${rot}deg) scale(${interpolate(p, [0, 1], [2.2, 1])})`,
      opacity: p * 0.9, border: `10px solid ${color}`, color, fontFamily: FONT, fontWeight: 800, fontSize: size, padding: '6px 30px',
      borderRadius: 16, letterSpacing: 4, whiteSpace: 'nowrap', mixBlendMode: 'multiply' }}>{text}</div>
  );
};

const Clipping: React.FC<{ head: string; body: string; p: number; y?: number; strike?: number }> = ({ head, body, p, y = 330, strike = 0 }) => (
  <div style={{ position: 'absolute', top: y, left: 540, width: 860, boxSizing: 'border-box', transform: `translateX(-50%) rotate(${-2 + (1 - p) * 8}deg) translateY(${(1 - p) * 80}px)`,
    opacity: p, background: '#F4EAD5', padding: '34px 44px', boxShadow: '0 14px 30px rgba(40,25,10,0.35)', fontFamily: 'DejaVu Serif, serif', color: INK }}>
    <div style={{ fontSize: 30, letterSpacing: 6, borderBottom: `3px double ${INK}`, paddingBottom: 10, fontWeight: 700 }}>KATA ORANG</div>
    <div style={{ fontSize: 64, fontWeight: 800, marginTop: 18, lineHeight: 1.1, position: 'relative' }}>
      {head}
      {strike > 0 && <div style={{ position: 'absolute', left: 0, top: '50%', height: 12, width: `${strike * 100}%`, background: STAMP, transform: 'rotate(-3deg)' }} />}
    </div>
    <div style={{ fontSize: 34, marginTop: 14, color: BROWN }}>{body}</div>
  </div>
);

const YearBadge: React.FC<{ text: string; p: number; y?: number }> = ({ text, p, y = 300 }) => (
  <div style={{ position: 'absolute', top: y, left: 540, transform: `translateX(-50%) scale(${p})`, fontFamily: MONO, fontWeight: 800,
    fontSize: 100, color: INK, background: '#F4EAD5', padding: '6px 40px', whiteSpace: 'nowrap', border: `6px solid ${INK}`, boxShadow: '10px 10px 0 rgba(43,33,24,0.85)' }}>{text}</div>
);

const Label: React.FC<{ text: string; p: number; y?: number; size?: number; bg?: string; fg?: string }> = ({ text, p, y = 300, size = 60, bg = INK, fg = '#F3E7D3' }) => (
  <div style={{ position: 'absolute', top: y, left: 540, transform: `translateX(-50%) scale(${interpolate(p, [0, 1], [0.6, 1])})`, opacity: Math.min(1, p * 1.5),
    background: bg, color: fg, fontFamily: FONT, fontWeight: 800, fontSize: size, padding: '16px 34px', borderRadius: 12, whiteSpace: 'nowrap' }}>{text}</div>
);

const Drift: React.FC<{ dur: number; z0?: number; z1?: number; children: React.ReactNode }> = ({ dur, z0 = 1, z1 = 1.06, children }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, dur], [z0, z1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  return <AbsoluteFill style={{ transform: `translate(${5 * Math.sin(f / 25)}px,${4 * Math.cos(f / 31)}px) scale(${z})` }}>{children}</AbsoluteFill>;
};

// kipas tuas mesin tik: dua tuas naik bersamaan lalu bertabrakan
const Typebars: React.FC<{ jam: number }> = ({ jam }) => {
  const f = useCurrentFrame();
  const n = 15;
  const rise = interpolate(f, [jam - 14, jam], [0, 1], { ...clamp, easing: eOut });
  const shake = f >= jam && f < jam + 10 ? 6 * Math.sin(f * 2.5) : 0;
  return (
    <svg width={1080} height={700} style={{ position: 'absolute', top: 520, left: 0 }}>
      <path d="M 140 620 A 400 400 0 0 1 940 620" fill="none" stroke={BROWN} strokeWidth={14} />
      {Array.from({ length: n }).map((_, i) => {
        const a = Math.PI * (0.08 + (0.84 * i) / (n - 1));
        const bx = 540 - 400 * Math.cos(a), by = 620 - 400 * Math.sin(a);
        const active = i === 6 || i === 8;
        const tx = active ? interpolate(rise, [0, 1], [bx, 540 + (i === 6 ? -14 : 14) + shake]) : 540 - 120 * Math.cos(a);
        const ty = active ? interpolate(rise, [0, 1], [by, 150]) : 620 - 120 * Math.sin(a);
        return <line key={i} x1={bx} y1={by} x2={tx} y2={ty} stroke={active ? STAMP : INK} strokeWidth={active ? 16 : 10} strokeLinecap="round" />;
      })}
      {f >= jam && <text x={540} y={110} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={64} fill={STAMP}>NYANGKUT!</text>}
    </svg>
  );
};

// telegraf: kunci Morse + pita titik-garis berjalan
const Telegraph: React.FC = () => {
  const f = useCurrentFrame();
  const press = (f % 14) < 5;
  const code = '.-- . .-. - -.-- ... --- ... .-.. --- -. --. ';
  return (
    <AbsoluteFill>
      <svg width={1080} height={900} style={{ position: 'absolute', top: 480 }}>
        <rect x={240} y={560} width={600} height={70} rx={14} fill={BROWN} />
        <rect x={300} y={520} width={60} height={40} fill="#8a6a3e" />
        <g transform={`rotate(${press ? 4 : 0} 330 520)`}>
          <rect x={330} y={500} width={420} height={22} rx={8} fill="#2a2019" />
          <ellipse cx={760} cy={490} rx={60} ry={26} fill="#1b140f" />
        </g>
        <rect x={0} y={200} width={1080} height={110} fill="#F4EAD5" stroke={INK} strokeWidth={3} />
        {code.split('').map((c, i) => {
          const x = 1080 - ((f * 9) % 2400) + i * 52 - 200;
          if (c === '.') return <circle key={i} cx={x} cy={255} r={12} fill={INK} />;
          if (c === '-') return <rect key={i} x={x - 22} y={245} width={44} height={20} rx={6} fill={INK} />;
          return null;
        })}
      </svg>
    </AbsoluteFill>
  );
};

const PaperDoc: React.FC<{ p: number; scan: number }> = ({ p, scan }) => (
  <div style={{ position: 'absolute', top: 280, left: 540, width: 820, height: 980, boxSizing: 'border-box', transform: `translateX(-50%) rotate(${2 - p * 3}deg) scale(${interpolate(p, [0, 1], [0.8, 1])})`,
    opacity: p, background: '#F7EFDD', boxShadow: '0 20px 40px rgba(40,25,10,0.4)', padding: '60px 64px', fontFamily: 'DejaVu Serif, serif', color: INK, overflow: 'hidden' }}>
    <div style={{ fontSize: 28, letterSpacing: 4 }}>ZINBUN 2009/2010 No.42</div>
    <div style={{ fontSize: 66, fontWeight: 800, marginTop: 30, lineHeight: 1.1 }}>On the Prehistory of QWERTY</div>
    <div style={{ fontSize: 34, marginTop: 24, fontStyle: 'italic' }}>Koichi Yasuoka &amp; Motoko Yasuoka</div>
    {Array.from({ length: 11 }).map((_, i) => (
      <div key={i} style={{ height: 14, background: '#CDBC98', marginTop: i ? 22 : 50, width: `${70 + ((i * 37) % 30)}%` }} />
    ))}
    <div style={{ position: 'absolute', left: 0, top: 380 + scan * 520, width: '100%', height: 70, background: 'rgba(255,210,63,0.35)' }} />
  </div>
);

const Card: React.FC<{ children: React.ReactNode; p: number; y: number }> = ({ children, p, y }) => (
  <div style={{ position: 'absolute', top: y, left: 90, width: 900, boxSizing: 'border-box', opacity: p, transform: `translateY(${(1 - p) * 60}px) rotate(-1deg)`,
    background: '#F4EAD5', border: `4px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: 40, fontFamily: FONT, color: INK }}>{children}</div>
);

// ------------------------------------------------------------- adegan (frame lokal)
const SceneMyth: React.FC<{ dur: number; stamp?: number }> = ({ dur, stamp }) => {
  const c = useSp(4);
  return (
    <Drift dur={dur}>
      <Paper />
      <Keyboard kind="phone" shuffle={1} y={860} />
      <Clipping head="Huruf diacak biar ngetik lambat" body="…begitu ceritanya." p={c} />
      {stamp !== undefined && <Stamp text="BELUM TENTU" at={stamp} y={720} />}
    </Drift>
  );
};

const SceneQwerty: React.FC<{ dur: number; litFrom: number; tw: number; year: number }> = ({ dur, litFrom, tw, year }) => {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.min(6, Math.floor((f - litFrom) / 6) + 1));
  const lit = f >= litFrom ? 'QWERTY'.slice(0, n) : '';
  const toTw = interpolate(f, [tw - 6, tw + 6], [0, 1], clamp);
  const yb = useSp(year, 10);
  return (
    <Drift dur={dur}>
      <Paper />
      <AbsoluteFill style={{ opacity: 1 - toTw }}><Keyboard kind="phone" lit={lit} y={760} /></AbsoluteFill>
      <AbsoluteFill style={{ opacity: toTw, transform: `scale(${interpolate(toTw, [0, 1], [1.15, 1])})` }}>
        <div style={{ position: 'absolute', top: 640, left: 110, width: 860, height: 520, borderRadius: '50px 50px 20px 20px', background: '#3a2c1d', boxShadow: '0 20px 0 #23190f' }} />
        <Keyboard kind="typewriter" lit="QWERTY" y={700} />
      </AbsoluteFill>
      <YearBadge text="1870-an" p={yb} y={380} />
    </Drift>
  );
};

const SceneJam: React.FC<{ dur: number; jam: number; slow: number }> = ({ dur, jam, slow }) => {
  const f = useCurrentFrame();
  const l = useSp(0);
  const needle = interpolate(f, [slow - 6, slow + 18], [-50, 60], { ...clamp, easing: eOut });
  const showGauge = f >= slow - 8;
  return (
    <Drift dur={dur}>
      <Paper />
      <Label text="CERITA POPULER" p={l} y={250} />
      <AbsoluteFill style={{ opacity: showGauge ? 0.15 : 1 }}><Typebars jam={jam} /></AbsoluteFill>
      {showGauge && (
        <svg width={1080} height={700} style={{ position: 'absolute', top: 560 }}>
          <path d="M 240 520 A 300 300 0 0 1 840 520" fill="none" stroke={INK} strokeWidth={18} />
          <text x={250} y={590} fontFamily={MONO} fontWeight={800} fontSize={46} fill={INK}>LAMBAT</text>
          <text x={700} y={590} fontFamily={MONO} fontWeight={800} fontSize={46} fill={INK}>CEPAT</text>
          <g transform={`rotate(${-needle} 540 520)`}><line x1={540} y1={520} x2={540} y2={270} stroke={STAMP} strokeWidth={14} strokeLinecap="round" /></g>
          <circle cx={540} cy={520} r={26} fill={INK} />
        </svg>
      )}
    </Drift>
  );
};

const ScenePaper: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const p = useSp(0, 12);
  const scan = interpolate(f, [20, dur], [0, 1], clamp);
  return (
    <Drift dur={dur}>
      <Paper />
      <PaperDoc p={p} scan={scan} />
    </Drift>
  );
};

const SceneChange: React.FC<{ dur: number; tele: number }> = ({ dur, tele }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [tele - 6, tele + 6], [0, 1], clamp);
  const l = useSp(0), l2 = useSp(tele + 4);
  return (
    <Drift dur={dur}>
      <Paper />
      <AbsoluteFill style={{ opacity: 1 - t }}>
        <Label text="BERUBAH-UBAH" p={l} y={300} />
        <Keyboard kind="typewriter" shuffle={1} y={720} />
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: t }}>
        <Label text="OPERATOR TELEGRAF" p={l2} y={300} />
        <Telegraph />
      </AbsoluteFill>
    </Drift>
  );
};

const SceneBukan: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const strike = interpolate(f, [6, 20], [0, 1], { ...clamp, easing: eOut });
  return (
    <Drift dur={dur}>
      <Paper />
      <Clipping head="Huruf diacak biar ngetik lambat" body="…begitu ceritanya." p={1} strike={strike} />
      <Stamp text="MITOS" at={16} y={900} size={150} />
    </Drift>
  );
};

const SceneNow: React.FC<{ dur: number; hafal: number }> = ({ dur, hafal }) => {
  const f = useCurrentFrame();
  const c = interpolate(f, [0, 14], [0, 1], clamp);
  const l = useSp(hafal);
  return (
    <Drift dur={dur}>
      <AbsoluteFill style={{ background: `linear-gradient(#20262e, #12161b)`, opacity: c }} />
      <AbsoluteFill style={{ opacity: 1 - c }}><Paper /></AbsoluteFill>
      <Keyboard kind="phone" y={800} color={c > 0.5} tap={f >= hafal ? 1 : undefined} lit={f < hafal ? 'QWERTY' : ''} />
      <Label text="SUDAH TERLANJUR HAFAL" p={l} y={420} size={58} bg="#F3E7D3" fg={INK} />
    </Drift>
  );
};

const ScenePoll: React.FC = () => {
  const a = useSp(0), b = useSp(8), c = useSp(14);
  return (
    <AbsoluteFill>
      <Paper />
      <Card p={a} y={360}>
        <div style={{ fontSize: 36, fontWeight: 600, color: BROWN }}>Ngetik di HP</div>
        <div style={{ fontSize: 66, fontWeight: 800, marginTop: 8 }}>Kamu tim mana?</div>
      </Card>
      <div style={{ position: 'absolute', top: 760, left: 90, width: 900, display: 'flex', gap: 30 }}>
        {[['DUA JEMPOL', INK, b], ['SATU JEMPOL', STAMP, c]].map(([t, col, p]) => (
          <div key={t as string} style={{ flex: 1, opacity: p as number, transform: `translateY(${(1 - (p as number)) * 60}px)`, background: col as string,
            color: '#F3E7D3', fontFamily: FONT, fontWeight: 800, fontSize: 50, textAlign: 'center', padding: '34px 0', borderRadius: 14 }}>{t as string}</div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const SceneFollow: React.FC<{ tap: number }> = ({ tap }) => {
  const f = useCurrentFrame();
  const a = useSp(0);
  const pressed = f >= tap;
  const press = interpolate(f, [tap - 4, tap, tap + 6], [1, 0.9, 1], clamp);
  return (
    <AbsoluteFill>
      <Paper />
      <Card p={a} y={380}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
          <div style={{ width: 150, height: 150, borderRadius: 999, background: STAMP, color: '#F3E7D3', fontWeight: 800, fontSize: 84,
            display: 'flex', alignItems: 'center', justifyContent: 'center' }}>C</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 56 }}>Cetakinds</div>
            <div style={{ fontWeight: 500, fontSize: 34, color: BROWN, marginTop: 6 }}>1 "kok bisa" tiap hari</div>
          </div>
        </div>
      </Card>
      <div style={{ position: 'absolute', left: 240, top: 760, width: 600, transform: `scale(${press})`, background: pressed ? '#8a7a62' : STAMP,
        color: '#F3E7D3', fontFamily: FONT, fontWeight: 800, fontSize: 64, textAlign: 'center', padding: '34px 0', borderRadius: 999 }}>{pressed ? 'DIIKUTI' : 'IKUTI'}</div>
      {f > tap - 14 && f < tap + 14 && (
        <div style={{ position: 'absolute', left: 595, top: 805 + interpolate(f, [tap - 14, tap - 2], [140, 0], clamp), width: 90, height: 90,
          borderRadius: 999, background: 'rgba(255,255,255,0.85)', border: `6px solid ${INK}` }} />
      )}
    </AbsoluteFill>
  );
};

const Chip: React.FC<{ text: string; from: number; dur: number }> = ({ text, from, dur }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [from, from + 8, from + dur - 8, from + dur], [0, 1, 1, 0], clamp);
  if (op <= 0) return null;
  return (
    <div style={{ position: 'absolute', top: 1570, left: 540, transform: 'translateX(-50%)', opacity: op, background: 'rgba(43,33,24,0.82)',
      color: '#F3E7D3', fontFamily: 'Poppins, Inter, sans-serif', fontWeight: 700, fontSize: 30, padding: '10px 24px', borderRadius: 999, whiteSpace: 'nowrap' }}>{text}</div>
  );
};

// ------------------------------------------------------------- susunan
type Sc = { from: number; to: number; el: (dur: number) => React.ReactNode };
const SCENES: Sc[] = [
  { from: 0, to: sec(3.07), el: (d) => <SceneMyth dur={d} /> },
  { from: sec(3.07), to: sec(5.37), el: (d) => <SceneMyth dur={d} stamp={sec(4.0) - sec(3.07)} /> },
  { from: sec(5.37), to: sec(9.57), el: (d) => <SceneQwerty dur={d} litFrom={sec(5.83) - sec(5.37)} tw={sec(7.4) - sec(5.37)} year={sec(8.07) - sec(5.37)} /> },
  { from: sec(9.57), to: sec(15.23), el: (d) => <SceneJam dur={d} jam={sec(12.6) - sec(9.57)} slow={sec(14.03) - sec(9.57)} /> },
  { from: sec(15.23), to: sec(20.03), el: (d) => <ScenePaper dur={d} /> },
  { from: sec(20.03), to: sec(25.77), el: (d) => <SceneChange dur={d} tele={sec(23.47) - sec(20.03)} /> },
  { from: sec(25.77), to: sec(27.83), el: (d) => <SceneBukan dur={d} /> },
  { from: sec(27.83), to: sec(32.47), el: (d) => <SceneNow dur={d} hafal={sec(30.03) - sec(27.83)} /> },
  { from: sec(32.47), to: sec(35.83), el: () => <ScenePoll /> },
  { from: sec(35.83), to: sec(39.3), el: () => <SceneFollow tap={sec(36.1) - sec(35.83)} /> },
  { from: sec(39.3), to: D.total, el: (d) => <SceneMyth dur={d} /> },
];

export const ArsipSepia: React.FC = () => {
  const f = useCurrentFrame();
  const modern = f >= sec(27.83) + 14 && f < sec(32.47);
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      {SCENES.map((s, i) => (
        <Sequence key={i} from={s.from} durationInFrames={Math.max(1, s.to - s.from)} layout="none">
          <AbsoluteFill>{s.el(s.to - s.from)}</AbsoluteFill>
        </Sequence>
      ))}
      {SCENES.slice(1).map((s, i) => {
        const o = interpolate(f, [s.from - 1, s.from, s.from + 5], [0, 0.45, 0], clamp);
        return o > 0 ? <AbsoluteFill key={i} style={{ background: '#FFF6E2', opacity: o }} /> : null;
      })}
      <Film strength={modern ? 0.3 : 1} />
      <Caption />
      <Chip text="Sumber: Yasuoka & Yasuoka, ZINBUN No.42 (2009/2010)" from={sec(5.37)} dur={sec(4.2)} />
      <Chip text="Kyoto University · Kyoto University of Foreign Studies" from={sec(15.23)} dur={sec(4.8)} />
      <Chip text="Sumber: Yasuoka & Yasuoka, On the Prehistory of QWERTY" from={sec(20.03)} dur={sec(7.8)} />
      <div style={{ position: 'absolute', right: 40, bottom: 50, color: INK, opacity: 0.55, fontFamily: FONT, fontWeight: 800, fontSize: 34 }}>cetakinds</div>
    </AbsoluteFill>
  );
};
