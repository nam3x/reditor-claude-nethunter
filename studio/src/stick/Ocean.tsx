import React, { useMemo } from 'react';
import * as THREE from 'three';
import { G, INK, Inked, toon, hull, inkMat } from './toon';

/**
 * Detail dunia laut (preset Stick-figure Cetakinds): laut berombak + buih, gunung es retak, langit, awan, camar,
 * berkas cahaya bawah air, gelembung, ikan, salju laut, dasar laut berbatu + rumput laut.
 * Semua prosedural (tanpa aset), deterministik per frame agar render ulang konsisten.
 */
type V3 = [number, number, number];

/* -------------------------------------------------- laut (ShaderMaterial, gelombang di vertex shader) */
const oceanGeo = new THREE.PlaneGeometry(260, 260, 160, 160);
oceanGeo.rotateX(-Math.PI / 2);
const oceanMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 }, uDeep: { value: new THREE.Color('#1B6FB8') }, uShallow: { value: new THREE.Color('#4FB6EC') },
    uFoam: { value: new THREE.Color('#F2FBFF') }, uOpacity: { value: 0.92 }, uBelow: { value: 0 },
  },
  transparent: true, side: THREE.DoubleSide, depthWrite: true,
  vertexShader: /* glsl */`
    uniform float uTime; varying float vH; varying vec3 vW; varying float vDist;
    float wave(vec2 p){ return sin(p.x*0.35+uTime*1.3)*0.22 + sin(p.y*0.42-uTime*1.1)*0.18 + sin((p.x+p.y)*0.9+uTime*2.1)*0.06; }
    void main(){
      vec3 p = position; float h = wave(p.xz); p.y += h; vH = h;
      vec4 w = modelMatrix * vec4(p,1.0); vW = w.xyz;
      vec4 mv = viewMatrix * w; vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFoam; uniform float uOpacity; uniform float uBelow;
    varying float vH; varying vec3 vW; varying float vDist;
    void main(){
      float t = smoothstep(-0.3, 0.35, vH);
      // toon 3 tingkat
      float band = t < 0.33 ? 0.0 : (t < 0.7 ? 0.5 : 1.0);
      vec3 c = mix(uDeep, uShallow, band);
      // buih di puncak ombak + cincin buih di sekitar gunung es (r ≈ 2.4)
      float r = length(vW.xz);
      float ring = smoothstep(0.55, 0.0, abs(r - 2.55 - 0.15*sin(vW.x*3.0)));
      float crest = step(0.36, vH);
      c = mix(c, uFoam, max(ring*0.95, crest*0.85));
      // kabut jauh ke arah langit
      float fogT = smoothstep(40.0, 120.0, vDist);
      c = mix(c, vec3(0.62,0.84,0.97), fogT*(1.0-uBelow));
      float a = mix(uOpacity, 0.55, uBelow);
      gl_FragColor = vec4(c, a);
    }`,
});

export const Ocean: React.FC<{ frame: number; below: boolean; visible?: boolean }> = ({ frame, below, visible = true }) => {
  oceanMat.uniforms.uTime.value = frame / 30;
  oceanMat.uniforms.uBelow.value = below ? 1 : 0;
  return <mesh geometry={oceanGeo} material={oceanMat} visible={visible} renderOrder={2} />;
};

/* -------------------------------------------------- gunung es retak (vertex dijitter deterministik) */
function hash(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function craggy(rt: number, rb: number, h: number, seg: number, amp: number, seed: number) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 5, false);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const k = 1 + (hash(Math.round(x * 10), Math.round(y * 10), seed) - 0.5) * amp;
    p.setXYZ(i, x * k, y + (hash(seed, Math.round(x * 7), Math.round(z * 7)) - 0.5) * amp * 0.6, z * k);
  }
  const ni = g.toNonIndexed();
  ni.computeVertexNormals();
  return ni;
}
export const ICE = {
  tip: craggy(0.95, 2.3, 3.2, 9, 0.28, 1),
  u1: craggy(2.3, 7.2, 6, 11, 0.22, 2),
  u2: craggy(7.2, 6.2, 10, 12, 0.18, 3),
  u3: craggy(6.2, 1.2, 6.5, 11, 0.24, 4),
  chunk: craggy(0.5, 0.7, 0.5, 6, 0.4, 5),
};
const iceMat = (c: string) => toon(c); // geometri non-indexed -> normal per muka (tampak berfaset)
const ICE_MATS = { tip: iceMat('#F4FBFF'), u1: iceMat('#C6EBFB'), u2: iceMat('#8FCFEC'), u3: iceMat('#5FA9CF'), chunk: iceMat('#EAF7FF') };

export const Iceberg: React.FC<{ frame: number }> = ({ frame }) => {
  const bob = Math.sin(frame / 45) * 0.05;
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, th: number) => (
    <group position={[0, y, 0]}>
      <mesh geometry={geo} material={mat} />
      <mesh geometry={hull(geo)} material={inkMat(th)} />
    </group>
  );
  return (
    <group position={[0, bob, 0]}>
      {part(ICE.tip, ICE_MATS.tip, 1.4, 0.04)}
      {part(ICE.u1, ICE_MATS.u1, -3, 0.05)}
      {part(ICE.u2, ICE_MATS.u2, -11, 0.05)}
      {part(ICE.u3, ICE_MATS.u3, -19.2, 0.05)}
      {/* bongkahan es kecil mengapung */}
      {[[4.2, 0.1, 2.5, 0.9], [-4.8, 0.1, 1.2, 1.2], [3.1, 0.1, -4.4, 0.7], [-2.6, 0.1, 4.6, 0.6]].map(([x, y, z, sc], i) => (
        <group key={i} position={[x, y + Math.sin(frame / 25 + i) * 0.08 - bob, z]} rotation={[0, i, Math.sin(frame / 30 + i) * 0.06]} scale={sc}>
          {part(ICE.chunk, ICE_MATS.chunk, 0, 0.03)}
        </group>
      ))}
    </group>
  );
};

/* -------------------------------------------------- langit: matahari, awan kotak, camar */
export const Sky: React.FC<{ frame: number; dusk?: boolean }> = ({ frame, dusk }) => {
  const clouds: [number, number, number, number][] = [[-16, 21, -42, 2.4], [12, 24, -48, 3], [28, 19, -40, 2], [-30, 23, -52, 3.2], [2, 27, -58, 3.6]];
  return (
    <group>
      <mesh position={[18, 22, -60]}><circleGeometry args={[4.5, 32]} /><meshBasicMaterial color={dusk ? '#FFB36B' : '#FFF4B8'} fog={false} /></mesh>
      <mesh position={[18, 22, -60.1]}><circleGeometry args={[7, 32]} /><meshBasicMaterial color={dusk ? '#FF8C5A' : '#FFFFFF'} transparent opacity={0.35} fog={false} /></mesh>
      {clouds.map(([x, y, z, s], i) => (
        <group key={i} position={[x + ((frame * 0.01 * (1 + i * 0.2)) % 20) - 10, y, z]} scale={s}>
          {[[0, 0, 0, 1.2], [1, 0.25, 0.1, 0.9], [-1, 0.15, -0.1, 0.85], [0.4, 0.7, 0, 0.8]].map(([cx, cy, cz, cs], k) => (
            <Inked key={k} geo={G.box} color="#FFFFFF" position={[cx, cy, cz]} scale={[cs * 1.4, cs * 0.8, cs]} thick={0.04} />
          ))}
        </group>
      ))}
      {[0, 1, 2].map((i) => {
        const x = -10 + ((frame * 0.05 + i * 7) % 30), y = 9 + i * 1.3 + Math.sin(frame / 10 + i) * 0.3;
        const flap = Math.sin(frame / 3 + i) * 0.5;
        return (
          <group key={i} position={[x, y, -12 - i * 3]}>
            <mesh rotation={[0, 0, 0.35 + flap]} position={[-0.32, 0, 0]}><boxGeometry args={[0.7, 0.07, 0.07]} /><meshBasicMaterial color={INK} /></mesh>
            <mesh rotation={[0, 0, -0.35 - flap]} position={[0.32, 0, 0]}><boxGeometry args={[0.7, 0.07, 0.07]} /><meshBasicMaterial color={INK} /></mesh>
          </group>
        );
      })}
    </group>
  );
};

/* -------------------------------------------------- bawah air: berkas cahaya, gelembung, ikan, salju laut */
const rayGeo = new THREE.ConeGeometry(1.4, 22, 8, 1, true);
export const GodRays: React.FC<{ frame: number }> = ({ frame }) => (
  <group>
    {[[-6, 4], [3, 6], [9, -2], [-2, -6], [12, 5]].map(([x, z], i) => (
      <mesh key={i} geometry={rayGeo} position={[x + Math.sin(frame / 50 + i) * 0.6, -10, z]} rotation={[0, 0, 0.12 * Math.sin(frame / 70 + i)]}>
        <meshBasicMaterial color="#BFE9FF" transparent opacity={0.07 + 0.03 * Math.sin(frame / 20 + i)} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
      </mesh>
    ))}
  </group>
);

export const Bubbles: React.FC<{ frame: number; around: V3; n?: number; spread?: number }> = ({ frame, around, n = 26, spread = 2.4 }) => {
  const items = useMemo(() => Array.from({ length: n }, (_, i) => ({
    x: (hash(i, 1, 9) - 0.5) * spread * 2, z: (hash(i, 2, 9) - 0.5) * spread, sp: 0.02 + hash(i, 3, 9) * 0.03,
    r: 0.04 + hash(i, 4, 9) * 0.08, off: hash(i, 5, 9) * 6,
  })), [n, spread]);
  return (
    <group position={around}>
      {items.map((b, i) => {
        const y = ((frame * b.sp + b.off) % 6) - 1;
        return (
          <mesh key={i} position={[b.x + Math.sin(frame / 9 + i) * 0.08, y, b.z]} scale={b.r}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshBasicMaterial color="#E6F7FF" transparent opacity={0.55} />
          </mesh>
        );
      })}
    </group>
  );
};

const Fish: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <Inked geo={G.sphere} color={color} scale={[0.45, 0.22, 0.14]} thick={0.02} />
    <Inked geo={G.cone} color={color} position={[-0.5, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.18, 0.25, 0.06]} thick={0.02} />
    <mesh position={[0.3, 0.05, 0.12]} scale={0.035}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color={INK} /></mesh>
  </group>
);
export const School: React.FC<{ frame: number; y: number; z?: number; color?: string; dir?: 1 | -1 }> = ({ frame, y, z = 1, color = '#FFB347', dir = 1 }) => (
  <group>
    {Array.from({ length: 6 }, (_, i) => {
      const x = ((frame * 0.04 * dir + i * 1.3) % 26) - 13;
      return (
        <group key={i} position={[x * dir + 6, y + Math.sin(frame / 12 + i) * 0.25 + (i % 3) * 0.5, z + (i % 2) * 0.8]} rotation={[0, dir > 0 ? 0 : Math.PI, Math.sin(frame / 6 + i) * 0.1]}>
          <Fish color={color} />
        </group>
      );
    })}
  </group>
);

export const MarineSnow: React.FC<{ frame: number; center: V3; n?: number }> = ({ frame, center, n = 60 }) => {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = (hash(i, 7, 1) - 0.5) * 16; arr[i * 3 + 1] = (hash(i, 8, 1) - 0.5) * 10; arr[i * 3 + 2] = (hash(i, 9, 1) - 0.5) * 10; }
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, [n]);
  return (
    <points geometry={geo} position={[center[0], center[1] - ((frame * 0.01) % 2), center[2]]}>
      <pointsMaterial color="#D9E8FF" size={0.09} transparent opacity={0.7} sizeAttenuation />
    </points>
  );
};

/* -------------------------------------------------- dasar laut: batu, rumput laut, cahaya merah */
const rockGeo = new THREE.IcosahedronGeometry(1, 0);
export const SeaFloor: React.FC<{ frame: number }> = ({ frame }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -24, 0]}><planeGeometry args={[140, 140]} /><meshToonMaterial color="#1A0F1E" /></mesh>
    {[[-5, -3, 1.4], [6.5, -1.5, 1.1], [-2.2, 3.2, 0.8], [8.5, 3.4, 1.6], [-8, 2, 1.2], [1.5, -5, 1.8]].map(([x, z, s], i) => (
      <Inked key={i} geo={rockGeo} color="#3A2F45" position={[x, -24 + s * 0.4, z]} rotation={[i, i * 2, 0]} scale={[s, s * 0.7, s]} thick={0.04} />
    ))}
    {Array.from({ length: 14 }, (_, i) => {
      const x = -9 + (i * 1.37) % 18, z = -4 + ((i * 2.11) % 8);
      const sway = Math.sin(frame / 18 + i) * 0.18;
      return (
        <group key={i} position={[x, -24, z]} rotation={[0, 0, sway]}>
          <mesh position={[0, 0.7, 0]} scale={[0.06, 1.4 + (i % 3) * 0.4, 0.06]}><cylinderGeometry args={[1, 1, 1, 6]} /><meshToonMaterial color={i % 2 ? '#1F6F4A' : '#2E8B57'} /></mesh>
        </group>
      );
    })}
  </group>
);
