const path = require('path');
const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const ruanganRoutes = require('./routes/ruanganRoutes');
const asetRoutes = require('./routes/asetRoutes');
const laporanRoutes = require('./routes/laporanRoutes');
const userRoutes = require('./routes/userRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Konfigurasi template engine EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware parsing body form dan file statis (CSS, JS, gambar)
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// Bootstrap dilayani dari node_modules supaya tampilan tidak bergantung pada internet saat demo
app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules/bootstrap/dist')));
app.use('/vendor/bootstrap-icons', express.static(path.join(__dirname, 'node_modules/bootstrap-icons/font'))); ``
app.use('/vendor/font-jakarta', express.static(path.join(__dirname, 'node_modules/@fontsource/plus-jakarta-sans')));

// Konfigurasi express-session dengan batas idle timeout dari .env (default 30 menit)
const timeoutMinutes = Number(process.env.SESSION_TIMEOUT_MINUTES) || 30;
// Secret sesi wajib dari .env. Kalau kosong atau pendek, aplikasi berhenti.
// Alasannya: secret yang tertulis di kode bisa dipakai orang lain untuk memalsukan cookie sesi.
const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret.length < 32) {
  console.error('SESSION_SECRET belum diatur atau kurang dari 32 karakter di file .env. Aplikasi dihentikan.');
  process.exit(1);
}

// Dipakai hanya kalau aplikasi berada di belakang reverse proxy seperti Nginx
if (process.env.TRUST_PROXY === '1') {
  app.set('trust proxy', 1);
}

app.use(
  session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      maxAge: timeoutMinutes * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
      // Isi COOKIE_SECURE=true di .env hanya kalau situs diakses lewat HTTPS
      secure: process.env.COOKIE_SECURE === 'true'
    }
  })
);

// Flash message untuk menampilkan notifikasi sukses atau gagal setelah redirect
app.use(flash());

// Teruskan data user dan flash message ke seluruh view EJS
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.successMessages = req.flash('success');
  res.locals.errorMessages = req.flash('error');
  next();
});

// Halaman awal langsung arahkan ke dashboard (jika belum login akan diarahkan ke /login)
app.get('/', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }
  return res.redirect('/login');
});

// Routing utama
app.use('/', authRoutes);
app.use('/', dashboardRoutes);
app.use('/ruangan', ruanganRoutes);
app.use('/aset', asetRoutes);
app.use('/laporan', laporanRoutes);
app.use('/users', userRoutes);

// Handler 404 untuk URL yang tidak ditemukan
app.use((req, res) => {
  res.status(404).render('errors/404', {
    title: 'Halaman Tidak Ditemukan (404)'
  });
});

// Handler error umum agar error database atau server mentah tidak bocor ke browser
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).render('errors/500', {
    title: 'Kesalahan Server (500)'
  });
});

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
