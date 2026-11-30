import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import {
  AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import tl from '../timeline.weblayers.json';
import { G, Inked } from './toon';
import { Stickman, type Expr, type Pose } from './Stickman';
import { Ocean, Iceberg, Sky, GodRays, Bubbles, School, MarineSnow, SeaFloor } from './Ocean';

/**
 * Shorts "Lapisan Web" — preset Stick-figure Cetakinds (9:16).
 * Satu ThreeCanvas untuk seluruh video (kamera & tokoh berganti per shot), elemen layar 2D di atasnya.
 * Loop: shot terakhir (w17-loop) memakai bingkai kamera yang sama dengan shot pertama (w01-hook).
 */
type Any = Record<string, any>;
type W = { word: string; startFrame: number; endFrame: number };
const T = tl as Any;
const scenes: Any[] = T.fullScenes;
export const WEB_TOTAL: number = T.fullDurationInFrames;

const POP = '"Poppins", "Inter", sans-serif';
const MONO = '"JetBrains Mono", monospace';
const YELLOW = '#FFCF49';
const NAVY = '#1d3a5f';
const ORANGE = '#f08a24';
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

/* ======================================================= 3D: kamera & dunia */
type V3 = [number, number, number];
const ease = Easing.inOut(Easing.cubic);
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

type Rig = { cam: V3; look: V3; who?: { pos: V3; rotY?: number; tiltX?: number; pose?: Pose }; extras?: string[] };
const PHONE: Rig = { cam: [0.9, 4.3, 6.2], look: [0, 4.85, 0], who: { pos: [0, 3, 0], pose: 'phone' } };

function rig(s: Any, lf: number): Rig {
  const dur = s.durationInFrames;
  const p = Math.min(1, lf / Math.max(1, dur));
  const drift = Math.sin(lf / 40) * 0.08; // tangan kamera
  const push = 1 - 0.08 * p; // dorong pelan
  const r = (() => {
    switch (s.shot) {
      case 'phone': return { ...PHONE, cam: [PHONE.cam[0] + drift, PHONE.cam[1], PHONE.cam[2] * push] as V3 };
      case 'reveal': {
        const t = ease(Math.min(1, lf / (dur * 0.75)));
        return { cam: lerp3(PHONE.cam, [1.5, -1.2, 30], t), look: lerp3(PHONE.look, [0, -5.5, 0], t), who: PHONE.who };
      }
      case 'tip': return { cam: [2.4 + drift, 5, 8 * push], look: [0, 4.1, 0], who: { pos: [0, 3, 0], pose: s.pose ?? 'idle' } };
      case 'dive': {
        const y = interpolate(lf, [0, dur], [1.5, -5], { ...clamp, easing: ease });
        return { cam: [5.6 + drift, y + 1.4, 8.5], look: [5.4, y + 0.6, 3], who: { pos: [5.4, y, 3], tiltX: 0.35, pose: 'swim' } };
      }
      case 'face': return { cam: [5.9 + drift, -4.5, 3.5 + 3.2 * push], look: [5.8, -4.45, 3.5], who: { pos: [5.8, -6.05, 3.5], pose: 'idle' } };
      case 'board': return { cam: [4.5 + drift, -8, 11], look: [4.5, -8.6, 3], who: { pos: [7.2, -10, 3.5], rotY: -0.5, pose: 'point' } };
      case 'abyss': {
        const y = s.id === 'w08-dark' ? interpolate(lf, [0, dur * 0.7], [-14, -22], { ...clamp, easing: ease }) : -22;
        return { cam: [3 + drift, y, 8.5 * push + 1], look: [3, -22.6, 3], who: { pos: [3, -24, 3], pose: s.id === 'w08-dark' ? 'swim' : 'idle' }, extras: ['glow'] };
      }
      case 'relay': return { cam: [0 + drift, -19.5, 12 * push + 1], look: [0, -21, -2], who: { pos: [4.2, -24, 2], rotY: -0.6, pose: 'point' }, extras: ['relay', 'glow'] };
      case 'hoods': return { cam: [0 + drift, -22.5, 10 * push + 0.5], look: [0, -22.6, 0], extras: ['hoods', 'glow'] };
      case 'lab': return { cam: [61.6 + drift, 1.9, 5.6 * push], look: [60, 1.4, 0], extras: ['room'], who: undefined };
      case 'news': return { cam: [60.4 + drift, 2.2, 8.2 * push], look: [60.2, 1.7, 0], extras: ['room'], who: { pos: [61, 0, 1.4], rotY: -0.5, pose: 'point' } };
      case 'split': return { cam: [0 + drift, 0.4, 24], look: [0, -2.5, 0], who: { pos: [0, 3, 0], pose: 'cheer' } };
      default: return PHONE;
    }
  })();
  return r as Rig;
}

const CamRig: React.FC<{ cam: V3; look: V3 }> = ({ cam, look }) => {
  const { camera } = useThree();
  camera.position.set(...cam);
  camera.lookAt(...look);
  (camera as THREE.PerspectiveCamera).fov = 50;
  camera.updateProjectionMatrix();
  return null;
};

function bgFor(mood: string, camY: number) {
  if (mood === 'indoor') return { bg: '#F3E3C8', fog: null as null | [string, number, number] };
  if (camY >= 0.05 || mood === 'day' || mood === 'dusk') return { bg: mood === 'dusk' ? '#6B5BA8' : '#8ED1FC', fog: null };
  const t = Math.min(1, Math.max(0, -camY / 22));
  const c = new THREE.Color('#1E73B5').lerp(new THREE.Color(mood === 'danger' ? '#2A0710' : '#06060E'), t);
  const hex = `#${c.getHexString()}`;
  return { bg: hex, fog: [hex, 6, 34 - t * 12] as [string, number, number] };
}

const World: React.FC<{ s: Any; lf: number; frame: number; expr: Expr; talk: boolean }> = ({ s, lf, frame, expr, talk }) => {
  const r = rig(s, lf);
  const { bg, fog } = bgFor(s.mood, r.cam[1]);
  const ex = r.extras ?? [];
  const pulse = 0.6 + 0.4 * Math.sin(frame / 6);
  return (
    <>
      <CamRig cam={r.cam} look={r.look} />
      <color attach="background" args={[bg]} />
      {fog ? <fog attach="fog" args={fog} /> : null}
      <ambientLight intensity={s.mood === 'dark' || s.mood === 'danger' ? 0.75 : 1.15} />
      <directionalLight position={[6, 12, 8]} intensity={1.1} />
      {r.cam[1] >= 0 && s.mood !== 'indoor' ? <Sky frame={frame} dusk={s.mood === 'dusk'} /> : null}
      <Ocean frame={frame} below={r.cam[1] < 0} visible={s.mood !== 'indoor'} />
      <Iceberg frame={frame} />
      {r.cam[1] < 0 && r.cam[1] > -16 ? <GodRays frame={frame} /> : null}
      {s.mood === 'water' ? <School frame={frame} y={-6.5} z={-1.5} /> : null}
      {s.mood === 'water' ? <School frame={frame + 300} y={-9.5} z={0.5} color="#7DD3FC" dir={-1} /> : null}
      {r.who && r.who.pos[1] < 0 ? <Bubbles frame={frame} around={[r.who.pos[0], r.who.pos[1] + 1.2, r.who.pos[2]]} /> : null}
      {r.cam[1] < -12 ? <MarineSnow frame={frame} center={[r.look[0], r.look[1], r.look[2]]} /> : null}
      <SeaFloor frame={frame} />
      {ex.includes('glow') ? [[-4, -23, -3], [6, -22.5, -1], [1, -21.6, -6], [8, -23.4, 1]].map((p, i) => (
        <mesh key={i} position={p as V3} scale={0.18 + 0.06 * Math.sin(frame / 7 + i)}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial color="#FF3B3B" transparent opacity={pulse} fog={false} />
        </mesh>
      )) : null}
      {ex.includes('relay') ? <Relays frame={frame} lf={lf} s={s} /> : null}
      {ex.includes('hoods') ? [[-1.7, -24, 0.8], [0, -24, 0], [1.7, -24, 0.8]].map((p, i) => (
        <Stickman key={i} frame={frame + i * 9} position={p as V3} rotY={(1 - i) * 0.25} color="#2B2D42" hat="hood" expr={i === 1 ? 'angry' : 'squint'} />
      )) : null}
      {ex.includes('room') ? <Room frame={frame} lab={s.shot === 'lab'} talk={talk} expr={expr} /> : null}
      {r.who ? (
        <Stickman frame={frame} position={r.who.pos} rotY={r.who.rotY ?? 0} tiltX={r.who.tiltX ?? 0} pose={r.who.pose}
          expr={expr} talk={talk} sweat={expr === 'scared' || expr === 'worried'} shadow={r.who.pos[1] >= -24 && r.who.pose !== 'swim'} />
      ) : null}
    </>
  );
};

const Relays: React.FC<{ frame: number; lf: number; s: Any }> = ({ frame, lf, s }) => {
  const xs = [-3.4, 0, 3.4];
  const st = atOf(s)('tiga', 0.4);
  const t = ((lf - st) / 18) % 4;
  const seg = Math.floor(t), f = t - seg;
  const path: V3[] = [[-7, -21, 0], [-3.4, -21, -2], [0, -21, -2], [3.4, -21, -2], [7, -21, 0]];
  const pos = lf > st ? lerp3(path[Math.min(seg, 3)], path[Math.min(seg + 1, 4)], f) : path[0];
  return (
    <>
      {xs.map((x, i) => (
        <group key={i} position={[x, -21, -2]}>
          <Inked geo={G.box} color="#6D28D9" scale={[1.3, 2.2, 1.1]} emissive="#3B0A7A" />
          {[0.6, 0, -0.6].map((y, k) => <mesh key={k} position={[0.3, y, 0.56]} scale={0.08}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color={Math.floor(frame / 8 + i + k) % 3 ? '#22D3EE' : '#A855F7'} fog={false} /></mesh>)}
        </group>
      ))}
      <mesh position={pos} scale={0.32}><sphereGeometry args={[1, 16, 10]} /><meshBasicMaterial color={YELLOW} fog={false} /></mesh>
    </>
  );
};

const Room: React.FC<{ frame: number; lab: boolean; talk: boolean; expr: Expr }> = ({ frame, lab, talk, expr }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[60, 0, 0]}><planeGeometry args={[20, 20]} /><meshToonMaterial color="#E9D3AE" /></mesh>
    <mesh position={[60, 5, -3]}><planeGeometry args={[20, 10]} /><meshToonMaterial color="#F7EBD5" /></mesh>
    {/* meja + monitor */}
    <Inked geo={G.box} color="#9C6B3E" position={[59, 0.75, -1.2]} scale={[3.2, 0.12, 1.4]} />
    <Inked geo={G.box} color="#9C6B3E" position={[57.6, 0.37, -1.2]} scale={[0.12, 0.75, 1.2]} />
    <Inked geo={G.box} color="#9C6B3E" position={[60.4, 0.37, -1.2]} scale={[0.12, 0.75, 1.2]} />
    <Inked geo={G.box} color="#1E293B" position={[59, 1.55, -1.5]} scale={[1.7, 1.05, 0.08]} emissive={lab ? '#0F3D2E' : '#3A0D0D'} />
    {lab ? (
      <>
        <Stickman frame={frame} position={[60.5, 0, 0]} rotY={-0.4} color="#F8FAFC" hat="navycap" expr={expr} talk={talk} pose="point" />
        {/* labu & tabung lab */}
        <Inked geo={G.sphere} color="#7DD3FC" position={[58.1, 1.05, -0.9]} scale={0.22} />
        <Inked geo={G.cyl} color="#A7F3D0" position={[58.6, 1.1, -0.8]} scale={[0.09, 0.5, 0.09]} />
        {/* bendera sederhana tanpa lambang */}
        <Inked geo={G.box} color={NAVY} position={[62.8, 3.4, -2.9]} scale={[1.6, 1, 0.04]} />
      </>
    ) : null}
  </group>
);

/* ======================================================= 2D: elemen layar */
function usePop(start: number, frame: number, fps: number, cfg = { mass: 0.6, damping: 11, stiffness: 210 }) {
  return spring({ frame: frame - start, fps, config: cfg });
}

const Pill: React.FC<{ text: string; color: string; s: number; y?: number; size?: number; rot?: number }> = ({ text, color, s, y = 300, size = 78, rot = -2 }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center' }}>
    <div style={{
      fontFamily: POP, fontWeight: 800, fontSize: size, color: '#fff', background: color, padding: '14px 40px', borderRadius: 999,
      border: '6px solid #1e1a22', boxShadow: '0 10px 0 #1e1a22', opacity: s, transform: `scale(${0.4 + 0.6 * s}) rotate(${rot}deg)`, whiteSpace: 'nowrap',
    }}>{text}</div>
  </div>
);

const Ui: React.FC<{ s: Any; u: Any }> = ({ s, u }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = atOf(s);
  const st = at(u.at, 0.2);
  const k = usePop(st, frame, fps);
  switch (u.type) {
    case 'tag': return <Pill text={u.text} color={u.color ?? ORANGE} s={k} size={u.text.length > 16 ? 56 : 80} />;
    case 'stamp': case 'stamp2': {
      const y = u.type === 'stamp2' ? 820 : 470;
      return (
        <div style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center' }}>
          <div style={{
            fontFamily: POP, fontWeight: 900, fontSize: 82, color: u.type === 'stamp2' ? '#16A34A' : '#DC2626', border: `10px solid ${u.type === 'stamp2' ? '#16A34A' : '#DC2626'}`,
            padding: '6px 34px', borderRadius: 18, background: 'rgba(255,255,255,0.88)', opacity: Math.min(1, k * 1.4),
            transform: `rotate(${u.type === 'stamp2' ? 5 : -7}deg) scale(${2.2 - 1.2 * k})`, whiteSpace: 'nowrap',
          }}>{u.text}</div>
        </div>
      );
    }
    case 'counter': {
      const v = Math.round(interpolate(frame, [st, st + 20], [0, u.to], { ...clamp, easing: Easing.out(Easing.cubic) }));
      return (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 470, textAlign: 'center', opacity: k }}>
          <span style={{ fontFamily: POP, fontWeight: 900, fontSize: 230, color: YELLOW, WebkitTextStroke: '14px #1e1a22', paintOrder: 'stroke fill', display: 'inline-block', transform: `scale(${0.5 + 0.5 * k})` }}>{v}{u.suffix}</span>
        </div>
      );
    }
    case 'search': return (
      <div style={{ position: 'absolute', left: 120, right: 120, top: 300, opacity: k, transform: `translateY(${(1 - k) * -40}px)` }}>
        <div style={{ background: '#fff', borderRadius: 999, border: '6px solid #1e1a22', padding: '22px 36px', fontFamily: POP, fontWeight: 700, fontSize: 46, color: '#475569', boxShadow: '0 10px 0 #1e1a22' }}>
          🔍 Cari di internet…<span style={{ opacity: Math.floor(frame / 8) % 2 ? 0 : 1 }}>|</span>
        </div>
      </div>
    );
    case 'chips': return (
      <div style={{ position: 'absolute', left: 90, right: 90, top: 480, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
        {(u.items as Any[]).map((c, i) => {
          const kk = usePop(at(c.at, 0.3 + i * 0.2), frame, fps);
          return <div key={i} style={{ fontFamily: POP, fontWeight: 800, fontSize: 64, background: '#fff', color: '#1e1a22', border: '6px solid #1e1a22', borderRadius: 24, padding: '10px 34px', boxShadow: '0 8px 0 #1e1a22', opacity: kk, transform: `scale(${0.5 + 0.5 * kk}) rotate(${(i - 1) * 3}deg)` }}>{c.t}</div>;
        })}
      </div>
    );
    case 'mark': return (
      <div style={{ position: 'absolute', left: 0, right: 0, top: 240 + Math.sin(frame / 6) * 10, textAlign: 'center', fontFamily: POP, fontWeight: 900, fontSize: 220, color: YELLOW, WebkitTextStroke: '12px #1e1a22', paintOrder: 'stroke fill', opacity: k, transform: `scale(${k})` }}>{u.text}</div>
    );
    case 'locks': {
      const lk = at(u.lockAt, 0.6);
      return (
        <div style={{ position: 'absolute', left: 110, right: 110, top: 270, display: 'flex', flexDirection: 'column', gap: 30 }}>
          {(u.items as Any[]).map((c, i) => {
            const kk = usePop(at(c.at, 0.15 + i * 0.15), frame, fps);
            const locked = usePop(lk + i * 4, frame, fps);
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff', border: '6px solid #1e1a22', borderRadius: 26, padding: '22px 34px', boxShadow: '0 10px 0 #1e1a22', opacity: kk, transform: `translateX(${(1 - kk) * (i % 2 ? 300 : -300)}px)` }}>
                <span style={{ fontFamily: POP, fontWeight: 800, fontSize: 62, color: '#1e1a22' }}>{c.t}</span>
                <span style={{ fontSize: 78, transform: `scale(${0.4 + 0.6 * locked}) rotate(${(1 - locked) * 30}deg)`, opacity: locked }}>🔒</span>
              </div>
            );
          })}
        </div>
      );
    }
    case 'browser': return (
      <div style={{ position: 'absolute', left: 150, right: 150, top: 300, height: 380, background: '#F8FAFC', border: '6px solid #1e1a22', borderRadius: 26, boxShadow: '0 12px 0 #1e1a22', opacity: k, transform: `translateX(${Math.sin(Math.max(0, frame - st - 20) / 2) * (frame > st + 20 && frame < st + 40 ? 18 : 0)}px) scale(${0.6 + 0.4 * k})`, overflow: 'hidden' }}>
        <div style={{ height: 70, background: '#CBD5E1', borderBottom: '6px solid #1e1a22', display: 'flex', alignItems: 'center', gap: 14, paddingLeft: 26 }}>
          {['#EF4444', '#F59E0B', '#22C55E'].map((c) => <div key={c} style={{ width: 26, height: 26, borderRadius: 13, background: c, border: '3px solid #1e1a22' }} />)}
        </div>
        <div style={{ fontFamily: POP, fontWeight: 800, fontSize: 56, color: '#64748B', textAlign: 'center', marginTop: 110 }}>peramban biasa</div>
      </div>
    );
    case 'relays': return (
      <div style={{ position: 'absolute', left: 0, right: 0, top: 820, display: 'flex', justifyContent: 'center', gap: 60, opacity: k }}>
        {[1, 2, 3].map((n) => <div key={n} style={{ fontFamily: MONO, fontWeight: 800, fontSize: 44, color: '#fff', background: '#6D28D9', border: '5px solid #1e1a22', borderRadius: 16, padding: '6px 20px' }}>SERVER {n}</div>)}
      </div>
    );
    case 'onion': return (
      <div style={{ position: 'absolute', left: 0, right: 0, top: 430, display: 'flex', justifyContent: 'center', opacity: k }}>
        <div style={{ position: 'relative', width: 380, height: 380 }}>
          {[0, 1, 2].map((i) => {
            const kk = usePop(st + i * 5, frame, fps);
            const sz = 380 - i * 110;
            return <div key={i} style={{ position: 'absolute', left: (380 - sz) / 2, top: (380 - sz) / 2, width: sz, height: sz, borderRadius: '50%', background: ['#C084FC', '#A855F7', '#7E22CE'][i], border: '6px solid #1e1a22', transform: `scale(${kk})` }} />;
          })}
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: POP, fontWeight: 900, fontSize: 54, color: '#fff' }}>🧅</div>
        </div>
      </div>
    );
    case 'address': {
      const hi = usePop(at(u.hiAt, 0.7), frame, fps);
      return (
        <div style={{ position: 'absolute', left: 80, right: 80, top: 330, opacity: k, transform: `scale(${0.6 + 0.4 * k})` }}>
          <div style={{ background: '#0F172A', borderRadius: 24, border: '6px solid #1e1a22', padding: '26px 30px', fontFamily: MONO, fontWeight: 800, fontSize: 50, color: '#E2E8F0', boxShadow: '0 10px 0 #1e1a22', whiteSpace: 'nowrap', overflow: 'hidden' }}>
            🔒 x7q2kd9m4vz…<span style={{ color: hi > 0.5 ? YELLOW : '#E2E8F0', fontSize: 50 * (1 + 0.25 * hi), display: 'inline-block' }}>.onion</span>
          </div>
        </div>
      );
    }
    case 'yearCard': return (
      <div style={{ position: 'absolute', left: 110, top: 260, opacity: k, transform: `scale(${0.5 + 0.5 * k})`, transformOrigin: 'left top' }}>
        <div style={{ fontFamily: POP, fontWeight: 900, fontSize: 150, color: '#fff', WebkitTextStroke: '10px #1e1a22', paintOrder: 'stroke fill', lineHeight: 1 }}>{u.year}</div>
        <div style={{ display: 'inline-block', marginTop: 10, fontFamily: POP, fontWeight: 800, fontSize: 52, color: '#fff', background: '#DC2626', border: '5px solid #1e1a22', borderRadius: 14, padding: '6px 22px' }}>{u.chip}</div>
      </div>
    );
    case 'cross': return (
      <div style={{ position: 'absolute', left: 0, right: 0, top: 620, display: 'flex', justifyContent: 'center', opacity: k }}>
        <div style={{ position: 'relative', fontFamily: POP, fontWeight: 900, fontSize: 90, color: '#1e1a22', background: '#fff', border: '6px solid #1e1a22', borderRadius: 18, padding: '6px 34px' }}>
          SENSOR
          <svg width="420" height="160" viewBox="0 0 420 160" style={{ position: 'absolute', left: -20, top: -10 }}>
            <line x1="20" y1="20" x2={20 + 380 * Math.min(1, k)} y2={20 + 120 * Math.min(1, k)} stroke="#DC2626" strokeWidth="18" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    );
    default: return null;
  }
};

/* ======================================================= takarir frasa-sorot */
const KEY = new Set(['google', '4%', 'gunung', 'es', 'surface', 'web', 'deep', 'dark', 'tor', 'tiga', 'server', 'bawang', 'onion', 'kejahatan', 'laboratorium', 'angkatan', 'laut', 'amerika', 'bbc', 'gelap', 'terang', 'jahat', 'aman', 'ingat', 'sandi', 'cetakinds', 'seram', 'tersembunyi', 'terkunci']);
const BIG = new Set(['4%', 'jahat', 'aman', 'ingat', 'onion']);

function groups(words: W[]) {
  const out: { words: W[]; start: number }[] = [];
  let cur: W[] = [];
  const clean = (w: string) => w.replace(/[.,]/g, '');
  for (const w of words) {
    const t = clean(w.word.trim());
    if (!t) continue;
    const ww = { ...w, word: t };
    if (cur.length === 1 && (cur[0].word.length + t.length <= 12) && !/[.,?!]$/.test(words[words.indexOf(w) - 1]?.word ?? '')) {
      cur.push(ww); out[out.length - 1].words = cur; cur = []; continue;
    }
    cur = [ww];
    out.push({ words: cur, start: w.startFrame });
  }
  return out;
}

const Caption: React.FC<{ words: W[]; dim?: boolean }> = ({ words }) => {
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
        const key = KEY.has(n);
        return (
          <span key={i} style={{
            fontFamily: POP, fontWeight: 800, fontSize: BIG.has(n) ? 116 : 96, color: key ? YELLOW : '#fff', margin: '0 14px',
            WebkitTextStroke: '20px #1e1a22', paintOrder: 'stroke fill', textShadow: '0 8px 18px rgba(0,0,0,0.35)', display: 'inline-block',
          }}>{w.word}</span>
        );
      })}
    </div>
  );
};

/* ======================================================= chip sumber, watermark, end card */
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
        <div style={{ fontFamily: POP, fontWeight: 900, fontSize: 70, color: '#fff', background: pressed ? NAVY : ORANGE, border: '6px solid #1e1a22', borderRadius: 999, padding: '16px 60px', transform: `scale(${b * press})`, boxShadow: '0 10px 0 #1e1a22' }}>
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

/* ======================================================= SFX (sesuai kejadian di layar) */
type Cue = { at: number; file: string; vol: number };
const F = (n: string) => `weblayers/${n}.wav`;
const UNDER = new Set(['water', 'dark', 'danger']);
function cues(): Cue[] {
  const out: Cue[] = [];
  const add = (at: number, n: string, vol = 0.45) => out.push({ at, file: F(n), vol: vol * 0.6 }); // −4,4 dB: puncak SFX ≥ 6 dB di bawah VO
  scenes.forEach((s, i) => {
    const at = atOf(s);
    const S0 = s.startFrame;
    if (i > 0) {
      if (s.id === 'w05-deep') add(S0 + 4, 'sfx_splash', 0.6);
      else if (s.transitionIn === 'flash') add(S0, 'sfx_impact', 0.55);
      else add(S0, UNDER.has(s.mood) ? 'sfx_whoosh_water' : 'sfx_whoosh', 0.4);
    }
    (s.ui ?? []).forEach((u: Any) => {
      const f = S0 + at(u.at, 0.2);
      switch (u.type) {
        case 'search': add(f + 4, 'sfx_type', 0.4); break;
        case 'counter': add(f, 'sfx_tick', 0.45); add(f + 22, 'sfx_thud', 0.45); break;
        case 'tag': add(f, /DARK|BAHAYA/.test(u.text) ? 'sfx_sting' : 'sfx_pop', /DARK|BAHAYA/.test(u.text) ? 0.5 : 0.4); break;
        case 'chips': (u.items as Any[]).forEach((c, k) => add(S0 + at(c.at, 0.3 + k * 0.2), 'sfx_pop', 0.38)); break;
        case 'mark': add(f, 'sfx_bubble', 0.45); break;
        case 'locks':
          (u.items as Any[]).forEach((c, k) => add(S0 + at(c.at, 0.15 + k * 0.15), 'sfx_pop', 0.3));
          [0, 1, 2].forEach((k) => add(S0 + at(u.lockAt, 0.6) + k * 4, 'sfx_lock', 0.5));
          break;
        case 'browser': add(f, 'sfx_pop', 0.35); break;
        case 'stamp': add(f, 'sfx_stamp', 0.5); if (u.text === 'DITOLAK') add(f + 3, 'sfx_buzz', 0.4); break;
        case 'stamp2': add(f, 'sfx_stamp', 0.5); break;
        case 'relays': add(f, 'sfx_blip', 0.4); add(f + 18, 'sfx_blip', 0.35); break;
        case 'onion': add(f, 'sfx_layer', 0.5); break;
        case 'address': add(f, 'sfx_type', 0.35); add(S0 + at(u.hiAt, 0.7), 'sfx_glitch', 0.4); break;
        case 'yearCard': add(f, 'sfx_notify', 0.45); break;
        case 'cross': add(f, 'sfx_scribble', 0.45); break;
        default: add(f, 'sfx_pop', 0.35);
      }
    });
    if (s.endcard) { add(S0, 'sfx_pop', 0.4); add(S0 + 30, 'sfx_click', 0.55); add(S0 + 34, 'sfx_ding', 0.45); }
  });
  return out;
}
const CUES = cues();

/** Suasana latar per mood: ombak + camar (permukaan), dengung bawah air, dengung berat (dasar gelap). */
function ambBlocks() {
  const pick = (m: string) => (m === 'day' || m === 'dusk' ? 'amb_ocean' : m === 'water' ? 'amb_under' : m === 'dark' || m === 'danger' ? 'amb_deep' : null);
  const out: { file: string; from: number; dur: number }[] = [];
  scenes.forEach((s) => {
    const f = pick(s.mood);
    const last = out[out.length - 1];
    if (f && last && last.file === f && last.from + last.dur === s.startFrame) last.dur += s.durationInFrames;
    else if (f) out.push({ file: f, from: s.startFrame, dur: s.durationInFrames });
  });
  return out;
}
const AMB = ambBlocks();

const Amb: React.FC<{ file: string; dur: number }> = ({ file, dur }) => (
  <Audio src={staticFile(F(file))} loop volume={(f) => 0.12 * interpolate(f, [0, 8, dur - 8, dur], [0, 1, 1, 0], clamp)} />
);

/* ======================================================= komposisi */
export const WebLayers: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const si = Math.max(0, scenes.findIndex((s) => frame >= s.startFrame && frame < s.startFrame + s.durationInFrames));
  const s = scenes[si] ?? scenes[scenes.length - 1];
  const lf = frame - s.startFrame;
  const at = atOf(s);
  const e2 = s.expr2 && lf >= at(s.expr2.at, 0.5) ? s.expr2.expr : s.expr;
  const talking = (s.wordTimings as W[]).some((w) => lf >= w.startFrame && lf < w.endFrame);
  // transisi whip (blur geser 0,16 dtk) / flash putih
  const whipIn = si > 0 && s.transitionIn !== 'flash' ? interpolate(lf, [0, 5], [1, 0], clamp) : 0;
  const flash = s.transitionIn === 'flash' ? interpolate(lf, [0, 3], [1, 0], clamp) : 0;
  const isEnd = !!s.endcard;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translateX(${whipIn * -120}px)`, filter: whipIn > 0.01 ? `blur(${whipIn * 14}px)` : undefined }}>
        <ThreeCanvas width={width} height={height} camera={{ fov: 50, near: 0.1, far: 200, position: [0, 4, 4] }} gl={{ antialias: false }} dpr={0.6} linear={false}>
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
      {/* watermark tulisan kecil tengah bawah (logo hanya di end card) */}
      {!isEnd ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1545 - 18, textAlign: 'center', fontFamily: POP, fontWeight: 800, fontSize: 30, letterSpacing: 1, color: 'rgba(255,255,255,0.8)', textShadow: '0 2px 6px rgba(0,0,0,0.6)' }}>
          cetakinds
        </div>
      ) : null}
      {flash > 0 ? <AbsoluteFill style={{ background: `rgba(255,255,255,${flash})` }} /> : null}
      {/* audio */}
      {T.audioPath ? <Audio src={staticFile(T.audioPath)} /> : null}
      {T.musicPath ? (
        <Audio src={staticFile(T.musicPath)} loop volume={(f) => (T.musicVolume ?? 0.08) * interpolate(f, [0, 15, WEB_TOTAL - 15, WEB_TOTAL], [0, 1, 1, 0], clamp)} />
      ) : null}
      {AMB.map((a, i) => (
        <Sequence key={`amb${i}`} from={a.from} durationInFrames={a.dur} layout="none"><Amb file={a.file} dur={a.dur} /></Sequence>
      ))}
      {CUES.map((c, i) => (
        <Sequence key={`sfx${i}`} from={Math.max(0, c.at)} durationInFrames={Math.round(fps * 1.5)} layout="none">
          <Audio src={staticFile(c.file)} volume={c.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
