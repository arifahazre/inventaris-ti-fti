const pool = require('../config/database');

// Mengambil satu data user berdasarkan username untuk proses login (termasuk password_hash)
async function findByUsername(username) {
  const [rows] = await pool.query(
    `SELECT u.id_user, u.nama_unit, u.id_ruangan, u.username, u.password_hash, u.role, u.status_akun,
            r.kode_ruangan, r.nama_ruangan
     FROM users u
     LEFT JOIN ruangan r ON r.id_ruangan = u.id_ruangan
     WHERE u.username = ?
     LIMIT 1`,
    [username]
  );
  return rows[0] || null;
}

// Query ringan untuk memverifikasi status_akun dan id_ruangan di setiap request pada authMiddleware
async function findStatusById(idUser) {
  const [rows] = await pool.query(
    `SELECT id_user, username, nama_unit, id_ruangan, role, status_akun
     FROM users
     WHERE id_user = ?
     LIMIT 1`,
    [idUser]
  );
  return rows[0] || null;
}

// Menyusun klausa WHERE dan parameter terpisah untuk daftar akun ber-role User saja
function buildWhereClause(filters = {}) {
  const kondisiList = ["role = 'User'"];
  const params = [];

  if (filters.q) {
    kondisiList.push('(nama_unit LIKE ? OR username LIKE ?)');
    const pola = `%${filters.q}%`;
    params.push(pola, pola);
  }

  if (filters.status) {
    kondisiList.push('status_akun = ?');
    params.push(filters.status);
  }

  return {
    whereSql: `WHERE ${kondisiList.join(' AND ')}`,
    params
  };
}

// Menghitung total akun User sesuai filter untuk pagination
async function countUsers(filters = {}) {
  const { whereSql, params } = buildWhereClause(filters);
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS total FROM users ${whereSql}`,
    params
  );
  return Number(rows[0].total) || 0;
}

// Mengambil daftar akun User (tanpa kolom password_hash) dengan pagination dan info ruangannya
async function findUsers({ filters = {}, limit = 10, offset = 0 }) {
  const { whereSql, params } = buildWhereClause(filters);
  const queryParams = [...params, Number(limit), Number(offset)];

  const [rows] = await pool.query(
    `SELECT u.id_user, u.nama_unit, u.id_ruangan, u.username, u.role, u.status_akun,
            r.kode_ruangan, r.nama_ruangan
     FROM users u
     LEFT JOIN ruangan r ON r.id_ruangan = u.id_ruangan
     ${whereSql}
     ORDER BY u.id_user ASC
     LIMIT ? OFFSET ?`,
    queryParams
  );
  return rows;
}

// Mengambil detail satu akun berdasarkan ID (tanpa password_hash)
async function findById(id) {
  const [rows] = await pool.query(
    `SELECT u.id_user, u.nama_unit, u.id_ruangan, u.username, u.role, u.status_akun,
            r.kode_ruangan, r.nama_ruangan
     FROM users u
     LEFT JOIN ruangan r ON r.id_ruangan = u.id_ruangan
     WHERE u.id_user = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

// Mengambil seluruh ruangan untuk pilihan tautan unit akun User
async function findAllRuangan() {
  const [rows] = await pool.query(
    `SELECT id_ruangan, kode_ruangan, nama_ruangan, status_ruangan
     FROM ruangan
     ORDER BY id_ruangan ASC`
  );
  return rows;
}

// Mengambil satu ruangan berdasarkan ID untuk validasi form akun User
async function findRuanganById(idRuangan) {
  const [rows] = await pool.query(
    `SELECT id_ruangan, kode_ruangan, nama_ruangan, status_ruangan
     FROM ruangan
     WHERE id_ruangan = ?
     LIMIT 1`,
    [idRuangan]
  );
  return rows[0] || null;
}

// Cek keunikan username tanpa membedakan huruf besar/kecil (berlaku lintas semua role)
async function findByUsernameCaseInsensitive(username, excludeId = null) {
  if (excludeId) {
    const [rows] = await pool.query(
      'SELECT id_user FROM users WHERE LOWER(username) = LOWER(?) AND id_user <> ? LIMIT 1',
      [username, excludeId]
    );
    return rows[0] || null;
  }

  const [rows] = await pool.query(
    'SELECT id_user FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1',
    [username]
  );
  return rows[0] || null;
}

// Cek keunikan nama unit tanpa membedakan huruf besar/kecil
async function findByNamaUnitCaseInsensitive(namaUnit, excludeId = null) {
  if (excludeId) {
    const [rows] = await pool.query(
      'SELECT id_user FROM users WHERE LOWER(nama_unit) = LOWER(?) AND id_user <> ? LIMIT 1',
      [namaUnit, excludeId]
    );
    return rows[0] || null;
  }

  const [rows] = await pool.query(
    'SELECT id_user FROM users WHERE LOWER(nama_unit) = LOWER(?) LIMIT 1',
    [namaUnit]
  );
  return rows[0] || null;
}

// Membuat akun User baru (role otomatis User dan status awal Aktif)
async function createUser({ nama_unit, id_ruangan, username, password_hash }) {
  const [result] = await pool.query(
    `INSERT INTO users (nama_unit, id_ruangan, username, password_hash, role, status_akun)
     VALUES (?, ?, ?, ?, 'User', 'Aktif')`,
    [nama_unit, id_ruangan, username, password_hash]
  );
  return result.insertId;
}

// Mengubah nama_unit, id_ruangan, dan username khusus untuk akun ber-role User
async function updateUser(id, { nama_unit, id_ruangan, username }) {
  const [result] = await pool.query(
    `UPDATE users
     SET nama_unit = ?, id_ruangan = ?, username = ?
     WHERE id_user = ? AND role = 'User'`,
    [nama_unit, id_ruangan, username, id]
  );
  return result.affectedRows > 0;
}

// Mengganti hash password khusus untuk akun ber-role User
async function updatePassword(id, password_hash) {
  const [result] = await pool.query(
    `UPDATE users
     SET password_hash = ?
     WHERE id_user = ? AND role = 'User'`,
    [password_hash, id]
  );
  return result.affectedRows > 0;
}

// Mengubah status_akun ('Aktif' atau 'Tidak Aktif') khusus untuk akun ber-role User
async function updateStatus(id, status) {
  const [result] = await pool.query(
    `UPDATE users
     SET status_akun = ?
     WHERE id_user = ? AND role = 'User'`,
    [status, id]
  );
  return result.affectedRows > 0;
}

module.exports = {
  findByUsername,
  findStatusById,
  countUsers,
  findUsers,
  findById,
  findByUsernameCaseInsensitive,
  findByNamaUnitCaseInsensitive,
  findAllRuangan,
  findRuanganById,
  createUser,
  updateUser,
  updatePassword,
  updateStatus
};
