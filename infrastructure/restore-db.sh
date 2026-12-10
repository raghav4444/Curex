#!/usr/bin/env bash
set -euo pipefail

# Disaster recovery restoration script with integrity verification
TARGET_FILE="${1:-}"
DATABASE_URL="${DATABASE_URL:-postgresql://curex@127.0.0.1:5434/aetherrx_test}"

if [ -z "$TARGET_FILE" ] || [ ! -f "$TARGET_FILE" ]; then
  echo "Usage: $0 <backup-file.sql.gz[.enc]>" >&2
  exit 1
fi

if [ -f "${TARGET_FILE}.sha256" ]; then
  sha256sum -c "${TARGET_FILE}.sha256"
fi

if [[ "$TARGET_FILE" == *.enc ]]; then
  if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
    echo "BACKUP_PASSPHRASE is required to decrypt $TARGET_FILE" >&2
    exit 1
  fi
  openssl enc -d -aes-256-cbc -pbkdf2 -in "$TARGET_FILE" -pass env:BACKUP_PASSPHRASE | gunzip -c | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
else
  gunzip -c "$TARGET_FILE" | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
fi

echo "Database restore verified cleanly into $DATABASE_URL"
