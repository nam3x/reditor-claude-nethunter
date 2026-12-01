#!/usr/bin/env bash
# bersihkan-root.sh — cari sisa instalasi/duplikat reditor di /root (atau $HOME) dan file sementara proyek.
# Default HANYA menampilkan daftar (aman). Hapus sungguhan: bash install/bersihkan-root.sh --hapus
# (tiap folder di luar proyek tetap ditanya satu per satu).
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BASE="${REDITOR_BERSIH_BASE:-$HOME}"
HAPUS=0; [ "${1:-}" = "--hapus" ] && HAPUS=1
LOG="$ROOT/out/bersihkan-$(date +%Y%m%d-%H%M%S).txt"; mkdir -p "$ROOT/out"
say(){ printf '\033[36m%s\033[0m\n' "$*"; }

say "== A. Di dalam proyek ($ROOT): artefak & sisa Kantor 3D =="
DALAM=()
for p in kantor/node_modules kantor/dist kantor/src kantor/scripts kantor/index.html kantor/package.json \
         kantor/package-lock.json kantor/tsconfig.json kantor/tsconfig.tsbuildinfo kantor/vite.config.ts kantor/AGENTS.md \
         .reditor-work studio/out; do
  [ -e "$ROOT/$p" ] && DALAM+=("$ROOT/$p")
done
while IFS= read -r f; do DALAM+=("$f"); done < <(find "$ROOT" -path "$ROOT/.git" -prune -o \
  \( -name '__pycache__' -o -name '*.pyc' -o -name '*.tmp' -o -name '*.orig' -o -name '*.rej' -o -name '*~' \) -print 2>/dev/null)
if [ -f "$ROOT/kantor/src/laporan.json" ] && [ ! -f "$ROOT/kantor/laporan.json" ]; then
  echo "  (laporan agen lama akan dipindah ke kantor/laporan.json sebelum kantor/src dihapus)"
fi
for p in "${DALAM[@]}"; do du -sh "$p" 2>/dev/null; done
[ ${#DALAM[@]} -eq 0 ] && echo "  bersih"

say "== B. Di $BASE: salinan/duplikat repo reditor & template lama =="
LUAR=()
while IFS= read -r g; do
  d="$(dirname "$g")"; [ "$(readlink -f "$d")" = "$(readlink -f "$ROOT")" ] && continue
  url="$(git -C "$d" remote get-url origin 2>/dev/null || true)"
  case "$url$d" in *reditor*|*kantor-ai-template*) LUAR+=("$d");; esac
done < <(find "$BASE" -maxdepth 3 -name .git -type d -not -path '*/node_modules/*' 2>/dev/null)
for d in "$BASE"/kantor-ai-template* "$BASE"/reditor-claude-nethunter-* "$BASE"/reditor-claude-nethunter.bak* "$BASE"/*.zip; do
  [ -e "$d" ] || continue
  case "$d" in *reditor*|*kantor-ai*) ;; *) continue;; esac
  [[ " ${LUAR[*]-} " == *" $d "* ]] || LUAR+=("$d")
done
for d in "${LUAR[@]}"; do
  st=""; [ -d "$d/.git" ] && st="$(git -C "$d" status --porcelain 2>/dev/null | wc -l) perubahan belum di-commit"
  printf '  %s  %s  %s\n' "$(du -sh "$d" 2>/dev/null | cut -f1)" "$d" "$st"
done
[ ${#LUAR[@]} -eq 0 ] && echo "  tidak ada duplikat"

if [ $HAPUS -eq 0 ]; then
  echo; echo "Mode lihat saja. Untuk menghapus: bash install/bersihkan-root.sh --hapus"; exit 0
fi

{
  echo "# dihapus $(date)"
  [ -f "$ROOT/kantor/src/laporan.json" ] && [ ! -f "$ROOT/kantor/laporan.json" ] && mv "$ROOT/kantor/src/laporan.json" "$ROOT/kantor/laporan.json"
  for p in "${DALAM[@]}"; do [ -e "$p" ] && rm -rf -- "$p" && echo "$p"; done
  for d in "${LUAR[@]}"; do
    read -r -p "Hapus $d ? [y/N] " j </dev/tty
    [ "$j" = "y" ] && rm -rf -- "$d" && echo "$d"
  done
} | tee "$LOG"
echo "Daftar yang dihapus: $LOG"
