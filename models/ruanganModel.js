const pool = require('../config/database');

// Menghitung total ruangan (dengan filter pencarian kode atau nama jika ada)
async function countAll(keyword = '') {
  const kata = keyword.trim();

  if (kata) {
    const pola = `%${kata}%`;
    const [rows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM ruangan
       WHERE kode_ruangan LIKE ? OR nama_ruangan LIKE ?`,
      [pola, pola]
    );
    return Number(rows[0].total) || 0;
  }

  const [rows] = await pool.query('SELECT COUNT(*) AS total FROM ruangan');
  return Number(rows[0].total) || 0;
}

// Mengambil daftar ruangan beserta jumlah seluruh aset di masing-masing ruangan
async function findAll({ keyword = '', limit = 10, offset = 0 }) {
  const kata = keyword.trim();
  const nilaiLimit = Number(limit);
  const nilaiOffset = Number(offset);

  if (kata) {
    const pola = `%${kata}%`;
    const [rows] = await pool.query(
      `SELECT r.id_ruangan, r.kode_ruangan, r.nama_ruangan, r.status_ruangan,
              COUNT(a.id_aset) AS jumlah_aset
       FROM ruangan r
       LEFT JOIN aset a ON a.id_ruangan = r.id_ruangan
       WHERE r.kode_ruangan LIKE ? OR r.nama_ruangan LIKE ?
       GROUP BY r.id_ruangan, r.kode_ruangan, r.nama_ruangan, r.status_ruangan
       ORDER BY r.id_ruangan ASC
       LIMIT ? OFFSET ?`,
      [pola, pola, nilaiLimit, nilaiOffset]
    );
    return rows;
  }

  const [rows] = await pool.query(
    `SELECT r.id_ruangan, r.kode_ruangan, r.nama_ruangan, r.status_ruangan,
            COUNT(a.id_aset) AS jumlah_aset
     FROM ruangan r
     LEFT JOIN aset a ON a.id_ruangan = r.id_ruangan
     GROUP BY r.id_ruangan, r.kode_ruangan, r.nama_ruangan, r.status_ruangan
     ORDER BY r.id_ruangan ASC
     LIMIT ? OFFSET ?`,
    [nilaiLimit, nilaiOffset]
  );
  return rows;
}

// Mengambil seluruh ruangan sesuai pencarian tanpa pagination (khusus ekspor Excel)
async function findAllForExport(keyword = '') {
  const kata = keyword.trim();
  const whereSql = kata ? 'WHERE r.kode_ruangan LIKE ? OR r.nama_ruangan LIKE ?' : '';
  const params = kata ? [`%${kata}%`, `%${kata}%`] : [];

  const [rows] = await pool.query(
    `SELECT r.id_ruangan, r.kode_ruangan, r.nama_ruangan, r.status_ruangan,
            COUNT(a.id_aset) AS jumlah_aset,
            COALESCE(SUM(a.status_aset = 'Aktif'), 0) AS jumlah_aset_aktif
     FROM ruangan r
     LEFT JOIN aset a ON a.id_ruangan = r.id_ruangan
     ${whereSql}
     GROUP BY r.id_ruangan, r.kode_ruangan, r.nama_ruangan, r.status_ruangan
     ORDER BY r.id_ruangan ASC`,
    params
  );
  return rows;
}

// Mengambil satu ruangan berdasarkan ID beserta ringkasan jumlah asetnya
async function findById(id) {
  const [rows] = await pool.query(
    `SELECT r.id_ruangan, r.kode_ruangan, r.nama_ruangan, r.status_ruangan,
            COUNT(a.id_aset) AS jumlah_aset
     FROM ruangan r
     LEFT JOIN aset a ON a.id_ruangan = r.id_ruangan
     WHERE r.id_ruangan = ?
     GROUP BY r.id_ruangan, r.kode_ruangan, r.nama_ruangan, r.status_ruangan
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

// Mengambil daftar aset yang berada di ruangan tertentu
async function findAsetByRuanganId(id) {
  const [rows] = await pool.query(
    `SELECT id_aset, kode_aset, nama_aset, kategori, tahun_perolehan, kondisi, status_aset
     FROM aset
     WHERE id_ruangan = ?
     ORDER BY kategori ASC, id_aset ASC`,
    [id]
  );
  return rows;
}

// Cek nama ruangan secara case-insensitive untuk validasi duplikat
async function findByNamaCaseInsensitive(nama, excludeId = null) {
  if (excludeId) {
    const [rows] = await pool.query(
      `SELECT id_ruangan
       FROM ruangan
       WHERE LOWER(nama_ruangan) = LOWER(?) AND id_ruangan <> ?
       LIMIT 1`,
      [nama, excludeId]
    );
    return rows[0] || null;
  }

  const [rows] = await pool.query(
    `SELECT id_ruangan
     FROM ruangan
     WHERE LOWER(nama_ruangan) = LOWER(?)
     LIMIT 1`,
    [nama]
  );
  return rows[0] || null;
}

// Menambah ruangan baru: INSERT dulu untuk dapat ID, lalu UPDATE kode_ruangan dalam satu transaksi
async function create(namaRuangan) {
  const koneksi = await pool.getConnection();

  try {
    await koneksi.beginTransaction();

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
    return { id_ruangan: idBaru, kode_ruangan: kodeRuangan };
  } catch (err) {
    await koneksi.rollback();
    throw err;
  } finally {
    koneksi.release();
  }
}

// Mengubah nama ruangan (kode dan status tidak diubah dari form edit)
async function updateNama(id, namaRuangan) {
  const [result] = await pool.query(
    'UPDATE ruangan SET nama_ruangan = ? WHERE id_ruangan = ?',
    [namaRuangan, id]
  );
  return result.affectedRows > 0;
}

// Menghitung jumlah aset berstatus Aktif di ruangan tertentu
async function countAsetAktif(id) {
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM aset
     WHERE id_ruangan = ? AND status_aset = 'Aktif'`,
    [id]
  );
  return Number(rows[0].total) || 0;
}

// Menghitung seluruh aset (aktif maupun nonaktif) di ruangan tertentu
async function countSemuaAset(id) {
  const [rows] = await pool.query(
    'SELECT COUNT(*) AS total FROM aset WHERE id_ruangan = ?',
    [id]
  );
  return Number(rows[0].total) || 0;
}

// Menghitung seluruh akun User yang tertaut ke ruangan tertentu
async function countUsersByRuangan(id) {
  const [rows] = await pool.query(
    'SELECT COUNT(*) AS total FROM users WHERE id_ruangan = ?',
    [id]
  );
  return Number(rows[0].total) || 0;
}

// Mengubah status ruangan ('Aktif' atau 'Tidak Aktif')
async function updateStatus(id, status) {
  const [result] = await pool.query(
    'UPDATE ruangan SET status_ruangan = ? WHERE id_ruangan = ?',
    [status, id]
  );
  return result.affectedRows > 0;
}

// Menghapus ruangan secara permanen
async function deleteById(id) {
  const [result] = await pool.query(
    'DELETE FROM ruangan WHERE id_ruangan = ?',
    [id]
  );
  return result.affectedRows > 0;
}

module.exports = {
  countAll,
  findAll,
  findAllForExport,
  findById,
  findAsetByRuanganId,
  findByNamaCaseInsensitive,
  create,
  updateNama,
  countAsetAktif,
  countSemuaAset,
  countUsersByRuangan,
  updateStatus,
  deleteById
};