import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { theme } from '../theme';

// Alat gambar gaya "Blueprint teknis": garis putih tipis yang tergambar sendiri (pathLength + dashoffset),
// label mesin ketik mono, garis ukur, stempel kuning. Kanvas SVG 1080x1920.
export const BP = {
  line: '#FFFFFF',
  dim: 'rgba(255,255,255,0.72)',
  faint: 'rgba(255,255,255,0.35)',
  accent: theme.colors.accentHighlight, // kuning #F2C14E
  bg: theme.colors.bgPrimary,
  font: theme.typography.fontMono,
};

const ease = Easing.bezier(0.45, 0, 0.2, 1);

/** progres 0..1 menggambar sebuah elemen mulai `delay` frame selama `dur` frame */
export const useDraw = (delay = 0, dur = 14) => {
  const f = useCurrentFrame();
  return interpolate(f, [delay, delay + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
};

type Stroke = { delay?: number; dur?: number; color?: string; w?: number; dash?: boolean; fill?: string };

/** satu path yang tergambar sendiri */
export const Ln: React.FC<Stroke & { d: string }> = ({ d, delay = 0, dur = 14, color = BP.line, w = 5, dash, fill }) => {
  const p = useDraw(delay, dur);
  if (p <= 0) return null;
  return (
    <path
      d={d}
      pathLength={1}
      fill={fill && p >= 1 ? fill : 'none'}
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dash ? '0.02 0.015' : '1 1'}
      strokeDashoffset={dash ? 0 : 1 - p}
      opacity={dash ? p : 1}
    />
  );
};

export const Circ: React.FC<Stroke & { cx: number; cy: number; r: number }> = ({ cx, cy, r, ...s }) => (
  <Ln d={`M ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy}`} {...s} />
);

/** teks mono yang diketik huruf per huruf */
export const Label: React.FC<{
  x: number; y: number; text: string; delay?: number; size?: number; color?: string;
  anchor?: 'start' | 'middle' | 'end'; weight?: number; cps?: number;
}> = ({ x, y, text, delay = 0, size = 34, color = BP.dim, anchor = 'start', weight = 500, cps = 1.6 }) => {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.min(text.length, Math.floor((f - delay) * cps)));
  if (n <= 0) return null;
  const cursor = n < text.length && Math.floor(f / 4) % 2 === 0 ? '▍' : '';
  return (
    <text x={x} y={y} fill={color} fontFamily={BP.font} fontSize={size} fontWeight={weight} textAnchor={anchor} letterSpacing={1}>
      {text.slice(0, n)}
      {cursor}
    </text>
  );
};

/** label dengan garis penunjuk (callout) dari titik (px,py) ke teks */
export const Callout: React.FC<{ px: number; py: number; x: number; y: number; text: string; delay?: number; color?: string; size?: number }> = ({
  px, py, x, y, text, delay = 0, color = BP.dim, size = 32,
}) => {
  const right = x >= px;
  return (
    <>
      <Circ cx={px} cy={py} r={7} delay={delay} dur={6} color={color} w={3} />
      <Ln d={`M ${px} ${py} L ${x} ${y} L ${x + (right ? 40 : -40)} ${y}`} delay={delay + 3} dur={10} color={color} w={2.5} />
      <Label x={x + (right ? 52 : -52)} y={y + size * 0.35} text={text} delay={delay + 10} size={size} color={color} anchor={right ? 'start' : 'end'} />
    </>
  );
};

/** garis ukur teknis: panah dua arah + teks di tengah */
export const Dim: React.FC<{ x1: number; y1: number; x2: number; y2: number; label: string; delay?: number; color?: string; off?: number }> = ({
  x1, y1, x2, y2, label, delay = 0, color = BP.dim, off = 0,
}) => {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const nx = -Math.sin(ang) * off, ny = Math.cos(ang) * off;
  const a1 = { x: x1 + nx, y: y1 + ny }, a2 = { x: x2 + nx, y: y2 + ny };
  const tick = (p: { x: number; y: number }) => {
    const tx = -Math.sin(ang) * 16, ty = Math.cos(ang) * 16;
    return `M ${p.x - tx} ${p.y - ty} L ${p.x + tx} ${p.y + ty}`;
  };
  const mx = (a1.x + a2.x) / 2, my = (a1.y + a2.y) / 2;
  return (
    <>
      <Ln d={`M ${a1.x} ${a1.y} L ${a2.x} ${a2.y}`} delay={delay} dur={12} color={color} w={2.5} />
      <Ln d={tick(a1)} delay={delay} dur={5} color={color} w={2.5} />
      <Ln d={tick(a2)} delay={delay + 8} dur={5} color={color} w={2.5} />
      <g transform={`translate(${mx} ${my}) rotate(${(ang * 180) / Math.PI})`}>
        <Label x={0} y={-14} text={label} delay={delay + 10} size={30} color={color} anchor="middle" />
      </g>
    </>
  );
};

/** stempel kuning: jatuh dari besar ke ukuran normal dengan sedikit pantulan */
export const Stamp: React.FC<{ x: number; y: number; text: string; delay?: number; size?: number; rot?: number; color?: string }> = ({
  x, y, text, delay = 0, size = 64, rot = -6, color = BP.accent,
}) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (f < delay) return null;
  const s = spring({ frame: f - delay, fps, config: { mass: 0.6, damping: 11, stiffness: 220 } });
  const sc = interpolate(s, [0, 1], [1.8, 1]);
  const w = text.length * size * 0.62 + 56;
  const h = size * 1.5;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${sc})`} opacity={Math.min(1, s * 1.4)}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="none" stroke={color} strokeWidth={6} rx={6} />
      <rect x={-w / 2 + 10} y={-h / 2 + 10} width={w - 20} height={h - 20} fill="none" stroke={color} strokeWidth={2} rx={3} />
      <text x={0} y={size * 0.35} fill={color} fontFamily={BP.font} fontSize={size} fontWeight={800} textAnchor="middle" letterSpacing={3}>
        {text}
      </text>
    </g>
  );
};

/** muncul dengan pegas (untuk ikon/objek yang tidak "digambar") */
export const Pop: React.FC<{ delay?: number; x: number; y: number; children: React.ReactNode; from?: number }> = ({ delay = 0, x, y, children, from = 0.4 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (f < delay) return null;
  const s = spring({ frame: f - delay, fps, config: theme.springs.bouncy });
  return <g transform={`translate(${x} ${y}) scale(${from + (1 - from) * s})`} opacity={Math.min(1, s * 1.5)}>{children}</g>;
};

// ---------------------------------------------------------------------------------------------- objek
export type Pose = 'stand' | 'crouch' | 'panic' | 'slump' | 'point' | 'hide' | 'walk';

/** stickman blueprint; `kumis` = Pak Darto, `coat` = dokter. (x,y) = titik kaki, s = skala */
export const Figure: React.FC<{ x: number; y: number; s?: number; pose?: Pose; delay?: number; kumis?: boolean; coat?: boolean; flip?: boolean; glove?: boolean }> = ({
  x, y, s = 1, pose = 'stand', delay = 0, kumis, coat, flip, glove,
}) => {
  const f = useCurrentFrame();
  const bob = Math.sin((f - delay) / 9) * 3; // micro-motion bernapas
  const P: Record<Pose, { hip: number; arms: string; legs: string; head: [number, number]; lean: number }> = {
    stand: { hip: -190, head: [0, -420], lean: 0, arms: 'M 0 -330 L -70 -230 M 0 -330 L 70 -230', legs: 'M 0 -190 L -50 0 M 0 -190 L 50 0' },
    walk: { hip: -190, head: [0, -420], lean: 0, arms: 'M 0 -330 L -60 -240 M 0 -330 L 75 -250', legs: 'M 0 -190 L -70 0 M 0 -190 L 60 -10' },
    crouch: { hip: -110, head: [40, -300], lean: 40, arms: 'M 30 -220 L 110 -120 L 150 -40 M 30 -220 L 60 -110 L 120 -30', legs: 'M 0 -110 L -60 -60 L -30 0 M 0 -110 L 50 -60 L 70 0' },
    panic: { hip: -190, head: [0, -420], lean: 0, arms: 'M 0 -330 L -90 -400 L -110 -480 M 0 -330 L 90 -400 L 110 -480', legs: 'M 0 -190 L -60 0 M 0 -190 L 60 0' },
    slump: { hip: -170, head: [30, -360], lean: 30, arms: 'M 20 -290 L -10 -170 M 20 -290 L 50 -160', legs: 'M 0 -170 L -40 0 M 0 -170 L 40 0' },
    point: { hip: -190, head: [0, -420], lean: 0, arms: 'M 0 -330 L -60 -230 M 0 -330 L 110 -340 L 190 -360', legs: 'M 0 -190 L -50 0 M 0 -190 L 50 0' },
    hide: { hip: -190, head: [0, -420], lean: 0, arms: 'M 0 -330 L -35 -250 L 10 -210 M 0 -330 L 35 -250 L -10 -210', legs: 'M 0 -190 L -50 0 M 0 -190 L 50 0' },
  };
  const p = P[pose];
  const [hx, hy] = p.head;
  return (
    <g transform={`translate(${x} ${y + bob}) scale(${flip ? -s : s} ${s})`}>
      <Circ cx={hx} cy={hy} r={58} delay={delay} dur={12} w={6} />
      {kumis ? <Ln d={`M ${hx - 26} ${hy + 22} Q ${hx} ${hy + 8} ${hx + 26} ${hy + 22}`} delay={delay + 8} dur={6} w={6} /> : null}
      <Ln d={`M ${hx - 18} ${hy - 6} L ${hx - 18} ${hy + 2} M ${hx + 18} ${hy - 6} L ${hx + 18} ${hy + 2}`} delay={delay + 8} dur={4} w={6} />
      <Ln d={`M ${hx * 0.5} ${hy + 58} L 0 ${p.hip}`} delay={delay + 6} dur={10} w={6} />
      <Ln d={p.arms} delay={delay + 12} dur={12} w={6} />
      <Ln d={p.legs} delay={delay + 14} dur={12} w={6} />
      {coat ? <Ln d={`M ${hx * 0.5 - 50} ${hy + 75} L -60 ${p.hip + 60} M ${hx * 0.5 + 50} ${hy + 75} L 60 ${p.hip + 60} M -20 ${hy + 110} Q 0 ${hy + 200} 30 ${hy + 160}`} delay={delay + 16} dur={12} color={BP.dim} w={3} /> : null}
      {glove ? (
        <>
          <Circ cx={-10} cy={-205} r={30} delay={delay + 18} dur={8} color={BP.accent} w={5} />
          <Circ cx={10} cy={-215} r={30} delay={delay + 20} dur={8} color={BP.accent} w={5} />
        </>
      ) : null}
    </g>
  );
};

/** ular kecil bergoyang; (x,y) = ekor, len = panjang px */
export const Snake: React.FC<{ x: number; y: number; len?: number; delay?: number; flip?: boolean; color?: string }> = ({
  x, y, len = 300, delay = 0, flip, color = BP.accent,
}) => {
  const f = useCurrentFrame();
  const ph = (f - delay) / 4;
  const pts: string[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    pts.push(`${i === 0 ? 'M' : 'L'} ${u * len} ${Math.sin(u * 9 + ph) * 16 * (0.4 + u * 0.6)}`);
  }
  const hy = Math.sin(9 + ph) * 16;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <Ln d={pts.join(' ')} delay={delay} dur={12} color={color} w={8} />
      <Circ cx={len + 10} cy={hy} r={14} delay={delay + 10} dur={5} color={color} w={6} />
      <Ln d={`M ${len + 24} ${hy} L ${len + 42} ${hy - 6} M ${len + 24} ${hy} L ${len + 42} ${hy + 6}`} delay={delay + 14} dur={4} color={color} w={3} />
    </g>
  );
};

const FINGERS = [
  { name: 'JEMPOL', x: -150, y: -40, len: 120, ang: -50 },
  { name: 'TELUNJUK', x: -85, y: -120, len: 190, ang: -8 },
  { name: 'TENGAH', x: -20, y: -130, len: 215, ang: 0 },
  { name: 'MANIS', x: 45, y: -120, len: 195, ang: 6 },
  { name: 'KELINGKING', x: 105, y: -95, len: 150, ang: 14 },
];

/** telapak tangan tampak depan; missing = indeks jari yang hilang (garis putus-putus), bite = indeks jari bergigit */
export const Hand: React.FC<{ x: number; y: number; s?: number; delay?: number; missing?: number; bite?: number; labels?: boolean; hl?: number }> = ({
  x, y, s = 1, delay = 0, missing, bite, labels, hl,
}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <Ln d="M -165 -60 Q -175 120 -90 200 L 90 200 Q 150 110 140 -90 L -120 -110 Z" delay={delay} dur={16} w={6} />
    {FINGERS.map((fg, i) => {
      const gone = missing === i;
      const color = gone ? BP.faint : hl === i ? BP.accent : BP.line;
      return (
        <g key={fg.name} transform={`translate(${fg.x} ${fg.y}) rotate(${fg.ang})`}>
          <Ln d={`M -28 0 L -28 ${-fg.len} Q 0 ${-fg.len - 34} 28 ${-fg.len} L 28 0`} delay={delay + 6 + i * 3} dur={10} color={color} w={gone ? 3 : 6} dash={gone} />
          {!gone ? <Ln d={`M -14 ${-fg.len * 0.55} L 14 ${-fg.len * 0.55}`} delay={delay + 14 + i * 3} dur={4} color={BP.faint} w={2.5} /> : null}
          {bite === i ? (
            <>
              <circle cx={-9} cy={-fg.len * 0.72} r={6} fill={BP.accent} />
              <circle cx={11} cy={-fg.len * 0.72} r={6} fill={BP.accent} />
            </>
          ) : null}
          {labels ? (
            <g transform={`rotate(${-fg.ang}) translate(0 ${-fg.len - 70})`}>
              <Label x={0} y={0} text={fg.name} delay={delay + 24 + i * 4} size={22} color={color} anchor="middle" />
            </g>
          ) : null}
        </g>
      );
    })}
  </g>
);

export const Golok: React.FC<{ x: number; y: number; s?: number; rot?: number; delay?: number }> = ({ x, y, s = 1, rot = 0, delay = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <Ln d="M 0 0 L 300 -20 Q 360 -24 380 10 Q 330 60 120 50 L 0 30 Z" delay={delay} dur={14} w={6} />
    <Ln d="M 0 5 L -150 5 Q -165 15 -150 25 L 0 25" delay={delay + 8} dur={10} color={BP.accent} w={6} />
    <Ln d="M 40 15 L 300 2" delay={delay + 14} dur={8} color={BP.faint} w={2} />
  </g>
);

export const SmallKnife: React.FC<{ x: number; y: number; delay?: number }> = ({ x, y, delay = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <Ln d="M -40 0 L 110 0 Q 150 0 160 -20 L -40 -20 Z" delay={delay} dur={12} w={5} />
    <Ln d="M -40 -10 L -140 -10" delay={delay + 6} dur={8} w={14} color={BP.dim} />
  </g>
);

export const Bucket: React.FC<{ x: number; y: number; delay?: number }> = ({ x, y, delay = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <Ln d="M -110 -160 L -85 0 L 85 0 L 110 -160" delay={delay} dur={12} w={6} />
    <Ln d="M -110 -160 Q 0 -190 110 -160 Q 0 -130 -110 -160" delay={delay + 6} dur={10} w={5} />
    <Ln d="M -100 -160 Q 0 -300 100 -160" delay={delay + 10} dur={10} color={BP.dim} w={3} />
  </g>
);

export const Phone: React.FC<{ x: number; y: number; delay?: number; children?: React.ReactNode }> = ({ x, y, delay = 0, children }) => (
  <g transform={`translate(${x} ${y})`}>
    <Ln d="M -130 -240 Q -130 -260 -110 -260 L 110 -260 Q 130 -260 130 -240 L 130 240 Q 130 260 110 260 L -110 260 Q -130 260 -130 240 Z" delay={delay} dur={14} w={6} />
    <Ln d="M -30 -235 L 30 -235" delay={delay + 10} dur={4} w={5} />
    {children}
  </g>
);

export const CoconutTree: React.FC<{ x: number; y: number; delay?: number }> = ({ x, y, delay = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <Ln d="M 0 0 Q 30 -250 -20 -520" delay={delay} dur={16} color={BP.dim} w={5} />
    <Ln d="M -20 -520 Q -140 -560 -220 -470 M -20 -520 Q 80 -600 180 -500 M -20 -520 Q -60 -640 -170 -620 M -20 -520 Q 60 -650 140 -640" delay={delay + 10} dur={14} color={BP.dim} w={4} />
  </g>
);

export const House: React.FC<{ x: number; y: number; delay?: number }> = ({ x, y, delay = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <Ln d="M -160 0 L -160 -220 L 0 -340 L 160 -220 L 160 0 Z" delay={delay} dur={16} color={BP.dim} w={4} />
    <Ln d="M -50 0 L -50 -130 L 30 -130 L 30 0 M 70 -170 L 130 -170 L 130 -110 L 70 -110 Z" delay={delay + 10} dur={12} color={BP.faint} w={3} />
  </g>
);

export const Grass: React.FC<{ x: number; y: number; w?: number; delay?: number }> = ({ x, y, w = 800, delay = 0 }) => {
  const d: string[] = [`M ${x} ${y} L ${x + w} ${y}`];
  for (let i = 0; i < w; i += 46) d.push(`M ${x + i} ${y} L ${x + i + 10} ${y - 34} M ${x + i + 18} ${y} L ${x + i + 24} ${y - 24}`);
  return <Ln d={d.join(' ')} delay={delay} dur={18} color={BP.dim} w={3} />;
};

export const Cross: React.FC<{ x: number; y: number; r?: number; delay?: number; color?: string }> = ({ x, y, r = 120, delay = 0, color = BP.accent }) => (
  <Ln d={`M ${x - r} ${y - r} L ${x + r} ${y + r} M ${x + r} ${y - r} L ${x - r} ${y + r}`} delay={delay} dur={10} color={color} w={12} />
);

export const Check: React.FC<{ x: number; y: number; r?: number; delay?: number; color?: string }> = ({ x, y, r = 40, delay = 0, color = BP.accent }) => (
  <Ln d={`M ${x - r} ${y} L ${x - r * 0.3} ${y + r * 0.7} L ${x + r} ${y - r * 0.8}`} delay={delay} dur={8} color={color} w={9} />
);

/** jantung anatomis sederhana + tulisan */
export const HeartOrgan: React.FC<{ x: number; y: number; delay?: number }> = ({ x, y, delay = 0 }) => {
  const f = useCurrentFrame();
  const beat = 1 + Math.max(0, Math.sin((f - delay) / 3.2)) * 0.06;
  return (
    <g transform={`translate(${x} ${y}) scale(${beat})`}>
      <Ln d="M 0 60 C -90 0 -80 -80 -20 -70 C 0 -66 10 -50 10 -40 C 20 -80 90 -70 80 -10 C 70 30 30 50 0 60 Z" delay={delay} dur={14} color={BP.accent} w={6} />
      <Ln d="M -10 -70 L -14 -110 M 20 -66 L 30 -105" delay={delay + 10} dur={6} color={BP.accent} w={5} />
    </g>
  );
};

export const Soap: React.FC<{ x: number; y: number; delay?: number }> = ({ x, y, delay = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <Ln d="M -90 -45 Q -100 -45 -100 -35 L -100 35 Q -100 45 -90 45 L 90 45 Q 100 45 100 35 L 100 -35 Q 100 -45 90 -45 Z" delay={delay} dur={12} w={5} />
    <Circ cx={-40} cy={-80} r={18} delay={delay + 8} dur={6} color={BP.dim} w={3} />
    <Circ cx={10} cy={-100} r={12} delay={delay + 10} dur={6} color={BP.dim} w={3} />
    <Circ cx={50} cy={-75} r={22} delay={delay + 12} dur={6} color={BP.dim} w={3} />
  </g>
);

export const WaterDrop: React.FC<{ x: number; y: number; delay?: number }> = ({ x, y, delay = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <Ln d="M 0 -90 C 40 -30 70 10 70 40 A 70 70 0 1 1 -70 40 C -70 10 -40 -30 0 -90 Z" delay={delay} dur={14} w={5} />
  </g>
);

export const Hospital: React.FC<{ x: number; y: number; delay?: number }> = ({ x, y, delay = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <Ln d="M -130 0 L -130 -220 L 130 -220 L 130 0 Z" delay={delay} dur={14} w={5} />
    <Ln d="M -24 -170 L 24 -170 L 24 -146 L 48 -146 L 48 -98 L 24 -98 L 24 -74 L -24 -74 L -24 -98 L -48 -98 L -48 -146 L -24 -146 Z" delay={delay + 8} dur={12} color={BP.accent} w={5} />
  </g>
);

export const Straw: React.FC<{ x: number; y: number; delay?: number; rot?: number }> = ({ x, y, delay = 0, rot = -12 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <Ln d="M -20 -260 L -20 40 L 20 40 L 20 -260 Z" delay={delay} dur={12} w={5} />
    <Ln d="M -20 -200 L 20 -210 M -20 -150 L 20 -160 M -20 -100 L 20 -110" delay={delay + 8} dur={8} color={BP.accent} w={3} />
  </g>
);

/** bintang-bintang "kaget" kartun (pengganti darah) */
export const Burst: React.FC<{ x: number; y: number; delay?: number; r?: number }> = ({ x, y, delay = 0, r = 130 }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [delay, delay + 8, delay + 26], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (p <= 0) return null;
  const rays = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    const r0 = r * 0.45 * (0.6 + p * 0.4), r1 = r * (0.7 + p * 0.5) * (i % 2 ? 0.75 : 1);
    return `M ${x + Math.cos(a) * r0} ${y + Math.sin(a) * r0} L ${x + Math.cos(a) * r1} ${y + Math.sin(a) * r1}`;
  });
  return <path d={rays.join(' ')} stroke={BP.accent} strokeWidth={8} strokeLinecap="round" opacity={p} />;
};
