package id.cetakinds.reditor.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.util.concurrent.TimeUnit

/** Hasil satu perintah root. */
data class Hasil(val kode: Int, val keluar: String, val galat: String) {
    val ok get() = kode == 0
    val teks get() = (keluar + if (galat.isNotBlank()) "\n" + galat else "").trim()
}

/**
 * Akses root (Magisk / KernelSU / SukiSU) untuk masuk ke chroot Kali NetHunter.
 *
 * Mount chroot dibuat di namespace global (`su --mount-master`) agar sama dengan yang dipakai aplikasi NetHunter.
 */
object Root {
    private var mountMaster: Boolean? = null

    val KANDIDAT = listOf(
        "/data/local/nhsystem/kalifs",
        "/data/local/nhsystem/kali-arm64",
        "/data/local/nhsystem/kali-armhf",
        "/data/local/nhsystem/kali",
    )

    private fun suArgs(skrip: String): List<String> {
        val mm = mountMaster ?: run {
            val r = jalanMentah(listOf("su", "--mount-master", "-c", "echo ok"), 8)
            (r.ok && r.keluar.contains("ok")).also { mountMaster = it }
        }
        return if (mm) listOf("su", "--mount-master", "-c", skrip) else listOf("su", "-c", skrip)
    }

    private fun jalanMentah(argv: List<String>, detik: Long): Hasil = try {
        val p = ProcessBuilder(argv).start()
        p.outputStream.close()
        val out = StringBuilder()
        val err = StringBuilder()
        val t1 = Thread { out.append(p.inputStream.bufferedReader().readText()) }.apply { start() }
        val t2 = Thread { err.append(p.errorStream.bufferedReader().readText()) }.apply { start() }
        if (!p.waitFor(detik, TimeUnit.SECONDS)) {
            p.destroyForcibly()
            Hasil(124, out.toString(), "batas waktu $detik dtk terlewati")
        } else {
            t1.join(1000); t2.join(1000)
            Hasil(p.exitValue(), out.toString(), err.toString())
        }
    } catch (e: Exception) {
        Hasil(127, "", e.message ?: e.toString())
    }

    suspend fun su(skrip: String, detik: Long = 60): Hasil = withContext(Dispatchers.IO) { jalanMentah(suArgs(skrip), detik) }

    suspend fun adaRoot(): Boolean = su("id -u", 10).keluar.trim() == "0"

    /** Cari folder chroot yang punya /bin/bash. */
    suspend fun cariChroot(pilihan: String): String? {
        val daftar = (listOf(pilihan).filter { it.isNotBlank() } + KANDIDAT).distinct()
        val cek = daftar.joinToString(" ") { "'$it'" }
        val r = su("for d in $cek; do [ -x \"\$d/bin/bash\" ] && { echo \"\$d\"; break; }; done", 15)
        return r.keluar.lines().firstOrNull { it.isNotBlank() }?.trim()
    }

    private fun kutip(s: String) = "'" + s.replace("'", "'\\''") + "'"

    /** Skrip shell Android: pasang mount yang dibutuhkan lalu jalankan [perintah] di dalam chroot sebagai root. */
    fun skripChroot(kali: String, perintah: String): String = """
        K=${kutip(kali)}
        [ -x "${'$'}K/bin/bash" ] || { echo "chroot tidak ditemukan: ${'$'}K" >&2; exit 90; }
        ada() { grep -q " ${'$'}K/${'$'}1 " /proc/mounts; }
        ada proc || mount -t proc proc "${'$'}K/proc"
        ada sys || mount -t sysfs sysfs "${'$'}K/sys"
        ada dev || mount -o bind /dev "${'$'}K/dev"
        ada dev/pts || mount -t devpts devpts "${'$'}K/dev/pts"
        mkdir -p "${'$'}K/dev/shm"; ada dev/shm || mount -t tmpfs -o size=512M tmpfs "${'$'}K/dev/shm"
        [ -d /sdcard ] && mkdir -p "${'$'}K/sdcard" && { ada sdcard || mount -o bind /sdcard "${'$'}K/sdcard"; }
        exec chroot "${'$'}K" /usr/bin/env -i HOME=/root USER=root TERM=xterm-256color LANG=C.UTF-8 \
          PATH=/root/.local/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
          /bin/bash -lc ${kutip(perintah)}
    """.trimIndent()

    suspend fun diChroot(kali: String, perintah: String, detik: Long = 60): Hasil = su(skripChroot(kali, perintah), detik)

    suspend fun bacaToken(kali: String, repo: String): String? {
        val r = su("cat ${kutip(File(kali, repo.trimStart('/')).path + "/.reditor-work/webui.token")}", 10)
        return r.keluar.trim().takeIf { r.ok && it.isNotBlank() && !it.contains(' ') }
    }

    suspend fun nyalakanServer(kali: String, repo: String): Hasil =
        diChroot(kali, "cd ${kutip(repo)} && bin/reditor app start", 60)

    suspend fun matikanServer(kali: String, repo: String): Hasil =
        diChroot(kali, "cd ${kutip(repo)} && bin/reditor app stop", 30)
}
