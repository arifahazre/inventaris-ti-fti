const pool = require('../config/database');

// Menyusun klausa WHERE dan daftar parameter secara terpisah untuk filter dinamis yang aman
function buildWhereClause(filters = {}) {
  const kondisiList = [];
  const params = [];

  if (filters.q) {
    kondisiList.push('(a.kode_aset LIKE ? OR a.nama_aset LIKE ?)');
    const pola = `%${filters.q}%`;
    params.push(pola, pola);
  }

  if (filters.kategori) {
    kondisiList.push('a.kategori = ?');
    params.push(filters.kategori);
  }

  if (filters.ruangan) {
    kondisiList.push('a.id_ruangan = ?');
    params.push(Number(filters.ruangan));
  }

  if (filters.kondisi) {
    kondisiList.push('a.kondisi = ?');
    params.push(filters.kondisi);
  }

  if (filters.status) {
    kondisiList.push('a.status_aset = ?');
    params.push(filters.status);
  }

  const whereSql = kondisiList.length > 0 ? `WHERE ${kondisiList.join(' AND ')}` : '';
  return { whereSql, params };
}

// Menghitung total aset sesuai filter untuk keperluan pagination
async function countAll(filters = {}) {
  const { whereSql, params } = buildWhereClause(filters);
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM aset a
     ${whereSql}`,
    params
  );
  return Number(rows[0].total) || 0;
}

// Mengambil daftar aset lengkap dengan data ruangan dan jumlah laporan terkait
// Untuk User (idUserAktif terisi), hanya menghitung laporan aktif milik user itu sendiri
async function findAll({ filters = {}, limit = 10, offset = 0, idUserAktif = null }) {
  const { whereSql, params } = buildWhereClause(filters);
  const joinSql = idUserAktif
    ? 'LEFT JOIN laporan_kerusakan l ON l.id_aset = a.id_aset AND l.id_user = ? AND l.is_deleted = 0'
    : 'LEFT JOIN laporan_kerusakan l ON l.id_aset = a.id_aset';
  const queryParams = idUserAktif
    ? [Number(idUserAktif), ...params, Number(limit), Number(offset)]
    : [...params, Number(limit), Number(offset)];

  const [rows] = await pool.query(
    `SELECT a.id_aset, a.kode_aset, a.nama_aset, a.kategori, a.id_ruangan,
            a.tahun_perolehan, a.kondisi, a.status_aset,
            r.kode_ruangan, r.nama_ruangan, r.status_ruangan,
            COUNT(l.id_laporan) AS jumlah_laporan
     FROM aset a
     INNER JOIN ruangan r ON r.id_ruangan = a.id_ruangan
     ${joinSql}
     ${whereSql}
     GROUP BY a.id_aset, a.kode_aset, a.nama_aset, a.kategori, a.id_ruangan,
              a.tahun_perolehan, a.kondisi, a.status_aset,
              r.kode_ruangan, r.nama_ruangan, r.status_ruangan
     ORDER BY a.kategori ASC, a.id_aset ASC
     LIMIT ? OFFSET ?`,
    queryParams
  );
  return rows;
}

// Mengambil seluruh aset sesuai filter tanpa pagination (khusus ekspor Excel)
async function findAllForExport(filters = {}) {
  const { whereSql, params } = buildWhereClause(filters);

  const [rows] = await pool.query(
    `SELECT a.id_aset, a.kode_aset, a.nama_aset, a.kategori, a.id_ruangan,
            a.tahun_perolehan, a.kondisi, a.status_aset,
            r.kode_ruangan, r.nama_ruangan, r.status_ruangan,
            COUNT(l.id_laporan) AS jumlah_laporan
     FROM aset a
     INNER JOIN ruangan r ON r.id_ruangan = a.id_ruangan
     LEFT JOIN laporan_kerusakan l ON l.id_aset = a.id_aset
     ${whereSql}
     GROUP BY a.id_aset, a.kode_aset, a.nama_aset, a.kategori, a.id_ruangan,
              a.tahun_perolehan, a.kondisi, a.status_aset,
              r.kode_ruangan, r.nama_ruangan, r.status_ruangan
     ORDER BY a.kategori ASC, a.id_aset ASC`,
    params
  );
  return rows;
}

// Mengambil detail satu aset beserta info ruangannya
async function findById(id) {
  const [rows] = await pool.query(
    `SELECT a.id_aset, a.kode_aset, a.nama_aset, a.kategori, a.id_ruangan,
            a.tahun_perolehan, a.kondisi, a.status_aset,
            r.kode_ruangan, r.nama_ruangan, r.status_ruangan
     FROM aset a
     INNER JOIN ruangan r ON r.id_ruangan = a.id_ruangan
     WHERE a.id_aset = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

// Menghitung jumlah seluruh laporan yang pernah dibuat untuk aset ini (termasuk yang diarsipkan)
async function countSemuaLaporan(idAset) {
  const [rows] = await pool.query(
    'SELECT COUNT(*) AS total FROM laporan_kerusakan WHERE id_aset = ?',
    [idAset]
  );
  return Number(rows[0].total) || 0;
}

// Mengambil daftar laporan kerusakan untuk satu aset (Admin: semua termasuk arsip; User: laporan aktif unitnya)
async function findLaporanByAset(idAset, idUser = null) {
  if (idUser !== null) {
    const [rows] = await pool.query(
      `SELECT l.id_laporan, l.kode_laporan, l.tanggal_laporan, l.deskripsi_kerusakan,
              l.status_laporan, l.is_deleted
       FROM laporan_kerusakan l
       WHERE l.id_aset = ? AND l.id_user = ? AND l.is_deleted = 0
       ORDER BY l.tanggal_laporan DESC, l.id_laporan DESC`,
      [idAset, Number(idUser)]
    );
    return rows;
  }

  const [rows] = await pool.query(
    `SELECT l.id_laporan, l.kode_laporan, l.tanggal_laporan, l.deskripsi_kerusakan,
            l.status_laporan, l.is_deleted, u.username, u.nama_unit
     FROM laporan_kerusakan l
     INNER JOIN users u ON u.id_user = l.id_user
     WHERE l.id_aset = ?
     ORDER BY l.tanggal_laporan DESC, l.id_laporan DESC`,
    [idAset]
  );
  return rows;
}

// Mengambil daftar semua ruangan untuk filter daftar aset
async function findAllRuanganForFilter() {
  const [rows] = await pool.query(
    'SELECT id_ruangan, kode_ruangan, nama_ruangan, status_ruangan FROM ruangan ORDER BY id_ruangan ASC'
  );
  return rows;
}

// Mengambil daftar ruangan Aktif saja untuk dropdown form tambah dan edit aset
async function findActiveRuangan() {
  const [rows] = await pool.query(
    `SELECT id_ruangan, kode_ruangan, nama_ruangan
     FROM ruangan
     WHERE status_ruangan = 'Aktif'
     ORDER BY id_ruangan ASC`
  );
  return rows;
}

// Mengambil satu ruangan untuk validasi keberadaan dan status aktifnya
async function findRuanganById(idRuangan) {
  const [rows] = await pool.query(
    'SELECT id_ruangan, kode_ruangan, nama_ruangan, status_ruangan FROM ruangan WHERE id_ruangan = ? LIMIT 1',
    [idRuangan]
  );
  return rows[0] || null;
}

// Menambah aset baru: INSERT dulu untuk dapat ID, lalu UPDATE kode AST-0001 dalam satu transaksi
async function create({ nama_aset, kategori, id_ruangan, tahun_perolehan, kondisi }) {
  const koneksi = await pool.getConnection();

  try {
    await koneksi.beginTransaction();

    const [hasilInsert] = await koneksi.query(
      `INSERT INTO aset (kode_aset, nama_aset, kategori, id_ruangan, tahun_perolehan, kondisi, status_aset)
       VALUES (NULL, ?, ?, ?, ?, ?, 'Aktif')`,
      [nama_aset, kategori, id_ruangan, tahun_perolehan, kondisi]
    );

    const idBaru = hasilInsert.insertId;
    const kodeAset = `AST-${String(idBaru).padStart(4, '0')}`;

    await koneksi.query(
      'UPDATE aset SET kode_aset = ? WHERE id_aset = ?',
      [kodeAset, idBaru]
    );

    await koneksi.commit();
    return { id_aset: idBaru, kode_aset: kodeAset };
  } catch (err) {
    await koneksi.rollback();
    throw err;
  } finally {
    koneksi.release();
  }
}

// Mengubah data aset (kode dan status tidak diubah melalui form edit)
async function update(id, { nama_aset, kategori, id_ruangan, tahun_perolehan, kondisi }) {
  const [result] = await pool.query(
    `UPDATE aset
     SET nama_aset = ?, kategori = ?, id_ruangan = ?, tahun_perolehan = ?, kondisi = ?
     WHERE id_aset = ?`,
    [nama_aset, kategori, id_ruangan, tahun_perolehan, kondisi, id]
  );
  return result.affectedRows > 0;
}

// Mengubah status aset ('Aktif' atau 'Tidak Aktif')
async function updateStatus(id, status) {
  const [result] = await pool.query(
    'UPDATE aset SET status_aset = ? WHERE id_aset = ?',
    [status, id]
  );
  return result.affectedRows > 0;
}

// Menghapus aset secara permanen
async function deleteById(id) {
  const [result] = await pool.query(
    'DELETE FROM aset WHERE id_aset = ?',
    [id]
  );
  return result.affectedRows > 0;
}

module.exports = {
  countAll,
  findAll,
  findAllForExport,
  findById,
  countSemuaLaporan,
  findLaporanByAset,
  findAllRuanganForFilter,
  findActiveRuangan,
  findRuanganById,
  create,
  update,
  updateStatus,
  deleteById
};