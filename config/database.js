const mysql = require('mysql2/promise');
require('dotenv').config();

// Membuat connection pool agar koneksi MySQL bisa dipakai ulang secara efisien
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'inventaris_ti_fti',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  allowPublicKeyRetrieval: ['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
});

module.exports = pool;
