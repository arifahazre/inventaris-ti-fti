const ExcelJS = require('exceljs');

const WARNA_HEADER = 'FF1E40AF'; // sama dengan --color-primary di style.css
const WARNA_JUDUL = 'FF0F2557';
const WARNA_BARIS_GANJIL = 'FFF8FAFC';
const BORDER_TIPIS = { style: 'thin', color: { argb: 'FFCBD5E1' } };

// Mengubah Date dari mysql2 (waktu lokal server) menjadi Date yang ditampilkan Excel sama persis
function keWaktuExcel(nilai) {
    if (!nilai) return '';
    const d = new Date(nilai);
    if (Number.isNaN(d.getTime())) return '';
    return new Date(Date.UTC(
        d.getFullYear(), d.getMonth(), d.getDate(),
        d.getHours(), d.getMinutes(), d.getSeconds()
    ));
}

// Nama file aman: namadasar_YYYY-MM-DD.xlsx
function namaFile(dasar) {
    const sekarang = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const tanggal = `${sekarang.getFullYear()}-${p(sekarang.getMonth() + 1)}-${p(sekarang.getDate())}`;
    return `${dasar}_${tanggal}.xlsx`;
}

async function kirimExcel(res, { namaFileDasar, namaSheet, judul, infoFilter = [], kolom, baris, dibuatOleh }) {
    const wb = new ExcelJS.Workbook();
    wb.creator = dibuatOleh || 'Sistem Inventaris TI FTI';
    wb.created = new Date();

    const ws = wb.addWorksheet(namaSheet, {
        views: [{ showGridLines: false }]
    });

    const jumlahKolom = kolom.length;

    // Baris judul
    ws.mergeCells(1, 1, 1, jumlahKolom);
    const sel = ws.getCell(1, 1);
    sel.value = judul;
    sel.font = { name: 'Calibri', size: 14, bold: true, color: { argb: WARNA_JUDUL } };
    sel.alignment = { vertical: 'middle', horizontal: 'left' };
    ws.getRow(1).height = 24;

    // Baris keterangan (filter, waktu ekspor, jumlah data)
    infoFilter.forEach((teks, i) => {
        const r = 2 + i;
        ws.mergeCells(r, 1, r, jumlahKolom);
        const c = ws.getCell(r, 1);
        c.value = teks;
        c.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF475569' } };
        c.alignment = { vertical: 'middle', horizontal: 'left' };
    });

    const barisHeader = 2 + infoFilter.length + 1; // satu baris kosong sebelum header

    // Header tabel
    const header = ws.getRow(barisHeader);
    kolom.forEach((k, i) => {
        const c = header.getCell(i + 1);
        c.value = k.header;
        c.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WARNA_HEADER } };
        c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        c.border = { top: BORDER_TIPIS, left: BORDER_TIPIS, bottom: BORDER_TIPIS, right: BORDER_TIPIS };
        ws.getColumn(i + 1).width = k.width || 18;
    });
    header.height = 26;

    // Data
    baris.forEach((data, idx) => {
        const row = ws.getRow(barisHeader + 1 + idx);
        kolom.forEach((k, i) => {
            const c = row.getCell(i + 1);
            let nilai = data[k.key];
            if (k.tipe === 'tanggal') {
                nilai = keWaktuExcel(nilai);
                c.numFmt = 'dd/mm/yyyy hh:mm';
            } else if (k.tipe === 'angka') {
                nilai = nilai === null || nilai === undefined || nilai === '' ? '' : Number(nilai);
            } else if (nilai === null || nilai === undefined) {
                nilai = '';
            } else {
                // Paksa jadi string agar teks seperti "=1+1" tidak pernah dianggap rumus
                nilai = String(nilai);
            }
            c.value = nilai;
            c.font = { name: 'Calibri', size: 10 };
            c.alignment = {
                vertical: 'top',
                horizontal: k.align || (k.tipe === 'angka' || k.tipe === 'tanggal' ? 'center' : 'left'),
                wrapText: Boolean(k.wrap)
            };
            c.border = { top: BORDER_TIPIS, left: BORDER_TIPIS, bottom: BORDER_TIPIS, right: BORDER_TIPIS };
            if (idx % 2 === 1) {
                c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WARNA_BARIS_GANJIL } };
            }
        });
    });

    // Kalau tidak ada data, beri keterangan agar file tidak tampak rusak
    if (baris.length === 0) {
        const r = barisHeader + 1;
        ws.mergeCells(r, 1, r, jumlahKolom);
        const c = ws.getCell(r, 1);
        c.value = 'Tidak ada data yang sesuai dengan filter.';
        c.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
        c.alignment = { horizontal: 'center' };
    }

    // Freeze header, filter otomatis, dan orientasi cetak
    ws.views = [{ state: 'frozen', ySplit: barisHeader, showGridLines: false }];
    if (baris.length > 0) {
        ws.autoFilter = {
            from: { row: barisHeader, column: 1 },
            to: { row: barisHeader + baris.length, column: jumlahKolom }
        };
    }
    ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${namaFile(namaFileDasar)}"`);
    res.setHeader('Cache-Control', 'no-store');

    await wb.xlsx.write(res);
    res.end();
}

// Format waktu ekspor untuk baris keterangan
function waktuEksporTeks() {
    return new Date().toLocaleString('id-ID', {
        day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
}

module.exports = { kirimExcel, waktuEksporTeks };