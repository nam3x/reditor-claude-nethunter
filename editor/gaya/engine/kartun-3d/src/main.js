import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import * as SH from './shots.js';
import { fontPapan } from './indonesia.js';
const { SHOTS, CAPTIONS, FADES } = SH;

// HD: ukuran mengikuti viewport (renderer reditor = 1080x1920); pratinjau manual tetap 720x1280
const W = window.innerWidth >= 1000 ? 1080 : 720, H = Math.round(W * 16 / 9);
document.getElementById('stage').style.cssText = `width:${W}px;height:${H}px`;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('stage').prepend(renderer.domElement);

// ---------- shared environment (reflections for the metal) ----------
const SKY_FRAG = `
  uniform vec3 top, mid, horizon, floorC; varying vec3 vDir;
  void main(){
    vec3 d = normalize(vDir);
    float y = d.y;
    vec3 c = y > 0.0 ? mix(mix(horizon, mid, smoothstep(0.0,0.12,y)), top, smoothstep(0.1,0.8,y))
                     : mix(horizon, floorC, smoothstep(0.0,-0.08,y));
    gl_FragColor = vec4(c,1.0);
    #include <colorspace_fragment>
  }`;
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(0x2b78d6) }, mid: { value: new THREE.Color(0x5b9fea) },
      horizon: { value: new THREE.Color(0x92c3f2) }, floorC: { value: new THREE.Color(0xa9cdf1) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix*vec4(position,1.)).xyz - cameraPosition; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, toneMapped: false,
  });
}
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
{
  const s = new THREE.Mesh(new THREE.SphereGeometry(20, 64, 32), skyMaterial());
  s.material.toneMapped = true; envScene.add(s);
  const u = s.material.uniforms;
  u.top.value.set(0x9aa6b6); u.mid.value.set(0xb7c2cf); u.horizon.value.set(0xe2e6ea); u.floorC.value.set(0x5c6066);
  const panel = (w, h, pos, inten) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(inten, inten, inten), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envScene.add(m);
  };
  panel(8, 4, [-6, 8, 6], 3.2);   // key softbox
  panel(4, 10, [9, 3, -2], 1.6); // rim strip
  panel(10, 3, [0, 4, -9], 1.0);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x7d8fa6 }));
  fl.rotation.x = -Math.PI / 2; fl.position.y = -1.2; fl.material.color.set(0x55595f); envScene.add(fl);
}
const envTex = pmrem.fromScene(envScene, 0.02).texture;

export function makeStage({ shadowSize = 3, sunDir = [-3, 6, 4], sun = 2.3 } = {}) {
  const scene = new THREE.Scene();
  scene.environment = envTex;
  scene.environmentIntensity = 1.0;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), skyMaterial());
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky); scene.userData.sky = sky;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x1a3a66, opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x7f93ad, 0.75); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff3e6, sun);
  key.position.set(...sunDir); key.castShadow = true;
  key.shadow.mapSize.set(W > 720 ? 2048 : 1536, W > 720 ? 2048 : 1536);
  const c = key.shadow.camera; c.left = c.bottom = -shadowSize; c.right = c.top = shadowSize; c.near = 0.5; c.far = 30;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xdbe9ff, 1.2); rim.position.set(4, 3, -5); scene.add(rim);
  scene.userData.key = key;
  return scene;
}

// ---------- post ----------
// Anti-alias: SMAA pasca-proses, bukan MSAA 4x. Di SwiftShader (CPU) MSAA 4x memakan ±1 dtk/frame pada 1080x1920;
// SMAA ±25-30% lebih cepat per frame, SSIM 0,992-0,998 terhadap MSAA 4x (diukur 2026-12-03). MSAA 2x = 4x di SwiftShader.
const rt = new THREE.WebGLRenderTarget(W, H, { samples: 0, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
const dummyScene = new THREE.Scene(), dummyCam = new THREE.PerspectiveCamera();
const renderPass = new RenderPass(dummyScene, dummyCam);
const bokeh = new BokehPass(dummyScene, dummyCam, { focus: 2, aperture: 0.002, maxblur: 0.01 });
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.25, 0.4, 1.6);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.28 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*7.13) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = vUv - 0.5; q.x *= 0.5625;
      c.rgb *= 1.0 - uVig * smoothstep(0.18, 0.62, length(q));
      c.rgb += (h(vUv*1920.0) - 0.5) * 0.018;
      gl_FragColor = c; }`,
});
composer.addPass(renderPass);
composer.addPass(bokeh);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(new SMAAPass(W, H));   // setelah OutputPass (nilai sRGB), sebelum grain grade
composer.addPass(grade);

// ---------- timeline ----------
const capEl = document.getElementById('cap');
const fadeEl = document.getElementById('fade');
const hud = document.getElementById('hud');
const built = new Map();
function getShot(i) {
  if (!built.has(i)) built.set(i, SHOTS[i].build({ makeStage, W, H }));
  return built.get(i);
}

// peta waktu VO -> timeline adegan (shots.js PETA_WAKTU {vo:[...], asli:[...]}), linear per potongan
const PW = SH.PETA_WAKTU;
function petaWaktu(t) {
  if (!PW) return t;
  const a = PW.vo, b = PW.asli, n = a.length;
  if (t >= a[n - 1]) return b[n - 1] + (t - a[n - 1]);
  let i = 0; while (i < n - 2 && t >= a[i + 1]) i++;
  return b[i] + (t - a[i]) * (b[i + 1] - b[i]) / (a[i + 1] - a[i]);
}
const DURATION = PW ? PW.vo[PW.vo.length - 1] : SH.DURATION;
window.DURATION = DURATION;
// siapkan adegan di detik VO tVO (animasi + kamera) tanpa menggambar; dipakai renderAt dan cekTeks
function siapkan(tVO) {
  const t = petaWaktu(tVO);
  let idx = SHOTS.findIndex(s => t >= s.start && t < s.end);
  if (idx < 0) idx = SHOTS.length - 1;
  const def = SHOTS[idx];
  const shot = getShot(idx);
  const r = shot.update(t - def.start, t) || {};
  const cam = shot.camera;
  cam.aspect = W / H; cam.updateProjectionMatrix();
  shot.scene.userData.sky.position.copy(cam.position);
  return { t, idx, shot, r, cam };
}

// QC keterbacaan tulisan di adegan (indonesia.js tandai()): untuk tiap mesh bertulisan hitung bagian yang di dalam bingkai,
// bagian yang benar-benar terlihat (raycast dari kamera; objek tembus pandang tipis tidak dihitung menutupi), tinggi huruf
// dalam px pada keluaran 1080x1920, posisi vertikal di layar, dan apakah mukanya menghadap kamera. Tanpa menggambar.
const _ray = new THREE.Raycaster();
const _v = new THREE.Vector3(), _c = new THREE.Vector3(), _u = new THREE.Vector3(), _n = new THREE.Vector3();
const tampak = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
window.cekTeks = (tVO) => {
  const { idx, shot, cam } = siapkan(tVO);
  const scene = shot.scene;
  scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
  const teks = [], penutup = [];
  scene.traverse((o) => {
    if (!o.isMesh || o === scene.userData.sky || !tampak(o)) return;
    if (o.userData.teks) teks.push(o);
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m && m.transparent && (m.opacity ?? 1) < 0.6) return;   // kaca/galon/air tidak menutup tulisan
    if (m && m.isShadowMaterial) return;
    penutup.push(o);
  });
  const OUT_H = 1920, OUT_W = 1080;
  const hasil = teks.map((m) => {
    const T = m.userData.teks;
    let diBingkai = 0, terlihat = 0;
    for (const p of T.titik) {
      _v.set(p[0], p[1], p[2]).applyMatrix4(m.matrixWorld);
      const d = _v.distanceTo(cam.position);
      const q = _v.clone().project(cam);
      if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || q.z < -1 || q.z > 1) continue;
      diBingkai++;
      _ray.set(cam.position, _v.clone().sub(cam.position).normalize()); _ray.far = d - 0.01;
      const hit = _ray.intersectObjects(penutup, false).find((h) => h.object !== m && h.distance < d - 0.02);
      if (!hit) terlihat++;
    }
    const n = T.titik.length;
    _c.set(0, 0, 0); for (const p of T.titik) _c.x += p[0] / n, _c.y += p[1] / n, _c.z += p[2] / n;
    _c.applyMatrix4(m.matrixWorld);
    _n.set(...T.normal).transformDirection(m.matrixWorld);
    const menghadap = _n.dot(cam.position.clone().sub(_c)) > 0;
    // arah atas muka tulisan; panjang = tinggi huruf x skala dunia (transformDirection menormalkan, jadi skala dikalikan sendiri)
    _u.set(0, 1, 0).transformDirection(m.matrixWorld).multiplyScalar(T.hurufM * m.getWorldScale(new THREE.Vector3()).y).add(_c);
    const a = _c.clone().project(cam), b = _u.clone().project(cam);
    const hurufPx = Math.hypot((b.x - a.x) * OUT_W / 2, (b.y - a.y) * OUT_H / 2);
    return { label: T.label, wajib: T.wajib, latar: !!T.latar, diBingkai: diBingkai / n, terlihat: menghadap ? terlihat / n : 0,
             hurufPx: Math.round(hurufPx * 10) / 10, yPx: Math.round((1 - a.y) / 2 * OUT_H), menghadap };
  });
  return { t: tVO, shot: idx, teks: hasil };
};

window.renderAt = (tVO) => {
  const { t, idx, shot, r, cam } = siapkan(tVO);
  renderPass.scene = bokeh.scene = shot.scene;
  renderPass.camera = bokeh.camera = cam;
  const dof = r.dof || { focus: 3, aperture: 0, maxblur: 0 };
  bokeh.enabled = dof.aperture > 0;
  bokeh.uniforms.focus.value = dof.focus;
  bokeh.uniforms.aperture.value = dof.aperture;
  bokeh.uniforms.maxblur.value = dof.maxblur ?? 0.012;
  bokeh.uniforms.nearClip.value = cam.near; bokeh.uniforms.farClip.value = cam.far;
  bloom.strength = (r.bloom ?? 0.35) * 0.6;
  renderer.toneMappingExposure = r.exposure ?? 1.0;
  grade.uniforms.uTime.value = t;
  composer.render();
  // captions + fades
  const c = CAPTIONS.filter(c => t >= c[0]).pop();
  capEl.textContent = c && (c[2] == null || t < c[2]) ? c[1] : '';
  let f = 0;
  for (const [a, b, c2, d] of FADES) if (t >= a && t < d) f = Math.max(f, t < b ? (t - a) / (b - a) : t < c2 ? 1 : (d - t) / (d - c2));
  fadeEl.style.opacity = f;
  hud.textContent = `t=${t.toFixed(2)} shot ${idx}`;
  return idx;
};

// interactive preview: ?t=12.3 for a still, otherwise realtime playback
const qs = new URLSearchParams(location.search);
window.ready = Promise.all([document.fonts.ready, fontPapan()]).then(() => true);   // font papan (tulisan di adegan) wajib siap sebelum adegan dibangun
if (qs.has('t')) window.ready.then(() => window.renderAt(parseFloat(qs.get('t'))));
else if (!qs.has('render')) {
  const audio = new Audio('./audio.m4a');
  let t0 = null;
  document.body.addEventListener('click', () => { audio.currentTime = 0; audio.play(); t0 = performance.now(); });
  const loop = () => { const t = t0 ? ((performance.now() - t0) / 1000) % DURATION : 0; window.renderAt(t); requestAnimationFrame(loop); };
  window.ready.then(loop);
}
