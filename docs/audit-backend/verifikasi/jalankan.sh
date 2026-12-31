#!/usr/bin/env bash
# bash jalankan.sh [23|main]   Selalu bekerja pada salinan baru; repo asli tidak disentuh.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); SASARAN=${1:-23}; SRC=${SRC:-/home/dnm/programme/rt-billing-p1}
WORK=${WORK:-$(mktemp -d "$HERE/../kerja/XXXXXX")}; K="$WORK/kode-$SASARAN"; rm -rf "$K"; mkdir -p "$K"
if [ "$SASARAN" = main ]; then git -C "$SRC" archive origin/main | tar -C "$K" -xf -; else tar -C "$SRC" --exclude=.git --exclude=node_modules --exclude=.env -cf - . | tar -C "$K" -xf -; fi
cp -a --reflink=auto "$SRC/node_modules" "$K/"
[ -z "${PATCH:-}" ] || (cd "$K" && patch -p1 --quiet < "$PATCH")
export CHECKPOINT_DISABLE=1 PRISMA_HIDE_UPDATE_MESSAGE=1 SASARAN
cd "$K/apps/api-server"; mkdir -p verifikasi; cp "$HERE"/{server.ts,regresi-keamanan.test.ts} verifikasi/
"$K/node_modules/.bin/prisma" generate >/dev/null
if [ "${BAWAAN:-}" = 1 ]; then node --import tsx --test --test-concurrency=1 tests/*.test.ts; else node --import tsx --test --test-reporter=spec verifikasi/regresi-keamanan.test.ts; fi
