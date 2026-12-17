const bcrypt = require('bcrypt');
const pool = require('../config/database');

const SALT_ROUNDS = 10;

// Data simulasi akun awal (1 Admin, 7 User unit aktif untuk tiap unit operasional, dan 1 User nonaktif)
// Password di-hash menggunakan bcrypt saat script dijalankan, bukan hardcode hash
const akunSimulasi = [
  {
    nama_unit: null,
    ruangan: null,
    username: 'admin',
    password_plain: 'AdminSimulasi123!',
    role: 'Admin',
    status_akun: 'Aktif'
  },
  {
    nama_unit: 'Laboratory of System Enterprise',
    ruangan: 'Laboratory of System Enterprise',
    username: 'lab_lse',
    password_plain: 'UserSimulasi123!',
    role: 'User',
    status_akun: 'Aktif'
  },
  {
    nama_unit: 'Laboratory of System Development',
    ruangan: 'Laboratory of System Development',
    username: 'lab_lsd',
    password_plain: 'UserSimulasi123!',
    role: 'User',
    status_akun: 'Aktif'
  },
  {
    nama_unit: 'Laboratorium Tata Kelola Infrastruktur TI',
    ruangan: 'Laboratorium Tata Kelola Infrastruktur TI',
    username: 'lab_tkiti',
    password_plain: 'UserSimulasi123!',
    role: 'User',
    status_akun: 'Aktif'
  },
  {
    nama_unit: 'Laboratorium Rekayasa Data dan Business Intelligence',
    ruangan: 'Laboratorium Rekayasa Data dan Business Intelligence',
    username: 'lab_rdbi',
    password_plain: 'UserSimulasi123!',
    role: 'User',
    status_akun: 'Aktif'
  },
  {
    nama_unit: 'Ruang Dosen Sistem Informasi',
    ruangan: 'Ruang Dosen Sistem Informasi',
    username: 'rng_dosen',
    password_plain: 'UserSimulasi123!',
    role: 'User',
    status_akun: 'Aktif'
  },
  {
    nama_unit: 'Laboratorium Data Science',
    ruangan: 'Laboratorium Data Science',
    username: 'lab_datascience',
    password_plain: 'UserSimulasi123!',
    role: 'User',
    status_akun: 'Aktif'
  },
  {
    nama_unit: 'Laboratorium Komputer dan Jaringan',
    ruangan: 'Laboratorium Komputer dan Jaringan',
    username: 'lab_jarkom',
    password_plain: 'UserSimulasi123!',
    role: 'User',
    status_akun: 'Aktif'
  },
  {
    nama_unit: 'Laboratorium Nonaktif (data simulasi)',
    ruangan: 'Laboratorium Data Science',
    username: 'lab_nonaktif',
    password_plain: 'UserSimulasi123!',
    role: 'User',
    status_akun: 'Tidak Aktif'
  }
];

// Data awal 8 ruangan di FTI Universitas Andalas + 1 ruangan simulasi kosong untuk demo Delete
const daftarRuangan = [
  'Laboratory of System Enterprise',
  'Laboratory of System Development',
  'Laboratorium Tata Kelola Infrastruktur TI',
  'Laboratorium Rekayasa Data dan Business Intelligence',
  'Ruang Dosen Sistem Informasi',
  'Laboratorium Data Science',
  'Laboratorium Komputer dan Jaringan',
  'Ruang Seminar SI',
  'Ruang Contoh Kosong (data simulasi)'
];

// DATA SIMULASI: 44 aset TI simulasi tersebar di 8 ruangan (bukan data resmi FTI UNAND).
// Ruang Contoh Kosong sengaja tidak diisi aset. Beberapa aset juga disiapkan untuk demo hapus permanen.
const asetSimulasi = [
  // 1. Laboratory of System Enterprise (7 aset)
  { ruangan: 'Laboratory of System Enterprise', nama: 'PC Workstation LSE 01', kategori: 'Komputer / PC / AIO', tahun: 2022, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Enterprise', nama: 'PC Workstation LSE 02', kategori: 'Komputer / PC / AIO', tahun: 2022, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Enterprise', nama: 'PC Workstation LSE 03', kategori: 'Komputer / PC / AIO', tahun: 2022, kondisi: 'Rusak Ringan', status: 'Aktif' },
  { ruangan: 'Laboratory of System Enterprise', nama: 'Monitor LED LSE 01', kategori: 'Monitor', tahun: 2022, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Enterprise', nama: 'Monitor LED LSE 02', kategori: 'Monitor', tahun: 2022, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Enterprise', nama: 'Switch Gigabit LSE 24-Port', kategori: 'Perangkat Jaringan', tahun: 2021, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Enterprise', nama: 'Proyektor LCD LSE', kategori: 'Proyektor / TV', tahun: 2020, kondisi: 'Rusak Ringan', status: 'Aktif' },

  // 2. Laboratory of System Development (7 aset)
  { ruangan: 'Laboratory of System Development', nama: 'PC Desktop LSD 01', kategori: 'Komputer / PC / AIO', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Development', nama: 'PC Desktop LSD 02', kategori: 'Komputer / PC / AIO', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Development', nama: 'PC Desktop LSD 03', kategori: 'Komputer / PC / AIO', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Development', nama: 'Monitor IPS LSD 01', kategori: 'Monitor', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Development', nama: 'Laptop Praktikum LSD 01', kategori: 'Laptop', tahun: 2024, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratory of System Development', nama: 'UPS Rack LSD 1500VA', kategori: 'UPS', tahun: 2021, kondisi: 'Belum Diperiksa', status: 'Aktif' },
  { ruangan: 'Laboratory of System Development', nama: 'PC Desktop LSD Lama', kategori: 'Komputer / PC / AIO', tahun: 2018, kondisi: 'Rusak Berat', status: 'Tidak Aktif' },

  // 3. Laboratorium Tata Kelola Infrastruktur TI (7 aset)
  { ruangan: 'Laboratorium Tata Kelola Infrastruktur TI', nama: 'PC Server Simulasi TKITI 01', kategori: 'Komputer / PC / AIO', tahun: 2024, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Tata Kelola Infrastruktur TI', nama: 'PC Workstation TKITI 02', kategori: 'Komputer / PC / AIO', tahun: 2022, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Tata Kelola Infrastruktur TI', nama: 'Router Mikrotik TKITI', kategori: 'Perangkat Jaringan', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Tata Kelola Infrastruktur TI', nama: 'UPS Server TKITI 2000VA', kategori: 'UPS', tahun: 2022, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Tata Kelola Infrastruktur TI', nama: 'Monitor Admin TKITI', kategori: 'Monitor', tahun: 2022, kondisi: 'Belum Diperiksa', status: 'Aktif' },
  { ruangan: 'Laboratorium Tata Kelola Infrastruktur TI', nama: 'Scanner Dokumen Audit TKITI', kategori: 'Scanner', tahun: 2021, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Tata Kelola Infrastruktur TI', nama: 'Printer Laser TKITI 01', kategori: 'Printer', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },

  // 4. Laboratorium Rekayasa Data dan Business Intelligence (6 aset)
  { ruangan: 'Laboratorium Rekayasa Data dan Business Intelligence', nama: 'PC Analitik RDBI 01', kategori: 'Komputer / PC / AIO', tahun: 2024, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Rekayasa Data dan Business Intelligence', nama: 'PC Analitik RDBI 02', kategori: 'Komputer / PC / AIO', tahun: 2024, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Rekayasa Data dan Business Intelligence', nama: 'Monitor Ultrawide RDBI 01', kategori: 'Monitor', tahun: 2024, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Rekayasa Data dan Business Intelligence', nama: 'Laptop Riset RDBI 01', kategori: 'Laptop', tahun: 2023, kondisi: 'Rusak Ringan', status: 'Aktif' },
  { ruangan: 'Laboratorium Rekayasa Data dan Business Intelligence', nama: 'Proyektor RDBI', kategori: 'Proyektor / TV', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Rekayasa Data dan Business Intelligence', nama: 'UPS Workstation RDBI 1000VA', kategori: 'UPS', tahun: 2020, kondisi: 'Belum Diperiksa', status: 'Tidak Aktif' },

  // 5. Ruang Dosen Sistem Informasi (4 aset)
  { ruangan: 'Ruang Dosen Sistem Informasi', nama: 'Printer Laserjet Ruang Dosen', kategori: 'Printer', tahun: 2021, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Ruang Dosen Sistem Informasi', nama: 'Scanner Arsip Ruang Dosen', kategori: 'Scanner', tahun: 2020, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Ruang Dosen Sistem Informasi', nama: 'Laptop Inventaris Dosen 01', kategori: 'Laptop', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Ruang Dosen Sistem Informasi', nama: 'PC Administrasi Ruang Dosen', kategori: 'Komputer / PC / AIO', tahun: 2024, kondisi: 'Baik', status: 'Aktif' },

  // 6. Laboratorium Data Science (5 aset)
  { ruangan: 'Laboratorium Data Science', nama: 'PC Komputasi Data Science 01', kategori: 'Komputer / PC / AIO', tahun: 2025, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Data Science', nama: 'PC Komputasi Data Science 02', kategori: 'Komputer / PC / AIO', tahun: 2025, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Data Science', nama: 'Monitor 27 Inch Data Science 01', kategori: 'Monitor', tahun: 2025, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Data Science', nama: 'Smart TV Presentasi Data Science', kategori: 'Proyektor / TV', tahun: 2024, kondisi: 'Belum Diperiksa', status: 'Aktif' },
  { ruangan: 'Laboratorium Data Science', nama: 'UPS Lab Data Science 2000VA', kategori: 'UPS', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },

  // 7. Laboratorium Komputer dan Jaringan (6 aset)
  { ruangan: 'Laboratorium Komputer dan Jaringan', nama: 'PC Praktikum Jarkom 01', kategori: 'Komputer / PC / AIO', tahun: 2021, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Komputer dan Jaringan', nama: 'PC Praktikum Jarkom 02', kategori: 'Komputer / PC / AIO', tahun: 2021, kondisi: 'Rusak Ringan', status: 'Aktif' },
  { ruangan: 'Laboratorium Komputer dan Jaringan', nama: 'Switch Manageable Jarkom 01', kategori: 'Perangkat Jaringan', tahun: 2022, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Komputer dan Jaringan', nama: 'Access Point WiFi Lab Jarkom', kategori: 'Perangkat Jaringan', tahun: 2019, kondisi: 'Rusak Berat', status: 'Tidak Aktif' },
  { ruangan: 'Laboratorium Komputer dan Jaringan', nama: 'Alat Crimping dan LAN Tester Set', kategori: 'Lainnya', tahun: 2023, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Laboratorium Komputer dan Jaringan', nama: 'Monitor Praktikum Jarkom 01', kategori: 'Monitor', tahun: 2022, kondisi: 'Baik', status: 'Aktif' },

  // 8. Ruang Seminar SI (2 aset - cocok dibiarkan tanpa laporan untuk demo hapus permanen)
  { ruangan: 'Ruang Seminar SI', nama: 'Proyektor Utama Ruang Seminar', kategori: 'Proyektor / TV', tahun: 2024, kondisi: 'Baik', status: 'Aktif' },
  { ruangan: 'Ruang Seminar SI', nama: 'Printer Administrasi Seminar', kategori: 'Printer', tahun: 2026, kondisi: 'Belum Diperiksa', status: 'Aktif' }
];

// Helper membuat objek Date beberapa hari yang lalu dari hari ini
function hariLalu(jumlahHari) {
  const tgl = new Date();
  tgl.setDate(tgl.getDate() - jumlahHari);
  return tgl;
}

// DATA SIMULASI: 24 laporan kerusakan dari 7 akun unit User demo (semua menunjuk aset ruangannya sendiri).
// Aset Ruang Seminar SI ('Proyektor Utama Ruang Seminar' dan 'Printer Administrasi Seminar')
// sengaja tidak diberi laporan agar demo Hapus permanen aset tetap dapat dilakukan.
const laporanSimulasi = [
  // Unit Laboratorium Tata Kelola Infrastruktur TI (5 laporan)
  {
    username: 'lab_tkiti',
    namaAset: 'PC Server Simulasi TKITI 01',
    hariLalu: 26,
    deskripsi: 'Server simulasi mengalami restart mendadak saat menjalankan layanan virtualisasi praktikum.',
    status: 'Selesai',
    is_deleted: 1
  },
  {
    username: 'lab_tkiti',
    namaAset: 'Monitor Admin TKITI',
    hariLalu: 22,
    deskripsi: 'Monitor tidak menampilkan gambar meski lampu indikator daya menyala normal.',
    status: 'Ditolak',
    is_deleted: 1
  },
  {
    username: 'lab_tkiti',
    namaAset: 'Router Mikrotik TKITI',
    hariLalu: 14,
    deskripsi: 'Port ether2 sering putus sambung ketika digunakan simulasi routing kelas praktikum.',
    status: 'Diproses',
    is_deleted: 0
  },
  {
    username: 'lab_tkiti',
    namaAset: 'Scanner Dokumen Audit TKITI',
    hariLalu: 4,
    deskripsi: 'Hasil pemindaian bergaris vertikal di bagian tengah halaman dan penarik kertas macet.',
    status: 'Menunggu',
    is_deleted: 0
  },
  {
    username: 'lab_tkiti',
    namaAset: 'PC Workstation TKITI 02',
    hariLalu: 1,
    deskripsi: 'Port USB bagian depan tidak mendeteksi perangkat flashdisk maupun papan ketik.',
    status: 'Menunggu',
    is_deleted: 0
  },

  // Unit Laboratorium Rekayasa Data dan Business Intelligence (5 laporan)
  {
    username: 'lab_rdbi',
    namaAset: 'Laptop Riset RDBI 01',
    hariLalu: 24,
    deskripsi: 'Baterai laptop cepat habis dan charger tidak mengisi daya secara stabil.',
    status: 'Selesai',
    is_deleted: 1
  },
  {
    username: 'lab_rdbi',
    namaAset: 'Laptop Riset RDBI 01',
    hariLalu: 9,
    deskripsi: 'Beberapa tombol keyboard di baris angka tidak merespons saat ditekan.',
    status: 'Diproses',
    is_deleted: 0
  },
  {
    username: 'lab_rdbi',
    namaAset: 'PC Analitik RDBI 01',
    hariLalu: 17,
    deskripsi: 'Kipas pendingin CPU berbunyi sangat keras saat beban komputasi tinggi.',
    status: 'Selesai',
    is_deleted: 0
  },
  {
    username: 'lab_rdbi',
    namaAset: 'PC Analitik RDBI 02',
    hariLalu: 3,
    deskripsi: 'Layar monitor sempat berkedip beberapa kali saat PC dinyalakan.',
    alasanBatal: 'Kabel daya sudah dikencangkan dan layar kembali normal.',
    status: 'Dibatalkan',
    is_deleted: 0
  },
  {
    username: 'lab_rdbi',
    namaAset: 'Monitor Ultrawide RDBI 01',
    hariLalu: 2,
    deskripsi: 'Layar berkedip saat kabel HDMI tersenggol di meja workstation.',
    status: 'Menunggu',
    is_deleted: 0
  },

  // Unit Laboratorium Komputer dan Jaringan (4 laporan)
  {
    username: 'lab_jarkom',
    namaAset: 'PC Praktikum Jarkom 02',
    hariLalu: 20,
    deskripsi: 'Kartu jaringan onboard tidak mendeteksi kabel LAN meski kabel sudah diganti.',
    status: 'Selesai',
    is_deleted: 0
  },
  {
    username: 'lab_jarkom',
    namaAset: 'Switch Manageable Jarkom 01',
    hariLalu: 15,
    deskripsi: 'Permintaan penambahan unit baru lewat form laporan kerusakan, bukan kerusakan perangkat.',
    status: 'Ditolak',
    is_deleted: 0
  },
  {
    username: 'lab_jarkom',
    namaAset: 'Alat Crimping dan LAN Tester Set',
    hariLalu: 7,
    deskripsi: 'Indikator LED pada LAN tester nomor 3 dan 6 mati sehingga pengecekan kabel UTP tidak akurat.',
    status: 'Diproses',
    is_deleted: 0
  },
  {
    username: 'lab_jarkom',
    namaAset: 'PC Praktikum Jarkom 01',
    hariLalu: 2,
    deskripsi: 'Koneksi LAN sering terputus secara acak saat praktikum jaringan berlangsung.',
    status: 'Diproses',
    is_deleted: 0
  },

  // Unit Laboratory of System Enterprise (3 laporan)
  {
    username: 'lab_lse',
    namaAset: 'PC Workstation LSE 03',
    hariLalu: 11,
    deskripsi: 'Casing CPU sering terasa panas berlebih saat sesi praktikum sistem enterprise.',
    status: 'Diproses',
    is_deleted: 0
  },
  {
    username: 'lab_lse',
    namaAset: 'Proyektor LCD LSE',
    hariLalu: 5,
    deskripsi: 'Tampilan proyektor berwarna agak kekuningan dan fokus lensa tidak stabil.',
    status: 'Menunggu',
    is_deleted: 0
  },
  {
    username: 'lab_lse',
    namaAset: 'Switch Gigabit LSE 24-Port',
    hariLalu: 18,
    deskripsi: 'Port 12 pada switch tidak menyalakan lampu link ketika dihubungkan ke patch panel.',
    status: 'Selesai',
    is_deleted: 0
  },

  // Unit Laboratory of System Development (3 laporan)
  {
    username: 'lab_lsd',
    namaAset: 'PC Desktop LSD 01',
    hariLalu: 8,
    deskripsi: 'Aplikasi IDE sering macet karena ruang SSD sistem hampir penuh dan perlu pengecekan.',
    status: 'Selesai',
    is_deleted: 0
  },
  {
    username: 'lab_lsd',
    namaAset: 'UPS Rack LSD 1500VA',
    hariLalu: 3,
    deskripsi: 'Alarm UPS berbunyi terus menerus setiap 30 detik menandakan baterai lemah.',
    status: 'Menunggu',
    is_deleted: 0
  },
  {
    username: 'lab_lsd',
    namaAset: 'Laptop Praktikum LSD 01',
    hariLalu: 6,
    deskripsi: 'Touchpad tidak merespons klik kiri dan kursor meloncat saat disentuh.',
    status: 'Diproses',
    is_deleted: 0
  },

  // Unit Laboratorium Data Science (2 laporan)
  {
    username: 'lab_datascience',
    namaAset: 'PC Komputasi Data Science 01',
    hariLalu: 4,
    deskripsi: 'Driver GPU tidak terbaca setelah pembaruan sistem sehingga proses komputasi melambat.',
    status: 'Diproses',
    is_deleted: 0
  },
  {
    username: 'lab_datascience',
    namaAset: 'Smart TV Presentasi Data Science',
    hariLalu: 1,
    deskripsi: 'Port HDMI 1 pada Smart TV tidak menampilkan sinyal dari laptop dosen.',
    status: 'Menunggu',
    is_deleted: 0
  },

  // Unit Ruang Dosen Sistem Informasi (2 laporan)
  {
    username: 'rng_dosen',
    namaAset: 'Printer Laserjet Ruang Dosen',
    hariLalu: 10,
    deskripsi: 'Hasil cetak dokumen tampak bergaris tipis dan toner perlu diganti.',
    status: 'Selesai',
    is_deleted: 0
  },
  {
    username: 'rng_dosen',
    namaAset: 'Scanner Arsip Ruang Dosen',
    hariLalu: 2,
    deskripsi: 'Scanner tidak terdeteksi melalui kabel USB di komputer administrasi.',
    status: 'Menunggu',
    is_deleted: 0
  }
];

async function jalankanSeed() {
  const koneksi = await pool.getConnection();

  try {
    console.log('Memulai proses seed data awal...');

    // 1. Seed tabel ruangan terlebih dahulu (insert dulu untuk dapat ID, lalu update kode_ruangan)
    for (const namaRuangan of daftarRuangan) {
      const [cekRuangan] = await koneksi.query(
        'SELECT id_ruangan FROM ruangan WHERE nama_ruangan = ?',
        [namaRuangan]
      );

      if (cekRuangan.length > 0) {
        console.log(`- Ruangan "${namaRuangan}" sudah ada, dilewati.`);
        continue;
      }

      await koneksi.beginTransaction();
      try {
        const [hasilInsert] = await koneksi.query(
          `INSERT INTO ruangan (kode_ruangan, nama_ruangan, status_ruangan)
           VALUES (NULL, ?, 'Aktif')`,
          [namaRuangan]
        );

        const idBaru = hasilInsert.insertId;
        const kodeRuangan = `RNG-${String(idBaru).padStart(3, '0')}`;

        await koneksi.query(
          'UPDATE ruangan SET kode_ruangan = ? WHERE id_ruangan = ?',
          [kodeRuangan, idBaru]
        );

        await koneksi.commit();
        console.log(`+ Ruangan "${namaRuangan}" ditambahkan dengan kode ${kodeRuangan}.`);
      } catch (err) {
        await koneksi.rollback();
        throw err;
      }
    }

    const [semuaRuangan] = await koneksi.query(
      'SELECT id_ruangan, nama_ruangan FROM ruangan'
    );
    const petaRuangan = new Map(semuaRuangan.map((r) => [r.nama_ruangan, r.id_ruangan]));

    // 2. Seed tabel users (User ditautkan ke id_ruangan unitnya masing-masing)
    for (const akun of akunSimulasi) {
      const idRuanganTarget = akun.ruangan ? (petaRuangan.get(akun.ruangan) || null) : null;
      const [cekUser] = await koneksi.query(
        'SELECT id_user, id_ruangan FROM users WHERE username = ?',
        [akun.username]
      );

      if (cekUser.length > 0) {
        if (akun.role === 'User' && !cekUser[0].id_ruangan && idRuanganTarget) {
          await koneksi.query(
            'UPDATE users SET id_ruangan = ? WHERE id_user = ?',
            [idRuanganTarget, cekUser[0].id_user]
          );
          console.log(`~ Akun "${akun.username}" ditautkan ke id_ruangan ${idRuanganTarget}.`);
        } else {
          console.log(`- Akun "${akun.username}" sudah ada, dilewati.`);
        }
        continue;
      }

      const passwordHash = await bcrypt.hash(akun.password_plain, SALT_ROUNDS);
      await koneksi.query(
        `INSERT INTO users (nama_unit, id_ruangan, username, password_hash, role, status_akun)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [akun.nama_unit, idRuanganTarget, akun.username, passwordHash, akun.role, akun.status_akun]
      );
      console.log(`+ Akun simulasi "${akun.username}" (${akun.role}) berhasil ditambahkan.`);
    }

    // 3. Seed tabel aset (40 data simulasi)

    for (const item of asetSimulasi) {
      const idRuangan = petaRuangan.get(item.ruangan);
      if (!idRuangan) {
        console.log(`! Ruangan "${item.ruangan}" tidak ditemukan, aset "${item.nama}" dilewati.`);
        continue;
      }

      const [cekAset] = await koneksi.query(
        'SELECT id_aset FROM aset WHERE nama_aset = ? AND id_ruangan = ? LIMIT 1',
        [item.nama, idRuangan]
      );

      if (cekAset.length > 0) {
        console.log(`- Aset "${item.nama}" sudah ada, dilewati.`);
        continue;
      }

      await koneksi.beginTransaction();
      try {
        const [hasilInsert] = await koneksi.query(
          `INSERT INTO aset (kode_aset, nama_aset, kategori, id_ruangan, tahun_perolehan, kondisi, status_aset)
           VALUES (NULL, ?, ?, ?, ?, ?, ?)`,
          [item.nama, item.kategori, idRuangan, item.tahun, item.kondisi, item.status]
        );

        const idBaru = hasilInsert.insertId;
        const kodeAset = `AST-${String(idBaru).padStart(4, '0')}`;

        await koneksi.query(
          'UPDATE aset SET kode_aset = ? WHERE id_aset = ?',
          [kodeAset, idBaru]
        );

        await koneksi.commit();
        console.log(`+ Aset simulasi "${item.nama}" ditambahkan dengan kode ${kodeAset}.`);
      } catch (err) {
        await koneksi.rollback();
        throw err;
      }
    }

    // 4. Seed tabel laporan_kerusakan (diurutkan dari tanggal terlama agar kode LAP-001..LAP-024 urut kronologis)
    const [semuaUser] = await koneksi.query('SELECT id_user, username FROM users');
    const petaUser = new Map(semuaUser.map((u) => [u.username, u.id_user]));

    const [semuaAset] = await koneksi.query('SELECT id_aset, nama_aset FROM aset');
    const petaAset = new Map(semuaAset.map((a) => [a.nama_aset, a.id_aset]));

    const laporanUrutKronologis = [...laporanSimulasi].sort((a, b) => b.hariLalu - a.hariLalu);

    for (const lap of laporanUrutKronologis) {
      const idUser = petaUser.get(lap.username);
      const idAset = petaAset.get(lap.namaAset);

      if (!idUser || !idAset) {
        console.log(`! User "${lap.username}" atau aset "${lap.namaAset}" tidak ditemukan, laporan dilewati.`);
        continue;
      }

      const [cekLaporan] = await koneksi.query(
        `SELECT id_laporan, alasan_batal FROM laporan_kerusakan
         WHERE id_aset = ? AND id_user = ?
           AND (deskripsi_kerusakan = ? OR (status_laporan = 'Dibatalkan' AND deskripsi_kerusakan = 'Layar sempat berkedip saat dinyalakan, namun kembali normal setelah kabel daya dikencangkan.'))
         LIMIT 1`,
        [idAset, idUser, lap.deskripsi]
      );

      if (cekLaporan.length > 0) {
        if (lap.alasanBatal && !cekLaporan[0].alasan_batal) {
          await koneksi.query(
            'UPDATE laporan_kerusakan SET deskripsi_kerusakan = ?, alasan_batal = ? WHERE id_laporan = ?',
            [lap.deskripsi, lap.alasanBatal, cekLaporan[0].id_laporan]
          );
          console.log(`~ Alasan pembatalan simulasi untuk "${lap.namaAset}" diperbarui.`);
        } else {
          console.log(`- Laporan untuk "${lap.namaAset}" oleh "${lap.username}" sudah ada, dilewati.`);
        }
        continue;
      }

      await koneksi.beginTransaction();
      try {
        const tanggalLaporan = hariLalu(lap.hariLalu);
        const [hasilInsert] = await koneksi.query(
          `INSERT INTO laporan_kerusakan (kode_laporan, id_aset, id_user, tanggal_laporan, deskripsi_kerusakan, alasan_batal, status_laporan, is_deleted)
           VALUES (NULL, ?, ?, ?, ?, ?, ?, ?)`,
          [idAset, idUser, tanggalLaporan, lap.deskripsi, lap.alasanBatal || null, lap.status, lap.is_deleted]
        );

        const idBaru = hasilInsert.insertId;
        const kodeLaporan = `LAP-${String(idBaru).padStart(3, '0')}`;

        await koneksi.query(
          'UPDATE laporan_kerusakan SET kode_laporan = ? WHERE id_laporan = ?',
          [kodeLaporan, idBaru]
        );

        await koneksi.commit();
        console.log(`+ Laporan simulasi ${kodeLaporan} (${lap.status}, arsip=${lap.is_deleted}) ditambahkan.`);
      } catch (err) {
        await koneksi.rollback();
        throw err;
      }
    }

    console.log('Proses seed selesai.');
  } catch (err) {
    console.error('Gagal menjalankan seed:', err.message);
    process.exitCode = 1;
  } finally {
    koneksi.release();
    await pool.end();
  }
}

jalankanSeed();
