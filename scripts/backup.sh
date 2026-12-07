#!/usr/bin/env bash
# Backup diário do banco SQLite do Rotina Vitor.
# Usa a API de backup do SQLite dentro do container (cópia consistente mesmo com o app rodando),
# comprime e guarda em ./backups, mantendo os últimos KEEP_DAYS dias.
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="$APP_DIR/backups"
KEEP_DAYS="${KEEP_DAYS:-30}"
STAMP="$(TZ=America/Campo_Grande date +%F-%H%M)"
TMP_NAME=".backup-tmp.db"

cd "$APP_DIR"
mkdir -p "$BACKUP_DIR"

docker compose exec -T app node -e "
  const Database = require('better-sqlite3');
  const db = new Database('/app/data/rotina.db', { readonly: true });
  db.backup('/app/data/$TMP_NAME')
    .then(() => {
      db.close();
      // Cópia autocontida (sem arquivos -wal/-shm ao lado).
      const copy = new Database('/app/data/$TMP_NAME');
      copy.pragma('journal_mode = DELETE');
      copy.close();
    })
    .catch((e) => { console.error(e); process.exit(1); });
"

# Confere a integridade da cópia antes de guardar.
docker compose exec -T app node -e "
  const db = require('better-sqlite3')('/app/data/$TMP_NAME', { readonly: true });
  const r = db.pragma('integrity_check', { simple: true });
  if (r !== 'ok') { console.error('integrity_check:', r); process.exit(1); }
"

rm -f "data/$TMP_NAME-wal" "data/$TMP_NAME-shm"
mv "data/$TMP_NAME" "$BACKUP_DIR/rotina-$STAMP.db"
gzip -f "$BACKUP_DIR/rotina-$STAMP.db"

find "$BACKUP_DIR" -name 'rotina-*.db.gz' -type f -mtime +"$KEEP_DAYS" -delete

echo "$(date '+%F %T') backup ok: backups/rotina-$STAMP.db.gz ($(du -h "$BACKUP_DIR/rotina-$STAMP.db.gz" | cut -f1))"
