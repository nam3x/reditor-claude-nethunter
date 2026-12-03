// ---------- saku08: HP di saku belakang, lalu kamu duduk ----------
// Waktu = detik VO olahan (VO/olahan/saku08_olah.wav). Bagian 0-7,03 = kartun-3d, 34,03-41,43 = urai-lapisan.
// Takarir & chip dari Remotion (NO_CAP): subjek di y 200-1200. Logo CTA dari Remotion di y 170-430 (kartu CTA kosongkan atas).
// Helper umum (bg, pushIn, drawPhone, pill, bigText, mark, ripple, dip, ...) di _helpers.js.

const DIMAS = { hat: NOHAT, cols: PAL.green, belt: true };
const LABC = { hat: NOHAT, cols: ['#f6f1e8', '#f6f1e8'], belt: false, vest: '#cfd8e3' };
const pop = (t, a) => P(t, a, .3);

// HP melengkung (2D): badan HP sebagai busur
function bentPhone(ctx, x, y, s, bend, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0);
  const w = s * .5, h = s, k = bend * h * .18;
  const shape = (inset) => {
    const ww = w / 2 - inset, hh = h / 2 - inset;
    ctx.beginPath(); ctx.moveTo(-ww, -hh); ctx.quadraticCurveTo(-ww - k, 0, -ww, hh); ctx.lineTo(ww, hh); ctx.quadraticCurveTo(ww - k, 0, ww, -hh); ctx.closePath();
  };
  shape(0); fillStroke(ctx, '#2b2f3a', s * .022);
  ctx.save(); shape(w * .07); ctx.clip();
  drawScreen(ctx, -w / 2, -h / 2, w, h, { screen: o.screen || 'home', t: o.t, mood: o.mood });
  if (o.crack) {
    ctx.globalAlpha = o.crack; ctx.strokeStyle = '#fff'; ctx.lineWidth = s * .008; const R = rng(4);
    for (let i = 0; i < 8; i++) { ctx.beginPath(); let px = w * .1, py = h * .1; ctx.moveTo(px, py); const a = i / 8 * TAU; for (let j = 0; j < 4; j++) { px += Math.cos(a + (R() - .5)) * h * .09; py += Math.sin(a + (R() - .5)) * h * .09; ctx.lineTo(px, py); } ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  ctx.restore(); ctx.restore();
}
// kurung timbangan / angka besar dengan latar
function gauge(ctx, x, y, r, v, max, label) {
  ctx.save(); ctx.translate(x, y);
  circle(ctx, 0, 0, r); fillStroke(ctx, '#fff', 8);
  for (let i = 0; i <= 10; i++) { const a = Math.PI * .75 + i / 10 * Math.PI * 1.5; line(ctx, Math.cos(a) * r * .78, Math.sin(a) * r * .78, Math.cos(a) * r * .92, Math.sin(a) * r * .92, i % 5 ? 4 : 8); }
  const a = Math.PI * .75 + clamp(v / max) * Math.PI * 1.5;
  line(ctx, 0, 0, Math.cos(a) * r * .72, Math.sin(a) * r * .72, 12, '#e0392f'); circle(ctx, 0, 0, 16); fillStroke(ctx, INK, 4);
  text(ctx, label, 0, r * .45, r * .26, INK, null, 0);
  ctx.restore();
}
function supportTri(ctx, x, y, s) { path(ctx, [[x, y - s], [x - s * .7, y + s * .3], [x + s * .7, y + s * .3]]); fillStroke(ctx, '#9aa4b2', 7); }
function pressHead(ctx, x, y) {
  rrect(ctx, x - 40, y - 420, 80, 330, 18); fillStroke(ctx, '#9aa4b2', 7);
  rrect(ctx, x - 120, y - 110, 240, 90, 26); fillStroke(ctx, '#e0392f', 7);
  ctx.beginPath(); ctx.arc(x, y - 18, 44, Math.PI, 0); fillStroke(ctx, '#cfd6df', 7);
}
function arrowDown(ctx, x, y, s, k = 1, col = '#e0392f') {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  path(ctx, [[-s * .22, -s], [s * .22, -s], [s * .22, -s * .35], [s * .5, -s * .35], [0, 0], [-s * .5, -s * .35], [-s * .22, -s * .35]]); fillStroke(ctx, col, s * .06);
  ctx.restore();
}
function labBg(ctx) {
  bg(ctx, '#dfe8f2', '#b9c7d8');
  ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 6; i++) ctx.fillRect(i * 200 - 40, 0, 120, 1000);
  ctx.fillStyle = '#8796ab'; ctx.fillRect(0, 1060, W, 16); ctx.fillStyle = '#a7b4c6'; ctx.fillRect(0, 1076, W, H - 1076);
}
function checkRow(ctx, x, y, str, k, on) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  rrect(ctx, -330, -52, 660, 104, 30); fillStroke(ctx, on ? '#fff6c8' : '#fff', 6);
  rrect(ctx, -300, -28, 56, 56, 12); fillStroke(ctx, '#fff', 6);
  if (on) { ctx.lineWidth = 12; ctx.strokeStyle = '#3fa35b'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-292, 0); ctx.lineTo(-272, 22); ctx.lineTo(-238, -24); ctx.stroke(); }
  text(ctx, str, -200, 4, 44, INK, null, 0, 'Poppins', 700, 'left');
  ctx.restore();
}
function sky(ctx) {
  bg(ctx, '#8fd0ff', '#e6f6ff');
  ctx.fillStyle = '#9bd36a'; ctx.fillRect(0, 1080, W, H - 1080);
  ctx.fillStyle = '#86c25a'; ellipse(ctx, 300, 1090, 520, 60); ctx.fill();
}

const SHOTS = [];
const shot = (start, end, tr, draw) => SHOTS.push({ start, end, tr, draw });

// 1 · Kok bisa? HP kan keras. (7,03-8,83)
shot(7.03, 8.83, null, (ctx, lt, t) => {
  sky(ctx); pushIn(ctx, lt, 1.8, .05);
  const knock = [8.0, 8.2].reduce((v, a) => Math.max(v, clamp(1 - Math.abs(t - a) / .1)), 0);
  const o = C(DIMAS, { x: 540, y: 1150, s: 700, face: { eyes: t < 7.7 ? 'wide' : 'normal', look: [.5, -.2], mouth: t < 7.7 ? 'o' : 'flat', browAng: -.25 },
    arms: { L: { ik: [-.05 + knock * .03, -.66 + knock * .02] }, R: { ik: [.3, -.62] } },
    prop: (ctx, k, hand) => { if (k === 'R') bentPhone(ctx, hand[0] + .02, hand[1] - .1, .26, .55, { crack: .9 }); } });
  drawStick(ctx, o);
  bigText(ctx, '?', 770, 330, 220, pop(t, 7.1), .15, '#ffd23a');
  if (t > 7.95) { pill(ctx, 'tok tok', 300, 420, 46, '#fff', INK, pop(t, 7.95)); ripple(ctx, 680, 560, t, 8.0); ripple(ctx, 680, 560, t, 8.2); }
});
// 2 · Tapi tahun 2014 bikin heboh (8,83-12,33): dip "tapi", berita & orang-orang kaget
shot(8.83, 12.33, 'whip', (ctx, lt, t) => {
  bg(ctx, '#ffe9a8', '#ffc26b'); pushIn(ctx, lt, 3.5, .05);
  bigText(ctx, '2014', 540, 300, 210, pop(t, 9.3), -.05);
  // layar berita
  ctx.save(); const k = pop(t, 9.9); ctx.translate(540, 700); ctx.scale(k, k);
  rrect(ctx, -330, -230, 660, 430, 36); fillStroke(ctx, '#2b2f3a', 10);
  rrect(ctx, -300, -200, 600, 370, 20); ctx.fillStyle = '#f6f1e8'; ctx.fill();
  ctx.fillStyle = '#e0392f'; rrect(ctx, -300, -200, 600, 70, 20); ctx.fill(); text(ctx, 'HEBOH!', 0, -160, 48, '#fff', null, 0);
  bentPhone(ctx, -130, 50, 220, .8, { crack: 1 });
  for (let i = 0; i < 4; i++) { ctx.fillStyle = '#c9c4b8'; ctx.fillRect(10, -90 + i * 55, 250 - i * 30, 22); }
  ctx.restore();
  // tiga orang kaget
  for (const [x, cols, d] of [[200, PAL.red, 0], [540, PAL.blue, .15], [880, PAL.purple, .3]]) {
    const k2 = pop(t, 10.6 + d);
    if (k2 <= 0) continue;
    drawStick(ctx, C({ hat: NOHAT, cols }, { x, y: 1210, s: 430 * k2, face: { eyes: 'wide', mouth: 'o' }, arms: { L: [2.6, .3], R: [2.6, .3] } }));
  }
  dip(ctx, t, 8.83);
});
// 3 · Apple: 6 hari pertama, 9 pelanggan, iPhone 6 Plus bengkok (12,33-17,97)
shot(12.33, 17.97, 'whip', (ctx, lt, t) => {
  bg(ctx, '#e6f0ff', '#b9cdf0'); pushIn(ctx, lt, 5.6, .04);
  // Apple mengumumkan (langsung terlihat sejak awal shot, menyingkir saat pelanggan datang)
  const ak = pop(t, 12.4) * (1 - E(t, 14.6, 14.9));
  if (ak > 0) {
    ctx.save(); ctx.translate(540, 760); ctx.scale(ak, ak);
    rrect(ctx, -170, -40, 340, 300, 30); fillStroke(ctx, '#2b2f3a', 8);            // podium
    line(ctx, 0, -40, 40, -150, 10); circle(ctx, 46, -165, 26); fillStroke(ctx, '#9aa4b2', 6);  // mikrofon
    text(ctx, 'PENGUMUMAN', 0, 120, 44, '#fff', null, 0);
    ctx.restore();
    for (const a of [12.5, 12.9, 13.3]) ripple(ctx, 586, 595, t, a, 'rgba(43,47,58,.5)', 170);
    pill(ctx, 'Apple', 540, 1080, 64, '#fff', INK, ak);
  }
  // kalender 6 hari
  const dk = pop(t, 13.5);
  if (dk > 0) {
    ctx.save(); ctx.translate(540, 330); ctx.scale(dk, dk);
    rrect(ctx, -360, -120, 720, 240, 30); fillStroke(ctx, '#fff', 8);
    ctx.fillStyle = '#e0392f'; rrect(ctx, -360, -120, 720, 60, 30); ctx.fill(); text(ctx, '6 hari pertama', 0, -88, 38, '#fff', null, 0);
    const n = Math.floor(clamp((t - 13.73) / .5) * 6 + .001);
    for (let i = 0; i < 6; i++) { circle(ctx, -275 + i * 110, 30, 40); fillStroke(ctx, i < n ? '#ffd23a' : '#f2f2f2', 6); text(ctx, String(i + 1), -275 + i * 110, 34, 40, INK, null, 0); }
    ctx.restore();
  }
  // 9 pelanggan, muncul satu per satu sambil membawa HP bengkok
  for (let i = 0; i < 9; i++) {
    const k = pop(t, 14.9 + i * .08); if (k <= 0) continue;
    const r = Math.floor(i / 5), c = i % 5, x = 160 + c * 190 + r * 95, y = 900 + r * 260;
    drawStick(ctx, C({ hat: NOHAT, cols: [PAL.red, PAL.blue, PAL.yellow, PAL.purple, PAL.navy][i % 5] }, {
      x, y, s: 300 * k, face: { eyes: 'normal', mouth: 'frown', browAng: .3 },
      arms: { L: [.4, -.1], R: { ik: [.18, -.6] } }, prop: (ctx, kk, hand) => { if (kk === 'R') bentPhone(ctx, hand[0] + .03, hand[1] - .08, .2, .9); } }));
  }
  bigText(ctx, '9', 880, 520, 190, pop(t, 15.0), .08, '#ffd23a');
  pill(ctx, 'iPhone 6 Plus bengkok', 400, 540, 44, '#2b2f3a', '#fff', pop(t, 16.4));
});
// 4 · Consumer Reports menguji (17,97-19,9)
shot(17.97, 19.9, 'whip', (ctx, lt, t) => {
  labBg(ctx); pushIn(ctx, lt, 1.9, .05);
  const o = C(LABC, { x: 330, y: 1130, s: 640, face: { eyes: 'normal', look: [.6, .1], mouth: 'smirk', browAng: -.15 },
    arms: { L: { ik: [-.25, -.5] }, R: { ik: [.3, -.55] } },
    prop: (ctx, k, hand) => { if (k === 'L') { rrect(ctx, hand[0] - .09, hand[1] - .12, .14, .18, .015); fillStroke(ctx, '#c79a5b', .01); rrect(ctx, hand[0] - .07, hand[1] - .09, .1, .13, .01); fillStroke(ctx, '#fff', .006); } } });
  drawStick(ctx, o);
  // mesin uji kecil
  ctx.save(); ctx.translate(780, 900); const k = pop(t, 18.4); ctx.scale(k, k);
  rrect(ctx, -170, -40, 340, 120, 20); fillStroke(ctx, '#7d8ba0', 7); pressHead(ctx, 0, -150 + Math.sin(t * 4) * 10);
  ctx.restore();
  pill(ctx, 'Consumer Reports', 540, 300, 52, '#e0392f', '#fff', pop(t, 18.3));
});
// 5 · Ditopang dua ujung, ditekan di tengah -> 70 pon ≈ 32 kg (19,9-27,23)
shot(19.9, 27.23, null, (ctx, lt, t) => {
  labBg(ctx); pushIn(ctx, lt, 7.3, .05, 540, 760);
  const press = E(t, 21.7, 22.2), load = E(t, 23.6, 24.9);
  const bend = load * .9;
  // HP mendatar di atas dua penopang
  const sk = pop(t, 20.1), tk = pop(t, 20.7);
  ctx.save(); ctx.translate(540, 820);
  if (tk > 0) { ctx.save(); ctx.scale(tk, tk); supportTri(ctx, -300, 70, 70); supportTri(ctx, 300, 70, 70); ctx.restore(); }
  if (sk > 0) { ctx.save(); ctx.scale(sk, sk); ctx.rotate(Math.PI / 2); bentPhone(ctx, 0, 0, 640, -bend, { crack: 0 }); ctx.restore(); }
  ctx.restore();
  pressHead(ctx, 540, lerp(420, 700 + bend * 50, press));
  arrowDown(ctx, 540, lerp(180, 300, press), 120, pop(t, 21.75) * (1 - E(t, 23.4, 23.6)));
  if (t > 20.5 && t < 22.6) { arrowDown(ctx, 240, 760, 60, pop(t, 20.6), '#3fa35b'); arrowDown(ctx, 840, 760, 60, pop(t, 20.7), '#3fa35b'); }
  // timbangan gaya: 0 -> 70 pon
  if (t > 22.9) gauge(ctx, 820, 300, 150, 70 * load, 100, `${Math.round(70 * load)} pon`);
  if (t > 25.3) pill(ctx, '≈ 32 kg', 330, 300, 64, '#ffd23a', INK, pop(t, 25.4));
  if (t > 23.7 && t < 26.6) bigText(ctx, 'melengkung', 540, 1120, 70, pop(t, 23.75) * (1 - E(t, 26.3, 26.6)), -.04, '#ffd23a');
});
// 6 · Nah, Apple punya uji khusus: uji duduk (27,23-30,43)
shot(27.23, 30.43, 'whip', (ctx, lt, t) => {
  labBg(ctx); pushIn(ctx, lt, 3.2, .06);
  // "pantat" mesin uji turun ke HP di atas bantalan
  const down = 0.5 - 0.5 * Math.cos(clamp((t - 28.2) / 1.6) * Math.PI * 2);
  rrect(ctx, 200, 1000, 680, 70, 24); fillStroke(ctx, '#7d8ba0', 7);
  drawPhone(ctx, 540, 960, 330, { rot: Math.PI / 2, screen: 'home', shadow: false });
  ctx.save(); ctx.translate(540, lerp(470, 800, down));
  rrect(ctx, -30, -500, 60, 380, 14); fillStroke(ctx, '#9aa4b2', 7);
  ellipse(ctx, -95, 0, 140, 120); fillStroke(ctx, '#3e5f95', 8); ellipse(ctx, 95, 0, 140, 120); fillStroke(ctx, '#3e5f95', 8);
  rrect(ctx, -200, -150, 400, 110, 40); fillStroke(ctx, '#3e5f95', 8);
  ctx.restore();
  if (t > 29.2) { ctx.save(); ctx.translate(540, 1160); ctx.rotate(-.08); const k = P(t, 29.25, .25); ctx.scale(k, k);
    rrect(ctx, -300, -80, 600, 160, 24); ctx.lineWidth = 14; ctx.strokeStyle = '#e0392f'; ctx.stroke(); text(ctx, 'UJI DUDUK', 0, 22, 92, '#e0392f', null, 0); ctx.restore(); }
});
// 7 · Duduk di atas HP memang termasuk beban yang diuji (30,43-34,03)
shot(30.43, 34.03, null, (ctx, lt, t) => {
  bg(ctx, '#fff3d6', '#ffd99a'); pushIn(ctx, lt, 3.6, .04);
  const rows = [['Tekuk 3 titik', 30.6], ['Tekanan berulang', 30.85], ['Duduk', 31.3], ['Puntir', 31.55]];
  rows.forEach(([s, a], i) => checkRow(ctx, 540, 250 + i * 118, s, pop(t, a), t > a + .35 && (s !== 'Duduk' || t > 31.6)));
  if (t > 31.6) { ctx.save(); ctx.globalAlpha = .9; rrect(ctx, 200, 250 + 2 * 118 - 62, 680, 124, 36); ctx.lineWidth = 10; ctx.strokeStyle = '#e0392f'; ctx.stroke(); ctx.restore(); }
  // Dimas duduk di kursi, HP di saku belakang (ditandai)
  const ck = pop(t, 32.2);
  if (ck > 0) {
    ctx.save(); ctx.translate(540, 0); ctx.scale(ck, ck); ctx.translate(-540, 0);
    rrect(ctx, 380, 1060, 320, 40, 14); fillStroke(ctx, '#c88a4e', 7); line(ctx, 410, 1100, 410, 1200, 14); line(ctx, 670, 1100, 670, 1200, 14);
    drawStick(ctx, C(DIMAS, { x: 540, y: 1160, s: 460, face: { eyes: 'normal', mouth: 'smile', look: [.3, 0] }, legs: { L: [1.3, -1.3], R: [1.3, -1.3] }, arms: { L: [.5, -.2], R: [.5, -.2] } }));
    drawPhone(ctx, 680, 1050, 100, { rot: .3, screen: 'home', shadow: false });
    ctx.restore();
  }
});
// 8 · Tapi retakan tembus ke lapisan dalam -> pecah (41,43-44,97): penampang kaca
shot(41.43, 44.97, 'whip', (ctx, lt, t) => {
  bg(ctx, '#1f2a44', '#334566'); pushIn(ctx, lt, 3.5, .05);
  const k2 = shake(t, 14 * (t > 44.35 ? Math.exp(-(t - 44.35) * 5) : 0)); ctx.translate(k2[0], k2[1]);
  const shat = E(t, 44.3, 44.6);
  const X = 100, Wd = 760, Y = 520, Hl = 120;
  pill(ctx, 'Penampang kaca HP', 540, 330, 46, '#fff', INK, pop(t, 41.5));
  const layers = [['#69b7ff', 'tekan'], ['#ff9a4a', 'tarik'], ['#69b7ff', 'tekan']];
  layers.forEach(([col, lab], i) => {
    const k = pop(t, 41.55 + i * .1); if (k <= 0) return;
    ctx.save(); const R = rng(i + 3); const off = shat * 80;
    for (let p = 0; p < 6; p++) {
      const x0 = X + p * Wd / 6, dx = (R() - .5) * off * 2, dy = (R() - .5) * off + shat * (i - 1) * 60, rot = (R() - .5) * shat * .6;
      ctx.save(); ctx.translate(x0 + Wd / 12 + dx, Y + i * Hl + Hl / 2 + dy); ctx.rotate(rot); ctx.scale(k, k);
      rrect(ctx, -Wd / 12, -Hl / 2, Wd / 6 + (shat ? -6 : 1), Hl, 6); ctx.fillStyle = col; ctx.fill(); ctx.restore();
    }
    ctx.restore();
    if (!shat) {
      text(ctx, lab, X + Wd + 16, Y + i * Hl + Hl / 2 + 4, 36, '#fff', null, 0, 'Poppins', 700, 'left');
      for (let a = 0; a < 3; a++) {
        const ax = X + 140 + a * 260, ay = Y + i * Hl + Hl / 2;
        if (i === 1) { line(ctx, ax - 40, ay, ax - 90, ay, 8, '#fff'); line(ctx, ax + 40, ay, ax + 90, ay, 8, '#fff'); }
        else { line(ctx, ax - 90, ay, ax - 40, ay, 8, '#1f2a44'); line(ctx, ax + 90, ay, ax + 40, ay, 8, '#1f2a44'); }
      }
    }
  });
  // retakan dari atas: berhenti di lapisan tekan, lalu "tembus" (42,67) ke lapisan tarik
  if (!shat && t > 41.9) {
    const depth = t < 42.6 ? E(t, 41.9, 42.3) * Hl * .8 : Hl * .8 + E(t, 42.6, 43.1) * Hl * 1.2;
    const cx = 560; ctx.lineWidth = 9; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(cx, Y);
    for (let d = 0; d <= depth; d += 24) ctx.lineTo(cx + ((d / 24) % 2 ? 14 : -14), Y + d); ctx.stroke();
    if (t > 42.7) bigText(ctx, 'tembus!', 540, 1060, 80, pop(t, 42.7) * (1 - E(t, 44.0, 44.3)), -.05, '#ffd23a');
  }
  if (t > 44.3) { burst(ctx, 540, 640, 260 * E(t, 44.3, 44.5), 13, 'rgba(255,255,255,.85)', 3); bigText(ctx, 'PECAH', 540, 1060, 110, pop(t, 44.38), .05, '#fff'); }
});
// 9 · Kabar baiknya: bengkok karena pemakaian normal itu sangat jarang (44,97-49,43)
shot(44.97, 49.43, 'whip', (ctx, lt, t) => {
  sky(ctx); pushIn(ctx, lt, 4.5, .04);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * .3; line(ctx, 540 + Math.cos(a) * 130, 330 + Math.sin(a) * 130, 540 + Math.cos(a) * 190, 330 + Math.sin(a) * 190, 12, '#ffd23a'); }
  circle(ctx, 540, 330, 105); fillStroke(ctx, '#ffd23a', 8);
  drawStick(ctx, C(DIMAS, { x: 330, y: 1160, s: 620, face: { eyes: t > 45.5 ? 'happy' : 'normal', mouth: 'grin' }, blush: true,
    arms: { L: [2.5, .2], R: { ik: [.25, -.62] } }, prop: handPhone({ screen: 'ok', mood: 'happy' }) }));
  // meter "sangat jarang"
  const k = pop(t, 47.6);
  if (k > 0) {
    ctx.save(); ctx.translate(800, 740); ctx.scale(k, k);
    rrect(ctx, -70, -260, 140, 520, 40); fillStroke(ctx, '#fff', 8);
    const lv = E(t, 47.9, 48.7) * .12; rrect(ctx, -46, 236 - 472 * lv, 92, 472 * lv, 24); ctx.fillStyle = '#3fa35b'; ctx.fill();
    ctx.restore();
    pill(ctx, 'sangat jarang', 800, 1080, 50, '#3fa35b', '#fff', pop(t, 48.5));
  }
});
// 10 · Jadi HP-mu tidak lemah (49,43-51,03)
shot(49.43, 51.03, null, (ctx, lt, t) => {
  bg(ctx, '#ffe9a8', '#ffc26b'); pushIn(ctx, lt, 1.6, .06);
  const flex = .5 + .5 * Math.sin(t * 7);
  // lengan otot HP
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(540 + sd * 170, 700); ctx.scale(sd, 1);
    line(ctx, 0, 0, 120, -40, 30); line(ctx, 120, -40, 150 + flex * 10, -170 - flex * 20, 30);
    ellipse(ctx, 70, -30 - flex * 10, 55 + flex * 12, 40 + flex * 8, -.3); fillStroke(ctx, '#fff', 8);
    circle(ctx, 155 + flex * 10, -190 - flex * 20, 34); fillStroke(ctx, '#fff', 8);
    ctx.restore();
  }
  drawPhone(ctx, 540, 720, 560, { screen: 'face', mood: 'happy', shadow: true });
  bigText(ctx, 'kuat!', 540, 330, 120, pop(t, 50.2), -.06, '#ffd23a');
});
// 11 · Cuma tidak dirancang jadi bantal duduk (51,03-52,97)
shot(51.03, 52.97, 'whip', (ctx, lt, t) => {
  bg(ctx, '#ffe2e0', '#ffb3ad'); pushIn(ctx, lt, 1.9, .05);
  // HP berbentuk bantal + tanda silang
  ctx.save(); ctx.translate(540, 760); const sq = 1 - .12 * E(t, 51.4, 51.7);
  ctx.scale(1, sq);
  rrect(ctx, -330, -160, 660, 320, 120); fillStroke(ctx, '#2b2f3a', 10);
  rrect(ctx, -300, -130, 600, 260, 100); ctx.fillStyle = '#7a8cff'; ctx.fill();
  for (const [x, y] of [[-200, -60], [200, -60], [-200, 60], [200, 60]]) { circle(ctx, x, y, 12); ctx.fillStyle = '#5b6be0'; ctx.fill(); }
  ctx.restore();
  pill(ctx, 'bantal duduk', 540, 420, 56, '#fff', INK, pop(t, 52.3));
  mark(ctx, 820, 560, 90, false, pop(t, 52.5));
});
// 12 · CTA: tombol ikuti (52,97-akhir). Atas y<450 dikosongkan untuk logo Cetakinds dari Remotion.
shot(52.97, 57.5, 'whip', (ctx, lt, t) => {
  bg(ctx, '#fff3d6', '#ffcf7a'); pushIn(ctx, lt, 3.4, .04, 540, 900);
  const press = Math.max(clamp(1 - Math.abs(t - 53.95) / .18), 0);
  ctx.save(); ctx.translate(600, 640); const k = pop(t, 53.1) * (1 - .08 * press); ctx.scale(k, k);
  rrect(ctx, -300, -95, 600, 190, 95); fillStroke(ctx, t > 54.0 ? '#9aa4b2' : '#e0392f', 10);
  text(ctx, t > 54.0 ? 'DIIKUTI ✓' : 'IKUTI', 0, 8, 88, '#fff', null, 0);
  ctx.restore();
  ripple(ctx, 600, 640, t, 53.95, 'rgba(224,57,47,.8)', 220);
  drawStick(ctx, C(DIMAS, { x: 300, y: 1200, s: 470, face: { eyes: t > 54.1 ? 'happy' : 'normal', mouth: 'grin', look: [.6, -.5] }, blush: t > 54.1,
    arms: { L: [.4, -.1], R: [2.4 - press * .2, -.3] } }));
  if (t > 54.1) for (let i = 0; i < 5; i++) star5(ctx, 760 + Math.cos(i * 1.3) * 200, 1000 + Math.sin(i * 1.7) * 120, 26 * P(t, 54.1 + i * .06, .3), t);
});
