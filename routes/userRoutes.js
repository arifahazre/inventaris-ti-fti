const express = require('express');
const { body } = require('express-validator');
const router = express.Router();

const requireAuth = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const userModel = require('../models/userModel');
const userController = require('../controllers/userController');

// Aturan validasi nama unit dan username (dipakai untuk Tambah dan Edit)
const validasiProfilUser = [
  body('nama_unit')
    .trim()
    .notEmpty()
    .withMessage('Nama unit wajib diisi.')
    .isLength({ max: 100 })
    .withMessage('Nama unit maksimal 100 karakter.')
    .custom(async (nilai, { req }) => {
      const parsedId = req.params && req.params.id ? Number(req.params.id) : null;
      const excludeId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
      const duplikat = await userModel.findByNamaUnitCaseInsensitive(nilai, excludeId);
      if (duplikat) {
        throw new Error('Nama unit sudah digunakan oleh akun lain.');
      }
      return true;
    }),

  body('username')
    .trim()
    .notEmpty()
    .withMessage('Username wajib diisi.')
    .isLength({ min: 4, max: 30 })
    .withMessage('Username harus antara 4 sampai 30 karakter.')
    .matches(/^[a-z0-9._]+$/)
    .withMessage('Username hanya boleh huruf kecil, angka, titik, dan garis bawah.')
    .custom(async (nilai, { req }) => {
      const parsedId = req.params && req.params.id ? Number(req.params.id) : null;
      const excludeId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
      const duplikat = await userModel.findByUsernameCaseInsensitive(nilai, excludeId);
      if (duplikat) {
        throw new Error('Username sudah terdaftar.');
      }
      return true;
    }),

  body('id_ruangan')
    .notEmpty()
    .withMessage('Ruangan unit wajib dipilih.')
    .bail()
    .isInt({ min: 1 })
    .withMessage('Pilihan ruangan unit tidak valid.')
    .bail()
    .custom(async (nilai) => {
      const ruang = await userModel.findRuanganById(Number(nilai));
      if (!ruang) {
        throw new Error('Ruangan yang dipilih tidak ditemukan.');
      }
      return true;
    })
];

// Aturan validasi password dan konfirmasinya (dipakai untuk Tambah dan Reset Password)
const validasiPassword = [
  body('password')
    .notEmpty()
    .withMessage('Password wajib diisi.')
    .isLength({ min: 8 })
    .withMessage('Password minimal 8 karakter.'),

  body('konfirmasi_password')
    .notEmpty()
    .withMessage('Konfirmasi password wajib diisi.')
    .custom((nilai, { req }) => {
      if (nilai !== req.body.password) {
        throw new Error('Konfirmasi password harus sama dengan password.');
      }
      return true;
    })
];

// Seluruh route Manajemen Akun User wajib login dan khusus Admin
router.use(requireAuth, requireRole('Admin'));

router.get('/', userController.index);
router.get('/tambah', userController.showTambah);
router.post('/tambah', [...validasiProfilUser, ...validasiPassword], userController.store);

router.get('/:id/edit', userController.showEdit);
router.post('/:id/edit', validasiProfilUser, userController.update);

router.get('/:id/reset-password', userController.showResetPassword);
router.post('/:id/reset-password', validasiPassword, userController.resetPassword);

router.post('/:id/nonaktifkan', userController.nonaktifkan);
router.post('/:id/aktifkan', userController.aktifkan);

module.exports = router;
