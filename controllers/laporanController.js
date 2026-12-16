const { validationResult } = require('express-validator');
const {
  KATEGORI_ASET,
  STATUS_LAPORAN,
  TRANSISI_STATUS_LAPORAN,
  STATUS_LAPORAN_BOLEH_ARSIP
} = require('../config/constants');
const laporanModel = require('../models/laporanModel');
const { kirimExcel, waktuEksporTeks } = require('../utils/excelExport');

const BATAS_PER_HALAMAN = 10;

function parseIdPositif(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function tujuanRedirectAksi(req, id) {
  if (req.body && req.body.redirect_to === 'detail') {
    return `/laporan/${id}`;
  }
  return req.session && req.session.user && req.session.user.role === 'Admin'
    ? '/laporan'
    : '/laporan/saya';
}

// Daftar semua laporan untuk Admin (mendukung pencarian, filter status, filter pelapor, dan arsip)
async function indexAdmin(req, res) {
  const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const rawPelapor = typeof req.query.pelapor === 'string' ? req.query.pelapor.trim() : '';
  const tampilArsip = req.query.arsip === '1';

  const filters = {
    q: rawQ,
    status: STATUS_LAPORAN.includes(rawStatus) ? rawStatus : '',
    idUser: parseIdPositif(rawPelapor) ? String(parseIdPositif(rawPelapor)) : '',
    arsip: tampilArsip
  };

  const halamanDiminta = Math.max(1, parseInt(req.query.page, 10) || 1);

  try {
    const [totalData, daftarPelapor] = await Promise.all([
      laporanModel.countAll(filters),
      laporanModel.findAllPelapor()
    ]);

    const totalHalaman = Math.max(1, Math.ceil(totalData / BATAS_PER_HALAMAN));
    const halamanSekarang = Math.min(halamanDiminta, totalHalaman);
    const offset = (halamanSekarang - 1) * BATAS_PER_HALAMAN;

    const daftarLaporan = await laporanModel.findAll({
      filters,
      limit: BATAS_PER_HALAMAN,
      offset
    });

    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.status) params.set('status', filters.status);
    if (filters.idUser) params.set('pelapor', filters.idUser);
    if (filters.arsip) params.set('arsip', '1');
    const filterQuery = params.toString() ? `&${params.toString()}` : '';

    return res.render('layouts/main', {
      title: 'Manajemen Laporan Kerusakan',
      activeMenu: 'laporan',
      contentView: '../laporan/index',
      isAdminView: true,
      daftarLaporan,
      daftarPelapor,
      STATUS_LAPORAN,
      TRANSISI_STATUS_LAPORAN,
      STATUS_LAPORAN_BOLEH_ARSIP,
      filters,
      filterQuery,
      pagination: {
        page: halamanSekarang,
        limit: BATAS_PER_HALAMAN,
        totalData,
        totalPages: totalHalaman
      }
    });
  } catch (err) {
    console.error('Error memuat daftar laporan Admin:', err);
    req.flash('error', 'Gagal memuat daftar laporan kerusakan.');
    return res.redirect('/dashboard');
  }
}

// Ekspor laporan kerusakan ke Excel (.xlsx) mengikuti filter yang sedang dipakai, khusus Admin
async function exportExcel(req, res) {
  const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const rawPelapor = typeof req.query.pelapor === 'string' ? req.query.pelapor.trim() : '';

  const filters = {
    q: rawQ,
    status: STATUS_LAPORAN.includes(rawStatus) ? rawStatus : '',
    idUser: parseIdPositif(rawPelapor) ? String(parseIdPositif(rawPelapor)) : '',
    arsip: req.query.arsip === '1'
  };

  try {
    const daftarLaporan = await laporanModel.findAllForExport(filters);

    const keterangan = [];
    if (filters.q) keterangan.push(`Pencarian: "${filters.q}"`);
    if (filters.status) keterangan.push(`Status: ${filters.status}`);
    if (filters.idUser) {
      const daftarPelapor = await laporanModel.findAllPelapor();
      const pelapor = daftarPelapor.find((u) => String(u.id_user) === filters.idUser);
      keterangan.push(`Pelapor: ${pelapor ? (pelapor.nama_unit || pelapor.username) : filters.idUser}`);
    }
    keterangan.push(filters.arsip ? 'Data: laporan arsip' : 'Data: laporan aktif (tidak diarsipkan)');

    return await kirimExcel(res, {
      namaFileDasar: filters.arsip ? 'laporan_kerusakan_arsip' : 'laporan_kerusakan',
      namaSheet: 'Laporan Kerusakan',
      judul: 'Laporan Kerusakan Aset TI - Fakultas Teknologi Informasi Universitas Andalas',
      infoFilter: [
        `Filter: ${keterangan.join('; ')}`,
        `Diekspor pada ${waktuEksporTeks()} oleh ${req.session.user.username} | Total: ${daftarLaporan.length} laporan`
      ],
      dibuatOleh: req.session.user.username,
      kolom: [
        { header: 'No', key: 'no', width: 6, tipe: 'angka' },
        { header: 'Kode Laporan', key: 'kode_laporan', width: 14 },
        { header: 'Tanggal Laporan', key: 'tanggal_laporan', width: 18, tipe: 'tanggal' },
        { header: 'Kode Aset', key: 'kode_aset', width: 12 },
        { header: 'Nama Aset', key: 'nama_aset', width: 30 },
        { header: 'Kode Ruangan', key: 'kode_ruangan', width: 14 },
        { header: 'Nama Ruangan', key: 'nama_ruangan', width: 30 },
        { header: 'Unit Pelapor', key: 'unit_pelapor', width: 36 },
        { header: 'Username', key: 'username', width: 16 },
        { header: 'Deskripsi Kerusakan', key: 'deskripsi_kerusakan', width: 55, wrap: true },
        { header: 'Status', key: 'status_laporan', width: 12 },
        { header: 'Alasan Pembatalan', key: 'alasan_batal', width: 42, wrap: true },
        { header: 'Diarsipkan', key: 'diarsipkan', width: 12, align: 'center' }
      ],
      baris: daftarLaporan.map((l, i) => ({
        ...l,
        no: i + 1,
        unit_pelapor: l.nama_unit || l.username,
        alasan_batal: l.alasan_batal || '-',
        diarsipkan: l.is_deleted === 1 ? 'Ya' : 'Tidak'
      }))
    });
  } catch (err) {
    console.error('Error ekspor Excel laporan:', err);
    if (res.headersSent) {
      return res.end();
    }
    req.flash('error', 'Gagal membuat file Excel laporan kerusakan. Silakan coba lagi.');
    return res.redirect('/laporan');
  }
}

// Daftar laporan milik unit User sendiri (tidak termasuk yang diarsipkan)
async function indexUser(req, res) {
  const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : '';

  const filters = {
    q: rawQ,
    status: STATUS_LAPORAN.includes(rawStatus) ? rawStatus : '',
    idUser: req.session.user.id_user,
    idRuanganAset: req.session.user.id_ruangan || -1,
    arsip: false
  };

  const halamanDiminta = Math.max(1, parseInt(req.query.page, 10) || 1);

  try {
    const totalData = await laporanModel.countAll(filters);
    const totalHalaman = Math.max(1, Math.ceil(totalData / BATAS_PER_HALAMAN));
    const halamanSekarang = Math.min(halamanDiminta, totalHalaman);
    const offset = (halamanSekarang - 1) * BATAS_PER_HALAMAN;

    const daftarLaporan = await laporanModel.findAll({
      filters,
      limit: BATAS_PER_HALAMAN,
      offset
    });

    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.status) params.set('status', filters.status);
    const filterQuery = params.toString() ? `&${params.toString()}` : '';

    return res.render('layouts/main', {
      title: 'Laporan Kerusakan Saya',
      activeMenu: 'laporan-saya',
      contentView: '../laporan/index',
      isAdminView: false,
      daftarLaporan,
      daftarPelapor: [],
      STATUS_LAPORAN,
      TRANSISI_STATUS_LAPORAN,
      STATUS_LAPORAN_BOLEH_ARSIP,
      filters,
      filterQuery,
      pagination: {
        page: halamanSekarang,
        limit: BATAS_PER_HALAMAN,
        totalData,
        totalPages: totalHalaman
      }
    });
  } catch (err) {
    console.error('Error memuat laporan User:', err);
    req.flash('error', 'Gagal memuat laporan kerusakan Anda.');
    return res.redirect('/dashboard');
  }
}

// Menampilkan form buat laporan baru (untuk User dan Admin)
async function showBuat(req, res) {
  const isAdmin = req.session.user.role === 'Admin';
  const filterRuangan = isAdmin ? null : (req.session.user.id_ruangan || -1);
  try {
    const daftarAset = await laporanModel.findActiveAset(filterRuangan);

    return res.render('layouts/main', {
      title: 'Buat Laporan Kerusakan',
      activeMenu: isAdmin ? 'laporan' : 'laporan-buat',
      contentView: '../laporan/buat',
      daftarAset,
      KATEGORI_ASET,
      oldInput: {
        id_aset: '',
        deskripsi_kerusakan: ''
      },
      errors: []
    });
  } catch (err) {
    console.error('Error membuka form buat laporan:', err);
    req.flash('error', 'Gagal membuka form buat laporan kerusakan.');
    return res.redirect(isAdmin ? '/laporan' : '/laporan/saya');
  }
}

// Memproses kirim laporan baru (pelapor diambil dari session, bukan input form)
async function store(req, res) {
  const isAdmin = req.session.user.role === 'Admin';
  const idAset = req.body && req.body.id_aset ? String(req.body.id_aset).trim() : '';
  const deskripsi = req.body && typeof req.body.deskripsi_kerusakan === 'string'
    ? req.body.deskripsi_kerusakan.trim()
    : '';

  const hasilValidasi = validationResult(req);
  if (!hasilValidasi.isEmpty()) {
    const filterRuangan = isAdmin ? null : (req.session.user.id_ruangan || -1);
    try {
      const daftarAset = await laporanModel.findActiveAset(filterRuangan);
      return res.status(400).render('layouts/main', {
        title: 'Buat Laporan Kerusakan',
        activeMenu: isAdmin ? 'laporan' : 'laporan-buat',
        contentView: '../laporan/buat',
        daftarAset,
        KATEGORI_ASET,
        oldInput: {
          id_aset: idAset,
          deskripsi_kerusakan: deskripsi
        },
        errors: hasilValidasi.array()
      });
    } catch (err) {
      console.error('Error memuat aset saat validasi laporan:', err);
      req.flash('error', 'Terjadi gangguan pada server.');
      return res.redirect(isAdmin ? '/laporan' : '/laporan/saya');
    }
  }

  try {
    const hasil = await laporanModel.create({
      id_aset: Number(idAset),
      id_user: req.session.user.id_user, // Pelapor wajib dari session login
      deskripsi_kerusakan: deskripsi
    });

    req.flash('success', `Laporan kerusakan berhasil dikirim dengan kode ${hasil.kode_laporan}.`);
    return res.redirect(isAdmin ? '/laporan' : '/laporan/saya');
  } catch (err) {
    console.error('Error menyimpan laporan baru:', err);
    req.flash('error', 'Terjadi gangguan saat menyimpan laporan kerusakan.');
    return res.redirect('/laporan/buat');
  }
}

// Menampilkan detail satu laporan (User hanya boleh lihat laporan miliknya sendiri)
async function detail(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const laporan = await laporanModel.findById(id);
    if (!laporan) {
      return res.status(404).render('errors/404', {
        title: 'Laporan Tidak Ditemukan (404)'
      });
    }

    // Pemeriksaan kepemilikan dan kesesuaian ruangan di backend untuk role User
    if (
      req.session.user.role === 'User' &&
      (laporan.id_user !== req.session.user.id_user || laporan.id_ruangan !== req.session.user.id_ruangan)
    ) {
      return res.status(403).render('errors/403', {
        title: 'Akses Ditolak (403)'
      });
    }

    return res.render('layouts/main', {
      title: `Detail Laporan ${laporan.kode_laporan}`,
      activeMenu: req.session.user.role === 'Admin' ? 'laporan' : 'laporan-saya',
      contentView: '../laporan/detail',
      laporan,
      TRANSISI_STATUS_LAPORAN,
      STATUS_LAPORAN_BOLEH_ARSIP
    });
  } catch (err) {
    console.error('Error memuat detail laporan:', err);
    req.flash('error', 'Gagal memuat detail laporan.');
    return res.redirect(req.session.user.role === 'Admin' ? '/laporan' : '/laporan/saya');
  }
}

// Mengubah status laporan (Admin saja, mengecek transisi sah & update atomik dengan status lama di WHERE)
async function ubahStatus(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const statusBaru = req.body && typeof req.body.status_baru === 'string'
    ? req.body.status_baru.trim()
    : '';
  const tujuan = tujuanRedirectAksi(req, id);

  try {
    const laporan = await laporanModel.findById(id);
    if (!laporan) {
      return res.status(404).render('errors/404', {
        title: 'Laporan Tidak Ditemukan (404)'
      });
    }

    if (laporan.is_deleted === 1) {
      req.flash('error', 'Laporan yang sudah diarsipkan tidak dapat diubah statusnya.');
      return res.redirect(tujuan);
    }

    const daftarTujuanSah = TRANSISI_STATUS_LAPORAN[laporan.status_laporan] || [];
    if (!daftarTujuanSah.includes(statusBaru)) {
      req.flash(
        'error',
        `Status laporan tidak dapat diubah dari ${laporan.status_laporan} ke ${statusBaru || 'status tidak dikenal'}.`
      );
      return res.redirect(tujuan);
    }

    // Update atomik menyertakan status lama di WHERE untuk mencegah race condition
    const berhasil = await laporanModel.updateStatusAtomik(id, laporan.status_laporan, statusBaru);
    if (!berhasil) {
      req.flash('error', 'Status laporan gagal diubah karena sudah berubah sebelumnya. Silakan muat ulang halaman.');
      return res.redirect(tujuan);
    }

    req.flash('success', `Status laporan ${laporan.kode_laporan} berhasil diubah menjadi ${statusBaru}.`);
    return res.redirect(tujuan);
  } catch (err) {
    console.error('Error mengubah status laporan:', err);
    req.flash('error', 'Terjadi gangguan saat mengubah status laporan.');
    return res.redirect(tujuan);
  }
}

// Mengarsipkan laporan (soft delete is_deleted = 1, hanya untuk Selesai atau Ditolak)
async function arsipkan(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const tujuan = tujuanRedirectAksi(req, id);

  try {
    const laporan = await laporanModel.findById(id);
    if (!laporan) {
      return res.status(404).render('errors/404', {
        title: 'Laporan Tidak Ditemukan (404)'
      });
    }

    if (laporan.is_deleted === 1) {
      req.flash('error', `Laporan ${laporan.kode_laporan} sudah diarsipkan sebelumnya.`);
      return res.redirect(tujuan);
    }

    if (!STATUS_LAPORAN_BOLEH_ARSIP.includes(laporan.status_laporan)) {
      req.flash('error', 'Hanya laporan berstatus Selesai, Ditolak, atau Dibatalkan yang dapat diarsipkan.');
      return res.redirect(tujuan);
    }

    const berhasil = await laporanModel.arsipkan(id);
    if (!berhasil) {
      req.flash('error', 'Laporan gagal diarsipkan karena status sudah berubah atau sudah diarsipkan.');
      return res.redirect(tujuan);
    }

    req.flash('success', `Laporan ${laporan.kode_laporan} berhasil diarsipkan.`);
    return res.redirect(tujuan);
  } catch (err) {
    console.error('Error mengarsipkan laporan:', err);
    req.flash('error', 'Terjadi gangguan saat mengarsipkan laporan.');
    return res.redirect(tujuan);
  }
}

// Membatalkan laporan oleh User pemiliknya (hanya boleh saat status masih Menunggu)
async function batalkan(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const tujuan = tujuanRedirectAksi(req, id);

  try {
    const laporan = await laporanModel.findById(id);
    if (!laporan) {
      return res.status(404).render('errors/404', {
        title: 'Laporan Tidak Ditemukan (404)'
      });
    }

    // Pastikan laporan milik user tersebut dan berasal dari ruangannya sendiri
    if (
      laporan.id_user !== req.session.user.id_user ||
      laporan.id_ruangan !== req.session.user.id_ruangan
    ) {
      return res.status(403).render('errors/403', {
        title: 'Akses Ditolak (403)'
      });
    }

    if (laporan.is_deleted === 1 || laporan.status_laporan !== 'Menunggu') {
      req.flash('error', 'Laporan hanya dapat dibatalkan selama masih berstatus Menunggu.');
      return res.redirect(tujuan);
    }

    const errors = validationResult(req);
    const alasanBatal = typeof req.body?.alasan_batal === 'string' ? req.body.alasan_batal.trim() : '';
    if (!errors.isEmpty()) {
      req.flash('error', errors.array()[0].msg);
      return res.redirect(tujuan);
    }
    if (!alasanBatal) {
      req.flash('error', 'Alasan pembatalan wajib diisi.');
      return res.redirect(tujuan);
    }
    if (alasanBatal.length < 5 || alasanBatal.length > 500) {
      req.flash('error', 'Alasan pembatalan harus antara 5 sampai 500 karakter.');
      return res.redirect(tujuan);
    }

    const berhasil = await laporanModel.batalkanOlehUser(
      id,
      req.session.user.id_user,
      req.session.user.id_ruangan,
      alasanBatal
    );
    if (!berhasil) {
      req.flash('error', 'Laporan gagal dibatalkan karena statusnya sudah berubah. Silakan muat ulang halaman.');
      return res.redirect(tujuan);
    }

    req.flash('success', `Laporan ${laporan.kode_laporan} berhasil dibatalkan.`);
    return res.redirect(tujuan);
  } catch (err) {
    console.error('Error membatalkan laporan:', err);
    req.flash('error', 'Terjadi gangguan saat membatalkan laporan.');
    return res.redirect(tujuan);
  }
}

module.exports = {
  indexAdmin,
  exportExcel,
  indexUser,
  showBuat,
  store,
  detail,
  ubahStatus,
  arsipkan,
  batalkan
};