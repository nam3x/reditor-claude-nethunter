// k3-10 — "4 bahaya kerja paling sering" (TANPA VO, 40 dtk). Waktu = detik video (kartu teks di manifest teksLayar).
// Teks layar digambar Remotion di sepertiga atas, jadi subjek 3D dibingkai di tengah-bawah (y layar ~ 700-1500 px).
//  S1 0-6     hook: lokasi proyek, kamera turun dari atas, pekerja lalu-lalang
//  S2 6-12    1 benda jatuh: bata jatuh ke kepala tanpa helm (8.3) -> ulang dengan helm, bata memantul (10.4)
//  S3 12-19   2 listrik: pipa logam menyentuh kabel (14.0) -> ulang: berhenti, jarak 3 m
//  S4 19-26   3 angkat beban: membungkuk, tulang belakang merah -> lutut ditekuk, beban dekat pinggang, hijau
//  S5 26-31   4 jatuh: di anak tangga teratas, terpeleset (28.7), mendarat (29.75)
//  S6 31-33.5 data: 1.034 pin pekerja, 389 berubah merah
//  S7 33.5-37 cara aman: naik tangga 3 titik pegangan, tangga menjulang di atas pijakan, harness
//  S8 37-40   CTA: pekerja berAPD lengkap melambai
// Kartun: tanpa darah/luka; celaka ditandai kilat, bintang pusing, debu, wajah kaget.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { glowSprite, sparks } from './props.js';
import { lerp, easeOut, easeIn, easeInOut, range, clamp, smooth, V, cam, place, shake, ikArm, aimNegY } from './anim.js';
import { makeStick, POSE, ink, clothMat } from './stick3d.js';
import { rng } from './textures.js';

export const DURATION = 40.0;
export const CAPTIONS = [];
export const FADES = [
  [8.95, 9.0, 9.0, 9.12],      // kilat putih "ulang" (pakai #fade hitam -> dibuat singkat)
];

// ---------------------------------------------------------------- bahan bersama
const MAT = {};
function mats() {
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
const box = (w, h, d, m, r = 0) => {
  const g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
};
const cyl = (r, h, m, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.castShadow = o.receiveShadow = true; return o; };

// ---------------------------------------------------------------- lokasi proyek
function site(scene, { dark = 0, crane = true } = {}) {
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
function worker({ helmet = true, shirt = 0xf06a1c, hatColor = 0xf2c230 } = {}) {
  const st = makeStick({ shirt, pants: 0x3b4252, hat: helmet ? 'helmet' : 'none', hatColor });
  const M = mats();
  for (const [grp, y, r] of [[st.j.chest, 0.0, 0.158], [st.j.spine, 0.06, 0.15]]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 8, 40), M.refl);
    t.rotation.x = Math.PI / 2; t.scale.set(1.12, 0.74, 1); t.position.y = y; grp.add(t);
  }
  return st;
}
const lookAtY = (o, x, z) => { o.rotation.y = Math.atan2(x - o.position.x, z - o.position.z); };

// siklus jalan (fase dalam putaran)
function walkPose(ph, amp = 1) {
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
function ikLeg(h, side, target, pole, hint) {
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
function labelSprite(text, { color = '#ffffff', bg = 'rgba(17,17,17,0.85)', w = 512, h = 160, font = 96 } = {}) {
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
function starSprite() {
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
function dizzy(scene) {
  const S = [starSprite(), starSprite(), starSprite()]; S.forEach(s => scene.add(s));
  return (pos, t, on) => S.forEach((s, i) => {
    const a = t * 6 + i * Math.PI * 2 / 3;
    s.position.set(pos.x + Math.cos(a) * 0.22, pos.y + 0.05 + Math.sin(t * 9 + i) * 0.02, pos.z + Math.sin(a) * 0.22);
    s.material.opacity = on; s.visible = on > 0.01;
  });
}
// debu: bola-bola krem mengembang
function dust(scene, n = 14, seed = 4) {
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
function bolt(scene) {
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
function ring(scene, color = 0x3ddc84) {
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
function ladder(len = 3.4, rungs = 11) {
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
function shotHook({ makeStage }) {
  const scene = makeStage({ shadowSize: 5, sunDir: [-4, 7, 5] }); site(scene);
  const M = mats();
  const ws = [
    { st: worker(), x0: -2.0, z: 0.7, sp: 0.5, ph: 0 },
    { st: worker({ hatColor: 0xffffff, shirt: 0xf2c230 }), x0: 2.0, z: -0.4, sp: -0.42, ph: 0.4 },
  ];
  ws.forEach(w => scene.add(w.st.root));
  // pekerja di perancah dengan ember
  const up = worker({ hatColor: 0xf06a1c }); up.root.position.set(-0.6, 2.6, -3.35); scene.add(up.root);
  const plank = box(3.3, 0.05, 0.5, M.plank); plank.position.set(-0.6, 2.6, -3.4); scene.add(plank);
  // gerobak & tumpukan bata
  for (let i = 0; i < 12; i++) { const b = box(0.2, 0.06, 0.1, M.brick, 0.01); b.position.set(0.9 + (i % 3) * 0.21, 0.03 + Math.floor(i / 6) * 0.065, 0.2 + (Math.floor(i / 3) % 2) * 0.11); scene.add(b); }
  const c = cam(34);
  return {
    scene, camera: c,
    update(lt, t) {
      for (const w of ws) {
        const x = w.x0 + w.sp * lt;
        w.st.root.position.set(x, 0, w.z); w.st.root.rotation.y = w.sp > 0 ? Math.PI / 2 : -Math.PI / 2;
        w.st.setPose(walkPose(lt * 1.5 + w.ph)); w.st.setFace({ mouth: 'smile', look: [0, 0], blink: Math.max(0, 1 - Math.abs(((lt + w.ph * 3) % 3) - 1.5) / 0.08) });
      }
      up.setPose({ ...POSE.stand, spine: [0.5, 0, 0], lSh: [-1.0, 0, 0.1], rSh: [-1.0, 0, -0.1], lEl: [-0.3, 0, 0], rEl: [-0.3, 0, 0], lHip: [-0.3, 0, 0.05], rHip: [-0.3, 0, -0.05], lKn: [0.5, 0, 0], rKn: [0.5, 0, 0], drop: -0.08 });
      up.root.rotation.y = 0.3 + Math.sin(lt * 1.2) * 0.2; up.setFace({ mouth: 'flat', look: [0, -0.6] });
      const k = easeInOut(range(lt, 0, 6));
      const s = shake(lt, 0.7, 1);
      place(c, [lerp(-1.2, 0.8, k) + s[0], lerp(9.0, 2.3, easeOut(range(lt, 0, 4.5))) + s[1], lerp(10.5, 7.2, k)], [lerp(-0.2, 0.2, k), lerp(0.4, 1.7, k), -0.8]);
      return { dof: { focus: 5.5, aperture: 0.0008, maxblur: 0.004 }, bloom: 0.3 };
    },
  };
}

// ================================================================ S2 benda jatuh 6-12
// 6-9 tanpa helm (bata kena 8.3) · 9-12 ulang dengan helm (bata memantul 10.4)
function shotBrick({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.2, sunDir: [-3, 7, 4] }); site(scene, { crane: false });
  const M = mats();
  // platform perancah di atas pekerja
  const PY = 2.5;
  const deck = box(2.4, 0.05, 0.6, M.plank); deck.position.set(0, PY, -0.25); scene.add(deck);
  for (const x of [-1.15, 1.15]) for (const z of [-0.5, 0.0]) { const p = cyl(0.025, PY + 1.0, M.pipe, 8); p.position.set(x, (PY + 1.0) / 2, z); scene.add(p); }
  const rail = cyl(0.02, 2.4, M.pipe, 8); rail.rotation.z = Math.PI / 2; rail.position.set(0, PY + 0.9, 0.0); scene.add(rail);
  for (let i = 0; i < 6; i++) { const b = box(0.2, 0.06, 0.1, M.brick, 0.01); b.position.set(-0.7 + (i % 3) * 0.21, PY + 0.055 + Math.floor(i / 3) * 0.065, -0.3); scene.add(b); }
  const bucket = cyl(0.12, 0.22, M.orange, 20); bucket.position.set(0.6, PY + 0.135, -0.3); scene.add(bucket);
  const brick = box(0.2, 0.06, 0.1, M.brick, 0.01); scene.add(brick);
  const bare = worker({ helmet: false, shirt: 0x2f5aa8 }), safe = worker({ shirt: 0x2f5aa8 });
  for (const w of [bare, safe]) { w.root.position.set(0.05, 0, 0.12); w.root.rotation.y = 0.35; scene.add(w.root); }
  // kertas gambar di tangan (pekerja sedang membaca, tidak melihat ke atas)
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.17), new THREE.MeshStandardMaterial({ color: 0xeaf2ff, side: THREE.DoubleSide, roughness: 0.8 })); scene.add(paper);
  const flash = glowSprite(0xffffff, 0.5); scene.add(flash);
  const sp = sparks(40, { speed: 1.4, spread: 1.4, gravity: -5, life: 0.5, size: 0.018, seed: 3, dir: V(0, 1, 0) }); scene.add(sp);
  const dz = dizzy(scene);
  const c = cam(32);
  const HIT1 = 8.3, HIT2 = 10.4, HEAD = 1.8;
  const fall = (t, t0) => { // posisi y bata: tergelincir di tepi 0.5 dtk lalu jatuh (gerak lambat 0.6x)
    const tt = (t - t0) * 0.6; return PY + 0.06 - 0.5 * 9.8 * tt * tt;
  };
  return {
    scene, camera: c,
    update(lt, t) {
      const second = t >= 9.0;
      bare.root.visible = !second; safe.root.visible = second;
      const w = second ? safe : bare;
      const HIT = second ? HIT2 : HIT1;
      const tFall = HIT - Math.sqrt(2 * (PY + 0.06 - HEAD) / 9.8) / 0.6;   // kapan bata lepas supaya kena tepat di HIT
      const tSlide = tFall - 0.6;
      const hit = t - HIT;
      // bata: diam di tepi -> bergeser -> jatuh -> (1) diam di kepala lalu menggelinding / (2) memantul dari helm
      let bp, rot = 0;
      if (t < tSlide) bp = V(0.05, PY + 0.055, 0.0);
      else if (t < tFall) bp = V(0.05, PY + 0.055, lerp(0.0, 0.07, range(t, tSlide, tFall)));
      else if (hit < 0) { bp = V(0.05, fall(t, tFall), 0.1); rot = (t - tFall) * 5; }
      else if (!second) { const k = range(hit, 0, 0.5); bp = V(0.05 + 0.4 * k, lerp(HEAD, 0.05, easeIn(k)) + Math.sin(k * Math.PI) * 0.15, 0.1 + 0.25 * k); rot = 1 + k * 8; }
      else { const k = range(hit, 0, 0.8); bp = V(0.05 - 0.7 * k, Math.max(0.05, HEAD + 0.02 + 1.6 * k - 3.5 * k * k), 0.1 + 0.4 * k); rot = 1 + k * 14; }
      brick.position.copy(bp); brick.rotation.set(rot, rot * 0.6, 0.3);
      // pekerja: membaca -> (1) kena: lutut lemas, bintang | (2) kena helm: kaget lalu jempol
      const knock = !second && hit > 0 ? easeOut(range(hit, 0, 0.35)) : 0;
      const pose = { ...POSE.stand, neck: [0.35 - knock * 0.2, 0, knock * 0.25], head: [0.15, 0, knock * 0.2],
        lHip: [-knock * 0.6, 0, 0.06], rHip: [-knock * 0.5, 0, -0.06], lKn: [knock * 1.1, 0, 0], rKn: [knock * 1.0, 0, 0], drop: -knock * 0.2, spine: [knock * 0.2, 0, 0] };
      w.setPose(pose);
      w.root.updateMatrixWorld(true);
      const thumbs = second ? easeOut(range(t, HIT2 + 0.5, HIT2 + 0.9)) : 0;
      const hp = w.root.localToWorld(V(0, 1.02 - knock * 0.2, 0.3));
      ikArm(w, 'l', hp.clone().add(V(0.11, 0, 0)), w.root.localToWorld(V(0.5, 0.9, -0.3)), V(0, 1, 0));
      const rTarget = thumbs > 0 ? w.root.localToWorld(V(-0.28, lerp(1.02, 1.35, thumbs), lerp(0.3, 0.2, thumbs))) : hp.clone().add(V(-0.11, 0, 0));
      ikArm(w, 'r', rTarget, w.root.localToWorld(V(-0.5, 0.9, -0.3)), V(0, 1, 0));
      paper.position.copy(hp).add(V(0, 0.02, 0.02)); paper.rotation.set(-1.1, 0.35, 0);
      paper.visible = !(second && thumbs > 0.3);
      const surprised = second && hit > 0 && hit < 0.5;
      w.setFace(!second ? (hit > 0 ? { mouth: 'o', blink: 0.55, brow: { up: 0.5, tilt: -0.5 }, look: [0, 0] } : { mouth: 'flat', look: [0, -0.8] })
        : (hit < 0 ? { mouth: 'flat', look: [0, -0.8] } : surprised ? { mouth: 'o', brow: 0.9, look: [0, 1] } : { mouth: 'grin', look: [0.3, 0.2], blush: 0.4 }));
      const headPos = w.root.localToWorld(V(0, HEAD - knock * 0.2, 0));
      dz(headPos, t, !second && hit > 0.1 ? 1 : 0);
      const f = hit > 0 ? Math.max(0, 1 - hit / 0.18) : 0;
      flash.position.copy(headPos); flash.material.opacity = f; flash.scale.setScalar(0.2 + 0.6 * f);
      sp.position.copy(headPos); sp.update(second ? hit : -1);
      // kamera: (1) sudut rendah melihat bata di atas -> turun ke kepala; (2) samping sedang
      const s = shake(lt, 0.6, 2), sh = hit > 0 ? Math.exp(-hit * 6) * 0.03 : 0;
      if (!second) {
        const k = easeInOut(range(t, 6.0, HIT1));
        place(c, [lerp(2.2, 1.3, k) + s[0] + Math.sin(t * 60) * sh, lerp(0.7, 1.2, k) + s[1], lerp(5.6, 3.2, k)], [0.05, lerp(1.85, 1.5, k), 0.0]);
      } else {
        const k = easeInOut(range(t, 9.0, 12.0));
        place(c, [lerp(1.6, 1.1, k) + s[0] + Math.sin(t * 60) * sh, lerp(1.25, 1.3, k) + s[1], lerp(3.6, 3.1, k)], [0.05, 1.5, 0.0]);
      }
      return { dof: { focus: c.position.distanceTo(headPos), aperture: 0.0016, maxblur: 0.006 }, bloom: 0.35 + f, exposure: 1 + 0.3 * f };
    },
  };
}

// ================================================================ S3 listrik 12-19
function shotPower({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [-3, 7, 4] }); site(scene, { crane: false });
  const M = mats();
  const WY = 2.8, WZ = -0.6;
  for (const x of [-3.5, 3.5]) {
    const p = cyl(0.09, 3.5, M.wood, 12); p.position.set(x, 1.75, WZ); scene.add(p);
    const arm = box(1.1, 0.08, 0.08, M.wood); arm.position.set(x, WY + 0.25, WZ); scene.add(arm);
  }
  const wires = [-0.45, 0, 0.45].map(dz => { const w = cyl(0.012, 7.0, M.wire, 6); w.rotation.z = Math.PI / 2; w.position.set(0, WY + 0.22 - Math.abs(dz) * 0.05, WZ + dz); scene.add(w); return w; });
  // tanda bahaya di tiang
  const sign = labelSprite('⚡ BAHAYA', { color: '#111', bg: 'rgba(242,194,48,0.95)', font: 80 }); sign.scale.multiplyScalar(0.9); sign.position.set(-3.5, 1.7, WZ + 0.15); scene.add(sign);
  const w = worker({ shirt: 0x2f8a4a }); scene.add(w.root);
  const pole = cyl(0.025, 3.0, M.alu, 10); scene.add(pole);
  const zap = bolt(scene);
  const sp = sparks(70, { speed: 1.8, spread: 1.6, gravity: -4, life: 0.6, size: 0.02, seed: 5, dir: V(0, -1, 0), color: [0.6, 0.85, 1] }); scene.add(sp);
  const blue = new THREE.PointLight(0x8fd0ff, 0, 6); scene.add(blue);
  const aura = glowSprite(0x8fd0ff, 1.6); scene.add(aura);
  // penanda jarak 3 m (aman)
  const lineM = new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, toneMapped: false, depthTest: false });
  const dline = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), lineM); dline.renderOrder = 14; scene.add(dline);
  const heads = [0, 1].map(() => { const h = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 14), lineM); h.renderOrder = 14; scene.add(h); return h; });
  const lab = labelSprite('3 m', { color: '#0b2a17', bg: 'rgba(61,220,132,0.95)', w: 300, font: 100 }); lab.scale.multiplyScalar(1.2); scene.add(lab);
  const zone = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 7, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  zone.rotation.z = Math.PI / 2; zone.position.set(0, WY + 0.22, WZ); scene.add(zone);
  const c = cam(44);
  const TOUCH = 14.0;
  return {
    scene, camera: c,
    update(lt, t) {
      const safeRun = t >= 15.0;
      // jalan maju (z+ -> z-) dengan pipa tegak; aman: berhenti jauh, pipa mendatar
      let z, walking;
      if (!safeRun) { z = lerp(2.2, 0.05, easeOut(range(t, 12.0, TOUCH))); walking = t < TOUCH - 0.15; }
      else { z = lerp(2.8, 2.1, easeOut(range(t, 15.0, 16.6))); walking = t < 16.4; }
      const shock = !safeRun && t >= TOUCH ? 1 - range(t, TOUCH + 0.9, TOUCH + 1.0) * 0.6 : 0;
      w.root.position.set(0.15 + (shock ? Math.sin(t * 90) * 0.01 : 0), 0, z); w.root.rotation.y = Math.PI;
      w.setPose(walking ? walkPose(t * 1.6, 0.8) : { ...POSE.stand, spine: [shock ? -0.15 : 0, 0, 0] });
      w.root.updateMatrixWorld(true);
      // pipa dipegang dua tangan di depan badan
      const hold = w.root.localToWorld(V(0, 1.05, 0.3));
      let top, bot;
      if (!safeRun) { const tilt = lerp(0.05, -0.32, easeInOut(range(t, 12.6, TOUCH))); top = hold.clone().add(V(0, 2.1 * Math.cos(tilt), 2.1 * Math.sin(tilt) * -1)); bot = hold.clone().add(V(0, -0.9 * Math.cos(tilt), 0.9 * Math.sin(tilt))); }
      else { const k = easeInOut(range(t, 15.6, 16.6)); const ang = lerp(0.05, Math.PI / 2 - 0.05, k); top = hold.clone().add(V(Math.sin(ang) * 1.6, Math.cos(ang) * 2.1, 0)); bot = hold.clone().add(V(-Math.sin(ang) * 1.4, -Math.cos(ang) * 0.9, 0)); }
      pole.position.copy(top).add(bot).multiplyScalar(0.5);
      const dir = top.clone().sub(bot); pole.scale.set(1, dir.length() / 3.0, 1); pole.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
      const hA = top.clone().lerp(bot, 0.62), hB = top.clone().lerp(bot, 0.74);
      ikArm(w, 'l', hA.add(V(0.03, 0, 0)), w.root.localToWorld(V(0.5, 0.8, -0.2)), V(0, 0, -1));
      ikArm(w, 'r', hB.add(V(-0.03, 0, 0)), w.root.localToWorld(V(-0.5, 0.8, -0.2)), V(0, 0, -1));
      // kilat: ujung pipa ke kabel terdekat
      const wireP = V(top.x, WY + 0.22, WZ);
      const zOn = !safeRun && t >= TOUCH - 0.08 ? (t < TOUCH + 0.9 ? 0.75 + 0.25 * Math.sin(t * 80) : Math.max(0, 1 - (t - TOUCH - 0.9) / 0.15)) : 0;
      zap(top, wireP, t, zOn);
      sp.position.copy(wireP); sp.update(!safeRun ? t - TOUCH : -1);
      blue.position.copy(w.root.position).add(V(0, 1.4, 0.4)); blue.intensity = 8 * zOn;
      aura.position.copy(w.root.position).add(V(0, 1.0, 0)); aura.material.opacity = 0.7 * zOn;
      zone.visible = false;
      w.setFace(!safeRun ? (t < TOUCH ? { mouth: 'smile', look: [0, -0.2] } : { mouth: 'open', brow: 1, look: [0, 0.8], blink: 0 })
        : { mouth: t > 16.6 ? 'smile' : 'flat', look: [0, 1], brow: t > 16.6 ? 0.2 : 0 });
      // jarak aman
      const on = safeRun ? easeOut(range(t, 16.7, 17.2)) : 0;
      const pTop = safeRun ? w.root.position.clone().add(V(0, 1.86, 0)) : top.clone(), pW = V(pTop.x, WY + 0.2, WZ);
      const mid = pTop.clone().lerp(pW, 0.5);
      const showA = pTop.clone().add(V(0, 0.08, 0)), showB = pW.clone().add(V(0, -0.06, 0));
      dline.position.copy(showA).lerp(showB, 0.5); dline.quaternion.setFromUnitVectors(V(0, 1, 0), showB.clone().sub(showA).normalize());
      dline.scale.set(1, showA.distanceTo(showB) * on, 1);
      heads[0].position.copy(showB); heads[0].quaternion.copy(dline.quaternion);
      heads[1].position.copy(showA); heads[1].quaternion.setFromUnitVectors(V(0, 1, 0), showA.clone().sub(showB).normalize());
      lineM.opacity = on; dline.visible = heads[0].visible = heads[1].visible = on > 0.01;
      lab.position.copy(mid).add(V(0.45, 0, 0)); lab.material.opacity = on; lab.visible = on > 0.01;
      const s = shake(lt, 0.6, 3), sh = zOn * 0.02;
      if (!safeRun) {
        const k = easeInOut(range(t, 12.0, 15.0));
        place(c, [lerp(3.8, 3.2, k) + s[0] + Math.sin(t * 70) * sh, lerp(1.1, 1.3, k) + s[1], lerp(5.2, 4.4, k)], [0, 2.05, lerp(0.8, 0.2, k)]);
      } else {
        const k = easeInOut(range(t, 15.0, 19.0));
        place(c, [lerp(4.2, 3.8, k) + s[0], lerp(1.2, 1.4, k) + s[1], lerp(6.6, 6.0, k)], [0.3, 2.0, 1.0]);
      }
      return { dof: { focus: c.position.distanceTo(w.root.position) , aperture: 0.0008, maxblur: 0.004 }, bloom: 0.35 + 1.2 * zOn, exposure: 1 - 0.25 * zOn };
    },
  };
}

// ================================================================ S4 angkat beban 19-26
function vertebrae(scene) {
  const n = 9, V_ = [];
  const mat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, toneMapped: false });
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.028, 16), mat(0xf6f1e4)); m.renderOrder = 12; scene.add(m);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 16), mat(0x7fc8ff)); disc.renderOrder = 13; scene.add(disc);
    V_.push({ m, disc });
  }
  const pain = glowSprite(0xff2a1a, 0.5); scene.add(pain);
  // titik di sepanjang punggung (lokal tulang tokoh, belakang badan z -0.11)
  return (st, on, bad, t) => {
    st.root.updateMatrixWorld(true);
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const g = k < 0.5 ? st.j.spine : st.j.chest;
      const y = k < 0.5 ? lerp(-0.02, 0.18, k * 2) : lerp(-0.04, 0.17, (k - 0.5) * 2);
      const p = g.localToWorld(V(0, y, -0.105));
      const q = g.getWorldQuaternion(new THREE.Quaternion());
      const { m, disc } = V_[i];
      m.position.copy(p); m.quaternion.copy(q); disc.position.copy(g.localToWorld(V(0, y + 0.02, -0.105))); disc.quaternion.copy(q);
      const red = bad * (i < 4 ? 1 : 0.25) * (0.7 + 0.3 * Math.sin(t * 10));
      disc.material.color.setRGB(lerp(0.5, 1, red), lerp(0.78, 0.15, red), lerp(1, 0.1, red));
      if (bad === 0 && on > 0) disc.material.color.set(0x3ddc84);
      m.material.opacity = disc.material.opacity = on; m.visible = disc.visible = on > 0.01;
    }
    pain.position.copy(st.j.spine.localToWorld(V(0, 0.05, -0.14))); pain.material.opacity = on * bad * (0.6 + 0.4 * Math.sin(t * 10)); pain.visible = bad > 0.01;
  };
}
function shotLift({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-3, 7, 4] }); site(scene, { crane: false });
  const M = mats();
  const w = worker({ shirt: 0x8a3ab9 }); w.root.position.set(0, 0, 0); w.root.rotation.y = Math.PI / 2; scene.add(w.root);
  const crate = new THREE.Group(); scene.add(crate);
  const cb = box(0.42, 0.32, 0.36, M.box, 0.015); crate.add(cb);
  const tp = box(0.43, 0.01, 0.08, M.tape); tp.position.y = 0.161; crate.add(tp);
  const spine = vertebrae(scene);
  const arrowM = new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, toneMapped: false, depthTest: false });
  const arrow = new THREE.Group(); scene.add(arrow);
  { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8), arrowM); sh.rotation.z = Math.PI / 2; sh.position.x = 0.11; arrow.add(sh);
    const hd = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 12), arrowM); hd.rotation.z = Math.PI / 2; arrow.add(hd); arrow.children.forEach(o => { o.renderOrder = 14; }); }
  const c = cam(33);
  return {
    scene, camera: c,
    update(lt, t) {
      const good = t >= 22.0;
      let pose, boxP;
      const fwd = V(1, 0, 0); // tokoh menghadap +x
      if (!good) {
        // membungkuk dengan lutut lurus, lalu mengangkat sedikit memakai punggung
        const b = easeInOut(range(t, 19.0, 19.9)), lift = easeInOut(range(t, 20.3, 21.4));
        const bend = lerp(0, 1.25, b) - 0.35 * lift;
        pose = { ...POSE.stand, spine: [bend * 0.55, 0, 0], pelvis: [bend * 0.45, 0, 0], neck: [-0.4 * b, 0, 0], lHip: [-0.05, 0, 0.08], rHip: [-0.05, 0, -0.08], drop: -0.02 * b };
        boxP = V(0.48, 0.16 + 0.12 * lift, 0);
      } else {
        // lutut ditekuk, punggung tegak, kotak dekat pinggang lalu berdiri
        const sq = easeInOut(range(t, 22.0, 22.8)) * (1 - easeInOut(range(t, 23.6, 24.6)));
        pose = { ...POSE.stand, spine: [0.25 * sq, 0, 0], pelvis: [0.35 * sq, 0, 0], lHip: [-1.25 * sq, 0, 0.12], rHip: [-1.25 * sq, 0, -0.12], lKn: [1.7 * sq, 0, 0], rKn: [1.7 * sq, 0, 0], drop: -0.36 * sq };
        const up = easeInOut(range(t, 23.6, 24.6));
        boxP = V(lerp(0.4, 0.27, easeInOut(range(t, 22.6, 23.4))), lerp(0.16, 0.95, up), 0);
      }
      w.setPose(pose); w.root.updateMatrixWorld(true);
      crate.position.copy(boxP); crate.rotation.set(0, 0, 0);
      ikArm(w, 'l', boxP.clone().add(V(0, 0.02, -0.2)), w.root.localToWorld(V(0.4, 0.8, -0.3)).add(V(0, 0, -0.3)), fwd);
      ikArm(w, 'r', boxP.clone().add(V(0, 0.02, 0.2)), w.root.localToWorld(V(-0.4, 0.8, -0.3)).add(V(0, 0, 0.3)), fwd);
      const bad = !good ? easeOut(range(t, 20.4, 20.9)) : 0;
      spine(w, easeOut(range(t, 19.5, 19.9)), bad, t);
      w.setFace(!good ? (bad > 0.5 ? { mouth: 'frown', brow: { up: 0.3, tilt: -0.8 }, blink: 0.4, look: [0, -0.5] } : { mouth: 'flat', look: [0, -0.8] })
        : { mouth: t > 24.6 ? 'smile' : 'flat', look: [0.2, 0], brow: 0 });
      const ar = good ? easeOut(range(t, 23.0, 23.4)) * (1 - range(t, 25.3, 25.7)) : 0;
      arrow.position.copy(boxP).add(V(0.33, 0, 0.0)); arrow.children.forEach(o => { o.material.opacity = ar; }); arrow.visible = ar > 0.01;
      arrow.position.x += Math.sin(t * 8) * 0.02;
      const s = shake(lt, 0.5, 4);
      const k = easeInOut(range(t, good ? 22.0 : 19.0, good ? 26.0 : 22.0));
      place(c, [lerp(good ? 1.4 : 1.0, good ? 1.6 : 1.3, k) + s[0], lerp(1.15, 1.25, k) + s[1], lerp(4.8, 4.3, k)], [0.2, 1.25, 0]);
      return { dof: { focus: c.position.distanceTo(V(0.1, 0.9, 0)), aperture: 0.0016, maxblur: 0.006 }, bloom: 0.35 + 0.5 * bad };
    },
  };
}

// ================================================================ S5 jatuh 26-31
function shotFall({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [-3, 7, 3], sun: 1.4 }); site(scene, { dark: 0.55, crane: false });
  const M = mats();
  // dinding/tepi lantai dua di z=-0.2, tinggi 3.0
  const wall = box(4, 2.2, 0.3, M.conc); wall.position.set(0, 1.1, -0.35); scene.add(wall);
  const slab = box(4, 0.22, 2.5, M.concDark); slab.position.set(0, 2.2, -1.5); scene.add(slab);
  const ANG = 0.25;                                       // tangga bersandar
  const lad = ladder(2.3, 8); lad.position.set(0, 0, 0.45); lad.rotation.x = -ANG; scene.add(lad);
  const w = worker({ shirt: 0xd23a3a }); scene.add(w.root);
  const ds = dust(scene, 16, 7);
  const dz = dizzy(scene);
  const red = new THREE.PointLight(0xff3a2a, 0, 8); red.position.set(1.5, 2.5, 2.5); scene.add(red);
  const c = cam(34);
  const SLIP = 28.7, LAND = 29.75;
  const rungs = lad.userData.rungs;
  const rungW = (i) => lad.localToWorld(V(0, rungs[i], 0));
  return {
    scene, camera: c,
    update(lt, t) {
      lad.updateMatrixWorld(true);
      const top = rungW(rungs.length - 1);            // anak tangga teratas
      const wob = t > SLIP - 0.4 && t < LAND ? Math.sin(t * 25) * 0.04 * range(t, SLIP - 0.4, SLIP) : 0;
      lad.rotation.set(-ANG, 0, wob + (t > SLIP ? 0.25 * easeIn(range(t, SLIP, LAND)) : 0));
      if (t < SLIP) {
        // berdiri di anak tangga teratas, meraih ke atas
        w.root.position.copy(top).add(V(0, 0.02, 0.06)); w.root.rotation.set(0, Math.PI, 0);
        const reach = Math.sin(t * 3) * 0.1;
        w.setPose({ ...POSE.stand, lSh: [-2.6 + reach, 0, 0.2], rSh: [-2.4 - reach, 0, -0.2], lEl: [-0.2, 0, 0], rEl: [-0.2, 0, 0], spine: [-0.08, 0, 0], neck: [-0.25, 0, 0] });
        w.setFace({ mouth: 'flat', look: [0, 1] });
        dz(V(0, 0, 0), t, 0);
      } else if (t < LAND) {
        // terpeleset: jatuh ke belakang (menjauhi dinding), berputar telentang, lambat 0.75x
        const k = range(t, SLIP, LAND);
        const y = lerp(top.y + 0.02, 0.12, easeIn(k));
        const z = lerp(top.z + 0.06, 1.0, easeOut(k));
        w.root.position.set(0.15 * k, y, z);
        w.root.rotation.set(Math.PI / 2 * easeInOut(clamp(k * 1.25)), Math.PI, 0.25 * k);
        const fl = Math.sin(t * 14);
        w.setPose({ ...POSE.stand, lSh: [-2.2 + fl * 0.4, 0, 0.9], rSh: [-2.0 - fl * 0.4, 0, -0.9], lHip: [-0.8 + fl * 0.3, 0, 0.1], rHip: [-0.3 - fl * 0.3, 0, -0.1], lKn: [0.8, 0, 0], rKn: [0.4, 0, 0] });
        w.setFace({ mouth: 'open', brow: 1, look: [0, -0.5] });
        dz(V(0, 0, 0), t, 0);
      } else {
        // telentang, kepala ke arah dinding; pusing
        w.root.position.set(0.15, 0.12, 1.0); w.root.rotation.set(Math.PI / 2, Math.PI, 0.25);
        w.setPose({ ...POSE.stand, lSh: [-0.2, 0, 1.2], rSh: [-0.2, 0, -1.2], lHip: [-0.1, 0, 0.2], rHip: [0, 0, -0.15] });
        w.setFace({ mouth: 'o', blink: 0.6, brow: { up: 0.3, tilt: -0.6 }, look: [0, 0] });
        w.root.updateMatrixWorld(true);
        dz(w.j.head.localToWorld(V(0, 0.28, 0)), t, range(t, LAND + 0.3, LAND + 0.5));
      }
      ds(V(0.2, 0.05, 1.9), t - LAND);
      red.intensity = t > LAND ? 6 * Math.exp(-(t - LAND) * 2) : 0;
      const s = shake(lt, 0.8, 5), sh = t > LAND ? Math.exp(-(t - LAND) * 5) * 0.06 : 0;
      if (t < SLIP) {
        // dolly pelan mendekat (tegang), sudut rendah
        const k = easeInOut(range(t, 26.0, SLIP));
        place(c, [lerp(3.4, 2.7, k) + s[0], lerp(1.2, 1.6, k) + s[1], lerp(6.8, 5.8, k)], [0, lerp(2.7, 2.9, k), 0.4]);
      } else {
        const k = easeInOut(range(t, SLIP, LAND));
        place(c, [lerp(2.7, 2.4, k) + s[0] + Math.sin(t * 61) * sh, lerp(1.6, 3.6, k) + s[1] + Math.cos(t * 53) * sh, lerp(5.8, 5.6, k)], [0, lerp(2.9, 0.45, k), lerp(0.4, 2.1, k)]);
      }
      return { dof: { focus: c.position.distanceTo(w.root.position), aperture: 0.001, maxblur: 0.005 }, bloom: 0.35, exposure: lerp(0.95, 0.8, range(t, 26.0, 28.0)) };
    },
  };
}

// ================================================================ S6 data 31-33.5: 1.034 pin, 389 merah
function shotData({ makeStage }) {
  const scene = makeStage({ shadowSize: 6, sunDir: [-2, 8, 3], sun: 1.6 });
  const u = scene.userData.sky.material.uniforms;
  u.top.value.set(0x15181f); u.mid.value.set(0x1d222c); u.horizon.value.set(0x2a303c); u.floorC.value.set(0x15181f);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x242a35, roughness: 0.9 }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const N = 1034, COLS = 47, GAP = 0.13;
  const rows = Math.ceil(N / COLS);
  const body = new THREE.CapsuleGeometry(0.028, 0.05, 4, 8); body.translate(0, 0.055, 0);
  const head = new THREE.SphereGeometry(0.028, 10, 8); head.translate(0, 0.135, 0);
  const mk = (g) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.6 }), N); m.castShadow = true; scene.add(m); return m; };
  const B = mk(body), H = mk(head);
  const mtx = new THREE.Matrix4(), col = new THREE.Color();
  const P = [];
  for (let i = 0; i < N; i++) {
    const x = (i % COLS - (COLS - 1) / 2) * GAP, z = (Math.floor(i / COLS) - (rows - 1) / 2) * GAP;
    P.push([x, z]); mtx.makeTranslation(x, 0, z); B.setMatrixAt(i, mtx); H.setMatrixAt(i, mtx);
  }
  // 389 merah dipilih acak tetap (urutan menyala dari depan ke belakang)
  const r = rng(11), idx = [...Array(N).keys()].sort(() => r() - 0.5).slice(0, 389).sort((a, b) => b - a);
  const order = new Map(idx.map((v, k) => [v, k]));
  const c = cam(30);
  return {
    scene, camera: c,
    update(lt, t) {
      const n = Math.floor(389 * easeInOut(range(t, 31.3, 32.6)));
      for (let i = 0; i < N; i++) {
        const k = order.get(i);
        const isRed = k !== undefined && k < n;
        col.set(isRed ? 0xff3a2a : 0xd8dde6);
        B.setColorAt(i, col); H.setColorAt(i, col);
      }
      B.instanceColor.needsUpdate = H.instanceColor.needsUpdate = true;
      const k = easeInOut(range(t, 31.0, 33.5));
      place(c, [lerp(-0.6, 0.6, k), lerp(4.4, 3.7, k), lerp(4.3, 3.8, k)], [0, 0, lerp(0.6, 0.4, k)]);
      return { dof: { focus: 4.5, aperture: 0, maxblur: 0 }, bloom: 0.5 };
    },
  };
}

// ================================================================ S7 cara aman naik tangga 33.5-37
function shotLadderSafe({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [-3, 7, 4] }); site(scene, { crane: false });
  const M = mats();
  const wall = box(4, 2.4, 0.3, M.conc); wall.position.set(0, 1.2, -0.35); scene.add(wall);
  const slab = box(4, 0.22, 2.5, M.concDark); slab.position.set(0, 2.4, -1.5); scene.add(slab);
  // titik angkur + tali pengaman di atas lantai dua
  const anchor = box(0.12, 0.3, 0.12, M.yellow); anchor.position.set(-0.6, 2.66, -0.7); scene.add(anchor);
  const ANG = 0.25;
  const lad = ladder(3.4, 11); lad.position.set(0, 0, 0.6); lad.rotation.x = -ANG; scene.add(lad);   // ujung 0.9 m di atas tepi
  // pengikat tangga di puncak
  const tie = box(0.5, 0.04, 0.04, M.strap); scene.add(tie);
  const w = worker({ shirt: 0x2f5aa8 }); scene.add(w.root);
  // harness: tali bahu & pinggang
  for (const [grp, y, r] of [[w.j.spine, 0.0, 0.17]]) { const tr = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 8, 40), M.strap); tr.rotation.x = Math.PI / 2; tr.scale.set(1.12, 0.78, 1); tr.position.y = y; grp.add(tr); }
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 30, Math.PI), M.strap); st.rotation.y = Math.PI / 2; st.position.set(s * 0.08, 0.05, 0); w.j.chest.add(st); }
  const ropeGeo = new THREE.BufferGeometry(); const rp = new Float32Array(16 * 3); ropeGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rope = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0xf2c230 })); rope.frustumCulled = false; scene.add(rope);
  const rings = [ring(scene), ring(scene), ring(scene)];
  const lab = labelSprite('1,8 m', { color: '#111', bg: 'rgba(242,194,48,0.95)', w: 340, font: 96 }); scene.add(lab);
  const c = cam(34);
  const rungs = lad.userData.rungs;
  const RW = (i, x = 0) => lad.localToWorld(V(x, rungs[Math.max(0, Math.min(rungs.length - 1, i))], 0.0));
  return {
    scene, camera: c,
    update(lt, t) {
      lad.updateMatrixWorld(true);
      const climb = range(t, 33.5, 36.6) * 4.0;             // anak tangga yang sudah dinaiki (pecahan)
      const base = Math.floor(climb), fr = climb - base;
      // tokoh menempel di tangga (ikut miring), kaki di anak tangga base, naik halus
      const yLocal = rungs[Math.min(base, rungs.length - 1)] + (rungs[1] - rungs[0]) * smooth(fr) - 0.05;
      const wp = lad.localToWorld(V(0, yLocal, 0.2));
      w.root.position.copy(wp); w.root.rotation.set(-ANG * 0.6, Math.PI, 0);
      w.setPose({ ...POSE.stand, spine: [0.1, 0, 0] });
      w.root.updateMatrixWorld(true);
      // tangan: selalu memegang anak tangga ~4-5 di atas kaki; bergantian pindah (satu tangan + dua kaki = 3 titik)
      const handBase = base + 5;
      const leftMove = base % 2 === 0;
      const lH = RW(handBase + (leftMove ? smooth(fr) : 0) | 0, 0.12).add(V(0, 0, 0.04));
      const rH = RW(handBase + (!leftMove ? smooth(fr) : 0) | 0, -0.12).add(V(0, 0, 0.04));
      const lRung = leftMove && fr > 0.15 && fr < 0.85 ? lH.clone().add(V(0, 0.12, 0.08)) : lH;
      const rRung = !leftMove && fr > 0.15 && fr < 0.85 ? rH.clone().add(V(0, 0.12, 0.08)) : rH;
      ikArm(w, 'l', lRung, w.root.localToWorld(V(0.6, 1.0, 0.4)), V(0, 1, 0));
      ikArm(w, 'r', rRung, w.root.localToWorld(V(-0.6, 1.0, 0.4)), V(0, 1, 0));
      // kaki: satu di anak tangga, satu terangkat bergantian (lawan tangan yang bergerak)
      const fwdW = w.root.localToWorld(V(0, 0, 1)).sub(w.root.getWorldPosition(new THREE.Vector3())).normalize();
      const fl = RW(base + (leftMove ? 0 : (fr > 0.5 ? 1 : 0)), 0.09).add(V(0, 0.05, 0.03));
      const fr_ = RW(base + (leftMove ? (fr > 0.5 ? 1 : 0) : 0), -0.09).add(V(0, 0.05, 0.03));
      ikLeg(w, 'l', fl, w.root.localToWorld(V(0.1, 0.5, 1.5)), fwdW);
      ikLeg(w, 'r', fr_, w.root.localToWorld(V(-0.1, 0.5, 1.5)), fwdW);
      w.setFace({ mouth: 'smile', look: [0, 1] });
      // 3 titik pegangan: cincin di dua kaki + tangan yang sedang memegang
      const cp = c.position;
      const holdHand = leftMove ? rH : lH;
      const on = easeOut(range(t, 33.8, 34.2));
      rings[0](holdHand, cp, on, t); rings[1](fl, cp, on, t); rings[2](fr_, cp, on, t);
      // tali pengaman dari punggung ke angkur (melengkung)
      const back = w.j.chest.localToWorld(V(0, 0.12, -0.13)), an = anchor.position.clone().add(V(0, 0.12, 0));
      for (let i = 0; i < 16; i++) { const k = i / 15; const p = back.clone().lerp(an, k); p.y -= Math.sin(k * Math.PI) * 0.25; rp.set([p.x, p.y, p.z], i * 3); }
      ropeGeo.attributes.position.needsUpdate = true;
      tie.position.copy(lad.localToWorld(V(0, 2.5, -0.03)));
      const lo = easeOut(range(t, 35.2, 35.6));
      lab.position.set(0.75, 1.9, 0.6); lab.material.opacity = lo; lab.visible = lo > 0.01;
      const s = shake(lt, 0.5, 6);
      const k = easeInOut(range(t, 33.5, 37.0));
      place(c, [lerp(3.0, 2.5, k) + s[0], lerp(1.5, 1.9, k) + s[1], lerp(5.4, 4.9, k)], [0, lerp(1.9, 2.3, k), 0.4]);
      return { dof: { focus: c.position.distanceTo(w.root.position), aperture: 0.0008, maxblur: 0.004 }, bloom: 0.4 };
    },
  };
}

// ================================================================ S8 CTA 37-40
function shotCTA({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [-3, 7, 5], sun: 2.5 }); site(scene);
  const w = worker(); w.root.position.set(0, 0, 0.3); scene.add(w.root);
  const w2 = worker({ hatColor: 0xffffff, shirt: 0xf2c230 }); w2.root.position.set(-0.6, 0, -0.45); w2.root.rotation.y = 0.4; scene.add(w2.root);
  const c = cam(34);
  return {
    scene, camera: c,
    update(lt, t) {
      const wave = Math.sin(t * 9);
      w.setPose({ ...POSE.stand, rSh: [-0.2, 0, -2.6 + wave * 0.25], rEl: [-0.5, 0, 0], neck: [0, 0.1, 0] });
      w.setFace({ mouth: 'grin', look: [0, 0], blink: Math.max(0, 1 - Math.abs(lt - 1.4) / 0.08) });
      w2.setPose({ ...POSE.stand, lSh: [-0.6, 0, 0.6], lEl: [-1.8, 0, 0] });
      w2.setFace({ mouth: 'smile', look: [0.5, 0] });
      const k = easeOut(range(t, 37.0, 40.0));
      const s = shake(lt, 0.5, 8);
      place(c, [lerp(0.3, 0.5, k) + s[0], lerp(1.4, 1.5, k) + s[1], lerp(3.6, 4.6, k)], [-0.2, 1.75, 0]);
      return { dof: { focus: c.position.distanceTo(w.root.position), aperture: 0.0012, maxblur: 0.005 }, bloom: 0.35 };
    },
  };
}

export const SHOTS = [
  { start: 0, end: 6.0, build: shotHook },
  { start: 6.0, end: 12.0, build: shotBrick },
  { start: 12.0, end: 19.0, build: shotPower },
  { start: 19.0, end: 26.0, build: shotLift },
  { start: 26.0, end: 31.0, build: shotFall },
  { start: 31.0, end: 33.5, build: shotData },
  { start: 33.5, end: 37.0, build: shotLadderSafe },
  { start: 37.0, end: DURATION + 1, build: shotCTA },
];
