#!/usr/bin/env bash
# Audit ulang: bash run.sh [mutant]
# DB_SUFFIX="?connection_limit=1" mencoba calon perbaikan T1 pada uji konkurensi dan authz.
# SRC=<worktree> (hanya dibaca), WORK=<folder sementara>. Semua DB dibuat baru di WORK.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
SRC=${SRC:-/home/dnm/programme/rt-billing-p1}
WORK=${WORK:-$(mktemp -d /tmp/rtbilling-audit.XXXXXX)}
MODE=${1:-normal}
KODE="$WORK/kode"; [ "$MODE" = mutant ] && KODE="$WORK/kode-mutant"
OUT="$WORK/hasil-$MODE"; rm -rf "$KODE" "$OUT"; mkdir -p "$KODE" "$OUT"
tar -C "$SRC" --exclude=.git --exclude=node_modules --exclude=.next --exclude=dist --exclude=.env -cf - . | tar -C "$KODE" -xf -
cp -a "$SRC/node_modules" "$KODE/"
[ -z "$(find "$KODE" -name .env -not -path '*/node_modules/*')" ] || { echo "ada .env di salinan"; exit 1; }
if [ "$MODE" = mutant ]; then  # kontrol kepekaan: tanpa transaksi, uji konkurensi HARUS gagal
  cat > "$KODE/apps/api-server/src/lib/ledger-transaction.ts" <<'TS'
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export function ledgerTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return operation(prisma);
}
TS
fi
export CHECKPOINT_DISABLE=1 PRISMA_HIDE_UPDATE_MESSAGE=1
(cd "$KODE/apps/api-server" && DATABASE_URL="file:$OUT/template.db" "$KODE/node_modules/.bin/prisma" migrate deploy > "$OUT/migrate.log" 2>&1)
export KODE OUT
cd "$KODE/apps/api-server"
cp "$HERE"/{lib,server,concurrency,authz,load,begin}.mjs "$KODE/apps/api-server/"
node --no-warnings --import tsx concurrency.mjs > "$OUT/concurrency.log" 2>&1 || echo "concurrency exit $?"
if [ "$MODE" != mutant ]; then
  for s in begin authz load; do node --no-warnings --import tsx $s.mjs > "$OUT/$s.log" 2>&1 || echo "$s exit $?"; done
fi
echo "hasil: $OUT"
