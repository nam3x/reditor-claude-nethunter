import React, { useMemo } from 'react';
import * as THREE from 'three';
import { G, INK, Inked, toon } from './toon';

/**
 * Tokoh stickman Cetakinds: kepala bulat putih besar + wajah di CanvasTexture (equirect, depan di u=0,25),
 * badan kapsul berwarna, celana setengah bola, kaki-tangan tongkat hitam tipis, bayangan bulat.
 * Ekspresi: neutral happy smug shock scared worried confused squint. Atribut: hood, navycap, phone.
 */
export type Expr = 'neutral' | 'happy' | 'smug' | 'shock' | 'scared' | 'worried' | 'confused' | 'squint' | 'angry';
export type Pose = 'idle' | 'wave' | 'point' | 'swim' | 'phone' | 'cheer';

const faceCache = new Map<string, THREE.CanvasTexture>();
function faceTex(expr: Expr, talk: boolean, sweat: boolean) {
  const key = `${expr}|${talk}|${sweat}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fbf8f1'; x.fillRect(0, 0, 1024, 512);
  const cx = 256, cy = 256; // depan kepala
  x.strokeStyle = INK; x.fillStyle = INK; x.lineCap = 'round'; x.lineWidth = 10;
  const eye = (ex: number, kind: string) => {
    x.beginPath();
    if (kind === 'O') { x.lineWidth = 9; x.arc(ex, cy - 10, 22, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.arc(ex, cy - 10, 8, 0, Math.PI * 2); x.fill(); }
    else if (kind === '-') { x.lineWidth = 10; x.moveTo(ex - 18, cy - 10); x.lineTo(ex + 18, cy - 10); x.stroke(); }
    else if (kind === '^') { x.lineWidth = 9; x.moveTo(ex - 18, cy - 4); x.quadraticCurveTo(ex, cy - 30, ex + 18, cy - 4); x.stroke(); }
    else if (kind === '>') { x.lineWidth = 9; x.moveTo(ex - 16, cy - 24); x.lineTo(ex + 14, cy - 10); x.lineTo(ex - 16, cy + 4); x.stroke(); }
    else { x.arc(ex, cy - 10, 13, 0, Math.PI * 2); x.fill(); }
  };
  const brow = (ex: number, tilt: number, dy = 0) => { x.lineWidth = 8; x.beginPath(); x.moveTo(ex - 22, cy - 52 + dy - tilt); x.lineTo(ex + 22, cy - 52 + dy + tilt); x.stroke(); };
  const L = cx - 50, R = cx + 50;
  const E: Record<Expr, () => void> = {
    neutral: () => { eye(L, '.'); eye(R, '.'); brow(L, 0); brow(R, 0); },
    happy: () => { eye(L, '^'); eye(R, '^'); brow(L, -3, -6); brow(R, 3, -6); },
    smug: () => { eye(L, '-'); eye(R, '.'); brow(L, 4); brow(R, -8, -8); },
    shock: () => { eye(L, 'O'); eye(R, 'O'); brow(L, -6, -14); brow(R, 6, -14); },
    scared: () => { eye(L, 'O'); eye(R, 'O'); brow(L, 8, -10); brow(R, -8, -10); },
    worried: () => { eye(L, '.'); eye(R, '.'); brow(L, 8, -4); brow(R, -8, -4); },
    confused: () => { eye(L, '.'); eye(R, 'O'); brow(L, 6); brow(R, -2, -16); },
    squint: () => { eye(L, '-'); eye(R, '-'); brow(L, -6); brow(R, 6); },
    angry: () => { eye(L, '>'); eye(R, '.'); brow(L, -10, 4); brow(R, 10, 4); },
  };
  E[expr]();
  // mulut
  x.lineWidth = 9; x.beginPath();
  const my = cy + 50;
  if (talk) { x.ellipse(cx, my, 22, 16, 0, 0, Math.PI * 2); x.fill(); }
  else if (expr === 'happy') { x.moveTo(cx - 34, my - 6); x.quadraticCurveTo(cx, my + 34, cx + 34, my - 6); x.stroke(); }
  else if (expr === 'smug') { x.moveTo(cx - 26, my + 4); x.quadraticCurveTo(cx + 10, my + 16, cx + 30, my - 8); x.stroke(); }
  else if (expr === 'shock' || expr === 'scared') { x.ellipse(cx, my + 4, 16, 22, 0, 0, Math.PI * 2); x.fill(); }
  else if (expr === 'worried' || expr === 'angry') { x.moveTo(cx - 26, my + 10); x.quadraticCurveTo(cx, my - 12, cx + 26, my + 10); x.stroke(); }
  else if (expr === 'confused') { x.moveTo(cx - 24, my + 4); x.lineTo(cx - 6, my - 4); x.lineTo(cx + 10, my + 6); x.lineTo(cx + 26, my - 2); x.stroke(); }
  else { x.moveTo(cx - 22, my); x.lineTo(cx + 22, my); x.stroke(); }
  // pipi
  x.fillStyle = 'rgba(240,120,120,0.35)';
  x.beginPath(); x.ellipse(L - 18, cy + 30, 22, 12, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(R + 18, cy + 30, 22, 12, 0, 0, Math.PI * 2); x.fill();
  if (sweat) { x.fillStyle = '#6EC6FF'; x.beginPath(); x.moveTo(R + 70, cy - 60); x.quadraticCurveTo(R + 92, cy - 20, R + 70, cy - 14); x.quadraticCurveTo(R + 48, cy - 20, R + 70, cy - 60); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  faceCache.set(key, t);
  return t;
}

const Limb: React.FC<{ from: [number, number, number]; to: [number, number, number]; r?: number }> = ({ from, to, r = 0.045 }) => {
  const { pos, quat, len } = useMemo(() => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const d = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return { pos: a.clone().add(b).multiplyScalar(0.5), quat: q, len: d.length() };
  }, [from.join(','), to.join(',')]);
  return (
    <group position={pos} quaternion={quat}>
      <mesh geometry={G.cyl} scale={[r, len, r]} material={toon(INK)} />
    </group>
  );
};

export const Stickman: React.FC<{
  frame: number; position?: [number, number, number]; rotY?: number; tiltX?: number; color?: string;
  expr?: Expr; talk?: boolean; sweat?: boolean; pose?: Pose; hat?: 'hood' | 'navycap' | null; shadow?: boolean; scale?: number;
}> = ({ frame, position = [0, 0, 0], rotY = 0, tiltX = 0, color = '#F08A24', expr = 'neutral', talk = false, sweat = false, pose = 'idle', hat = null, shadow = true, scale = 1 }) => {
  const breath = Math.sin(frame / 14) * 0.02;
  const headTilt = Math.sin(frame / 37) * 0.06;
  const swing = Math.sin(frame / 5);
  const tex = faceTex(expr, talk && Math.floor(frame / 4) % 2 === 0, sweat);
  const headMat = useMemo(() => new THREE.MeshToonMaterial({ map: tex, gradientMap: (toon('#fff') as any).gradientMap }), [tex]);
  // titik sendi (relatif telapak kaki)
  const sh = 1.12 + breath, hip = 0.62;
  let lHand: [number, number, number] = [-0.42, 0.72, 0.05];
  let rHand: [number, number, number] = [0.42, 0.72, 0.05];
  let lFoot: [number, number, number] = [-0.16, 0, 0];
  let rFoot: [number, number, number] = [0.16, 0, 0];
  if (pose === 'wave') rHand = [0.5, 1.62 + Math.sin(frame / 4) * 0.05, 0.05 + swing * 0.1];
  if (pose === 'point') rHand = [0.78, 1.22, 0.25];
  if (pose === 'cheer') { lHand = [-0.5, 1.7, 0]; rHand = [0.5, 1.7, 0]; }
  if (pose === 'phone') rHand = [0.5, 1.3, 0.3];
  if (pose === 'swim') { lHand = [-0.75, 1.1 + swing * 0.25, 0.1]; rHand = [0.75, 1.1 - swing * 0.25, 0.1]; lFoot = [-0.2, 0.05 + swing * 0.12, -0.15]; rFoot = [0.2, 0.05 - swing * 0.12, -0.15]; }
  return (
    <group position={position} rotation={[tiltX, rotY, 0]} scale={scale}>
      {/* kepala */}
      <group position={[0, 1.62 + breath, 0]} rotation={[0, 0, headTilt]}>
        <mesh geometry={G.sphere} scale={0.55} material={headMat} />
        <Inked geo={G.sphere} color="#fbf8f1" scale={0.55} thick={0.03} noInk={false} opacity={0} />
      </group>
      {hat === 'hood' ? <Inked geo={G.halfSphere} color="#2B2D42" position={[0, 1.74 + breath, -0.04]} rotation={[Math.PI, 0, 0]} scale={[0.62, 0.62, 0.62]} /> : null}
      {hat === 'navycap' ? (
        <group position={[0, 2.02 + breath, 0]}>
          <Inked geo={G.cyl} color="#1D3A5F" scale={[0.42, 0.18, 0.42]} />
          <Inked geo={G.box} color="#1D3A5F" position={[0, -0.06, 0.38]} scale={[0.5, 0.04, 0.28]} />
        </group>
      ) : null}
      {/* badan & celana */}
      <Inked geo={G.capsule} color={color} position={[0, 0.92 + breath, 0]} scale={[0.27, 0.22, 0.22]} />
      <Inked geo={G.halfSphere} color="#2E4A7A" position={[0, hip, 0]} scale={[0.27, 0.2, 0.22]} />
      {/* tangan & kaki */}
      <Limb from={[-0.24, sh - 0.1, 0]} to={lHand} />
      <Limb from={[0.24, sh - 0.1, 0]} to={rHand} />
      <Limb from={[-0.12, hip - 0.04, 0]} to={lFoot} />
      <Limb from={[0.12, hip - 0.04, 0]} to={rFoot} />
      {pose === 'phone' ? <Inked geo={G.box} color="#0F172A" position={[rHand[0], rHand[1] + 0.12, rHand[2]]} rotation={[-0.4, 0, 0]} scale={[0.16, 0.28, 0.03]} emissive="#1E3A8A" /> : null}
      {shadow ? <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} scale={[0.45, 0.45, 1]}><circleGeometry args={[1, 24]} /><meshBasicMaterial color="#000" transparent opacity={0.22} /></mesh> : null}
    </group>
  );
};
