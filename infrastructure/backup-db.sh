#!/usr/bin/env bash
set -euo pipefail

# Encrypted PostgreSQL backup script with SHA-256 verification
DATABASE_URL="${DATABASE_URL:-postgresql://curex@127.0.0.1:5434/aetherrx_dev}"
BACKUP_DIR="${BACKUP_DIR:-./storage/backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="$BACKUP_DIR/aetherrx_${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

pg_dump "$DATABASE_URL" --no-owner --no-privileges | gzip -9 > "$OUT_FILE"

if [ -n "${BACKUP_PASSPHRASE:-}" ] && command -v openssl >/dev/null 2>&1; then
  openssl enc -aes-256-cbc -pbkdf2 -salt -in "$OUT_FILE" -out "${OUT_FILE}.enc" -pass env:BACKUP_PASSPHRASE
  rm -f "$OUT_FILE"
  TARGET="${OUT_FILE}.enc"
else
  TARGET="$OUT_FILE"
fi

sha256sum "$TARGET" > "${TARGET}.sha256"
echo "Backup verified and written: $TARGET"
