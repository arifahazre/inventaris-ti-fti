const userModel = require('../models/userModel');

// Middleware untuk memastikan pengguna sudah login dan akunnya masih berstatus Aktif di database
async function requireAuth(req, res, next) {
  if (!req.session || !req.session.user || !req.session.user.id_user) {
    return res.redirect('/login');
  }

  try {
    const userDb = await userModel.findStatusById(req.session.user.id_user);

    // Jika akun tidak ditemukan atau baru dinonaktifkan saat sedang login, hancurkan sesi
    if (!userDb || userDb.status_akun !== 'Aktif') {
      return req.session.destroy((err) => {
        if (err) {
          console.error('Gagal menghancurkan sesi akun nonaktif:', err);
        }
        res.clearCookie('connect.sid');
        return res.redirect('/login?nonaktif=1');
      });
    }

    // Sinkronkan profil & ruangan terbaru jika Admin baru saja memperbaruinya
    req.session.user.username = userDb.username;
    req.session.user.nama_unit = userDb.nama_unit;
    req.session.user.id_ruangan = userDb.id_ruangan || null;
    res.locals.user = req.session.user;

    return next();
  } catch (err) {
    console.error('Error memeriksa status akun pada authMiddleware:', err);
    return res.status(500).render('errors/500', {
      title: 'Kesalahan Server (500)'
    });
  }
}

module.exports = requireAuth;
