// STICKMAN CETAKINDS — gaya stickman 3D baku channel Cetakinds, DIKUNCI dari proyek k3-10 (2026-12-03).
// Jangan ubah tampilan tokoh di sini per proyek; adegan baru cukup memakai helper ini di shots.js.
// Kunci gaya (lihat referensi/stickman-cetakinds.md):
//  - tokoh: makeStick (stick3d.js) garis tinta #221c22, kepala bulat, wajah ekspresif; pekerja = worker() rompi + reflektif + helm
//  - palet: kuning #FFD23A / #F2C230, merah #FF4A3A (bahaya), hijau #3DDC84 (aman), oranye #F08A24, hitam #111111
//  - langit gradien biru siang, tanah pasir, bayangan lembut; bloom tipis, DOF hanya di close-up
//  - gerak: kamera sinematik pelan, slow-mo di momen celaka, lalu "ulang" versi aman (cincin hijau)
//  - kartun: tanpa darah/luka; celaka = kilat (bolt), bintang pusing (dizzy), debu (dust), wajah kaget
//  - komposisi 9:16: teks Remotion di sepertiga atas, subjek 3D di tengah-bawah (y layar ~700-1500 px)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { glowSprite, sparks } from './props.js';
import { lerp, easeOut, easeIn, easeInOut, range, clamp, smooth, V, cam, place, shake, ikArm, aimNegY } from './anim.js';
import { makeStick, POSE, ink, clothMat } from './stick3d.js';
import { rng } from './textures.js';

export const PALET = { kuning: 0xffd23a, helm: 0xf2c230, bahaya: 0xff4a3a, aman: 0x3ddc84, oranye: 0xf08a24, tinta: 0x111111 };
export const MAT = {};
export function mats() {
  if (MAT.sand) return MAT;
  MAT.sand = new THREE.MeshStandardMaterial({ color: 0xc9a77c, roughness: 0.95 });
  MAT.conc = new THREE.MeshStandardMaterial({ color: 0xb9b6b0, roughness: 0.9 });
  MAT.concDark = new THREE.MeshStandardMaterial({ color: 0x8f8c87, roughness: 0.9 });
  MAT.pipe = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.8, roughness: 0.35 });
  MAT.plank = new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.8 });
  MAT.brick = new THREE.MeshStandardMaterial({ color: 0xb4532f, roughness: 0.85 });
  MAT.yellow = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.5 });
  MAT.orange = new THREE.MeshStandardMaterial({ color: 0xf06a1c, roughness: 0.55 });
  MAT.white = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 });
  MAT.wood = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.85 });
  MAT.wire = new THREE.MeshStandardMaterial({ color: 0x1e1e22, roughness: 0.6 });
  MAT.alu = new THREE.MeshStandardMaterial({ color: 0xd4d8dc, metalness: 0.85, roughness: 0.3 });
  MAT.box = new THREE.MeshStandardMaterial({ color: 0xc08d55, roughness: 0.9 });
  MAT.tape = new THREE.MeshStandardMaterial({ color: 0xd9b27a, roughness: 0.6 });
  MAT.refl = new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.25, metalness: 0.3, emissive: 0x666a70, emissiveIntensity: 0.6 });
  MAT.strap = new THREE.MeshStandardMaterial({ color: 0x2d2f36, roughness: 0.7 });
  return MAT;
}
export const box = (w, h, d, m, r = 0) => {
  const g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
};
export const cyl = (r, h, m, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.castShadow = o.receiveShadow = true; return o; };

// ---------------------------------------------------------------- lokasi proyek
export function site(scene, { dark = 0, crane = true } = {}) {
  const M = mats();
  const u = scene.userData.sky.material.uniforms;
  const sky = new THREE.Color(0x4f93dc).lerp(new THREE.Color(0x2a3550), dark);
  u.top.value.copy(sky); u.mid.value.set(0x7fb2e6).lerp(new THREE.Color(0x3c4560), dark);
  u.horizon.value.set(0xf1d9b8).lerp(new THREE.Color(0x6a5e5a), dark); u.floorC.value.set(0xc9a77c);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), M.sand); g.rotation.x = -Math.PI / 2; g.position.y = -0.002; g.receiveShadow = true; scene.add(g);
  // rangka gedung beton di belakang (z -4)
  for (let i = -3; i <= 3; i++) for (let lv = 0; lv < 3; lv++) {
    const c = box(0.3, 2.4, 0.3, M.conc); c.position.set(i * 2.2, 1.2 + lv * 2.6, -4.5); scene.add(c);
  }
  for (let lv = 1; lv <= 3; lv++) { const s = box(14, 0.22, 3, M.concDark); s.position.set(0, lv * 2.6 - 0.1, -5.4); scene.add(s); }
  // perancah di depan gedung
  for (let i = -3; i <= 3; i++) {
    const p = cyl(0.025, 5.2, M.pipe, 8); p.position.set(i * 1.1 + 0.55, 2.6, -3.6); scene.add(p);
  }
  for (const y of [1.3, 2.6, 3.9]) { const h = cyl(0.022, 7.7, M.pipe, 8); h.rotation.z = Math.PI / 2; h.position.set(0.55, y, -3.6); scene.add(h); }
  // derek di kejauhan
  if (crane) {
    const cr = new THREE.Group(); cr.position.set(5.5, 0, -11); scene.add(cr);
    const mast = box(0.5, 14, 0.5, M.yellow); mast.position.y = 7; cr.add(mast);
    const jib = box(10, 0.4, 0.4, M.yellow); jib.position.set(-2.5, 14, 0); cr.add(jib);
    const cab = box(0.9, 0.8, 0.8, M.white); cab.position.set(0, 13.4, 0.5); cr.add(cab);
    const hook = cyl(0.02, 4, M.wire, 6); hook.position.set(-5, 12, 0); cr.add(hook);
  }
  // kerucut & karung
  for (const [x, z] of [[-2.4, 1.2], [2.6, 0.6], [-1.8, -1.6]]) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 20), M.orange); c.position.set(x, 0.225, z); c.castShadow = true; scene.add(c);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.07, 20, 1, true), M.white); st.position.set(x, 0.27, z); scene.add(st);
  }
  for (const [x, z] of [[2.2, -1.9], [2.6, -2.0]]) { const k = box(0.5, 0.2, 0.35, M.tape, 0.06); k.position.set(x, 0.1, z); scene.add(k); }
  scene.userData.key.color.set(0xfff0dc).lerp(new THREE.Color(0xa0b0d0), dark);
  scene.userData.key.intensity = lerp(2.3, 1.1, dark);
}

// ---------------------------------------------------------------- tokoh
// rompi oranye + garis reflektif, helm opsional
export function worker({ helmet = true, shirt = 0xf06a1c, hatColor = 0xf2c230 } = {}) {
  const st = makeStick({ shirt, pants: 0x3b4252, hat: helmet ? 'helmet' : 'none', hatColor });
  const M = mats();
  for (const [grp, y, r] of [[st.j.chest, 0.0, 0.158], [st.j.spine, 0.06, 0.15]]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 8, 40), M.refl);
    t.rotation.x = Math.PI / 2; t.scale.set(1.12, 0.74, 1); t.position.y = y; grp.add(t);
  }
  return st;
}
export const lookAtY = (o, x, z) => { o.rotation.y = Math.atan2(x - o.position.x, z - o.position.z); };

// siklus jalan (fase dalam putaran)
export function walkPose(ph, amp = 1) {
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  return {
    ...POSE.stand,
    lHip: [-0.45 * s * amp, 0, 0.04], rHip: [0.45 * s * amp, 0, -0.04],
    lKn: [Math.max(0, c) * 0.7 * amp, 0, 0], rKn: [Math.max(0, -c) * 0.7 * amp, 0, 0],
    lSh: [0.4 * s * amp, 0, 0.12], rSh: [-0.4 * s * amp, 0, -0.12], lEl: [-0.35, 0, 0], rEl: [-0.35, 0, 0],
    spine: [0.05, 0, 0], drop: -Math.abs(c) * 0.02 * amp,
  };
}

// IK dua tulang umum (kaki: pinggul-lutut-pergelangan 0.42 + 0.42)
export function ikLeg(h, side, target, pole, hint) {
  const a = 0.42, b = 0.42;
  const hp = h.j[side + 'Hip'], kn = h.j[side + 'Kn'], an = h.j[side + 'An'];
  h.root.updateMatrixWorld(true);
  const S = hp.getWorldPosition(new THREE.Vector3());
  const D = target.clone().sub(S);
  const d = Math.min(D.length(), a + b - 1e-3);
  const dir = D.normalize();
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const p = pole.clone().sub(S); p.addScaledVector(dir, -p.dot(dir)).normalize();
  const E = S.clone().addScaledVector(dir, a * cosA).addScaledVector(p, a * sinA);
  aimNegY(hp, E.clone().sub(S), hint);
  aimNegY(kn, S.clone().addScaledVector(dir, d).sub(E), hint);
  an.rotation.set(0, 0, 0); an.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- efek kecil
export function labelSprite(text, { color = '#ffffff', bg = 'rgba(17,17,17,0.85)', w = 512, h = 160, font = 96 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg; const r = h / 2;
  x.beginPath(); x.moveTo(r, 0); x.lineTo(w - r, 0); x.arc(w - r, r, r, -Math.PI / 2, Math.PI / 2); x.lineTo(r, h); x.arc(r, r, r, Math.PI / 2, -Math.PI / 2); x.fill();
  x.fillStyle = color; x.font = `800 ${font}px Cap, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false }));
  s.renderOrder = 20; s.scale.set(w / h * 0.25, 0.25, 1);
  return s;
}
let _star;
export function starSprite() {
  if (!_star) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#ffd23a'; x.strokeStyle = '#221c22'; x.lineWidth = 8; x.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 26 : 58; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    x.closePath(); x.stroke(); x.fill();
    _star = new THREE.CanvasTexture(c); _star.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _star, transparent: true, toneMapped: false }));
  s.scale.setScalar(0.09); return s;
}
// tiga bintang pusing mengitari titik
export function dizzy(scene) {
  const S = [starSprite(), starSprite(), starSprite()]; S.forEach(s => scene.add(s));
  return (pos, t, on) => S.forEach((s, i) => {
    const a = t * 6 + i * Math.PI * 2 / 3;
    s.position.set(pos.x + Math.cos(a) * 0.22, pos.y + 0.05 + Math.sin(t * 9 + i) * 0.02, pos.z + Math.sin(a) * 0.22);
    s.material.opacity = on; s.visible = on > 0.01;
  });
}
// debu: bola-bola krem mengembang
export function dust(scene, n = 14, seed = 4) {
  const r = rng(seed), P = [];
  const m = new THREE.MeshStandardMaterial({ color: 0xe0c9a6, roughness: 1, transparent: true, depthWrite: false });
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m); scene.add(s);
    P.push({ s, d: V(r() - 0.5, r() * 0.35, r() - 0.5).normalize(), k: 0.5 + r() });
  }
  return (pos, t) => { // t = dtk sejak benturan
    const on = t > 0 ? Math.max(0, 1 - t / 1.4) : 0;
    m.opacity = 0.5 * on;
    for (const p of P) {
      const e = easeOut(clamp(t / 1.2)) * 0.6 * p.k;
      p.s.position.copy(pos).addScaledVector(p.d, e); p.s.position.y = Math.max(0.03, p.s.position.y);
      p.s.scale.setScalar(0.03 + 0.08 * e); p.s.visible = on > 0.01;
    }
  };
}
// kilat listrik bergerigi antara dua titik, bentuk berganti tiap frame
export function bolt(scene) {
  const N = 14;
  const geo = new THREE.BufferGeometry(); const pos = new Float32Array(N * 3); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mats_ = [0.9, 0.35].map((o, i) => new THREE.LineBasicMaterial({ color: i ? 0x7fc8ff : 0xffffff, transparent: true, opacity: o, toneMapped: false, blending: THREE.AdditiveBlending }));
  const L = mats_.map(m => { const l = new THREE.Line(geo, m); l.frustumCulled = false; scene.add(l); return l; });
  const glow = glowSprite(0x8fd0ff, 0.6); scene.add(glow);
  return (a, b, t, on) => {
    const r = rng(1 + Math.floor(t * 30));
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), j = i === 0 || i === N - 1 ? 0 : 0.07;
      pos[i * 3] = lerp(a.x, b.x, k) + (r() - 0.5) * j; pos[i * 3 + 1] = lerp(a.y, b.y, k) + (r() - 0.5) * j; pos[i * 3 + 2] = lerp(a.z, b.z, k) + (r() - 0.5) * j;
    }
    geo.attributes.position.needsUpdate = true;
    L.forEach(l => { l.visible = on > 0.01; }); mats_[0].opacity = 0.95 * on; mats_[1].opacity = 0.5 * on;
    glow.position.copy(a).lerp(b, 0.5); glow.material.opacity = on; glow.scale.setScalar(0.4 + 0.5 * on * (0.7 + 0.3 * r()));
  };
}
// cincin hijau penanda (titik pegangan)
export function ring(scene, color = 0x3ddc84) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 10, 36), new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthTest: false }));
  m.renderOrder = 15; scene.add(m);
  const g = glowSprite(color, 0.25); scene.add(g);
  return (pos, camPos, on, t) => {
    m.position.copy(pos); m.lookAt(camPos); g.position.copy(pos);
    const p = 1 + 0.12 * Math.sin(t * 8);
    m.scale.setScalar(p * (0.6 + 0.4 * on)); m.material.opacity = on; g.material.opacity = 0.6 * on;
    m.visible = g.visible = on > 0.01;
  };
}

// ---------------------------------------------------------------- tangga
export function ladder(len = 3.4, rungs = 11) {
  const M = mats(), g = new THREE.Group();
  for (const s of [-1, 1]) { const r = box(0.05, len, 0.07, M.alu, 0.01); r.position.set(s * 0.22, len / 2, 0); g.add(r); }
  const R = [];
  for (let i = 0; i < rungs; i++) {
    const y = 0.28 + i * (len - 0.4) / (rungs - 1);
    const c = cyl(0.018, 0.44, M.alu, 10); c.rotation.z = Math.PI / 2; c.position.set(0, y, 0); g.add(c); R.push(y);
  }
  for (const s of [-1, 1]) { const f = box(0.08, 0.04, 0.12, M.strap, 0.01); f.position.set(s * 0.22, 0.02, 0); g.add(f); }
  g.userData.rungs = R;
  return g;
}

// ================================================================ S1 hook 0-6
