/**
 * ✏️ UBAH DI SINI: nama kantor, ruangan, agen, jadwal, dan data contoh.
 * Semua yang tampil di kantor diambil dari file ini. Nama dan angka di bawah fiktif.
 */

import laporanAgen from './laporan.json';
import type { GayaId } from './gaya/daftar';

export const KANTOR = {
  nama: 'Studio Cetakinds',
  /** Baris kecil di bawah nama (mis. nama perusahaan). */
  subjudul: 'Tim AI channel YouTube Cetakinds',
};

/**
 * Gaya 3D kantor (lihat README, "Ganti gaya 3D"): 'asli' | 'clay' | 'felt' | 'voxel' | 'vinyl' | 'diorama' | 'kayu' |
 * 'stickman' | 'pulau' | 'toko' | 'menara' | 'taman' | 'gedung30' | 'hologram' | 'angkringan' | 'pecellele' | 'bakso'. Bisa ditimpa lewat ?gaya=<id> atau pemilih di layar.
 */
export const GAYA: GayaId = 'asli';
/** Tombol pemilih gaya di pojok kanan bawah. false = sembunyikan (mis. untuk video final). */
export const TAMPIL_PEMILIH_GAYA = true;

/** Tiga ruangan dari kiri ke kanan. Lebarnya ikut `x0`–`x1` (meter), lantainya `warna`, karpetnya `karpet`. */
export const RUANGAN = [
  { key: 'bizdev', label: 'Riset', x0: -7, x1: -1.8, warna: '#e9d9c4', karpet: '#e4572e' },
  { key: 'keuangan', label: 'Naskah', x0: -1.8, x1: 2, warna: '#efe3cf', karpet: '#f2b134' },
  { key: 'studio', label: 'Pasca Produksi', x0: 2, x1: 7, warna: '#e3d6c6', karpet: '#3a86ff' },
] as const;
export type RoomKey = (typeof RUANGAN)[number]['key'];

export interface Agen {
  key: string;
  nama: string;
  /** Tugasnya, satu baris. */
  tugas: string;
  ruang: RoomKey;
  /** Warna baju. */
  warna: string;
  /** Posisi meja (x kiri–kanan −7…7, z belakang–depan −3…3). */
  x: number;
  z: number;
}

/** Kepala Divisi + enam agen. Tambah atau kurangi sesukamu (posisi meja jangan bertumpuk). */
export const AGEN: Agen[] = [
  { key: 'kepala', nama: 'Kepala Divisi', tugas: 'Arahan & koordinasi tim', ruang: 'bizdev', warna: '#457b9d', x: -4.2, z: 1.2 },
  { key: 'ide', nama: 'Ide', tugas: 'Cari ide & tren', ruang: 'bizdev', warna: '#e4572e', x: -5.2, z: -1.4 },
  { key: 'niche', nama: 'Niche', tugas: 'Peta niche & pesaing', ruang: 'bizdev', warna: '#2a9d8f', x: -3.2, z: -1.4 },
  { key: 'naskah', nama: 'Naskah', tugas: 'Tulis naskah VO', ruang: 'keuangan', warna: '#f2b134', x: 0.1, z: -0.2 },
  { key: 'editor', nama: 'Editor', tugas: 'Potong & susun video', ruang: 'studio', warna: '#3a86ff', x: 3.4, z: -1.4 },
  { key: 'vfx', nama: 'VFX', tugas: 'Motion graphic & efek', ruang: 'studio', warna: '#8e6bd8', x: 5.6, z: -1.4 },
  { key: 'sfx', nama: 'SFX', tugas: 'Sound design & mix', ruang: 'studio', warna: '#ff5d8f', x: 4.5, z: 1.2 },
];

export type Aktivitas = 'kerja' | 'laporan' | 'belajar';

/** Jadwal kerja (WIB). `agen: '*'` = semua agen. `hari` 1 = Senin … 7 = Minggu. `menit` = lama tampil. */
export const JADWAL: { agen: string[] | '*'; mulai: string; menit: number; hari: number[]; aktivitas: Aktivitas; label: string }[] = [
  { agen: ['kepala'], mulai: '07:30', menit: 20, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'briefing & bagi arahan…' },
  { agen: ['kepala'], mulai: '08:30', menit: 30, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'cek hasil tiap agen…' },
  { agen: ['ide'], mulai: '07:32', menit: 30, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'radar tren & berita…' },
  { agen: ['niche'], mulai: '07:45', menit: 30, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'bedah video pesaing…' },
  { agen: ['naskah'], mulai: '08:00', menit: 40, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'menulis naskah…' },
  { agen: ['editor'], mulai: '08:08', menit: 40, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'potong sinkron beat…' },
  { agen: ['vfx'], mulai: '08:14', menit: 40, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'animasi Remotion…' },
  { agen: ['sfx'], mulai: '08:20', menit: 40, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'spotting suara…' },
  { agen: '*', mulai: '15:42', menit: 25, hari: [1, 2, 3, 4, 5], aktivitas: 'laporan', label: 'menulis laporan harian…' },
  { agen: '*', mulai: '20:00', menit: 120, hari: [1, 2, 3, 4, 5, 6, 7], aktivitas: 'belajar', label: 'belajar malam…' },
];

/** Jam kantor: di luar jadwal, agen "siap menerima perintah" (atau ngopi, lihat papan, ngobrol). */
export const JAM_KANTOR = { buka: '07:30', tutup: '18:00' };
/** true = kantor buka 24 jam tiap hari: agen tidak pernah pulang; di luar jadwal mereka siaga (shift malam). */
export const BUKA_24_JAM = true;

export interface Laporan {
  /** Ringkasan hari ini (gelembung di atas kepala). */
  ringkasan?: string;
  /** Butir yang menunggu keputusanmu (tanda "!" dan SPK). */
  menunggu?: string[];
  /** Butir mendesak (mejanya berkedip). */
  mendesak?: string[];
  /** Arahan Kepala Divisi untuk semua agen (hanya di laporan `kepala`; tampil di SPK). */
  arahan?: string[];
  /** Angka hari ini (SPK). Jangan isi nominal uang kalau videonya mau dibagikan. */
  angka?: { label: string; nilai: string }[];
}

/**
 * Laporan hari ini per agen. Ini data contoh; untuk data asli, isi dari API/JSON agenmu (lihat README, "Sambungkan agen
 * asli").
 */
export const LAPORAN: Record<string, Laporan> = laporanAgen;

/** Timelapse: satu hari dalam tiga babak (detik = lama tiap babak di video). */
export const BABAK = [
  { dari: '07:28', sampai: '08:44', detik: 12, judul: 'Pagi · riset & produksi' },
  { dari: '15:36', sampai: '16:10', detik: 9, judul: 'Sore · laporan harian' },
  { dari: '19:52', sampai: '20:26', detik: 9, judul: 'Malam · belajar' },
];
