// muat font lebih dulu supaya document.fonts.ready (ditunggu renderer) menahan frame pertama sampai Poppins siap
document.fonts.load('700 40px Poppins');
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
