const express = require('express');
const { body } = require('express-validator');
const router = express.Router();

const requireAuth = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const { KATEGORI_ASET, KONDISI_ASET } = require('../config/constants');
const asetModel = require('../models/asetModel');
const asetController = require('../controllers/asetController');

// Aturan validasi bersama untuk form tambah dan edit aset
const validasiAset = [
  body('nama_aset')
    .trim()
    .notEmpty()
    .withMessage('Nama aset wajib diisi.')
    .isLength({ max: 100 })
    .withMessage('Nama aset maksimal 100 karakter.'),

  body('kategori')
    .trim()
    .notEmpty()
    .withMessage('Kategori aset wajib dipilih.')
    .isIn(KATEGORI_ASET)
    .withMessage('Kategori aset tidak valid.'),

  body('id_ruangan')
    .notEmpty()
    .withMessage('Ruangan wajib dipilih.')
    .isInt({ min: 1 })
    .withMessage('Ruangan tidak valid.')
    .custom(async (nilai) => {
      const ruangan = await asetModel.findRuanganById(Number(nilai));
      if (!ruangan) {
        throw new Error('Ruangan tidak ditemukan di database.');
      }
      if (ruangan.status_ruangan !== 'Aktif') {
        throw new Error('Ruangan yang dipilih harus berstatus Aktif.');
      }
      return true;
    }),

  body('tahun_perolehan')
    .trim()
    .notEmpty()
    .withMessage('Tahun perolehan wajib diisi.')
    .isInt()
    .withMessage('Tahun perolehan harus berupa bilangan bulat.')
    .custom((nilai) => {
      const tahun = Number(nilai);
      const tahunSekarang = new Date().getFullYear();
      if (tahun < 1990) {
        throw new Error('Tahun perolehan minimal 1990.');
      }
      if (tahun > tahunSekarang) {
        throw new Error('Tahun perolehan tidak boleh melebihi tahun berjalan');
      }
      return true;
    }),

  body('kondisi')
    .trim()
    .notEmpty()
    .withMessage('Kondisi aset wajib dipilih.')
    .isIn(KONDISI_ASET)
    .withMessage('Kondisi aset tidak valid.')
];

// Semua route aset wajib login
router.use(requireAuth);

// Akses Admin dan User: daftar dan detail
router.get('/', asetController.index);

// Ekspor Excel khusus Admin (wajib di atas route '/:id' agar tidak dianggap ID)
router.get('/export', requireRole('Admin'), asetController.exportExcel);

router.get('/tambah', requireRole('Admin'), asetController.showTambah);
router.post('/tambah', requireRole('Admin'), validasiAset, asetController.store);

router.get('/:id', asetController.detail);

// Akses khusus Admin: edit, nonaktifkan, aktifkan, hapus
router.get('/:id/edit', requireRole('Admin'), asetController.showEdit);
router.post('/:id/edit', requireRole('Admin'), validasiAset, asetController.update);
router.post('/:id/nonaktifkan', requireRole('Admin'), asetController.nonaktifkan);
router.post('/:id/aktifkan', requireRole('Admin'), asetController.aktifkan);
router.post('/:id/hapus', requireRole('Admin'), asetController.hapus);

module.exports = router;