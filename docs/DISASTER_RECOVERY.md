# Backup, Restore & Disaster Recovery Procedures

## Encrypted Backups

Run scheduled or manual encrypted backups using:

```bash
BACKUP_PASSPHRASE="<secret>" ./infrastructure/backup-db.sh
```

This creates a gzipped `pg_dump`, encrypts it with `AES-256-CBC` (`-pbkdf2`), and writes a `.sha256` verification digest.

## Verified Restoration

Restore and verify checksum integrity into a target database:

```bash
BACKUP_PASSPHRASE="<secret>" DATABASE_URL="postgresql://..." ./infrastructure/restore-db.sh ./storage/backups/aetherrx_<timestamp>.sql.gz.enc
```

Super Admin can inspect verified backup manifests inside `/super-admin` under **Platform & DR**.
