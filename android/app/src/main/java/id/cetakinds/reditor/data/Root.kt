package id.cetakinds.reditor.data

import android.content.Context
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
 * Aplikasi TIDAK PERNAH mengubah mount Android: chroot yang sudah dinyalakan NetHunter dipakai apa adanya, dan bila
 * belum, mount dibuat di namespace privat (assets/masuk-chroot.sh). Versi 1.0.0 memasang devpts/tmpfs di namespace
 * global dan menimpa /dev/pts Android sehingga aplikasi lain berhenti.
 */
object Root {
    private var skripMasuk = ""

    fun pasang(ctx: Context) {
        if (skripMasuk.isEmpty()) skripMasuk = ctx.assets.open("masuk-chroot.sh").bufferedReader().readText()
    }

    val KANDIDAT = listOf(
        "/data/local/nhsystem/kalifs",
        "/data/local/nhsystem/kali-arm64",
        "/data/local/nhsystem/kali-armhf",
        "/data/local/nhsystem/kali",
    )

    private fun suArgs(skrip: String): List<String> = listOf("su", "-c", skrip)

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

    /** Skrip shell Android untuk menjalankan [perintah] di dalam chroot sebagai root (tanpa mengubah mount Android). */
    fun skripChroot(kali: String, perintah: String): String {
        check(skripMasuk.isNotEmpty()) { "Root.pasang(context) belum dipanggil" }
        return "K=${kutip(kali)}\nCMD=${kutip(perintah)}\n$skripMasuk"
    }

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
