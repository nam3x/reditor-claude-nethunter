// Gaya "grid kisah nyata + screenshot berita asli" 9:16. Setiap fakta tampil sebagai potongan screenshot berita
// aslinya (kalimat fakta distabilo, label media + tanggal); bagian cerita memakai ilustrasi berlabel ILUSTRASI.
// Screenshot: editor/shot_berita.mjs -> public/apk06/*.png, metadata src/berita/apk06_shots.json.
// Proyek 06 "penipuan APK kurir". Kata: src/berita/apk06_words.json (VO olahan). Audio di-mux terpisah.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import words from './apk06_words.json';
import shots from './apk06_shots.json';
import { GridBand } from '../grid/GridKisah';

const W = words as { fps: number; total: number; words: { w: string; s: number; e: number }[] };
const SH = shots as Record<string, { file: string; w: number; h: number; outlet: string; date: string }>;
export const BERITA_TOTAL = W.total;

const FONT = 'Inter, sans-serif';
const RED = '#E5383B';
const YEL = '#FFD23F';
const GREEN = '#2FBF71';
const BOX_Y = 420;
const BOX = 1080;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const eOut = Easing.out(Easing.cubic);
const sec = (s: number) => Math.round(s * 30);

const useSp = (from: number, damping = 14) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - from, fps, config: { damping, stiffness: 180 } });
};

// ------------------------------------------------------------- takarir satu kata (di bawah kotak, agar screenshot tetap terbaca)
const Caption: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const L = W.words;
  let idx = -1;
  for (let i = 0; i < L.length; i++) {
    const end = i + 1 < L.length ? Math.min(L[i + 1].s, L[i].e + 10) : L[i].e + 8;
    if (f >= L[i].s && f < end) idx = i;
  }
  if (idx < 0) return null;
  const w = L[idx];
  const text = w.w.replace(/[.,:?!"]+$/g, '').replace(/^"/, '');
  const sp = spring({ frame: f - w.s, fps, config: { damping: 13, stiffness: 260 } });
  return (
    <div style={{ position: 'absolute', top: 1560, left: 0, width: 1080, textAlign: 'center', fontFamily: FONT, fontWeight: 800,
      fontSize: text.length > 10 ? 100 : 120, color: '#fff', WebkitTextStroke: '18px #000', paintOrder: 'stroke fill',
      transform: `scale(${interpolate(sp, [0, 1], [0.72, 1])})`, textShadow: '0 6px 18px rgba(0,0,0,0.6)' }}>{text}</div>
  );
};

// ------------------------------------------------------------- screenshot berita
const Shot: React.FC<{ names: string[]; dur: number; gap?: number }> = ({ names, dur }) => {
  const f = useCurrentFrame();
  const per = dur / names.length;
  const i = Math.min(names.length - 1, Math.floor(f / per));
  const lf = f - i * per;
  const s = SH[names[i]];
  const p = interpolate(lf, [0, 8], [0, 1], { ...clamp, easing: eOut });
  const z = interpolate(lf, [0, per], [1, 1.05], clamp);
  const w = 1000;
  const h = (s.h / s.w) * w;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%, #2a2f3a, #07080b)' }}>
      <div style={{ position: 'absolute', left: 40, top: (BOX - h) / 2 + 30, width: w, height: h,
        transform: `translateY(${(1 - p) * 120}px) scale(${z}) rotate(${(1 - p) * -3}deg)`, opacity: p,
        boxShadow: '0 24px 60px rgba(0,0,0,0.6)', borderRadius: 14, overflow: 'hidden', background: '#fff' }}>
        <Img src={staticFile(s.file)} style={{ width: w, height: h, display: 'block' }} />
      </div>
      <div style={{ position: 'absolute', left: 40, top: (BOX - h) / 2 - 56, opacity: p, display: 'flex', gap: 14, alignItems: 'center' }}>
        <span style={{ background: RED, color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 34, padding: '8px 18px', borderRadius: 10 }}>BERITA ASLI</span>
        <span style={{ background: '#fff', color: '#111', fontFamily: FONT, fontWeight: 700, fontSize: 32, padding: '8px 18px', borderRadius: 10 }}>{s.outlet} · {s.date}</span>
      </div>
    </AbsoluteFill>
  );
};

const Headlines: React.FC = () => {
  const a = useSp(0), b = useSp(10);
  const card = (n: string, p: number, y: number, r: number) => {
    const s = SH[n]; const w = 940; const h = (s.h / s.w) * w;
    return (
      <div style={{ position: 'absolute', left: 70, top: y, width: w, transform: `translateX(${(1 - p) * 300}px) rotate(${r}deg)`, opacity: p }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 30, color: '#fff', marginBottom: 8 }}>{s.outlet} · {s.date}</div>
        <Img src={staticFile(s.file)} style={{ width: w, height: h, borderRadius: 12, boxShadow: '0 18px 40px rgba(0,0,0,0.6)' }} />
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%, #2a2f3a, #07080b)' }}>
      {card('jp_judul', a, 140, -1.5)}
      {card('kompas_judul', b, 470, 1.2)}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------- ilustrasi
const IlusTag: React.FC = () => (
  <div style={{ position: 'absolute', right: 30, top: 24, background: 'rgba(0,0,0,0.6)', color: '#fff', fontFamily: FONT, fontWeight: 700,
    fontSize: 26, padding: '6px 14px', borderRadius: 8, letterSpacing: 2 }}>ILUSTRASI</div>
);

const ChatBg: React.FC<{ children: React.ReactNode; name?: string }> = ({ children, name = '+62 8xx-xxxx-xxxx' }) => (
  <AbsoluteFill style={{ background: '#EAE3D9' }}>
    <div style={{ height: 130, background: '#1F5F55', display: 'flex', alignItems: 'center', gap: 22, padding: '0 30px', color: '#fff', fontFamily: FONT }}>
      <div style={{ width: 80, height: 80, borderRadius: 99, background: '#9aa3ad' }} />
      <div><div style={{ fontSize: 40, fontWeight: 700 }}>{name}</div><div style={{ fontSize: 28, opacity: 0.85 }}>nomor tak dikenal</div></div>
    </div>
    {children}
    <IlusTag />
  </AbsoluteFill>
);

const Bubble: React.FC<{ p: number; children: React.ReactNode }> = ({ p, children }) => (
  <div style={{ margin: '22px 30px 0', maxWidth: 820, background: '#fff', borderRadius: 24, padding: '20px 26px', fontFamily: FONT, fontSize: 48,
    color: '#111', boxShadow: '0 2px 4px rgba(0,0,0,0.12)', opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>{children}</div>
);

const FileCard: React.FC<{ apk?: number; scale?: number }> = ({ apk = 0, scale = 1 }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 20, background: '#f1f1f1', borderRadius: 16, padding: 18, transform: `scale(${scale})`, transformOrigin: 'left center' }}>
    <div style={{ width: 90, height: 110, background: apk > 0.5 ? RED : '#4a90d9', borderRadius: 10, color: '#fff', fontWeight: 800, fontSize: 30,
      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{apk > 0.5 ? 'APK' : 'IMG'}</div>
    <div>
      <div style={{ fontSize: 44, fontWeight: 700 }}>foto_paket<span style={{ color: apk > 0 ? RED : '#111', background: apk > 0 ? `rgba(255,210,63,${apk})` : 'transparent' }}>.apk</span></div>
      <div style={{ fontSize: 30, color: '#777' }}>Ketuk untuk membuka</div>
    </div>
  </div>
);

const SceneHookChat: React.FC = () => {
  const f = useCurrentFrame();
  const a = useSp(0);
  const tap = interpolate(f, [18, 30], [0, 1], clamp);
  return (
    <ChatBg>
      <div style={{ paddingTop: 30 }}><Bubble p={a}><FileCard /></Bubble></div>
      <div style={{ position: 'absolute', left: 420, top: 420 + (1 - tap) * 260, width: 100, height: 100, borderRadius: 99,
        background: 'rgba(255,255,255,0.9)', border: '7px solid #111', opacity: Math.min(1, tap * 2) }} />
    </ChatBg>
  );
};

const SceneChat: React.FC<{ b1: number; b2: number }> = ({ b1, b2 }) => {
  const a = useSp(b1), b = useSp(b2);
  return (
    <ChatBg>
      <div style={{ paddingTop: 30 }}>
        <Bubble p={a}>Permisi, Kak, dari kurir 📦</Bubble>
        <Bubble p={b}>Ini foto paketnya, tolong dicek.<div style={{ marginTop: 16 }}><FileCard /></div></Bubble>
      </div>
    </ChatBg>
  );
};

const SceneApk: React.FC<{ at: number; app: number }> = ({ at, app }) => {
  const f = useCurrentFrame();
  const h = interpolate(f, [at - 4, at + 6], [0, 1], clamp);
  const ap = useSp(app, 11);
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%, #2a2f3a, #07080b)' }}>
      <div style={{ position: 'absolute', left: 60, top: 300, width: 960, background: '#fff', borderRadius: 26, padding: 26, fontFamily: FONT,
        transform: `scale(${interpolate(f, [0, 40], [1, 1.12], clamp)})` }}>
        <FileCard apk={h} scale={1.25} />
      </div>
      <div style={{ position: 'absolute', left: 540, top: 720, transform: `translateX(-50%) scale(${ap})`, background: RED, color: '#fff', fontFamily: FONT,
        fontWeight: 800, fontSize: 70, padding: '16px 36px', borderRadius: 16, whiteSpace: 'nowrap', boxShadow: '0 10px 0 #000' }}>BUKAN FOTO. APLIKASI!</div>
      <IlusTag />
    </AbsoluteFill>
  );
};

const SceneSaldo: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [at, at + 40], [1, 0.02], { ...clamp, easing: Easing.in(Easing.quad) });
  const digits = Math.max(1, Math.round(9 * k));
  const shake = f > at && f < at + 40 ? 3 * Math.sin(f * 2) : 0;
  return (
    <AbsoluteFill style={{ background: '#0f2747' }}>
      <div style={{ position: 'absolute', left: 90, top: 220, width: 900, background: '#fff', borderRadius: 30, padding: 40, fontFamily: FONT, transform: `translateX(${shake}px)` }}>
        <div style={{ fontSize: 34, color: '#666' }}>Saldo rekening</div>
        <div style={{ fontSize: 96, fontWeight: 800, color: k < 0.5 ? RED : '#111', marginTop: 10 }}>Rp {'•'.repeat(digits)}</div>
        <div style={{ height: 16, background: '#eee', borderRadius: 8, marginTop: 20 }}><div style={{ height: 16, width: `${k * 100}%`, background: k < 0.5 ? RED : GREEN, borderRadius: 8 }} /></div>
        <div style={{ fontSize: 34, color: RED, fontWeight: 700, marginTop: 24, opacity: f > at ? 1 : 0 }}>↗ Transfer keluar…</div>
      </div>
      <IlusTag />
    </AbsoluteFill>
  );
};

const SceneOrg: React.FC<{ ats: number[] }> = ({ ats }) => {
  const roles = ['Bikin aplikasi', 'Kumpulin data korban', 'Jago ngobrol', 'Nguras rekening', 'Narik uang'];
  const cols = ['#2b6cb0', '#6b46c1', '#c05621', RED, '#2f855a'];
  const top = useSp(0);
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%, #2a2f3a, #07080b)' }}>
      <div style={{ position: 'absolute', left: 540, top: 90, transform: `translateX(-50%) scale(${top})`, background: '#fff', color: '#111', fontFamily: FONT,
        fontWeight: 800, fontSize: 52, padding: '16px 34px', borderRadius: 16 }}>KOMPLOTAN</div>
      {roles.map((r, i) => <Role key={r} i={i} at={ats[i]} text={r} col={cols[i]} />)}
      <div style={{ position: 'absolute', left: 40, bottom: 26, fontFamily: FONT, fontWeight: 700, fontSize: 26, color: '#ccc' }}>Peran menurut Polri (Kompas TV & JawaPos, Jan 2023)</div>
    </AbsoluteFill>
  );
};
const Role: React.FC<{ i: number; at: number; text: string; col: string }> = ({ i, at, text, col }) => {
  const p = useSp(at, 12);
  return (
    <div style={{ position: 'absolute', left: 110, top: 230 + i * 150, width: 860, height: 118, boxSizing: 'border-box', background: col, borderRadius: 20,
      border: '5px solid #000', display: 'flex', alignItems: 'center', gap: 22, padding: '0 30px', opacity: p, transform: `translateX(${(1 - p) * (i % 2 ? 300 : -300)}px)`,
      fontFamily: FONT, fontWeight: 800, fontSize: 52, color: '#fff' }}>
      <span style={{ width: 70, height: 70, borderRadius: 99, background: 'rgba(255,255,255,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40 }}>{i + 1}</span>{text}
    </div>
  );
};

const SceneKlik: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const p = useSp(at, 9);
  const ring = interpolate(f, [at, at + 18], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#07080b' }}>
      <div style={{ position: 'absolute', left: 540, top: 400, transform: 'translate(-50%,-50%)', width: 220 + ring * 500, height: 220 + ring * 500,
        borderRadius: 999, border: `10px solid ${YEL}`, opacity: 1 - ring }} />
      <div style={{ position: 'absolute', left: 430, top: 290, width: 220, height: 220, borderRadius: 999, background: '#fff', border: '10px solid #111',
        transform: `scale(${f >= at ? 0.9 : 1})` }} />
      <div style={{ position: 'absolute', left: 540, top: 640, transform: `translateX(-50%) scale(${p})`, fontFamily: FONT, fontWeight: 800, fontSize: 120,
        color: YEL, WebkitTextStroke: '10px #000', paintOrder: 'stroke fill', whiteSpace: 'nowrap' }}>1 KLIK</div>
      <IlusTag />
    </AbsoluteFill>
  );
};

const SceneComment: React.FC = () => {
  const a = useSp(0), b = useSp(10);
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%, #2a2f3a, #07080b)' }}>
      <div style={{ position: 'absolute', left: 90, top: 220, width: 900, boxSizing: 'border-box', background: '#fff', borderRadius: 34, padding: 40, fontFamily: FONT,
        opacity: a, transform: `translateY(${(1 - a) * 60}px)` }}>
        <div style={{ fontSize: 60, fontWeight: 800, lineHeight: 1.15 }}>Pernah dapat pesan "foto paket" kayak gini?</div>
      </div>
      <div style={{ position: 'absolute', left: 240, top: 640, width: 600, background: GREEN, color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 64,
        textAlign: 'center', padding: '30px 0', borderRadius: 26, opacity: b, transform: `scale(${b})` }}>PERNAH</div>
    </AbsoluteFill>
  );
};

const SceneFollow: React.FC<{ tap: number }> = ({ tap }) => {
  const f = useCurrentFrame();
  const a = useSp(0);
  const pressed = f >= tap;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%, #2a2f3a, #07080b)' }}>
      <div style={{ position: 'absolute', left: 90, top: 180, width: 900, boxSizing: 'border-box', background: '#fff', borderRadius: 40, padding: 40,
        display: 'flex', alignItems: 'center', gap: 30, opacity: a, transform: `scale(${interpolate(a, [0, 1], [0.85, 1])})`, fontFamily: FONT }}>
        <Img src={staticFile('brand/logo.png')} style={{ width: 200, height: 200, objectFit: 'contain' }} />
        <div><div style={{ fontWeight: 800, fontSize: 58 }}>Cetakinds</div><div style={{ fontSize: 34, color: '#555', marginTop: 6 }}>biar HP-mu nggak jadi pintu masuk</div></div>
      </div>
      <div style={{ position: 'absolute', left: 240, top: 560, width: 600, background: pressed ? '#3a3f48' : RED, color: '#fff', fontFamily: FONT, fontWeight: 800,
        fontSize: 64, textAlign: 'center', padding: '32px 0', borderRadius: 999, transform: `scale(${interpolate(f, [tap - 4, tap, tap + 6], [1, 0.9, 1], clamp)})` }}>{pressed ? 'DIIKUTI ✓' : 'IKUTI'}</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------- susunan (detik dari VO olahan)
type Sc = { a: number; b: number; el: (dur: number) => React.ReactNode };
const S = (a: number, b: number, el: (d: number) => React.ReactNode): Sc => ({ a, b, el });
const SCENES: Sc[] = [
  S(0, 2.27, () => <SceneHookChat />),
  S(2.27, 4.17, (d) => <Shot names={['jp_800']} dur={d} />),
  S(4.17, 6.33, () => <Headlines />),
  S(6.33, 8.17, (d) => <Shot names={['jp_lp']} dur={d} />),
  S(8.17, 12.97, () => <SceneChat b1={sec(10.17 - 8.17)} b2={sec(11.37 - 8.17)} />),
  S(12.97, 14.23, (d) => <Shot names={['bca_foto']} dur={d} />),
  S(14.23, 19.07, () => <SceneApk at={sec(16.03 - 14.23)} app={sec(17.87 - 14.23)} />),
  S(19.07, 22.67, (d) => <Shot names={['bca_sms']} dur={d} />),
  S(22.67, 24.10, (d) => <Shot names={['bca_otp']} dur={d} />),
  S(24.10, 27.10, () => <SceneSaldo at={sec(25.37 - 24.10)} />),
  S(27.10, 30.50, (d) => <Shot names={['kompas_judul']} dur={d} />),
  S(30.50, 32.03, (d) => <Shot names={['jp_13']} dur={d} />),
  S(32.03, 33.43, (d) => <Shot names={['jp_dpo']} dur={d} />),
  S(33.43, 34.87, (d) => <Shot names={['kompas_493']} dur={d} />),
  S(34.87, 37.13, (d) => <Shot names={['jp_korban']} dur={d} />),
  S(37.13, 39.13, (d) => <Shot names={['jp_800']} dur={d} />),
  S(39.13, 41.77, (d) => <Shot names={['kompas_peran']} dur={d} />),
  S(41.77, 48.37, () => <SceneOrg ats={[42.03, 43.27, 44.77, 46.57, 47.57].map((t) => sec(t - 41.77))} />),
  S(48.37, 51.77, (d) => <Shot names={['kompas_peretas']} dur={d} />),
  S(51.77, 54.17, (d) => <Shot names={['kompas_orang']} dur={d} />),
  S(54.17, 60.03, () => <SceneKlik at={sec(58.83 - 54.17)} />),
  S(60.03, 64.10, (d) => <Shot names={['kompas_blokir']} dur={d} />),
  S(64.10, 68.17, (d) => <Shot names={['kompas_uninstall']} dur={d} />),
  S(68.17, 72.83, () => <SceneComment />),
  S(72.83, 75.97, () => <SceneFollow tap={sec(73.13 - 72.83)} />),
  S(75.97, W.total / 30, () => <SceneHookChat />),
];

const Title: React.FC = () => (
  <div style={{ position: 'absolute', top: 200, left: 540, transform: 'translate(-50%,-50%)', background: '#fff', color: '#000', fontFamily: FONT,
    fontWeight: 800, fontSize: 58, padding: '16px 34px', borderRadius: 18, whiteSpace: 'nowrap', boxShadow: '0 8px 0 #000' }}>
    KISAH NYATA: <span style={{ color: RED }}>"FOTO PAKET"</span>
  </div>
);

export const BeritaGrid: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <GridBand y0={0} h={BOX_Y} />
      <GridBand y0={BOX_Y + BOX} h={1920 - BOX_Y - BOX} />
      <div style={{ position: 'absolute', top: BOX_Y, left: 0, width: BOX, height: BOX, overflow: 'hidden', background: '#000' }}>
        {SCENES.map((s, i) => (
          <Sequence key={i} from={sec(s.a)} durationInFrames={Math.max(1, sec(s.b) - sec(s.a))} layout="none">
            <AbsoluteFill>{s.el(sec(s.b) - sec(s.a))}</AbsoluteFill>
          </Sequence>
        ))}
        {SCENES.slice(1).map((s, i) => {
          const o = interpolate(f, [sec(s.a) - 1, sec(s.a), sec(s.a) + 4], [0, 0.35, 0], clamp);
          return o > 0 ? <AbsoluteFill key={i} style={{ background: '#fff', opacity: o }} /> : null;
        })}
      </div>
      <Title />
      <Caption />
      <div style={{ position: 'absolute', right: 40, bottom: 40, color: '#fff', opacity: 0.55, fontFamily: FONT, fontWeight: 800, fontSize: 34, textShadow: '0 2px 6px #000' }}>cetakinds</div>
    </AbsoluteFill>
  );
};
