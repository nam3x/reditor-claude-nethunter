# masuk-chroot.sh — dijalankan aplikasi Reditor lewat `su -c` (sh Android/toybox).
# Variabel dari aplikasi: K (folder chroot), CMD (perintah bash di dalam chroot).
#
# ATURAN: JANGAN mengubah mount Android. /dev chroot biasanya bind dari /dev Android dengan propagasi "shared",
# jadi mount baru di bawahnya (devpts, tmpfs) ikut menimpa /dev/pts Android dan memutus terminal/aplikasi lain.
#  1. Chroot sudah disiapkan aplikasi NetHunter (proc & dev ada)  -> langsung masuk, tanpa mount apa pun.
#  2. Belum disiapkan -> mount HANYA di namespace privat (unshare -m + make-rprivate), tidak bocor ke Android.
#  3. Tidak ada unshare -> berhenti dan minta pengguna menyalakan chroot dari aplikasi NetHunter.
K=$(readlink -f "$K" 2>/dev/null || echo "$K")
[ -x "$K/bin/bash" ] || { echo "chroot tidak ditemukan: $K" >&2; exit 90; }
export K CMD

MASUK='exec chroot "$K" /usr/bin/env -i HOME=/root USER=root TERM=xterm-256color LANG=C.UTF-8 \
  PATH=/root/.local/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin /bin/bash -lc "$CMD"'

if [ -e "$K/proc/self/stat" ] && [ -c "$K/dev/null" ]; then
  eval "$MASUK"
fi

SIAPKAN='mount --make-rprivate / 2>/dev/null || mount -o remount,private / 2>/dev/null
[ -e "$K/proc/self/stat" ] || mount -t proc proc "$K/proc" || exit 92
[ -d "$K/sys/kernel" ] || mount -t sysfs sysfs "$K/sys" 2>/dev/null
[ -c "$K/dev/null" ] || mount -o rbind /dev "$K/dev" || mount -o bind /dev "$K/dev" || exit 93
'"$MASUK"

for u in unshare /system/bin/unshare "busybox unshare" "/data/adb/ksu/bin/busybox unshare" \
         "/data/adb/magisk/busybox unshare" "/system/xbin/busybox_nh unshare"; do
  if $u -m true 2>/dev/null; then
    $u -m sh -c "$SIAPKAN"
    exit $?
  fi
done
echo "Chroot Kali belum dinyalakan. Buka aplikasi NetHunter -> Kali Chroot Manager -> START CHROOT, lalu coba lagi." >&2
exit 91
