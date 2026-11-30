import React from 'react';
import {
  AbsoluteFill, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig,
} from 'remotion';
import type { Scene, Source } from '../types';
import { CMYK, theme } from '../theme';

/**
 * Gaya "Kraft & CMYK" (percetakan kemasan): footage asli ditampilkan sebagai lembar cetak (proof)
 * atau layar penuh bertanda potong; adegan motion graphic: kecelakaan 1879 & empat tinta CMYK.
 * Preset dipilih lewat scene.kr: proof | full | gair | cmyk | end.
 * Waktu animasi mengikuti kata VO: w(i) = frame mulai kata ke-i dalam adegan.
 */
type Clip = { src: string; in?: number; at?: number };
type KScene = Scene & { kr?: string; clips?: Clip[]; tag?: string; label?: string; endAt?: number; halftone?: boolean };

const POP = { mass: 0.6, damping: 11, stiffness: 210 };
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

function useW(scene: Scene) {
  const dur = scene.durationInFrames;
  return (i: number, frac = 0.5) => scene.wordTimings?.[i]?.startFrame ?? Math.round(dur * frac);
}

const Poppins: React.CSSProperties = { fontFamily: theme.typography.fontHeading, fontWeight: 800 };
const Mono: React.CSSProperties = { fontFamily: theme.typography.fontMono, fontWeight: 700 };

/* ---------- elemen cetak ---------- */
const CropMarks: React.FC<{ x: number; y: number; w: number; h: number; color?: string; len?: number; gap?: number; sw?: number }> = ({
  x, y, w, h, color = CMYK.k, len = 46, gap = 14, sw = 3,
}) => {
  const c = [[x, y, -1, -1], [x + w, y, 1, -1], [x, y + h, -1, 1], [x + w, y + h, 1, 1]];
  return (
    <g stroke={color} strokeWidth={sw}>
      {c.map(([cx, cy, dx, dy], i) => (
        <g key={i}>
          <line x1={cx + dx * gap} y1={cy} x2={cx + dx * (gap + len)} y2={cy} />
          <line x1={cx} y1={cy + dy * gap} x2={cx} y2={cy + dy * (gap + len)} />
        </g>
      ))}
    </g>
  );
};

const RegMark: React.FC<{ cx: number; cy: number; r?: number; color?: string }> = ({ cx, cy, r = 16, color = CMYK.k }) => (
  <g stroke={color} strokeWidth={2.5} fill="none">
    <circle cx={cx} cy={cy} r={r} />
    <circle cx={cx} cy={cy} r={r * 0.45} />
    <line x1={cx - r * 1.6} y1={cy} x2={cx + r * 1.6} y2={cy} />
    <line x1={cx} y1={cy - r * 1.6} x2={cx} y2={cy + r * 1.6} />
  </g>
);

const ColorBar: React.FC<{ x: number; y: number; w: number; h?: number; reveal?: number }> = ({ x, y, w, h = 26, reveal = 1 }) => {
  const sw = [CMYK.c, CMYK.m, CMYK.y, CMYK.k, '#7FD6F7', '#F57FC5', '#FFF27F', '#8C8C8C'];
  const cw = w / sw.length;
  return (
    <g>
      {sw.map((c, i) => (
        <rect key={i} x={x + i * cw} y={y} width={cw - 3} height={h} fill={c} opacity={interpolate(reveal, [i / sw.length, (i + 1) / sw.length], [0, 1], clamp)} />
      ))}
    </g>
  );
};

/** Pita label hitam bergaya label kemasan */
const Tag: React.FC<{ text: string; show: number; color?: string; bg?: string; size?: number; rotate?: number }> = ({
  text, show, color = CMYK.k, bg = CMYK.y, size = 58, rotate = -2,
}) => (
  <div style={{
    ...Poppins, fontSize: size, lineHeight: 1.05, color, background: bg, padding: '14px 26px', borderRadius: 6,
    display: 'inline-block', transform: `rotate(${rotate}deg) scale(${0.6 + show * 0.4})`, opacity: show,
    boxShadow: '0 10px 28px rgba(0,0,0,0.35)', textTransform: 'uppercase', letterSpacing: -0.5, textAlign: 'center',
  }}>{text}</div>
);

/** Footage per klip, berganti di kata ke-`at` (potongan cepat ala Shorts) */
const Clips: React.FC<{ scene: KScene; w: (i: number, f?: number) => number; style?: React.CSSProperties; zoom?: number }> = ({ scene, w, style, zoom = 0.06 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dur = scene.durationInFrames;
  const clips = scene.clips?.length ? scene.clips : scene.footage ? [{ src: scene.footage, in: scene.footageIn ?? 0, at: 0 }] : [];
  const starts = clips.map((c, i) => (i === 0 ? 0 : w(c.at ?? 0, i / clips.length)));
  return (
    <>
      {clips.map((c, i) => {
        const from = starts[i];
        const to = i + 1 < clips.length ? starts[i + 1] : dur;
        if (to <= from) return null;
        const local = frame - from;
        const s = interpolate(local, [0, to - from], [1.0, 1 + zoom], clamp);
        const pop = i === 0 ? 1 : spring({ frame: local, fps, config: POP });
        return (
          <Sequence key={i} from={from} durationInFrames={to - from} layout="none">
            <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', ...style }}>
              <OffthreadVideo
                src={staticFile(c.src)}
                startFrom={Math.round((c.in ?? 0) * fps)}
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${s * (1.04 - 0.04 * pop)})` }}
              />
            </div>
          </Sequence>
        );
      })}
    </>
  );
};

/** Lup titik halftone CMYK (rosette) di atas footage */
const Halftone: React.FC<{ show: number; cx: number; cy: number; r: number }> = ({ show, cx, cy, r }) => {
  const frame = useCurrentFrame();
  const layers = [
    { c: CMYK.c, a: 15, o: 0 }, { c: CMYK.m, a: 75, o: 4 }, { c: CMYK.y, a: 0, o: 8 }, { c: CMYK.k, a: 45, o: 2 },
  ];
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, opacity: show }}>
      <defs>
        {layers.map((l, i) => (
          <pattern key={i} id={`ht${i}`} width={22} height={22} patternUnits="userSpaceOnUse" patternTransform={`rotate(${l.a}) translate(${l.o + frame * 0.15} 0)`}>
            <circle cx={11} cy={11} r={4 + ((i * 3) % 5)} fill={l.c} />
          </pattern>
        ))}
        <clipPath id="loupe"><circle cx={cx} cy={cy} r={r * show} /></clipPath>
      </defs>
      <g clipPath="url(#loupe)">
        <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill={CMYK.paper} />
        {layers.map((_, i) => (
          <rect key={i} x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill={`url(#ht${i})`} style={{ mixBlendMode: 'multiply' }} />
        ))}
      </g>
      <circle cx={cx} cy={cy} r={r * show} fill="none" stroke={CMYK.k} strokeWidth={10} />
      <line x1={cx + r * 0.72} y1={cy + r * 0.72} x2={cx + r * 1.25} y2={cy + r * 1.25} stroke={CMYK.k} strokeWidth={22} strokeLinecap="round" opacity={show} />
    </svg>
  );
};

/* ---------- preset: lembar cetak (footage 4:5 di atas kertas) ---------- */
const Proof: React.FC<{ scene: KScene; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const w = useW(scene);
  const inS = spring({ frame, fps, config: { mass: 0.9, damping: 16, stiffness: 140 } });
  const W = 820, H = 1100, X = (1080 - W) / 2, Y = 150;
  const FW = 760, FH = 950, FX = X + 30, FY = Y + 30;
  const rot = interpolate(inS, [0, 1], [index % 2 ? 7 : -7, index % 2 ? 1.2 : -1.2]);
  const ty = interpolate(inS, [0, 1], [260, 0]);
  const tagShow = scene.tag ? spring({ frame: frame - w(scene.endAt ?? 2, 0.2), fps, config: POP }) : 0;
  const ht = scene.halftone ? interpolate(frame, [w(0, 0), w(0, 0) + 8, w(5, 0.5) - 6, w(5, 0.5)], [0, 1, 1, 0], clamp) : 0;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translateY(${ty}px) rotate(${rot}deg)`, transformOrigin: '540px 700px' }}>
        <div style={{ position: 'absolute', left: X, top: Y, width: W, height: H, background: CMYK.paper, borderRadius: 4, boxShadow: '0 30px 60px rgba(60,35,10,0.45)' }} />
        <Clips scene={scene} w={w} style={{ left: FX, top: FY, width: FW, height: FH, inset: undefined, background: '#111' }} />
        <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
          <CropMarks x={FX} y={FY} w={FW} h={FH} color={CMYK.k} len={30} gap={8} sw={2} />
          <ColorBar x={FX} y={FY + FH + 40} w={420} h={22} reveal={interpolate(frame, [6, 26], [0, 1], clamp)} />
          <text x={FX + FW} y={FY + FH + 58} textAnchor="end" style={{ ...Mono, fontSize: 22, fill: '#5A4630' }}>
            {`LEMBAR ${String(index + 1).padStart(2, '0')} · CMYK 4/0`}
          </text>
          <RegMark cx={X - 34} cy={Y + H / 2} r={13} color="#3B2A18" />
          <RegMark cx={X + W + 34} cy={Y + H / 2} r={13} color="#3B2A18" />
        </svg>
      </AbsoluteFill>
      {scene.halftone ? <Halftone show={ht} cx={790} cy={420} r={175} /> : null}
      {scene.tag ? (
        <AbsoluteFill style={{ alignItems: 'center', top: 70 }}>
          <Tag text={scene.tag} show={tagShow} />
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

/* ---------- preset: layar penuh + tanda potong ---------- */
const Full: React.FC<{ scene: KScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const w = useW(scene);
  const m = interpolate(frame, [0, 14], [0, 1], clamp);
  const lab = spring({ frame: frame - 6, fps, config: POP });
  return (
    <AbsoluteFill>
      <Clips scene={scene} w={w} zoom={0.08} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)' }} />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, opacity: m }}>
        <g style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.6))' }}>
          <CropMarks x={70} y={150} w={940} h={1620} color="#FFFFFF" len={60 * m} gap={10} sw={4} />
          <RegMark cx={540} cy={112} r={14} color="#FFFFFF" />
        </g>
      </svg>
      {scene.label ? (
        <div style={{
          position: 'absolute', left: 90, top: 190, ...Mono, fontSize: 30, color: CMYK.k, background: CMYK.y,
          padding: '8px 16px', borderRadius: 4, opacity: lab, transform: `translateX(${(1 - lab) * -40}px)`,
        }}>{scene.label}</div>
      ) : null}
    </AbsoluteFill>
  );
};

/* ---------- preset: kecelakaan 1879 (motion graphic) ---------- */
// Kata: Tahun(0) 1879(1) penggaris(2) logam(3) di(4) pabrik(5) Robert(6) Gair(7) bergeser(8) dan(9) memotong(10) ribuan(11) kantong(12) benih(13)
const Bag: React.FC<{ x: number; y: number; cut: number; split: number; i: number }> = ({ x, y, cut, split, i }) => {
  const bw = 190, bh = 250, cy = y + 112; // garis tekan/potong di tengah-atas kantong
  return (
    <g>
      {/* bagian atas */}
      <g transform={`translate(${(i % 2 ? -1 : 1) * split * 10} ${-split * 26}) rotate(${-split * (i % 2 ? 4 : -4)} ${x + bw / 2} ${cy})`}>
        <path d={`M${x} ${cy} L${x} ${y + 14} L${x + 14} ${y} L${x + bw - 14} ${y} L${x + bw} ${y + 14} L${x + bw} ${cy} Z`} fill="#E9D6B8" stroke={CMYK.k} strokeWidth={4} />
        <text x={x + bw / 2} y={y + 72} textAnchor="middle" style={{ ...Mono, fontSize: 24, fill: '#6B4E2E' }}>BENIH</text>
      </g>
      {/* bagian bawah */}
      <g transform={`translate(0 ${split * 12})`}>
        <path d={`M${x} ${cy} L${x + bw} ${cy} L${x + bw} ${y + bh} L${x} ${y + bh} Z`} fill="#E9D6B8" stroke={CMYK.k} strokeWidth={4} />
        {[0, 1, 2].map((k) => <ellipse key={k} cx={x + 55 + k * 40} cy={y + 190 - (k % 2) * 14} rx={9} ry={6} fill="#8A6A3A" />)}
      </g>
      {/* garis tekan (putus-putus) -> garis potong (merah) */}
      <line x1={x - 6} y1={cy} x2={x + bw + 6} y2={cy} stroke={CMYK.k} strokeWidth={4} strokeDasharray="14 10" opacity={1 - cut} />
      <line x1={x - 6} y1={cy} x2={x - 6 + (bw + 12) * cut} y2={cy} stroke={CMYK.m} strokeWidth={7} strokeLinecap="round" />
    </g>
  );
};

const Gair: React.FC<{ scene: KScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const w = useW(scene);
  const year = spring({ frame: frame - w(1, 0.08), fps, config: { mass: 0.7, damping: 9, stiffness: 220 } });
  const ruler = spring({ frame: frame - w(2, 0.2), fps, config: theme.springs.smooth });
  const name = spring({ frame: frame - w(6, 0.45), fps, config: POP });
  const shift = spring({ frame: frame - w(8, 0.6), fps, config: { mass: 0.5, damping: 7, stiffness: 260 } });
  const cut = interpolate(frame, [w(10, 0.72), w(10, 0.72) + 14], [0, 1], clamp);
  const split = spring({ frame: frame - w(10, 0.72) - 10, fps, config: POP });
  const many = spring({ frame: frame - w(11, 0.82), fps, config: POP });
  const shake = shift > 0.05 && shift < 0.95 ? Math.sin(frame * 2.3) * 6 * (1 - shift) : 0;
  const bx = [150, 445, 740];
  // penggaris: masuk dari kiri, lalu bergeser (turun + miring) tepat di garis tekan
  const rx = interpolate(ruler, [0, 1], [-1100, 0]);
  const ry = interpolate(shift, [0, 1], [0, 66]);
  const rr = interpolate(shift, [0, 1], [0, 2.5]);
  return (
    <AbsoluteFill style={{ transform: `translateX(${shake}px)` }}>
      {/* tahun */}
      <AbsoluteFill style={{ alignItems: 'center', top: 120 }}>
        <div style={{ ...Poppins, fontSize: 230, lineHeight: 1, color: CMYK.k, letterSpacing: -8, opacity: year, transform: `scale(${2.2 - year * 1.2}) rotate(-4deg)` }}>
          1879
        </div>
      </AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {/* kantong-kantong benih */}
        {[0, 1].map((row) => bx.map((x, i) => (
          <Bag key={`${row}-${i}`} x={x} y={560 + row * 330} cut={cut} split={split} i={i + row} />
        )))}
        {/* penggaris logam */}
        <g transform={`translate(${rx} ${ry}) rotate(${rr} 540 650)`}>
          <rect x={90} y={636} width={900} height={40} rx={4} fill="url(#steel)" stroke="#2A2A2A" strokeWidth={3} />
          {Array.from({ length: 45 }).map((_, k) => (
            <line key={k} x1={100 + k * 20} y1={636} x2={100 + k * 20} y2={k % 5 ? 648 : 658} stroke="#2A2A2A" strokeWidth={2} />
          ))}
          <g opacity={ruler}>
            <rect x={700} y={596} width={286} height={38} rx={4} fill={CMYK.y} />
            <text x={843} y={624} textAnchor="middle" style={{ ...Mono, fontSize: 24, fill: CMYK.k }}>PENGGARIS LOGAM</text>
          </g>
        </g>
        <defs>
          <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F2F2F2" /><stop offset="0.5" stopColor="#B9BEC4" /><stop offset="1" stopColor="#8C9298" />
          </linearGradient>
        </defs>
        {/* panah "bergeser" */}
        <g opacity={interpolate(shift, [0, 0.2, 0.9, 1], [0, 1, 1, 0.85])}>
          <path d="M1010 610 L1010 712" stroke={CMYK.m} strokeWidth={8} markerEnd="url(#ar)" />
          <defs><marker id="ar" markerWidth="5" markerHeight="5" refX="2.5" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5 Z" fill={CMYK.m} /></marker></defs>
        </g>
      </svg>
      {/* nama pabrik */}
      <div style={{ position: 'absolute', left: 90, top: 400, opacity: name, transform: `translateY(${(1 - name) * 30}px)` }}>
        <div style={{ ...Mono, fontSize: 26, color: '#5A4630' }}>PABRIK KANTONG KERTAS</div>
        <div style={{ ...Poppins, fontSize: 64, color: CMYK.k, lineHeight: 1.05 }}>Robert Gair</div>
      </div>
      {/* ribuan */}
      <AbsoluteFill style={{ alignItems: 'center', top: 1250 }}>
        <Tag text="× ribuan kantong terpotong" show={many} bg={CMYK.m} color="#FFFFFF" size={46} rotate={2} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- preset: empat tinta CMYK (motion graphic) ---------- */
// Kata: cukup(0) dengan(1) empat(2) tinta(3) cyan(4) magenta(5) kuning(6) dan(7) hitam(8)
const Cmyk: React.FC<{ scene: KScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const w = useW(scene);
  const four = spring({ frame: frame - w(2, 0.15), fps, config: POP });
  const inks = [
    { c: CMYK.c, l: 'C', n: 'CYAN', at: w(4, 0.35) },
    { c: CMYK.m, l: 'M', n: 'MAGENTA', at: w(5, 0.48) },
    { c: CMYK.y, l: 'Y', n: 'KUNING', at: w(6, 0.6) },
    { c: CMYK.k, l: 'K', n: 'HITAM', at: w(8, 0.75) },
  ];
  const end = scene.durationInFrames;
  // menyatu setelah "hitam"; bila sisa adegan pendek, percepat (rentang harus selalu naik)
  const mStart = Math.min(w(8, 0.75) + 8, end - 20);
  const mEnd = Math.max(mStart + 1, Math.min(end - 2, mStart + 24));
  const merge = interpolate(frame, [mStart, mEnd], [0, 1], clamp);
  const ease = merge * merge * (3 - 2 * merge);
  // posisi: baris 2x2 -> menyatu (C/M/Y bertumpuk seperti diagram warna, K turun ke bawah)
  const grid = [[370, 650], [710, 650], [370, 950], [710, 950]];
  const venn = [[470, 700], [610, 700], [540, 820], [540, 1040]];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', top: 170 }}>
        <div style={{ ...Poppins, fontSize: 92, color: CMYK.k, opacity: four, transform: `scale(${0.7 + four * 0.3})`, textAlign: 'center', lineHeight: 1 }}>
          <span style={{ fontSize: 190 }}>4</span><br />TINTA SAJA
        </div>
      </AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {/* lembar uji warna (putih) agar tinta multiply tampil murni */}
        <g opacity={four} transform={`rotate(-1.5 540 840)`}>
          <rect x={130} y={470} width={820} height={760} rx={6} fill={CMYK.paper} style={{ filter: 'drop-shadow(0 24px 40px rgba(60,35,10,0.4))' }} />
          <CropMarks x={160} y={500} w={760} h={700} len={28} gap={8} sw={2} />
          <ColorBar x={160} y={1180} w={340} h={16} />
        </g>
        {inks.map((k, i) => {
          const s = spring({ frame: frame - k.at, fps, config: { mass: 0.6, damping: 10, stiffness: 220 } });
          const x = interpolate(ease, [0, 1], [grid[i][0], venn[i][0]]);
          const y = interpolate(ease, [0, 1], [grid[i][1], venn[i][1]]);
          const r = 125 * s * (i === 3 ? 1 - ease * 0.5 : 1);
          return (
            <g key={k.l} style={{ mixBlendMode: i === 3 ? 'normal' : 'multiply' }}>
              <circle cx={x} cy={y} r={r} fill={k.c} opacity={i === 3 ? 1 : 0.92} />
              <text x={x} y={y + 30 * s} textAnchor="middle" style={{ ...Poppins, fontSize: 84 * s * (1 - ease * 0.6), fill: i === 2 ? CMYK.k : '#FFFFFF', opacity: 1 - ease }}>{k.l}</text>
              <text x={x} y={y + r + 40} textAnchor="middle" style={{ ...Mono, fontSize: 30, fill: CMYK.k, opacity: s * (1 - ease) }}>{k.n}</text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/* ---------- preset: penutup (footage + kartu akhir + sumber) ---------- */
const End: React.FC<{ scene: KScene; index: number; sources: Source[] }> = ({ scene, index, sources }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const w = useW(scene);
  const endAt = w(scene.endAt ?? 4, 0.4);
  const card = spring({ frame: frame - endAt, fps, config: { mass: 0.8, damping: 14, stiffness: 150 } });
  return (
    <AbsoluteFill>
      <Proof scene={{ ...scene, tag: undefined }} index={index} />
      <AbsoluteFill style={{ background: `rgba(27,27,27,${0.55 * card})` }} />
      <AbsoluteFill style={{ alignItems: 'center', top: 300, opacity: card, transform: `translateY(${(1 - card) * 80}px)` }}>
        <Tag text={scene.tag ?? 'Berawal dari 1 kesalahan'} show={card} size={66} />
        <div style={{ marginTop: 60, background: CMYK.paper, borderRadius: 8, padding: '26px 34px', width: 820, boxShadow: '0 20px 50px rgba(0,0,0,0.4)' }}>
          <div style={{ ...Mono, fontSize: 26, color: '#5A4630', marginBottom: 10 }}>SUMBER:</div>
          {sources.slice(0, 4).map((s) => (
            <div key={s.short} style={{ ...Poppins, fontWeight: 700, fontSize: 30, color: CMYK.k, lineHeight: 1.4 }}>
              {s.short}{s.year ? ` (${s.year})` : ''}
            </div>
          ))}
          <svg width={760} height={30} style={{ marginTop: 14 }}><ColorBar x={0} y={4} w={760} h={22} /></svg>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const KraftScene: React.FC<{ scene: Scene; index: number; sources: Source[] }> = ({ scene, index, sources }) => {
  const s = scene as KScene;
  switch (s.kr) {
    case 'full': return <Full scene={s} />;
    case 'gair': return <Gair scene={s} />;
    case 'cmyk': return <Cmyk scene={s} />;
    case 'end': return <End scene={s} index={index} sources={sources} />;
    default: return <Proof scene={s} index={index} />;
  }
};
