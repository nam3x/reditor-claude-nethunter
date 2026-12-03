// DETAIL INDONESIA — properti pendukung bernuansa Indonesia untuk adegan stickman Cetakinds (kartun-3d).
// Tujuan: tiap lokasi terasa "di sini" dan mudah dipahami tanpa narasi: papan proyek bertulisan, rambu K3, warung
// bernama, motor berpelat nomor, kursi plastik, galon, bendera merah putih, kaos bertulisan/batik.
// Semua tulisan digambar ke tekstur kanvas resolusi tinggi (huruf tebal Inter Tight 800, kontras tinggi) supaya tetap
// terbaca di layar HP 9:16. Pakai bersama cetakinds.js; jangan mengubah tampilan tokoh (stick3d.js).
//
//   import { papanProyek, rambu, spanduk, warung, motor, mobilBak, meja, kursiPlastik, galon, bendera,
//            kaosTulisan, batik, dressing } from './indonesia.js';
//   const p = papanProyek({ kegiatan: 'PEMBANGUNAN GEDUNG SEKOLAH' }); p.position.set(-2.5, 0, -1.5); scene.add(p);
//   dressing(scene, 'warung');   // set lengkap sesuai lokasi naskah (lihat KATA_LOKASI)
//
// Teks layar (kartu/takarir) tetap digambar Remotion; tulisan di sini adalah bagian dunia adegan.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALET, mats, box, cyl, site } from './cetakinds.js';

// ---------------------------------------------------------------- huruf
// Inter Tight 800 dimuat eksplisit: kanvas tidak memicu unduhan font, jadi main.js menunggu fontPapan() sebelum render.
const FONT = 'Papan';
let _font = null;
export function fontPapan() {
  if (!_font) {
    const f = new FontFace(FONT, 'url(fonts/inter-tight-latin-800-normal.woff2)', { weight: '800' });
    _font = f.load().then((ff) => { document.fonts.add(ff); return true; }).catch(() => false);
  }
  return _font;
}
fontPapan();

const css = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);

// ukuran huruf terbesar yang muat di lebar maks
function fit(g, text, maxW, size, weight = 800) {
  let s = size;
  do { g.font = `${weight} ${s}px ${FONT}, sans-serif`; s -= 2; } while (g.measureText(text).width > maxW && s > 10);
  return s + 2;
}

// ukuran huruf pesan utama (baris terbesar, px kanvas) di kanvas terakhir -> tinggi huruf di dunia untuk QC keterbacaan.
// QC menilai pesan utama (mis. "SEDANG ADA PROYEK"), bukan baris rincian kecil di bawahnya.
let _maxPx = 0;
const catatPx = (s) => { _maxPx = Math.max(_maxPx, s); };

// tekstur kanvas: draw(g, w, h) menggambar isi; mipmap + anisotropi supaya tulisan tajam saat miring/jauh
function kanvas(w, h, draw, { transparan = false } = {}) {
  _maxPx = 0;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!transparan) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.userData.hurufPx = _maxPx;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// baris teks rata tengah dengan ukuran otomatis; rows = [[teks, tinggiRelatif, warna?, berat?], ...]
function tulisBaris(g, rows, x0, y0, w, h, warna = '#111111', pad = 0.06) {
  const total = rows.reduce((a, r) => a + (r[1] || 1), 0);
  let y = y0;
  for (const [text, rel = 1, col, wt = 800] of rows) {
    const rh = h * rel / total;
    const s = fit(g, text, w * (1 - 2 * pad), rh * 0.72, wt); catatPx(s);
    g.font = `${wt} ${s}px ${FONT}, sans-serif`; g.fillStyle = col || warna;
    g.fillText(text, x0 + w / 2, y + rh / 2 + s * 0.04);
    y += rh;
  }
}

function matTeks(tex, { emissive = 0.18 } = {}) {
  // sedikit emissive supaya tulisan tidak tenggelam di sisi teduh; tetap ikut cahaya adegan
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emissive });
}

// Tandai mesh bertulisan untuk QC keterbacaan (main.js cekTeks): titik permukaan tulisan (lokal mesh), normal muka,
// tinggi huruf kapital pesan utama di dunia (baris terbesar di kanvas). wajib:false = detail kecil (pelat) yang tidak
// dihitung ke aturan "minimal 2 tulisan terbaca per shot". latar:true = tulisan latar belakang (ruko): dihitung bila
// terbaca, tapi tidak dianggap masalah bila tertutup benda di depannya.
function tandai(mesh, label, tex, w, h, { z = 0, cy = 0, wajib = true, latar = false, titik } = {}) {
  const hurufM = tex.userData.hurufPx > 0 ? tex.userData.hurufPx / tex.image.height * h * 0.7 : h * 0.3;
  const pts = titik || [];
  if (!titik) for (const fy of [-0.35, 0, 0.35]) for (const fx of [-0.42, -0.21, 0, 0.21, 0.42]) pts.push([fx * w, cy + fy * h, z]);
  mesh.userData.teks = { label, hurufM, titik: pts, normal: [0, 0, 1], wajib, latar };
  return mesh;
}

function bayang(o) { o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; }

// papan datar bertekstur di atas dua tiang. tex = tekstur muka; lebar w, tinggi h (meter), tinggi bawah papan y0
function papanTiang(tex, w, h, { y0 = 0.9, tiang = 0x7a5a3a, tebal = 0.04, warnaBelakang = 0xdedad2, label = 'papan' } = {}) {
  const grp = new THREE.Group();
  const back = new THREE.MeshStandardMaterial({ color: warnaBelakang, roughness: 0.8 });
  const muka = matTeks(tex);
  // urutan material BoxGeometry: +x, -x, +y, -y, +z (muka), -z
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, tebal), [back, back, back, back, muka, back]);
  b.position.y = y0 + h / 2; grp.add(b); tandai(b, label, tex, w, h, { z: tebal / 2 + 0.002 });
  const tm = new THREE.MeshStandardMaterial({ color: tiang, roughness: 0.8 });
  for (const s of [-1, 1]) { const p = box(0.07, y0 + h + 0.05, 0.07, tm); p.position.set(s * (w / 2 - 0.12), (y0 + h + 0.05) / 2, -tebal / 2 - 0.035); grp.add(p); }
  return bayang(grp);
}

// ---------------------------------------------------------------- papan & rambu
// Papan nama proyek khas Indonesia (header biru, tabel kegiatan/lokasi/pelaksana/waktu) + pita "SEDANG ADA PROYEK".
export function papanProyek({
  judul = 'SEDANG ADA PROYEK',
  kegiatan = 'PEMBANGUNAN GEDUNG',
  lokasi = 'JL. MERDEKA NO. 17',
  pelaksana = 'CV CETAKINDS',
  waktu = '120 HARI KALENDER',
  w = 1.6, h = 1.0, y0 = 0.9,
} = {}) {
  const tex = kanvas(1600, 1000, (g, W, H) => {
    g.fillStyle = '#1f4fa8'; g.fillRect(0, 0, W, H * 0.26);
    g.fillStyle = css(PALET.kuning); g.fillRect(0, H * 0.26, W, H * 0.03);
    tulisBaris(g, [[judul, 1, '#ffffff']], 0, 0, W, H * 0.26);
    const baris = [['KEGIATAN', kegiatan], ['LOKASI', lokasi], ['PELAKSANA', pelaksana], ['WAKTU', waktu]];
    const y1 = H * 0.32, rh = (H * 0.64) / baris.length;
    baris.forEach(([k, v], i) => {
      const y = y1 + i * rh;
      g.textAlign = 'left'; g.fillStyle = '#5a5f6a';
      g.font = `800 ${Math.round(rh * 0.34)}px ${FONT}, sans-serif`; g.fillText(k, W * 0.05, y + rh / 2);
      g.fillStyle = '#111111';
      const s = fit(g, ': ' + v, W * 0.62, rh * 0.42); catatPx(Math.min(s, Math.round(rh * 0.34))); g.font = `800 ${s}px ${FONT}, sans-serif`; g.fillText(': ' + v, W * 0.33, y + rh / 2);
      if (i) { g.fillStyle = '#d6d9de'; g.fillRect(W * 0.04, y, W * 0.92, 3); }
    });
    g.textAlign = 'center';
    g.strokeStyle = '#1f4fa8'; g.lineWidth = 18; g.strokeRect(9, 9, W - 18, H - 18);
  });
  return papanTiang(tex, w, h, { y0, tiang: 0x9aa3ad, label: 'papan proyek: ' + judul });
}

// Rambu K3 berdiri (tiang besi + papan). jenis: 'helm' (wajib, biru bulat), 'listrik' (awas, segitiga kuning),
// 'kerja' (hati-hati ada pekerjaan, kuning), 'stop' (dilarang masuk, merah), 'aman' (hijau, mis. TITIK KUMPUL)
export function rambu(jenis = 'helm', teks, { tinggi = 1.35 } = {}) {   // tinggi = pusat papan (m)
  const D = {
    helm: { teks: 'WAJIB PAKAI HELM', bg: '#1f5fbf', fg: '#ffffff' },
    listrik: { teks: 'AWAS BAHAYA LISTRIK', bg: css(PALET.kuning), fg: '#111111' },
    kerja: { teks: 'HATI-HATI ADA PEKERJAAN', bg: css(PALET.kuning), fg: '#111111' },
    stop: { teks: 'DILARANG MASUK', bg: '#d8262b', fg: '#ffffff' },
    aman: { teks: 'TITIK KUMPUL', bg: '#1d9a52', fg: '#ffffff' },
  }[jenis] || { teks: jenis, bg: '#ffffff', fg: '#111111' };
  const label = teks || D.teks;
  const tex = kanvas(800, 1000, (g, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = D.bg; g.fillRect(24, 24, W - 48, H - 48);
    const cx = W / 2, cy = H * 0.38, r = W * 0.27;
    // ikon
    g.lineWidth = 26;
    if (jenis === 'listrik' || jenis === 'kerja') {
      g.fillStyle = '#111111'; g.beginPath(); g.moveTo(cx, cy - r * 1.05); g.lineTo(cx + r * 1.15, cy + r * 0.85); g.lineTo(cx - r * 1.15, cy + r * 0.85); g.closePath(); g.fill();
      g.fillStyle = D.bg; g.beginPath(); g.moveTo(cx, cy - r * 0.68); g.lineTo(cx + r * 0.84, cy + r * 0.66); g.lineTo(cx - r * 0.84, cy + r * 0.66); g.closePath(); g.fill();
      g.fillStyle = '#111111';
      if (jenis === 'listrik') { g.beginPath(); g.moveTo(cx + 18, cy - r * 0.5); g.lineTo(cx - 34, cy + 22); g.lineTo(cx + 4, cy + 22); g.lineTo(cx - 20, cy + r * 0.58); g.lineTo(cx + 40, cy - 6); g.lineTo(cx + 2, cy - 6); g.closePath(); g.fill(); }
      else { g.font = `800 ${Math.round(r * 1.1)}px ${FONT}, sans-serif`; g.fillText('!', cx, cy + r * 0.18); }
    } else {
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = D.bg;
      if (jenis === 'helm') { g.beginPath(); g.arc(cx, cy + r * 0.25, r * 0.62, Math.PI, 0); g.fill(); g.fillRect(cx - r * 0.78, cy + r * 0.2, r * 1.56, r * 0.16); }
      else if (jenis === 'stop') { g.fillRect(cx - r * 0.7, cy - r * 0.16, r * 1.4, r * 0.32); }
      else { g.font = `800 ${Math.round(r * 1.1)}px ${FONT}, sans-serif`; g.fillText('✓', cx, cy + 8); }
    }
    const kata = label.split(' ');
    const mid = Math.ceil(kata.length / 2);
    const rows = kata.length > 2 ? [[kata.slice(0, mid).join(' ')], [kata.slice(mid).join(' ')]] : [[label]];
    tulisBaris(g, rows, 24, H * 0.64, W - 48, H * 0.3, D.fg);
  });
  const grp = new THREE.Group();
  const muka = matTeks(tex);
  const back = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 0.6, roughness: 0.4 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.6, 0.015), [back, back, back, back, muka, back]);
  b.position.y = tinggi; grp.add(b); tandai(b, 'rambu: ' + label, tex, 0.48, 0.6, { z: 0.0095 });
  const p = cyl(0.022, tinggi + 0.3, mats().pipe, 10); p.position.set(0, (tinggi + 0.3) / 2, -0.02); grp.add(p);
  const kaki = cyl(0.13, 0.05, new THREE.MeshStandardMaterial({ color: 0x2d2f36, roughness: 0.7 }), 20); kaki.position.y = 0.025; grp.add(kaki);
  return bayang(grp);
}

// Spanduk kain di antara dua tiang bambu. teks satu/dua baris ("\n" memisah baris).
export function spanduk(teks = 'UTAMAKAN KESELAMATAN KERJA', { w = 3.0, h = 0.6, y0 = 1.5, bg = '#ffffff', fg = '#d8262b', pinggir = '#1f4fa8' } = {}) {
  const tex = kanvas(2400, Math.round(2400 * h / w), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = pinggir; g.fillRect(0, 0, W, H * 0.09); g.fillRect(0, H * 0.91, W, H * 0.09);
    tulisBaris(g, teks.split('\n').map((t) => [t]), 0, H * 0.1, W, H * 0.8, fg, 0.04);
  });
  const grp = new THREE.Group();
  // kain sedikit melengkung (bergelombang) supaya tidak terlihat seperti papan
  const geo = new THREE.PlaneGeometry(w, h, 24, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / w) * Math.PI * 3) * 0.025);
  geo.computeVertexNormals();
  const kain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.15 }));
  kain.position.y = y0 + h / 2; grp.add(kain); tandai(kain, 'spanduk: ' + teks.replace('\n', ' '), tex, w, h, { z: 0.03 });
  const bambu = new THREE.MeshStandardMaterial({ color: 0xc8a458, roughness: 0.7 });
  for (const s of [-1, 1]) { const p = cyl(0.03, y0 + h + 0.3, bambu, 10); p.position.set(s * (w / 2 + 0.04), (y0 + h + 0.3) / 2, 0); grp.add(p); }
  return bayang(grp);
}

// Bendera merah putih di tiang (berkibar pelan bila .update(t) dipanggil)
export function bendera({ tinggi = 3.2 } = {}) {
  const grp = new THREE.Group();
  const p = cyl(0.025, tinggi, new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.5, roughness: 0.35 }), 10); p.position.y = tinggi / 2; grp.add(p);
  const tex = kanvas(300, 200, (g, W, H) => { g.fillStyle = '#e1251b'; g.fillRect(0, 0, W, H / 2); g.fillStyle = '#ffffff'; g.fillRect(0, H / 2, W, H / 2); });
  const geo = new THREE.PlaneGeometry(0.75, 0.5, 16, 4); geo.translate(0.375, 0, 0);
  const base = geo.attributes.position.array.slice();
  const kain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide }));
  kain.position.set(0.02, tinggi - 0.3, 0); kain.castShadow = true; grp.add(kain);
  grp.update = (t) => {
    const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = base[i * 3]; a.setZ(i, Math.sin(x * 7 - t * 4) * 0.06 * x); }
    a.needsUpdate = true; geo.computeVertexNormals();
  };
  grp.update(0);
  return grp;
}

// ---------------------------------------------------------------- warung
// Warung kayu beratap seng: papan nama di atas, etalase gorengan, renceng sachet kopi bergantung, toples kerupuk,
// galon, termos, bangku panjang, spanduk menu kecil.
export function warung({ nama = 'WARUNG CETAKINDS', sub = 'KOPI • MIE • GORENGAN', warna = 0x2f8f5b } = {}) {
  const M = mats();
  const grp = new THREE.Group();
  const kayu = new THREE.MeshStandardMaterial({ color: 0x9c6b3e, roughness: 0.85 });
  const cat = new THREE.MeshStandardMaterial({ color: warna, roughness: 0.7 });
  const W = 2.4, D = 1.3, H = 2.2;
  // dinding belakang & samping (papan), lantai
  const blk = box(W, H, 0.05, cat); blk.position.set(0, H / 2, -D / 2); grp.add(blk);
  for (const s of [-1, 1]) { const sd = box(0.05, H, D, cat); sd.position.set(s * W / 2, H / 2, 0); grp.add(sd); }
  for (const [x, z] of [[-W / 2, D / 2], [W / 2, D / 2]]) { const t = box(0.08, H + 0.15, 0.08, kayu); t.position.set(x, (H + 0.15) / 2, z); grp.add(t); }
  // atap seng bergelombang, miring ke depan
  const seng = new THREE.MeshStandardMaterial({ color: 0xa9b1b8, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide });
  const ag = new THREE.PlaneGeometry(W + 0.5, D + 0.7, 40, 1);
  const ap = ag.attributes.position; for (let i = 0; i < ap.count; i++) ap.setZ(i, Math.abs(Math.sin(ap.getX(i) * 18)) * 0.025);
  ag.computeVertexNormals();
  const atap = new THREE.Mesh(ag, seng); atap.rotation.x = -Math.PI / 2 + 0.16; atap.position.set(0, H + 0.12, 0.1); atap.castShadow = true; grp.add(atap);
  // papan nama di atas depan
  const texNama = kanvas(2000, 500, (g, w, h) => {
    g.fillStyle = css(PALET.kuning); g.fillRect(0, 0, w, h);
    g.fillStyle = '#111111'; g.fillRect(0, h * 0.86, w, h * 0.14);
    tulisBaris(g, [[nama, 1.5, '#111111'], [sub, 0.8, '#b0261c']], 0, h * 0.04, w, h * 0.8);
  });
  const pn = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 0.55, 0.05), [kayu, kayu, kayu, kayu, matTeks(texNama, { emissive: 0.25 }), kayu]);
  pn.position.set(0, H + 0.45, D / 2 + 0.05); grp.add(pn); tandai(pn, 'warung: ' + nama, texNama, W + 0.1, 0.55, { z: 0.027 });
  // meja etalase depan + kaca + gorengan
  const meja = box(W - 0.1, 0.85, 0.45, kayu); meja.position.set(0, 0.425, D / 2 - 0.25); grp.add(meja);
  const kaca = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.36), new THREE.MeshPhysicalMaterial({ color: 0xeaf6ff, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.35, metalness: 0 }));
  kaca.position.set(-0.55, 1.01, D / 2 - 0.25); grp.add(kaca);
  const gor = new THREE.MeshStandardMaterial({ color: 0xc98a2e, roughness: 0.7 });
  for (let i = 0; i < 9; i++) { const g = box(0.13, 0.05, 0.08, gor, 0.02); g.position.set(-0.85 + (i % 5) * 0.15, 0.89 + Math.floor(i / 5) * 0.05, D / 2 - 0.25 + ((i % 2) - 0.5) * 0.1); g.rotation.y = i * 0.7; grp.add(g); }
  // toples kerupuk (tutup merah) + termos + galon
  const kaleng = new THREE.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.3, transparent: true, opacity: 0.85 });
  const tutup = new THREE.MeshStandardMaterial({ color: 0xd8262b, roughness: 0.5 });
  const kerupuk = new THREE.MeshStandardMaterial({ color: 0xf3e2b0, roughness: 0.8 });
  for (const x of [0.25, 0.55]) {
    const t = cyl(0.11, 0.3, kaleng, 20); t.position.set(x, 1.0, D / 2 - 0.25); grp.add(t);
    const k = cyl(0.095, 0.24, kerupuk, 16); k.position.set(x, 0.99, D / 2 - 0.25); grp.add(k);
    const c = cyl(0.115, 0.04, tutup, 20); c.position.set(x, 1.17, D / 2 - 0.25); grp.add(c);
  }
  const termos = cyl(0.07, 0.3, new THREE.MeshStandardMaterial({ color: 0xd8262b, roughness: 0.4 }), 18); termos.position.set(0.9, 1.0, D / 2 - 0.3); grp.add(termos);
  const gl = galon(); gl.position.set(0.85, 0, -D / 2 + 0.3); grp.add(gl);
  // renceng sachet kopi bergantung di depan atas (strip warna-warni)
  const warnaSachet = [0xd8262b, 0x111111, 0xf2c230, 0x8a4b2a, 0x1f4fa8, 0xe8e2d0];
  for (let r = 0; r < 6; r++) {
    const m = new THREE.MeshStandardMaterial({ color: warnaSachet[r], roughness: 0.4, metalness: 0.2 });
    for (let k = 0; k < 6; k++) { const s = box(0.1, 0.12, 0.008, m); s.position.set(-0.95 + r * 0.17, H - 0.12 - k * 0.125, D / 2 + 0.02); s.rotation.z = (k % 2 ? 1 : -1) * 0.04; grp.add(s); }
  }
  // rak belakang + barang
  const rak = box(W - 0.4, 0.04, 0.3, kayu); rak.position.set(0, 1.45, -D / 2 + 0.17); grp.add(rak);
  const warnaBarang = [0xf06a1c, 0x1f4fa8, 0xd8262b, 0x3ddc84, 0xf2c230, 0xffffff, 0x8a4b2a];
  for (let i = 0; i < 12; i++) { const b = box(0.11, 0.16 + (i % 3) * 0.04, 0.1, new THREE.MeshStandardMaterial({ color: warnaBarang[i % warnaBarang.length], roughness: 0.5 })); b.position.set(-0.9 + i * 0.165, 1.55 + (i % 3) * 0.02, -D / 2 + 0.17); grp.add(b); }
  // bangku panjang di depan
  const bk = box(1.8, 0.05, 0.3, kayu); bk.position.set(0, 0.45, D / 2 + 0.55); grp.add(bk);
  for (const x of [-0.8, 0.8]) for (const z of [-0.1, 0.1]) { const l = box(0.05, 0.45, 0.05, kayu); l.position.set(x, 0.225, D / 2 + 0.55 + z); grp.add(l); }
  return bayang(grp);
}

// papan menu berdiri (papan tulis hitam berkaki) khas warung
export function papanMenu(baris = ['MENU HARI INI', 'KOPI HITAM 5RB', 'ES TEH 4RB', 'MIE REBUS 8RB']) {
  const tex = kanvas(800, 1000, (g, W, H) => {
    g.fillStyle = '#20262b'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#a8763e'; g.lineWidth = 36; g.strokeRect(18, 18, W - 36, H - 36);
    tulisBaris(g, baris.map((t, i) => [t, i ? 1 : 1.2, i ? '#f4f1e6' : css(PALET.kuning)]), 40, 60, W - 80, H - 120, '#f4f1e6');
  });
  return papanTiang(tex, 0.62, 0.78, { y0: 0.55, tiang: 0x8a5a33, warnaBelakang: 0x8a5a33, label: 'menu: ' + baris[0] });
}

// ---------------------------------------------------------------- barang sehari-hari
export function galon() {
  const grp = new THREE.Group();
  const air = new THREE.MeshPhysicalMaterial({ color: 0x5aa8ff, roughness: 0.08, transparent: true, opacity: 0.7, clearcoat: 1 });
  const b = cyl(0.14, 0.42, air, 24); b.position.y = 0.21; grp.add(b);
  const leher = cyl(0.05, 0.08, air, 16); leher.position.y = 0.46; grp.add(leher);
  const tutup = cyl(0.055, 0.03, new THREE.MeshStandardMaterial({ color: 0x1f4fa8, roughness: 0.4 }), 16); tutup.position.y = 0.51; grp.add(tutup);
  return bayang(grp);
}

// kursi plastik khas (merah/biru/hijau)
export function kursiPlastik(warna = 0xd8262b) {
  const m = new THREE.MeshStandardMaterial({ color: warna, roughness: 0.35 });
  const grp = new THREE.Group();
  const duduk = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.04, 0.4, 2, 0.015), m); duduk.position.y = 0.44; grp.add(duduk);
  const sandar = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.36, 0.035, 2, 0.015), m); sandar.position.set(0, 0.66, -0.2); sandar.rotation.x = -0.12; grp.add(sandar);
  for (const x of [-0.18, 0.18]) for (const z of [-0.17, 0.17]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.44, 10), m); l.position.set(x * 1.06, 0.22, z * 1.06); l.rotation.set(z * 0.25, 0, -x * 0.25); grp.add(l);
  }
  return bayang(grp);
}

// meja kayu bertaplak kotak-kotak + gelas teh/kopi; kursi plastik opsional di dua sisi
export function meja({ w = 1.0, d = 0.6, kursi = true, taplak = '#d8262b' } = {}) {
  const grp = new THREE.Group();
  const kayu = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.8 });
  const tex = kanvas(256, 256, (g, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = taplak; g.globalAlpha = 0.85;
    for (let i = 0; i < 8; i++) { g.fillRect(i * 32, 0, 16, H); g.fillRect(0, i * 32, W, 16); }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 2);
  const atas = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  atas.position.y = 0.74; grp.add(atas);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = box(0.05, 0.72, 0.05, kayu); l.position.set(x * (w / 2 - 0.06), 0.36, z * (d / 2 - 0.06)); grp.add(l); }
  const gelas = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.45 });
  const teh = new THREE.MeshStandardMaterial({ color: 0x9a4b16, roughness: 0.3 });
  for (const x of [-0.22, 0.2]) {
    const g = cyl(0.035, 0.1, gelas, 16); g.position.set(x, 0.81, 0.05); grp.add(g);
    const isi = cyl(0.031, 0.07, teh, 16); isi.position.set(x, 0.795, 0.05); grp.add(isi);
  }
  if (kursi) for (const [x, r, c] of [[-w / 2 - 0.15, Math.PI / 2, 0xd8262b], [w / 2 + 0.15, -Math.PI / 2, 0x1f5fbf]]) {
    const k = kursiPlastik(c); k.position.set(x, 0, 0); k.rotation.y = r; grp.add(k);
  }
  return bayang(grp);
}

// pelat nomor Indonesia (hitam, tulisan putih)
function pelat(nomor) {
  const tex = kanvas(520, 160, (g, W, H) => {
    g.fillStyle = '#111111'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20);
    tulisBaris(g, [[nomor, 1, '#ffffff']], 0, 8, W, H - 16);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.062), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  return tandai(m, 'pelat: ' + nomor, tex, 0.2, 0.062, { z: 0.002, wajib: false });
}

function roda(r = 0.22, lebar = 0.08) {
  const grp = new THREE.Group();
  const ban = new THREE.Mesh(new THREE.TorusGeometry(r * 0.8, r * 0.22, 12, 32), new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.85 }));
  ban.scale.z = lebar / (r * 0.44); grp.add(ban);
  const velg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, lebar * 0.7, 20), new THREE.MeshStandardMaterial({ color: 0xc7ccd2, metalness: 0.8, roughness: 0.3 }));
  velg.rotation.x = Math.PI / 2; grp.add(velg);
  grp.rotation.y = Math.PI / 2;   // sumbu roda = x
  return grp;
}

// motor bebek/matic, menghadap +z. .roda = [depan, belakang] untuk diputar saat jalan
export function motor({ warna = 0xd8262b, nomor = 'B 1234 CKD' } = {}) {
  const grp = new THREE.Group();
  const cat = new THREE.MeshPhysicalMaterial({ color: warna, roughness: 0.3, clearcoat: 0.8 });
  const hitam = new THREE.MeshStandardMaterial({ color: 0x1e1f24, roughness: 0.6 });
  const krom = new THREE.MeshStandardMaterial({ color: 0xd4d8dc, metalness: 0.9, roughness: 0.25 });
  const rd = roda(0.22), rb = roda(0.22);
  rd.position.set(0, 0.22, 0.6); rb.position.set(0, 0.22, -0.55); grp.add(rd, rb);
  const badan = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.3, 0.8, 3, 0.1), cat); badan.position.set(0, 0.5, -0.2); grp.add(badan);
  const dek = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.06, 0.35, 2, 0.02), hitam); dek.position.set(0, 0.32, 0.22); grp.add(dek);
  const jok = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.08, 0.6, 3, 0.035), hitam); jok.position.set(0, 0.68, -0.25); grp.add(jok);
  const depan = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.5, 0.14, 3, 0.06), cat); depan.position.set(0, 0.62, 0.45); depan.rotation.x = -0.3; grp.add(depan);
  const garpu = cyl(0.02, 0.5, krom, 8); garpu.position.set(0, 0.45, 0.56); garpu.rotation.x = -0.3; grp.add(garpu);
  const stang = cyl(0.016, 0.62, krom, 8); stang.rotation.z = Math.PI / 2; stang.position.set(0, 0.92, 0.42); grp.add(stang);
  for (const s of [-1, 1]) { const sp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), krom); sp.position.set(s * 0.22, 1.02, 0.4); grp.add(sp); const tl = cyl(0.004, 0.12, krom, 4); tl.position.set(s * 0.22, 0.96, 0.41); grp.add(tl); }
  const lampu = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c0, emissiveIntensity: 0.6 }));
  lampu.scale.z = 0.5; lampu.position.set(0, 0.8, 0.53); grp.add(lampu);
  const knal = cyl(0.035, 0.45, krom, 12); knal.rotation.x = Math.PI / 2; knal.position.set(0.15, 0.28, -0.45); grp.add(knal);
  const pd = pelat(nomor); pd.position.set(0, 0.4, 0.72); grp.add(pd);
  const pb = pelat(nomor); pb.position.set(0, 0.5, -0.66); pb.rotation.y = Math.PI; grp.add(pb);
  grp.roda = [rd, rb];
  return bayang(grp);
}

// mobil bak terbuka (pick-up), menghadap +z; tulisan di pintu opsional (mis. 'CETAKINDS BANGUNAN')
export function mobilBak({ warna = 0xf4f4f0, nomor = 'B 9876 CKD', pintu = 'CETAKINDS', bawaan = true } = {}) {
  const grp = new THREE.Group();
  const cat = new THREE.MeshPhysicalMaterial({ color: warna, roughness: 0.35, clearcoat: 0.7 });
  const kaca = new THREE.MeshPhysicalMaterial({ color: 0x223040, roughness: 0.05, metalness: 0.3, clearcoat: 1 });
  const hitam = new THREE.MeshStandardMaterial({ color: 0x1e1f24, roughness: 0.7 });
  const kabin = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.9, 1.1, 3, 0.1), cat); kabin.position.set(0, 1.05, 1.0); grp.add(kabin);
  const kd = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.42, 0.04, 2, 0.02), kaca); kd.position.set(0, 1.25, 1.56); kd.rotation.x = -0.15; grp.add(kd);
  for (const s of [-1, 1]) { const ks = box(0.03, 0.36, 0.6, kaca); ks.position.set(s * 0.76, 1.27, 1.05); grp.add(ks); }
  const sasis = box(1.55, 0.25, 3.3, hitam); sasis.position.set(0, 0.48, 0.1); grp.add(sasis);
  const lantai = box(1.55, 0.06, 2.0, cat); lantai.position.set(0, 0.64, -0.6); grp.add(lantai);
  for (const s of [-1, 1]) { const dd = box(0.05, 0.42, 2.0, cat); dd.position.set(s * 0.75, 0.85, -0.6); grp.add(dd); }
  const blk = box(1.55, 0.42, 0.05, cat); blk.position.set(0, 0.85, -1.58); grp.add(blk);
  for (const [x, z] of [[-0.72, 1.0], [0.72, 1.0], [-0.72, -0.9], [0.72, -0.9]]) { const r = roda(0.3, 0.2); r.position.set(x, 0.3, z); grp.add(r); }
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c0, emissiveIntensity: 0.5 })); l.scale.z = 0.4; l.position.set(s * 0.55, 0.85, 1.56); grp.add(l); }
  const pd = pelat(nomor); pd.scale.setScalar(1.6); pd.position.set(0, 0.55, 1.6); grp.add(pd);
  const pb = pelat(nomor); pb.scale.setScalar(1.6); pb.position.set(0, 0.6, -1.61); pb.rotation.y = Math.PI; grp.add(pb);
  if (pintu) for (const s of [-1, 1]) {
    const tex = kanvas(800, 240, (g, W, H) => tulisBaris(g, [[pintu, 1, '#1f4fa8']], 0, 0, W, H), { transparan: true });
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.19), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
    t.position.set(s * 0.756, 0.85, 1.0); t.rotation.y = s * Math.PI / 2; grp.add(t); tandai(t, 'mobil: ' + pintu, tex, 0.62, 0.19, { z: 0.002, wajib: false });
  }
  if (bawaan) {   // muatan: karung semen + pipa
    const kr = new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.9 });
    for (let i = 0; i < 4; i++) { const k = box(0.55, 0.16, 0.38, kr, 0.06); k.position.set(-0.35 + (i % 2) * 0.62, 0.75 + Math.floor(i / 2) * 0.16, -0.3); grp.add(k); }
    for (let i = 0; i < 3; i++) { const p = cyl(0.04, 1.8, mats().pipe, 10); p.rotation.x = Math.PI / 2; p.position.set(-0.4 + i * 0.09, 0.72, -0.85); grp.add(p); }
  }
  return bayang(grp);
}

// ---------------------------------------------------------------- pakaian (tanpa mengubah bentuk tokoh)
// Tulisan sablon di dada kaus/rompi tokoh makeStick/worker: mengikuti lengkung badan, ikut membungkuk bersama dada.
export function kaosTulisan(st, teks = 'CETAKINDS', { warna = '#ffffff', y = 0.045, tinggi = 0.13 } = {}) {
  const tex = kanvas(1024, 256, (g, W, H) => tulisBaris(g, [[teks, 1, warna]], 0, 0, W, H, warna, 0.02), { transparan: true });
  const busur = 1.9;
  const geo = new THREE.CylinderGeometry(0.152, 0.152, tinggi, 24, 1, true, -busur / 2, busur);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.scale.set(1.12, 1, 0.76); m.position.y = y; m.renderOrder = 2;
  const titik = [];
  for (const fy of [-0.3, 0.3]) for (const a of [-0.45, -0.22, 0, 0.22, 0.45]) titik.push([Math.sin(a) * 0.153, fy * tinggi, Math.cos(a) * 0.153]);
  tandai(m, 'kaos: ' + teks, tex, 0.152 * busur, tinggi, { titik });
  st.j.chest.add(m);
  return m;
}

// Motif batik (parang miring + titik) sebagai tekstur kaus. Kembalikan material; pakai: makeStick({ shirt }) lalu
// batik(st) mengganti material kaus tokoh itu saja.
let _batikTex = null;
export function batikTex() {
  if (_batikTex) return _batikTex;
  // parang (pita S miring berulang) + titik isen-isen, cokelat sogan & krem
  _batikTex = kanvas(512, 512, (g, W, H) => {
    g.fillStyle = '#5a2e14'; g.fillRect(0, 0, W, H);
    const pita = 64;
    for (let i = -8; i < 16; i++) {
      g.save(); g.translate(i * pita, 0); g.transform(1, 0, -1, 1, 0, 0);   // miring 45 derajat
      g.fillStyle = '#c99a52'; g.fillRect(0, 0, pita * 0.42, H * 2);
      g.fillStyle = '#5a2e14';
      for (let y = 0; y < H * 2; y += pita) { g.beginPath(); g.arc(pita * 0.21, y + pita * 0.5, pita * 0.15, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#f2dfb4';
      for (let y = 0; y < H * 2; y += pita / 2) { g.beginPath(); g.arc(pita * 0.7, y, 4, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
  });
  _batikTex.wrapS = _batikTex.wrapT = THREE.RepeatWrapping; _batikTex.repeat.set(3, 3);
  return _batikTex;
}
export function batik(st) {
  const m = new THREE.MeshStandardMaterial({ map: batikTex(), roughness: 0.85 });
  const ganti = (o) => { if (o.isMesh && !o.userData.ink && o.material && o.material.color && o.material.bumpMap && !o.material.map) o.material = m; };
  // hanya bagian kaus (spine + chest tanpa kepala/leher; lengan atas)
  st.j.spine.children.forEach(ganti);
  st.j.chest.children.forEach(ganti);
  for (const k of ['lSh', 'rSh']) if (st.j[k]) st.j[k].children.forEach(ganti);
  return m;
}

// ---------------------------------------------------------------- latar lokasi (pengganti site() di luar proyek)
function langit(scene, { atas = 0x4f93dc, tengah = 0x7fb2e6, cakrawala = 0xf1d9b8, tanah = 0xbfae94 } = {}) {
  const u = scene.userData.sky.material.uniforms;
  u.top.value.set(atas); u.mid.value.set(tengah); u.horizon.value.set(cakrawala); u.floorC.value.set(tanah);
}
function tanahDatar(scene, warna) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: warna, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.position.y = -0.002; g.receiveShadow = true; scene.add(g);
}
// rumah kampung: dinding bercat, atap genteng pelana, jendela, pintu
export function rumah({ warna = 0xf2e6c9, atap = 0xa8462c, w = 3.0, h = 2.4, d = 3 } = {}) {
  const grp = new THREE.Group();
  const dinding = box(w, h, d, new THREE.MeshStandardMaterial({ color: warna, roughness: 0.9 })); dinding.position.y = h / 2; grp.add(dinding);
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.25, 0); sh.lineTo(0, 1.1); sh.lineTo(w / 2 + 0.25, 0); sh.closePath();
  const ag = new THREE.ExtrudeGeometry(sh, { depth: d + 0.4, bevelEnabled: false }); ag.translate(0, 0, -(d + 0.4) / 2);
  const a = new THREE.Mesh(ag, new THREE.MeshStandardMaterial({ color: atap, roughness: 0.75 })); a.position.y = h; grp.add(a);
  const kusen = new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.7 });
  const kaca = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.2, metalness: 0.2 });
  const pintu = box(0.8, 1.9, 0.06, kusen); pintu.position.set(-w * 0.18, 0.95, d / 2 + 0.01); grp.add(pintu);
  for (const x of [w * 0.22]) { const jn = box(0.9, 0.8, 0.06, kaca); jn.position.set(x, 1.35, d / 2 + 0.01); grp.add(jn); const kb = box(1.0, 0.08, 0.1, kusen); kb.position.set(x, 0.92, d / 2 + 0.03); grp.add(kb); }
  return bayang(grp);
}
// tiang listrik beton + kabel melintang (detail jalan/kampung Indonesia)
export function tiangListrik({ tinggi = 5.5, kabelKe = 6 } = {}) {
  const grp = new THREE.Group();
  const t = cyl(0.09, tinggi, mats().conc, 10); t.position.y = tinggi / 2; grp.add(t);
  const lengan = box(1.0, 0.08, 0.08, mats().pipe); lengan.position.y = tinggi - 0.3; grp.add(lengan);
  for (const x of [-0.4, 0, 0.4]) { const k = cyl(0.008, kabelKe, mats().wire, 4); k.rotation.z = Math.PI / 2; k.position.set(x * 0.1 + kabelKe / 2, tinggi - 0.25 - Math.abs(x) * 0.2, x); grp.add(k); }
  return bayang(grp);
}
// pohon pisang sederhana
export function pohonPisang() {
  const grp = new THREE.Group();
  const batang = cyl(0.09, 1.6, new THREE.MeshStandardMaterial({ color: 0x8a9a4a, roughness: 0.8 }), 10); batang.position.y = 0.8; grp.add(batang);
  const daun = new THREE.MeshStandardMaterial({ color: 0x3f8f3a, roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.PlaneGeometry(0.35, 1.2); g.translate(0, 0.6, 0);
    const l = new THREE.Mesh(g, daun); l.position.y = 1.55; l.rotation.set(0.9 + (i % 2) * 0.3, i * 1.05, 0); grp.add(l);
  }
  return bayang(grp);
}
// ruko berpapan nama (deretan toko di pinggir jalan)
export function ruko(nama = 'TOKO BANGUNAN', { warna = 0xe9e4da, papan = '#1f4fa8', fg = '#ffffff', w = 2.3 } = {}) {
  const grp = new THREE.Group();
  const bd = box(w, 4.2, 3, new THREE.MeshStandardMaterial({ color: warna, roughness: 0.9 })); bd.position.y = 2.1; grp.add(bd);
  const rolling = box(w - 0.5, 2.2, 0.05, new THREE.MeshStandardMaterial({ color: 0xb8bec4, metalness: 0.5, roughness: 0.4 })); rolling.position.set(0, 1.1, 1.51); grp.add(rolling);
  const tex = kanvas(1400, 420, (g, W, H) => { g.fillStyle = papan; g.fillRect(0, 0, W, H); tulisBaris(g, nama.split('\n').map((t) => [t, 1, fg]), 0, 0, W, H); });
  const p = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.66, 0.06), [null, null, null, null, matTeks(tex, { emissive: 0.25 }), null].map((m) => m || new THREE.MeshStandardMaterial({ color: 0x333333 })));
  p.position.set(0, 2.65, 1.55); grp.add(p); tandai(p, 'ruko: ' + nama.replace('\n', ' '), tex, w - 0.2, 0.66, { z: 0.032, latar: true });
  const jn = box(w - 0.8, 0.8, 0.05, new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.2 })); jn.position.set(0, 3.5, 1.51); grp.add(jn);
  return bayang(grp);
}

// lokasi(scene, jenis): latar lengkap. proyek = site() dari cetakinds; kampung (warung/rumah); jalan (aspal + ruko)
export function lokasi(scene, jenis = 'proyek', opt = {}) {
  if (jenis === 'proyek') { site(scene, opt); return; }
  if (jenis === 'jalan') {
    langit(scene, { tanah: 0x9a9a96 }); tanahDatar(scene, 0xb9b3a6);
    const aspal = new THREE.Mesh(new THREE.PlaneGeometry(60, 3.4), new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.92 }));
    aspal.rotation.x = -Math.PI / 2; aspal.position.set(0, 0.001, -2.6); aspal.receiveShadow = true; scene.add(aspal);
    const putih = new THREE.MeshBasicMaterial({ color: 0xf2f2ea });
    for (let x = -14; x < 14; x += 2) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.1), putih); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.003, -2.6); scene.add(m); }
    const trotoar = box(60, 0.15, 1.6, new THREE.MeshStandardMaterial({ color: 0xc7c2b8, roughness: 0.9 })); trotoar.position.set(0, 0.075, -5.1); scene.add(trotoar);
    const kerb = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 }), kerbP = new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.8 });
    for (let x = -14; x < 14; x += 0.8) { const k = box(0.4, 0.16, 0.12, (Math.round(x / 0.4) % 2) ? kerb : kerbP); k.position.set(x, 0.08, -4.32); scene.add(k); }
    const nama = opt.ruko || ['APOTEK\nSEHAT', 'TOKO\nBANGUNAN', 'BENGKEL\nMOTOR', 'WARTEG\nBAHARI'];
    const warna = ['#1d9a52', '#1f4fa8', '#d8262b', '#f08a24'];
    nama.forEach((n, i) => { const r = ruko(n, { papan: warna[i % 4] }); r.position.set((i - (nama.length - 1) / 2) * 2.4 + 0.2, 0, -7.5); scene.add(r); });
    const tl = tiangListrik(); tl.position.set(-1.8, 0, -4.6); scene.add(tl);
  } else {   // kampung
    langit(scene); tanahDatar(scene, 0xc2ab86);
    const paving = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.2), new THREE.MeshStandardMaterial({ color: 0x9d9a94, roughness: 0.9 }));
    paving.rotation.x = -Math.PI / 2; paving.position.set(0, 0.001, 1.6); paving.receiveShadow = true; scene.add(paving);
    const rumahW = [[0xf2e6c9, 0xa8462c], [0xcfe6d8, 0x8a3b26], [0xf6d2c0, 0xb5532f], [0xdfe3f0, 0x9c4128]];
    rumahW.forEach(([w, a], i) => { const r = rumah({ warna: w, atap: a }); r.position.set((i - 1.5) * 3.6, 0, -7.5); scene.add(r); });
    for (const [x, z] of [[-2.8, -4.8], [3.2, -5.4]]) { const p = pohonPisang(); p.position.set(x, 0, z); scene.add(p); }
    const tl = tiangListrik(); tl.position.set(2.2, 0, -5.0); scene.add(tl);
  }
  const key = scene.userData.key; key.color.set(0xfff0dc); key.intensity = 2.3;
}

// ---------------------------------------------------------------- set lokasi otomatis dari naskah
// Kata kunci naskah -> set properti. Dipakai saat menulis adegan: dressing(scene, teksKalimat) memasang detail latar
// yang relevan di belakang subjek (z negatif) tanpa menghalangi tokoh di tengah. Kembalikan daftar objek terpasang.
export const KATA_LOKASI = {
  proyek: ['proyek', 'bangunan', 'konstruksi', 'kuli', 'tukang', 'mandor', 'perancah', 'helm', 'k3', 'gedung', 'cor', 'semen'],
  warung: ['warung', 'jajan', 'kopi', 'gorengan', 'makan', 'warteg', 'mie', 'teh', 'nongkrong', 'pedagang', 'jualan', 'toko'],
  jalan: ['jalan', 'motor', 'ojek', 'ojol', 'macet', 'lalu lintas', 'kendaraan', 'mobil', 'angkot', 'parkir', 'pengendara'],
};
export function lokasiDariTeks(teks) {
  const t = ' ' + String(teks || '').toLowerCase() + ' ';
  let best = null, n = 0;
  for (const [lok, kata] of Object.entries(KATA_LOKASI)) {
    const c = kata.filter((k) => new RegExp('(^|[^a-z0-9])' + k).test(t)).length;   // cocok di awal kata
    if (c > n) { best = lok; n = c; }
  }
  return best;
}
// Tata letak mengikuti bingkai 9:16 yang sempit (kamera bawaan [0.3, 2.0, 6.6] menatap [0.1, 1.1, -1.2]: lebar terlihat
// ±1,4 m di z -1,8 dan ±1,7 m di z -3,5). Tokoh berdiri di x -0,6..0,6, z 0..0,8; properti di belakang & tepi.
// latar: true juga memasang latar lokasi (lokasi()) — tanpa site() terpisah.
export function dressing(scene, lokasiAtauTeks, { nama, kegiatan, latar = false } = {}) {
  const lok = KATA_LOKASI[lokasiAtauTeks] ? lokasiAtauTeks : lokasiDariTeks(lokasiAtauTeks);
  if (latar && lok) lokasi(scene, lok === 'warung' ? 'kampung' : lok);
  const pasang = (o, x, z, ry = 0, sk = 1) => { o.position.set(x, 0, z); o.rotation.y = ry; o.scale.setScalar(sk); scene.add(o); return o; };
  const out = [];
  if (lok === 'proyek') {
    out.push(pasang(papanProyek({ ...(kegiatan ? { kegiatan } : {}), y0: 1.75 }), 0.05, -2.4, 0, 0.85));   // di atas kepala tokoh
    out.push(pasang(rambu('helm', null, { tinggi: 1.65 }), -1.0, -1.6, 0.35, 1.4));   // papan di atas bahu tokoh
  } else if (lok === 'warung') {
    out.push(pasang(warung(nama ? { nama } : {}), 0.1, -2.5));
    out.push(pasang(meja(), -1.15, -0.55, 0.5, 0.9));
    out.push(pasang(papanMenu(), 0.05, -1.6, 0, 1.2));   // di antara dua tokoh
    out.push(pasang(motor(), 1.3, -0.7, -0.8));
    out.push(pasang(bendera(), -1.55, -3.6));
  } else if (lok === 'jalan') {
    out.push(pasang(motor({ warna: 0x1f5fbf, nomor: 'D 4521 CKD' }), -1.15, -1.7, Math.PI / 2 + 0.5));
    out.push(pasang(mobilBak(), 1.0, -3.6, -Math.PI / 2, 0.9));
    out.push(pasang(rambu('kerja', 'HATI-HATI DI JALAN', { tinggi: 1.65 }), 1.0, -1.6, -0.35, 1.4));
  }
  return out;
}
