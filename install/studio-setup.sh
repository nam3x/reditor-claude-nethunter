#!/usr/bin/env bash
# studio-setup.sh — pasang / perbarui Studio Film Cetakinds ke dalam repo reditor (Kali NetHunter).
#
#   bash install/studio-setup.sh [--target /root/reditor-claude-nethunter] [--apt] [--kering]
#
# Bisa dijalankan dari folder paket hasil ekstrak zip ATAU dari dalam repo reditor (reditor-studio setup).
#   1. Cari repo reditor (bin/reditor). Tidak ketemu -> berhenti.
#   2. Salin berkas Studio Film ke repo. Berkas/folder dengan nama sama DIGANTI versi baru; yang lama diarsipkan
#      ke .reditor-work/arsip-studio/<waktu>/ (bisa dipulihkan).
#   3. Rapikan sisa versi lama: pipeline/ (diarsipkan), film/<slug> (dipindah ke studio/projects/<slug>), vendor-repos/ (-> vendor/).
#   4. Skill dengan nama sama di .claude/skills proyek atau ~/.claude/skills DIGANTI (yang lama diarsipkan).
#   5. Repo sumber ke vendor/, alat npm ke vendor/node, kompositor (editor/kompositor), rea-video, gallery-dl, yt-dlp.
#   --apt     ikut apt-get install ffmpeg git python3-venv chromium (butuh root di chroot)
#   --kering  hanya tampilkan apa yang akan dilakukan
set -uo pipefail
KERING=0; APT=0; TARGET=""
while [ $# -gt 0 ]; do case "$1" in
  --kering) KERING=1;; --apt) APT=1;; --target) TARGET="$2"; shift;;
  -h|--help) sed -n 2,16p "$0"; exit 0;; *) echo "flag tidak dikenal: $1"; exit 2;; esac; shift; done

SRC="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)"
ada_reditor(){ [ -n "$1" ] && [ -f "$1/bin/reditor" ]; }
for c in "$TARGET" "${REDITOR_ROOT:-}" "$SRC" "$(pwd)" /root/reditor-claude-nethunter "$HOME/reditor-claude-nethunter"; do
  if ada_reditor "$c"; then TARGET="$(cd "$c" && pwd)"; break; fi; done
ada_reditor "$TARGET" || { echo "[gagal] repo reditor tidak ditemukan (tidak ada bin/reditor). Pakai: --target /path/reditor-claude-nethunter"; exit 1; }

TS="$(date +%Y%m%d-%H%M%S)"
ARSIP="$TARGET/.reditor-work/arsip-studio/$TS"
VENDOR="$TARGET/vendor"
SKILLS="$TARGET/.claude/skills"
LOG="$TARGET/.reditor-work/studio-setup.log"
mkdir -p "$TARGET/.reditor-work"; : > "$LOG"
ok(){ echo "[ok] $*" | tee -a "$LOG"; }
ganti_log(){ echo "[ganti] $*" | tee -a "$LOG"; }
gagal(){ echo "[gagal] $*" | tee -a "$LOG"; }
manual(){ echo "[manual] $*" | tee -a "$LOG"; }
run(){ echo "  \$ $*"; [ "$KERING" = 1 ] && return 0; "$@" >>"$LOG" 2>&1; }
arsipkan(){ # arsipkan <path absolut> : pindahkan ke arsip dengan struktur yang sama
  local p="$1" rel="${1#$TARGET/}"; [ -e "$p" ] || [ -L "$p" ] || return 0
  [[ "$p" == "$HOME"/* && "$p" != "$TARGET"/* ]] && rel="home/${p#$HOME/}"
  run mkdir -p "$(dirname "$ARSIP/$rel")" && run mv "$p" "$ARSIP/$rel"
}
SUDO=""; [ "$(id -u)" != 0 ] && command -v sudo >/dev/null && SUDO="sudo"

echo "== Studio Film Cetakinds -> $TARGET"
ok "reditor terdeteksi: $TARGET$( [ -d "$SKILLS/reditor-nethunter" ] && echo ' (skill reditor-nethunter ada)')"

# 0. alat dasar
if [ "$APT" = 1 ]; then run $SUDO apt-get update -qq && run $SUDO apt-get install -y -qq ffmpeg git python3-venv chromium && ok "apt: ffmpeg git python3-venv chromium"; fi
for t in git node npm python3 ffmpeg; do command -v $t >/dev/null || gagal "$t tidak ada (pasang dulu; --apt untuk ffmpeg/git/python3-venv/chromium)"; done

# 1. berkas Studio Film (nama sama -> diganti, lama diarsipkan)
BERKAS=(bin/reditor-studio kantor/studio_film.py kantor/studio_film.json kantor/studio.env.contoh editor/kompositor install/studio-setup.sh docs/studio-film)
if [ "$SRC" = "$TARGET" ]; then ok "berkas sudah berada di repo (dijalankan dari dalam reditor)"
else
  for b in "${BERKAS[@]}"; do
    [ -e "$SRC/$b" ] || { gagal "paket tidak lengkap: $b"; continue; }
    if [ -e "$TARGET/$b" ]; then
      nm=""; [ "$b" = editor/kompositor ] && [ -d "$TARGET/$b/node_modules" ] && nm=1 && run mv "$TARGET/$b/node_modules" "$TARGET/.reditor-work/kompositor-node_modules.$TS"
      arsipkan "$TARGET/$b"; run mkdir -p "$(dirname "$TARGET/$b")"; run cp -r "$SRC/$b" "$TARGET/$b"
      [ -n "$nm" ] && run mv "$TARGET/.reditor-work/kompositor-node_modules.$TS" "$TARGET/$b/node_modules"
      ganti_log "$b (versi lama di .reditor-work/arsip-studio/$TS/)"
    else run mkdir -p "$(dirname "$TARGET/$b")" && run cp -r "$SRC/$b" "$TARGET/$b" && ok "baru: $b"; fi
  done
fi
run chmod +x "$TARGET/bin/reditor-studio" "$TARGET/kantor/studio_film.py" "$TARGET/install/studio-setup.sh"

# 2. sisa versi lama paket ini
if [ -d "$TARGET/pipeline" ]; then arsipkan "$TARGET/pipeline"; ganti_log "pipeline/ (versi lama) diarsipkan; diganti bin/reditor-studio + kantor/ + editor/kompositor"; fi
if [ -d "$TARGET/vendor-repos" ]; then
  if [ -d "$VENDOR" ]; then arsipkan "$TARGET/vendor-repos"; else run mv "$TARGET/vendor-repos" "$VENDOR"; fi; ganti_log "vendor-repos/ -> vendor/"; fi
if [ -d "$TARGET/film" ]; then
  for f in "$TARGET"/film/*/; do [ -d "$f" ] || continue; s=$(basename "$f"); d="$TARGET/studio/projects/$s"
    if [ -e "$d/status-studio.json" ]; then manual "film/$s tidak dipindah: studio/projects/$s sudah punya Studio Film"; continue; fi
    run mkdir -p "$d" && run cp -rn "$f." "$d/" && { [ -f "$d/status.json" ] && run mv "$d/status.json" "$d/status-studio.json"; [ -d "$d/referensi-pin" ] && run mv "$d/referensi-pin" "$d/referensi-unduh"; true; } \
      && ganti_log "film/$s -> studio/projects/$s"; done
  arsipkan "$TARGET/film"
fi

# 3. repo sumber (salinan tipis) -> vendor/
mkdir -p "$VENDOR"
klon(){ local r=$1 d=$2; shift 2
  if [ -d "$VENDOR/$d/.git" ]; then run git -C "$VENDOR/$d" sparse-checkout set --no-cone "$@" && run git -C "$VENDOR/$d" pull -q --depth 1 && ok "perbarui $r"; return; fi
  [ -e "$VENDOR/$d" ] && arsipkan "$VENDOR/$d"
  if run git clone -q --depth 1 --filter=blob:none --sparse "https://github.com/$r" "$VENDOR/$d" \
     && run git -C "$VENDOR/$d" sparse-checkout set --no-cone "$@"; then ok "clone $r -> vendor/$d"; else gagal "clone $r"; fi; }
klon JuneYaooo/rea-video                 rea-video              /skills/ /README.md /LICENSE
klon lemomo-ai/lemo-opuscar              lemo-opuscar           /plugin/ /README.md /TECHNIQUE.md /DIRECTOR.md /styles/README.md /LICENSE
klon yihui-dev/awesome-opus5-5-videos    awesome-opus5-5-videos /data/ /prompts/ /README.md /LICENSE
klon heygen-com/hyperframes              hyperframes            /skills/ /README.md /LICENSE
klon remotion-dev/remotion               remotion               /README.md /LICENSE.md
klon remotion-dev/skills                 remotion-skills        /skills/ /README.md
klon greensock/GSAP                      GSAP                   /README.md /package.json
klon patch-gg/pixelfx                    pixelfx                /skills/ /src/ /tools/ /docs/ /package.json /package-lock.json /README.md /LICENSE
klon heydamir/unslop                     unslop                 /skills/ /README.md /LICENSE
klon pbakaus/impeccable                  impeccable             /README.md /LICENSE
klon anthropics/skills                   anthropic-skills       /skills/frontend-design/ /skills/skill-creator/ /skills/canvas-design/ /README.md
klon mrdoob/three.js                     three.js               /README.md /LICENSE /llms.txt
klon Jakeschincariol/youtube-agent-skill youtube-agent-skill    /skills/ /templates/ /README.md /LICENSE

# 4. skill: nama sama di proyek atau global -> diganti versi baru (lama diarsipkan); reditor-nethunter tidak disentuh
mkdir -p "$SKILLS"
SKILL_PASANG=()
pasang_skill(){ local src="$VENDOR/$1" n; n=$(basename "$1"); SKILL_PASANG+=("$n")
  [ "$n" = reditor-nethunter ] && return
  [ -f "$src/SKILL.md" ] || { [ "$KERING" = 1 ] && { echo "  (kering) skill $n"; return; }; gagal "skill $1 tidak ada SKILL.md"; return; }
  local lama=""
  [ -e "$SKILLS/$n" ] && { arsipkan "$SKILLS/$n"; lama="proyek"; }
  [ -e "$HOME/.claude/skills/$n" ] && [ "$HOME/.claude/skills" != "$SKILLS" ] && { arsipkan "$HOME/.claude/skills/$n"; lama="${lama:+$lama+}global"; }
  run cp -r "$src" "$SKILLS/$n" && { [ -n "$lama" ] && ganti_log "skill $n (lama: $lama)" || ok "skill $n"; }
}
for s in remotion-best-practices remotion-markup remotion-render remotion-captions remotion-maps remotion-create; do pasang_skill "remotion-skills/skills/$s"; done
for s in "$VENDOR"/youtube-agent-skill/skills/yt-*; do [ -d "$s" ] && pasang_skill "youtube-agent-skill/skills/$(basename "$s")"; done
pasang_skill hyperframes/skills/hyperframes
pasang_skill hyperframes/skills/hyperframes-cli
pasang_skill rea-video/skills/rea-video
pasang_skill pixelfx/skills/pixelfx
pasang_skill unslop/skills/unslop
pasang_skill lemo-opuscar/plugin/skills/lemo-opuscar
pasang_skill anthropic-skills/skills/frontend-design
pasang_skill anthropic-skills/skills/skill-creator
manual "impeccable: 'npx impeccable install' di repo bila ingin design hook otomatis (interaktif). Detektor CLI sudah bisa dipakai."
manual "youtube-agent-skill: salin vendor/youtube-agent-skill/templates/voice.md ke ~/.claude/youtube/voice.md lalu isi gaya bicaramu."

# 5. alat npm (lokal di vendor/node) + kompositor
mkdir -p "$VENDOR/node"; [ -f "$VENDOR/node/package.json" ] || (cd "$VENDOR/node" && run npm init -y)
# pixelfx tidak lewat npm: dipakai langsung dari clone vendor/pixelfx (npm 12 menolak paket git: EALLOWGIT)
(cd "$VENDOR/node" && run npm i --no-audit --no-fund gsap three hyperframes impeccable) \
  && ok "npm: gsap three hyperframes impeccable -> vendor/node" || gagal "npm alat (lihat $LOG)"
(cd "$TARGET/editor/kompositor" && run npm ci --no-audit --no-fund) && ok "kompositor: npm ci -> editor/kompositor/node_modules" || gagal "kompositor npm ci"
if [ -n "${REDITOR_BROWSER:-}" ] || command -v chromium >/dev/null || command -v chromium-browser >/dev/null; then ok "chromium ada (kompositor)"
else manual "kompositor butuh Chromium: apt install chromium (atau --apt), atau export REDITOR_BROWSER=/path/chromium"; fi

# 6. alat Python: rea-video, gallery-dl, yt-dlp
pasang_py(){ local nama=$1 spek=$2 venv=$3
  if command -v uv >/dev/null; then run uv tool install --force "$spek" && ok "$nama (uv tool)" || gagal "$nama via uv"
  else { [ -x "$VENDOR/$venv/bin/pip" ] || run python3 -m venv "$VENDOR/$venv"; } && run "$VENDOR/$venv/bin/pip" install -q -U "$spek" \
    && ok "$nama (vendor/$venv)" || gagal "$nama via venv"; fi; }
pasang_py rea-video "git+https://github.com/JuneYaooo/rea-video" .venv-rea
pasang_py gallery-dl gallery-dl .venv-gdl
pasang_py yt-dlp yt-dlp .venv-gdl
manual "rea-video: remake-run/assemble/remake memakai Capsule Cinema (berbayar); reditor-studio tidak memanggilnya."

# 7. .gitignore reditor: hasil kerja Studio Film tidak ikut repo
GI="$TARGET/.gitignore"
POLA=("# studio film (reditor-studio): salinan repo sumber, media & berkas pribadi per film" "vendor/"
  "studio/projects/*/referensi-unduh/" "studio/projects/*/referensi/" "studio/projects/*/vo.*" "studio/projects/*/naskah.txt"
  "studio/projects/*/prompt/" "studio/projects/*/adegan/renders/" "studio/projects/*/kompositor/*.mp4" "studio/projects/*/kompositor/*.mkv"
  "studio/projects/*/cek-vo.log" "studio/projects/*/kompositor/daftar.txt" "studio/projects/*/qc-desain.json"
  "editor/kompositor/node_modules/" "# skill pihak ketiga yang dipasang install/studio-setup.sh (pasang ulang, jangan di-commit)")
for n in "${SKILL_PASANG[@]}"; do POLA+=(".claude/skills/$n/"); done
for pola in "${POLA[@]}"; do grep -qxF "$pola" "$GI" 2>/dev/null || { [ "$KERING" = 1 ] && echo "  (kering) .gitignore: $pola" || echo "$pola" >> "$GI"; }; done
ok ".gitignore reditor diperbarui"

# 8. perintah global (seperti reditor & reditor-multi)
if run $SUDO ln -sf "$TARGET/bin/reditor-studio" /usr/local/bin/reditor-studio; then ok "perintah: reditor-studio"; else manual "tautan /usr/local/bin gagal; pakai $TARGET/bin/reditor-studio"; fi

echo; echo "== Ringkasan (lengkap di .reditor-work/studio-setup.log)"
echo "ok: $(grep -c '^\[ok\]' "$LOG") · diganti: $(grep -c '^\[ganti\]' "$LOG") · gagal: $(grep -c '^\[gagal\]' "$LOG")"
grep '^\[ganti\]\|^\[gagal\]' "$LOG"
[ -d "$ARSIP" ] && echo "Arsip versi lama: .reditor-work/arsip-studio/$TS/ (hapus bila sudah yakin)"
[ -f "$HOME/.config/reditor/studio.env" ] || echo "Berikutnya: mkdir -p ~/.config/reditor && cp $TARGET/kantor/studio.env.contoh ~/.config/reditor/studio.env (isi token 9Router), lalu: reditor-studio cek"
