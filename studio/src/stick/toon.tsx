import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Bahan bersama preset Stick-figure Cetakinds: shading toon 3 tingkat + garis tinta (inverted hull). */
export const INK = '#1e1a22';

let grad: THREE.DataTexture | null = null;
export function gradientMap() {
  if (grad) return grad;
  const d = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  grad = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  grad.minFilter = THREE.NearestFilter;
  grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  return grad;
}

const toonCache = new Map<string, THREE.MeshToonMaterial>();
export function toon(color: string, opts: { emissive?: string; opacity?: number } = {}) {
  const key = `${color}|${opts.emissive ?? ''}|${opts.opacity ?? 1}`;
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: gradientMap() });
    if (opts.emissive) m.emissive = new THREE.Color(opts.emissive);
    if (opts.opacity !== undefined && opts.opacity < 1) { m.transparent = true; m.opacity = opts.opacity; }
    toonCache.set(key, m);
  }
  return m;
}

const inkCache = new Map<number, THREE.MeshBasicMaterial>();
/** Material garis tinta: sisi belakang, verteks didorong sepanjang normal. */
export function inkMat(thick = 0.025) {
  let m = inkCache.get(thick);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normal * ${thick.toFixed(4)};`);
    };
    m.customProgramCacheKey = () => `ink${thick}`;
    inkCache.set(thick, m);
  }
  return m;
}

const hullCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** Geometri hull untuk garis tinta (uv/normal dihapus, verteks digabung agar sudut kotak tidak bolong). */
export function hull(g: THREE.BufferGeometry) {
  let h = hullCache.get(g);
  if (!h) {
    const c = g.clone();
    c.deleteAttribute('uv');
    c.deleteAttribute('normal');
    h = mergeVertices(c);
    h.computeVertexNormals();
    hullCache.set(g, h);
  }
  return h;
}

/** Mesh toon + garis tinta. */
export const Inked: React.FC<{
  geo: THREE.BufferGeometry; color: string; position?: [number, number, number]; rotation?: [number, number, number];
  scale?: number | [number, number, number]; thick?: number; emissive?: string; opacity?: number; noInk?: boolean;
}> = ({ geo, color, position, rotation, scale, thick = 0.025, emissive, opacity, noInk }) => (
  <group position={position} rotation={rotation} scale={scale as any}>
    <mesh geometry={geo} material={toon(color, { emissive, opacity })} />
    {noInk ? null : <mesh geometry={hull(geo)} material={inkMat(thick)} />}
  </group>
);

/* geometri dibuat sekali */
export const G = {
  sphere: new THREE.SphereGeometry(1, 28, 18),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  capsule: new THREE.CapsuleGeometry(1, 1, 6, 14),
  halfSphere: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  cone: new THREE.ConeGeometry(1, 1, 7),
  ice: new THREE.IcosahedronGeometry(1, 1),
  torus: new THREE.TorusGeometry(1, 0.12, 8, 24),
};
