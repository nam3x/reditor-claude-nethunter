// props_harian.js — properti sehari-hari untuk adegan stickman 3D: HP yang bisa melengkung & retak, bangku taman.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { woodTexture } from './textures.js';
import { ink } from './stick3d.js';

const shadowOn = (o) => { o.traverse((c) => { if (c.isMesh && !c.userData.ink) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

// layar HP: wallpaper ungu-merah muda + ikon + jam (kanvas, sekali buat)
function screenTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1080;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 1080);
  gr.addColorStop(0, '#5a4ff0'); gr.addColorStop(0.55, '#b44fd8'); gr.addColorStop(1, '#ff7aa8');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 1080);
  g.fillStyle = 'rgba(255,255,255,.95)'; g.font = '600 120px sans-serif'; g.textAlign = 'center'; g.fillText('9:41', 256, 230);
  g.font = '500 34px sans-serif'; g.fillText('Rabu, 2 Desember', 256, 285);
  const cols = ['#ffd23a', '#4fc36b', '#4f8cf0', '#ff5a5a', '#2fc6c6', '#ff9a3a', '#9a6af0', '#f05aa8'];
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
    const x = 70 + k * 124, y = 420 + r * 140;
    g.fillStyle = cols[(r * 4 + k) % cols.length];
    g.beginPath(); g.roundRect(x - 44, y - 44, 88, 88, 22); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// retakan kaca: garis bercabang dari satu titik (kanvas transparan)
function crackTexture(seed = 3, cx = 0.62, cy = 0.58) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1080;
  const g = c.getContext('2d');
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.lineCap = 'round';
  const branch = (x, y, a, len, w, depth) => {
    let px = x, py = y;
    const steps = 6 + Math.floor(rnd() * 5);
    for (let i = 0; i < steps; i++) {
      a += (rnd() - 0.5) * 0.7;
      const nx = px + Math.cos(a) * len / steps, ny = py + Math.sin(a) * len / steps;
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = w; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      g.strokeStyle = 'rgba(20,20,30,.55)'; g.lineWidth = w * 0.45; g.beginPath(); g.moveTo(px + 1.5, py + 1.5); g.lineTo(nx + 1.5, ny + 1.5); g.stroke();
      if (depth > 0 && rnd() < 0.3) branch(nx, ny, a + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.6), len * 0.45, w * 0.7, depth - 1);
      px = nx; py = ny;
    }
  };
  const X = cx * 512, Y = cy * 1080;
  for (let i = 0; i < 9; i++) branch(X, Y, (i / 9) * Math.PI * 2 + rnd() * 0.4, 260 + rnd() * 380, 5, 2);
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3;
  for (let r = 0; r < 3; r++) { g.beginPath(); g.arc(X, Y, 18 + r * 22 + rnd() * 8, 0, Math.PI * 2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// lengkung sepanjang sumbu Y (panjang L) ke arah +Z: amount = sudut total (rad)
function bendGeometry(geo, base, amount, L) {
  const p = geo.attributes.position;
  if (Math.abs(amount) < 1e-4) { p.array.set(base); p.needsUpdate = true; geo.computeVertexNormals(); return; }
  const rho = L / amount;
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
    const th = y / rho;
    p.setXYZ(i, x, (rho - z) * Math.sin(th), rho - (rho - z) * Math.cos(th));
  }
  p.needsUpdate = true; geo.computeVertexNormals();
}

// HP: rangka aluminium, kaca depan berlayar, kamera belakang. phone.bend(rad), phone.crack(0..1), phone.glow(0..1)
export function makePhone({ color = 0x9aa3b5, w = 0.076, h = 0.162, d = 0.0095 } = {}) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.85, roughness: 0.32, clearcoat: 0.4 });
  const backMat = new THREE.MeshPhysicalMaterial({ color: 0x2c3142, metalness: 0.2, roughness: 0.25, clearcoat: 1 });
  const glassMat = new THREE.MeshPhysicalMaterial({ map: screenTexture(), emissiveMap: null, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.08, clearcoat: 1, metalness: 0 });
  glassMat.emissiveMap = glassMat.map; glassMat.emissiveIntensity = 0.55;
  const meshes = [];
  const add = (geo, mat, z = 0) => {
    geo.translate(0, 0, z);
    const m = new THREE.Mesh(geo, mat); g.add(m);
    meshes.push({ m, base: Float32Array.from(geo.attributes.position.array) });
    return m;
  };
  add(new THREE.BoxGeometry(w, h, d, 6, 64, 2), frameMat);
  add(new THREE.BoxGeometry(w - 0.004, h - 0.004, 0.0012, 4, 64, 1), backMat, -d / 2 - 0.0004);
  const scr = add(new THREE.PlaneGeometry(w - 0.006, h - 0.006, 4, 64), glassMat, d / 2 + 0.0005);
  const crackMat = new THREE.MeshBasicMaterial({ map: crackTexture(), transparent: true, opacity: 0, depthWrite: false });
  add(new THREE.PlaneGeometry(w - 0.006, h - 0.006, 4, 64), crackMat, d / 2 + 0.0011);
  const lens = new THREE.Group(); lens.position.set(-w / 2 + 0.017, h / 2 - 0.02, -d / 2 - 0.002); g.add(lens);
  const bump = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.03, 0.004, 2, 0.006), backMat); lens.add(bump);
  for (const [x, y] of [[-0.007, 0.007], [0.007, -0.007]]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 24), new THREE.MeshPhysicalMaterial({ color: 0x0a0a12, roughness: 0.05, clearcoat: 1 }));
    l.rotation.x = Math.PI / 2; l.position.set(x, y, -0.002); lens.add(l);
  }
  shadowOn(g);
  let bendNow = 0;
  return {
    group: g, screen: scr,
    bend(a) {
      if (a === bendNow) return; bendNow = a;
      for (const { m, base } of meshes) bendGeometry(m.geometry, base, a, h);
      // ikuti lengkung untuk lensa (di ujung atas)
      const rho = a ? h / a : 1e9, th = (h / 2 - 0.02) / rho;
      lens.position.set(-w / 2 + 0.017, a ? (rho + d / 2) * Math.sin(th) : h / 2 - 0.02, a ? rho - (rho + d / 2) * Math.cos(th) : -d / 2 - 0.002);
      lens.rotation.x = -th;
    },
    crack(k) { crackMat.opacity = Math.max(0, Math.min(1, k)); },
    light(k) { glassMat.emissiveIntensity = 0.55 * k; },
  };
}

// bangku taman: tiga bilah kayu + kaki besi; tinggi dudukan seatY
export function makeBench({ width = 1.6, seatY = 0.4 } = {}) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(31), color: 0xd59a5c, roughness: 0.7 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2d3340, metalness: 0.6, roughness: 0.45 });
  for (let i = 0; i < 3; i++) {
    const p = ink(new THREE.Mesh(new RoundedBoxGeometry(width, 0.035, 0.11, 3, 0.012), wood), 0.006);
    p.position.set(0, seatY - 0.018, -0.13 + i * 0.13); g.add(p);
  }
  for (let i = 0; i < 2; i++) {
    const p = ink(new THREE.Mesh(new RoundedBoxGeometry(width, 0.1, 0.03, 3, 0.012), wood), 0.006);
    p.position.set(0, seatY + 0.2 + i * 0.14, -0.26); p.rotation.x = -0.12; g.add(p);
  }
  for (const s of [-1, 1]) {
    const leg = ink(new THREE.Mesh(new RoundedBoxGeometry(0.04, seatY, 0.42, 2, 0.012), iron), 0.006);
    leg.position.set(s * (width / 2 - 0.12), seatY / 2 - 0.02, -0.06); g.add(leg);
    const back = ink(new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.48, 0.04, 2, 0.012), iron), 0.006);
    back.position.set(s * (width / 2 - 0.12), seatY + 0.2, -0.27); back.rotation.x = -0.12; g.add(back);
  }
  return shadowOn(g);
}
