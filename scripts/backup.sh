#!/usr/bin/env bash
# Script backup database MySQL untuk VM Linux
# Kredensial TIDAK ditulis di file ini: membaca dari variabel lingkungan / .env (atau ~/.my.cnf)

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUP_DIR="$PROJECT_DIR/backups"

# Jika .env tersedia dan variabel DB_* belum di-export, muat dari .env
if [ -f "$PROJECT_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$PROJECT_DIR/.env"
  set +a
fi

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:-inventaris_ti_fti}"
DB_USER="${DB_USER:-}"
DB_PASSWORD="${DB_PASSWORD:-}"

mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="$BACKUP_DIR/backup_${DB_NAME}_${TIMESTAMP}.sql"

# Gunakan MYSQL_PWD sementara agar password tidak terlihat di daftar proses (ps)
# Jika DB_USER/DB_PASSWORD kosong, mysqldump otomatis memakai konfigurasi ~/.my.cnf
if [ -n "$DB_PASSWORD" ]; then
  export MYSQL_PWD="$DB_PASSWORD"
fi

DUMP_ARGS=(
  "--host=$DB_HOST"
  "--port=$DB_PORT"
  "--single-transaction"
  "--no-tablespaces"
  "--routines"
  "--triggers"
)

if [ -n "$DB_USER" ]; then
  DUMP_ARGS+=("--user=$DB_USER")
fi

mysqldump "${DUMP_ARGS[@]}" "$DB_NAME" > "$BACKUP_FILE"

unset MYSQL_PWD || true

echo "Backup berhasil disimpan ke: $BACKUP_FILE"
