// ---------- ly07: Kok layar HP ngadat kena gerimis, tapi bisa dipencet pakai sosis? ----------
// Waktu = detik VO (VO/ly07.mp3, transkrip .reditor-work/ly07). Segmen 26,80-31,96 dtk dirender urai-lapisan (bukan di sini).
// Takarir & chip sumber dari kit Remotion (NO_CAP). Area subjek y 200-1250 (takarir di ±1300).

const P = (t, at, d = .32) => backOut(clamp((t - at) / d));     // pop 0 -> 1 (overshoot)
const E = (t, a, b) => easeOut(inv(a, b, t));                    // ease 0 -> 1
const NOHAT = 'none';

function bg(ctx, top, bot) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function pushIn(ctx, lt, dur, amt = .06, cx = 540, cy = 800) {
  const z = 1 + amt * clamp(lt / dur); ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy);
  ctx.translate(Math.sin(lt * 1.3) * 4, Math.cos(lt * 1.1) * 3);
}
function headPos(o) { return [o.x, o.y - .765 * o.s]; }

// ---- benda ----
function drawSausage(ctx, x, y, len, ang = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); const r = len * .13;
  ctx.beginPath(); ctx.roundRect(-len / 2, -r, len, r * 2, r); fillStroke(ctx, '#c8553d', len * .03);
  ctx.save(); ctx.beginPath(); ctx.roundRect(-len / 2, -r, len, r * 2, r); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-len / 2, -r * .7, len, r * .32);
  ctx.fillStyle = 'rgba(90,20,10,.18)'; ctx.fillRect(-len / 2, r * .35, len, r);
  ctx.restore();
  line(ctx, -len / 2 - r * .4, 0, -len / 2 + len * .02, 0, len * .035); line(ctx, len / 2 - len * .02, 0, len / 2 + r * .4, 0, len * .035);
  ctx.restore();
}
function drawDrop(ctx, x, y, s, alpha = 1, glass = false, grey = 0) {
  if (alpha <= 0 || s <= 0) return;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
  const fill = grey ? mix('#8fd3ff', '#9aa0a8', grey) : '#8fd3ff';
  if (glass) { ellipse(ctx, 0, 0, s * .62, s * .55); fillStroke(ctx, 'rgba(160,220,255,.75)', s * .08, 'rgba(255,255,255,.9)'); }
  else {
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.bezierCurveTo(s * .55, -s * .2, s * .66, s * .55, 0, s * .6); ctx.bezierCurveTo(-s * .66, s * .55, -s * .55, -s * .2, 0, -s);
    fillStroke(ctx, fill, s * .09);
  }
  ellipse(ctx, -s * .2, -s * .05, s * .12, s * .2, -.4); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill();
  ctx.restore();
}
function drawRain(ctx, t, n = 90, seed = 7, alpha = .5, len = 70, speed = 2000) {
  const R = rng(seed); ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = '#e4f1ff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x0 = R() * (W + 300) - 150, ph = R(), sp = speed * (.8 + R() * .4);
    const y = ((ph * (H + 300) + t * sp) % (H + 300)) - 150, x = x0 - y * .16;
    ctx.moveTo(x, y); ctx.lineTo(x + len * .16, y - len);
  }
  ctx.stroke(); ctx.restore();
}
function drawSnow(ctx, t, n = 70, seed = 9) {
  const S = rng(seed); ctx.save(); ctx.fillStyle = '#fff';
  for (let i = 0; i < n; i++) { const x = S() * W, ph = S(), r = 4 + S() * 8, sp = 80 + S() * 70; const y = (ph * H + t * sp) % H; circle(ctx, x + Math.sin(t * 1.4 + i) * 16, y, r); ctx.fill(); }
  ctx.restore();
}
function bolt(ctx, x1, y1, x2, y2, t, seed = 1, w = 10, a = 1) {
  if (a <= 0) return;
  const R = rng(seed + Math.floor(t * 15)), n = 7, L = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L, ny = (x2 - x1) / L, pts = [];
  for (let i = 0; i <= n; i++) { const k = i / n, j = (i && i < n) ? (R() - .5) * w * 5 : 0; pts.push([lerp(x1, x2, k) + nx * j, lerp(y1, y2, k) + ny * j]); }
  ctx.save(); ctx.globalAlpha = a; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  path(ctx, pts, false); ctx.lineWidth = w * 2.6; ctx.strokeStyle = 'rgba(255,225,80,.35)'; ctx.stroke();
  path(ctx, pts, false); ctx.lineWidth = w; ctx.strokeStyle = '#ffd23a'; ctx.stroke();
  path(ctx, pts, false); ctx.lineWidth = w * .35; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.restore();
}
function boltIcon(ctx, x, y, s, k = 1) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  path(ctx, [[s * .15, -s], [-s * .45, s * .1], [-s * .02, s * .1], [-s * .2, s], [s * .45, -s * .15], [s * .02, -s * .15]]); fillStroke(ctx, '#ffd23a', s * .1);
  ctx.restore();
}
function mark(ctx, x, y, r, ok, k = 1) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  circle(ctx, 0, 0, r); fillStroke(ctx, ok ? '#3fa35b' : '#e0392f', r * .12);
  ctx.lineWidth = r * .22; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  if (ok) { ctx.moveTo(-r * .45, 0); ctx.lineTo(-r * .1, r * .35); ctx.lineTo(r * .5, -r * .35); }
  else { ctx.moveTo(-r * .38, -r * .38); ctx.lineTo(r * .38, r * .38); ctx.moveTo(r * .38, -r * .38); ctx.lineTo(-r * .38, r * .38); }
  ctx.stroke(); ctx.restore();
}
function pill(ctx, str, x, y, size, bgc = INK, fg = '#fff', k = 1) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.font = `700 ${size}px Poppins`; const tw = ctx.measureText(str).width;
  rrect(ctx, -tw / 2 - size * .6, -size * .85, tw + size * 1.2, size * 1.7, size * .85); fillStroke(ctx, bgc, size * .1);
  text(ctx, str, 0, 2, size, fg); ctx.restore();
}
function bigText(ctx, str, x, y, size, k = 1, rot = 0, fill = '#fff') {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
  text(ctx, str, 0, 0, size, fill, INK, size * .16); ctx.shadowColor = 'transparent'; text(ctx, str, 0, 0, size, fill, INK, 0);
  ctx.restore();
}
function bubble(ctx, x, y, w, h, k, tx, ty) {
  if (k <= 0) return; ctx.save(); ctx.translate(tx, ty); ctx.scale(k, k); ctx.translate(-tx, -ty);
  for (const [f, r] of [[.78, 14], [.55, 22]]) { circle(ctx, lerp(tx, x, f), lerp(ty, y + h / 2, f), r); fillStroke(ctx, '#fff', 6); }
  rrect(ctx, x - w / 2, y - h / 2, w, h, h * .4); fillStroke(ctx, '#fff', 7);
  ctx.restore();
}
function ripple(ctx, x, y, t, at, col = 'rgba(255,255,255,.9)', R = 90) {
  const k = (t - at) / .45; if (k < 0 || k > 1) return;
  ctx.save(); ctx.globalAlpha = 1 - k; circle(ctx, x, y, 10 + k * R); ctx.lineWidth = 8 * (1 - k) + 2; ctx.strokeStyle = col; ctx.stroke(); ctx.restore();
}
function ghostFinger(ctx, x, y, a = .5, ang = .5) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a;
  const ex = x + Math.sin(ang) * 420, ey = y + Math.cos(ang) * 420;
  line(ctx, ex, ey, x, y, 34, '#9fd8ff'); circle(ctx, x, y, 26); fillStroke(ctx, '#d7f0ff', 5, '#9fd8ff');
  ctx.restore();
}
function beanie(ctx, o, col = '#e0392f') {
  const [hx, hy] = headPos(o), r = .19 * o.s, lw = o.s * .017;
  ctx.beginPath(); ctx.arc(hx, hy - r * .42, r * 1.0, Math.PI, 0); ctx.closePath(); fillStroke(ctx, col, lw);
  rrect(ctx, hx - r * 1.06, hy - r * .66, r * 2.12, r * .32, r * .15); fillStroke(ctx, '#f6f1e8', lw);
  circle(ctx, hx, hy - r * 1.48, r * .2); fillStroke(ctx, '#f6f1e8', lw);
}
function scarf(ctx, o, col = '#2f63c9') {
  const x = o.x, y = o.y - .6 * o.s, s = o.s;
  rrect(ctx, x - s * .11, y - s * .03, s * .22, s * .065, s * .03); fillStroke(ctx, col, s * .014);
  rrect(ctx, x + s * .03, y, s * .055, s * .15, s * .02); fillStroke(ctx, col, s * .014);
}
function hardhat(ctx, o) {
  const [hx, hy] = headPos(o), r = .19 * o.s, lw = o.s * .017;
  ctx.beginPath(); ctx.arc(hx, hy - r * .35, r * .98, Math.PI, 0); ctx.closePath(); fillStroke(ctx, '#f2b52a', lw);
  rrect(ctx, hx - r * 1.3, hy - r * .42, r * 2.6, r * .2, r * .1); fillStroke(ctx, '#f2b52a', lw);
  line(ctx, hx, hy - r * 1.3, hx, hy - r * .45, lw * .8);
}
const mitten = (ctx, hand, col = '#e0392f') => { circle(ctx, hand[0], hand[1], .045); fillStroke(ctx, col, .012); };

// ---- HP ----
const APPC = ['#ffd23f', '#3fa35b', '#2f63c9', '#e0392f', '#f2b52a', '#7a4bc4', '#18a3c0', '#ff7a3d', '#3fa35b', '#2f63c9', '#e0392f', '#ffd23f'];
function drawScreen(ctx, x, y, w, h, o) {
  const m = o.screen || 'home';
  if (m === 'off') { ctx.fillStyle = '#0d0f14'; ctx.fillRect(x, y, w, h); return; }
  if (m === 'map') {
    ctx.fillStyle = '#e9efe2'; ctx.fillRect(x, y, w, h);
    ctx.save(); ctx.translate(x + w / 2 + (o.mapX || 0) * w, y + h / 2 + (o.mapY || 0) * h); ctx.scale(o.mapZ || 1, o.mapZ || 1);
    ctx.fillStyle = '#bfe0b0'; rrect(ctx, .12 * w, -.46 * h, .32 * w, .22 * h, w * .04); ctx.fill();
    ctx.fillStyle = '#a8d4f0'; rrect(ctx, -.5 * w, .06 * h, .28 * w, .18 * h, w * .04); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = w * .08;
    for (const r of [[-w, -.1 * h, w, .14 * h], [-.2 * w, -h, .1 * w, h], [-w, .36 * h, w, .26 * h]]) { ctx.beginPath(); ctx.moveTo(r[0], r[1]); ctx.lineTo(r[2], r[3]); ctx.stroke(); }
    ctx.strokeStyle = '#2f7cf6'; ctx.lineWidth = w * .035; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-.04 * w, .42 * h); ctx.lineTo(-.04 * w, .02 * h); ctx.lineTo(.3 * w, -.04 * h); ctx.lineTo(.3 * w, -.3 * h); ctx.stroke();
    circle(ctx, .3 * w, -.33 * h, w * .055); fillStroke(ctx, '#e0392f', w * .014, '#fff');
    circle(ctx, -.04 * w, .42 * h, w * .04); fillStroke(ctx, '#2f7cf6', w * .014, '#fff');
    ctx.restore(); return;
  }
  if (m === 'face' || m === 'ok') {
    const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, m === 'ok' ? '#7fdc8f' : '#7fc8ff'); g.addColorStop(1, m === 'ok' ? '#2fa35b' : '#3f7cf0'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    const cx = x + w / 2, cy = y + h * .42, ew = w * .17, mood = o.mood || 'happy';
    for (const sd of [-1, 1]) {
      const ex = cx + sd * ew, ey = cy;
      if (mood === 'spiral') { ctx.beginPath(); for (let a = 0; a < 14; a += .3) { const r = w * (.006 + a * .0055); const px = ex + Math.cos(a + (o.t || 0) * 9 * sd) * r, py = ey + Math.sin(a + (o.t || 0) * 9 * sd) * r; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.lineWidth = w * .022; ctx.strokeStyle = INK; ctx.stroke(); }
      else if (mood === 'happy') { ctx.beginPath(); ctx.arc(ex, ey + w * .03, w * .07, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = w * .03; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke(); }
      else { ellipse(ctx, ex, ey, w * .07, w * .085); fillStroke(ctx, '#fff', w * .02); circle(ctx, ex, ey + w * .015, w * .035); ctx.fillStyle = INK; ctx.fill(); }
    }
    ctx.beginPath();
    if (mood === 'spiral') { ctx.moveTo(cx - w * .12, cy + w * .3); for (let i = 1; i <= 6; i++) ctx.lineTo(cx - w * .12 + i * w * .04, cy + w * (i % 2 ? .27 : .3)); }
    else ctx.arc(cx, cy + w * .12, w * .14, .4, Math.PI - .4);
    ctx.lineWidth = w * .03; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
    return;
  }
  // home: wallpaper + ikon aplikasi
  const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#6a5cff'); g.addColorStop(1, '#ff8fb1'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  for (let i = 0; i < 12; i++) {
    const c = i % 3, r = Math.floor(i / 3), ax = x + w * (.2 + c * .3), ay = y + h * (.14 + r * .14);
    const sc = (o.appPop && o.appPop[i] != null) ? o.appPop[i] : 1;
    ctx.save(); ctx.translate(ax, ay); ctx.scale(sc, sc); rrect(ctx, -w * .1, -w * .1, w * .2, w * .2, w * .055); ctx.fillStyle = APPC[i]; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; circle(ctx, 0, 0, w * .04); ctx.fill(); ctx.restore();
  }
  if (o.lit) { ctx.fillStyle = `rgba(255,255,255,${o.lit * .35})`; ctx.fillRect(x, y, w, h); }
  if (o.glitch) {
    const R = rng(Math.floor((o.t || 0) * 20) + 3);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = `rgba(${R() > .5 ? '255,60,90' : '60,220,255'},.35)`; ctx.fillRect(x, y + R() * h, w, h * (.02 + R() * .05)); }
  }
  if (o.app) { // jendela aplikasi terbuka sendiri
    const k = o.app; ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.4);
    const aw = w * (.3 + .7 * k), ah = h * (.3 + .7 * k); rrect(ctx, x + (w - aw) / 2, y + (h - ah) / 2, aw, ah, w * .06); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + (w - aw) / 2, y + (h - ah) / 2, aw, ah * .12); ctx.restore();
  }
}
function drawPhone(ctx, x, y, s, o = {}) {
  const w = s * .5, h = s, sw = w * .88, sh = h * .9, sx = -sw / 2, sy = -sh / 2;
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0);
  if (o.shadow !== false) { ellipse(ctx, w * .06, h * .54, w * .55, h * .05); ctx.fillStyle = 'rgba(20,10,30,.18)'; ctx.fill(); }
  rrect(ctx, -w / 2, -h / 2, w, h, w * .16); fillStroke(ctx, o.body || '#2b2f3a', s * .022);
  ctx.save(); rrect(ctx, sx, sy, sw, sh, w * .1); ctx.clip();
  drawScreen(ctx, sx, sy, sw, sh, o);
  ctx.globalAlpha = .13; ctx.fillStyle = '#fff'; path(ctx, [[sx, sy], [sx + sw * .6, sy], [sx, sy + sh * .42]]); ctx.fill(); ctx.globalAlpha = 1;
  for (const d of (o.drops || [])) drawDrop(ctx, sx + d[0] * sw, sy + d[1] * sh, d[2] * s, d[3] ?? 1, true, d[4] || 0);
  for (const d of (o.dots || [])) {
    const r = s * .032 * (d[2] ?? 1), px = sx + d[0] * sw, py = sy + d[1] * sh; ctx.save(); ctx.globalAlpha = d[3] ?? 1;
    circle(ctx, px, py, r * 2); ctx.fillStyle = 'rgba(255,60,60,.25)'; ctx.fill(); circle(ctx, px, py, r); fillStroke(ctx, d[4] || '#ff3b3b', s * .008, '#fff'); ctx.restore();
  }
  ctx.restore();
  rrect(ctx, -w * .12, -h / 2 + h * .028, w * .24, h * .018, h * .01); ctx.fillStyle = '#111'; ctx.fill();
  ctx.restore();
}
// HP di tangan stickman (prop, satuan lokal tokoh)
const handPhone = (o2) => (ctx, k, hand, ang, side) => { if (k === 'R') drawPhone(ctx, hand[0] + .015, hand[1] - .07, .24, { shadow: false, ...o2 }); };

// ---- latar ----
function rainCity(ctx, t, flash = 0) {
  bg(ctx, '#46546e', '#8794ab');
  const R = rng(21);
  for (let i = 0; i < 9; i++) {
    const bw = 110 + R() * 90, bh = 260 + R() * 420, bx = -40 + i * 135;
    ctx.fillStyle = mix('#36425a', '#55627b', R()); ctx.fillRect(bx, 1150 - bh, bw, bh + 10);
    ctx.fillStyle = 'rgba(255,226,140,.55)';
    for (let wy = 1150 - bh + 30; wy < 1120; wy += 55) for (let wx = bx + 18; wx < bx + bw - 25; wx += 38) if (R() > .45) ctx.fillRect(wx, wy, 16, 24);
  }
  ctx.fillStyle = '#353d4b'; ctx.fillRect(0, 1150, W, H - 1150);
  ctx.fillStyle = 'rgba(190,210,240,.16)'; for (let i = 0; i < 6; i++) { ellipse(ctx, 110 + i * 175, 1240 + (i % 2) * 70, 95, 13); ctx.fill(); }
  if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(0, 0, W, H); }
}
function snowScene(ctx, t) {
  bg(ctx, '#a6c2e6', '#eef4fb');
  const R = rng(5);
  for (let i = 0; i < 8; i++) { const bw = 120 + R() * 80, bh = 200 + R() * 300, bx = -30 + i * 145; ctx.fillStyle = '#c6d5ea'; ctx.fillRect(bx, 1120 - bh, bw, bh); ctx.fillStyle = '#fff'; ctx.fillRect(bx - 6, 1120 - bh - 14, bw + 12, 20); }
  ctx.fillStyle = '#f7fbff'; ctx.fillRect(0, 1120, W, H - 1120);
}
function stormClouds(ctx, t, dark = 1) {
  for (let i = 0; i < 5; i++) { const x = ((i * 260 + t * 30) % 1500) - 200; ctx.save(); ctx.globalAlpha = .9; cloudShape(ctx, x, 230 + (i % 2) * 90, 170, i + 2); ctx.fillStyle = mix('#5d6880', '#3b4458', dark); ctx.fill(); ctx.restore(); }
}
function dip(ctx, t, at) { const a = t < at ? inv(at - .17, at, t) * .85 : (1 - inv(at, at + .2, t)) * .85; darkness(ctx, a, '#000'); }

const YOU = { hat: NOHAT, cols: PAL.blue, belt: false };
const C = (base, o) => Object.assign({}, base, o, { face: Object.assign({}, base.face || {}, o.face || {}) });

const SHOTS = [];
const shot = (start, end, tr, draw) => SHOTS.push({ start, end, tr, draw });

// 1 · hook: sosis memencet layar (0-2,1)
shot(0, 2.1, null, (ctx, lt, t) => {
  bg(ctx, '#ffe9a8', '#ffc26b'); pushIn(ctx, lt, 2.1, .05);
  const taps = [.92, 1.54], lit = Math.max(...taps.map(a => clamp(1 - Math.abs(t - a - .05) / .25)));
  drawPhone(ctx, 540, 740, 900, { screen: 'home', lit, appPop: [null, null, null, null, 1 + .25 * lit] });
  for (const a of taps) ripple(ctx, 560, 700, t, a, 'rgba(255,255,255,.95)', 140);
  const reach = taps.reduce((v, a) => Math.max(v, clamp(1 - Math.abs(t - a) / .28)), 0);
  const sx = lerp(980, 640, Math.max(reach, E(t, 0, .5) * .25)), sy = lerp(980, 760, reach);
  drawSausage(ctx, sx, sy, 330, -.75);
});
// 2 · ...tapi ngadat kena gerimis (2,1-4,04)
shot(2.1, 4.04, 'whip', (ctx, lt, t) => {
  bg(ctx, '#5a6782', '#97a3ba'); pushIn(ctx, lt, 1.94, .05);
  const hits = [[2.56, .3, .35], [2.94, .7, .55], [3.14, .45, .7], [3.4, .62, .25]];
  const k = shake(t, 9 * clamp((t - 2.5) * 2));
  ctx.save(); ctx.translate(k[0], k[1]);
  drawPhone(ctx, 540, 740, 900, {
    screen: 'home', t, glitch: t > 2.6, app: E(t, 3.15, 3.5),
    drops: hits.filter(h => t > h[0] - .05).map(h => [h[1], h[2], .05 * Math.min(1, P(t, h[0] - .05, .2))]),
    dots: hits.filter(h => t > h[0]).map(h => [h[1], h[2], P(t, h[0], .25)]),
  });
  ctx.restore();
  drawRain(ctx, t, 110, 3, .55);
});
// 3 · Korea Selatan 2010: sarung tangan tidak mempan (4,04-6,3)
shot(4.04, 6.3, null, (ctx, lt, t) => {
  snowScene(ctx, t); pushIn(ctx, lt, 2.26, .05);
  const tap = Math.sin(clamp((t - 5.0) / .9) * Math.PI * 3) > 0 ? 1 : 0;
  const o = C(YOU, { x: 560, y: 1180, s: 620, cols: PAL.navy, face: { eyes: 'normal', look: [.4, .5], mouth: t > 5.3 ? 'frown' : 'flat', browAng: t > 5.3 ? .3 : 0 },
    arms: { L: { ik: [.1 + tap * .03, -.52 + tap * .03] }, R: { ik: [.12, -.5] } }, prop: (ctx, k, hand, ang, side) => { if (k === 'R') drawPhone(ctx, hand[0] + .015, hand[1] - .07, .24, { shadow: false, screen: 'off' }); mitten(ctx, hand); } });
  drawStick(ctx, o); beanie(ctx, o); scarf(ctx, o);
  if (t > 5.4) sweat(ctx, 700, 560, 34, E(t, 5.4, 5.6));
  bigText(ctx, '2010', 540, 330, 190, P(t, 4.32), -.06, '#fff');
  pill(ctx, 'Korea Selatan', 540, 470, 46, '#2f63c9', '#fff', P(t, 6.0));
  drawSnow(ctx, t);
});
// 4 · ...beneran pakai sosis, layar menyala (6,3-8,84)
shot(6.3, 8.84, 'whip', (ctx, lt, t) => {
  snowScene(ctx, t); pushIn(ctx, lt, 2.54, .06);
  const got = E(t, 6.66, 7.1), tapK = clamp(1 - Math.abs(t - 7.5) / .25), on = t > 7.45;
  const o = C(YOU, { x: 560, y: 1180, s: 620, cols: PAL.navy, face: { eyes: on ? 'happy' : 'wide', mouth: on ? 'grin' : 'o' },
    arms: { L: { ik: [lerp(-.25, .02 + tapK * .05, got), lerp(-.35, -.5 - tapK * .02, got)] }, R: { ik: [.12, -.5] } },
    prop: (ctx, k, hand, ang, side) => {
      if (k === 'R') drawPhone(ctx, hand[0] + .015, hand[1] - .07, .24, { shadow: false, screen: on ? 'home' : 'off', lit: on ? clamp(1 - (t - 7.45) * 2) : 0 });
      if (k === 'L') drawSausage(ctx, hand[0] + .05, hand[1] - .02, .17, -.5);
      mitten(ctx, hand);
    } });
  drawStick(ctx, o); beanie(ctx, o); scarf(ctx, o);
  if (on) { sparkle(ctx, 760, 700, 40, E(t, 7.45, 7.7)); sparkle(ctx, 640, 600, 26, E(t, 7.55, 7.8)); }
  pill(ctx, 'Korea Selatan · 2010', 540, 330, 44, '#2f63c9', '#fff', 1);
  drawSnow(ctx, t);
});
// 5 · penjualan sosis naik 39% (8,84-11,54)
shot(8.84, 11.54, null, (ctx, lt, t) => {
  bg(ctx, '#fff3d6', '#ffd99a'); pushIn(ctx, lt, 2.7, .05);
  const base = 1150, bw = 230, h0 = 330, grow = E(t, 9.92, 10.7), h1 = h0 * (1 + .39 * grow);
  rrect(ctx, 250, base - h0, bw, h0, 18); fillStroke(ctx, '#d9cbb4', 8);
  rrect(ctx, 600, base - h1, bw, h1, 18); fillStroke(ctx, '#e0392f', 8);
  for (let i = 0; i < 5; i++) drawSausage(ctx, 715, base - 50 - i * 70 * (h1 / h0), 150, .12 * (i % 2 ? 1 : -1));
  line(ctx, 180, base, 900, base, 10);
  text(ctx, 'tahun lalu', 365, base + 50, 40, INK); text(ctx, '2010', 715, base + 50, 40, INK);
  const n = Math.round(39 * grow);
  bigText(ctx, `+${n}%`, 640, base - h1 - 110, 120, t > 9.9 ? 1 + .08 * clamp(1 - Math.abs(t - 10.75) / .2) : 0, 0, '#ffd23a');
  if (t > 10.2) { ctx.save(); ctx.translate(890, base - h1 - 40 - 20 * E(t, 10.2, 10.6)); path(ctx, [[0, -60], [40, 0], [14, 0], [14, 60], [-14, 60], [-14, 0], [-40, 0]]); fillStroke(ctx, '#3fa35b', 7); ctx.restore(); }
  dip(ctx, t, 11.54);
});
// 6 · Tapi di sini, musuhnya hujan (11,54-13,92) — dip ke hitam di "tapi"
shot(11.54, 13.92, 'whip', (ctx, lt, t) => {
  const fl = clamp(1 - Math.abs(t - 13.05) / .12) * .8 + clamp(1 - Math.abs(t - 13.3) / .08) * .5;
  rainCity(ctx, t, 0); pushIn(ctx, lt, 2.38, .07, 540, 600);
  stormClouds(ctx, t, E(t, 11.6, 12.3));
  if (t > 13.0 && t < 13.35) bolt(ctx, 760, 260, 640, 900, t, 4, 14);
  drawRain(ctx, t, 140, 5, .6, 80, 2300);
  if (fl > 0) { ctx.fillStyle = `rgba(255,255,255,${fl})`; ctx.fillRect(0, 0, W, H); }
  dip(ctx, t, 11.54);
});
// 7 · buka peta di bawah gerimis (13,92-15,72)
shot(13.92, 15.72, null, (ctx, lt, t) => {
  rainCity(ctx, t); pushIn(ctx, lt, 1.8, .05);
  const o = C(YOU, { x: 520, y: 1190, s: 640, cols: PAL.green, face: { eyes: 'normal', look: [.5, .6], mouth: 'flat' }, arms: { L: [.35, -.2], R: { ik: [.14, -.48] } }, prop: handPhone({ screen: 'map' }) });
  drawStick(ctx, o);
  for (let i = 0; i < 4; i++) { const dt = (t * 1.3 + i * .25) % 1; drawDrop(ctx, 470 + i * 40, 520 + dt * 260, 14, 1 - dt); }
  drawRain(ctx, t, 120, 6, .5);
});
// 8 · layarnya malah pencet sendiri (15,72-17,22)
shot(15.72, 17.22, 'whip', (ctx, lt, t) => {
  bg(ctx, '#56637c', '#929eb5'); pushIn(ctx, lt, 1.5, .06);
  const hits = [[15.8, .3, .4], [16.06, .7, .3], [16.24, .5, .62], [16.52, .25, .75], [16.7, .72, .68]];
  const jit = hits.filter(h => t > h[0]).length;
  drawPhone(ctx, 540, 720, 920, {
    screen: 'map', mapX: Math.sin(jit * 2.1) * .12 * clamp(jit), mapY: Math.cos(jit * 1.7) * .08 * clamp(jit), mapZ: 1 + jit * .12,
    drops: hits.filter(h => t > h[0] - .06).map(h => [h[1], h[2], .05]), dots: hits.filter(h => t > h[0]).map(h => [h[1], h[2], P(t, h[0], .22)]),
  });
  for (const h of hits) ripple(ctx, 540 + (h[1] - .5) * 405, 720 + (h[2] - .5) * 828, t, h[0], 'rgba(255,80,80,.9)');
  drawRain(ctx, t, 90, 8, .45);
});
// 9 · pasti mikir layarnya rusak kena air (17,22-19,3)
shot(17.22, 19.3, null, (ctx, lt, t) => {
  bg(ctx, '#dfe8f5', '#b9c8de'); pushIn(ctx, lt, 2.08, .05);
  const o = C(YOU, { x: 380, y: 1190, s: 660, cols: PAL.green, face: { eyes: 'normal', look: [.6, -.5], mouth: 'frown', browAng: -.25 }, arms: { L: [.35, -.2], R: { ik: [.14, -.48] } }, prop: handPhone({ screen: 'off', drops: [[.4, .3, .05], [.6, .6, .05]] }) });
  drawStick(ctx, o);
  const bk = P(t, 17.74, .35);
  bubble(ctx, 740, 470, 420, 330, bk, 500, 700);
  if (bk > .5) {
    ctx.save(); ctx.globalAlpha = clamp((bk - .5) * 2);
    drawPhone(ctx, 690, 470, 250, { screen: 'off', shadow: false, rot: -.1 });
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(660, 400); ctx.lineTo(700, 460); ctx.lineTo(680, 500); ctx.lineTo(720, 560); ctx.stroke();
    ctx.restore();
    mark(ctx, 840, 470, 60, false, P(t, 18.34));
  }
});
// 10 · masuk akal, kan? (19,3-20,46)
shot(19.3, 20.46, 'whip', (ctx, lt, t) => {
  bg(ctx, '#dfe8f5', '#b9c8de'); pushIn(ctx, lt, 1.16, .04);
  const nod = Math.sin(clamp((t - 19.34) / .6) * Math.PI * 2) * .06;
  const o = C(YOU, { x: 540, y: 1190, s: 700, cols: PAL.green, headTilt: nod, face: { eyes: 'half', mouth: 'smirk', browOne: 1 }, arms: { L: [1.0, -2.3], R: [1.0, -2.3] } });
  drawStick(ctx, o);
  bigText(ctx, '?', 800, 420, 200, P(t, 19.84), .15, '#ffd23a');
});
// 11 · Tunggu. Layarnya baik-baik saja. (20,46-22,36)
shot(20.46, 22.36, 'whip', (ctx, lt, t) => {
  bg(ctx, '#ffe066', '#ffbf3a'); pushIn(ctx, lt, 1.9, .05);
  const fr = clamp(1 - (t - 20.46) / .15); if (fr > 0) { ctx.fillStyle = `rgba(255,255,255,${fr})`; ctx.fillRect(0, 0, W, H); }
  const o = C(YOU, { x: 300, y: 1190, s: 600, cols: PAL.green, face: { eyes: 'wide', look: [.8, -.2], mouth: 'o', browUp: 1 }, arms: { L: [2.4, .2], R: [.4, -.2] } });
  drawStick(ctx, o);
  const k = P(t, 20.98, .4);
  if (k > 0) { ctx.save(); ctx.translate(700, 700); ctx.scale(k, k); ctx.translate(-700, -700); drawPhone(ctx, 700, 700, 640, { screen: 'ok', mood: 'happy' }); ctx.restore(); }
  mark(ctx, 900, 380, 80, true, P(t, 21.32));
});
// 12 · Nah, begini cara kerjanya (22,36-23,96): kaca pembesar menukik ke layar
shot(22.36, 23.96, null, (ctx, lt, t) => {
  bg(ctx, '#20263a', '#3a4566');
  const z = 1 + 1.6 * easeIn(inv(22.8, 23.96, t)); ctx.translate(540, 760); ctx.scale(z, z); ctx.translate(-540, -760);
  drawPhone(ctx, 540, 760, 820, { screen: 'home' });
  const mk = E(t, 22.4, 22.9), mx = lerp(900, 600, mk), my = lerp(1100, 760, mk);
  circle(ctx, mx, my, 150); ctx.fillStyle = 'rgba(200,235,255,.25)'; ctx.fill(); ctx.lineWidth = 22; ctx.strokeStyle = INK; ctx.stroke();
  line(ctx, mx + 105, my + 105, mx + 230, my + 230, 34, '#7a4bc4');
});
// 13 · membaca listrik di jarimu, bukan tekanannya (23,96-26,8)
shot(23.96, 26.8, null, (ctx, lt, t) => {
  bg(ctx, '#1d2336', '#323c5c'); pushIn(ctx, lt, 2.84, .04);
  // kaca layar dilihat dari samping
  rrect(ctx, 120, 860, 840, 60, 20); fillStroke(ctx, 'rgba(160,215,255,.55)', 8, '#bfe6ff');
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(140, 870, 800, 10);
  pill(ctx, 'kaca layar', 540, 990, 40, '#2f63c9', '#fff', P(t, 24.24));
  // jari mendekat
  const fy = lerp(380, 790, E(t, 24.0, 24.7));
  line(ctx, 470, 120, 470, fy, 120, '#f6e3cf');
  ctx.save(); rrect(ctx, 410, fy - 260, 120, 300, 60); fillStroke(ctx, '#f6e3cf', 9); rrect(ctx, 432, fy - 40, 76, 60, 26); fillStroke(ctx, '#fbefe4', 6); ctx.restore();
  // listrik
  const on = clamp((t - 25.08) / .15);
  if (on > 0 && t < 26.05) { bolt(ctx, 470, fy + 30, 470, 860, t, 2, 10, on); boltIcon(ctx, 690, 560, 90, P(t, 25.08)); }
  if (t > 25.08) for (let i = 0; i < 3; i++) ripple(ctx, 470, 890, t, 25.1 + i * .3, 'rgba(255,210,58,.9)', 160);
  // bukan tekanan
  const pk = P(t, 26.1, .3);
  if (pk > 0) {
    ctx.save(); ctx.translate(760, 560); ctx.scale(pk, pk);
    path(ctx, [[-90, 70], [90, 70], [60, -60], [-60, -60]]); fillStroke(ctx, '#7d8796', 8); text(ctx, 'kg', 0, 10, 56, '#fff');
    ctx.restore(); mark(ctx, 860, 470, 56, false, P(t, 26.3));
  }
});

// ---- (26,80-31,96: sisipan urai-lapisan) ----

// 14 · tubuh kita kebanyakan air (31,96-34,82)
shot(31.96, 34.82, 'whip', (ctx, lt, t) => {
  bg(ctx, '#e8f4ff', '#bfdcf5'); pushIn(ctx, lt, 2.86, .05);
  const o = C(YOU, { x: 540, y: 1200, s: 900, cols: ['#f6f1e8', '#f6f1e8'], face: { eyes: 'happy', mouth: 'smile' }, arms: { L: [.5, -.3], R: [.5, -.3] } });
  drawStick(ctx, o);
  // air mengisi badan
  const lvl = E(t, 32.4, 33.2), s = o.s, tTop = o.y - .62 * s, tBot = o.y - .27 * s, tw = .25 * s;
  ctx.save(); rrect(ctx, o.x - tw / 2 + 6, tTop + 6, tw - 12, tBot - tTop - 12, .09 * s); ctx.clip();
  const wy = lerp(tBot, tTop + (tBot - tTop) * .3, lvl);
  ctx.beginPath(); ctx.moveTo(o.x - tw, tBot + 10);
  for (let x = -tw; x <= tw; x += 10) ctx.lineTo(o.x + x, wy + Math.sin(x * .05 + t * 5) * 8);
  ctx.lineTo(o.x + tw, tBot + 10); ctx.closePath(); ctx.fillStyle = 'rgba(70,170,240,.75)'; ctx.fill(); ctx.restore();
  drawDrop(ctx, 830, 470, 70 * P(t, 32.48));
  if (t > 33.74) { bolt(ctx, 300, 540, 470, 760, t, 6, 9, E(t, 33.74, 33.9)); bolt(ctx, 470, 760, 520, 1150, t, 7, 9, E(t, 33.8, 33.95)); boltIcon(ctx, 830, 640, 70, P(t, 33.74)); }
});
// 15 · setetes hujan juga menghantarkan listrik (34,82-37,54)
shot(34.82, 37.54, 'whip', (ctx, lt, t) => {
  bg(ctx, '#2a3048', '#47526f'); pushIn(ctx, lt, 2.72, .06);
  drawRain(ctx, t, 60, 11, .25);
  const fall = E(t, 35.5, 36.0), y = lerp(-150, 700, fall);
  const glow = clamp((t - 36.48) / .2);
  if (glow > 0) { ctx.save(); circle(ctx, 540, y, 260); const g = ctx.createRadialGradient(540, y, 40, 540, y, 260); g.addColorStop(0, `rgba(255,220,80,${.55 * glow})`); g.addColorStop(1, 'rgba(255,220,80,0)'); ctx.fillStyle = g; ctx.fill(); ctx.restore(); }
  drawDrop(ctx, 540, y, 190);
  if (glow > 0) { bolt(ctx, 180, 300, 520, y - 20, t, 9, 10, glow); bolt(ctx, 560, y + 60, 900, 1120, t, 10, 10, glow); }
});
// 16 · tiap tetes dihitung jari tambahan (37,54-40,1)
shot(37.54, 40.1, 'whip', (ctx, lt, t) => {
  bg(ctx, '#56637c', '#929eb5'); pushIn(ctx, lt, 2.56, .04);
  const hits = [[37.8, .28, .3], [38.08, .7, .42], [38.36, .42, .62], [38.66, .72, .78], [38.92, .3, .82]];
  drawPhone(ctx, 540, 760, 900, { screen: 'home', drops: hits.filter(h => t > h[0] - .05).map(h => [h[1], h[2], .05]), dots: hits.filter(h => t > h[0]).map(h => [h[1], h[2], P(t, h[0], .22)]) });
  for (const h of hits) { const px = 540 + (h[1] - .5) * 396, py = 760 + (h[2] - .5) * 810; ghostFinger(ctx, px, py, .55 * E(t, h[0], h[0] + .2), .35 + h[1] * .4); }
  const n = hits.filter(h => t > h[0]).length;
  if (n) pill(ctx, `${n} jari`, 540, 240, 60, '#e0392f', '#fff', 1 + .1 * clamp(1 - (t - hits[n - 1][0]) / .15));
  drawRain(ctx, t, 50, 12, .3);
});
// 17 · satu tetes, satu sentuhan palsu (40,1-42,3)
shot(40.1, 42.3, 'whip', (ctx, lt, t) => {
  bg(ctx, '#fff3d6', '#ffd99a'); pushIn(ctx, lt, 2.2, .05);
  drawDrop(ctx, 290, 660, 130 * P(t, 40.1));
  text(ctx, '=', 540, 660, 160 * clamp(P(t, 40.6)), INK);
  const d = P(t, 40.9);
  if (d > 0) { circle(ctx, 790, 660, 150 * d); ctx.fillStyle = 'rgba(255,60,60,.25)'; ctx.fill(); circle(ctx, 790, 660, 80 * d); fillStroke(ctx, '#ff3b3b', 10, '#fff'); ghostFinger(ctx, 790, 660, .5 * d, .6); }
  const sk = P(t, 41.4, .25);
  if (sk > 0) { ctx.save(); ctx.translate(790, 900); ctx.rotate(-.12); ctx.scale(2 - sk, 2 - sk); ctx.globalAlpha = clamp(sk); rrect(ctx, -170, -60, 340, 120, 18); ctx.lineWidth = 12; ctx.strokeStyle = '#e0392f'; ctx.stroke(); text(ctx, 'PALSU', 0, 6, 80, '#e0392f'); ctx.restore(); }
});
// 18 · insinyur punya cara kedua (42,3-43,76)
shot(42.3, 43.76, null, (ctx, lt, t) => {
  bg(ctx, '#e9f1e4', '#c8dcc0'); pushIn(ctx, lt, 1.46, .05);
  const o = C(YOU, { x: 420, y: 1190, s: 680, cols: PAL.yellow, face: { eyes: 'normal', look: [.6, -.4], mouth: 'smile' }, arms: { L: [.4, -.2], R: [2.6, .3] } });
  drawStick(ctx, o); hardhat(ctx, o);
  const bk = P(t, 43.08, .35);
  if (bk > 0) { ctx.save(); ctx.translate(790, 420); ctx.scale(bk, bk); circle(ctx, 0, 0, 110); fillStroke(ctx, '#ffe14d', 10); text(ctx, '2', 0, 8, 120, INK); ctx.restore(); }
  pill(ctx, 'cara kedua', 790, 600, 46, '#2f63c9', '#fff', P(t, 43.2));
});
// 19 · mengukur listrik ke tanah tempat kamu berdiri (43,76-45,96)
function groundDiagram(ctx, t, o, extra) {
  bg(ctx, '#1f2538', '#36405e');
  ctx.fillStyle = '#5b4632'; ctx.fillRect(0, 1180, W, H - 1180); ctx.fillStyle = '#6f573e'; ctx.fillRect(0, 1180, W, 26);
  drawStick(ctx, o);
  if (extra) extra();
}
shot(43.76, 45.96, null, (ctx, lt, t) => {
  const o = C(YOU, { x: 470, y: 1180, s: 700, cols: PAL.green, face: { eyes: 'normal', look: [.6, .3], mouth: 'smile' }, arms: { L: [.3, -.15], R: { ik: [.15, -.5] } }, prop: handPhone({ screen: 'home' }) });
  pushIn(ctx, lt, 2.2, .04, 540, 900);
  groundDiagram(ctx, t, o, () => {
    // jalur ukur: HP -> tangan -> badan -> kaki -> tanah
    const pts = [[600, 760], [560, 820], [480, 930], [470, 1060], [460, 1180]];
    const k = E(t, 43.9, 44.7); ctx.save(); ctx.setLineDash([22, 16]); ctx.lineDashOffset = -t * 120; ctx.lineWidth = 12; ctx.strokeStyle = '#ffd23a'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(...pts[0]); const seg = k * (pts.length - 1);
    for (let i = 1; i < pts.length; i++) { const f = clamp(seg - (i - 1)); if (f <= 0) break; ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)); }
    ctx.stroke(); ctx.restore();
    const gk = clamp((t - 44.52) / .3);
    if (gk > 0) { ctx.save(); const g = ctx.createRadialGradient(460, 1190, 10, 460, 1190, 330); g.addColorStop(0, `rgba(255,210,58,${.6 * gk})`); g.addColorStop(1, 'rgba(255,210,58,0)'); ctx.fillStyle = g; ctx.fillRect(100, 1000, 720, 400); ctx.restore(); pill(ctx, 'tanah', 770, 1110, 44, '#6f573e', '#fff', P(t, 44.52)); }
  });
});
// 20 · tetes hujan tidak terhubung ke tanah → diabaikan (45,96-49,22)
shot(45.96, 49.22, 'whip', (ctx, lt, t) => {
  pushIn(ctx, lt, 3.26, .06, 600, 760);
  bg(ctx, '#1f2538', '#36405e');
  ctx.fillStyle = '#5b4632'; ctx.fillRect(0, 1180, W, H - 1180); ctx.fillStyle = '#6f573e'; ctx.fillRect(0, 1180, W, 26);
  const grey = E(t, 48.34, 48.7);
  drawPhone(ctx, 600, 640, 820, { screen: 'home', drops: [[.45, .45, .07, 1, grey]], dots: grey < 1 ? [[.45, .45, 1.2 * (1 - grey) * P(t, 46.0)]] : [] });
  // garis putus ke tanah: gagal
  const k = E(t, 46.3, 46.9);
  ctx.save(); ctx.setLineDash([22, 16]); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(255,210,58,.85)'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(600, 700); ctx.lineTo(600, lerp(700, 900, k)); ctx.stroke(); ctx.restore();
  mark(ctx, 600, 980, 70, false, P(t, 46.64));
  pill(ctx, 'diabaikan', 600, 300, 56, '#7d8796', '#fff', P(t, 48.34));
  drawRain(ctx, t, 50, 14, .25);
});
// 21 · jadi HP-mu bukan takut air (49,22-51,04)
shot(49.22, 51.04, 'whip', (ctx, lt, t) => {
  bg(ctx, '#8fd3ff', '#d8f1ff'); pushIn(ctx, lt, 1.82, .05);
  const b = Math.abs(Math.sin(t * 6)) * 20;
  drawPhone(ctx, 540, 720 - b, 760, { screen: 'face', mood: 'happy', rot: Math.sin(t * 3) * .05 });
  for (let i = 0; i < 6; i++) { const dt = (t * 1.6 + i / 6) % 1; drawDrop(ctx, 300 + i * 95, lerp(160, 360, dt), 26, 1 - dt); }
  mark(ctx, 860, 1060, 70, true, P(t, 50.16));
});
// 22 · susah membedakan jarimu, setetes gerimis, dan sosis (51,04-55,08)
shot(51.04, 55.08, 'whip', (ctx, lt, t) => {
  bg(ctx, '#ffe9a8', '#ffc26b'); pushIn(ctx, lt, 4.04, .04);
  const conf = t > 54.8;
  drawPhone(ctx, 540, 930, 560, { screen: 'face', mood: conf ? 'spiral' : 'look', t });
  const items = [[200, 52.5], [540, 53.4], [880, 54.66]];
  items.forEach(([x, at], i) => {
    const k = P(t, at, .35); if (k <= 0) return;
    ctx.save(); ctx.translate(x, 420); ctx.scale(k, k);
    circle(ctx, 0, 0, 130); fillStroke(ctx, '#fff', 9);
    if (i === 0) { rrect(ctx, -40, -95, 80, 170, 40); fillStroke(ctx, '#f6e3cf', 8); rrect(ctx, -26, -90, 52, 44, 18); fillStroke(ctx, '#fbefe4', 5); }
    if (i === 1) drawDrop(ctx, 0, 0, 80);
    if (i === 2) drawSausage(ctx, 0, 0, 190, -.6);
    ctx.restore();
    if (t > at + .1) bolt(ctx, x, 560, lerp(x, 540, .7), 690, t, 20 + i, 7, .9);
  });
  if (conf) bigText(ctx, '?', 760, 700, 150, P(t, 54.8), .2, '#e0392f');
});
// 23 · CTA: pencet tombol ikuti (55,08-59,2)
shot(55.08, 59.2, null, (ctx, lt, t) => {
  bg(ctx, '#2a3048', '#47526f'); pushIn(ctx, lt, 4.1, .04);
  const press = clamp(1 - Math.abs(t - 56.3) / .18);
  ctx.save(); ctx.translate(540, 700); ctx.scale(1 - press * .06, 1 - press * .1);
  rrect(ctx, -300, -110, 600, 220, 110); fillStroke(ctx, '#e0392f', 12); text(ctx, 'IKUTI', 0, 8, 110, '#fff'); ctx.restore();
  const sx = lerp(980, 830, E(t, 55.3, 56.2)), sy = lerp(1060, 870, E(t, 55.3, 56.2)) + press * 20;
  drawSausage(ctx, sx, sy, 300, -.75);
  ripple(ctx, 760, 790, t, 56.3, 'rgba(255,255,255,.9)', 260);
  bigText(ctx, 'Cetakinds', 540, 1000, 96, P(t, 57.4), 0, '#ffd23a');
  if (t > 56.3) { sparkle(ctx, 250, 540, 40, E(t, 56.3, 56.6)); sparkle(ctx, 850, 560, 32, E(t, 56.4, 56.7)); }
});
