package id.cetakinds.reditor

import android.app.Application
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import id.cetakinds.reditor.data.Status
import id.cetakinds.reditor.ui.App
import id.cetakinds.reditor.ui.AppViewModel
import id.cetakinds.reditor.ui.Koneksi
import id.cetakinds.reditor.ui.Layar
import id.cetakinds.reditor.ui.ReditorTheme
import id.cetakinds.reditor.ui.Tampil
import id.cetakinds.reditor.ui.uraiMarkdown
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class AppUji : Application() {
    fun pasang(c: android.content.Context) = attachBaseContext(c)
}

/** Tangkapan layar (Paparazzi, tanpa emulator): `./gradlew recordPaparazziDebug` -> app/src/test/snapshots. */
class TangkapanLayarTest {
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig.PIXEL_6, maxPercentDifference = 0.5)

    private fun vm(tema: String = "terang"): AppViewModel {
        val app = AppUji().also { it.pasang(paparazzi.context) }
        return AppViewModel(app).apply {
            this.tema = tema
            koneksi = Koneksi.TERHUBUNG
            status = Status(true, "Hermes Agent v0.21.4", "combo-gratis", true, "http://127.0.0.1:20128", "/root/reditor-claude-nethunter", "1.0.0")
        }
    }

    private fun isiChat(v: AppViewModel) {
        v.judul = "Ide video kemasan makanan"
        v.pesan.add(Tampil("pengguna", "Cari 3 ide Shorts soal kenapa harga kemasan makanan naik"))
        v.pesan.add(Tampil("hermes", """
            Berikut **3 ide** yang kuat untuk Shorts 60 detik:

            1. **Rahasia plastik kemasan** — kenapa harga biji plastik ikut harga minyak.
            2. **Tinta & mesin offset** — satu warna vs empat warna, mana lebih murah.
            3. **Ongkos cetak minimum** — kenapa UMKM bayar lebih mahal per lembar.

            > Angka harga perlu dicek ke sumber sebelum masuk video.

            Jalankan riset dengan `reditor riset "harga kemasan"`.
        """.trimIndent(), alat = listOf("web_search: harga biji plastik 2026", "skill_view: reditor-nethunter")))
        v.pesan.add(Tampil("pengguna", "Buat naskah untuk ide nomor 2"))
        v.pesan.add(Tampil("hermes", "Oke, aku tulis naskahnya dengan hook 3 detik dulu.", alat = listOf("terminal: reditor lapor naskah"), mengalir = true))
        v.berjalan = "abc"
    }

    @Test fun sambutan() = paparazzi.snapshot { val v = vm(); ReditorTheme(v.tema) { App(v) } }

    @Test fun chatTerang() = paparazzi.snapshot { val v = vm(); isiChat(v); ReditorTheme(v.tema) { App(v) } }

    @Test fun chatGelap() = paparazzi.snapshot { val v = vm("gelap"); isiChat(v); ReditorTheme(v.tema) { App(v) } }

    @Test fun nethunter() = paparazzi.snapshot {
        val v = vm(); v.layar = Layar.NETHUNTER; v.adaRoot = true; v.chroot = "/data/local/nhsystem/kalifs"
        v.terminal.addAll(listOf("$ reditor app start", "server aplikasi jalan (pid 4242) di http://127.0.0.1:5174"))
        ReditorTheme(v.tema) { App(v) }
    }

    @Test fun pengaturan() = paparazzi.snapshot { val v = vm(); v.layar = Layar.PENGATURAN; ReditorTheme(v.tema) { App(v) } }

    @Test fun markdownDiurai() {
        val b = uraiMarkdown("# Judul\n\nparagraf **tebal**\n\n- a\n- b\n\n```py\nprint(1)\n```\n\n| x | y |\n|---|---|\n| 1 | 2 |")
        assertEquals(listOf("Judul", "Paragraf", "Daftar", "Kode", "Tabel"), b.map { it::class.simpleName })
    }
}
