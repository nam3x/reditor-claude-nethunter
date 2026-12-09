import React from 'react';
import { interpolate } from 'remotion';
import { clamp, lerp, nada } from './gerak';
import type { Ekspresi, KarakterSpec, Pose } from './tipe';

/**
 * Karakter Nalarka — rig SVG 2D parametrik. Semua ciri (proporsi kepala, bentuk badan, warna kulit/rambut/baju,
 * gaya mata, garis tepi, arsir) diambil dari spesifikasi yang dibuat dari gambar referensi
 * (`reditor nalarka karakter <slug> <gambar>`), lalu dihidupkan: pose bersendi (bahu-siku, pinggul-lutut),
 * transisi pose berpegas, napas, kedip, ekspresi, dan gerak mulut dari amplitudo voiceover.
 * Koordinat: viewBox 400×800, kaki menapak di y=780. Deterministik (hanya bergantung frame).
 */

type Sudut = [number, number]; // [sendi1 dari bawah, keluar = +] [sendi2 relatif]
type PoseDef = { L: Sudut; R: Sudut; KL: Sudut; KR: Sudut; badan: number; kepala: number; bahuNaik: number; depan?: boolean; turun?: number; rebah?: boolean };

const POSE: Record<Pose, PoseDef> = {
  berdiri: { L: [9, 8], R: [9, 8], KL: [4, 0], KR: [4, 0], badan: 0, kepala: 0, bahuNaik: 0 },
  tunjuk: { L: [10, 10], R: [98, -6], KL: [5, 0], KR: [3, 0], badan: 3, kepala: 4, bahuNaik: 0 },
  lambai: { L: [9, 8], R: [150, 28], KL: [4, 0], KR: [4, 0], badan: -2, kepala: 3, bahuNaik: 0 },
  pikir: { L: [12, 30], R: [-6, 198], KL: [3, 0], KR: [6, 0], badan: 0, kepala: -7, bahuNaik: 0, depan: true },
  jalan: { L: [16, 10], R: [-14, 18], KL: [18, -8], KR: [-16, -14], badan: 2, kepala: 0, bahuNaik: 0 },
  bahu: { L: [38, 78], R: [38, 78], KL: [4, 0], KR: [4, 0], badan: 0, kepala: -6, bahuNaik: 10 },
  tepuk: { L: [22, 222], R: [22, 222], KL: [4, 0], KR: [4, 0], badan: 0, kepala: 2, bahuNaik: 0, depan: true },
  senang: { L: [152, 18], R: [152, 18], KL: [6, 0], KR: [6, 0], badan: 0, kepala: 4, bahuNaik: 4 },
  presentasi: { L: [10, 10], R: [62, 42], KL: [4, 0], KR: [5, 0], badan: 2, kepala: 3, bahuNaik: 0 },
  silang: { L: [12, 204], R: [12, 204], KL: [5, 0], KR: [5, 0], badan: 0, kepala: -3, bahuNaik: 0, depan: true },
  gali: { L: [-28, -4], R: [18, -30], KL: [10, -6], KR: [-4, -10], badan: 10, kepala: 8, bahuNaik: 0, depan: true },
  duduk: { L: [22, 34], R: [22, 34], KL: [70, -128], KR: [70, -128], badan: 0, kepala: 12, bahuNaik: 0, turun: 0.62 },
  jongkok: { L: [-30, -20], R: [-30, -20], KL: [48, -100], KR: [48, -100], badan: 6, kepala: 6, bahuNaik: 0, turun: 0.45, depan: true },
  rebah: { L: [9, 8], R: [9, 8], KL: [4, 0], KR: [4, 0], badan: 0, kepala: 0, bahuNaik: 0, rebah: true },
};

const rad = (d: number) => (d * Math.PI) / 180;

function campurPose(a: PoseDef, b: PoseDef, t: number): PoseDef {
  const m = (x: Sudut, y: Sudut): Sudut => [lerp(x[0], y[0], t), lerp(x[1], y[1], t)];
  return {
    L: m(a.L, b.L), R: m(a.R, b.R), KL: m(a.KL, b.KL), KR: m(a.KR, b.KR),
    badan: lerp(a.badan, b.badan, t), kepala: lerp(a.kepala, b.kepala, t), bahuNaik: lerp(a.bahuNaik, b.bahuNaik, t),
    depan: t < 0.5 ? a.depan : b.depan,
    turun: lerp(a.turun ?? 0, b.turun ?? 0, t),
    rebah: t < 0.5 ? a.rebah : b.rebah,
  };
}

/** Rantai dua ruas: kembalikan titik sendi tengah & ujung. sisi -1 = kiri layar. */
function rantai(x: number, y: number, p1: number, p2: number, s: Sudut, sisi: number) {
  const a1 = rad(s[0]);
  const a2 = rad(s[0] + s[1]);
  const mx = x + Math.sin(a1) * p1 * sisi;
  const my = y + Math.cos(a1) * p1;
  return { mx, my, ex: mx + Math.sin(a2) * p2 * sisi, ey: my + Math.cos(a2) * p2 };
}

export type KarakterProps = {
  spec: KarakterSpec;
  idk: string; // id unik (gradien/clip)
  t: number; // frame lokal
  pose?: Pose;
  poseAkhir?: Pose;
  gantiF?: number; // frame lokal pergantian pose
  ekspresi?: Ekspresi;
  buka?: number; // bukaan mulut 0..1
  hadap?: 1 | -1;
};

export const Karakter: React.FC<KarakterProps> = ({ spec, idk, t, pose = 'berdiri', poseAkhir, gantiF = 0, ekspresi = 'netral', buka = 0, hadap = 1 }) => {
  const r = Math.max(0.12, Math.min(0.45, spec.kepalaRasio || 0.25));
  const chibi = (r - 0.14) / (0.42 - 0.14); // 0 realistis .. 1 chibi
  const top = 40;
  const H = 740;
  const tanah = top + H;
  const headH = H * r;
  const headW = headH * (spec.bentukKepala === 'oval' ? 0.8 : spec.bentukKepala === 'kotak' ? 0.92 : 0.94);
  const leher = H * lerp(0.035, 0.012, chibi);
  const B = H - headH - leher;
  const torso = B * lerp(0.43, 0.46, chibi);
  const kaki = B - torso;
  const lb = spec.lebarBadan || 1;
  const bahuW = headW * lerp(1.85, 0.95, chibi) * lb;
  const pinggulW = bahuW * lerp(0.82, 0.92, chibi);
  const lengan = B * lerp(0.47, 0.4, chibi);
  const tebalLengan = Math.max(16, bahuW * lerp(0.17, 0.24, chibi));
  const tebalKaki = Math.max(20, pinggulW * lerp(0.3, 0.36, chibi));
  const cx = 200;
  const g = spec.garisTepi ?? 6;
  const gw = spec.warnaGaris || nada(spec.kulit, -0.75);

  // ---- pose & gerak hidup
  const pA = POSE[pose] ?? POSE.berdiri;
  const pB = POSE[poseAkhir ?? pose] ?? pA;
  const tp = interpolate(t, [gantiF, gantiF + 9], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
  const P = campurPose(pA, pB, poseAkhir ? tp : 0);
  const napas = Math.sin(t / 14) * 0.012;
  const angguk = Math.sin(t / 23) * 1.6 + (buka > 0.15 ? Math.sin(t / 3.1) * 1.2 : 0);
  const ayun = Math.sin(t / 5) * 1;
  const aktifPose = poseAkhir && tp > 0.5 ? poseAkhir : pose;
  const L: Sudut = [P.L[0] + ayun, P.L[1]];
  const R: Sudut = [P.R[0] - ayun, P.R[1]];
  const KL: Sudut = [...P.KL];
  const KR: Sudut = [...P.KR];
  if (aktifPose === 'lambai') R[1] += Math.sin(t / 3) * 24;
  if (aktifPose === 'tepuk') { const k = Math.abs(Math.sin(t / 3.2)); L[1] -= k * 22; R[1] -= k * 22; }
  if (aktifPose === 'gali') {
    const k = Math.sin(t / 4.2);
    L[0] += k * 18; R[0] += k * 22; R[1] += k * 14;
  }
  if (aktifPose === 'jalan') {
    const s = Math.sin(t / 5.5);
    L[0] = 16 * s; R[0] = -16 * s; KL[0] = 20 * s; KR[0] = -20 * s;
    KL[1] = -Math.max(0, -s) * 26; KR[1] = -Math.max(0, s) * 26;
  }
  const loncat = aktifPose === 'senang' ? Math.abs(Math.sin(t / 5)) * 14 : aktifPose === 'jalan' ? Math.abs(Math.sin(t / 5.5)) * 6 : 0;

  // ---- titik rangka
  const pinggulY = tanah - kaki + kaki * (P.turun ?? 0);
  const galiTilt = aktifPose === 'gali' ? Math.sin(t / 4.2) * 7 : 0;
  const bahuY = pinggulY - torso - P.bahuNaik + napas * torso * -1;
  const kepalaCY = bahuY - leher - headH / 2 + 4;
  const bahuXL = cx - bahuW / 2 + tebalLengan * 0.45;
  const bahuXR = cx + bahuW / 2 - tebalLengan * 0.45;
  const lenL = rantai(bahuXL, bahuY + tebalLengan * 0.4, lengan * 0.52, lengan * 0.5, L, -1);
  const lenR = rantai(bahuXR, bahuY + tebalLengan * 0.4, lengan * 0.52, lengan * 0.5, R, 1);
  const pXL = cx - pinggulW * 0.25;
  const pXR = cx + pinggulW * 0.25;
  const kkL = rantai(pXL, pinggulY - 4, kaki * 0.5, kaki * 0.47, KL, -1);
  const kkR = rantai(pXR, pinggulY - 4, kaki * 0.5, kaki * 0.47, KR, 1);

  // ---- warna & arsir
  const sh = (c: string) => nada(c, -0.22);
  const grad = (id: string, c: string) => {
    if (spec.arsir === 'flat') return null;
    const keras = spec.arsir === 'cel';
    return (
      <linearGradient id={`${idk}-${id}`} x1="0" y1="0" x2="1" y2="0.25">
        <stop offset="0" stopColor={nada(c, 0.06)} />
        <stop offset={keras ? '0.62' : '0.35'} stopColor={c} />
        <stop offset={keras ? '0.62' : '1'} stopColor={keras ? sh(c) : sh(c)} />
        <stop offset="1" stopColor={sh(c)} />
      </linearGradient>
    );
  };
  const isi = (id: string, c: string) => (spec.arsir === 'flat' ? c : `url(#${idk}-${id})`);
  const lenganPanjang = ['kemeja', 'jaket', 'hoodie', 'seragam'].includes(spec.baju);
  const warnaLengan2 = lenganPanjang ? spec.bajuWarna : spec.kulit;
  const aks = new Set(spec.aksesori ?? []);

  const ruas = (x1: number, y1: number, x2: number, y2: number, w: number, c: string, key: string) => (
    <g key={key}>
      {g > 0 && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={gw} strokeWidth={w + g * 2} strokeLinecap="round" />}
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={w} strokeLinecap="round" />
    </g>
  );

  const lenganSVG = (l: ReturnType<typeof rantai>, bx: number, sisi: number, key: string) => {
    const by = bahuY + tebalLengan * 0.4;
    return (
      <g key={key}>
        {ruas(bx, by, l.mx, l.my, tebalLengan, spec.bajuWarna, key + 'a')}
        {ruas(l.mx, l.my, l.ex, l.ey, tebalLengan * 0.86, warnaLengan2, key + 'b')}
        {lenganPanjang && <circle cx={l.ex - Math.sign(l.ex - l.mx || sisi) * 0} cy={l.ey} r={tebalLengan * 0.5} fill={nada(spec.bajuWarna, -0.1)} />}
        <circle cx={l.ex} cy={l.ey} r={tebalLengan * 0.56} fill={spec.kulit} stroke={gw} strokeWidth={g} />
        {aks.has('jam') && sisi < 0 && <rect x={l.ex - tebalLengan * 0.5} y={l.ey - tebalLengan * 0.9} width={tebalLengan} height={tebalLengan * 0.35} rx={3} fill={spec.bajuAksen} />}
      </g>
    );
  };

  const kakiSVG = (k: ReturnType<typeof rantai>, px: number, sisi: number, key: string) => {
    const atas = spec.rok ? spec.kulit : spec.celanaWarna;
    return (
      <g key={key}>
        {ruas(px, pinggulY - 4, k.mx, k.my, tebalKaki, atas, key + 'a')}
        {ruas(k.mx, k.my, k.ex, k.ey, tebalKaki * 0.9, spec.rok ? spec.kulit : spec.celanaWarna, key + 'b')}
        <ellipse cx={k.ex + sisi * tebalKaki * 0.35} cy={k.ey + tebalKaki * 0.18} rx={tebalKaki * 0.85} ry={tebalKaki * 0.45}
          fill={spec.sepatuWarna} stroke={gw} strokeWidth={g} />
      </g>
    );
  };

  // ---- badan
  const bw = bahuW / 2;
  const pw = pinggulW / 2;
  const rok = spec.baju === 'dress' || spec.rok;
  const bawahBadan = rok ? pinggulY + kaki * (spec.baju === 'dress' ? 0.42 : 0.3) : pinggulY + 6;
  const lebarBawah = rok ? pw * 1.35 : pw;
  const badanPath = `M ${cx - bw + 6} ${bahuY}
    Q ${cx - bw - 4} ${bahuY + 4} ${cx - bw - 2} ${bahuY + torso * 0.22}
    L ${cx - lebarBawah} ${bawahBadan - 8} Q ${cx - lebarBawah} ${bawahBadan} ${cx - lebarBawah + 10} ${bawahBadan}
    L ${cx + lebarBawah - 10} ${bawahBadan} Q ${cx + lebarBawah} ${bawahBadan} ${cx + lebarBawah} ${bawahBadan - 8}
    L ${cx + bw + 2} ${bahuY + torso * 0.22} Q ${cx + bw + 4} ${bahuY + 4} ${cx + bw - 6} ${bahuY} Z`;

  // ---- kepala & wajah
  const kx = cx;
  const ky = kepalaCY;
  const rx = headW / 2;
  const ry = headH / 2;
  const kepalaShape =
    spec.bentukKepala === 'kotak' ? (
      <rect x={kx - rx} y={ky - ry} width={rx * 2} height={ry * 2} rx={rx * 0.45} fill={isi('kulit', spec.kulit)} stroke={gw} strokeWidth={g} />
    ) : (
      <ellipse cx={kx} cy={ky} rx={rx} ry={ry} fill={isi('kulit', spec.kulit)} stroke={gw} strokeWidth={g} />
    );

  // kedip deterministik
  const siklus = (t + (idk.length * 37) % 50) % 97;
  const kedip = siklus < 3 ? 0.12 : 1;
  const mataY = ky + ry * 0.08;
  const jarakMata = rx * 0.42;
  const uMata = rx * lerp(0.1, 0.17, chibi);
  const kaget = ekspresi === 'kaget';
  const senang = ekspresi === 'senang' || ekspresi === 'yakin';
  const mataSkala = kaget ? 1.25 : 1;

  const satuMata = (x: number, key: string) => {
    if (senang && spec.mata !== 'garis') {
      return <path key={key} d={`M ${x - uMata} ${mataY + uMata * 0.3} Q ${x} ${mataY - uMata * 1.1} ${x + uMata} ${mataY + uMata * 0.3}`}
        stroke={gw} strokeWidth={Math.max(4, g * 0.9)} fill="none" strokeLinecap="round" />;
    }
    const sy = kedip * mataSkala;
    switch (spec.mata) {
      case 'titik':
        return <ellipse key={key} cx={x} cy={mataY} rx={uMata * 0.55 * mataSkala} ry={uMata * 0.6 * sy} fill={gw} />;
      case 'garis':
        return <line key={key} x1={x - uMata} y1={mataY} x2={x + uMata} y2={mataY} stroke={gw} strokeWidth={Math.max(4, g)} strokeLinecap="round" />;
      case 'besar':
        return (
          <g key={key} transform={`translate(${x} ${mataY}) scale(${mataSkala} ${sy})`}>
            <ellipse rx={uMata * 1.05} ry={uMata * 1.3} fill="#fff" stroke={gw} strokeWidth={Math.max(2, g * 0.6)} />
            <ellipse cy={uMata * 0.12} rx={uMata * 0.72} ry={uMata * 0.95} fill={spec.mataWarna} />
            <ellipse cy={uMata * 0.15} rx={uMata * 0.38} ry={uMata * 0.5} fill={nada(spec.mataWarna, -0.7)} />
            <circle cx={-uMata * 0.28} cy={-uMata * 0.35} r={uMata * 0.26} fill="#fff" />
          </g>
        );
      default: // oval / kacamata
        return (
          <g key={key} transform={`translate(${x} ${mataY}) scale(${mataSkala} ${sy})`}>
            <ellipse rx={uMata * 0.62} ry={uMata * 0.85} fill={nada(spec.mataWarna, -0.6)} />
            <circle cx={-uMata * 0.2} cy={-uMata * 0.3} r={uMata * 0.2} fill="#fff" />
          </g>
        );
    }
  };

  const alis = () => {
    if (!spec.alis) return null;
    const ay = mataY - uMata * (kaget ? 2.4 : 1.8);
    const w = uMata * 1.1;
    const miring: Record<Ekspresi, [number, number]> = {
      netral: [0, 0], senang: [-2, -2], kaget: [-5, -5], bingung: [-7, 4], sedih: [6, 6], serius: [-7, -7], yakin: [-3, 5],
    };
    const [ml, mr] = miring[ekspresi] ?? [0, 0];
    const tb = Math.max(4, g * 0.9);
    // positif = ujung dalam naik
    return (
      <g stroke={nada(spec.rambutWarna, -0.1)} strokeWidth={tb} strokeLinecap="round">
        <line x1={kx - jarakMata - w} y1={ay - ml * -0.3} x2={kx - jarakMata + w} y2={ay - ml} />
        <line x1={kx + jarakMata - w} y1={ay - mr} x2={kx + jarakMata + w} y2={ay - mr * -0.3} />
      </g>
    );
  };

  const mulutY = ky + ry * lerp(0.48, 0.42, chibi);
  const mw = rx * 0.28;
  const mulut = () => {
    const tb = Math.max(4, g * 0.85);
    if (buka > 0.08) {
      const h = mw * (0.25 + buka * 1.0);
      const w = mw * (0.75 + (kaget ? 0.1 : 0.25 * (1 - buka)));
      return (
        <g>
          <ellipse cx={kx} cy={mulutY + h * 0.3} rx={w} ry={h} fill={nada(spec.kulit, -0.72)} stroke={gw} strokeWidth={tb * 0.7} />
          <ellipse cx={kx} cy={mulutY + h * 0.85} rx={w * 0.55} ry={h * 0.35} fill="#e86a6a" />
        </g>
      );
    }
    switch (ekspresi) {
      case 'senang':
        return <path d={`M ${kx - mw} ${mulutY} Q ${kx} ${mulutY + mw * 1.1} ${kx + mw} ${mulutY} Z`} fill={nada(spec.kulit, -0.72)} stroke={gw} strokeWidth={tb * 0.7} strokeLinejoin="round" />;
      case 'kaget':
        return <ellipse cx={kx} cy={mulutY + 4} rx={mw * 0.45} ry={mw * 0.6} fill={nada(spec.kulit, -0.72)} stroke={gw} strokeWidth={tb * 0.7} />;
      case 'sedih':
        return <path d={`M ${kx - mw * 0.8} ${mulutY + mw * 0.4} Q ${kx} ${mulutY - mw * 0.4} ${kx + mw * 0.8} ${mulutY + mw * 0.4}`} stroke={gw} strokeWidth={tb} fill="none" strokeLinecap="round" />;
      case 'bingung':
        return <path d={`M ${kx - mw * 0.8} ${mulutY} q ${mw * 0.4} -${mw * 0.3} ${mw * 0.8} 0 t ${mw * 0.8} 0`} stroke={gw} strokeWidth={tb} fill="none" strokeLinecap="round" />;
      case 'serius':
        return <line x1={kx - mw * 0.7} y1={mulutY} x2={kx + mw * 0.7} y2={mulutY} stroke={gw} strokeWidth={tb} strokeLinecap="round" />;
      case 'yakin':
        return <path d={`M ${kx - mw * 0.8} ${mulutY} Q ${kx + mw * 0.1} ${mulutY + mw * 0.55} ${kx + mw} ${mulutY - mw * 0.35}`} stroke={gw} strokeWidth={tb} fill="none" strokeLinecap="round" />;
      default:
        return <path d={`M ${kx - mw * 0.7} ${mulutY} Q ${kx} ${mulutY + mw * 0.45} ${kx + mw * 0.7} ${mulutY}`} stroke={gw} strokeWidth={tb} fill="none" strokeLinecap="round" />;
    }
  };

  // ---- rambut
  const rw = spec.rambutWarna;
  const rambutBelakang = () => {
    switch (spec.rambut) {
      case 'panjang':
        return <path d={`M ${kx - rx * 1.08} ${ky - ry * 0.2} Q ${kx - rx * 1.25} ${ky + ry * 1.9} ${kx - rx * 0.6} ${ky + ry * 2.1} L ${kx + rx * 0.6} ${ky + ry * 2.1} Q ${kx + rx * 1.25} ${ky + ry * 1.9} ${kx + rx * 1.08} ${ky - ry * 0.2} Z`} fill={isi('rambut', rw)} stroke={gw} strokeWidth={g} />;
      case 'poni':
        return <path d={`M ${kx - rx * 1.1} ${ky - ry * 0.3} L ${kx - rx * 1.12} ${ky + ry * 0.75} Q ${kx} ${ky + ry * 0.95} ${kx + rx * 1.12} ${ky + ry * 0.75} L ${kx + rx * 1.1} ${ky - ry * 0.3} Z`} fill={isi('rambut', rw)} stroke={gw} strokeWidth={g} />;
      case 'kuncir': {
        const sw = Math.sin(t / 8) * 6;
        return <ellipse cx={kx + rx * 1.05} cy={ky + ry * 0.15} rx={rx * 0.32} ry={ry * 0.62} transform={`rotate(${-20 + sw} ${kx + rx * 0.8} ${ky - ry * 0.4})`} fill={isi('rambut', rw)} stroke={gw} strokeWidth={g} />;
      }
      case 'cepol':
        return <circle cx={kx} cy={ky - ry * 1.08} r={rx * 0.42} fill={isi('rambut', rw)} stroke={gw} strokeWidth={g} />;
      case 'jilbab':
        return <path d={`M ${kx - rx * 1.18} ${ky - ry * 0.1} Q ${kx - rx * 1.3} ${ky - ry * 1.3} ${kx} ${ky - ry * 1.22} Q ${kx + rx * 1.3} ${ky - ry * 1.3} ${kx + rx * 1.18} ${ky - ry * 0.1} L ${cx + bw * 0.95} ${bahuY + torso * 0.36} Q ${cx} ${bahuY + torso * 0.5} ${cx - bw * 0.95} ${bahuY + torso * 0.36} Z`} fill={isi('rambut', rw)} stroke={gw} strokeWidth={g} strokeLinejoin="round" />;
      default:
        return null;
    }
  };

  const rambutDepan = () => {
    const tutup = `M ${kx - rx * 1.04} ${ky + ry * 0.05} Q ${kx - rx * 1.1} ${ky - ry * 1.18} ${kx} ${ky - ry * 1.1} Q ${kx + rx * 1.1} ${ky - ry * 1.18} ${kx + rx * 1.04} ${ky + ry * 0.05}`;
    switch (spec.rambut) {
      case 'botak':
        return <ellipse cx={kx - rx * 0.35} cy={ky - ry * 0.62} rx={rx * 0.22} ry={ry * 0.1} fill="#fff" opacity={0.35} />;
      case 'jilbab':
        return null;
      case 'keriting': {
        const n = 9;
        return (
          <g fill={isi('rambut', rw)} stroke={gw} strokeWidth={g}>
            {Array.from({ length: n }, (_, i) => {
              const a = Math.PI * (1.05 + (i / (n - 1)) * 0.9);
              return <circle key={i} cx={kx + Math.cos(a) * rx * 0.92} cy={ky - ry * 0.12 + Math.sin(a) * ry * 0.95} r={rx * 0.3} />;
            })}
          </g>
        );
      }
      case 'spike': {
        const pts = Array.from({ length: 7 }, (_, i) => {
          const x = kx - rx * 1.05 + (i * rx * 2.1) / 6;
          return `${x},${ky - ry * 0.55} ${x + rx * 0.17},${ky - ry * (1.35 + (i % 2) * 0.12)}`;
        }).join(' ');
        return <polygon points={`${kx - rx * 1.05},${ky - ry * 0.1} ${pts} ${kx + rx * 1.05},${ky - ry * 0.1}`} fill={isi('rambut', rw)} stroke={gw} strokeWidth={g} strokeLinejoin="round" />;
      }
      case 'poni':
        return <path d={`${tutup} L ${kx + rx * 1.0} ${ky - ry * 0.32} L ${kx - rx * 1.0} ${ky - ry * 0.32} Z`} fill={isi('rambut', rw)} stroke={gw} strokeWidth={g} strokeLinejoin="round" />;
      case 'peci':
        return (
          <g>
            <path d={`${tutup} Q ${kx} ${ky - ry * 0.55} ${kx - rx * 1.04} ${ky + ry * 0.05} Z`} fill={isi('rambut', rw)} stroke={gw} strokeWidth={g} />
            <path d={`M ${kx - rx * 0.86} ${ky - ry * 0.62} L ${kx - rx * 0.8} ${ky - ry * 1.2} Q ${kx} ${ky - ry * 1.3} ${kx + rx * 0.8} ${ky - ry * 1.2} L ${kx + rx * 0.86} ${ky - ry * 0.62} Q ${kx} ${ky - ry * 0.72} ${kx - rx * 0.86} ${ky - ry * 0.62} Z`}
              fill="#1b1b1f" stroke={gw} strokeWidth={g} />
          </g>
        );
      default: // pendek, panjang, kuncir, cepol: tutup kepala + poni miring
        return (
          <path d={`${tutup} Q ${kx + rx * 0.7} ${ky - ry * 0.62} ${kx + rx * 0.1} ${ky - ry * 0.55} Q ${kx - rx * 0.35} ${ky - ry * 0.25} ${kx - rx * 1.04} ${ky + ry * 0.05} Z`}
            fill={isi('rambut', rw)} stroke={gw} strokeWidth={g} strokeLinejoin="round" />
        );
    }
  };

  const wajahJilbab = spec.rambut === 'jilbab';

  const lenganBelakang = !P.depan;
  const susunLengan = [lenganSVG(lenL, bahuXL, -1, 'll'), lenganSVG(lenR, bahuXR, 1, 'lr')];

  return (
    <svg viewBox="0 0 400 800" width="100%" height="100%" style={{ overflow: 'visible' }}>
      <defs>
        {grad('kulit', spec.kulit)}
        {grad('rambut', spec.rambutWarna)}
        {grad('baju', spec.bajuWarna)}
        {spec.aura && (
          <radialGradient id={`${idk}-aura`}>
            <stop offset="0" stopColor={spec.aura} stopOpacity={0.55} />
            <stop offset="0.55" stopColor={spec.aura} stopOpacity={0.18} />
            <stop offset="1" stopColor={spec.aura} stopOpacity={0} />
          </radialGradient>
        )}
      </defs>
      {/* bayangan tanah */}
      <ellipse cx={cx} cy={tanah + 8} rx={pinggulW * (0.9 - loncat / 60)} ry={14} fill="#000" opacity={0.13} />
      <g transform={`translate(0 ${-loncat}) ${P.rebah ? `rotate(-84 ${cx} ${tanah - 10}) translate(${-H * 0.05} ${H * 0.02})` : ''} scale(${hadap} 1) translate(${hadap === -1 ? -400 : 0} 0)`}>
        <g transform={`rotate(${P.badan + galiTilt} ${cx} ${pinggulY})`}>
          {spec.aura && <ellipse cx={cx} cy={pinggulY - torso * 0.3} rx={bahuW * 1.4} ry={H * 0.42} fill={`url(#${idk}-aura)`} />}
          {rambutBelakang() && spec.rambut !== 'jilbab' && <g transform={`rotate(${P.kepala + angguk} ${kx} ${ky + ry})`}>{rambutBelakang()}</g>}
          {kakiSVG(kkL, pXL, -1, 'kl')}
          {kakiSVG(kkR, pXR, 1, 'kr')}
          {lenganBelakang && susunLengan}
          {/* leher */}
          <rect x={cx - headW * 0.14} y={bahuY - leher - 10} width={headW * 0.28} height={leher + 24} fill={nada(spec.kulit, -0.12)} />
          <path d={badanPath} fill={isi('baju', spec.bajuWarna)} stroke={gw} strokeWidth={g} strokeLinejoin="round" />
          {/* detail baju */}
          {spec.baju === 'kemeja' && <path d={`M ${cx - headW * 0.2} ${bahuY} L ${cx} ${bahuY + torso * 0.2} L ${cx + headW * 0.2} ${bahuY}`} fill="#fff" stroke={gw} strokeWidth={g * 0.7} />}
          {(spec.baju === 'kemeja' || spec.baju === 'seragam') && [0.38, 0.58, 0.78].map((k) => <circle key={k} cx={cx} cy={bahuY + torso * k} r={4} fill={gw} />)}
          {spec.baju === 'jaket' && <line x1={cx} y1={bahuY + 6} x2={cx} y2={bawahBadan - 4} stroke={nada(spec.bajuWarna, -0.35)} strokeWidth={6} />}
          {spec.baju === 'hoodie' && <path d={`M ${cx - headW * 0.42} ${bahuY + 2} Q ${cx} ${bahuY + torso * 0.3} ${cx + headW * 0.42} ${bahuY + 2}`} fill="none" stroke={nada(spec.bajuWarna, -0.3)} strokeWidth={g + 6} strokeLinecap="round" />}
          {spec.baju === 'kaos' && <path d={`M ${cx - headW * 0.22} ${bahuY + 1} Q ${cx} ${bahuY + torso * 0.12} ${cx + headW * 0.22} ${bahuY + 1}`} fill="none" stroke={nada(spec.bajuWarna, -0.3)} strokeWidth={Math.max(4, g * 0.8)} strokeLinecap="round" />}
          {spec.bajuAksen && spec.baju !== 'dress' && <rect x={cx - bw * 0.9} y={bahuY + torso * 0.5} width={bw * 1.8} height={torso * 0.08} fill={spec.bajuAksen} opacity={0.9} />}
          {aks.has('dasi') && <path d={`M ${cx} ${bahuY + 8} l -12 14 l 12 ${torso * 0.5} l 12 -${torso * 0.5} Z`} fill={spec.bajuAksen || '#c0392b'} stroke={gw} strokeWidth={g * 0.6} />}
          {aks.has('lanyard') && <g><path d={`M ${cx - headW * 0.25} ${bahuY} L ${cx} ${bahuY + torso * 0.55} L ${cx + headW * 0.25} ${bahuY}`} fill="none" stroke={spec.bajuAksen} strokeWidth={5} /><rect x={cx - 18} y={bahuY + torso * 0.55} width={36} height={46} rx={5} fill="#fff" stroke={gw} strokeWidth={g * 0.6} /></g>}
          {aks.has('tas') && <g><line x1={cx - bw * 0.7} y1={bahuY + 4} x2={cx + bw * 0.8} y2={pinggulY - 10} stroke={nada(spec.bajuAksen || '#6b4f3a', -0.2)} strokeWidth={9} /><rect x={cx + bw * 0.55} y={pinggulY - 40} width={bw * 0.7} height={50} rx={10} fill={spec.bajuAksen || '#6b4f3a'} stroke={gw} strokeWidth={g} /></g>}
          {wajahJilbab && <g transform={`rotate(${(P.kepala + angguk) * 0.5} ${kx} ${ky + ry})`}>{rambutBelakang()}</g>}
          <g transform={`rotate(${P.kepala + angguk} ${kx} ${ky + ry})`}>
            {!wajahJilbab && (
              <>
                <ellipse cx={kx - rx * 0.98} cy={ky + ry * 0.1} rx={rx * 0.16} ry={ry * 0.2} fill={spec.kulit} stroke={gw} strokeWidth={g} />
                <ellipse cx={kx + rx * 0.98} cy={ky + ry * 0.1} rx={rx * 0.16} ry={ry * 0.2} fill={spec.kulit} stroke={gw} strokeWidth={g} />
              </>
            )}
            {wajahJilbab ? (
              <ellipse cx={kx} cy={ky + ry * 0.08} rx={rx * 0.86} ry={ry * 0.9} fill={isi('kulit', spec.kulit)} stroke={gw} strokeWidth={g * 0.8} />
            ) : (
              kepalaShape
            )}
            {spec.pipi && <g fill="#ff7a8a" opacity={0.35}><ellipse cx={kx - rx * 0.58} cy={mataY + uMata * 1.9} rx={rx * 0.15} ry={rx * 0.08} /><ellipse cx={kx + rx * 0.58} cy={mataY + uMata * 1.9} rx={rx * 0.15} ry={rx * 0.08} /></g>}
            {spec.wajah === 'polos' ? (
              <g fill={gw} opacity={0.85}>
                <ellipse cx={kx - jarakMata * 0.8} cy={mataY} rx={rx * 0.07} ry={rx * 0.09 * kedip} />
                <ellipse cx={kx + jarakMata * 0.8} cy={mataY} rx={rx * 0.07} ry={rx * 0.09 * kedip} />
              </g>
            ) : (
              <>
                {satuMata(kx - jarakMata, 'mk')}
                {satuMata(kx + jarakMata, 'mn')}
              </>
            )}
            {spec.mata === 'kacamata' && (
              <g fill="none" stroke={gw} strokeWidth={Math.max(4, g * 0.8)}>
                <circle cx={kx - jarakMata} cy={mataY} r={uMata * 1.5} />
                <circle cx={kx + jarakMata} cy={mataY} r={uMata * 1.5} />
                <line x1={kx - jarakMata + uMata * 1.5} y1={mataY} x2={kx + jarakMata - uMata * 1.5} y2={mataY} />
              </g>
            )}
            {spec.wajah !== 'polos' && alis()}
            {spec.wajah !== 'polos' ? mulut() : buka > 0.15 ? <ellipse cx={kx} cy={mulutY} rx={rx * 0.1} ry={rx * 0.08 * buka} fill={nada(spec.kulit, -0.6)} /> : null}
            {rambutDepan()}
            {aks.has('ikat-kepala') && <rect x={kx - rx * 1.02} y={ky - ry * 0.42} width={rx * 2.04} height={ry * 0.14} rx={ry * 0.05} fill={spec.bajuAksen || '#e74c3c'} />}
            {aks.has('topi') && <path d={`M ${kx - rx * 1.05} ${ky - ry * 0.45} Q ${kx} ${ky - ry * 1.45} ${kx + rx * 1.05} ${ky - ry * 0.45} Z M ${kx + rx * 0.2} ${ky - ry * 0.5} L ${kx + rx * 1.55} ${ky - ry * 0.42} L ${kx + rx * 1.0} ${ky - ry * 0.6} Z`} fill={spec.bajuAksen || '#2d6cdf'} stroke={gw} strokeWidth={g} strokeLinejoin="round" />}
          </g>
          {!lenganBelakang && susunLengan}
          {aks.has('sekop') && (() => {
            const dx = lenR.ex - lenR.mx, dy = lenR.ey - lenR.my;
            const n = Math.hypot(dx, dy) || 1;
            const ux = dx / n, uy = dy / n;
            const pj = H * 0.34;
            const x0 = lenR.ex - ux * pj * 0.25, y0 = lenR.ey - uy * pj * 0.25;
            const x1 = lenR.ex + ux * pj * 0.75, y1 = lenR.ey + uy * pj * 0.75;
            const ang = (Math.atan2(uy, ux) * 180) / Math.PI - 90;
            return (
              <g>
                <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#b08850" strokeWidth={tebalLengan * 0.32} strokeLinecap="round" />
                <path d={`M ${-tebalLengan * 0.7} 0 L ${tebalLengan * 0.7} 0 L ${tebalLengan * 0.55} ${tebalLengan * 1.3} Q 0 ${tebalLengan * 1.9} ${-tebalLengan * 0.55} ${tebalLengan * 1.3} Z`}
                  transform={`translate(${x1} ${y1}) rotate(${ang})`} fill="#c9ced6" stroke={nada('#c9ced6', -0.4)} strokeWidth={2} />
              </g>
            );
          })()}
          {aks.has('lentera') && (() => {
            const lx = cx - pinggulW * 0.42, ly = pinggulY - 6;
            const c = spec.aura || '#ffd27a';
            const kelip = 0.85 + Math.sin(t / 2.3) * 0.08 + Math.sin(t / 5.1) * 0.05;
            return (
              <g>
                <circle cx={lx} cy={ly + 14} r={tebalLengan * 1.9 * kelip} fill={c} opacity={0.22} />
                <rect x={lx - tebalLengan * 0.32} y={ly} width={tebalLengan * 0.64} height={tebalLengan * 0.95} rx={4} fill={nada(c, 0.35)} stroke="#2a2a2a" strokeWidth={3} />
                <rect x={lx - tebalLengan * 0.18} y={ly + 5} width={tebalLengan * 0.36} height={tebalLengan * 0.6} rx={3} fill="#fff6d8" opacity={kelip} />
              </g>
            );
          })()}
        </g>
      </g>
    </svg>
  );
};

/** Spesifikasi bawaan bila proyek belum punya karakter dari referensi. */
export const KARAKTER_BAWAAN: KarakterSpec = {
  nama: 'Nara',
  kepalaRasio: 0.27,
  lebarBadan: 1,
  bentukKepala: 'bulat',
  kulit: '#f2c29b',
  rambutWarna: '#2b2230',
  rambut: 'pendek',
  mata: 'oval',
  mataWarna: '#3b2a20',
  alis: true,
  pipi: true,
  baju: 'kaos',
  bajuWarna: '#ffd23f',
  bajuAksen: '',
  celanaWarna: '#2f3e63',
  rok: false,
  sepatuWarna: '#222',
  garisTepi: 6,
  warnaGaris: '#1b1b1f',
  arsir: 'cel',
};
