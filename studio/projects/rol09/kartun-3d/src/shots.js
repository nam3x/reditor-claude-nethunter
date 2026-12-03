// rol09 — segmen 3D (kalimat 8-10, detik VO 24.37-33.23): mesin rol cetak, stickman 3D HD.
// A: dua rol berputar saling mendekat, panah arah putar, titik jepit menyala -> B: kertas menyentuh & tertarik masuk,
// terjepit (30.63) -> C: kain lap tersangkut duluan (32.23), ditarik ke celah. Tangan tidak pernah ditampilkan.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { glowSprite, sparks } from './props.js';
import { materials } from './materials.js';
import { lerp, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake, ikArm } from './anim.js';
import { makeStick, POSE, ink } from './stick3d.js';

export const DURATION = 33.4;
export const CAPTIONS = [];
export const FADES = [];

const R = 0.11, NIP_Y = 1.0, LEN = 1.1;   // jari-jari rol, tinggi titik jepit, panjang rol
const SPIN = 5.5;                          // rad/dtk (gerak lambat tetap terasa berputar)

// ruang cetak: lantai beton, dinding, jendela terang
function hall(scene) {
  const u = scene.userData.sky.material.uniforms;
  u.top.value.set(0x5d6b78); u.mid.value.set(0x7d8a96); u.horizon.value.set(0xaab4bc); u.floorC.value.set(0x6d7378);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x9a9fa4, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; floor.receiveShadow = true; scene.add(floor);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 8), new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6 }));
  line.rotation.x = -Math.PI / 2; line.position.set(-1.0, 0.001, 0); scene.add(line);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), new THREE.MeshStandardMaterial({ color: 0x7e8c96, roughness: 0.9 }));
  wall.position.set(0, 4, -3.2); wall.receiveShadow = true; scene.add(wall);
  const win = new THREE.MeshBasicMaterial({ color: 0xe8f4ff });
  for (let i = -3; i <= 3; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), win); w.position.set(i * 1.6, 2.3, -3.18); scene.add(w); }
  // rak kertas & tumpukan di latar (kabur oleh DOF)
  const paper = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.8 });
  for (const [x, z, h] of [[-2.2, -2.2, 0.5], [2.4, -2.0, 0.8], [2.0, -2.6, 0.4]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, h, 0.5), paper); b.position.set(x, h / 2, z); b.castShadow = true; scene.add(b);
    const pal = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.6), new THREE.MeshStandardMaterial({ color: 0xb8875a, roughness: 0.8 })); pal.position.set(x, 0.05, z); scene.add(pal);
  }
  const lamp = new THREE.PointLight(0xfff1dd, 2.2, 6); lamp.position.set(0.5, 2.6, 1.2); scene.add(lamp);
}

function gearGeo(r, teeth, depth) {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r * 1.12;
    if (i === 0) s.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    s.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr); s.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, r * 0.25, 0, Math.PI * 2, true); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// rol tinta: garis tinta tipis supaya putaran terlihat
function inkRubber() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1d2140'; g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(${60 + (i * 37) % 80},${70 + (i * 53) % 60},${200 + (i * 17) % 55},${0.15 + (i % 5) * 0.05})`;
    g.fillRect((i * 97) % 1024, 0, 6 + (i % 7) * 4, 256);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// mesin: dua rol (atas baja, bawah karet bertinta), rangka samping hijau, roda gigi, pelindung kuning terangkat
function machine(scene) {
  const M = materials();
  const g = new THREE.Group(); scene.add(g);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x2f7a6d, roughness: 0.45, clearcoat: 0.6 });
  const rubber = new THREE.MeshPhysicalMaterial({ map: inkRubber(), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 });
  const mkRoll = (mat, y) => {
    const r = new THREE.Group(); r.position.set(0, y, 0); g.add(r);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, LEN, 72, 1), mat); m.rotation.z = Math.PI / 2; m.castShadow = m.receiveShadow = true; r.add(m);
    for (const s of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 24), M.steelDark); sh.rotation.z = Math.PI / 2; sh.position.x = s * (LEN / 2 + 0.1); r.add(sh);
    }
    return r;
  };
  const top = mkRoll(M.steel, NIP_Y + R), bot = mkRoll(rubber, NIP_Y - R);
  for (const s of [-1, 1]) {
    const f = ink(new THREE.Mesh(new RoundedBoxGeometry(0.08, 1.45, 0.62, 3, 0.03), paint), 0.006);
    f.position.set(s * (LEN / 2 + 0.2), 0.72, 0); f.castShadow = f.receiveShadow = true; g.add(f);
    for (const y of [NIP_Y + R, NIP_Y - R]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 32), M.steelBright); cap.rotation.z = Math.PI / 2; cap.position.set(s * (LEN / 2 + 0.255), y, 0); g.add(cap);
    }
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.06, 0.8, 2, 0.02), paint); foot.position.set(s * (LEN / 2 + 0.2), 0.03, 0); g.add(foot);
  }
  // roda gigi di sisi kanan, ikut berputar
  const gm = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.9, roughness: 0.35 });
  const gTop = new THREE.Mesh(gearGeo(R * 0.95, 18, 0.03), gm), gBot = new THREE.Mesh(gearGeo(R * 0.95, 18, 0.03), gm);
  for (const [gg, y] of [[gTop, NIP_Y + R], [gBot, NIP_Y - R]]) { gg.rotation.y = Math.PI / 2; gg.position.set(LEN / 2 + 0.29, y, 0); gg.castShadow = true; g.add(gg); }
  // pelindung kuning-hitam yang dibuka (terangkat ke atas)
  const guard = new THREE.Group(); guard.position.set(0, NIP_Y + 2 * R + 0.06, -0.12); g.add(guard);
  const stripe = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#f2c230'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#221c22';
    for (let i = -2; i < 20; i++) { x.beginPath(); x.moveTo(i * 40, 64); x.lineTo(i * 40 + 20, 64); x.lineTo(i * 40 + 44, 0); x.lineTo(i * 40 + 24, 0); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const gp = ink(new THREE.Mesh(new RoundedBoxGeometry(LEN + 0.1, 0.03, 0.34, 2, 0.01), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.5 })), 0.005);
  gp.position.z = 0.17; guard.add(gp); guard.rotation.x = -1.15; gp.castShadow = true;
  return {
    g, top, bot,
    spin(t) { top.rotation.x = -t * SPIN; bot.rotation.x = t * SPIN; gTop.rotation.z = -t * SPIN; gBot.rotation.z = t * SPIN; },
  };
}

// panah lengkung arah putar di ujung rol
function spinArrow(color, ccw) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(R * 1.5, 0.012, 10, 40, Math.PI * 1.1), mat); g.add(arc);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.07, 16), mat);
  const a = Math.PI * 1.1;
  head.position.set(Math.cos(a) * R * 1.5, Math.sin(a) * R * 1.5, 0); head.rotation.z = a; g.add(head);
  if (!ccw) g.scale.x = -1;
  g.rotation.y = Math.PI / 2;
  g.setOpacity = (o) => { mat.opacity = o; g.visible = o > 0.01; };
  return g;
}

// garis titik jepit + chevron yang mengalir masuk
function nipMarks(scene) {
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, LEN, 12), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, toneMapped: false }));
  line.rotation.z = Math.PI / 2; line.position.set(0, NIP_Y, 0.012); scene.add(line);
  const glow = glowSprite(0xff4a3a, 0.5); glow.position.set(0, NIP_Y, 0.03); glow.scale.set(LEN * 1.1, 0.18, 1); scene.add(glow);
  const chev = [];
  const cm = new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, toneMapped: false, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) for (const x of [-0.3, 0, 0.3]) {
    const s = new THREE.Shape(); s.moveTo(-0.04, 0.03); s.lineTo(0, -0.005); s.lineTo(0.04, 0.03); s.lineTo(0.04, 0.005); s.lineTo(0, -0.03); s.lineTo(-0.04, 0.005);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), cm); m.rotation.x = -Math.PI / 2; m.position.set(x, NIP_Y + 0.002, 0); scene.add(m); chev.push({ m, i });
  }
  return {
    set(t, on, flow) {
      line.material.opacity = on; line.visible = on > 0.01;
      glow.material.opacity = 0.55 * on * (0.75 + 0.25 * Math.sin(t * 9));
      for (const { m, i } of chev) {
        const ph = ((t * 0.9 + i / 3) % 1);
        m.position.z = lerp(0.42, 0.05, ph);
        cm.opacity = flow; m.visible = flow > 0.01;
      }
    },
  };
}

function joko() { return makeStick({ shirt: 0x2f5aa8, pants: 0x3b3f4a, hat: 'cap', hatColor: 0xf08a24 }); }

// ============ A 24.37-27.83: dua rol berputar, panah, titik jepit menyala ============
function shotA({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.0, sunDir: [-2, 6, 4], sun: 1.8 }); hall(scene);
  const mc = machine(scene);
  const pj = joko(); pj.root.position.set(-1.05, 0, 0.5); pj.root.rotation.y = 2.3; scene.add(pj.root);
  const rag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.22, 4, 4), new THREE.MeshStandardMaterial({ color: 0xd8e4ea, roughness: 0.95, side: THREE.DoubleSide }));
  scene.add(rag);
  const aTop = spinArrow(0xffd23a, true), aBot = spinArrow(0xffd23a, false);
  aTop.position.set(LEN / 2 + 0.42, NIP_Y + R, 0); aBot.position.set(LEN / 2 + 0.42, NIP_Y - R, 0); scene.add(aTop, aBot);
  const nip = nipMarks(scene);
  const c = cam(36);
  const T0 = 24.37;
  return {
    scene, camera: c,
    update(_lt, t) {
      const lt = t - T0;
      mc.spin(t);
      pj.setPose({ ...POSE.stand, neck: [0.15, 0.2, 0], head: [0.1, 0.15, 0] });
      pj.root.updateMatrixWorld(true);
      const hand = pj.root.localToWorld(V(-0.2, 0.92, 0.28));
      ikArm(pj, 'r', hand, pj.root.localToWorld(V(-0.6, 0.9, -0.2)), V(0, 0, 1));
      rag.position.copy(hand).add(V(0, -0.12, 0)); rag.rotation.set(0.1, 0.9, Math.sin(t * 2) * 0.08);
      pj.setFace({ mouth: lt > 2.3 ? 'flat' : 'smile', look: [0.6, -0.2], brow: lt > 2.3 ? { up: 0.4, tilt: 0.6 } : 0, blink: Math.max(0, 1 - Math.abs(lt - 1.3) / 0.09) });
      // panah saat "berputar" (24.97), garis jepit saat "celah" (26.67), chevron saat "menarik ke dalam" (27.23)
      const ar = range(t, 24.95, 25.25) * (1 - range(t, 26.5, 26.8));
      aTop.setOpacity(ar); aBot.setOpacity(ar);
      aTop.rotation.x = -t * 2; aBot.rotation.x = t * 2;
      nip.set(t, range(t, 26.55, 26.8), range(t, 27.15, 27.35));
      const k = easeInOut(range(lt, 0, 3.46));
      const s = shake(lt, 0.6, 5);
      const ang = lerp(0.5, 0.15, k), dist = lerp(3.7, 2.0, k);
      place(c, [Math.sin(ang) * dist + s[0], lerp(1.75, 1.4, k) + s[1], Math.cos(ang) * dist], [lerp(-0.4, 0, k), lerp(0.95, NIP_Y, k), lerp(0.25, 0, k)]);
      return { dof: { focus: c.position.distanceTo(V(0, NIP_Y, 0)), aperture: 0.0018, maxblur: 0.006 }, bloom: 0.45 };
    },
  };
}

// ============ B 27.83-31.4: kertas menyentuh -> tertarik -> terjepit (30.63) ============
function shotB({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.0, sunDir: [-2, 6, 4], sun: 1.8 }); hall(scene);
  const mc = machine(scene);
  const nip = nipMarks(scene);
  const pc = document.createElement('canvas'); pc.width = 512; pc.height = 640;
  { const x = pc.getContext('2d'); x.fillStyle = '#f7f5ef'; x.fillRect(0, 0, 512, 640); x.fillStyle = '#c9c4b8';
    for (let i = 0; i < 14; i++) x.fillRect(48, 60 + i * 38, 300 + (i * 53) % 120, 12);
    x.fillStyle = '#4f8cf0'; x.fillRect(48, 560, 180, 40); }
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
  const SH = 0.42;
  const pg = new THREE.PlaneGeometry(0.32, SH, 6, 40); pg.rotateX(-Math.PI / 2); pg.translate(0, 0, SH / 2);  // ujung depan di z=0, memanjang ke +z
  const base = Float32Array.from(pg.attributes.position.array);
  const sheet = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: ptex, roughness: 0.8, side: THREE.DoubleSide })); sheet.castShadow = true; scene.add(sheet);
  const flash = glowSprite(0xffffff, 0.4); flash.position.set(0, NIP_Y, 0.05); scene.add(flash);
  const sp = sparks(60, { speed: 0.4, spread: 1.6, gravity: -1.2, life: 0.7, size: 0.008, seed: 8, dir: V(0, 0.6, 1), color: [1, 0.9, 0.6] });
  sp.position.set(0, NIP_Y, 0.03); scene.add(sp);
  const c = cam(28);
  const TOUCH = 28.95, PULL = 29.6, CLAMP = 30.63;
  return {
    scene, camera: c,
    update(lt, t) {
      mc.spin(t);
      nip.set(t, 0.6 + 0.4 * range(t, PULL, CLAMP), 0);
      // ujung depan kertas: mendekat pelan -> menyentuh -> ditarik cepat melewati celah
      let lead;
      if (t < TOUCH) lead = lerp(0.3, 0.0, easeOut(range(t, 27.83, TOUCH)));
      else if (t < PULL) lead = -0.02 * range(t, TOUCH, PULL);
      else lead = -0.02 - 0.55 * easeIn(range(t, PULL, CLAMP + 0.6));
      const p = pg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], z0 = base[i * 3 + 2];
        let z = z0 + lead, y = NIP_Y + 0.003 + Math.sin(z0 * 18 + t * 3) * 0.006 * (1 - range(t, PULL, CLAMP));
        if (z < 0) { y = NIP_Y; z = z * 0.6; }                               // di dalam celah: pipih
        else y += Math.max(0, 0.09 - z) * 0.0;
        p.setXYZ(i, x, y, z);
      }
      p.needsUpdate = true; pg.computeVertexNormals();
      const hit = t - CLAMP;
      const f = hit > 0 ? Math.max(0, 1 - hit / 0.2) : 0;
      flash.material.opacity = f; flash.scale.setScalar(0.1 + 0.5 * f); sp.update(hit);
      const s = shake(lt, 0.5, 6), sh = hit > 0 ? Math.exp(-hit * 7) * 0.012 : 0;
      const k = easeInOut(range(lt, 0, 3.57));
      place(c, [lerp(0.8, 0.6, k) + s[0] + Math.sin(t * 57) * sh, lerp(1.5, 1.38, k) + s[1] + Math.cos(t * 49) * sh, lerp(1.25, 1.02, k)], [0, NIP_Y, 0.1]);
      return { dof: { focus: c.position.distanceTo(V(0, NIP_Y, 0.06)), aperture: 0.005, maxblur: 0.01 }, bloom: 0.45 + 1.1 * f, exposure: 1 + 0.4 * f };
    },
  };
}

// ============ C 31.4-33.4: kain lap tersangkut duluan (32.23) & ditarik ke celah ============
function shotC({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.0, sunDir: [-2, 6, 4], sun: 1.8 }); hall(scene);
  const mc = machine(scene);
  const nip = nipMarks(scene);
  // kain: kotak 0.34 x 0.34 tergantung dari atas-depan (dipegang di luar bingkai)
  const cc = document.createElement('canvas'); cc.width = 256; cc.height = 256;
  { const x = cc.getContext('2d'); x.fillStyle = '#dfe9ee'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(40,50,140,${0.15 + (i % 3) * 0.1})`; x.beginPath(); x.ellipse((i * 71) % 256, (i * 113) % 256, 18 + i * 3, 10 + i * 2, i, 0, Math.PI * 2); x.fill(); }
    x.strokeStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 256; i += 6) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); } }
  const ctex = new THREE.CanvasTexture(cc); ctex.colorSpace = THREE.SRGBColorSpace;
  const N = 22, W = 0.34;
  const cg = new THREE.PlaneGeometry(W, W, N, N);
  const cloth = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ map: ctex, roughness: 0.95, side: THREE.DoubleSide })); cloth.castShadow = true; scene.add(cloth);
  const uv = cg.attributes.uv;
  const c = cam(30);
  const CATCH = 32.23;
  return {
    scene, camera: c,
    update(lt, t) {
      mc.spin(t);
      nip.set(t, 0.5 + 0.5 * range(t, CATCH - 0.1, CATCH + 0.2), 0);
      const p = cg.attributes.position;
      // titik pegang (atas, di luar bingkai) bergoyang pelan mendekati rol
      const hold = V(0.05 + Math.sin(t * 1.7) * 0.02, NIP_Y + 0.42, lerp(0.3, 0.16, easeInOut(range(t, 31.4, CATCH))));
      const pull = easeIn(range(t, CATCH, CATCH + 1.0));      // seberapa jauh sudut ditarik masuk
      for (let i = 0; i < p.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);                  // v=1 atas (dipegang), v=0 bawah
        // kain menggantung: turun dari titik pegang, melengkung sedikit ke depan, berkibar
        const drop = (1 - v) * W;
        let x = hold.x + (u - 0.5) * W * (0.85 + 0.15 * v) + Math.sin(t * 3 + v * 5) * 0.01 * (1 - v);
        let y = hold.y - drop;
        let z = hold.z + Math.sin((1 - v) * 2.2) * 0.05 + Math.sin(t * 2.4 + u * 6) * 0.012 * (1 - v);
        // sudut kanan-bawah tersangkut: titik yang dekat sudut ditarik ke garis jepit lalu masuk (-z)
        const dc = Math.hypot(u - 1, v) / 1.41;
        const w = clamp(1 - dc * (1.6 - pull * 0.9)) * clamp(pull * 3 + (t > CATCH - 0.05 ? 0.15 : 0));
        const tgt = V(x * 0.7 + 0.12 * (u - 0.5), NIP_Y, -pull * 0.25 * (1 - dc));
        x = lerp(x, tgt.x, w); y = lerp(y, tgt.y, w); z = lerp(z, tgt.z, w);
        if (y < NIP_Y && z > -0.01) y = lerp(y, NIP_Y, w);
        p.setXYZ(i, x, y, z);
      }
      p.needsUpdate = true; cg.computeVertexNormals();
      const s = shake(lt, 0.5, 7), hit = t - CATCH, sh = hit > 0 ? Math.exp(-hit * 6) * 0.01 : 0;
      const k = easeInOut(range(lt, 0, 2.0));
      place(c, [lerp(-0.9, -0.72, k) + s[0] + Math.sin(t * 55) * sh, lerp(1.38, 1.3, k) + s[1], lerp(1.4, 1.18, k)], [0.08, NIP_Y + 0.12, 0.05]);
      return { dof: { focus: c.position.distanceTo(V(0.1, NIP_Y + 0.1, 0.1)), aperture: 0.004, maxblur: 0.009 }, bloom: 0.45 };
    },
  };
}

export const SHOTS = [
  { start: 0, end: 27.83, build: shotA },
  { start: 27.83, end: 31.4, build: shotB },
  { start: 31.4, end: DURATION + 1, build: shotC },
];
