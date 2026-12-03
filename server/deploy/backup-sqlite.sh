#!/usr/bin/env bash
set -euo pipefail

DB_PATH="${DATABASE_PATH:-/opt/hic-rapot/server/data/rapot.sqlite}"
BACKUP_DIR="${BACKUP_DIR:-/opt/hic-rapot/backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"
sqlite3 "$DB_PATH" ".backup '$BACKUP_DIR/rapot-$STAMP.sqlite'"
gzip -f "$BACKUP_DIR/rapot-$STAMP.sqlite"

# Simpan backup 30 hari terakhir
find "$BACKUP_DIR" -name 'rapot-*.sqlite.gz' -mtime +30 -delete
echo "Backup selesai: $BACKUP_DIR/rapot-$STAMP.sqlite.gz"
