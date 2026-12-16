# Sistem Informasi Inventaris Infrastruktur TI FTI Universitas Andalas

Aplikasi web tugas besar magang Lab TKITI untuk mengelola inventaris aset TI, ruangan, dan laporan kerusakan di Fakultas Teknologi Informasi Universitas Andalas.

## Teknologi yang Digunakan
- Node.js & Express
- EJS & Bootstrap 5 (lokal via `node_modules`)
- MySQL 8 (`mysql2`)
- `express-session`, `bcrypt`, `dotenv`, `express-validator`, `connect-flash`, `express-rate-limit`

## Cara Menjalankan di Laptop (Lokal)

### 1. Siapkan File `.env`
Salin `.env.example` menjadi `.env` (jika belum ada), lalu sesuaikan nilai `DB_PASSWORD` dan `SESSION_SECRET`:
```powershell
Copy-Item .env.example .env
```

Pastikan isi `DB_USER` dan `DB_PASSWORD` pada `.env` sama dengan user MySQL yang akan dibuat pada langkah berikutnya.

### 2. Buat Database, Tabel, dan User Khusus Aplikasi
Buka MySQL client (misalnya MySQL Command Line Client, MySQL Workbench, atau terminal `mysql -u root -p`), lalu jalankan isi file `database/schema.sql`.

Contoh melalui PowerShell (Windows):
```powershell
Get-Content database/schema.sql -Raw | mysql -u root -p
```
Jika MySQL `root` kamu tidak memakai password (misalnya di XAMPP/Laragon), hapus `-p` menjadi `Get-Content database/schema.sql -Raw | mysql -u root`, atau jalankan isi `database/schema.sql` langsung lewat phpMyAdmin / MySQL Workbench.
Catatan: sebelum menjalankan `schema.sql`, ubah password `'GantiPasswordApp123!'` pada bagian `CREATE USER` di `database/schema.sql` agar sama dengan `DB_PASSWORD` di file `.env`.

### 3. Jalankan Seed Data Awal
Pastikan semua dependensi sudah terpasang (`node_modules` tersedia), lalu jalankan:
```powershell
node database/seed.js
```
atau:
```powershell
npm run seed
```
Script ini akan mengisi 1 akun Admin, 8 akun User unit (7 aktif untuk tiap unit operasional, 1 nonaktif; data simulasi), 8 data ruangan awal (`RNG-001` sampai `RNG-008`), 1 ruangan kosong simulasi (`RNG-009`), 44 data aset TI simulasi (`AST-0001` sampai `AST-0044`), dan 24 laporan kerusakan simulasi (`LAP-001` sampai `LAP-024`).

> **Catatan Data Simulasi:** Seluruh data akun demo, 44 data aset TI, dan 24 data laporan kerusakan yang dimasukkan oleh `database/seed.js` hanyalah **data simulasi** untuk keperluan pengembangan dan pengujian aplikasi, bukan data inventaris resmi Fakultas Teknologi Informasi Universitas Andalas.

### 4. Jalankan Server Aplikasi
```powershell
npm start
```
Buka browser lalu akses:
`http://localhost:3000`

## Akun Demo (DATA SIMULASI)
Seluruh akun di bawah ini adalah **data simulasi** untuk keperluan pengujian lokal:

| Role  | Unit / Ruangan                                        | Username          | Password (Simulasi) | Status (Simulasi) |
|-------|-------------------------------------------------------|-------------------|---------------------|-------------------|
| Admin | (Administrator)                                       | `admin`           | `AdminSimulasi123!` | Aktif             |
| User  | Laboratory of System Enterprise                       | `lab_lse`         | `UserSimulasi123!`  | Aktif             |
| User  | Laboratory of System Development                      | `lab_lsd`         | `UserSimulasi123!`  | Aktif             |
| User  | Laboratorium Tata Kelola Infrastruktur TI             | `lab_tkiti`       | `UserSimulasi123!`  | Aktif             |
| User  | Laboratorium Rekayasa Data dan Business Intelligence  | `lab_rdbi`        | `UserSimulasi123!`  | Aktif             |
| User  | Ruang Dosen Sistem Informasi                          | `rng_dosen`       | `UserSimulasi123!`  | Aktif             |
| User  | Laboratorium Data Science                             | `lab_datascience` | `UserSimulasi123!`  | Aktif             |
| User  | Laboratorium Komputer dan Jaringan                    | `lab_jarkom`      | `UserSimulasi123!`  | Aktif             |
| User  | Laboratorium Nonaktif (data simulasi)                 | `lab_nonaktif`    | `UserSimulasi123!`  | Tidak Aktif       |

---

## Deployment di VM Linux (Proxmox)

> **Catatan:** Detail spesifik VM (alamat IP, domain, port publik, dan sertifikat SSL) masih menunggu informasi dari asisten laboratorium (aslab). Langkah di bawah ini adalah panduan standar persiapan di VM Ubuntu/Debian.

1. **Pasang Node.js dan MySQL 8:**
   Pastikan versi Node.js di VM sama dengan yang dipakai di laptop (cek di laptop dengan `node -v`), lalu pasang MySQL Server 8.
2. **Salin file proyek ke VM:**
   Salin folder proyek ke VM **tanpa** menyertakan `.env` dan **tanpa** `node_modules` (misalnya via `git clone` atau `scp`).
3. **Pasang dependensi produksi:**
   ```bash
   npm install --omit=dev
   ```
4. **Buat file `.env` baru di VM:**
   ```bash
   cp .env.example .env
   ```
   Isi `SESSION_SECRET` (minimal 32 karakter acak baru) dan `DB_PASSWORD` dengan nilai **BARU** yang berbeda dari laptop.
5. **Siapkan database dan user khusus:**
   Edit bagian `CREATE USER` pada `database/schema.sql` agar password-nya sama dengan `DB_PASSWORD` di `.env` VM, lalu jalankan:
   ```bash
   mysql -u root -p < database/schema.sql
   ```
6. **Isi data awal (seed) dan amankan akun Admin:**
   ```bash
   npm run seed
   ```
   Setelah seed selesai, **segera ganti password akun `admin` demo** (dan nonaktifkan akun demo yang tidak diperlukan) sebelum aplikasi dipakai.
7. **Jalankan aplikasi secara terus-menerus dengan PM2:**
   ```bash
   sudo npm install -g pm2
   pm2 start app.js --name inventaris-ti-fti
   pm2 save
   pm2 startup
   ```
8. **Opsional: Reverse Proxy dengan Nginx:**
   Jika memakai Nginx di depan aplikasi (misalnya port 80/443 diarahkan ke `http://127.0.0.1:3000`), aktifkan `TRUST_PROXY=1` di `.env`. Jika sudah memakai HTTPS (SSL), aktifkan juga `COOKIE_SECURE=true` di `.env` lalu `pm2 restart inventaris-ti-fti`.

---

## Backup dan Restore Database (VM Linux)

### Menjalankan Backup
Script [scripts/backup.sh](scripts/backup.sh) menjalankan `mysqldump` dengan membaca kredensial dari `.env` atau variabel lingkungan (tanpa menulis password di dalam script) dan menyimpan file hasil ke folder `backups/`.

```bash
chmod +x scripts/backup.sh
./scripts/backup.sh
```
File hasil akan tersimpan di `backups/backup_inventaris_ti_fti_YYYYMMDD_HHMMSS.sql`.

### Uji Restore ke Database Kosong
Untuk memastikan file backup valid dan bisa dipulihkan, uji ke database kosong terpisah (bukan menimpa database aktif):

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS inventaris_restore_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p inventaris_restore_test < backups/backup_inventaris_ti_fti_YYYYMMDD_HHMMSS.sql
mysql -u root -p -e "USE inventaris_restore_test; SHOW TABLES; SELECT COUNT(*) AS total_aset FROM aset;"
```
Setelah selesai verifikasi, database uji dapat dihapus kembali (`DROP DATABASE inventaris_restore_test;`).

---

## Keterbatasan yang Diketahui

1. **Belum ada proteksi token CSRF pada form `POST`:**
   Saat ini hanya mengandalkan atribut cookie `sameSite: 'lax'`. Rencana perbaikan: menambahkan verifikasi token CSRF per sesi memakai modul `crypto` bawaan Node.js atau paket `csrf-csrf`.
2. **Session store masih memakai `MemoryStore` bawaan `express-session`:**
   Cocok untuk demo dan satu proses server, tetapi seluruh sesi akan hilang jika aplikasi di-restart dan tidak mendukung multi-proses. Rencana perbaikan: menggunakan `express-mysql-session` agar sesi tersimpan di MySQL.
3. **Belum memakai middleware `helmet`:**
   Header keamanan HTTP tambahan (seperti `X-Frame-Options` dan `Content-Security-Policy`) belum diatur secara eksplisit. Rencana perbaikan: memasang paket `helmet` setelah memastikan konfigurasi aset Bootstrap lokal berjalan lancar.
