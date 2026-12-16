const { validationResult } = require('express-validator');
const { KATEGORI_ASET, KONDISI_ASET, STATUS_ASET } = require('../config/constants');
const asetModel = require('../models/asetModel');
const { kirimExcel, waktuEksporTeks } = require('../utils/excelExport');

const BATAS_PER_HALAMAN = 10;

function parseIdPositif(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function tujuanRedirect(req, id) {
  if (req.body && req.body.redirect_to === 'detail') {
    return `/aset/${id}`;
  }
  return '/aset';
}

function ambilFilterQuery(query = {}) {
  const rawQ = typeof query.q === 'string' ? query.q.trim() : '';
  const rawKategori = typeof query.kategori === 'string' ? query.kategori.trim() : '';
  const rawRuangan = typeof query.ruangan === 'string' ? query.ruangan.trim() : '';
  const rawKondisi = typeof query.kondisi === 'string' ? query.kondisi.trim() : '';
  const rawStatus = typeof query.status === 'string' ? query.status.trim() : '';

  return {
    q: rawQ,
    kategori: KATEGORI_ASET.includes(rawKategori) ? rawKategori : '',
    ruangan: parseIdPositif(rawRuangan) ? String(parseIdPositif(rawRuangan)) : '',
    kondisi: KONDISI_ASET.includes(rawKondisi) ? rawKondisi : '',
    status: STATUS_ASET.includes(rawStatus) ? rawStatus : ''
  };
}

function ambilInputForm(body = {}) {
  return {
    nama_aset: typeof body.nama_aset === 'string' ? body.nama_aset.trim() : '',
    kategori: typeof body.kategori === 'string' ? body.kategori.trim() : '',
    id_ruangan: body.id_ruangan ? String(body.id_ruangan).trim() : '',
    tahun_perolehan: body.tahun_perolehan !== undefined ? String(body.tahun_perolehan).trim() : '',
    kondisi: typeof body.kondisi === 'string' ? body.kondisi.trim() : ''
  };
}

// Menampilkan daftar aset dengan pencarian, filter dropdown, dan pagination 10 per halaman
async function index(req, res) {
  const isUser = req.session.user.role === 'User';
  const filters = ambilFilterQuery(req.query);
  if (isUser) {
    // Isolasi data aset User ke ruangan unitnya saja (abaikan parameter ?ruangan= dari URL)
    filters.ruangan = req.session.user.id_ruangan ? String(req.session.user.id_ruangan) : '-1';
  }
  const halamanDiminta = Math.max(1, parseInt(req.query.page, 10) || 1);

  try {
    const [totalData, daftarRuangan] = await Promise.all([
      asetModel.countAll(filters),
      isUser ? Promise.resolve([]) : asetModel.findAllRuanganForFilter()
    ]);

    const totalHalaman = Math.max(1, Math.ceil(totalData / BATAS_PER_HALAMAN));
    const halamanSekarang = Math.min(halamanDiminta, totalHalaman);
    const offset = (halamanSekarang - 1) * BATAS_PER_HALAMAN;

    const daftarAset = await asetModel.findAll({
      filters,
      limit: BATAS_PER_HALAMAN,
      offset,
      idUserAktif: isUser ? req.session.user.id_user : null
    });

    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.kategori) params.set('kategori', filters.kategori);
    if (!isUser && filters.ruangan) params.set('ruangan', filters.ruangan);
    if (filters.kondisi) params.set('kondisi', filters.kondisi);
    if (filters.status) params.set('status', filters.status);
    const filterQuery = params.toString() ? `&${params.toString()}` : '';

    return res.render('layouts/main', {
      title: isUser ? 'Data Aset TI' : 'Manajemen Aset TI',
      activeMenu: 'aset',
      contentView: '../aset/index',
      daftarAset,
      daftarRuangan,
      KATEGORI_ASET,
      KONDISI_ASET,
      STATUS_ASET,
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
    console.error('Error memuat daftar aset:', err);
    req.flash('error', 'Gagal memuat data aset TI. Silakan coba lagi.');
    return res.redirect('/dashboard');
  }
}

// Ekspor daftar aset TI ke Excel (.xlsx) mengikuti filter yang sedang dipakai, khusus Admin
async function exportExcel(req, res) {
  const filters = ambilFilterQuery(req.query);

  try {
    const daftarAset = await asetModel.findAllForExport(filters);

    const keterangan = [];
    if (filters.q) keterangan.push(`Pencarian: "${filters.q}"`);
    if (filters.kategori) keterangan.push(`Kategori: ${filters.kategori}`);
    if (filters.ruangan) {
      const ruang = await asetModel.findRuanganById(Number(filters.ruangan));
      keterangan.push(`Ruangan: ${ruang ? `${ruang.kode_ruangan} - ${ruang.nama_ruangan}` : filters.ruangan}`);
    }
    if (filters.kondisi) keterangan.push(`Kondisi: ${filters.kondisi}`);
    if (filters.status) keterangan.push(`Status: ${filters.status}`);

    return await kirimExcel(res, {
      namaFileDasar: 'data_aset_ti',
      namaSheet: 'Data Aset TI',
      judul: 'Data Aset TI - Fakultas Teknologi Informasi Universitas Andalas',
      infoFilter: [
        `Filter: ${keterangan.length > 0 ? keterangan.join('; ') : 'Semua data'}`,
        `Diekspor pada ${waktuEksporTeks()} oleh ${req.session.user.username} | Total: ${daftarAset.length} aset`
      ],
      dibuatOleh: req.session.user.username,
      kolom: [
        { header: 'No', key: 'no', width: 6, tipe: 'angka' },
        { header: 'Kode Aset', key: 'kode_aset', width: 14 },
        { header: 'Nama Aset', key: 'nama_aset', width: 34 },
        { header: 'Kategori', key: 'kategori', width: 22 },
        { header: 'Kode Ruangan', key: 'kode_ruangan', width: 14 },
        { header: 'Nama Ruangan', key: 'nama_ruangan', width: 34 },
        { header: 'Tahun Perolehan', key: 'tahun_perolehan', width: 16, tipe: 'angka' },
        { header: 'Kondisi', key: 'kondisi', width: 16 },
        { header: 'Status', key: 'status_aset', width: 13 },
        { header: 'Jumlah Laporan', key: 'jumlah_laporan', width: 15, tipe: 'angka' }
      ],
      baris: daftarAset.map((a, i) => ({ ...a, no: i + 1 }))
    });
  } catch (err) {
    console.error('Error ekspor Excel aset:', err);
    if (res.headersSent) {
      return res.end();
    }
    req.flash('error', 'Gagal membuat file Excel data aset TI. Silakan coba lagi.');
    return res.redirect('/aset');
  }
}

// Menampilkan detail satu aset beserta jumlah laporan kerusakannya
async function detail(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const aset = await asetModel.findById(id);
    if (!aset) {
      return res.status(404).render('errors/404', {
        title: 'Aset Tidak Ditemukan (404)'
      });
    }

    const isUser = req.session.user.role === 'User';
    // Isolasi per ruangan untuk User: aset milik ruangan lain ditolak dengan 403
    if (isUser && aset.id_ruangan !== req.session.user.id_ruangan) {
      return res.status(403).render('errors/403', {
        title: 'Akses Ditolak (403)'
      });
    }

    const [jumlahSemuaLaporan, daftarLaporanAset] = await Promise.all([
      isUser ? Promise.resolve(0) : asetModel.countSemuaLaporan(id),
      asetModel.findLaporanByAset(id, isUser ? req.session.user.id_user : null)
    ]);
    const jumlahLaporan = isUser ? daftarLaporanAset.length : jumlahSemuaLaporan;

    return res.render('layouts/main', {
      title: `Detail Aset ${aset.kode_aset}`,
      activeMenu: 'aset',
      contentView: '../aset/detail',
      aset,
      jumlahLaporan,
      daftarLaporanAset
    });
  } catch (err) {
    console.error('Error memuat detail aset:', err);
    req.flash('error', 'Gagal memuat detail aset.');
    return res.redirect('/aset');
  }
}

// Menampilkan form tambah aset (memakai view form bersama)
async function showTambah(req, res) {
  try {
    const daftarRuangan = await asetModel.findActiveRuangan();

    return res.render('layouts/main', {
      title: 'Tambah Aset TI',
      activeMenu: 'aset',
      contentView: '../aset/form',
      mode: 'tambah',
      aset: null,
      daftarRuangan,
      KATEGORI_ASET,
      KONDISI_ASET,
      oldInput: {
        nama_aset: '',
        kategori: '',
        id_ruangan: '',
        tahun_perolehan: String(new Date().getFullYear()),
        kondisi: 'Belum Diperiksa'
      },
      errors: []
    });
  } catch (err) {
    console.error('Error membuka form tambah aset:', err);
    req.flash('error', 'Gagal membuka form tambah aset.');
    return res.redirect('/aset');
  }
}

// Memproses tambah aset baru
async function store(req, res) {
  const input = ambilInputForm(req.body);
  const hasilValidasi = validationResult(req);

  if (!hasilValidasi.isEmpty()) {
    try {
      const daftarRuangan = await asetModel.findActiveRuangan();
      return res.status(400).render('layouts/main', {
        title: 'Tambah Aset TI',
        activeMenu: 'aset',
        contentView: '../aset/form',
        mode: 'tambah',
        aset: null,
        daftarRuangan,
        KATEGORI_ASET,
        KONDISI_ASET,
        oldInput: input,
        errors: hasilValidasi.array()
      });
    } catch (err) {
      console.error('Error memuat ruangan saat validasi tambah aset:', err);
      req.flash('error', 'Terjadi gangguan pada server.');
      return res.redirect('/aset');
    }
  }

  try {
    const hasil = await asetModel.create({
      nama_aset: input.nama_aset,
      kategori: input.kategori,
      id_ruangan: Number(input.id_ruangan),
      tahun_perolehan: Number(input.tahun_perolehan),
      kondisi: input.kondisi
    });

    req.flash('success', `Aset "${input.nama_aset}" berhasil ditambahkan dengan kode ${hasil.kode_aset}.`);
    return res.redirect('/aset');
  } catch (err) {
    console.error('Error menambah aset:', err);
    try {
      const daftarRuangan = await asetModel.findActiveRuangan();
      return res.status(400).render('layouts/main', {
        title: 'Tambah Aset TI',
        activeMenu: 'aset',
        contentView: '../aset/form',
        mode: 'tambah',
        aset: null,
        daftarRuangan,
        KATEGORI_ASET,
        KONDISI_ASET,
        oldInput: input,
        errors: [{ msg: 'Terjadi gangguan saat menyimpan aset baru.' }]
      });
    } catch (loadErr) {
      req.flash('error', 'Terjadi gangguan saat menyimpan aset baru.');
      return res.redirect('/aset');
    }
  }
}

// Menampilkan form edit aset (memakai view form bersama)
async function showEdit(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const [aset, daftarRuangan] = await Promise.all([
      asetModel.findById(id),
      asetModel.findActiveRuangan()
    ]);

    if (!aset) {
      return res.status(404).render('errors/404', {
        title: 'Aset Tidak Ditemukan (404)'
      });
    }

    return res.render('layouts/main', {
      title: `Edit Aset ${aset.kode_aset}`,
      activeMenu: 'aset',
      contentView: '../aset/form',
      mode: 'edit',
      aset,
      daftarRuangan,
      KATEGORI_ASET,
      KONDISI_ASET,
      oldInput: {
        nama_aset: aset.nama_aset,
        kategori: aset.kategori,
        id_ruangan: String(aset.id_ruangan),
        tahun_perolehan: String(aset.tahun_perolehan),
        kondisi: aset.kondisi
      },
      errors: []
    });
  } catch (err) {
    console.error('Error memuat form edit aset:', err);
    req.flash('error', 'Gagal membuka halaman edit aset.');
    return res.redirect('/aset');
  }
}

// Memproses edit data aset (kode dan status tidak diubah di sini)
async function update(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const input = ambilInputForm(req.body);

  try {
    const aset = await asetModel.findById(id);
    if (!aset) {
      return res.status(404).render('errors/404', {
        title: 'Aset Tidak Ditemukan (404)'
      });
    }

    const hasilValidasi = validationResult(req);
    if (!hasilValidasi.isEmpty()) {
      const daftarRuangan = await asetModel.findActiveRuangan();
      return res.status(400).render('layouts/main', {
        title: `Edit Aset ${aset.kode_aset}`,
        activeMenu: 'aset',
        contentView: '../aset/form',
        mode: 'edit',
        aset,
        daftarRuangan,
        KATEGORI_ASET,
        KONDISI_ASET,
        oldInput: input,
        errors: hasilValidasi.array()
      });
    }

    await asetModel.update(id, {
      nama_aset: input.nama_aset,
      kategori: input.kategori,
      id_ruangan: Number(input.id_ruangan),
      tahun_perolehan: Number(input.tahun_perolehan),
      kondisi: input.kondisi
    });

    req.flash('success', `Data aset ${aset.kode_aset} berhasil diperbarui.`);
    return res.redirect('/aset');
  } catch (err) {
    console.error('Error memperbarui aset:', err);
    req.flash('error', 'Terjadi gangguan saat memperbarui data aset.');
    return res.redirect(`/aset/${id}/edit`);
  }
}

// Menonaktifkan aset
async function nonaktifkan(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const tujuan = tujuanRedirect(req, id);

  try {
    const aset = await asetModel.findById(id);
    if (!aset) {
      return res.status(404).render('errors/404', {
        title: 'Aset Tidak Ditemukan (404)'
      });
    }

    if (aset.status_aset === 'Tidak Aktif') {
      req.flash('error', `Aset ${aset.kode_aset} sudah berstatus Tidak Aktif.`);
      return res.redirect(tujuan);
    }

    await asetModel.updateStatus(id, 'Tidak Aktif');
    req.flash('success', `Aset ${aset.kode_aset} (${aset.nama_aset}) berhasil dinonaktifkan.`);
    return res.redirect(tujuan);
  } catch (err) {
    console.error('Error menonaktifkan aset:', err);
    req.flash('error', 'Terjadi gangguan saat menonaktifkan aset.');
    return res.redirect(tujuan);
  }
}

// Mengaktifkan kembali aset (wajib ruangan berstatus Aktif)
async function aktifkan(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  const tujuan = tujuanRedirect(req, id);

  try {
    const aset = await asetModel.findById(id);
    if (!aset) {
      return res.status(404).render('errors/404', {
        title: 'Aset Tidak Ditemukan (404)'
      });
    }

    // Pengecekan wajib di backend: ruangan nonaktif tidak boleh berisi aset aktif
    if (aset.status_ruangan !== 'Aktif') {
      req.flash('error', 'Aset belum dapat diaktifkan karena ruangannya tidak aktif');
      return res.redirect(tujuan);
    }

    if (aset.status_aset === 'Aktif') {
      req.flash('success', `Aset ${aset.kode_aset} sudah berstatus Aktif.`);
      return res.redirect(tujuan);
    }

    await asetModel.updateStatus(id, 'Aktif');
    req.flash('success', `Aset ${aset.kode_aset} (${aset.nama_aset}) berhasil diaktifkan kembali.`);
    return res.redirect(tujuan);
  } catch (err) {
    console.error('Error mengaktifkan aset:', err);
    req.flash('error', 'Terjadi gangguan saat mengaktifkan aset.');
    return res.redirect(tujuan);
  }
}

// Menghapus aset secara permanen (hanya boleh jika tidak ada laporan sama sekali, termasuk arsip)
async function hapus(req, res) {
  const id = parseIdPositif(req.params.id);
  if (!id) {
    return res.status(404).render('errors/404', {
      title: 'Halaman Tidak Ditemukan (404)'
    });
  }

  try {
    const aset = await asetModel.findById(id);
    if (!aset) {
      return res.status(404).render('errors/404', {
        title: 'Aset Tidak Ditemukan (404)'
      });
    }

    // Pengecekan wajib di backend: sertakan laporan yang is_deleted = 1
    const jumlahLaporan = await asetModel.countSemuaLaporan(id);
    if (jumlahLaporan > 0) {
      req.flash('error', 'Aset tidak dapat dihapus karena sudah memiliki laporan kerusakan');
      return res.redirect('/aset');
    }

    await asetModel.deleteById(id);
    req.flash('success', `Aset ${aset.kode_aset} (${aset.nama_aset}) berhasil dihapus permanen.`);
    return res.redirect('/aset');
  } catch (err) {
    console.error('Error menghapus aset:', err);
    const pesan = err.code === 'ER_ROW_IS_REFERENCED_2'
      ? 'Aset tidak dapat dihapus karena sudah memiliki laporan kerusakan'
      : 'Terjadi gangguan saat menghapus aset.';
    req.flash('error', pesan);
    return res.redirect('/aset');
  }
}

module.exports = {
  index,
  exportExcel,
  detail,
  showTambah,
  store,
  showEdit,
  update,
  nonaktifkan,
  aktifkan,
  hapus
};
