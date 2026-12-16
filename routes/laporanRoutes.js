const express = require('express');
const { body } = require('express-validator');
const router = express.Router();

const requireAuth = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const laporanModel = require('../models/laporanModel');
const laporanController = require('../controllers/laporanController');

// Validasi input form buat laporan kerusakan
const validasiLaporan = [
  body('id_aset')
    .notEmpty()
    .withMessage('Aset TI wajib dipilih.')
    .isInt({ min: 1 })
    .withMessage('Pilihan aset TI tidak valid.')
    .custom(async (nilai, { req }) => {
      const aset = await laporanModel.findAsetById(Number(nilai));
      if (!aset || aset.status_aset !== 'Aktif') {
        throw new Error('Aset yang dilaporkan harus berstatus Aktif');
      }
      if (req.session.user.role === 'User' && aset.id_ruangan !== req.session.user.id_ruangan) {
        throw new Error('Anda hanya dapat melaporkan aset milik ruangan unit Anda.');
      }
      return true;
    }),

  body('deskripsi_kerusakan')
    .trim()
    .notEmpty()
    .withMessage('Deskripsi kerusakan wajib diisi.')
    .isLength({ min: 10, max: 1000 })
    .withMessage('Deskripsi kerusakan harus antara 10 sampai 1000 karakter.')
];

// Validasi alasan pembatalan laporan oleh User
const validasiBatalLaporan = [
  body('alasan_batal')
    .trim()
    .notEmpty()
    .withMessage('Alasan pembatalan wajib diisi.')
    .isLength({ min: 5, max: 500 })
    .withMessage('Alasan pembatalan harus antara 5 sampai 500 karakter.')
];

// Semua route laporan wajib login
router.use(requireAuth);

// Route khusus daftar Admin vs daftar User
router.get('/', requireRole('Admin'), laporanController.indexAdmin);
// Ekspor Excel khusus Admin (wajib di atas route '/:id' agar tidak dianggap ID)
router.get('/export', requireRole('Admin'), laporanController.exportExcel);
router.get('/saya', requireRole('User'), laporanController.indexUser);

// Membuat laporan kerusakan hanya untuk User
router.get('/buat', requireRole('User'), laporanController.showBuat);
router.post('/buat', requireRole('User'), validasiLaporan, laporanController.store);

// Detail laporan boleh untuk User (hanya miliknya, dicek di controller) dan Admin
router.get('/:id', laporanController.detail);

// Pembatalan laporan oleh User pemilik saat status masih Menunggu
router.post('/:id/batal', requireRole('User'), validasiBatalLaporan, laporanController.batalkan);

// Aksi ubah status dan arsip khusus Admin
router.post('/:id/status', requireRole('Admin'), laporanController.ubahStatus);
router.post('/:id/arsip', requireRole('Admin'), laporanController.arsipkan);

module.exports = router;
