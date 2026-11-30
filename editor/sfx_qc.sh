#!/usr/bin/env bash
# sfx_qc.sh — alat SFX Spesialis (langkah 08–10 sound design). Semua offline, hanya ffmpeg.
#
#   sfx_qc.sh ukur <file...>              loudness I / LRA / true peak tiap file (mix atau trek terpisah)
#   sfx_qc.sh jarak <vo> <musik> [amb]   selisih LU VO vs musik/ambience (target: musik >=18 LU, amb >=15 LU di bawah VO)
#   sfx_qc.sh eq <musik_in> <musik_out> [dB]   potong pita bicara 1-4 kHz di musik (default -7 dB) + highpass 40 Hz
#   sfx_qc.sh mix <vo> <musik> [amb] [sfx_bus] <out>   ducking musik oleh VO + loudness -14 LUFS / TP -1.5
#   sfx_qc.sh hp <mix> [out]             simulasi speaker HP (mono, 500 Hz–3,5 kHz) untuk didengar
#   sfx_qc.sh fase <mix>                 korelasi fase stereo (mendekati -1 = hilang saat mono)
set -euo pipefail

ukur_satu() {
  local f="$1" out I LRA TP
  out=$(ffmpeg -hide_banner -nostats -i "$f" -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary:/,$p')
  I=$(awk '/I:/{print $2; exit}' <<<"$out")
  LRA=$(awk '/LRA:/{print $2; exit}' <<<"$out")
  TP=$(awk '/Peak:/{v=$2} END{print v}' <<<"$out")
  printf '%s\t%s\t%s\n' "$I" "$LRA" "$TP"
}

cmd="${1:-help}"; shift || true
case "$cmd" in
  ukur)
    [ $# -ge 1 ] || { echo "pakai: sfx_qc.sh ukur <file...>" >&2; exit 2; }
    printf '%-36s %9s %7s %9s\n' FILE "I(LUFS)" "LRA" "TP(dBTP)"
    for f in "$@"; do
      IFS=$'\t' read -r I LRA TP < <(ukur_satu "$f")
      printf '%-36s %9s %7s %9s\n' "$(basename "$f")" "$I" "$LRA" "$TP"
    done
    echo "Target ada VO: I -14 LUFS (jangan di atas -12), TP <= -1 dBTP. Angka -14 untuk YouTube = konvensi praktisi, bukan angka resmi."
    ;;
  jarak)
    vo="${1:?vo}"; mu="${2:?musik}"; am="${3:-}"
    IFS=$'\t' read -r Iv _ _ < <(ukur_satu "$vo")
    IFS=$'\t' read -r Im _ _ < <(ukur_satu "$mu")
    awk -v v="$Iv" -v m="$Im" 'BEGIN{d=v-m; printf "VO %.1f LUFS | musik %.1f LUFS | selisih %.1f LU -> %s\n", v, m, d, (d>=18?"OK (>=18)":"TURUNKAN musik")}'
    if [ -n "$am" ]; then
      IFS=$'\t' read -r Ia _ _ < <(ukur_satu "$am")
      awk -v v="$Iv" -v a="$Ia" 'BEGIN{d=v-a; printf "VO %.1f LUFS | ambience %.1f LUFS | selisih %.1f LU -> %s\n", v, a, d, (d>=15?"OK (>=15)":"TURUNKAN ambience")}'
    fi
    ;;
  eq)
    in="${1:?musik_in}"; out="${2:?musik_out}"; g="${3:--7}"
    ffmpeg -v error -y -i "$in" -af "highpass=f=40,equalizer=f=2000:t=q:w=1.2:g=$g" "$out"
    echo "musik diberi ruang bicara ($g dB di ±1–4 kHz) -> $out"
    ;;
  mix)
    [ $# -ge 3 ] || { echo "pakai: sfx_qc.sh mix <vo> <musik> [amb] [sfx_bus] <out>" >&2; exit 2; }
    args=("$@"); out="${args[-1]}"; unset 'args[-1]'
    vo="${args[0]}"; mu="${args[1]}"; extra=("${args[@]:2}")
    inputs=(-i "$vo" -i "$mu"); labels="[vo][mus]"; n=2
    for x in "${extra[@]}"; do inputs+=(-i "$x"); labels+="[$n]"; n=$((n+1)); done
    ffmpeg -v error -y "${inputs[@]}" -filter_complex \
      "[0]asplit=2[vo][sc];[1][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=350:makeup=1[mus];${labels}amix=inputs=$n:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.89:level=false" \
      -ar 48000 "$out"
    echo "mix -> $out"; "$0" ukur "$out"
    ;;
  hp)
    in="${1:?mix}"; out="${2:-${in%.*}_cek_hp.wav}"
    ffmpeg -v error -y -i "$in" -af "aformat=channel_layouts=mono,highpass=f=500,lowpass=f=3500,volume=-6dB" "$out"
    echo "simulasi speaker HP -> $out (dengar: VO masih terbaca? transisi masih terasa?)"
    ;;
  fase)
    in="${1:?mix}"; tmp=$(mktemp)
    ffmpeg -v error -i "$in" -af "aphasemeter=video=0,ametadata=print:key=lavfi.aphasemeter.phase:file=$tmp" -f null -
    awk -F= '/phase=/{s+=$2; n++; if($2<min||n==1)min=$2} END{if(n) printf "korelasi fase rata-rata %.2f, minimum %.2f -> %s\n", s/n, min, (min<-0.3?"ADA bagian yang hilang saat mono, sempitkan stereo":"aman untuk HP mono")}' "$tmp"
    rm -f "$tmp"
    ;;
  *)
    sed -n '2,10p' "$0"
    ;;
esac
