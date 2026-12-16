const { KONDISI_ASET, STATUS_LAPORAN } = require('../config/constants');
const laporanModel = require('../models/laporanModel');

// Mengubah hasil GROUP BY menjadi objek map dengan nilai default 0 untuk semua pilihan tetap
function mapJumlahByKey(rows, keyField, daftarKey) {
  const hasil = {};
  daftarKey.forEach((k) => {
    hasil[k] = 0;
  });
  rows.forEach((row) => {
    if (Object.prototype.hasOwnProperty.call(hasil, row[keyField])) {
      hasil[row[keyField]] = Number(row.jumlah) || 0;
    }
  });
  return hasil;
}

// Mengarahkan /dashboard ke halaman dashboard sesuai role pengguna
function redirectByRole(req, res) {
  if (req.session.user.role === 'Admin') {
    return res.redirect('/dashboard/admin');
  }
  return res.redirect('/dashboard/user');
}

// Dashboard Admin dengan data nyata dari database
async function showAdminDashboard(req, res) {
  try {
    const rawStats = await laporanModel.getDashboardAdminStats();
    const ringkasanKondisi = mapJumlahByKey(rawStats.kondisiRows, 'kondisi', KONDISI_ASET);
    const laporanPerStatus = mapJumlahByKey(rawStats.statusLaporanRows, 'status_laporan', STATUS_LAPORAN);

    return res.render('layouts/main', {
      title: 'Dashboard Admin',
      activeMenu: 'dashboard',
      contentView: '../dashboard/admin',
      stats: {
        totalAset: rawStats.totalAset,
        totalRuangan: rawStats.totalRuangan,
        ringkasanKondisi,
        laporanPerStatus,
        laporanTerbaru: rawStats.laporanTerbaru
      },
      KONDISI_ASET,
      STATUS_LAPORAN
    });
  } catch (err) {
    console.error('Error memuat Dashboard Admin:', err);
    req.flash('error', 'Gagal memuat ringkasan data dashboard.');
    return res.render('layouts/main', {
      title: 'Dashboard Admin',
      activeMenu: 'dashboard',
      contentView: '../dashboard/admin',
      stats: {
        totalAset: 0,
        totalRuangan: 0,
        ringkasanKondisi: mapJumlahByKey([], 'kondisi', KONDISI_ASET),
        laporanPerStatus: mapJumlahByKey([], 'status_laporan', STATUS_LAPORAN),
        laporanTerbaru: []
      },
      KONDISI_ASET,
      STATUS_LAPORAN
    });
  }
}

// Dashboard User unit lab dengan data nyata (hanya laporan milik unitnya sendiri)
async function showUserDashboard(req, res) {
  try {
    const rawStats = await laporanModel.getDashboardUserStats(
      req.session.user.id_user,
      req.session.user.id_ruangan
    );
    const laporanPerStatus = mapJumlahByKey(rawStats.statusLaporanRows, 'status_laporan', STATUS_LAPORAN);

    return res.render('layouts/main', {
      title: 'Dashboard Unit Lab',
      activeMenu: 'dashboard',
      contentView: '../dashboard/user',
      stats: {
        totalAsetAktif: rawStats.totalAsetAktif,
        totalLaporanSaya: rawStats.totalLaporanSaya,
        laporanPerStatus,
        laporanTerbaru: rawStats.laporanTerbaru
      },
      STATUS_LAPORAN
    });
  } catch (err) {
    console.error('Error memuat Dashboard User:', err);
    req.flash('error', 'Gagal memuat ringkasan data dashboard.');
    return res.render('layouts/main', {
      title: 'Dashboard Unit Lab',
      activeMenu: 'dashboard',
      contentView: '../dashboard/user',
      stats: {
        totalAsetAktif: 0,
        totalLaporanSaya: 0,
        laporanPerStatus: mapJumlahByKey([], 'status_laporan', STATUS_LAPORAN),
        laporanTerbaru: []
      },
      STATUS_LAPORAN
    });
  }
}

module.exports = {
  redirectByRole,
  showAdminDashboard,
  showUserDashboard
};
