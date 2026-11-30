import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Scene } from '../types';
import {
  BP, Bucket, Burst, Callout, Check, Circ, CoconutTree, Cross, Dim, Figure, Golok, Grass, Hand, HeartOrgan,
  Hospital, House, Label, Ln, Phone, Pop, SmallKnife, Snake, Soap, Stamp, Straw, WaterDrop,
} from './kit';

// Adegan gaya "Blueprint teknis" (cerita Pak Darto). Tiap adegan dipilih lewat `scene.bp` di manifest.
// Waktu momen penting diambil dari waktu kata (wordTimings) agar sinkron dengan voiceover.

type Ctx = { f: number; dur: number; w: (i: number, frac: number) => number };

const TitleBlock: React.FC<{ sheet: string }> = ({ sheet }) => (
  <g>
    <Ln d="M 60 110 L 1020 110 M 60 190 L 1020 190 M 700 110 L 700 190" delay={0} dur={10} color={BP.faint} w={2} />
    <Label x={80} y={162} text="KASUS: JARI YANG SALAH" delay={2} size={30} color={BP.dim} cps={4} />
    <Label x={1000} y={162} text={sheet} delay={4} size={30} color={BP.dim} anchor="end" cps={4} />
  </g>
);

const S: Record<string, React.FC<Ctx>> = {
  hook: ({ w }) => (
    <>
      <Stamp x={540} y={420} text="KASUS #001" delay={2} />
      <Figure x={360} y={1150} pose="stand" kumis delay={4} />
      <Snake x={560} y={1120} len={150} delay={w(6, 0.6)} />
      <Dim x1={560} y1={1120} x2={740} y2={1120} off={70} label="20 cm" delay={w(7, 0.7)} />
      <Pop x={0} y={0} delay={w(8, 0.8)} from={0.6}>
        <Straw x={880} y={1120} delay={w(8, 0.8)} />
      </Pop>
      <Label x={880} y={800} text="≈ sedotan" delay={w(8, 0.8) + 8} size={34} color={BP.accent} anchor="middle" />
    </>
  ),
  kebun: ({ w }) => (
    <>
      <Label x={540} y={330} text="SORE · 16.30 WIB" delay={2} size={40} color={BP.accent} anchor="middle" weight={700} />
      <CoconutTree x={190} y={1150} delay={4} />
      <House x={830} y={1150} delay={8} />
      <Grass x={80} y={1150} w={920} delay={6} />
      <Figure x={500} y={1150} pose="crouch" kumis delay={w(4, 0.45)} />
      <Callout px={600} py={1120} x={560} y={700} text="cabut rumput" delay={w(5, 0.6)} />
    </>
  ),
  gigit: ({ f, w }) => {
    const away = interpolate(f, [w(6, 0.6), w(6, 0.6) + 20], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <>
        <Hand x={540} y={1000} s={1.35} delay={0} bite={f >= w(3, 0.35) ? 1 : undefined} />
        <g transform={`translate(${-away * 700} ${away * 120})`} opacity={1 - away}>
          <Snake x={150} y={600} len={220} delay={w(1, 0.12)} />
        </g>
        <Callout px={425} py={653} x={680} y={420} text="BEKAS GIGITAN" delay={w(3, 0.35) + 4} color={BP.accent} />
        <Label x={160} y={560} text={away > 0.05 ? '← kabur ke semak' : ''} delay={w(6, 0.6)} size={32} color={BP.dim} />
      </>
    );
  },
  panik: ({ w }) => (
    <>
      <Figure x={300} y={1180} pose="panic" kumis delay={0} />
      <Label x={300} y={620} text="!!" delay={4} size={80} color={BP.accent} anchor="middle" weight={800} />
      <Circ cx={760} cy={560} r={170} delay={w(4, 0.25)} dur={12} color={BP.dim} w={3} />
      <Circ cx={610} cy={760} r={22} delay={w(4, 0.25) + 6} dur={5} color={BP.dim} w={3} />
      <Circ cx={560} cy={830} r={12} delay={w(4, 0.25) + 8} dur={5} color={BP.dim} w={3} />
      <Ln d="M 650 590 Q 760 560 870 590 M 690 585 Q 700 470 760 470 Q 820 470 830 585" delay={w(5, 0.3)} dur={12} w={5} />
      <Label x={760} y={650} text="FILM KOBOI" delay={w(6, 0.35)} size={28} color={BP.dim} anchor="middle" />
      <Ln d="M 420 700 C 560 900 700 900 780 1000" delay={w(7, 0.5)} dur={20} color={BP.accent} w={4} dash />
      <Label x={560} y={1000} text="racun →" delay={w(7, 0.5) + 6} size={32} color={BP.accent} />
      <HeartOrgan x={840} y={1060} delay={w(13, 0.85)} />
      <Label x={840} y={1180} text="JANTUNG" delay={w(13, 0.85) + 6} size={30} color={BP.accent} anchor="middle" />
    </>
  ),
  pisau: ({ w }) => (
    <>
      <SmallKnife x={560} y={760} delay={2} />
      <Dim x1={420} y1={760} x2={720} y2={760} off={70} label="pisau kecil" delay={8} />
      <Cross x={560} y={740} r={170} delay={w(2, 0.4)} />
      <Label x={540} y={1060} text="STOK: 0 UNIT" delay={w(4, 0.6)} size={48} color={BP.line} anchor="middle" weight={700} />
    </>
  ),
  golok: ({ w }) => (
    <>
      <Golok x={300} y={760} s={1.3} delay={w(3, 0.45)} />
      <Dim x1={300} y1={760} x2={794} y2={760} off={-120} label="45 cm" delay={w(3, 0.45) + 10} />
      <Callout px={150} py={782} x={260} y={1000} text="fungsi: belah kelapa" delay={w(4, 0.55)} color={BP.accent} />
    </>
  ),
  tebas: ({ f, w }) => {
    const chop = w(1, 0.12), scream = w(3, 0.38), fly = w(6, 0.65), land = w(8, 0.9);
    const t = interpolate(f, [fly, land], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const fx = interpolate(t, [0, 1], [520, 860]);
    const fy = 620 - Math.sin(t * Math.PI) * 330 + t * 470;
    return (
      <>
        <Label x={90} y={330} text="1 TEBASAN" delay={w(0, 0.02)} size={44} color={BP.line} weight={700} />
        <Label x={90} y={400} text="1 TERIAKAN" delay={w(2, 0.33)} size={44} color={BP.line} weight={700} />
        <Label x={90} y={470} text="1 JARI" delay={w(4, 0.6)} size={44} color={BP.accent} weight={800} />
        <Hand x={430} y={1060} s={1.25} delay={0} missing={f >= chop + 4 ? 2 : undefined} />
        <Ln d="M 160 520 Q 420 640 700 600" delay={chop} dur={4} color={BP.accent} w={10} />
        <Burst x={410} y={740} delay={chop + 2} />
        <Burst x={420} y={700} delay={scream} r={190} />
        {f >= chop + 4 && t < 1 ? (
          <g transform={`translate(${fx} ${fy}) rotate(${t * 540})`}>
            <path d="M -22 40 L -22 -40 Q 0 -66 22 -40 L 22 40 Z" fill="none" stroke={BP.line} strokeWidth={5} />
          </g>
        ) : null}
        {f >= fly ? <Ln d={`M 520 620 Q 690 160 860 1090`} delay={fly} dur={land - fly} color={BP.faint} w={2} dash /> : null}
        <Bucket x={860} y={1180} delay={w(5, 0.62)} />
        <Label x={860} y={1240} text="EMBER" delay={w(7, 0.8)} size={30} color={BP.dim} anchor="middle" />
        <Label x={860} y={960} text={f >= land ? 'plung.' : ''} delay={land} size={36} color={BP.accent} anchor="middle" />
      </>
    );
  },
  tunggu: () => (
    <>
      <Ln d="M 200 480 L 880 480 L 880 1120 L 200 1120 Z" delay={0} dur={14} color={BP.faint} w={3} />
      <Ln d="M 260 560 L 700 560 M 260 620 L 820 620 M 260 680 L 640 680" delay={6} dur={12} color={BP.faint} w={3} />
      <Stamp x={540} y={860} text="TUNGGU." delay={4} size={96} rot={-8} />
      <Label x={540} y={1050} text="berkas belum selesai…" delay={14} size={34} color={BP.dim} anchor="middle" />
    </>
  ),
  puskesmas: ({ w }) => (
    <>
      <Hospital x={230} y={1150} delay={0} />
      <Label x={230} y={880} text="PUSKESMAS" delay={8} size={32} color={BP.dim} anchor="middle" />
      <Figure x={520} y={1150} pose="point" coat delay={w(2, 0.2)} />
      <Phone x={840} y={760} delay={w(4, 0.45)}>
        <Snake x={-110} y={0} len={180} delay={w(5, 0.5)} />
      </Phone>
      <Label x={840} y={1080} text="HP tetangga" delay={w(8, 0.8)} size={30} color={BP.dim} anchor="middle" />
    </>
  ),
  diagnosis: ({ w }) => (
    <>
      <Ln d="M 120 330 L 960 330 L 960 1180 L 120 1180 Z" delay={0} dur={14} w={4} />
      <Label x={160} y={400} text="LAPORAN PEMERIKSAAN" delay={4} size={34} color={BP.dim} cps={3} />
      <Snake x={220} y={520} len={480} delay={6} />
      <Label x={160} y={680} text="STATUS :" delay={w(2, 0.2)} size={40} color={BP.dim} />
      <Label x={400} y={680} text="TIDAK BERBISA" delay={w(3, 0.3)} size={48} color={BP.accent} weight={800} cps={2.4} />
      <Check x={880} y={665} delay={w(4, 0.4)} />
      <Label x={160} y={800} text="TINDAKAN :" delay={w(6, 0.55)} size={40} color={BP.dim} />
      <Soap x={360} y={1020} delay={w(8, 0.65)} />
      <Label x={540} y={1040} text="+" delay={w(9, 0.75)} size={70} color={BP.line} anchor="middle" />
      <WaterDrop x={720} y={1000} delay={w(10, 0.8)} />
    </>
  ),
  lemas: ({ w }) => (
    <>
      <Figure x={540} y={1180} pose="slump" kumis delay={0} />
      <Ln d="M 450 1180 L 630 1180" delay={4} dur={8} color={BP.faint} w={2} />
      <Label x={700} y={760} text="energi: 3%" delay={w(1, 0.15)} size={32} color={BP.dim} />
      <Stamp x={540} y={460} text="TAPI…" delay={w(3, 0.45)} size={88} rot={-5} />
    </>
  ),
  tunjuk: ({ w }) => (
    <>
      <Hand x={540} y={1000} s={1.3} delay={0} missing={2} bite={1} labels />
      <Callout px={429} py={666} x={300} y={380} text="GIGITAN" delay={w(3, 0.3)} color={BP.accent} />
    </>
  ),
  salahjari: ({ w }) => (
    <>
      <Hand x={540} y={1000} s={1.3} delay={0} missing={2} bite={1} labels hl={1} />
      <Circ cx={514} cy={570} r={66} delay={w(3, 0.5)} dur={10} color={BP.accent} w={5} />
      <Stamp x={540} y={330} text="SALAH JARI" delay={w(4, 0.65)} size={80} rot={-7} />
    </>
  ),
  aturan: ({ w }) => (
    <>
      <Hand x={540} y={1020} s={1.1} delay={0} bite={1} />
      <Golok x={300} y={620} s={0.8} rot={18} delay={w(3, 0.3)} />
      <Cross x={540} y={780} r={250} delay={w(6, 0.55)} />
      <Label x={540} y={360} text="JANGAN DIIRIS" delay={w(6, 0.55)} size={52} color={BP.line} anchor="middle" weight={800} />
      <Label x={540} y={440} text="APALAGI DIPOTONG" delay={w(8, 0.75)} size={52} color={BP.accent} anchor="middle" weight={800} />
    </>
  ),
  berbisa: ({ w }) => (
    <>
      <Label x={540} y={330} text="KALAU ULARNYA BERBISA:" delay={0} size={40} color={BP.accent} anchor="middle" weight={700} />
      <Circ cx={220} cy={520} r={70} delay={w(4, 0.3)} dur={10} w={5} />
      <Ln d="M 190 510 L 190 520 M 250 510 L 250 520 M 190 550 Q 220 570 250 550" delay={w(4, 0.3) + 6} dur={6} w={5} />
      <Label x={360} y={540} text="1. TENANG" delay={w(4, 0.3)} size={52} color={BP.line} weight={800} />
      <Hand x={220} y={870} s={0.5} delay={w(5, 0.45)} />
      <Label x={360} y={830} text="2. DIAMKAN" delay={w(5, 0.45)} size={52} color={BP.line} weight={800} />
      <Label x={360} y={890} text="   TANGANNYA" delay={w(6, 0.55)} size={40} color={BP.dim} />
      <Hospital x={220} y={1210} delay={w(8, 0.7)} />
      <Label x={360} y={1120} text="3. RUMAH SAKIT" delay={w(8, 0.7)} size={52} color={BP.accent} weight={800} />
    </>
  ),
  penutup: ({ f, w, dur }) => {
    const sedotan = w(12, 0.75), hide = w(14, 0.85);
    return (
      <>
        <Grass x={80} y={1180} w={920} delay={0} />
        <Figure x={400} y={1180} pose={f >= hide ? 'hide' : 'crouch'} kumis glove={f < hide} delay={2} />
        <Callout px={410} py={980} x={560} y={760} text="sarung tangan tebal" delay={w(6, 0.35)} color={BP.accent} size={28} />
        {f >= sedotan ? <Straw x={850} y={1120} delay={sedotan} /> : null}
        {f >= hide ? <Label x={400} y={640} text="?!" delay={hide} size={80} color={BP.accent} anchor="middle" weight={800} /> : null}
        <Stamp x={540} y={420} text="KASUS DITUTUP" delay={Math.max(hide + 10, dur - 30)} size={64} rot={-6} />
      </>
    );
  },
};

/** lembar blueprint satu adegan: blok judul + gambar adegan + gerak kamera pelan */
export const BlueprintScene: React.FC<{ scene: Scene; sheet: string }> = ({ scene, sheet }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dur = scene.durationInFrames;
  const words = scene.wordTimings ?? [];
  const w = (i: number, frac: number) => (words[i] ? words[i].startFrame : Math.round(frac * dur));
  const Draw = S[scene.bp ?? ''] ?? null;

  // kamera: dorong pelan + hentakan kecil di momen keras (tebas / salah jari)
  const push = interpolate(f, [0, dur], [1, 1.045]);
  const hitAt = scene.bp === 'tebas' ? w(1, 0.12) : scene.bp === 'salahjari' ? w(4, 0.65) : -999;
  const k = Math.max(0, 1 - (f - hitAt) / (fps * 0.4));
  const shake = f >= hitAt && k > 0 ? Math.sin(f * 2.7) * 14 * k : 0;
  const exit = interpolate(f, [dur - 6, dur], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <TitleBlock sheet={sheet} />
        {/* area gambar dinaikkan & diperkecil sedikit agar aman dari takarir (bawah 26%) */}
        <g transform={`translate(${540 + shake} 760) scale(${0.95 * push}) translate(-540 -760) translate(0 -60)`}>
          {Draw ? <Draw f={f} dur={dur} w={w} /> : null}
        </g>
      </svg>
    </AbsoluteFill>
  );
};
