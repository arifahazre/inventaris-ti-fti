// Konstanta pilihan tetap sesuai ENUM pada skema database
const KATEGORI_ASET = [
  'Komputer / PC / AIO',
  'Laptop',
  'Monitor',
  'Printer',
  'Scanner',
  'Proyektor / TV',
  'Perangkat Jaringan',
  'UPS',
  'Lainnya'
];

const KONDISI_ASET = [
  'Baik',
  'Rusak Ringan',
  'Rusak Berat',
  'Belum Diperiksa'
];

const STATUS_ASET = [
  'Aktif',
  'Tidak Aktif'
];

const STATUS_LAPORAN = [
  'Menunggu',
  'Diproses',
  'Selesai',
  'Ditolak',
  'Dibatalkan'
];

// Alur transisi status laporan oleh Admin (Selesai, Ditolak, dan Dibatalkan bersifat final)
const TRANSISI_STATUS_LAPORAN = {
  Menunggu: ['Diproses', 'Ditolak'],
  Diproses: ['Selesai', 'Ditolak'],
  Selesai: [],
  Ditolak: [],
  Dibatalkan: []
};

// Status laporan yang boleh diarsipkan (soft delete is_deleted = 1)
const STATUS_LAPORAN_BOLEH_ARSIP = ['Selesai', 'Ditolak', 'Dibatalkan'];

const STATUS_AKUN = [
  'Aktif',
  'Tidak Aktif'
];

module.exports = {
  KATEGORI_ASET,
  KONDISI_ASET,
  STATUS_ASET,
  STATUS_LAPORAN,
  TRANSISI_STATUS_LAPORAN,
  STATUS_LAPORAN_BOLEH_ARSIP,
  STATUS_AKUN
};
