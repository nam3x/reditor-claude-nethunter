#!/usr/bin/env bash
# Render per potongan (aman RAM HP; render penuh bisa kena OOM/SIGKILL), lalu gabung + mux audio.
# Pemakaian (dari studio/): bash scripts/render_chunks.sh [Komposisi=ShortsBeat] [FRAME_PER_POTONGAN=300] [versi=v1]
#   Render ulang satu potongan saja: hapus out/parts/<Komposisi>/p_A-B.mp4 lalu jalankan lagi (yang ada dilewati).
set -euo pipefail
COMP="${1:-ShortsBeat}"; CHUNK="${2:-300}"; VER="${3:-v1}"
cd "$(dirname "$0")/.."
# folder potongan per komposisi + proyek (potongan proyek lain tidak terpakai ulang secara keliru)
TAG=$(python3 - "$COMP" <<'PY'
import json, re, sys
if sys.argv[1] == "ShortsBeat":
    print("")
else:
    t = json.load(open("src/timeline.generated.json"))
    print(re.sub(r"[^a-z0-9]+", "-", (t.get("projectTitle") or "").lower()).strip("-"))
PY
)
PARTS="out/parts/$COMP${TAG:+_$TAG}"
mkdir -p "$PARTS"
TOTAL=$(python3 - "$COMP" <<'PY'
import json, sys
c = sys.argv[1]
if c == "ShortsBeat":
    print(json.load(open("src/shorts.data.json"))["totalF"])
else:
    t = json.load(open("src/timeline.generated.json"))
    print(t["highlightDurationInFrames"] if c == "HighlightVertical" else t["fullDurationInFrames"])
PY
)
CONC="${REDITOR_CONCURRENCY:-2}"
# Audio yang di-mux utuh di akhir: ShortsBeat = master musik; story (tanpa musik) = VO apa adanya.
# Story dengan musik: audio ikut dirender per potongan (mix VO + musik ada di komposisi).
AUDIO=$(python3 - "$COMP" <<'PY'
import json, sys
c = sys.argv[1]
if c == "ShortsBeat":
    print(json.load(open("src/shorts.data.json")).get("audio") or "")
elif c != "HighlightVertical":
    t = json.load(open("src/timeline.generated.json"))
    print(t.get("audioPath") or "" if not t.get("musicPath") else "")
PY
)
echo "Komposisi $COMP: $TOTAL frame, potongan $CHUNK frame, concurrency $CONC"
: > "$PARTS/parts.txt"
s=0
while [ "$s" -lt "$TOTAL" ]; do
  e=$(( s + CHUNK - 1 )); [ "$e" -ge "$TOTAL" ] && e=$(( TOTAL - 1 ))
  f="$PARTS/p_${s}-${e}.mp4"
  if [ ! -s "$f" ]; then
    echo "[render] frame $s-$e"
    MUTE=""; [ -n "$AUDIO" ] && MUTE="--muted"   # audio utuh di-mux di akhir (tanpa sambungan per potongan)
    npx remotion render src/index.ts "$COMP" "$f" --codec=h264 --crf=18 --concurrency="$CONC" $MUTE \
      --frames="$s-$e" --offthreadvideo-cache-size-in-bytes=400000000 --log=error
  else
    echo "[lewat] $f sudah ada"
  fi
  echo "file 'p_${s}-${e}.mp4'" >> "$PARTS/parts.txt"
  s=$(( e + 1 ))
done
OUT="out/${COMP}_${VER}.mp4"
if [ -n "$AUDIO" ] && [ -f "public/$AUDIO" ]; then
  ffmpeg -v error -y -f concat -safe 0 -i "$PARTS/parts.txt" -i "public/$AUDIO" -map 0:v -map 1:a \
    -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -r 30 -af apad -c:a aac -b:a 256k -movflags +faststart -shortest "$OUT"
else  # komposisi lain: audio (VO + musik) ikut dirender per potongan
  ffmpeg -v error -y -f concat -safe 0 -i "$PARTS/parts.txt" -c:v copy -c:a aac -b:a 192k -movflags +faststart "$OUT"
fi
ffprobe -v error -show_entries format=duration:stream=codec_type,width,height,r_frame_rate -of compact=p=0 "$OUT"
echo "Selesai: studio/$OUT"
