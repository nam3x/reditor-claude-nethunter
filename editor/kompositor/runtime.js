// runtime.js - mesin kompositor ringan (PixiJS + pixi-filters + GSAP + lottie), berjalan di Chromium headless.
// Renderer (render.mjs) menyuntikkan window.__KOMPOSISI dan window.__ASET (prefix URL aset), lalu memanggil
// window.siapkan() sekali dan window.renderAt(detik) per frame. Tidak ada ticker: tiap frame dirender eksplisit (deterministik).
/* global PIXI, gsap, lottie */
(() => {
  const K = window.__KOMPOSISI;
  const ASET = window.__ASET || '/aset/';
  const EFEK = { // nama pendek -> kelas pixi-filters / pixi.js
    glow: 'GlowFilter', bloom: 'AdvancedBloomFilter', glitch: 'GlitchFilter', rgbSplit: 'RGBSplitFilter',
    crt: 'CRTFilter', filmLama: 'OldFilmFilter', godray: 'GodrayFilter', shockwave: 'ShockwaveFilter',
    zoomBlur: 'ZoomBlurFilter', motionBlur: 'MotionBlurFilter', radialBlur: 'RadialBlurFilter', blurKawase: 'KawaseBlurFilter',
    tiltShift: 'TiltShiftFilter', pixelate: 'PixelateFilter', outline: 'OutlineFilter', bayangan: 'DropShadowFilter',
    bevel: 'BevelFilter', penyesuaian: 'AdjustmentFilter', hsl: 'HslAdjustmentFilter', gradasiWarna: 'ColorGradientFilter',
    overlayWarna: 'ColorOverlayFilter', twist: 'TwistFilter', bulge: 'BulgePinchFilter', ascii: 'AsciiFilter',
    dot: 'DotFilter', noise: 'SimplexNoiseFilter', refleksi: 'ReflectionFilter', emboss: 'EmbossFilter',
  };
  const BAWAAN = { blur: 'BlurFilter', noisePixi: 'NoiseFilter', alpha: 'AlphaFilter' };
  let app, tl;

  const warna = (v) => (typeof v === 'string' && v.startsWith('#') ? parseInt(v.slice(1), 16) : v);
  const arahkan = (o, k, v) => { // properti bertitik: "scale.x", "uniforms.time"
    const p = k.split('.'); let t = o;
    for (let i = 0; i < p.length - 1; i++) t = t[p[i]];
    return [t, p[p.length - 1], v];
  };

  function buatEfek(e) {
    const nama = EFEK[e.nama] || BAWAAN[e.nama] || e.nama;
    const Kelas = (PIXI.filters && PIXI.filters[nama]) || PIXI[nama];
    if (!Kelas) throw new Error(`efek tidak dikenal: ${e.nama}`);
    const p = { ...(e.param || {}) };
    for (const k of ['color', 'outerColor', 'innerColor', 'lightColor', 'shadowColor']) if (k in p) p[k] = warna(p[k]);
    const f = new Kelas(p);
    if (e.nama === 'glitch' && e.acak !== false) f.seed = e.seed ?? 0.5; // glitch deterministik
    return f;
  }

  async function buatLapisan(L) {
    let o;
    if (L.jenis === 'gambar') {
      const tex = await PIXI.Assets.load(ASET + L.src);
      o = new PIXI.Sprite(tex);
    } else if (L.jenis === 'teks') {
      const g = { fontFamily: 'Poppins, Inter, sans-serif', fontSize: 96, fill: '#ffffff', fontWeight: '700', ...(L.gaya || {}) };
      if (g.stroke && typeof g.stroke === 'object' && g.stroke.color) g.stroke.color = warna(g.stroke.color);
      o = new PIXI.Text({ text: L.teks || '', style: g });
    } else if (L.jenis === 'bentuk') {
      o = new PIXI.Graphics();
      const b = L.bentuk || {};
      if (b.tipe === 'lingkaran') o.circle(0, 0, b.r || 100); else o.roundRect(0, 0, b.w || 200, b.h || 200, b.radius || 0);
      o.fill({ color: warna(b.isi || '#ffffff'), alpha: b.alphaIsi ?? 1 });
      if (b.garis) o.stroke({ color: warna(b.garis), width: b.tebal || 4 });
    } else if (L.jenis === 'lottie') {
      const data = await (await fetch(ASET + L.src)).json();
      const cv = document.createElement('canvas'); cv.width = data.w; cv.height = data.h;
      const anim = lottie.loadAnimation({ renderer: 'canvas', loop: false, autoplay: false, animationData: data,
        rendererSettings: { context: cv.getContext('2d'), clearCanvas: true } });
      const tex = PIXI.Texture.from(cv);
      o = new PIXI.Sprite(tex);
      o.__lottie = { anim, tex, fps: data.fr, mulai: L.mulai || 0 };
    } else {
      throw new Error(`jenis lapisan tidak dikenal: ${L.jenis}`);
    }
    o.label = L.id || '';
    if (L.jangkar !== undefined && o.anchor) o.anchor.set(...[].concat(L.jangkar));
    if (L.jangkar !== undefined && !o.anchor && o.pivot) { const b = o.getLocalBounds(); o.pivot.set(b.width * [].concat(L.jangkar)[0], b.height * ([].concat(L.jangkar)[1] ?? [].concat(L.jangkar)[0])); }
    const awal = { x: 0, y: 0, skala: 1, rotasi: 0, alpha: 1, ...(L.awal || {}) };
    o.position.set(awal.x, awal.y); o.scale.set(awal.skala); o.rotation = awal.rotasi * Math.PI / 180; o.alpha = awal.alpha;
    if (L.blend) o.blendMode = L.blend;
    o.filters = (L.efek || []).map(buatEfek);
    o.visible = false;
    return o;
  }

  const PROP = { x: 'x', y: 'y', skala: 'scale', rotasi: 'rotation', alpha: 'alpha' };

  function animasikan(o, L) {
    const mulai = L.mulai || 0, selesai = L.selesai ?? K.durasi;
    tl.set(o, { visible: true }, mulai);
    tl.set(o, { visible: false }, selesai);
    for (const [k, kfs] of Object.entries(L.kunci || {})) { // kunci: {x: [[t, nilai, ease], ...]}
      const tgtKey = PROP[k] || k;
      for (let i = 0; i < kfs.length; i++) {
        const [t, v, ease] = kfs[i];
        const val = k === 'rotasi' ? v * Math.PI / 180 : v;
        const [target, key] = tgtKey === 'scale' ? [o.scale, null] : arahkan(o, tgtKey, val);
        const vars = tgtKey === 'scale' ? { x: val, y: val } : { [key]: val };
        if (i === 0) tl.set(target, vars, mulai + t);
        else tl.to(target, { ...vars, duration: t - kfs[i - 1][0], ease: ease || 'power2.out' }, mulai + kfs[i - 1][0]);
      }
    }
    (L.efek || []).forEach((e, idx) => {
      const f = o.filters[idx];
      f.__mulai = mulai;
      if (e.kunci && 'time' in e.kunci) f.__kunciTime = true;
      for (const [k, kfs] of Object.entries(e.kunci || {})) {
        for (let i = 0; i < kfs.length; i++) {
          const [t, v, ease] = kfs[i];
          const [target, key] = arahkan(f, k, v);
          if (i === 0) tl.set(target, { [key]: v }, mulai + t);
          else tl.to(target, { [key]: v, duration: t - kfs[i - 1][0], ease: ease || 'none' }, mulai + kfs[i - 1][0]);
        }
      }
    });
  }

  window.siapkan = async () => {
    app = new PIXI.Application();
    await app.init({ width: K.lebar, height: K.tinggi, antialias: true, autoStart: false, preference: 'webgl',
      backgroundAlpha: K.latar === 'transparan' ? 0 : 1, background: K.latar === 'transparan' ? 0x000000 : warna(K.latar || '#000000'),
      preserveDrawingBuffer: true, resolution: K.skala || 1 }); // skala < 1 = pratinjau cepat
    app.ticker.stop();
    document.body.appendChild(app.canvas);
    tl = gsap.timeline({ paused: true });
    for (const L of K.lapisan) {
      const o = await buatLapisan(L);
      app.stage.addChild(o);
      animasikan(o, L);
    }
    app.stage.filterArea = new PIXI.Rectangle(0, 0, K.lebar, K.tinggi); // efek global menutup seluruh layar
    app.stage.filters = (K.efek || []).map(buatEfek); // efek seluruh layar (mis. filmLama, crt, penyesuaian warna)
    tl.set({}, {}, K.durasi); // panjang timeline = durasi komposisi
    window.__lapisan = app.stage.children;
    return { renderer: app.renderer.name, gl: (() => { try { const g = app.renderer.gl; const d = g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); } catch { return '?'; } })() };
  };

  window.renderAt = (t) => {
    tl.seek(t, false);
    for (const o of app.stage.children) {
      if (o.__lottie && o.visible) {
        const z = o.__lottie; z.anim.goToAndStop(Math.max(0, (t - z.mulai) * z.fps), true); z.tex.source.update();
      }
    }
    for (const f of [...(app.stage.filters || []), ...app.stage.children.flatMap((o) => o.filters || [])]) {
      // efek yang bergerak sendiri: waktu = detik komposisi (deterministik, tidak bergantung jam)
      if ('time' in f && !f.__kunciTime) f.time = Math.max(0, t - (f.__mulai || 0));
      if ('seed' in f && !(f instanceof PIXI.filters.GlitchFilter)) f.seed = (Math.sin(t * 91.7) + 1) / 2;
    }
    app.render();
  };
})();
