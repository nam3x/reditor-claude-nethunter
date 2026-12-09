// Kosakata data Nalarka (ditulis `reditor nalarka bangun <slug>` ke src/nalarka/aktif.json).
import type { Tempo } from './gerak';

export type Gaya = {
  latar: string; // warna latar utama
  latar2: string; // panel / bidang kedua
  tinta: string; // teks & garis utama
  aksen: string; // sorotan utama
  aksen2: string; // sorotan kedua
  font: string; // judul (Poppins | Inter Tight | Inter | Pixelify Sans | JetBrains Mono)
  fontIsi: string; // teks pendukung
  bobot: number; // ketebalan judul 600..900
  sudut: number; // radius sudut panel (px pada 1080)
  garis: number; // tebal garis tepi (0 = tanpa garis)
  bayangan: number; // 0..1 kekuatan bayangan jatuh
  bayanganKeras: boolean; // bayangan offset tegas (gaya flat/neo-brutal) vs lembut
  tekstur: 'none' | 'grain' | 'kertas' | 'titik' | 'garis';
  tempo: Tempo;
  kapital: boolean; // judul huruf kapital semua
  ornamen: 'none' | 'bentuk' | 'grid' | 'titik';
  latarAlt?: string; // latar kedua yang dipakai bergantian per adegan (meniru referensi)
};

export type Rambut = 'pendek' | 'panjang' | 'kuncir' | 'keriting' | 'botak' | 'jilbab' | 'peci' | 'spike' | 'poni' | 'cepol';
export type Mata = 'titik' | 'oval' | 'besar' | 'garis' | 'kacamata';
export type Baju = 'kaos' | 'kemeja' | 'jaket' | 'dress' | 'hoodie' | 'seragam';
export type Pose = 'berdiri' | 'tunjuk' | 'lambai' | 'pikir' | 'jalan' | 'bahu' | 'tepuk' | 'senang' | 'presentasi' | 'silang';
export type Ekspresi = 'netral' | 'senang' | 'kaget' | 'bingung' | 'sedih' | 'serius' | 'yakin';

export type KarakterSpec = {
  nama: string;
  kepalaRasio: number; // tinggi kepala / tinggi badan (0.14 realistis .. 0.42 chibi)
  lebarBadan: number; // 0.7 ramping .. 1.4 gemuk
  bentukKepala: 'bulat' | 'oval' | 'kotak';
  kulit: string;
  rambutWarna: string;
  rambut: Rambut;
  mata: Mata;
  mataWarna: string;
  alis: boolean;
  pipi: boolean;
  baju: Baju;
  bajuWarna: string;
  bajuAksen: string;
  celanaWarna: string;
  rok: boolean;
  sepatuWarna: string;
  garisTepi: number; // px pada tinggi 760
  warnaGaris: string;
  arsir: 'flat' | 'cel' | 'lembut';
  aksesori?: string[]; // 'tas' | 'topi' | 'dasi' | 'jam' | 'lanyard'
  sumber?: string; // gambar referensi asal
};

export type KataWaktu = { w: string; f0: number; f1: number; tekan?: boolean };

export type AdeganKarakter = {
  id: string;
  pose?: Pose;
  poseAkhir?: Pose; // pose kedua (berganti di tengah adegan / di kata `gantiDi`)
  gantiDi?: number; // frame global
  ekspresi?: Ekspresi;
  posisi?: 'kiri' | 'kanan' | 'tengah';
  bicara?: boolean;
  skala?: number;
  hadap?: 1 | -1;
};

export type Adegan = {
  id: string;
  mulai: number;
  selesai: number;
  jenis: 'judul' | 'kata' | 'angka' | 'daftar' | 'banding' | 'karakter' | 'gambar' | 'diagram' | 'kutipan' | 'penutup';
  label?: string;
  judul?: string;
  layar: KataWaktu[]; // kata di layar, sinkron ucapan
  sub?: string;
  angka?: string;
  satuan?: string;
  daftar?: { teks: string; f: number }[];
  banding?: { kiri: string; kanan: string; kiriSub?: string; kananSub?: string; f: number };
  simpul?: { teks: string; f: number }[];
  gambar?: string[]; // path relatif public/
  karakter?: AdeganKarakter[];
  transisi: 'potong' | 'wipe' | 'whip' | 'skala' | 'bentuk' | 'mask' | 'geser';
  latar?: string;
  sumber?: string;
};

export type Aktif = {
  slug: string;
  fps: number;
  width: number;
  height: number;
  totalFrames: number;
  voMulai: number;
  gaya: Gaya;
  karakter: Record<string, KarakterSpec>;
  mulut: number[]; // bukaan mulut 0..1 per frame (dari amplitudo VO)
  adegan: Adegan[];
  dir: string; // public/<dir>/ untuk aset proyek
  fonts: string[]; // file font di public/<dir>/fonts
};
