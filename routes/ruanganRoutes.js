const express = require('express');
const { body } = require('express-validator');
const router = express.Router();

const requireAuth = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const ruanganModel = require('../models/ruanganModel');
const ruanganController = require('../controllers/ruanganController');

// Aturan validasi bersama untuk form tambah dan edit ruangan
const validasiRuangan = [
  body('nama_ruangan')
    .trim()
    .notEmpty()
    .withMessage('Nama ruangan wajib diisi.')
    .isLength({ max: 100 })
    .withMessage('Nama ruangan maksimal 100 karakter.')
    .custom(async (nilai, { req }) => {
      const parsedId = req.params && req.params.id ? Number(req.params.id) : null;
      const excludeId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
      const duplikat = await ruanganModel.findByNamaCaseInsensitive(nilai, excludeId);
      if (duplikat) {
        throw new Error('Nama ruangan sudah terdaftar.');
      }
      return true;
    })
];

// Semua route ruangan wajib login dan khusus Admin
router.use(requireAuth);
router.use(requireRole('Admin'));

router.get('/', ruanganController.index);

// Ekspor Excel (wajib di atas route '/:id' agar tidak dianggap ID)
router.get('/export', ruanganController.exportExcel);

router.get('/tambah', ruanganController.showTambah);
router.post('/tambah', validasiRuangan, ruanganController.store);

router.get('/:id', ruanganController.detail);

router.get('/:id/edit', ruanganController.showEdit);
router.post('/:id/edit', validasiRuangan, ruanganController.update);
router.post('/:id/nonaktifkan', ruanganController.nonaktifkan);
router.post('/:id/aktifkan', ruanganController.aktifkan);
router.post('/:id/hapus', ruanganController.hapus);

module.exports = router;