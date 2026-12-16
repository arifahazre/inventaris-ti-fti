const bcrypt = require('bcrypt');
const { validationResult } = require('express-validator');
const { STATUS_AKUN } = require('../config/constants');
const userModel = require('../models/userModel');

const BATAS_PER_HALAMAN = 10;
const SALT_ROUNDS = 10;

function parseIdPositif(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Daftar akun User (akun Admin tidak ditampilkan)
async function index(req, res) {
  const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : '';

  const filters = {
    q: rawQ,
    status: STATUS_AKUN.includes(rawStatus) ? rawStatus : ''
  };

  const halamanDiminta = Math.max(1, parseInt(req.query.page, 10) || 1);

  try {
    const totalData = await userModel.countUsers(filters);
    const totalHalaman = Math.max(1, Math.ceil(totalData / BATAS_PER_HALAMAN));
    const halamanSekarang = Math.min(halamanDiminta, totalHalaman);
    const offset = (halamanSekarang - 1) * BATAS_PER_HALAMAN;

    const daftarUser = await userModel.findUsers({
      filters,
      limit: BATAS_PER_HALAMAN,
      offset
    });

    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.status) params.set('status', filters.status);
    const filterQuery = params.toString() ? `&${params.toString()}` : '';

    return res.render('layouts/main', {
      title: 'Manajemen Akun User',
      activeMenu: 'users',
      contentView: '../users/index',
      daftarUser,
      STATUS_AKUN,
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
    console.error('Error memuat daftar akun User:', err);
    req.flash('error', 'Gagal memuat daftar akun User.');
    return res.redirect('/dashboard');
  }
}

// Menampilkan form tambah akun User (memakai view form bersama)
async function showTambah(req, res) {
  try {
    const daftarRuangan = await userModel.findAllRuangan();
    return res.render('layouts/main', {
      title: 'Tambah Akun User',
      activeMenu: 'users',
      contentView: '../users/form',
      mode: 'tambah',
      targetUser: null,
      daftarRuangan,
      oldInput: { nama_unit: '', username: '', id_ruangan: '' },
      errors: []
    });
  } catch (err) {
    console.error('Error memuat form tambah akun User:', err);
    req.flash('error', 'Gagal membuka form tambah akun.');
    return res.redirect('/users');
  }
}

// Menyimpan akun User baru (role otomatis User, status awal Aktif)
async function store(req, res) {
  const namaUnit = req.body && typeof req.body.nama_unit === 'string' ? req.body.nama_unit.trim() : '';
  const username = req.body && typeof req.body.username === 'string' ? req.body.username.trim() : '';
  const idRuanganRaw = req.body && req.body.id_ruangan ? String(req.body.id_ruangan).trim() : '';
  const passwordPlain = req.body && typeof req.body.password === 'string' ? req.body.password : '';

  const hasilValidasi = validationResult(req);
  if (!hasilValidasi.isEmpty()) {
    try {
      const daftarRuangan = await userModel.findAllRuangan();
      return res.status(400).render('layouts/main', {
        title: 'Tambah Akun User',
        activeMenu: 'users',
        contentView: '../users/form',
        mode: 'tambah',
        targetUser: null,
        daftarRuangan,
        // Jangan kirim balik nilai password ke form
        oldInput: { nama_unit: namaUnit, username, id_ruangan: idRuanganRaw },
        errors: hasilValidasi.array()
      });
    } catch (loadErr) {
      req.flash('error', 'Terjadi gangguan pada server.');
      return res.redirect('/users');
    }
  }

  try {
    const passwordHash = await bcrypt.hash(passwordPlain, SALT_ROUNDS);
    await userModel.createUser({
      nama_unit: namaUnit,
      id_ruangan: Number(idRuanganRaw),
      username,
      password_hash: passwordHash
    });

    req.flash('success', `Akun unit "${namaUnit}" (${username}) berhasil dibuat.`);
    return res.redirect('/users');
  } catch (err) {
    console.error('Error menambah akun User:', err.code || err.message);
    const pesan = err.code === 'ER_DUP_ENTRY'
      ? 'Username atau nama unit sudah terdaftar.'
      : 'Terjadi gangguan saat membuat akun baru.';

    try {
      const daftarRuangan = await userModel.findAllRuangan();
      return res.status(400).render('layouts/main', {
        title: 'Tambah Akun User',
        activeMenu: 'users',
        contentView: '../users/form',
        mode: 'tambah',
        targetUser: null,
        daftarRuangan,
        oldInput: { nama_unit: namaUnit, username, id_ruangan: idRuanganRaw },
        errors: [{ msg: pesan }]
      });
    } catch (loadErr) {
      req.flash('error', pesan);
      return res.redirect('/users');
    }
  }
}

// Menampilkan form edit akun User (nama unit, ruangan unit, dan username)
async function showEdit(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const [targetUser, daftarRuangan] = await Promise.all([
      userModel.findById(id),
      userModel.findAllRuangan()
    ]);
    if (!targetUser) {
      return res.status(404).render('errors/404', {
        title: 'Akun Tidak Ditemukan (404)'
      });
    }

    if (targetUser.role !== 'User') {
      req.flash('error', 'Akun Admin tidak dapat diubah melalui halaman ini.');
      return res.redirect('/users');
    }

    return res.render('layouts/main', {
      title: `Edit Akun ${targetUser.username}`,
      activeMenu: 'users',
      contentView: '../users/form',
      mode: 'edit',
      targetUser,
      daftarRuangan,
      oldInput: {
        nama_unit: targetUser.nama_unit || '',
        username: targetUser.username,
        id_ruangan: targetUser.id_ruangan ? String(targetUser.id_ruangan) : ''
      },
      errors: []
    });
  } catch (err) {
    console.error('Error memuat form edit akun User:', err);
    req.flash('error', 'Gagal membuka form edit akun.');
    return res.redirect('/users');
  }
}

// Menyimpan perubahan nama unit, ruangan unit, dan username akun User
async function update(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const namaUnit = req.body && typeof req.body.nama_unit === 'string' ? req.body.nama_unit.trim() : '';
  const username = req.body && typeof req.body.username === 'string' ? req.body.username.trim() : '';
  const idRuanganRaw = req.body && req.body.id_ruangan ? String(req.body.id_ruangan).trim() : '';

  try {
    const [targetUser, daftarRuangan] = await Promise.all([
      userModel.findById(id),
      userModel.findAllRuangan()
    ]);
    if (!targetUser) {
      return res.status(404).render('errors/404', {
        title: 'Akun Tidak Ditemukan (404)'
      });
    }

    if (targetUser.role !== 'User') {
      req.flash('error', 'Akun Admin tidak dapat diubah melalui halaman ini.');
      return res.redirect('/users');
    }

    const hasilValidasi = validationResult(req);
    if (!hasilValidasi.isEmpty()) {
      return res.status(400).render('layouts/main', {
        title: `Edit Akun ${targetUser.username}`,
        activeMenu: 'users',
        contentView: '../users/form',
        mode: 'edit',
        targetUser,
        daftarRuangan,
        oldInput: { nama_unit: namaUnit, username, id_ruangan: idRuanganRaw },
        errors: hasilValidasi.array()
      });
    }

    await userModel.updateUser(id, {
      nama_unit: namaUnit,
      id_ruangan: Number(idRuanganRaw),
      username
    });
    req.flash('success', `Data akun "${username}" berhasil diperbarui.`);
    return res.redirect('/users');
  } catch (err) {
    console.error('Error memperbarui akun User:', err.code || err.message);
    const pesan = err.code === 'ER_DUP_ENTRY'
      ? 'Username atau nama unit sudah digunakan akun lain.'
      : 'Terjadi gangguan saat memperbarui data akun.';

    req.flash('error', pesan);
    return res.redirect(`/users/${id}/edit`);
  }
}

// Menampilkan form reset password untuk satu akun User
async function showResetPassword(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const targetUser = await userModel.findById(id);
    if (!targetUser) {
      return res.status(404).render('errors/404', {
        title: 'Akun Tidak Ditemukan (404)'
      });
    }

    if (targetUser.role !== 'User') {
      req.flash('error', 'Password akun Admin tidak dapat direset melalui halaman ini.');
      return res.redirect('/users');
    }

    return res.render('layouts/main', {
      title: `Reset Password ${targetUser.username}`,
      activeMenu: 'users',
      contentView: '../users/reset-password',
      targetUser,
      errors: []
    });
  } catch (err) {
    console.error('Error memuat form reset password:', err);
    req.flash('error', 'Gagal membuka halaman reset password.');
    return res.redirect('/users');
  }
}

// Memproses reset password akun User dengan bcrypt
async function resetPassword(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const passwordBaru = req.body && typeof req.body.password === 'string' ? req.body.password : '';

  try {
    const targetUser = await userModel.findById(id);
    if (!targetUser) {
      return res.status(404).render('errors/404', {
        title: 'Akun Tidak Ditemukan (404)'
      });
    }

    if (targetUser.role !== 'User') {
      req.flash('error', 'Password akun Admin tidak dapat direset melalui halaman ini.');
      return res.redirect('/users');
    }

    const hasilValidasi = validationResult(req);
    if (!hasilValidasi.isEmpty()) {
      return res.status(400).render('layouts/main', {
        title: `Reset Password ${targetUser.username}`,
        activeMenu: 'users',
        contentView: '../users/reset-password',
        targetUser,
        errors: hasilValidasi.array()
      });
    }

    const passwordHash = await bcrypt.hash(passwordBaru, SALT_ROUNDS);
    await userModel.updatePassword(id, passwordHash);

    req.flash('success', `Password akun "${targetUser.username}" berhasil direset.`);
    return res.redirect('/users');
  } catch (err) {
    console.error('Error reset password akun User:', err.message);
    req.flash('error', 'Terjadi gangguan saat mereset password akun.');
    return res.redirect(`/users/${id}/reset-password`);
  }
}

// Menonaktifkan akun User (wajib cek role target di backend)
async function nonaktifkan(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const targetUser = await userModel.findById(id);
    if (!targetUser) {
      return res.status(404).render('errors/404', {
        title: 'Akun Tidak Ditemukan (404)'
      });
    }

    // Tolak jika target bukan role User (misalnya akun Admin)
    if (targetUser.role !== 'User') {
      req.flash('error', 'Akun Admin tidak dapat dinonaktifkan melalui halaman ini');
      return res.redirect('/users');
    }

    if (targetUser.status_akun === 'Tidak Aktif') {
      req.flash('error', `Akun "${targetUser.username}" sudah berstatus Tidak Aktif.`);
      return res.redirect('/users');
    }

    await userModel.updateStatus(id, 'Tidak Aktif');
    req.flash('success', `Akun "${targetUser.username}" (${targetUser.nama_unit}) berhasil dinonaktifkan.`);
    return res.redirect('/users');
  } catch (err) {
    console.error('Error menonaktifkan akun User:', err);
    req.flash('error', 'Terjadi gangguan saat menonaktifkan akun.');
    return res.redirect('/users');
  }
}

// Mengaktifkan kembali akun User (wajib cek role target di backend)
async function aktifkan(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const targetUser = await userModel.findById(id);
    if (!targetUser) {
      return res.status(404).render('errors/404', {
        title: 'Akun Tidak Ditemukan (404)'
      });
    }

    if (targetUser.role !== 'User') {
      req.flash('error', 'Akun Admin tidak dapat dinonaktifkan melalui halaman ini');
      return res.redirect('/users');
    }

    if (targetUser.status_akun === 'Aktif') {
      req.flash('success', `Akun "${targetUser.username}" sudah berstatus Aktif.`);
      return res.redirect('/users');
    }

    await userModel.updateStatus(id, 'Aktif');
    req.flash('success', `Akun "${targetUser.username}" (${targetUser.nama_unit}) berhasil diaktifkan kembali.`);
    return res.redirect('/users');
  } catch (err) {
    console.error('Error mengaktifkan akun User:', err);
    req.flash('error', 'Terjadi gangguan saat mengaktifkan akun.');
    return res.redirect('/users');
  }
}

module.exports = {
  index,
  showTambah,
  store,
  showEdit,
  update,
  showResetPassword,
  resetPassword,
  nonaktifkan,
  aktifkan
};
