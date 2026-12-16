const { validationResult } = require('express-validator');
const ruanganModel = require('../models/ruanganModel');
const { kirimExcel, waktuEksporTeks } = require('../utils/excelExport');

const BATAS_PER_HALAMAN = 10;

// Helper kecil untuk memastikan parameter :id berupa bilangan bulat positif
function parseIdPositif(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Helper untuk menentukan tujuan redirect yang aman setelah aksi status
function tujuanRedirect(req, id) {
  if (req.body && req.body.redirect_to === 'detail') {
    return `/ruangan/${id}`;
  }
  return '/ruangan';
}

// Menampilkan daftar ruangan dengan pencarian dan pagination 10 data per halaman
async function index(req, res) {
  const keyword = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const halamanDiminta = Math.max(1, parseInt(req.query.page, 10) || 1);

  try {
    const totalData = await ruanganModel.countAll(keyword);
    const totalHalaman = Math.max(1, Math.ceil(totalData / BATAS_PER_HALAMAN));
    const halamanSekarang = Math.min(halamanDiminta, totalHalaman);
    const offset = (halamanSekarang - 1) * BATAS_PER_HALAMAN;

    const daftarRuangan = await ruanganModel.findAll({
      keyword,
      limit: BATAS_PER_HALAMAN,
      offset
    });

    return res.render('layouts/main', {
      title: req.session.user.role === 'Admin' ? 'Manajemen Ruangan' : 'Data Ruangan',
      activeMenu: 'ruangan',
      contentView: '../ruangan/index',
      daftarRuangan,
      keyword,
      pagination: {
        page: halamanSekarang,
        limit: BATAS_PER_HALAMAN,
        totalData,
        totalPages: totalHalaman
      }
    });
  } catch (err) {
    console.error('Error memuat daftar ruangan:', err);
    req.flash('error', 'Gagal memuat data ruangan. Silakan coba lagi.');
    return res.redirect('/dashboard');
  }
}

// Ekspor daftar ruangan ke Excel (.xlsx) mengikuti pencarian yang sedang dipakai, khusus Admin
async function exportExcel(req, res) {
  const keyword = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  try {
    const daftarRuangan = await ruanganModel.findAllForExport(keyword);

    return await kirimExcel(res, {
      namaFileDasar: 'data_ruangan',
      namaSheet: 'Data Ruangan',
      judul: 'Data Ruangan - Fakultas Teknologi Informasi Universitas Andalas',
      infoFilter: [
        `Filter: ${keyword ? `Pencarian "${keyword}"` : 'Semua data'}`,
        `Diekspor pada ${waktuEksporTeks()} oleh ${req.session.user.username} | Total: ${daftarRuangan.length} ruangan`
      ],
      dibuatOleh: req.session.user.username,
      kolom: [
        { header: 'No', key: 'no', width: 6, tipe: 'angka' },
        { header: 'Kode Ruangan', key: 'kode_ruangan', width: 15 },
        { header: 'Nama Ruangan', key: 'nama_ruangan', width: 42 },
        { header: 'Status', key: 'status_ruangan', width: 13 },
        { header: 'Jumlah Aset', key: 'jumlah_aset', width: 13, tipe: 'angka' },
        { header: 'Jumlah Aset Aktif', key: 'jumlah_aset_aktif', width: 16, tipe: 'angka' }
      ],
      baris: daftarRuangan.map((r, i) => ({ ...r, no: i + 1 }))
    });
  } catch (err) {
    console.error('Error ekspor Excel ruangan:', err);
    if (res.headersSent) {
      return res.end();
    }
    req.flash('error', 'Gagal membuat file Excel data ruangan. Silakan coba lagi.');
    return res.redirect('/ruangan');
  }
}

// Menampilkan detail satu ruangan beserta daftar aset di dalamnya
async function detail(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const ruangan = await ruanganModel.findById(id);
    if (!ruangan) {
      return res.status(404).render('errors/404', {
        title: 'Ruangan Tidak Ditemukan (404)'
      });
    }

    const daftarAset = await ruanganModel.findAsetByRuanganId(id);

    return res.render('layouts/main', {
      title: `Detail Ruangan ${ruangan.kode_ruangan}`,
      activeMenu: 'ruangan',
      contentView: '../ruangan/detail',
      ruangan,
      daftarAset
    });
  } catch (err) {
    console.error('Error memuat detail ruangan:', err);
    req.flash('error', 'Gagal memuat detail ruangan.');
    return res.redirect('/ruangan');
  }
}

// Menampilkan form tambah ruangan (memakai view form bersama)
function showTambah(req, res) {
  return res.render('layouts/main', {
    title: 'Tambah Ruangan',
    activeMenu: 'ruangan',
    contentView: '../ruangan/form',
    mode: 'tambah',
    ruangan: null,
    oldInput: { nama_ruangan: '' },
    errors: []
  });
}

// Memproses simpan ruangan baru
async function store(req, res) {
  const namaRuangan = req.body && typeof req.body.nama_ruangan === 'string'
    ? req.body.nama_ruangan.trim()
    : '';

  const hasilValidasi = validationResult(req);
  if (!hasilValidasi.isEmpty()) {
    return res.status(400).render('layouts/main', {
      title: 'Tambah Ruangan',
      activeMenu: 'ruangan',
      contentView: '../ruangan/form',
      mode: 'tambah',
      ruangan: null,
      oldInput: { nama_ruangan: namaRuangan },
      errors: hasilValidasi.array()
    });
  }

  try {
    const hasil = await ruanganModel.create(namaRuangan);
    req.flash('success', `Ruangan "${namaRuangan}" berhasil ditambahkan dengan kode ${hasil.kode_ruangan}.`);
    return res.redirect('/ruangan');
  } catch (err) {
    console.error('Error menambah ruangan:', err);
    // Jaga-jaga jika terjadi race condition duplikat nama di level MySQL
    const pesan = err.code === 'ER_DUP_ENTRY'
      ? 'Nama ruangan sudah terdaftar.'
      : 'Terjadi gangguan saat menyimpan ruangan baru.';

    return res.status(400).render('layouts/main', {
      title: 'Tambah Ruangan',
      activeMenu: 'ruangan',
      contentView: '../ruangan/form',
      mode: 'tambah',
      ruangan: null,
      oldInput: { nama_ruangan: namaRuangan },
      errors: [{ msg: pesan }]
    });
  }
}

// Menampilkan form edit ruangan (memakai view form bersama)
async function showEdit(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const ruangan = await ruanganModel.findById(id);
    if (!ruangan) {
      return res.status(404).render('errors/404', {
        title: 'Ruangan Tidak Ditemukan (404)'
      });
    }

    return res.render('layouts/main', {
      title: `Edit Ruangan ${ruangan.kode_ruangan}`,
      activeMenu: 'ruangan',
      contentView: '../ruangan/form',
      mode: 'edit',
      ruangan,
      oldInput: { nama_ruangan: ruangan.nama_ruangan },
      errors: []
    });
  } catch (err) {
    console.error('Error memuat form edit ruangan:', err);
    req.flash('error', 'Gagal membuka halaman edit ruangan.');
    return res.redirect('/ruangan');
  }
}

// Memproses perubahan nama ruangan (kode dan status tidak berubah di sini)
async function update(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const namaRuangan = req.body && typeof req.body.nama_ruangan === 'string'
    ? req.body.nama_ruangan.trim()
    : '';

  try {
    const ruangan = await ruanganModel.findById(id);
    if (!ruangan) {
      return res.status(404).render('errors/404', {
        title: 'Ruangan Tidak Ditemukan (404)'
      });
    }

    const hasilValidasi = validationResult(req);
    if (!hasilValidasi.isEmpty()) {
      return res.status(400).render('layouts/main', {
        title: `Edit Ruangan ${ruangan.kode_ruangan}`,
        activeMenu: 'ruangan',
        contentView: '../ruangan/form',
        mode: 'edit',
        ruangan,
        oldInput: { nama_ruangan: namaRuangan },
        errors: hasilValidasi.array()
      });
    }

    await ruanganModel.updateNama(id, namaRuangan);
    req.flash('success', `Data ruangan ${ruangan.kode_ruangan} berhasil diperbarui.`);
    return res.redirect('/ruangan');
  } catch (err) {
    console.error('Error mengubah ruangan:', err);
    const pesan = err.code === 'ER_DUP_ENTRY'
      ? 'Nama ruangan sudah terdaftar.'
      : 'Terjadi gangguan saat memperbarui data ruangan.';

    req.flash('error', pesan);
    return res.redirect(`/ruangan/${id}/edit`);
  }
}

// Menonaktifkan ruangan (hanya boleh jika tidak ada aset berstatus Aktif)
async function nonaktifkan(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const tujuan = tujuanRedirect(req, id);

  try {
    const ruangan = await ruanganModel.findById(id);
    if (!ruangan) {
      return res.status(404).render('errors/404', {
        title: 'Ruangan Tidak Ditemukan (404)'
      });
    }

    // Pengecekan wajib di backend: tolak jika masih ada aset Aktif
    const jumlahAsetAktif = await ruanganModel.countAsetAktif(id);
    if (jumlahAsetAktif > 0) {
      req.flash('error', 'Ruangan tidak dapat dinonaktifkan karena masih memiliki aset aktif');
      return res.redirect(tujuan);
    }

    if (ruangan.status_ruangan === 'Tidak Aktif') {
      req.flash('error', `Ruangan ${ruangan.kode_ruangan} sudah berstatus Tidak Aktif.`);
      return res.redirect(tujuan);
    }

    await ruanganModel.updateStatus(id, 'Tidak Aktif');
    req.flash('success', `Ruangan ${ruangan.kode_ruangan} (${ruangan.nama_ruangan}) berhasil dinonaktifkan.`);
    return res.redirect(tujuan);
  } catch (err) {
    console.error('Error menonaktifkan ruangan:', err);
    req.flash('error', 'Terjadi gangguan saat menonaktifkan ruangan.');
    return res.redirect(tujuan);
  }
}

// Mengaktifkan kembali ruangan
async function aktifkan(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const tujuan = tujuanRedirect(req, id);

  try {
    const ruangan = await ruanganModel.findById(id);
    if (!ruangan) {
      return res.status(404).render('errors/404', {
        title: 'Ruangan Tidak Ditemukan (404)'
      });
    }

    if (ruangan.status_ruangan === 'Aktif') {
      req.flash('success', `Ruangan ${ruangan.kode_ruangan} sudah berstatus Aktif.`);
      return res.redirect(tujuan);
    }

    await ruanganModel.updateStatus(id, 'Aktif');
    req.flash('success', `Ruangan ${ruangan.kode_ruangan} (${ruangan.nama_ruangan}) berhasil diaktifkan kembali.`);
    return res.redirect(tujuan);
  } catch (err) {
    console.error('Error mengaktifkan ruangan:', err);
    req.flash('error', 'Terjadi gangguan saat mengaktifkan ruangan.');
    return res.redirect(tujuan);
  }
}

// Menghapus ruangan secara permanen (hanya boleh jika tidak ada aset sama sekali)
async function hapus(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const ruangan = await ruanganModel.findById(id);
    if (!ruangan) {
      return res.status(404).render('errors/404', {
        title: 'Ruangan Tidak Ditemukan (404)'
      });
    }

    // Pengecekan wajib di backend: tolak jika ada aset (aktif maupun nonaktif) atau masih tertaut akun User
    const [jumlahSemuaAset, jumlahUserTerkait] = await Promise.all([
      ruanganModel.countSemuaAset(id),
      ruanganModel.countUsersByRuangan(id)
    ]);
    if (jumlahSemuaAset > 0) {
      req.flash('error', 'Ruangan tidak dapat dihapus karena masih memiliki aset');
      return res.redirect('/ruangan');
    }
    if (jumlahUserTerkait > 0) {
      req.flash('error', 'Ruangan tidak dapat dihapus karena masih tertaut pada akun User');
      return res.redirect('/ruangan');
    }

    await ruanganModel.deleteById(id);
    req.flash('success', `Ruangan ${ruangan.kode_ruangan} (${ruangan.nama_ruangan}) berhasil dihapus permanen.`);
    return res.redirect('/ruangan');
  } catch (err) {
    console.error('Error menghapus ruangan:', err);
    // Pengaman lapis kedua jika foreign key ON DELETE RESTRICT menolak penghapusan
    const pesan = err.code === 'ER_ROW_IS_REFERENCED_2'
      ? 'Ruangan tidak dapat dihapus karena masih dirujuk oleh aset atau akun User'
      : 'Terjadi gangguan saat menghapus ruangan.';
    req.flash('error', pesan);
    return res.redirect('/ruangan');
  }
}

module.exports = {
  index,
  exportExcel,
  detail,
  showTambah,
  store,
  showEdit,
  update,
  nonaktifkan,
  aktifkan,
  hapus
};