// ---------- rol09: Kenapa rol mesin cetak bisa menarik tangan? ----------
// Waktu = detik VO olahan (VO/olahan/rol09_olah.wav). Bagian 24,37-33,23 = kartun-3d (bukan di sini).
// Takarir & chip dari Remotion (NO_CAP): subjek di y 200-1200. Logo CTA Remotion di y 170-430 (CTA: atas dikosongkan).
// Tanpa luka: tangan tidak pernah digambar masuk ke celah rol.

const JOKO = { hat: NOHAT, cols: ['#2f5aa8', '#2f5aa8'], belt: true };
const pop = (t, a) => P(t, a, .3);
const GREEN = '#2f7a6d', NIPRED = '#ff3b30';

function cap(ctx, o) {   // topi kerja oranye (sama dengan tokoh 3D)
  const [hx, hy] = headPos(o), r = .19 * o.s, lw = o.s * .017, f = o.flip || 1;
  ctx.beginPath(); ctx.arc(hx, hy - r * .3, r * 1.0, Math.PI, 0); ctx.closePath(); fillStroke(ctx, '#f08a24', lw);
  ctx.beginPath(); ctx.ellipse(hx + f * r * .75, hy - r * .32, r * .62, r * .14, 0, 0, TAU); fillStroke(ctx, '#f08a24', lw);
  circle(ctx, hx, hy - r * 1.28, r * .1); fillStroke(ctx, '#f08a24', lw);
}
function joko(ctx, o) { drawStick(ctx, C(JOKO, o)); cap(ctx, o); }

// mesin dua rol tampak samping: rol atas baja, rol bawah bertinta, panah arah putar, titik jepit
function rollers(ctx, x, y, r, t, o = {}) {
  const spin = (o.spin ?? 1) * t * 5;
  // rangka
  rrect(ctx, x - r * 1.6, y - r * 2.4, r * 3.2, r * 4.6, r * .3); fillStroke(ctx, GREEN, 8);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; rrect(ctx, x - r * 1.45, y - r * 2.25, r * .6, r * 4.3, r * .2); ctx.fill();
  for (const [cy, col, dir] of [[y - r, '#b8c0ca', -1], [y + r, '#26305a', 1]]) {
    circle(ctx, x, cy, r); fillStroke(ctx, col, 8);
    ctx.save(); circle(ctx, x, cy, r); ctx.clip();
    for (let i = 0; i < 6; i++) { const a = spin * dir + i / 6 * TAU; line(ctx, x + Math.cos(a) * r * .25, cy + Math.sin(a) * r * .25, x + Math.cos(a) * r, cy + Math.sin(a) * r, 6, col === '#26305a' ? 'rgba(120,140,255,.45)' : 'rgba(255,255,255,.55)'); }
    if (o.dirty && col !== '#26305a') for (let i = 0; i < 5; i++) { const a = spin * dir + i * 1.3; ellipse(ctx, x + Math.cos(a) * r * .6, cy + Math.sin(a) * r * .6, r * .16, r * .09, a); ctx.fillStyle = 'rgba(40,50,140,.55)'; ctx.fill(); }
    ctx.restore();
    circle(ctx, x, cy, r * .16); fillStroke(ctx, '#e6e9ee', 6);
    if (o.arrows) {   // panah putar: atas searah jarum jam ke celah, bawah berlawanan
      ctx.save(); ctx.globalAlpha = o.arrows; ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      const a0 = dir < 0 ? -2.4 : 2.4, a1 = dir < 0 ? -.5 : .5;
      ctx.beginPath(); ctx.arc(x, cy, r * 1.25, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
      const ea = dir < 0 ? a1 : a1; const ex = x + Math.cos(ea) * r * 1.25, ey = cy + Math.sin(ea) * r * 1.25;
      path(ctx, [[ex + 22, ey + (dir < 0 ? -6 : 6)], [ex - 14, ey - 22 * (dir < 0 ? -1 : 1) * -1], [ex - 14, ey + 22 * (dir < 0 ? -1 : 1) * -1]]); ctx.fillStyle = '#ffd23a'; ctx.fill();
      ctx.restore();
    }
  }
  if (o.nip) {   // titik jepit: sisi kanan celah, berdenyut
    const k = o.nip * (.75 + .25 * Math.sin(t * 9));
    ctx.save(); ctx.globalAlpha = k; const g = ctx.createRadialGradient(x + r * .25, y, 0, x + r * .25, y, r * .9); g.addColorStop(0, 'rgba(255,59,48,.9)'); g.addColorStop(1, 'rgba(255,59,48,0)');
    ctx.fillStyle = g; circle(ctx, x + r * .25, y, r * .9); ctx.fill(); ctx.restore();
    for (let i = 0; i < 3; i++) { const ph = (t * 1.2 + i / 3) % 1; ctx.save(); ctx.globalAlpha = o.nip * (1 - ph); path(ctx, [[x + r * (1.6 - ph * 1.3), y - 20], [x + r * (1.6 - ph * 1.3) - 26, y], [x + r * (1.6 - ph * 1.3), y + 20]], false); ctx.lineWidth = 10; ctx.strokeStyle = NIPRED; ctx.stroke(); ctx.restore(); }
  }
  if (o.guard != null) {   // pelindung kuning-hitam: 0 = menutup, 1 = terbuka
    ctx.save(); ctx.translate(x + r * 1.5, y - r * 2.1); ctx.rotate(-o.guard * 1.4);
    rrect(ctx, -r * 2.9, -16, r * 2.9, 32, 10); fillStroke(ctx, '#f2c230', 6);
    ctx.save(); rrect(ctx, -r * 2.9, -16, r * 2.9, 32, 10); ctx.clip(); ctx.fillStyle = INK; for (let i = 0; i < 14; i++) { path(ctx, [[-r * 2.9 + i * 34, 16], [-r * 2.9 + i * 34 + 16, 16], [-r * 2.9 + i * 34 + 34, -16], [-r * 2.9 + i * 34 + 18, -16]]); ctx.fill(); } ctx.restore();
    ctx.restore();
  }
}
function rag(ctx, x, y, s, rot = 0, tug = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(-s * .5, -s * .4); ctx.quadraticCurveTo(0, -s * .55, s * .5 + tug * s * .4, -s * .35 + tug * s * .1);
  ctx.quadraticCurveTo(s * .45 + tug * s * .2, s * .1, s * .55 + tug * s * .3, s * .45); ctx.quadraticCurveTo(0, s * .3, -s * .5, s * .5); ctx.quadraticCurveTo(-s * .4, 0, -s * .5, -s * .4);
  fillStroke(ctx, '#dfe9ee', s * .05);
  for (let i = 0; i < 3; i++) { ellipse(ctx, -s * .2 + i * s * .2, -s * .05 + (i % 2) * s * .15, s * .1, s * .06, i); ctx.fillStyle = 'rgba(40,50,140,.35)'; ctx.fill(); }
  ctx.restore();
}
function warnSign(ctx, x, y, s, k = 1) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  path(ctx, [[0, -s], [s * 1.05, s * .75], [-s * 1.05, s * .75]]); ctx.lineJoin = 'round'; fillStroke(ctx, '#ffd23a', s * .1);
  text(ctx, '!', 0, s * .45, s * 1.1, INK, null, 0); ctx.restore();
}
function card(ctx, x, y, w, h, k, col = '#fff') { if (k <= 0) return false; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); rrect(ctx, -w / 2, -h / 2, w, h, 34); fillStroke(ctx, col, 8); return true; }
function wrench(ctx, s) { ctx.save(); ctx.rotate(-.7); rrect(ctx, -s * .1, -s * .1, s * .2, s * .9, s * .08); fillStroke(ctx, '#9aa4b2', s * .05); circle(ctx, 0, -s * .1, s * .26); fillStroke(ctx, '#9aa4b2', s * .05); rrect(ctx, -s * .09, -s * .42, s * .18, s * .3, 4); ctx.fillStyle = '#fff3d6'; ctx.fill(); ctx.restore(); }
function jam(ctx, s, t) { rrect(ctx, -s * .7, -s * .45, s * 1.4, s * .9, 16); fillStroke(ctx, '#9aa4b2', 7); for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(-s * .3 + i * s * .3, -s * .1 + Math.sin(t * 6 + i) * 4); ctx.rotate(-.3 + i * .3); rrect(ctx, -s * .25, -s * .32, s * .5, s * .64, 6); fillStroke(ctx, '#fff', 6); ctx.restore(); } }
function factoryBg(ctx) {
  bg(ctx, '#c9d3dc', '#aab6c2');
  ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 4; i++) rrect(ctx, 60 + i * 260, 120, 180, 260, 16), ctx.fill();
  ctx.fillStyle = '#8d97a3'; ctx.fillRect(0, 1100, W, H - 1100); ctx.fillStyle = '#f2c230'; ctx.fillRect(0, 1130, W, 14);
}
function switchBox(ctx, x, y, on, locked = 0) {
  rrect(ctx, x - 110, y - 150, 220, 300, 26); fillStroke(ctx, '#e8ecf1', 8);
  rrect(ctx, x - 50, y - 90, 100, 180, 20); fillStroke(ctx, '#2b2f3a', 7);
  rrect(ctx, x - 36, on ? y - 78 : y - 2, 72, 80, 14); fillStroke(ctx, on ? '#3fa35b' : '#e0392f', 6);
  text(ctx, on ? 'ON' : 'OFF', x, y + 120, 34, INK, null, 0);
  if (locked > 0) {
    ctx.save(); ctx.translate(x + 70, y + 40); ctx.scale(locked, locked);
    ctx.beginPath(); ctx.arc(0, -36, 30, Math.PI, 0); ctx.lineWidth = 14; ctx.strokeStyle = '#9aa4b2'; ctx.stroke();
    rrect(ctx, -46, -36, 92, 78, 14); fillStroke(ctx, '#e0392f', 7); circle(ctx, 0, 0, 10); ctx.fillStyle = INK; ctx.fill();
    rrect(ctx, 40, 10, 90, 120, 10); fillStroke(ctx, '#ffd23a', 6); text(ctx, 'JANGAN', 85, 56, 20, INK, null, 0); text(ctx, 'NYALAKAN', 85, 84, 17, INK, null, 0);
    ctx.restore();
  }
}

const SHOTS = [];
const shot = (start, end, tr, draw) => SHOTS.push({ start, end, tr, draw });

// 1 · hook: mengelap rol yang berputar -> kain tertarik (0-4,23)
shot(0, 4.23, null, (ctx, lt, t) => {
  factoryBg(ctx); pushIn(ctx, lt, 4.2, .06, 600, 760);
  const sk = shake(t, 10 * E(t, 3.1, 3.2) * (1 - E(t, 3.5, 4))); ctx.translate(sk[0], sk[1]);
  const tug = E(t, 3.0, 3.5);
  rollers(ctx, 700, 760, 150, t, { dirty: true, nip: E(t, 3.0, 3.3) });
  const wipe = Math.sin(t * 9) * 18 * (1 - tug);
  const hx = lerp(520, 560, tug), hy = 760 + wipe;
  joko(ctx, { x: 270, y: 1150, s: 620, face: { eyes: t > 3.1 ? 'wide' : 'normal', mouth: t > 3.1 ? 'o' : 'flat', look: [.8, -.1] },
    lean: tug * .08, arms: { L: [.3, -.1], R: { ik: [(hx - 270) / 620, (hy - 1150) / 620] } } });
  rag(ctx, hx + 60 + tug * 60, hy, 120, .2, tug);
  if (t > 3.1) { warnSign(ctx, 840, 330, 110, pop(t, 3.15)); }
});
// 2 · Pak Joko, operator mesin cetak, sedang buru-buru (4,23-7,6)
shot(4.23, 7.6, 'whip', (ctx, lt, t) => {
  bg(ctx, '#ffe9a8', '#ffc26b'); pushIn(ctx, lt, 3.4, .05);
  const run = t > 6.8;
  joko(ctx, { x: 500, y: 1180, s: 640, face: { eyes: run ? 'wide' : 'normal', mouth: run ? 'o' : 'smile', look: [.4, -.1], browAng: run ? .3 : 0 },
    lean: run ? .12 : 0, legs: run ? { L: [.5 * Math.sin(t * 16), -.3], R: [-.5 * Math.sin(t * 16), -.3] } : undefined, arms: { L: [.6, -.3], R: [run ? 2.2 : .5, -.3] } });
  pill(ctx, 'Pak Joko', 500, 240, 64, INK, '#fff', pop(t, 4.75));
  pill(ctx, 'operator mesin cetak', 500, 340, 44, '#2f7a6d', '#fff', pop(t, 5.5));
  if (run) { for (let i = 0; i < 4; i++) line(ctx, 180 - i * 20, 760 + i * 70, 60 - i * 20, 760 + i * 70, 10, 'rgba(34,28,34,.5)'); sweat(ctx, 700, 540, 40, E(t, 6.9, 7.1)); }
  // jam berdetak
  const ck = pop(t, 6.7); if (ck > 0) { ctx.save(); ctx.translate(860, 640); ctx.scale(ck, ck); circle(ctx, 0, 0, 90); fillStroke(ctx, '#fff', 8); line(ctx, 0, 0, 0, -60, 10); const a = t * 6; line(ctx, 0, 0, Math.sin(a) * 70, -Math.cos(a) * 70, 7, '#e0392f'); ctx.restore(); }
});
// 3 · Rol kotor tinta, mesin masih berputar (7,6-10,53)
shot(7.6, 10.53, 'whip', (ctx, lt, t) => {
  factoryBg(ctx); pushIn(ctx, lt, 2.9, .07, 540, 760);
  rollers(ctx, 540, 760, 200, t, { dirty: true, arrows: E(t, 9.3, 9.6) });
  pill(ctx, 'kotor tinta', 300, 330, 50, '#26305a', '#fff', pop(t, 8.1));
  // lampu ON berkedip
  const on = pop(t, 9.3); if (on > 0) { ctx.save(); ctx.translate(850, 330); ctx.scale(on, on); circle(ctx, 0, 0, 56); fillStroke(ctx, Math.sin(t * 10) > 0 ? '#5fe07a' : '#3fa35b', 8); text(ctx, 'ON', 0, 12, 40, '#fff', null, 0); ctx.restore(); }
});
// 4 · tidak mematikan mesin, membuka pelindung, mengelap pakai kain (10,53-14,53)
shot(10.53, 14.53, 'whip', (ctx, lt, t) => {
  factoryBg(ctx); pushIn(ctx, lt, 4, .05, 600, 760);
  if (t < 11.9) {
    switchBox(ctx, 540, 700, true);
    mark(ctx, 760, 520, 80, false, pop(t, 11.0));
    pill(ctx, 'tidak dimatikan', 540, 1000, 48, '#e0392f', '#fff', pop(t, 11.1));
    return;
  }
  rollers(ctx, 700, 760, 150, t, { dirty: true, guard: E(t, 12.2, 12.7) });
  const wipe = t > 13.0 ? Math.sin(t * 9) * 18 : 0;
  joko(ctx, { x: 270, y: 1150, s: 620, face: { eyes: 'normal', mouth: 'flat', look: [.8, -.2] },
    arms: { L: [.3, -.1], R: { ik: [(t > 12.9 ? 520 - 270 : 450 - 270) / 620, (760 + wipe - 1150) / 620] } } });
  if (t > 12.9) rag(ctx, 580, 760 + wipe, 120, .2);
  if (t > 12.25 && t < 12.9) ripple(ctx, 760, 420, t, 12.3, 'rgba(242,194,48,.9)', 160);
});
// 5 · Kedengarannya biasa, kan? (14,53-16,07)
shot(14.53, 16.07, null, (ctx, lt, t) => {
  bg(ctx, '#e6f0ff', '#b9cdf0'); pushIn(ctx, lt, 1.5, .06);
  joko(ctx, { x: 540, y: 1180, s: 720, face: { eyes: 'normal', mouth: 'smirk', look: [0, 0] }, arms: { L: [1.9, -1.2], R: [1.9, -1.2] } });
  bubble(ctx, 780, 340, 300, 150, pop(t, 14.7), 640, 520);
  if (t > 14.8) text(ctx, 'biasa?', 780, 356, 60, INK, null, 0);
});
// 6 · Tapi menurut OSHA: jari bisa terluka parah, bahkan terputus (16,07-22,17)
shot(16.07, 22.17, 'whip', (ctx, lt, t) => {
  bg(ctx, '#2a3150', '#45507a'); pushIn(ctx, lt, 6, .04);
  warnSign(ctx, 540, 460, 190, pop(t, 16.3));
  pill(ctx, 'OSHA', 540, 760, 72, '#fff', INK, pop(t, 16.6));
  pill(ctx, 'lembaga keselamatan kerja AS', 540, 870, 40, '#3a4466', '#fff', pop(t, 17.3));
  if (t > 19.9) {   // ikon tangan bersarung + tanda bahaya (tanpa luka)
    const k = pop(t, 19.95);
    ctx.save(); ctx.translate(540, 1110); ctx.scale(k, k);
    rrect(ctx, -70, -40, 140, 150, 50); fillStroke(ctx, '#f6f1e8', 8);
    for (let i = 0; i < 4; i++) { rrect(ctx, -66 + i * 36, -140 + Math.abs(i - 1.5) * 18, 30, 120, 15); fillStroke(ctx, '#f6f1e8', 7); }
    rrect(ctx, 64, -10, 70, 30, 15); fillStroke(ctx, '#f6f1e8', 7);
    ctx.restore();
    for (const a of [20.3, 20.6, 21.1, 21.4]) ripple(ctx, 540, 1060, t, a, 'rgba(255,59,48,.85)', 200);
    bigText(ctx, 'BAHAYA', 540, 640, 72, pop(t, 21.1), -.04, '#ff6b60');
  }
});
// 7 · Nah, masalahnya ada di titik jepit (22,17-24,37)
shot(22.17, 24.37, 'whip', (ctx, lt, t) => {
  factoryBg(ctx); pushIn(ctx, lt, 2.2, .08, 560, 760);
  rollers(ctx, 540, 760, 210, t, { nip: E(t, 23.3, 23.6) });
  pill(ctx, 'titik jepit', 800, 470, 56, NIPRED, '#fff', pop(t, 23.4));
  if (t > 23.4) { line(ctx, 760, 520, 610, 720, 8, NIPRED); }
});
// 11 · Kalau tangan masih memegangnya, tangan ikut terbawa (33,23-36,17): diagram, berhenti sebelum celah
shot(33.23, 36.17, 'whip', (ctx, lt, t) => {
  factoryBg(ctx); pushIn(ctx, lt, 2.9, .05, 560, 760);
  rollers(ctx, 420, 760, 170, t, { nip: 1 });
  const pull = E(t, 34.6, 35.4);
  // kain menegang dari celah ke tangan; tangan (lingkaran sarung) terseret mendekat lalu dibekukan
  const hx = lerp(900, 720, pull), hy = 760;
  ctx.save(); ctx.beginPath(); ctx.moveTo(470, 740); ctx.quadraticCurveTo(lerp(700, 600, pull), lerp(820, 770, pull), hx - 40, hy - 30); ctx.lineTo(hx - 40, hy + 30); ctx.quadraticCurveTo(lerp(690, 600, pull), lerp(860, 790, pull), 470, 780); ctx.closePath(); fillStroke(ctx, '#dfe9ee', 7); ctx.restore();
  line(ctx, hx, hy, 1120, hy + 120, 34);
  circle(ctx, hx, hy, 52); fillStroke(ctx, '#f6f1e8', 8);
  for (let i = 0; i < 3; i++) { const ph = (t * 1.5 + i / 3) % 1; ctx.save(); ctx.globalAlpha = (1 - ph) * pull; path(ctx, [[hx - 110 - ph * 120, hy - 26], [hx - 140 - ph * 120, hy], [hx - 110 - ph * 120, hy + 26]], false); ctx.lineWidth = 10; ctx.strokeStyle = NIPRED; ctx.stroke(); ctx.restore(); }
  if (t > 35.3) { mark(ctx, 720, 560, 80, false, pop(t, 35.35)); bigText(ctx, 'ikut terbawa', 600, 1060, 70, pop(t, 35.35), -.04, '#ffd23a'); }
});
// 12 · HSE Inggris: titik jepit rol = penyebab umum kecelakaan mesin cetak (36,17-42,67)
shot(36.17, 42.67, 'whip', (ctx, lt, t) => {
  bg(ctx, '#e6f0ff', '#b9cdf0'); pushIn(ctx, lt, 6.5, .04);
  pill(ctx, 'HSE · Inggris', 540, 300, 64, '#2a3f8f', '#fff', pop(t, 37.9));
  // papan laporan + daftar penyebab
  const k = pop(t, 38.4);
  if (card(ctx, 540, 720, 820, 560, k)) {
    text(ctx, 'Penyebab umum kecelakaan', 0, -210, 44, INK, null, 0);
    text(ctx, 'mesin cetak', 0, -160, 44, INK, null, 0);
    const rows = [['tertarik ke titik jepit rol', 39.2, true], ['menyentuh bagian bergerak', 40.0, false], ['terlilit bagian berputar', 40.3, false]];
    rows.forEach(([s, a, hi], i) => {
      const kk = pop(t, a); if (kk <= 0) return;
      ctx.save(); ctx.translate(0, -50 + i * 110); ctx.scale(kk, kk);
      rrect(ctx, -360, -42, 720, 84, 24); fillStroke(ctx, hi ? '#ffe1de' : '#f2f2f2', hi ? 8 : 5, hi ? NIPRED : INK);
      text(ctx, s, 0, 6, 38, INK, null, 0); ctx.restore();
    });
    ctx.restore();
  }
  // tiga mesin kecil dengan tanda bahaya
  for (let i = 0; i < 3; i++) { const kk = pop(t, 41.2 + i * .1); if (kk <= 0) continue; ctx.save(); ctx.translate(250 + i * 290, 1120); ctx.scale(kk * .55, kk * .55); rollers(ctx, 0, -230, 70, t, { nip: 1 }); ctx.restore(); }
});
// 13 · Dan kebanyakan kecelakaan terjadi bukan saat mencetak (42,67-45,57)
shot(42.67, 45.57, 'whip', (ctx, lt, t) => {
  factoryBg(ctx); pushIn(ctx, lt, 2.9, .05);
  rollers(ctx, 540, 700, 150, t, { guard: 0 });
  // kertas tercetak keluar terus
  for (let i = 0; i < 4; i++) { const ph = (t * .8 + i / 4) % 1; ctx.save(); ctx.translate(lerp(560, 1000, ph), 700 + ph * 360); ctx.rotate(.3); rrect(ctx, -80, -100, 160, 200, 8); fillStroke(ctx, '#fff', 5); ctx.fillStyle = '#c9c4b8'; for (let j = 0; j < 4; j++) ctx.fillRect(-55, -70 + j * 34, 110 - j * 12, 12); ctx.restore(); }
  pill(ctx, 'saat mencetak', 540, 330, 54, '#fff', INK, pop(t, 43.0));
  if (t > 44.3) { ctx.save(); ctx.globalAlpha = E(t, 44.3, 44.5); line(ctx, 330, 330, 750, 330, 12, NIPRED); ctx.restore(); }
});
// 14 · tapi saat membersihkan, menyetel mesin, membebaskan kertas macet (45,57-49,53)
shot(45.57, 49.53, 'whip', (ctx, lt, t) => {
  bg(ctx, '#ffe9a8', '#ffc26b'); pushIn(ctx, lt, 4, .04);
  const items = [['membersihkan', 46.07, (c) => rag(c, 0, 0, 150, .2)], ['menyetel mesin', 46.9, (c) => wrench(c, 160)], ['kertas macet', 47.8, (c) => jam(c, 160, t)]];
  items.forEach(([s, a, ic], i) => {
    const k = pop(t, a); const y = 330 + i * 290;
    if (!card(ctx, 540, y, 820, 240, k, '#fff')) return;
    ctx.save(); ctx.translate(-250, 0); ic(ctx); ctx.restore();
    text(ctx, s, 110, 12, 52, INK, null, 0);
    ctx.restore();
    warnSign(ctx, 900, y - 90, 46, pop(t, a + .25));
  });
});
// 15 · matikan mesin, kunci sumber dayanya, baru bersihkan (49,53-55,0)
shot(49.53, 55.0, 'whip', (ctx, lt, t) => {
  bg(ctx, '#e3f6e7', '#b6e2c0'); pushIn(ctx, lt, 5.5, .04);
  pill(ctx, 'aturannya jelas', 540, 290, 56, '#2f7a6d', '#fff', pop(t, 50.3));
  const on = t < 51.6;
  switchBox(ctx, 330, 720, on, pop(t, 52.6));
  for (const [n, a, y] of [['1', 51.53, 470], ['2', 52.53, 620], ['3', 53.77, 770]]) {
    const k = pop(t, a); if (k <= 0) continue;
    ctx.save(); ctx.translate(640, y); ctx.scale(k, k); circle(ctx, 0, 0, 44); fillStroke(ctx, '#2f7a6d', 7); text(ctx, n, 0, 14, 48, '#fff', null, 0); ctx.restore();
    text(ctx, { 1: 'matikan', 2: 'kunci', 3: 'bersihkan' }[n], 700, y + 14, 50, INK, null, 0, 'Poppins', 700, 'left');
  }
  if (t > 53.8) { rag(ctx, 560, 1020, 150, -.2); mark(ctx, 700, 960, 60, true, pop(t, 54.0)); }
});
// 16 · Jadi yang berbahaya bukan lapnya (55,0-56,77)
shot(55.0, 56.77, null, (ctx, lt, t) => {
  bg(ctx, '#e6f0ff', '#b9cdf0'); pushIn(ctx, lt, 1.8, .06);
  rag(ctx, 540, 720, 420, -.1);
  mark(ctx, 800, 470, 90, true, pop(t, 56.1));
  pill(ctx, 'lap', 540, 1060, 60, '#fff', INK, pop(t, 55.3));
});
// 17 · Tapi tangan yang masih memegangnya saat rol berputar (56,77-60,03)
shot(56.77, 60.03, 'whip', (ctx, lt, t) => {
  factoryBg(ctx); pushIn(ctx, lt, 3.2, .05, 600, 760);
  rollers(ctx, 720, 760, 150, t, { dirty: true, nip: 1 });
  const back = E(t, 59.3, 59.8);   // tangan ditarik mundur, lap dilepas
  joko(ctx, { x: 270, y: 1150, s: 620, face: { eyes: back ? 'wide' : 'normal', mouth: back > .5 ? 'o' : 'flat', look: [.8, -.1] },
    arms: { L: [.3, -.1], R: { ik: [lerp(.42, .15, back), lerp(-.62, -.55, back)] } } });
  const hx = 270 + lerp(.42, .15, back) * 620, hy = 1150 - lerp(.62, .55, back) * 620;
  if (back < 1) rag(ctx, lerp(hx + 60, 610, back), lerp(hy, 770, back), 110, .2);
  ctx.save(); ctx.globalAlpha = (1 - back) * (.6 + .4 * Math.sin(t * 10)); circle(ctx, hx, hy, 70); ctx.lineWidth = 10; ctx.strokeStyle = NIPRED; ctx.stroke(); ctx.restore();
  warnSign(ctx, 540, 330, 90, pop(t, 58.0));
});
// 18 · CTA (60,03-akhir). Atas y<450 dikosongkan untuk logo Cetakinds dari Remotion.
shot(60.03, 64, 'whip', (ctx, lt, t) => {
  bg(ctx, '#fff3d6', '#ffcf7a'); pushIn(ctx, lt, 2.7, .04, 540, 900);
  const press = clamp(1 - Math.abs(t - 60.6) / .18);
  ctx.save(); ctx.translate(600, 640); const k = pop(t, 60.15) * (1 - .08 * press); ctx.scale(k, k);
  rrect(ctx, -300, -95, 600, 190, 95); fillStroke(ctx, t > 60.65 ? '#9aa4b2' : '#e0392f', 10);
  text(ctx, t > 60.65 ? 'DIIKUTI ✓' : 'IKUTI', 0, 8, 88, '#fff', null, 0);
  ctx.restore();
  ripple(ctx, 600, 640, t, 60.6, 'rgba(224,57,47,.8)', 220);
  joko(ctx, { x: 300, y: 1200, s: 470, face: { eyes: t > 60.7 ? 'happy' : 'normal', mouth: 'grin', look: [.6, -.5] }, blush: t > 60.7, arms: { L: [.4, -.1], R: [2.4 - press * .2, -.3] } });
  if (t > 60.7) for (let i = 0; i < 5; i++) star5(ctx, 760 + Math.cos(i * 1.3) * 200, 1000 + Math.sin(i * 1.7) * 120, 26 * P(t, 60.7 + i * .06, .3), t);
});
