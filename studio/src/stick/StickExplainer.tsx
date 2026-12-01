import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import {
  AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import tl from '../timeline.stick.json';
import { G, Inked } from './toon';
import { Stickman, type Expr, type Pose } from './Stickman';

/**
 * Stick Explainer — komposisi UMUM preset Stick-figure Cetakinds (9:16), dikendalikan sepenuhnya oleh manifest proyek.
 * Proyek: studio/projects/<slug>/manifest.json  ->  `reditor stick <slug>` menulis src/timeline.stick.json + audio.
 * Kosakata manifest (shot, ui, sfx, flag adegan): studio/projects/README.md. Proyek pertama: projects/hp128.
 * Satu ThreeCanvas (kamar hangat), elemen layar 2D di atasnya. UI HP sengaja generik (bukan tampilan merek mana pun).
 */
type Any = Record<string, any>;
type W = { word: string; startFrame: number; endFrame: number };
const T = tl as Any;
const scenes: Any[] = T.fullScenes;
export const STICK_TOTAL: number = T.fullDurationInFrames;

const POP = '"Poppins", "Inter", sans-serif';
const MONO = '"JetBrains Mono", monospace';
const YELLOW = '#FFCF49';
const NAVY = '#1d3a5f';
const ORANGE = '#f08a24';
const INK = '#1e1a22';
const RED = '#DC2626';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}%]/gu, '');

function atOf(s: Any) {
  const words: W[] = s.wordTimings ?? [];
  return (tok?: string, frac = 0.3) => {
    if (tok) {
      const n = norm(tok);
      const hit = words.find((w) => norm(w.word) === n) ?? words.find((w) => norm(w.word).startsWith(n));
      if (hit) return hit.startFrame;
    }
    return Math.round(s.durationInFrames * frac);
  };
}

/* ======================================================= 3D: kamera & kamar */
type V3 = [number, number, number];
const ease = Easing.inOut(Easing.cubic);
type Who = { pos: V3; rotY?: number; pose?: Pose };
type Rig = { cam: V3; look: V3; who?: Who; duo?: boolean; bigPhone?: boolean };

function rig(s: Any, lf: number): Rig {
  const dur = s.durationInFrames;
  const p = Math.min(1, lf / Math.max(1, dur));
  const drift = Math.sin(lf / 40) * 0.07; // tangan kamera
  const push = 1 - 0.1 * ease(p); // dorong pelan
  const pose = (s.pose ?? 'idle') as Pose;
  switch (s.shot) {
    case 'phone': return { cam: [0.7 + drift, 1.75, 3.7 * push], look: [0.1, 1.45, 0], who: { pos: [0, 0, 0], pose: 'phone' } };
    case 'face': return { cam: [0.15 + drift, 1.72, 3.1 * push], look: [0, 1.66, 0], who: { pos: [0, 0, 0], pose } };
    case 'board': return { cam: [0.55 + drift, 1.85, 6.2 * push], look: [0.55, 1.55, -0.6], who: { pos: [-0.5, 0, 0], rotY: 0.35, pose } };
    case 'under': return { cam: [drift, 2.9, 8.4 * push], look: [0, 2.5, 0], who: { pos: [0, 0, 0], pose } };
    case 'desk': return { cam: [-1.3 + drift, 1.9, 4.6 * push], look: [-1.9, 1.15, -1.1], who: { pos: [-0.9, 0, -0.3], rotY: -0.5, pose } };
    case 'thumb': return { cam: [-0.95, 1.72, 3.0], look: [-0.75, 1.62, 0], who: { pos: [0, 0, 0], rotY: -0.25, pose } };
    case 'duo': return { cam: [drift, 1.75, 6.6 * push], look: [0, 1.6, 0], duo: true, bigPhone: true };
    case 'tip': default: return { cam: [0.9 + drift, 2.1, 5.2 * push], look: [0, 1.3, 0], who: { pos: [0, 0, 0], pose } };
  }
}

const CamRig: React.FC<{ cam: V3; look: V3 }> = ({ cam, look }) => {
  const { camera } = useThree();
  camera.position.set(...cam);
  camera.lookAt(...look);
  (camera as THREE.PerspectiveCamera).fov = 50;
  camera.updateProjectionMatrix();
  return null;
};

const Room: React.FC<{ frame: number }> = ({ frame }) => (
  <group>
    {/* lantai + dinding */}
    <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[30, 30]} /><meshToonMaterial color="#E9D3AE" /></mesh>
    <mesh position={[0, 5, -3]}><planeGeometry args={[30, 10]} /><meshToonMaterial color="#F7EBD5" /></mesh>
    <Inked geo={G.box} color="#D9B98C" position={[0, 0.12, -2.95]} scale={[30, 0.24, 0.08]} />
    {/* jendela dengan langit sore */}
    <Inked geo={G.box} color="#FFFFFF" position={[-1.9, 3.1, -2.95]} scale={[1.9, 1.5, 0.06]} />
    <mesh position={[-1.9, 3.1, -2.9]}><planeGeometry args={[1.7, 1.3]} /><meshBasicMaterial color="#8ED1FC" /></mesh>
    <Inked geo={G.box} color="#FFFFFF" position={[-1.9, 3.1, -2.88]} scale={[0.06, 1.3, 0.04]} />
    <Inked geo={G.box} color="#FFFFFF" position={[-1.9, 3.1, -2.88]} scale={[1.7, 0.06, 0.04]} />
    <mesh position={[-1.5 + Math.sin(frame / 90) * 0.1, 3.4, -2.89]} scale={[0.32, 0.12, 1]}><circleGeometry args={[1, 16]} /><meshBasicMaterial color="#fff" /></mesh>
    {/* rak buku */}
    <Inked geo={G.box} color="#9C6B3E" position={[2.9, 1.1, -2.6]} scale={[1.2, 2.2, 0.5]} />
    {[0.55, 1.25, 1.95].map((y, r) => [0, 1, 2, 3, 4].map((i) => (
      <Inked key={`${r}-${i}`} geo={G.box} color={['#E4572E', '#2A9D8F', '#F2B134', '#3A86FF', '#8E6BD8'][(i + r) % 5]} position={[2.5 + i * 0.19, y + 0.15, -2.33]} scale={[0.14, 0.34, 0.05]} noInk />
    )))}
    {/* tanaman */}
    <Inked geo={G.cyl} color="#C26B3B" position={[-3.3, 0.25, -2.2]} scale={[0.25, 0.5, 0.25]} />
    <Inked geo={G.cone} color="#3F9B4F" position={[-3.3, 1.0, -2.2]} scale={[0.45, 1.1, 0.45]} />
    {/* papan tulis berdiri */}
    <group position={[1.5, 0, -1.6]}>
      <Inked geo={G.box} color="#FFFFFF" position={[0, 1.95, 0]} scale={[1.5, 1.9, 0.06]} />
      <Inked geo={G.box} color="#64748B" position={[-0.6, 0.5, 0]} scale={[0.06, 1.0, 0.06]} />
      <Inked geo={G.box} color="#64748B" position={[0.6, 0.5, 0]} scale={[0.06, 1.0, 0.06]} />
      <Inked geo={G.box} color={RED} position={[-0.25, 2.3, 0.05]} scale={[0.6, 0.06, 0.01]} noInk />
      <Inked geo={G.box} color={NAVY} position={[0.1, 1.95, 0.05]} scale={[0.9, 0.06, 0.01]} noInk />
      <Inked geo={G.box} color={NAVY} position={[0, 1.6, 0.05]} scale={[1.0, 0.06, 0.01]} noInk />
    </group>
    {/* meja + laptop */}
    <group position={[-2.4, 0, -1.3]}>
      <Inked geo={G.box} color="#9C6B3E" position={[0, 0.78, 0]} scale={[1.8, 0.1, 0.9]} />
      <Inked geo={G.box} color="#9C6B3E" position={[-0.8, 0.39, 0]} scale={[0.1, 0.78, 0.8]} />
      <Inked geo={G.box} color="#9C6B3E" position={[0.8, 0.39, 0]} scale={[0.1, 0.78, 0.8]} />
      <Inked geo={G.box} color="#94A3B8" position={[0, 0.85, 0.12]} scale={[0.9, 0.04, 0.55]} />
      <Inked geo={G.box} color="#1E293B" position={[0, 1.15, -0.16]} rotation={[-0.2, 0, 0]} scale={[0.9, 0.58, 0.04]} emissive="#1D4ED8" />
    </group>
  </group>
);

/** HP raksasa di belakang dua tokoh: "rumah" yang dibagi berdua. */
const BigPhone: React.FC<{ frame: number }> = ({ frame }) => (
  <group position={[0, 0, -1.4]}>
    <Inked geo={G.box} color="#0F172A" position={[0, 2.3, 0]} scale={[3.6, 4.6, 0.25]} />
    <mesh position={[0, 2.3, 0.14]}><planeGeometry args={[3.2, 4.1]} /><meshBasicMaterial color="#BFDBFE" /></mesh>
    <mesh position={[0, 4.25, 0.15]}><planeGeometry args={[0.7, 0.12]} /><meshBasicMaterial color="#0F172A" /></mesh>
    {/* atap rumah di atas HP */}
    <mesh position={[0, 5.05 + Math.sin(frame / 20) * 0.02, 0]} rotation={[0, Math.PI / 4, 0]} scale={[2.9, 1.1, 2.9]}>
      <coneGeometry args={[1, 1, 4]} /><meshToonMaterial color={ORANGE} />
    </mesh>
  </group>
);

const World: React.FC<{ s: Any; lf: number; frame: number; expr: Expr; talk: boolean }> = ({ s, lf, frame, expr, talk }) => {
  const r = rig(s, lf);
  const dark = s.mood === 'dark';
  const f = s.freeze ? s.startFrame : frame; // "Tunggu dulu": dunia membeku
  return (
    <>
      <CamRig cam={r.cam} look={r.look} />
      <color attach="background" args={[dark ? '#2B2440' : '#F7EBD5']} />
      <ambientLight intensity={dark ? 0.55 : 1.15} />
      <directionalLight position={[4, 9, 7]} intensity={dark ? 0.6 : 1.05} />
      <Room frame={f} />
      {r.bigPhone ? <BigPhone frame={frame} /> : null}
      {r.duo ? (
        <>
          <Stickman frame={frame} position={[-0.75, 0, 0.4]} rotY={0.25} expr={expr} talk={talk} pose="cheer" />
          <Stickman frame={frame + 11} position={[0.75, 0, 0.4]} rotY={-0.25} color="#2B4C7E" hat="navycap" expr="smug" pose="wave" />
        </>
      ) : null}
      {r.who ? (
        <Stickman frame={f} position={r.who.pos} rotY={r.who.rotY ?? 0} pose={r.who.pose} expr={expr} talk={talk && !s.freeze}
          sweat={expr === 'scared' || expr === 'worried' || expr === 'shock'} />
      ) : null}
    </>
  );
};

/* ======================================================= 2D: elemen layar */
function usePop(start: number, frame: number, fps: number, cfg = { mass: 0.6, damping: 11, stiffness: 210 }) {
  return spring({ frame: frame - start, fps, config: cfg });
}

const Pill: React.FC<{ text: string; color: string; s: number; y?: number; size?: number; rot?: number }> = ({ text, color, s, y = 260, size = 76, rot = -2 }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center' }}>
    <div style={{
      fontFamily: POP, fontWeight: 800, fontSize: size, color: '#fff', background: color, padding: '14px 40px', borderRadius: 999,
      border: `6px solid ${INK}`, boxShadow: `0 10px 0 ${INK}`, opacity: s, transform: `scale(${0.4 + 0.6 * s}) rotate(${rot}deg)`, whiteSpace: 'nowrap',
    }}>{text}</div>
  </div>
);

const Card: React.FC<{ k: number; top: number; children: React.ReactNode; dx?: number }> = ({ k, top, children, dx = 0 }) => (
  <div style={{ position: 'absolute', left: 90, right: 90, top, opacity: k, transform: `translateX(${(1 - k) * dx}px) scale(${0.6 + 0.4 * k})` }}>
    <div style={{ background: '#fff', border: `6px solid ${INK}`, borderRadius: 30, boxShadow: `0 12px 0 ${INK}`, padding: '26px 34px' }}>{children}</div>
  </div>
);

/* ---------- layar HP generik ---------- */
const ROWS = [
  { n: 'Aplikasi', c: '#3A86FF', w: 0.24 },
  { n: 'Foto & video', c: '#F2B134', w: 0.3 },
  { n: 'Sistem', c: '#94A3B8', w: 0.2 },
];
const PhoneFrame: React.FC<{ k: number; children: React.ReactNode; top?: number }> = ({ k, children, top = 250 }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', opacity: k, transform: `translateY(${(1 - k) * 60}px)` }}>
    <div style={{ width: 500, height: 760, background: '#0F172A', borderRadius: 64, border: `8px solid ${INK}`, boxShadow: `0 14px 0 ${INK}`, padding: 18, boxSizing: 'border-box' }}>
      <div style={{ width: '100%', height: '100%', background: '#F8FAFC', borderRadius: 48, overflow: 'hidden', position: 'relative', fontFamily: POP }}>
        <div style={{ height: 46, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ width: 110, height: 22, borderRadius: 11, background: '#0F172A' }} />
        </div>
        {children}
      </div>
    </div>
  </div>
);
const Row: React.FC<{ icon: string; text: string; hi?: number; right?: string }> = ({ icon, text, hi = 0, right }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '20px 28px', borderBottom: '2px solid #E2E8F0', background: `rgba(255,207,73,${0.55 * hi})` }}>
    <span style={{ fontSize: 40 }}>{icon}</span>
    <span style={{ fontSize: 36, fontWeight: 700, color: '#0F172A', flex: 1 }}>{text}</span>
    {right ? <span style={{ fontSize: 30, fontWeight: 600, color: '#64748B' }}>{right}</span> : <span style={{ fontSize: 34, color: '#94A3B8' }}>›</span>}
  </div>
);
const StorageScreen: React.FC<{ fill: number; hiSistem?: number; warn?: number }> = ({ fill, hiSistem = 0, warn = 0 }) => {
  let acc = 0;
  return (
    <div>
      <div style={{ padding: '10px 28px', fontSize: 44, fontWeight: 800, color: '#0F172A' }}>Penyimpanan</div>
      <div style={{ padding: '0 28px', fontSize: 30, fontWeight: 600, color: '#64748B' }}>Kapasitas 128 GB</div>
      <div style={{ margin: '18px 28px', height: 46, borderRadius: 23, background: '#E2E8F0', border: `4px solid ${INK}`, overflow: 'hidden', display: 'flex' }}>
        {ROWS.map((r) => {
          const w = Math.max(0, Math.min(r.w, fill - acc));
          acc += r.w;
          return <div key={r.n} style={{ width: `${w * 100}%`, background: r.c }} />;
        })}
        <div style={{ width: `${Math.max(0, fill - 0.74) * 100}%`, background: '#E4572E' }} />
      </div>
      {warn > 0 ? <div style={{ margin: '0 28px', fontSize: 30, fontWeight: 800, color: RED, opacity: warn }}>⚠ Ruang penyimpanan hampir penuh</div> : null}
      <div style={{ marginTop: 16 }}>
        {ROWS.map((r) => (
          <div key={r.n} style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '18px 28px', borderBottom: '2px solid #E2E8F0', background: r.n === 'Sistem' ? `rgba(255,207,73,${0.6 * hiSistem})` : undefined }}>
            <span style={{ width: 30, height: 30, borderRadius: 15, background: r.c, border: `3px solid ${INK}` }} />
            <span style={{ fontSize: 36, fontWeight: 700, color: '#0F172A', flex: 1 }}>{r.n}</span>
            <span style={{ fontSize: 34, color: '#94A3B8' }}>›</span>
          </div>
        ))}
      </div>
    </div>
  );
};
const Finger: React.FC<{ x: number; y: number; t: number }> = ({ x, y, t }) => (
  <div style={{ position: 'absolute', left: x, top: y + (1 - t) * 120, fontSize: 96, opacity: t, transform: 'rotate(-18deg)', filter: 'drop-shadow(0 6px 0 rgba(0,0,0,0.25))' }}>👆</div>
);

const Storage: React.FC<{ s: Any; u: Any }> = ({ s, u }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = atOf(s);
  const k = usePop(u.mode === 'full' ? 0 : Math.max(0, at(u.at, 0.1) - 6), frame, fps);
  if (u.mode === 'full') {
    const st = at(u.at, 0.6);
    const fill = interpolate(frame, [4, st], [0.3, 0.97], { ...clamp, easing: Easing.in(Easing.quad) });
    const warn = interpolate(frame, [st, st + 6], [0, 1], clamp);
    const shake = frame > st && frame < st + 12 ? Math.sin(frame * 2.2) * 8 : 0;
    return <div style={{ position: 'absolute', inset: 0, transform: `translateX(${shake}px)` }}><PhoneFrame k={1} top={300}><StorageScreen fill={fill} warn={warn} /></PhoneFrame></div>;
  }
  if (u.mode === 'nav') {
    const t2 = at(u.at2, 0.45), t3 = at(u.at3, 0.75);
    const onStorage = frame >= t2 + 6;
    const tap = usePop(t2 - 10, frame, fps);
    const hi = interpolate(frame, [t3, t3 + 8], [0, 1], clamp);
    return (
      <>
        <PhoneFrame k={k}>
          {onStorage ? <StorageScreen fill={0.74} hiSistem={hi} /> : (
            <div>
              <div style={{ padding: '10px 28px 18px', fontSize: 44, fontWeight: 800, color: '#0F172A' }}>Pengaturan</div>
              <Row icon="📶" text="Jaringan" />
              <Row icon="🔋" text="Baterai" />
              <Row icon="💾" text="Penyimpanan" hi={tap} />
              <Row icon="🔔" text="Notifikasi" />
            </div>
          )}
        </PhoneFrame>
        {!onStorage ? <Finger x={600} y={700} t={tap} /> : <Finger x={600} y={860} t={hi} />}
      </>
    );
  }
  // ring: lingkaran merah digambar perlahan di baris "Sistem"
  const st = at(u.at, 0.3);
  const d = interpolate(frame, [st, st + 16], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <>
      <PhoneFrame k={1}><StorageScreen fill={0.74} hiSistem={1} /></PhoneFrame>
      <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>
        <ellipse cx={540} cy={760} rx={250} ry={62} fill="none" stroke={RED} strokeWidth={12} strokeLinecap="round"
          pathLength={1} strokeDasharray={1} strokeDashoffset={1 - d} transform="rotate(-3 540 760)" />
      </svg>
    </>
  );
};

const Ui: React.FC<{ s: Any; u: Any }> = ({ s, u }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = atOf(s);
  const st = at(u.at, 0.2);
  const k = usePop(st, frame, fps);
  switch (u.type) {
    case 'hookText': {
      const kk = usePop(0, frame, fps);
      const out = interpolate(frame, [s.durationInFrames - 6, s.durationInFrames], [1, 0], clamp);
      return (
        <div style={{ position: 'absolute', left: 30, right: 30, top: 168, textAlign: 'center', opacity: out, whiteSpace: 'nowrap' }}>
          <span style={{ fontFamily: POP, fontWeight: 900, fontSize: 74, color: '#fff', background: RED, border: `7px solid ${INK}`, borderRadius: 22, padding: '8px 30px', boxShadow: `0 10px 0 ${INK}`, display: 'inline-block', transform: `scale(${0.6 + 0.4 * kk}) rotate(-2deg)` }}>{u.text}</span>
        </div>
      );
    }
    case 'storage': return <Storage s={s} u={u} />;
    case 'tag': return <Pill text={u.text} color={u.color ?? ORANGE} s={k} size={u.text.length > 16 ? 60 : 76} />;
    case 'stamp': case 'stamp2': {
      const green = u.type === 'stamp2';
      const y = green ? 470 : 420;
      return (
        <div style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center' }}>
          <div style={{
            fontFamily: POP, fontWeight: 900, fontSize: 86, color: green ? '#16A34A' : RED, border: `10px solid ${green ? '#16A34A' : RED}`,
            padding: '6px 34px', borderRadius: 18, background: 'rgba(255,255,255,0.9)', opacity: Math.min(1, k * 1.4),
            transform: `rotate(${green ? 4 : -7}deg) scale(${2.2 - 1.2 * k})`, whiteSpace: 'nowrap',
          }}>{u.text}</div>
        </div>
      );
    }
    case 'unit': return (
      <Card k={k} top={300} dx={-300}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <span style={{ fontSize: 96 }}>{u.icon}</span>
          <span style={{ fontFamily: POP, fontWeight: 900, fontSize: 64, color: NAVY }}>{u.label}</span>
        </div>
        <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 50, color: INK, marginTop: 14, whiteSpace: 'nowrap' }}>{u.eq}</div>
      </Card>
    );
    case 'counter': {
      const v = Math.round(interpolate(frame, [st, st + 24], [u.from ?? 0, u.to], { ...clamp, easing: Easing.out(Easing.cubic) }));
      const strike = interpolate(frame, [st + 2, st + 12], [0, 1], clamp);
      return (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 330, textAlign: 'center', opacity: k }}>
          <div style={{ fontFamily: POP, fontWeight: 800, fontSize: 70, color: '#64748B', position: 'relative', display: 'inline-block' }}>
            {u.from}{u.suffix}
            <div style={{ position: 'absolute', left: -10, top: '52%', height: 10, width: `${strike * 110}%`, background: RED, borderRadius: 5 }} />
          </div>
          <div>
            <span style={{ fontFamily: POP, fontWeight: 900, fontSize: 220, color: YELLOW, WebkitTextStroke: `14px ${INK}`, paintOrder: 'stroke fill', display: 'inline-block', transform: `scale(${0.5 + 0.5 * k})` }}>{v}{u.suffix}</span>
          </div>
        </div>
      );
    }
    case 'mark': return (
      <div style={{ position: 'absolute', left: 0, right: 0, top: 200 + Math.sin(frame / 6) * 10, textAlign: 'center', fontFamily: POP, fontWeight: 900, fontSize: 240, color: YELLOW, WebkitTextStroke: `12px ${INK}`, paintOrder: 'stroke fill', opacity: k, transform: `scale(${k})` }}>{u.text}</div>
    );
    case 'strike': {
      const d = interpolate(frame, [st, st + 12], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
      return (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', opacity: Math.min(1, k * 2) }}>
          <div style={{ position: 'relative', fontFamily: MONO, fontWeight: 800, fontSize: 130, color: INK, background: '#fff', border: `7px solid ${INK}`, borderRadius: 26, padding: '6px 40px', boxShadow: `0 10px 0 ${INK}` }}>
            {u.text}
            <svg width="520" height="220" viewBox="0 0 520 220" style={{ position: 'absolute', left: -20, top: -20 }}>
              <line x1="20" y1="200" x2={20 + 480 * d} y2={200 - 180 * d} stroke={RED} strokeWidth="20" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      );
    }
    case 'chips': return (
      <div style={{ position: 'absolute', left: 90, right: 90, top: 260, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
        {(u.items as Any[]).map((c, i) => {
          const kk = usePop(at(c.at, 0.25 + i * 0.25), frame, fps);
          const last = i === (u.items as Any[]).length - 1;
          return <div key={i} style={{ fontFamily: POP, fontWeight: 800, fontSize: 62, background: last ? '#16A34A' : '#fff', color: last ? '#fff' : INK, border: `6px solid ${INK}`, borderRadius: 24, padding: '10px 34px', boxShadow: `0 8px 0 ${INK}`, opacity: kk, transform: `scale(${0.5 + 0.5 * kk}) rotate(${(i - 1) * 2.5}deg)`, whiteSpace: 'nowrap' }}>{c.t}</div>;
        })}
      </div>
    );
    case 'split': {
      const k2 = usePop(at(u.at2, 0.55), frame, fps);
      const seg = (w: number, c: string, kk: number, label: string, tc = '#fff') => (
        <div style={{ width: `${w * 100}%`, background: c, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scaleY(${0.2 + 0.8 * kk})`, opacity: kk, borderRight: `5px solid ${INK}` }}>
          <span style={{ fontFamily: POP, fontWeight: 800, fontSize: 34, color: tc, textAlign: 'center', lineHeight: 1.1 }}>{label}</span>
        </div>
      );
      return (
        <div style={{ position: 'absolute', left: 80, right: 80, top: 300 }}>
          <div style={{ fontFamily: POP, fontWeight: 900, fontSize: 60, color: INK, textAlign: 'center', marginBottom: 18 }}>HP <span style={{ color: ORANGE }}>128 GB</span></div>
          <div style={{ height: 170, display: 'flex', border: `7px solid ${INK}`, borderRadius: 28, overflow: 'hidden', background: '#fff', boxShadow: `0 12px 0 ${INK}` }}>
            {seg(0.18, '#475569', k, 'Format')}
            {seg(0.26, '#94A3B8', k2, 'Sistem operasi', INK)}
            {seg(0.56, '#22C55E', Math.min(k, k2), 'Ruangmu')}
          </div>
          <div style={{ fontFamily: POP, fontWeight: 700, fontSize: 30, color: '#64748B', textAlign: 'center', marginTop: 16 }}>ilustrasi, bukan skala</div>
        </div>
      );
    }
    case 'quote': {
      const k2 = usePop(at(u.at2, 0.5), frame, fps);
      return (
        <Card k={k} top={290}>
          <div style={{ fontFamily: POP, fontWeight: 800, fontSize: 34, color: '#64748B' }}>Apple Support:</div>
          <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 50, color: INK, marginTop: 10, lineHeight: 1.25 }}>{u.en}</div>
          <div style={{ marginTop: 20, fontFamily: POP, fontWeight: 900, fontSize: 56, color: '#fff', background: RED, borderRadius: 16, padding: '8px 20px', opacity: k2, transform: `scale(${0.7 + 0.3 * k2})`, transformOrigin: 'left center', display: 'inline-block' }}>{u.id}</div>
        </Card>
      );
    }
    case 'comment': {
      const n = Math.max(0, Math.floor((frame - st) / 3));
      const txt: string = u.text ?? 'Sistem HP-ku makan … GB';
      return (
        <Card k={k} top={320} dx={300}>
          <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
            <div style={{ width: 86, height: 86, borderRadius: 43, background: ORANGE, border: `5px solid ${INK}`, flexShrink: 0 }} />
            <div style={{ fontFamily: POP, fontWeight: 700, fontSize: 48, color: INK }}>
              💬 {txt.slice(0, n)}<span style={{ opacity: Math.floor(frame / 8) % 2 ? 0 : 1 }}>|</span>
            </div>
          </div>
        </Card>
      );
    }
    default: return null;
  }
};

/* ======================================================= takarir frasa-sorot */
const KEY = new Set<string>(['cetakinds', ...((T.keywords as string[]) ?? [])].map(norm));
const BIG = new Set<string>(((T.bigWords as string[]) ?? []).map(norm));

function groups(words: W[]) {
  const out: { words: W[]; start: number }[] = [];
  let cur: W[] = [];
  const clean = (w: string) => w.replace(/[.,:;…"]/g, '');
  words.forEach((w, idx) => {
    const t = clean(w.word.trim());
    if (!t) return;
    const ww = { ...w, word: t };
    const prevEnds = /[.,?!:…]$/.test(words[idx - 1]?.word ?? '');
    if (cur.length === 1 && cur[0].word.length + t.length <= 12 && !prevEnds) {
      cur.push(ww); out[out.length - 1].words = cur; cur = []; return;
    }
    cur = [ww];
    out.push({ words: cur, start: w.startFrame });
  });
  return out;
}

const Caption: React.FC<{ words: W[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const gs = useMemo(() => groups(words ?? []), [words]);
  let gi = -1;
  gs.forEach((g, i) => { if (frame >= g.start - 1) gi = i; });
  if (gi < 0) return null;
  const g = gs[gi];
  const k = spring({ frame: frame - g.start + 1, fps, config: { mass: 0.5, damping: 12, stiffness: 260 } });
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 1353 - 70, textAlign: 'center', transform: `scale(${0.85 + 0.15 * k})` }}>
      {g.words.map((w, i) => {
        const n = norm(w.word);
        return (
          <span key={i} style={{
            fontFamily: POP, fontWeight: 800, fontSize: BIG.has(n) ? 116 : 96, color: KEY.has(n) || /^\d/.test(n) ? YELLOW : '#fff', margin: '0 14px',
            WebkitTextStroke: `20px ${INK}`, paintOrder: 'stroke fill', textShadow: '0 8px 18px rgba(0,0,0,0.35)', display: 'inline-block',
          }}>{w.word}</span>
        );
      })}
    </div>
  );
};

/* ======================================================= chip sumber, end card */
const SourceChip: React.FC<{ s: Any }> = ({ s }) => {
  const frame = useCurrentFrame();
  const hits = (T.sources as Any[]).filter((x) => x.scenes?.includes(s.id));
  if (!hits.length) return null;
  const d = s.durationInFrames;
  const o = interpolate(frame, [0, 8, d - 8, d], [0, 1, 1, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1436 - 24, display: 'flex', justifyContent: 'center', opacity: o }}>
      <div style={{ fontFamily: POP, fontWeight: 700, fontSize: 30, color: '#F8FAFC', background: 'rgba(10,12,20,0.66)', padding: '8px 22px', borderRadius: 999 }}>
        Sumber: {hits.map((h) => h.short).join(' · ')}
      </div>
    </div>
  );
};

const EndCard: React.FC<{ s: Any }> = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = spring({ frame, fps, config: { mass: 0.7, damping: 12, stiffness: 180 } });
  const b = spring({ frame: frame - 6, fps, config: { mass: 0.6, damping: 11, stiffness: 210 } });
  const pressAt = Math.round(fps * 1.0);
  const pressed = frame >= pressAt + 4;
  const finger = interpolate(frame, [pressAt - 12, pressAt, pressAt + 10], [160, 0, 60], clamp);
  const press = frame >= pressAt && frame < pressAt + 6 ? 0.92 : 1;
  const out = interpolate(frame, [s.durationInFrames - 6, s.durationInFrames], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <AbsoluteFill style={{ background: `rgba(0,0,0,${0.5 * a})` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1920 * 0.23 - 165, display: 'flex', justifyContent: 'center' }}>
        <div style={{ width: 330, height: 330, borderRadius: 48, background: '#fff', border: `8px solid ${NAVY}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${a})` }}>
          <Img src={staticFile('brand/logo.png')} style={{ width: 280, height: 280, objectFit: 'contain' }} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1920 * 0.375 - 60, display: 'flex', justifyContent: 'center' }}>
        <div style={{ fontFamily: POP, fontWeight: 900, fontSize: 70, color: '#fff', background: pressed ? NAVY : ORANGE, border: `6px solid ${INK}`, borderRadius: 999, padding: '16px 60px', transform: `scale(${b * press})`, boxShadow: `0 10px 0 ${INK}` }}>
          {pressed ? 'DIIKUTI ✓' : '+ IKUTI'}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 620, top: 1920 * 0.375 + finger, fontSize: 120, opacity: b, transform: 'rotate(-20deg)' }}>👆</div>
      <div style={{ position: 'absolute', left: 140, right: 140, top: 1920 * 0.435 + 40, fontFamily: POP, fontWeight: 700, fontSize: 34, color: '#F8FAFC', lineHeight: 1.45, opacity: b, textAlign: 'center' }}>
        <div style={{ fontWeight: 800 }}>Sumber:</div>
        {(T.sources as Any[]).slice(0, 4).map((x, i) => <div key={i}>{x.short}</div>)}
      </div>
    </AbsoluteFill>
  );
};

/* ======================================================= SFX: suara yang bikin penasaran */
type Cue = { at: number; file: string; vol: number };
const F = (n: string) => (n.includes('/') ? n : `stick/kit/${n}.wav`);
function cues(): Cue[] {
  const out: Cue[] = [];
  const add = (at: number, n: string, vol = 0.45) => out.push({ at, file: F(n), vol: vol * 0.6 }); // puncak SFX ≥ 6 dB di bawah VO
  scenes.forEach((s, i) => {
    const at = atOf(s);
    const S0 = s.startFrame;
    // SFX khusus adegan dari manifest: {"file": "motif_q", "at": "kata" | (kosong = awal adegan), "frac": 0.5, "offset": 6, "vol": 0.55}
    (s.sfx ?? []).forEach((x: Any) => add(S0 + (x.at || x.frac != null ? at(x.at, x.frac ?? 0) : 0) + (x.offset ?? 0), x.file, x.vol ?? 0.45));
    if (i > 0 && s.transitionIn !== 'flash' && s.transitionIn !== 'cut' && s.shot !== scenes[i - 1].shot) add(S0, 'sfx_whoosh', 0.32);
    (s.ui ?? []).forEach((u: Any) => {
      const f = S0 + at(u.at, 0.2);
      switch (u.type) {
        case 'counter': for (let n = 0; n < 9; n++) add(f + n * 2.6, 'sfx_tick', 0.3); add(f + 26, 'sfx_ding', 0.4); break;
        case 'tag': add(f, 'sfx_pop', 0.38); break;
        case 'stamp': case 'stamp2': add(f, 'sfx_stamp', 0.5); break;
        case 'unit': add(f, 'sfx_pop', 0.4); break;
        case 'mark': if (u.text === '?') add(f, 'sfx_bubble', 0.42); break;
        case 'strike': add(f, 'sfx_scribble', 0.45); break;
        case 'chips': (u.items as Any[]).forEach((c, k) => add(S0 + at(c.at, 0.25 + k * 0.25), k === 2 ? 'sfx_ding' : 'sfx_pop', 0.36)); break;
        case 'storage':
          if (u.mode === 'nav') { add(S0 + at(u.at2, 0.45) - 2, 'sfx_tap', 0.45); add(S0 + at(u.at2, 0.45) + 6, 'sfx_swish', 0.3); add(S0 + at(u.at3, 0.75), 'sfx_tap', 0.45); }
          if (u.mode === 'ring') add(f, 'sfx_scribble', 0.45);
          break;
        case 'split': add(f, 'sfx_pop', 0.36); add(S0 + at(u.at2, 0.55), 'sfx_pop', 0.36); break;
        case 'quote': add(S0 + at(u.at2, 0.5), 'sfx_thud', 0.45); break;
        case 'comment': add(f, 'sfx_type', 0.35); break;
        default: break;
      }
    });
    if (s.endcard) { add(S0, 'sfx_pop', 0.4); add(S0 + 30, 'sfx_click', 0.55); add(S0 + 34, 'sfx_ding', 0.45); }
  });
  return out;
}
const CUES = cues();

/* ======================================================= komposisi */
export const StickExplainer: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const si = Math.max(0, scenes.findIndex((s) => frame >= s.startFrame && frame < s.startFrame + s.durationInFrames));
  const s = scenes[si] ?? scenes[scenes.length - 1];
  const lf = frame - s.startFrame;
  const at = atOf(s);
  const e2 = s.expr2 && lf >= at(s.expr2.at, 0.5) ? s.expr2.expr : s.expr;
  const talking = (s.wordTimings as W[]).some((w) => lf >= w.startFrame && lf < w.endFrame);
  const cut = si === 0 || s.transitionIn === 'flash' || s.transitionIn === 'cut' || s.shot === scenes[si - 1]?.shot;
  const whipIn = !cut ? interpolate(lf, [0, 5], [1, 0], clamp) : 0;
  const flash = s.transitionIn === 'flash' ? interpolate(lf, [0, 3], [1, 0], clamp) : 0;
  const isEnd = !!s.endcard;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translateX(${whipIn * -120}px)`, filter: s.freeze ? 'grayscale(0.85) contrast(1.1)' : whipIn > 0.01 ? `blur(${whipIn * 14}px)` : undefined }}>
        <ThreeCanvas width={width} height={height} camera={{ fov: 50, near: 0.1, far: 200, position: [0, 2, 5] }} gl={{ antialias: false }} dpr={0.6} linear={false}>
          <World s={s} lf={lf} frame={frame} expr={(e2 ?? 'neutral') as Expr} talk={talking} />
        </ThreeCanvas>
      </AbsoluteFill>
      {scenes.map((sc) => (
        <Sequence key={sc.id} from={sc.startFrame} durationInFrames={sc.durationInFrames} name={sc.id} layout="none">
          {(sc.ui ?? []).map((u: Any, i: number) => <Ui key={i} s={sc} u={u} />)}
          {sc.endcard ? <EndCard s={sc} /> : null}
          <SourceChip s={sc} />
          <Caption words={sc.wordTimings} />
        </Sequence>
      ))}
      {!isEnd ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1545 - 18, textAlign: 'center', fontFamily: POP, fontWeight: 800, fontSize: 30, letterSpacing: 1, color: 'rgba(255,255,255,0.85)', textShadow: '0 2px 6px rgba(0,0,0,0.6)' }}>
          cetakinds
        </div>
      ) : null}
      {flash > 0 ? <AbsoluteFill style={{ background: `rgba(255,255,255,${flash})` }} /> : null}
      {T.audioPath ? <Audio src={staticFile(T.audioPath)} /> : null}
      {T.musicPath ? <Audio src={staticFile(T.musicPath)} volume={T.musicVolume ?? 0.1} /> : null}
      {CUES.map((c, i) => (
        <Sequence key={`sfx${i}`} from={Math.max(0, Math.round(c.at))} durationInFrames={Math.round(fps * 2.5)} layout="none">
          <Audio src={staticFile(c.file)} volume={c.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

/* ======================================================= thumbnail 16:9 (reditor stick thumb) */
const THUMB_EXPR: Expr[] = ['shock', 'smug', 'worried', 'confused'];
const THUMB_BG = ['#FFCF49', '#8ED1FC', '#F7EBD5', '#FDA4AF'];
/** Thumbnail 1280x720: tokoh close-up kanan + teks besar kiri (≤ 4 kata/baris). props: text, variant (0..3). */
export const StickThumb: React.FC<{ text: string; variant?: number }> = ({ text, variant = 0 }) => {
  const { width, height } = useVideoConfig();
  const v = variant % 4;
  const s = { id: 'thumb', shot: 'thumb', mood: 'indoor', startFrame: 0, durationInFrames: 1, pose: v === 1 ? 'point' : 'idle' };
  const words = (text || '').split(/\s+/);
  const lines: string[] = [];
  words.forEach((w) => {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + w).length <= 11) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  });
  const size = lines.length > 3 ? 96 : 120;
  return (
    <AbsoluteFill style={{ background: THUMB_BG[v] }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 50, near: 0.1, far: 200, position: [0, 2, 5] }} gl={{ antialias: true }} dpr={1} linear={false}>
        <World s={s} lf={0} frame={0} expr={THUMB_EXPR[v]!} talk={false} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(20,16,30,0.55) 0%, rgba(20,16,30,0.25) 48%, rgba(0,0,0,0) 62%)' }} />
      <div style={{ position: 'absolute', left: 56, top: 0, bottom: 0, width: 760, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
        {lines.map((l, i) => (
          <div key={i} style={{ fontFamily: POP, fontWeight: 900, fontSize: size, lineHeight: 1.02, color: i === lines.length - 1 ? YELLOW : '#fff',
            WebkitTextStroke: `16px ${INK}`, paintOrder: 'stroke fill', textShadow: '0 10px 0 rgba(0,0,0,0.35)', transform: `rotate(${-2 + (i % 2) * 1.5}deg)` }}>{l}</div>
        ))}
      </div>
      <div style={{ position: 'absolute', right: 28, bottom: 22, fontFamily: POP, fontWeight: 800, fontSize: 30, color: '#fff', background: NAVY, borderRadius: 999, padding: '6px 20px', border: `4px solid ${INK}` }}>
        cetak<span style={{ color: ORANGE }}>inds</span>
      </div>
    </AbsoluteFill>
  );
};
