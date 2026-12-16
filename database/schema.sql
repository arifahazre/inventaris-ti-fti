-- PERINGATAN PENTING:
-- PASSWORD 'GantiPasswordApp123!' PADA PERINTAH CREATE USER DI BAWAH HANYA PLACEHOLDER!
-- WAJIB DIGANTI DENGAN PASSWORD KUAT DAN DISAMAKAN DENGAN DB_PASSWORD DI FILE .env,
-- TERUTAMA SEBELUM DIJALANKAN DI VM ATAU SERVER PRODUKSI.

-- Skema Database: Sistem Informasi Inventaris Infrastruktur TI FTI Universitas Andalas
-- Jalankan file ini menggunakan MySQL client (sebagai user yang memiliki hak CREATE DATABASE & CREATE USER)

CREATE DATABASE IF NOT EXISTS inventaris_ti_fti
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE inventaris_ti_fti;

-- 1. Tabel ruangan (kode_ruangan boleh NULL saat INSERT awal, lalu di-UPDATE jadi RNG-001 dst)
CREATE TABLE IF NOT EXISTS ruangan (
  id_ruangan INT AUTO_INCREMENT PRIMARY KEY,
  kode_ruangan VARCHAR(20) NULL UNIQUE,
  nama_ruangan VARCHAR(150) NOT NULL UNIQUE,
  status_ruangan ENUM('Aktif', 'Tidak Aktif') NOT NULL DEFAULT 'Aktif'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabel users (akun satu per unit ruangan untuk User, atau Admin dengan id_ruangan NULL)
CREATE TABLE IF NOT EXISTS users (
  id_user INT AUTO_INCREMENT PRIMARY KEY,
  nama_unit VARCHAR(100) NULL,
  id_ruangan INT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('Admin', 'User') NOT NULL,
  status_akun ENUM('Aktif', 'Tidak Aktif') NOT NULL DEFAULT 'Aktif',
  CONSTRAINT fk_users_ruangan
    FOREIGN KEY (id_ruangan) REFERENCES ruangan(id_ruangan)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabel aset (kode_aset boleh NULL saat INSERT awal, lalu di-UPDATE jadi AST-0001 dst)
CREATE TABLE IF NOT EXISTS aset (
  id_aset INT AUTO_INCREMENT PRIMARY KEY,
  kode_aset VARCHAR(20) NULL UNIQUE,
  nama_aset VARCHAR(150) NOT NULL,
  kategori ENUM(
    'Komputer / PC / AIO',
    'Laptop',
    'Monitor',
    'Printer',
    'Scanner',
    'Proyektor / TV',
    'Perangkat Jaringan',
    'UPS',
    'Lainnya'
  ) NOT NULL,
  id_ruangan INT NOT NULL,
  tahun_perolehan SMALLINT NOT NULL,
  kondisi ENUM('Baik', 'Rusak Ringan', 'Rusak Berat', 'Belum Diperiksa') NOT NULL DEFAULT 'Belum Diperiksa',
  status_aset ENUM('Aktif', 'Tidak Aktif') NOT NULL DEFAULT 'Aktif',
  CONSTRAINT fk_aset_ruangan
    FOREIGN KEY (id_ruangan) REFERENCES ruangan(id_ruangan)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabel laporan_kerusakan (kode_laporan boleh NULL saat INSERT awal, lalu di-UPDATE jadi LAP-001 dst)
CREATE TABLE IF NOT EXISTS laporan_kerusakan (
  id_laporan INT AUTO_INCREMENT PRIMARY KEY,
  kode_laporan VARCHAR(20) NULL UNIQUE,
  id_aset INT NOT NULL,
  id_user INT NOT NULL,
  tanggal_laporan DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deskripsi_kerusakan TEXT NOT NULL,
  alasan_batal TEXT NULL,
  status_laporan ENUM('Menunggu', 'Diproses', 'Selesai', 'Ditolak', 'Dibatalkan') NOT NULL DEFAULT 'Menunggu',
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_laporan_aset
    FOREIGN KEY (id_aset) REFERENCES aset(id_aset)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_laporan_user
    FOREIGN KEY (id_user) REFERENCES users(id_user)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- User MySQL khusus aplikasi (bukan root) dengan hak akses terbatas ke database ini saja.
-- Ganti 'GantiPasswordApp123!' dengan password yang sama seperti DB_PASSWORD di file .env Anda.
CREATE USER IF NOT EXISTS 'inventaris_app'@'localhost' IDENTIFIED BY 'GantiPasswordApp123!';
GRANT SELECT, INSERT, UPDATE, DELETE ON inventaris_ti_fti.* TO 'inventaris_app'@'localhost';
FLUSH PRIVILEGES;
