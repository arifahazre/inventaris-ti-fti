const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');

const PESAN_LOGIN_GAGAL = 'Username atau password tidak sesuai';

// Menampilkan halaman login bersama
function showLogin(req, res) {
  // Jika sudah login, langsung arahkan ke dashboard sesuai role
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }

  const pesan = req.query.nonaktif === '1'
    ? 'Akun Anda tidak aktif. Hubungi Admin.'
    : null;

  return res.render('auth/login', {
    title: 'Login',
    error: pesan,
    oldUsername: ''
  });
}

// Memproses form login
async function login(req, res) {
  const body = req.body || {};
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!username || !password) {
    return res.status(400).render('auth/login', {
      title: 'Login',
      error: PESAN_LOGIN_GAGAL,
      oldUsername: username
    });
  }

  try {
    const user = await userModel.findByUsername(username);

    // Pakai pesan generik untuk user tidak ditemukan maupun akun Tidak Aktif
    if (!user || user.status_akun !== 'Aktif') {
      return res.status(401).render('auth/login', {
        title: 'Login',
        error: PESAN_LOGIN_GAGAL,
        oldUsername: username
      });
    }

    const passwordCocok = await bcrypt.compare(password, user.password_hash);
    if (!passwordCocok) {
      return res.status(401).render('auth/login', {
        title: 'Login',
        error: PESAN_LOGIN_GAGAL,
        oldUsername: username
      });
    }

    // Regenerasi ID session setelah login berhasil untuk mencegah session fixation
    req.session.regenerate((err) => {
      if (err) {
        console.error('Gagal regenerasi session:', err);
        return res.status(500).render('auth/login', {
          title: 'Login',
          error: 'Terjadi gangguan saat memproses sesi. Silakan coba lagi.',
          oldUsername: username
        });
      }

      // Simpan data user secukupnya di session (tanpa password_hash)
      req.session.user = {
        id_user: user.id_user,
        username: user.username,
        nama_unit: user.nama_unit,
        id_ruangan: user.id_ruangan || null,
        role: user.role
      };

      const tujuan = user.role === 'Admin' ? '/dashboard/admin' : '/dashboard/user';
      return res.redirect(tujuan);
    });
  } catch (err) {
    // Log detail error di server, jangan tampilkan error database mentah ke pengguna
    console.error('Error saat proses login:', err);
    return res.status(500).render('auth/login', {
      title: 'Login',
      error: 'Terjadi gangguan pada server. Silakan coba lagi nanti.',
      oldUsername: username
    });
  }
}

// Memproses logout dan menghapus session
function logout(req, res) {
  if (!req.session) {
    return res.redirect('/login');
  }

  req.session.destroy((err) => {
    if (err) {
      console.error('Error saat logout:', err);
    }
    res.clearCookie('connect.sid');
    return res.redirect('/login');
  });
}

module.exports = {
  showLogin,
  login,
  logout
};
