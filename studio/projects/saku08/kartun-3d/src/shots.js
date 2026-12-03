// saku08 — segmen 3D (kalimat 1-3, detik VO 0-7.03): stickman 3D HD.
// Dimas menaruh HP di saku belakang -> duduk -> (gerak lambat, tembus pandang) HP tertekan & "krek" -> HP dikeluarkan, melengkung.
import * as THREE from 'three';
import { glowSprite, sparks } from './props.js';
import { kf, lerp, easeOut, easeInOut, range, clamp, V, cam, place, shake, ikArm } from './anim.js';
import { lerpPose } from './human.js';
import { makeStick, POSE, stickMaterials } from './stick3d.js';
import { makePhone, makeBench } from './props_harian.js';

export const DURATION = 7.1;
export const CAPTIONS = [];
export const FADES = [];

const SEAT = 0.4;
const SIT = { ...POSE.sit, drop: -0.43 };
// HP di saku kanan belakang: punggung HP menempel badan, layar menghadap ke luar (-Z badan)
const POCKET_PHONE = { y: -0.045, z: -0.008 };

// taman: rumput, jalan setapak, pohon & semak (jauh, kabur oleh DOF) supaya latar tidak kosong
function park(scene, { sky = true } = {}) {
  const grass = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x8fcf63, roughness: 0.95 }));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.002; grass.receiveShadow = true; scene.add(grass);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 40), new THREE.MeshStandardMaterial({ color: 0xe9d9b8, roughness: 0.9 }));
  path.rotation.x = -Math.PI / 2; path.rotation.z = 0.25; path.position.set(0, -0.001, 1.6); path.receiveShadow = true; scene.add(path);
  const leaf = new THREE.MeshStandardMaterial({ color: 0x4fa64a, roughness: 0.85 });
  const leaf2 = new THREE.MeshStandardMaterial({ color: 0x3d8f45, roughness: 0.85 });
  const bark = new THREE.MeshStandardMaterial({ color: 0x7a5236, roughness: 0.9 });
  const tree = (x, z, s) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 1.6 * s, 12), bark); t.position.set(x, 0.8 * s, z); scene.add(t);
    for (const [dx, dy, r, m] of [[0, 2.0, 0.9, leaf], [0.5, 1.7, 0.6, leaf2], [-0.5, 1.75, 0.65, leaf2], [0.1, 2.5, 0.6, leaf]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r * s, 24, 16), m); b.position.set(x + dx * s, dy * s, z); b.castShadow = true; scene.add(b);
    }
  };
  tree(-3.2, -4.5, 1.3); tree(3.6, -5.5, 1.5); tree(-6, 2, 1.2); tree(5.5, 1.5, 1.1); tree(0.8, -8, 1.6);
  for (const [x, z] of [[-1.8, -2.2], [2.1, -2.6], [-2.6, 0.6]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 14), leaf2); b.scale.y = 0.65; b.position.set(x, 0.2, z); b.castShadow = true; scene.add(b);
  }
  if (sky) scene.userData.sky.visible = true;
}

function dimas() {
  const d = makeStick({ shirt: 0x46b45c });
  return d;
}
function pocketWorld(d) {
  d.root.updateMatrixWorld(true);
  return d.j.pockets.r.localToWorld(V(0, POCKET_PHONE.y, POCKET_PHONE.z));
}
// HP di saku (ikut tubuh)
function phoneToPocket(d, ph) {
  d.j.pockets.r.add(ph.group);
  ph.group.position.set(0, POCKET_PHONE.y, POCKET_PHONE.z);
  ph.group.rotation.set(0, Math.PI, 0);
}
const blinkAt = (t, ts) => ts.reduce((b, s) => Math.max(b, 1 - Math.abs(t - s) / 0.09), 0);

// ============ A 0-1.65: tangan memasukkan HP ke saku belakang (dari belakang-samping) ============
function shotA({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.6, sunDir: [-2, 6, 3] }); park(scene);
  const bench = makeBench({ seatY: SEAT }); bench.position.set(0, 0, -0.32); scene.add(bench);
  const d = dimas(); d.root.rotation.y = 0.35; d.root.position.set(0, 0, 0.12); scene.add(d.root);
  const ph = makePhone(); scene.add(ph.group);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      d.setPose(lerpPose(POSE.stand, { ...POSE.stand, neck: [0.1, 0.25, 0], head: [0.05, 0.2, 0], chest: [0, 0.15, 0] }, easeInOut(range(t, 0, 0.6))));
      d.setFace({ mouth: 'smile', look: [0.4, -0.3], blink: blinkAt(t, [1.2]) });
      const pk = pocketWorld(d);
      // jalur HP: depan badan -> samping pinggul -> masuk saku (tangan mengikuti)
      d.root.updateMatrixWorld(true);
      const front = d.root.localToWorld(V(-0.12, 1.08, 0.3));
      const side = d.root.localToWorld(V(-0.3, 0.92, -0.08));
      const above = pk.clone().add(V(0, 0.11, 0));
      const k = clamp(t / 1.45);
      let p;
      if (k < 0.45) p = front.clone().lerp(side, easeInOut(k / 0.45));
      else if (k < 0.8) p = side.clone().lerp(above, easeInOut((k - 0.45) / 0.35));
      else p = above.clone().lerp(pk, easeOut((k - 0.8) / 0.2));
      if (t < 1.45) {
        scene.add(ph.group);
        ph.group.position.copy(p);
        const back = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, d.root.rotation.y + Math.PI, 0));
        const held = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, d.root.rotation.y + 0.2, 0.3));
        ph.group.quaternion.copy(held).slerp(back, easeInOut(range(k, 0.3, 0.8)));
        ph.light(1 - range(k, 0.6, 1));
      } else { phoneToPocket(d, ph); ph.light(0); }
      const hand = t < 1.45 ? p.clone().add(V(0, 0.05, 0)) : pk.clone().add(V(0.03, 0.08 - range(t, 1.45, 1.65) * 0.0, -0.06 - range(t, 1.45, 1.65) * 0.12));
      ikArm(d, 'r', hand, d.root.localToWorld(V(-0.6, 1.0, -0.4)), V(0, 0, 1));
      const s = shake(t, 0.5, 1);
      const pz = lerp(-2.25, -1.95, easeInOut(range(t, 0, 1.65)));
      place(c, [-1.25 + s[0], 1.3 + s[1], pz], [-0.08, 1.05, 0.0]);
      return { dof: { focus: c.position.distanceTo(pk), aperture: 0.0025, maxblur: 0.006 }, bloom: 0.35 };
    },
  };
}

// ============ B 1.65-2.73: duduk di bangku (depan-samping, lebar) ============
function shotB({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.8 }); park(scene);
  const bench = makeBench({ seatY: SEAT }); bench.position.set(0, 0, -0.32); scene.add(bench);
  const d = dimas(); d.root.position.set(0, 0, 0.0); scene.add(d.root);
  const ph = makePhone(); phoneToPocket(d, ph); ph.light(0);
  const c = cam(32);
  return {
    scene, camera: c,
    update(t) {
      const k = easeInOut(range(t, 0.1, 0.95));
      d.setPose(lerpPose(POSE.stand, SIT, k));
      d.root.position.z = lerp(0.04, -0.27, k);
      d.setFace({ mouth: 'smile', look: [0.3, -0.1 + 0.2 * k], blush: 0.4 });
      const s = shake(t, 0.5, 2);
      place(c, [1.75 + s[0] - 0.15 * k, 1.25 + s[1], 2.95 - 0.35 * k], [0, 0.82 - 0.12 * k, -0.05]);
      return { dof: { focus: c.position.distanceTo(V(0, 0.9, 0)), aperture: 0.0018, maxblur: 0.006 }, bloom: 0.3 };
    },
  };
}

// ============ C 2.73-4.53: gerak lambat, celana tembus pandang: HP tertekan bangku -> "krek" (3.47) ============
function shotC({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.0, sunDir: [-2, 5, 2] }); park(scene);
  const bench = makeBench({ seatY: SEAT }); bench.position.set(0, 0, -0.32); scene.add(bench);
  const d = dimas(); d.root.position.z = -0.27; scene.add(d.root);
  const ph = makePhone(); phoneToPocket(d, ph); ph.light(0.55);
  // celana tembus pandang (gaya sinar-X) supaya HP di dalam saku terlihat
  const xray = d.j.pockets.r.children[0].material.clone();
  xray.transparent = true; xray.opacity = 0.28; xray.depthWrite = false;
  const denim = stickMaterials().denim;
  d.j.pelvis.traverse((o) => {
    if (!o.isMesh || o.material !== denim) return;
    o.material = xray;
    for (const h of o.children) if (h.userData.ink) h.visible = false;
  });
  const glow = glowSprite(0xff4a3a, 0.2); scene.add(glow);
  const flash = glowSprite(0xffffff, 0.3); scene.add(flash);
  const sp = sparks(70, { speed: 0.35, spread: 1.4, gravity: -0.8, life: 0.8, size: 0.006, seed: 5, dir: V(0, 0.4, -1), color: [0.85, 0.95, 1] });
  scene.add(sp);
  const c = cam(24);
  const TK = 3.47 - 2.73;
  // sandaran bangku disembunyikan: hanya menghalangi kamera di close-up ini
  bench.children.forEach((o) => { if (Math.abs(o.rotation.x + 0.12) < 1e-3) o.visible = false; }); // detik lokal "krek"
  return {
    scene, camera: c,
    update(t) {
      // turun pelan sampai menyentuh bangku, lalu sedikit menekan
      const k = 0.86 + 0.14 * easeOut(range(t, 0, TK));
      const p = lerpPose(POSE.stand, SIT, k);
      p.drop = lerp(-0.39, -0.43, easeOut(range(t, 0.2, TK + 0.2)));
      d.setPose(p);
      d.setFace({ mouth: t > TK ? 'o' : 'smile', brow: t > TK ? 0.8 : 0, look: [0, -0.3] });
      const b = easeOut(range(t, TK - 0.25, TK + 0.18));
      ph.bend(-0.42 * b);
      ph.crack(range(t, TK - 0.02, TK + 0.12));
      const pk = pocketWorld(d);
      const hit = t - TK;
      glow.position.copy(pk).add(V(0, -0.02, -0.03)); glow.material.opacity = 0.75 * b * (hit > 0 ? 0.6 + 0.4 * Math.cos(hit * 14) : 1);
      glow.scale.setScalar(0.12 + 0.12 * b);
      const f = hit > 0 ? Math.max(0, 1 - hit / 0.18) : 0;
      flash.position.copy(pk).add(V(0, 0, -0.04)); flash.material.opacity = f; flash.scale.setScalar(0.1 + 0.5 * f);
      sp.position.copy(pk).add(V(0, -0.02, -0.02)); sp.update(hit);
      const s = shake(t, 0.4, 3), sh = hit > 0 ? Math.exp(-hit * 7) * 0.012 : 0;
      const tw = Math.sin(t * 61) * sh, tw2 = Math.cos(t * 53) * sh;
      const pz = lerp(-1.25, -1.08, easeInOut(range(t, 0, 1.8)));
      place(c, [-0.7 + s[0] + tw, 0.62 + s[1] + tw2, pz], [-0.08, 0.5, -0.4]);
      return { dof: { focus: c.position.distanceTo(pk), aperture: 0.006, maxblur: 0.01 }, bloom: 0.5 + 1.2 * f, exposure: 1 + 0.5 * f };
    },
  };
}

// ============ D 4.53-7.1: HP dikeluarkan & diangkat; ternyata melengkung (6.23) ============
function shotD({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.6 }); park(scene);
  const bench = makeBench({ seatY: SEAT }); bench.position.set(0, 0, -0.32); scene.add(bench);
  const d = dimas(); d.root.position.z = -0.27; scene.add(d.root);
  d.setPose(SIT);
  const ph = makePhone(); scene.add(ph.group); ph.bend(-0.3); ph.crack(1); ph.light(0.9);
  const c = cam(30);
  const TM = 6.23 - 4.53;
  return {
    scene, camera: c,
    update(t) {
      const k = easeInOut(range(t, 0.05, 0.95));
      const p = { ...SIT, spine: [0.1 - 0.05 * k, 0, 0], neck: [0.25 * k, -0.15 * k, 0], head: [0.15 * k, -0.1 * k, 0] };
      d.setPose(p);
      d.root.updateMatrixWorld(true);
      const pk = pocketWorld(d);
      const view = d.root.localToWorld(V(-0.1, 0.98, 0.52));
      const pos = pk.clone().lerp(view, k);
      ph.group.position.copy(pos);
      ph.group.rotation.set(lerp(0, -0.35, k), lerp(Math.PI, 0.95, k), 0);
      ikArm(d, 'r', pos.clone().add(V(0.0, -0.06, 0.02)), d.root.localToWorld(V(-0.5, 0.6, -0.1)), V(0, 0, 1));
      // tangan kiri ikut memegang setelah HP di depan muka
      ikArm(d, 'l', d.root.localToWorld(V(0.0, 0.9 - 0.2 * (1 - k), 0.46)), d.root.localToWorld(V(0.5, 0.6, -0.1)), V(0, 0, 1));
      const shock = range(t, TM - 0.15, TM + 0.1);
      d.setFace({ mouth: shock > 0.5 ? 'o' : (k > 0.9 ? 'flat' : 'smile'), mouthScale: 1 + 0.25 * shock, brow: { up: 1.2 * shock, tilt: -0.3 * shock },
        look: [lerp(0.3, -0.5, k), lerp(-0.6, -0.15, k)], blink: blinkAt(t, [1.15]) });
      const s = shake(t, 0.5, 4), sh = t > TM ? Math.exp(-(t - TM) * 6) * 0.01 : 0;
      const push = easeInOut(range(t, TM - 0.1, 2.55));
      const camPos = [lerp(1.0, view.x + 0.32, push) + s[0] + Math.sin(t * 50) * sh, lerp(1.2, view.y + 0.1, push) + s[1], lerp(1.6, view.z + 0.62, push)];
      const look = [lerp(0.0, view.x - 0.02, push), lerp(1.0, view.y + 0.05, push), lerp(-0.15, view.z - 0.15, push)];
      place(c, camPos, look);
      return { dof: { focus: c.position.distanceTo(push > 0.4 ? pos : V(0, 1.0, 0.1)), aperture: 0.003, maxblur: 0.008 }, bloom: 0.4 + 0.3 * shock };
    },
  };
}

export const SHOTS = [
  { start: 0.0, end: 1.65, build: shotA },
  { start: 1.65, end: 2.73, build: shotB },
  { start: 2.73, end: 4.53, build: shotC },
  { start: 4.53, end: DURATION + 1, build: shotD },
];
