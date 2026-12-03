// stick3d.js — tokoh stickman 3D bergaya Cetakinds: kepala bulat putih besar dengan wajah ekspresif, garis tinta
// (#221c22) di tepi tiap bentuk, lengan tipis, baju & celana berbahan kain. Sendi & nama tulang sama dengan
// human.js (pelvis, spine, chest, neck, head, l/r Sh El Wr Hip Kn An) jadi setPose, lerpPose dan ikArm dipakai ulang.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fabricTexture } from './textures.js';

export const INK = 0x221c22;

// garis tinta: kulit terbalik yang didorong keluar sepanjang normal (tebal dalam satuan dunia)
const inkMats = new Map();
function inkMat(w) {
  if (!inkMats.has(w)) {
    inkMats.set(w, new THREE.ShaderMaterial({
      uniforms: { w: { value: w }, c: { value: new THREE.Color(INK) } },
      vertexShader: `uniform float w; void main(){ vec3 p = position + normalize(normal) * w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide,
    }));
  }
  return inkMats.get(w);
}
export function ink(mesh, w = 0.008) {
  const h = new THREE.Mesh(mesh.geometry, inkMat(w));
  h.castShadow = false; h.receiveShadow = false; h.userData.ink = true;
  mesh.add(h);
  return mesh;
}

let SM = null;
export function stickMaterials() {
  if (SM) return SM;
  const fab = fabricTexture(11), fab2 = fabricTexture(23);
  fab2.repeat.set(3, 3);
  SM = {
    head: new THREE.MeshPhysicalMaterial({ color: 0xfbf8f1, roughness: 0.48, sheen: 0.35, sheenColor: new THREE.Color(0xffe8dc), clearcoat: 0.12, clearcoatRoughness: 0.5 }),
    ink: new THREE.MeshStandardMaterial({ color: INK, roughness: 0.55 }),
    eye: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, clearcoat: 1 }),
    pupil: new THREE.MeshPhysicalMaterial({ color: 0x141014, roughness: 0.2, clearcoat: 1 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x3a1416, roughness: 0.8 }),
    tongue: new THREE.MeshStandardMaterial({ color: 0xe0606a, roughness: 0.6 }),
    blush: new THREE.MeshBasicMaterial({ color: 0xff8f8f, transparent: true, opacity: 0.35, depthWrite: false }),
    denim: new THREE.MeshStandardMaterial({ color: 0x3e5f95, roughness: 0.88, bumpMap: fab2, bumpScale: 2.2 }),
    stitch: new THREE.MeshStandardMaterial({ color: 0xe0b050, roughness: 0.7 }),
    shoe: new THREE.MeshStandardMaterial({ color: 0x2b2c33, roughness: 0.55 }),
    sole: new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.7 }),
    belt: new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.5 }),
    buckle: new THREE.MeshStandardMaterial({ color: 0xd8c27a, metalness: 1, roughness: 0.3 }),
    _fab: fab,
  };
  return SM;
}
export function clothMat(color) {
  const M = stickMaterials();
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, bumpMap: M._fab, bumpScale: 1.4 });
}

const shadowOn = (o) => o.traverse((c) => { if (c.isMesh && !c.userData.ink) { c.castShadow = true; c.receiveShadow = true; } });
function capsule(r, len, mat, y = -len / 2, inkW = 0.007) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 20), mat);
  m.position.y = y;
  return inkW ? ink(m, inkW) : m;
}

// ---------------- wajah ----------------
function buildFace(M, R) {
  const face = new THREE.Group();
  const onSphere = (x, y, lift = 0) => new THREE.Vector3(x, y, Math.sqrt(Math.max(0, R * R - x * x - y * y)) + lift);
  const eyes = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.copy(onSphere(s * 0.072, 0.035, -0.012));
    g.lookAt(g.position.clone().multiplyScalar(2)); face.add(g);
    const sc = ink(new THREE.Mesh(new THREE.SphereGeometry(0.047, 32, 20), M.eye), 0.006); sc.scale.set(0.92, 1.08, 0.5); g.add(sc);
    const pup = new THREE.Group(); g.add(pup);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.024, 24, 16), M.pupil); p.scale.set(1, 1.1, 0.45); p.position.z = 0.019; pup.add(p);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 12, 8), M.glint); gl.position.set(0.008, 0.01, 0.03); pup.add(gl);
    const gl2 = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 10, 6), M.glint); gl2.position.set(-0.007, -0.008, 0.03); pup.add(gl2);
    // kelopak: tutup setengah bola sewarna kepala, turun saat berkedip
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.05, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.head);
    lid.scale.set(0.95, 1.1, 0.56); g.add(lid);
    const brow = new THREE.Group(); brow.position.copy(onSphere(s * 0.075, 0.105, -0.004)); face.add(brow);
    const bm = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.05, 6, 10), M.ink); bm.rotation.z = Math.PI / 2; brow.add(bm);
    const bl = new THREE.Mesh(new THREE.CircleGeometry(0.032, 24), M.blush);
    bl.position.copy(onSphere(s * 0.115, -0.045, 0.002)); bl.lookAt(bl.position.clone().multiplyScalar(2)); face.add(bl);
    eyes.push({ g, pup, lid, brow, side: s, blush: bl });
  }
  // mulut: beberapa bentuk, satu tampil
  const mouth = new THREE.Group(); mouth.position.copy(onSphere(0, -0.085, -0.004));
  mouth.lookAt(mouth.position.clone().multiplyScalar(2)); face.add(mouth);
  const arc = (r, t, a0, a1) => new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 32, a1 - a0), M.ink);
  const smile = arc(0.045, 0.008, 0, Math.PI); smile.rotation.z = Math.PI; smile.position.y = 0.022;
  const frown = arc(0.04, 0.008, 0, Math.PI); frown.position.y = -0.02;
  const flat = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.05, 6, 10), M.ink); flat.rotation.z = Math.PI / 2;
  const open = new THREE.Group();
  const om = ink(new THREE.Mesh(new THREE.SphereGeometry(0.04, 24, 16), M.mouth), 0.006); om.scale.set(1.15, 0.85, 0.3); open.add(om);
  const tg = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 10), M.tongue); tg.scale.set(1.3, 0.6, 0.3); tg.position.set(0, -0.016, 0.006); open.add(tg);
  const oo = ink(new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 14), M.mouth), 0.006); oo.scale.set(0.9, 1.15, 0.3);
  const grin = new THREE.Group();
  const gm = ink(new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.mouth), 0.006);
  gm.scale.set(1, 0.8, 0.3); grin.add(gm);
  const shapes = { smile, frown, flat, open, o: oo, grin };
  for (const k in shapes) mouth.add(shapes[k]);
  return {
    face, eyes, mouth, shapes,
    set({ mouth: mk = 'smile', look = [0, 0], blink = 0, brow = 0, blush = 0, mouthScale = 1 } = {}) {
      for (const k in shapes) shapes[k].visible = k === mk;
      mouth.scale.setScalar(mouthScale);
      for (const e of eyes) {
        e.pup.position.set(look[0] * 0.016, look[1] * 0.014, 0);
        // kelopak: 0 = terbuka (diputar ke atas belakang), 1 = menutup
        e.lid.rotation.x = -Math.PI / 2 - 0.25 + blink * (Math.PI / 2 + 0.25);
        e.lid.visible = blink > 0.02;
        // alis: angka = naik/turun; objek {up, tilt} untuk marah/cemas
        const b = typeof brow === 'number' ? { up: brow, tilt: 0 } : brow;
        e.brow.position.y = 0.105 + (b.up || 0) * 0.02;
        e.brow.rotation.z = (b.tilt || 0) * e.side * 0.45;
        e.blush.material.opacity = 0.35 * blush;
        e.blush.visible = blush > 0.01;
      }
    },
  };
}

// ---------------- tokoh ----------------
// opts: shirt (warna), pants ('jeans'|'work'|warna), hat ('none'|'cap'|'helmet'), hatColor, pocketPhone (bool)
export function makeStick(opts = {}) {
  const M = stickMaterials();
  const shirt = clothMat(opts.shirt ?? 0x46b45c);
  const pants = opts.pants && opts.pants !== 'jeans' ? clothMat(opts.pants) : M.denim;
  const R = 0.2;
  const root = new THREE.Group();
  const pelvis = new THREE.Group(); pelvis.position.y = 0.95; root.add(pelvis);
  const spine = new THREE.Group(); pelvis.add(spine);
  const chest = new THREE.Group(); chest.position.y = 0.2; spine.add(chest);
  const j = { root, pelvis, spine, chest };

  // badan: kaus (bawah di spine, atas di chest supaya badan bisa membungkuk)
  const lower = ink(new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.12, 8, 28), shirt), 0.008);
  lower.scale.set(1.08, 1, 0.74); lower.position.y = 0.07; spine.add(lower);
  const upper = ink(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.12, 8, 28), shirt), 0.008);
  upper.scale.set(1.12, 1, 0.74); upper.position.y = 0.02; chest.add(upper);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 10, 28), shirt);
  collar.rotation.x = Math.PI / 2; collar.scale.set(1, 0.8, 1); collar.position.y = 0.17; chest.add(collar);
  // celana: pinggul + ikat pinggang + saku belakang
  const hip = ink(new THREE.Mesh(new RoundedBoxGeometry(0.31, 0.2, 0.22, 4, 0.08), pants), 0.008);
  hip.position.y = -0.03; pelvis.add(hip);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 8, 40), M.belt);
  belt.rotation.x = Math.PI / 2; belt.scale.set(1.04, 0.74, 1); belt.position.y = 0.06; pelvis.add(belt);
  const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.035, 0.012, 2, 0.006), M.buckle);
  buckle.position.set(0, 0.06, 0.115); pelvis.add(buckle);
  const pockets = {};
  for (const s of [-1, 1]) {
    const pk = new THREE.Group(); pk.position.set(s * 0.075, -0.035, -0.112); pelvis.add(pk);
    const pm = new THREE.Mesh(new RoundedBoxGeometry(0.105, 0.12, 0.012, 2, 0.005), pants); pk.add(pm);
    const st = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0022, 4, 4), M.stitch);
    st.rotation.z = Math.PI / 4; st.scale.set(1, 1.15, 1); st.position.z = -0.007; pk.add(st);
    pockets[s < 0 ? 'r' : 'l'] = pk;
  }
  j.pockets = pockets;

  // leher + kepala
  const neck = new THREE.Group(); neck.position.y = 0.19; chest.add(neck);
  neck.add(capsule(0.022, 0.06, M.ink, 0.03, 0));
  const head = new THREE.Group(); head.position.y = 0.06; neck.add(head);
  const skull = ink(new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), M.head), 0.009);
  skull.position.y = R; head.add(skull);
  const F = buildFace(M, R); F.face.position.y = R; head.add(F.face);
  j.neck = neck; j.head = head;
  if (opts.hat === 'cap' || opts.hat === 'helmet') {
    const hm = opts.hat === 'helmet'
      ? new THREE.MeshPhysicalMaterial({ color: opts.hatColor ?? 0xf2c230, roughness: 0.3, clearcoat: 0.8 })
      : clothMat(opts.hatColor ?? 0x2f5aa8);
    const dome = ink(new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.42), hm), 0.008);
    dome.position.y = R + 0.01; head.add(dome);
    const brim = ink(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.014, 32, 1, false, -Math.PI / 2 - 0.9, 1.8), hm), 0.006);
    brim.scale.set(1, 1, opts.hat === 'helmet' ? 0.9 : 1.2); brim.position.set(0, R + 0.075, 0.1); brim.rotation.x = 0.12; head.add(brim);
    if (opts.hat === 'helmet') { const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.05, 0.012, 8, 48), hm); rim.rotation.x = Math.PI / 2; rim.position.y = R + 0.07; head.add(rim); }
  }

  // lengan: bahu -> siku 0.30, siku -> kepalan 0.335 (sama dengan ikArm)
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const sh = new THREE.Group(); sh.position.set(s * 0.165, 0.1, 0); chest.add(sh);
    const sleeve = ink(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.08, 6, 18), shirt), 0.007);
    sleeve.position.y = -0.05; sh.add(sleeve);
    sh.add(capsule(0.021, 0.3, M.ink, -0.15, 0));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(capsule(0.02, 0.3, M.ink, -0.15, 0));
    const wr = new THREE.Group(); wr.position.y = -0.3; el.add(wr);
    const hand = ink(new THREE.Mesh(new THREE.SphereGeometry(0.042, 28, 20), M.head), 0.006);
    hand.position.y = -0.035; hand.scale.set(1, 1.05, 0.85); wr.add(hand);
    const thumb = ink(new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.025, 4, 10), M.head), 0.004);
    thumb.position.set(s * -0.03, -0.02, 0.026); thumb.rotation.z = s * 0.7; wr.add(thumb);
    j[k + 'Sh'] = sh; j[k + 'El'] = el; j[k + 'Wr'] = wr; j[k + 'Hand'] = hand;
  }
  // kaki: pinggul -> lutut 0.42, lutut -> pergelangan 0.42
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const hp = new THREE.Group(); hp.position.set(s * 0.082, -0.08, 0); pelvis.add(hp);
    hp.add(capsule(0.06, 0.36, pants, -0.2, 0.007));
    const kn = new THREE.Group(); kn.position.y = -0.42; hp.add(kn);
    kn.add(capsule(0.055, 0.34, pants, -0.19, 0.007));
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.01, 8, 24), pants); hem.rotation.x = Math.PI / 2; hem.position.y = -0.38; kn.add(hem);
    kn.add(capsule(0.02, 0.04, M.ink, -0.4, 0));
    const an = new THREE.Group(); an.position.y = -0.42; kn.add(an);
    const shoe = ink(new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.075, 0.21, 3, 0.035), M.shoe), 0.007);
    shoe.position.set(0, -0.02, 0.045); an.add(shoe);
    const sole = new THREE.Mesh(new RoundedBoxGeometry(0.114, 0.022, 0.215, 2, 0.01), M.sole);
    sole.position.set(0, -0.055, 0.045); an.add(sole);
    j[k + 'Hip'] = hp; j[k + 'Kn'] = kn; j[k + 'An'] = an;
  }
  shadowOn(root);

  const st = {
    root, j, face: F,
    setFace: (f) => F.set(f),
    setPose(p = {}) {
      for (const k of ['pelvis', 'spine', 'chest', 'neck', 'head', 'lSh', 'lEl', 'lWr', 'rSh', 'rEl', 'rWr', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn']) {
        const v = p[k] || [0, 0, 0];
        j[k].rotation.set(v[0], v[1], v[2], 'YXZ');
      }
      j.pelvis.position.y = 0.95 + (p.drop || 0);
    },
  };
  st.setPose({});
  st.setFace({});
  return st;
}

// pose dasar (radian, sumbu YXZ): berdiri santai & duduk di bangku setinggi ~0.45
export const POSE = {
  stand: { lSh: [0.05, 0, 0.12], rSh: [0.05, 0, -0.12], lEl: [-0.2, 0, 0], rEl: [-0.2, 0, 0], lHip: [0, 0, 0.04], rHip: [0, 0, -0.04] },
  sit: {
    drop: -0.44, spine: [0.08, 0, 0], lHip: [-1.5, 0, 0.06], rHip: [-1.5, 0, -0.06], lKn: [1.5, 0, 0], rKn: [1.5, 0, 0],
    lSh: [-0.25, 0, 0.12], rSh: [-0.25, 0, -0.12], lEl: [-0.7, 0, 0], rEl: [-0.7, 0, 0],
  },
};
