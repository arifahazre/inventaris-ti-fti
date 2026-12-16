const pool = require('../config/database');

// Menyusun klausa WHERE dan parameter terpisah untuk filter dinamis laporan
function buildWhereClause(filters = {}) {
  const kondisiList = [];
  const params = [];

  // Default hanya tampilkan yang belum diarsipkan (is_deleted = 0), kecuali Admin minta arsip (1)
  if (filters.arsip === true) {
    kondisiList.push('l.is_deleted = 1');
  } else {
    kondisiList.push('l.is_deleted = 0');
  }

  if (filters.idUser) {
    kondisiList.push('l.id_user = ?');
    params.push(Number(filters.idUser));
  }

  if (filters.idRuanganAset) {
    kondisiList.push('a.id_ruangan = ?');
    params.push(Number(filters.idRuanganAset));
  }

  if (filters.q) {
    kondisiList.push('(l.kode_laporan LIKE ? OR a.kode_aset LIKE ? OR a.nama_aset LIKE ?)');
    const pola = `%${filters.q}%`;
    params.push(pola, pola, pola);
  }

  if (filters.status) {
    kondisiList.push('l.status_laporan = ?');
    params.push(filters.status);
  }

  const whereSql = kondisiList.length > 0 ? `WHERE ${kondisiList.join(' AND ')}` : '';
  return { whereSql, params };
}

// Menghitung total laporan sesuai filter untuk pagination
async function countAll(filters = {}) {
  const { whereSql, params } = buildWhereClause(filters);
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM laporan_kerusakan l
     INNER JOIN aset a ON a.id_aset = l.id_aset
     ${whereSql}`,
    params
  );
  return Number(rows[0].total) || 0;
}

// Mengambil daftar laporan lengkap dengan info aset, ruangan, dan pelapor
async function findAll({ filters = {}, limit = 10, offset = 0 }) {
  const { whereSql, params } = buildWhereClause(filters);
  const queryParams = [...params, Number(limit), Number(offset)];

  const [rows] = await pool.query(
    `SELECT l.id_laporan, l.kode_laporan, l.id_aset, l.id_user,
            l.tanggal_laporan, l.deskripsi_kerusakan, l.status_laporan, l.is_deleted,
            a.kode_aset, a.nama_aset,
            r.kode_ruangan, r.nama_ruangan,
            u.username, u.nama_unit, u.role AS role_pelapor
     FROM laporan_kerusakan l
     INNER JOIN aset a ON a.id_aset = l.id_aset
     INNER JOIN ruangan r ON r.id_ruangan = a.id_ruangan
     INNER JOIN users u ON u.id_user = l.id_user
     ${whereSql}
     ORDER BY l.tanggal_laporan DESC, l.id_laporan DESC
     LIMIT ? OFFSET ?`,
    queryParams
  );
  return rows;
}

// Mengambil seluruh laporan sesuai filter tanpa pagination (khusus ekspor Excel)
async function findAllForExport(filters = {}) {
  const { whereSql, params } = buildWhereClause(filters);

  const [rows] = await pool.query(
    `SELECT l.id_laporan, l.kode_laporan, l.tanggal_laporan, l.deskripsi_kerusakan,
            l.alasan_batal, l.status_laporan, l.is_deleted,
            a.kode_aset, a.nama_aset,
            r.kode_ruangan, r.nama_ruangan,
            u.username, u.nama_unit
     FROM laporan_kerusakan l
     INNER JOIN aset a ON a.id_aset = l.id_aset
     INNER JOIN ruangan r ON r.id_ruangan = a.id_ruangan
     INNER JOIN users u ON u.id_user = l.id_user
     ${whereSql}
     ORDER BY l.tanggal_laporan DESC, l.id_laporan DESC`,
    params
  );
  return rows;
}

// Mengambil detail satu laporan berdasarkan ID
async function findById(id) {
  const [rows] = await pool.query(
    `SELECT l.id_laporan, l.kode_laporan, l.id_aset, l.id_user,
            l.tanggal_laporan, l.deskripsi_kerusakan, l.alasan_batal, l.status_laporan, l.is_deleted,
            a.kode_aset, a.nama_aset, a.status_aset,
            r.id_ruangan, r.kode_ruangan, r.nama_ruangan,
            u.username, u.nama_unit, u.role AS role_pelapor
     FROM laporan_kerusakan l
     INNER JOIN aset a ON a.id_aset = l.id_aset
     INNER JOIN ruangan r ON r.id_ruangan = a.id_ruangan
     INNER JOIN users u ON u.id_user = l.id_user
     WHERE l.id_laporan = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

// Mengambil daftar aset berstatus Aktif untuk dropdown form buat laporan (terfilter per ruangan untuk User)
async function findActiveAset(idRuangan = null) {
  if (idRuangan !== null) {
    const [rows] = await pool.query(
      `SELECT a.id_aset, a.kode_aset, a.nama_aset, a.kategori, r.kode_ruangan, r.nama_ruangan
       FROM aset a
       INNER JOIN ruangan r ON r.id_ruangan = a.id_ruangan
       WHERE a.status_aset = 'Aktif' AND a.id_ruangan = ?
       ORDER BY a.id_aset ASC`,
      [idRuangan]
    );
    return rows;
  }

  const [rows] = await pool.query(
    `SELECT a.id_aset, a.kode_aset, a.nama_aset, a.kategori, r.kode_ruangan, r.nama_ruangan
     FROM aset a
     INNER JOIN ruangan r ON r.id_ruangan = a.id_ruangan
     WHERE a.status_aset = 'Aktif'
     ORDER BY a.id_aset ASC`
  );
  return rows;
}

// Mengambil satu aset untuk validasi keberadaan, status aktif, dan kepemilikan ruangannya
async function findAsetById(idAset) {
  const [rows] = await pool.query(
    'SELECT id_aset, kode_aset, nama_aset, id_ruangan, status_aset FROM aset WHERE id_aset = ? LIMIT 1',
    [idAset]
  );
  return rows[0] || null;
}

// Mengambil daftar user/unit pelapor untuk dropdown filter Admin
async function findAllPelapor() {
  const [rows] = await pool.query(
    `SELECT id_user, username, nama_unit
     FROM users
     WHERE role = 'User'
       AND status_akun = 'Aktif'
     ORDER BY nama_unit ASC`
  );

  return rows;
}

// Membuat laporan baru: INSERT dulu untuk dapat ID, lalu UPDATE kode LAP-001 dalam satu transaksi
async function create({ id_aset, id_user, deskripsi_kerusakan }) {
  const koneksi = await pool.getConnection();

  try {
    await koneksi.beginTransaction();

    const [hasilInsert] = await koneksi.query(
      `INSERT INTO laporan_kerusakan (kode_laporan, id_aset, id_user, deskripsi_kerusakan, status_laporan, is_deleted)
       VALUES (NULL, ?, ?, ?, 'Menunggu', 0)`,
      [id_aset, id_user, deskripsi_kerusakan]
    );

    const idBaru = hasilInsert.insertId;
    const kodeLaporan = `LAP-${String(idBaru).padStart(3, '0')}`;

    await koneksi.query(
      'UPDATE laporan_kerusakan SET kode_laporan = ? WHERE id_laporan = ?',
      [kodeLaporan, idBaru]
    );

    await koneksi.commit();
    return { id_laporan: idBaru, kode_laporan: kodeLaporan };
  } catch (err) {
    await koneksi.rollback();
    throw err;
  } finally {
    koneksi.release();
  }
}

// Mengubah status laporan secara atomik dengan menyertakan status lama di WHERE
async function updateStatusAtomik(idLaporan, statusLama, statusBaru) {
  const [result] = await pool.query(
    `UPDATE laporan_kerusakan
     SET status_laporan = ?
     WHERE id_laporan = ? AND status_laporan = ? AND is_deleted = 0`,
    [statusBaru, idLaporan, statusLama]
  );
  return result.affectedRows > 0;
}

// Mengarsipkan laporan (soft delete is_deleted = 1) hanya jika status Selesai, Ditolak, atau Dibatalkan
async function arsipkan(idLaporan) {
  const [result] = await pool.query(
    `UPDATE laporan_kerusakan
     SET is_deleted = 1
     WHERE id_laporan = ?
       AND status_laporan IN ('Selesai', 'Ditolak', 'Dibatalkan')
       AND is_deleted = 0`,
    [idLaporan]
  );
  return result.affectedRows > 0;
}

// Membatalkan laporan oleh User pemilik secara atomik (hanya jika status masih Menunggu dan aset di ruangannya)
async function batalkanOlehUser(idLaporan, idUser, idRuangan, alasanBatal) {
  const [result] = await pool.query(
    `UPDATE laporan_kerusakan l
     INNER JOIN aset a ON a.id_aset = l.id_aset
     SET l.status_laporan = 'Dibatalkan',
         l.alasan_batal = ?
     WHERE l.id_laporan = ?
       AND l.id_user = ?
       AND a.id_ruangan = ?
       AND l.status_laporan = 'Menunggu'
       AND l.is_deleted = 0`,
    [alasanBatal, idLaporan, idUser, idRuangan]
  );
  return result.affectedRows > 0;
}

// --- Query Ringkasan untuk Dashboard ---

// Statistik ringkasan untuk Dashboard Admin
async function getDashboardAdminStats() {
  const [[asetTotalRow], [ruanganTotalRow], [kondisiRows], [statusLaporanRows], [laporanTerbaru]] =
    await Promise.all([
      pool.query('SELECT COUNT(*) AS total FROM aset'),
      pool.query('SELECT COUNT(*) AS total FROM ruangan'),
      pool.query(
        `SELECT kondisi, COUNT(*) AS jumlah
         FROM aset
         GROUP BY kondisi`
      ),
      // Tidak menghitung laporan yang diarsipkan (is_deleted = 0)
      pool.query(
        `SELECT status_laporan, COUNT(*) AS jumlah
         FROM laporan_kerusakan
         WHERE is_deleted = 0
         GROUP BY status_laporan`
      ),
      pool.query(
        `SELECT l.id_laporan, l.kode_laporan, l.tanggal_laporan, l.status_laporan,
                a.kode_aset, a.nama_aset,
                u.username, u.nama_unit
         FROM laporan_kerusakan l
         INNER JOIN aset a ON a.id_aset = l.id_aset
         INNER JOIN users u ON u.id_user = l.id_user
         WHERE l.is_deleted = 0
         ORDER BY l.tanggal_laporan DESC, l.id_laporan DESC
         LIMIT 5`
      )
    ]);

  return {
    totalAset: Number(asetTotalRow[0].total) || 0,
    totalRuangan: Number(ruanganTotalRow[0].total) || 0,
    kondisiRows,
    statusLaporanRows,
    laporanTerbaru
  };
}

// Statistik ringkasan untuk Dashboard User (aset aktif dan laporan atas aset di ruangannya sendiri)
async function getDashboardUserStats(idUser, idRuangan = null) {
  const targetRuangan = idRuangan || -1;
  const [[asetAktifRow], [totalLaporanRow], [statusLaporanRows], [laporanTerbaru]] =
    await Promise.all([
      pool.query("SELECT COUNT(*) AS total FROM aset WHERE status_aset = 'Aktif' AND id_ruangan = ?", [targetRuangan]),
      pool.query(
        `SELECT COUNT(*) AS total
         FROM laporan_kerusakan l
         INNER JOIN aset a ON a.id_aset = l.id_aset
         WHERE l.id_user = ? AND a.id_ruangan = ? AND l.is_deleted = 0`,
        [idUser, targetRuangan]
      ),
      pool.query(
        `SELECT l.status_laporan, COUNT(*) AS jumlah
         FROM laporan_kerusakan l
         INNER JOIN aset a ON a.id_aset = l.id_aset
         WHERE l.id_user = ? AND a.id_ruangan = ? AND l.is_deleted = 0
         GROUP BY l.status_laporan`,
        [idUser, targetRuangan]
      ),
      pool.query(
        `SELECT l.id_laporan, l.kode_laporan, l.tanggal_laporan, l.status_laporan,
                a.kode_aset, a.nama_aset
         FROM laporan_kerusakan l
         INNER JOIN aset a ON a.id_aset = l.id_aset
         WHERE l.id_user = ? AND a.id_ruangan = ? AND l.is_deleted = 0
         ORDER BY l.tanggal_laporan DESC, l.id_laporan DESC
         LIMIT 5`,
        [idUser, targetRuangan]
      )
    ]);

  return {
    totalAsetAktif: Number(asetAktifRow[0].total) || 0,
    totalLaporanSaya: Number(totalLaporanRow[0].total) || 0,
    statusLaporanRows,
    laporanTerbaru
  };
}

module.exports = {
  countAll,
  findAll,
  findAllForExport,
  findById,
  findActiveAset,
  findAsetById,
  findAllPelapor,
  create,
  updateStatusAtomik,
  arsipkan,
  batalkanOlehUser,
  getDashboardAdminStats,
  getDashboardUserStats
};