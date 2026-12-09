import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { OffthreadVideo, interpolate, staticFile } from 'remotion';
import { Kinetik, type Ctx } from '../bersama';
import { acak, clamp, pegas } from '../gerak';

/**
 * Dunia "3D": (1) kota isometrik low-poly serba putih dengan mobil & pejalan kaki berwarna yang bergerak
 * (three.js, kamera ortografis), dan (2) klip video pengguna (mis. klip karakter 3D buatan generator video AI)
 * sebagai adegan penuh layar dengan zoom halus. Karakter 3D ala film animasi tidak dibuat kode di HP;
 * yang realistis adalah memakai klip pengguna sebagai bahan.
 */

const BLOK = 10;
const JALAN = 4;
const N = 7;
const PANJANG = N * (BLOK + JALAN);
const WARNA_MOBIL = ['#f5c242', '#ef6f8f', '#2d3557', '#4fa3c7', '#e9edf2', '#3cb59a'];

type Gedung = { x: number; z: number; w: number; d: number; h: number; atap: boolean; aksen?: string };

function kota(seed: number) {
  const g: Gedung[] = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const bx = i * (BLOK + JALAN) - PANJANG / 2 + JALAN / 2;
      const bz = j * (BLOK + JALAN) - PANJANG / 2 + JALAN / 2;
      const isi = 1 + Math.floor(acak(seed + i * 17 + j) * 3);
      for (let k = 0; k < isi; k++) {
        const r = (s: number) => acak(seed + i * 101 + j * 37 + k * 11 + s);
        const w = isi === 1 ? BLOK - 1 : (BLOK - 1.5) / (k === 0 ? 1.6 : 2.2);
        const d = isi === 1 ? BLOK - 1 : BLOK - 1.5 - r(2) * 3;
        g.push({
          x: bx + (isi === 1 ? BLOK / 2 : 0.8 + w / 2 + k * (BLOK / isi)),
          z: bz + (isi === 1 ? BLOK / 2 : 0.8 + d / 2),
          w: Math.min(w, BLOK - 1), d, h: 2.5 + r(3) * (r(4) > 0.8 ? 14 : 6), atap: r(5) > 0.4,
          aksen: r(6) > 0.82 ? ['#ff6f9a', '#3e7bfa', '#f5c242', '#7fcf9a'][Math.floor(r(7) * 4)] : undefined,
        });
      }
    }
  }
  return g;
}

const Kamera: React.FC<{ t: number; zoom: number; sudut: number }> = ({ t, zoom, sudut }) => {
  const { camera } = useThree();
  const cam = camera as THREE.OrthographicCamera;
  const a = ((sudut + t * 0.6) * Math.PI) / 180;
  const pan = Math.sin(t / 90) * 6;
  cam.position.set(Math.cos(a) * 80 + pan, 70, Math.sin(a) * 80);
  cam.lookAt(pan, 0, 0);
  cam.zoom = zoom;
  cam.updateProjectionMatrix();
  return null;
};

const Mobil: React.FC<{ pos: [number, number, number]; rotY: number; warna: string }> = ({ pos, rotY, warna }) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <mesh position={[0, 0.55, 0]} castShadow><boxGeometry args={[2.4, 0.8, 1.2]} /><meshStandardMaterial color={warna} roughness={0.6} /></mesh>
    <mesh position={[-0.15, 1.1, 0]} castShadow><boxGeometry args={[1.3, 0.55, 1.05]} /><meshStandardMaterial color={warna} roughness={0.6} /></mesh>
    <mesh position={[-0.15, 1.1, 0]}><boxGeometry args={[1.32, 0.38, 1.07]} /><meshStandardMaterial color="#2a3340" roughness={0.3} /></mesh>
  </group>
);

const Dunia: React.FC<{ t: number; seed: number; kecepatan: number }> = ({ t, seed, kecepatan }) => {
  const gedung = useMemo(() => kota(seed), [seed]);
  const mobil = useMemo(() => Array.from({ length: 26 }, (_, i) => ({
    jalur: Math.floor(acak(seed + i * 3) * (N + 1)), sb: acak(seed + i * 5) > 0.5 ? 'x' : 'z', off: acak(seed + i * 7) * PANJANG,
    v: (0.12 + acak(seed + i * 9) * 0.12) * (acak(seed + i) > 0.5 ? 1 : -1), warna: WARNA_MOBIL[i % WARNA_MOBIL.length],
  })), [seed]);
  const orang = useMemo(() => Array.from({ length: 60 }, (_, i) => ({
    x: (acak(seed + i * 13) - 0.5) * PANJANG, z: (acak(seed + i * 19) - 0.5) * PANJANG, v: (acak(seed + i) - 0.5) * 0.08,
    warna: ['#e55b5b', '#3c9d6b', '#2f6fd6', '#f2a73b', '#7a4bd1'][i % 5],
  })), [seed]);
  const garisJalan = (k: number) => k * (BLOK + JALAN) - PANJANG / 2;
  return (
    <>
      <ambientLight intensity={0.42} />
      <hemisphereLight args={['#ffffff', '#b9c2cf', 0.45]} />
      <directionalLight position={[45, 80, 20]} intensity={1.5} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024}
        shadow-camera-left={-60} shadow-camera-right={60} shadow-camera-top={60} shadow-camera-bottom={-60} shadow-bias={-0.0008} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[PANJANG * 2, PANJANG * 2]} /><meshStandardMaterial color="#e3e5e8" /></mesh>
      {Array.from({ length: N + 1 }, (_, k) => (
        <React.Fragment key={k}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[garisJalan(k), 0.02, 0]} receiveShadow><planeGeometry args={[JALAN, PANJANG * 2]} /><meshStandardMaterial color="#d2d5da" /></mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, garisJalan(k)]} receiveShadow><planeGeometry args={[PANJANG * 2, JALAN]} /><meshStandardMaterial color="#d2d5da" /></mesh>
        </React.Fragment>
      ))}
      {gedung.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]}>
          <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow><boxGeometry args={[b.w, b.h, b.d]} /><meshStandardMaterial color="#f4f5f7" roughness={0.95} /></mesh>
          {b.atap && <mesh position={[b.w * 0.15, b.h + 0.5, -b.d * 0.1]} castShadow><boxGeometry args={[b.w * 0.35, 1, b.d * 0.35]} /><meshStandardMaterial color="#e8eaee" /></mesh>}
          {b.aksen && <mesh position={[0, 1.6, b.d / 2 + 0.06]}><boxGeometry args={[b.w * 0.8, 0.5, 0.1]} /><meshStandardMaterial color={b.aksen} /></mesh>}
          {Array.from({ length: Math.max(1, Math.floor(b.h / 2.2)) }, (_, r) => (
            <mesh key={r} position={[0, 1.2 + r * 2.2, b.d / 2 + 0.03]}><boxGeometry args={[b.w * 0.82, 0.45, 0.05]} /><meshStandardMaterial color="#dfe3ea" /></mesh>
          ))}
        </group>
      ))}
      {mobil.map((m, i) => {
        const p = ((m.off + t * m.v * kecepatan * 4) % PANJANG + PANJANG) % PANJANG - PANJANG / 2;
        const g = garisJalan(m.jalur) + (m.v > 0 ? -0.9 : 0.9);
        const pos: [number, number, number] = m.sb === 'x' ? [p, 0, g] : [g, 0, p];
        const rot = m.sb === 'x' ? (m.v > 0 ? 0 : Math.PI) : (m.v > 0 ? -Math.PI / 2 : Math.PI / 2);
        return <Mobil key={i} pos={pos} rotY={rot} warna={m.warna} />;
      })}
      {orang.map((o, i) => {
        const x = o.x + Math.sin(t / 40 + i) * 1.5;
        const z = o.z + t * o.v;
        return <mesh key={i} position={[x, 0.55, ((z + PANJANG / 2) % PANJANG + PANJANG) % PANJANG - PANJANG / 2]} castShadow><capsuleGeometry args={[0.22, 0.6, 2, 6]} /><meshStandardMaterial color={o.warna} /></mesh>;
      })}
    </>
  );
};

export const AdeganKota: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, u, W, H, F } = c;
  const lokal = F - a.mulai;
  const zoom = interpolate(lokal, [0, a.selesai - a.mulai], [24, 29], clamp) * (W / 1080);
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#e9ebee' }}>
      <ThreeCanvas width={W} height={H} orthographic camera={{ position: [80, 70, 80], zoom, near: 0.1, far: 500 }} shadows flat gl={{ antialias: true }} dpr={1}>
        <Kamera t={lokal} zoom={zoom} sudut={a.kota?.sudut ?? 45} />
        <Dunia t={F} seed={a.kota?.seed ?? 7} kecepatan={a.kota?.kecepatan ?? 1} />
      </ThreeCanvas>
      {a.layar.length > 0 && (
        <div style={{ position: 'absolute', left: W * 0.07, right: W * 0.07, top: H * 0.07, display: 'flex', justifyContent: 'center' }}>
          <div style={{ background: 'rgba(255,255,255,0.88)', borderRadius: 30 * u, padding: `${22 * u}px ${32 * u}px`, boxShadow: '0 20px 40px rgba(0,0,0,0.12)',
            transform: `scale(${pegas(F, a.layar[0].f0 - 3, c.g.tempo)})` }}>
            <Kinetik c={c} kata={a.layar} ukuran={70 * u} rata="center" warna="#1b1f27" font="Inter Tight" />
          </div>
        </div>
      )}
    </div>
  );
};

/** Klip video pengguna penuh layar (cover), zoom pelan, judul di atas bila ada layar. */
export const AdeganKlip: React.FC<{ c: Ctx }> = ({ c }) => {
  const { a, u, W, H, F } = c;
  const lokal = F - a.mulai;
  const zoom = interpolate(lokal, [0, a.selesai - a.mulai], [1.0, 1.08], clamp);
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#000', overflow: 'hidden' }}>
      {a.klip && (
        <OffthreadVideo src={staticFile(a.klip)} muted startFrom={Math.round((a.klipMulai ?? 0) * 30)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})` }} />
      )}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, transparent 25%, transparent 60%, rgba(0,0,0,0.45) 100%)' }} />
      {a.layar.length > 0 && (
        <div style={{ position: 'absolute', left: W * 0.07, right: W * 0.07, top: H * 0.08, display: 'flex', justifyContent: 'center' }}>
          <Kinetik c={c} kata={a.layar} ukuran={84 * u} rata="center" warna="#ffffff" />
        </div>
      )}
    </div>
  );
};
