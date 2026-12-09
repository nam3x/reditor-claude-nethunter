package id.cetakinds.reditor.ui

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import id.cetakinds.reditor.data.Api
import id.cetakinds.reditor.data.ApiError
import id.cetakinds.reditor.data.Hasil
import id.cetakinds.reditor.data.Pesan
import id.cetakinds.reditor.data.Prefs
import id.cetakinds.reditor.data.Ringkas
import id.cetakinds.reditor.data.Root
import id.cetakinds.reditor.data.Status
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Pesan yang tampil di layar (termasuk jawaban yang sedang mengalir). */
data class Tampil(
    val peran: String,
    val teks: String,
    val alat: List<String> = emptyList(),
    val galat: List<String> = emptyList(),
    val mengalir: Boolean = false,
    val dihentikan: Boolean = false,
)

enum class Koneksi { MENGECEK, TERHUBUNG, SERVER_MATI, TOKEN_SALAH }

enum class Layar { CHAT, NETHUNTER, PENGATURAN }

class AppViewModel(app: Application) : AndroidViewModel(app) {
    val prefs = Prefs(app)
    private val api = Api(prefs)

    var layar by mutableStateOf(Layar.CHAT)
    var koneksi by mutableStateOf(Koneksi.MENGECEK)
    var status by mutableStateOf<Status?>(null)
    var daftar by mutableStateOf<List<Ringkas>>(emptyList())
    var idAktif by mutableStateOf<String?>(null)
    var judul by mutableStateOf("Percakapan baru")
    val pesan = mutableStateListOf<Tampil>()
    var berjalan by mutableStateOf<String?>(null)
    var combo by mutableStateOf(listOf("combo-gratis", "combo-bayar"))
    var model by mutableStateOf(prefs.model)
    var tema by mutableStateOf(prefs.tema)
    var info by mutableStateOf<String?>(null)
    var draf by mutableStateOf("")

    // NetHunter
    var adaRoot by mutableStateOf<Boolean?>(null)
    var chroot by mutableStateOf<String?>(null)
    var sibukRoot by mutableStateOf(false)
    val terminal = mutableStateListOf<String>()

    private var dengar: Job? = null

    private var pertama = true

    init {
        Root.pasang(app)
    }

    /** Dipanggil setiap aplikasi tampil; percobaan menyalakan server otomatis hanya saat pertama dibuka. */
    fun saatTampil() {
        segarkan(nyalakanBilaMati = pertama && prefs.autoNyala)
        pertama = false
    }

    fun beriTahu(t: String) { info = t }

    /** Cek server; bila mati dan diizinkan, nyalakan lewat root di chroot NetHunter. */
    fun segarkan(nyalakanBilaMati: Boolean = false): Job = viewModelScope.launch {
        koneksi = Koneksi.MENGECEK
        if (!api.ping()) {
            if (nyalakanBilaMati && nyalakanServerSenyap()) {
                for (n in 0 until 20) { if (api.ping()) break; delay(500) }
            }
            if (!api.ping()) { koneksi = Koneksi.SERVER_MATI; return@launch }
        }
        if (prefs.token.isBlank()) ambilTokenSenyap()
        try {
            status = api.status()
            koneksi = Koneksi.TERHUBUNG
            combo = runCatching { api.combo() }.getOrDefault(combo)
            muatDaftar()
            idAktif?.let { buka(it) }
        } catch (e: ApiError) {
            if (e.kode == 401 && ambilTokenSenyap()) {
                segarkan(); return@launch
            }
            koneksi = if (e.kode == 401) Koneksi.TOKEN_SALAH else Koneksi.SERVER_MATI
        } catch (e: Exception) {
            koneksi = Koneksi.SERVER_MATI
        }
    }

    private suspend fun ambilTokenSenyap(): Boolean {
        val k = Root.cariChroot(prefs.chroot) ?: return false
        val t = Root.bacaToken(k, prefs.repo) ?: return false
        if (t == prefs.token) return false
        prefs.token = t
        return true
    }

    private suspend fun nyalakanServerSenyap(): Boolean {
        if (!Root.adaRoot()) return false
        val k = Root.cariChroot(prefs.chroot) ?: return false
        chroot = k
        return Root.nyalakanServer(k, prefs.repo).ok
    }

    fun muatDaftar() = viewModelScope.launch {
        runCatching { daftar = api.daftar() }
    }

    fun percakapanBaru() {
        dengar?.cancel()
        idAktif = null
        berjalan = null
        judul = "Percakapan baru"
        pesan.clear()
        layar = Layar.CHAT
    }

    fun buka(id: String) = viewModelScope.launch {
        try {
            val c = api.buka(id)
            dengar?.cancel()
            idAktif = c.id
            judul = c.judul
            pesan.clear()
            pesan.addAll(c.pesan.map { it.tampil() })
            layar = Layar.CHAT
            berjalan = c.berjalan
            c.berjalan?.let { ikuti(it, sambung = false) }
        } catch (e: Exception) {
            beriTahu("Gagal membuka percakapan: ${e.message}")
        }
    }

    fun kirim(teks: String = draf) {
        val t = teks.trim()
        if (t.isEmpty() || berjalan != null) return
        draf = ""
        viewModelScope.launch {
            try {
                val id = idAktif ?: api.baru().id.also { idAktif = it }
                pesan.add(Tampil("pengguna", t))
                if (pesan.size == 1) judul = t.take(48)
                val rid = api.kirim(id, t, model.ifBlank { null })
                berjalan = rid
                ikuti(rid, sambung = false)
            } catch (e: Exception) {
                if (pesan.lastOrNull()?.teks == t && pesan.lastOrNull()?.peran == "pengguna") pesan.removeAt(pesan.size - 1)
                draf = t
                beriTahu(pesanGalat(e))
            }
        }
    }

    /** Ikuti aliran jawaban; teks disusun dari event delta. */
    private fun ikuti(rid: String, sambung: Boolean) {
        dengar?.cancel()
        if (!sambung) pesan.add(Tampil("hermes", "", mengalir = true))
        dengar = viewModelScope.launch {
            var i = 0
            try {
                api.dengar(rid, 0).collect { ev ->
                    i = ev.i + 1
                    val idx = pesan.lastIndex
                    val p = pesan[idx]
                    pesan[idx] = when (ev.kind) {
                        "delta" -> p.copy(teks = p.teks + ev.text)
                        "tool" -> p.copy(alat = p.alat + ev.text)
                        "error" -> p.copy(galat = p.galat + ev.text)
                        "selesai" -> p.copy(mengalir = false, dihentikan = ev.text == "dihentikan")
                        else -> p
                    }
                }
            } catch (e: Exception) {
                if (i == 0) beriTahu("Aliran terputus: ${e.message}")
            } finally {
                if (berjalan == rid) berjalan = null
                pesan.lastOrNull()?.let { if (it.mengalir) pesan[pesan.lastIndex] = it.copy(mengalir = false) }
                idAktif?.let { id ->
                    runCatching { judul = api.buka(id).judul }
                }
                muatDaftar()
            }
        }
    }

    fun hentikan() = viewModelScope.launch { berjalan?.let { api.stop(it) } }

    fun ulangi() {
        val terakhir = pesan.lastOrNull { it.peran == "pengguna" } ?: return
        kirim(terakhir.teks)
    }

    fun gantiNama(id: String, nama: String) = viewModelScope.launch {
        runCatching { api.ganti(id, nama) }.onFailure { beriTahu(pesanGalat(it)) }
        if (id == idAktif) judul = nama
        muatDaftar()
    }

    fun hapus(id: String) = viewModelScope.launch {
        runCatching { api.hapus(id) }.onFailure { beriTahu(pesanGalat(it)) }
        if (id == idAktif) percakapanBaru()
        muatDaftar()
    }

    fun pilihModel(m: String) { model = m; prefs.model = m }

    fun pilihTema(t: String) { tema = t; prefs.tema = t }

    // ------------------------------------------------------------- NetHunter (root)
    fun cekNetHunter() = viewModelScope.launch {
        sibukRoot = true
        adaRoot = Root.adaRoot()
        chroot = if (adaRoot == true) Root.cariChroot(prefs.chroot) else null
        sibukRoot = false
        segarkan()
    }

    fun nyalakanServer() = aksiRoot("bin/reditor app start") { k -> Root.nyalakanServer(k, prefs.repo) }

    fun matikanServer() = aksiRoot("bin/reditor app stop") { k -> Root.matikanServer(k, prefs.repo) }

    fun ambilToken() = viewModelScope.launch {
        val k = Root.cariChroot(prefs.chroot)
        val t = k?.let { Root.bacaToken(it, prefs.repo) }
        if (t != null) { prefs.token = t; beriTahu("Token diambil dari NetHunter"); segarkan() }
        else beriTahu("Token tidak terbaca. Jalankan server sekali (reditor app start) lalu coba lagi.")
    }

    fun jalankanPerintah(cmd: String) = aksiRoot(cmd) { k ->
        Root.diChroot(k, "cd ${prefs.repo} 2>/dev/null; $cmd", 120)
    }

    private fun aksiRoot(label: String, fn: suspend (String) -> Hasil) = viewModelScope.launch {
        sibukRoot = true
        terminal.add("$ $label")
        val k = Root.cariChroot(prefs.chroot)
        if (k == null) {
            terminal.add(if (Root.adaRoot()) "chroot Kali tidak ditemukan; atur folder chroot di Pengaturan" else "akses root ditolak / tidak ada")
        } else {
            chroot = k
            val h = fn(k)
            terminal.add(h.teks.ifBlank { "(selesai, kode ${h.kode})" }.take(8000))
        }
        while (terminal.size > 200) terminal.removeAt(0)
        sibukRoot = false
        delay(600)
        segarkan()
    }

    private fun pesanGalat(e: Throwable) = when {
        e is ApiError && e.kode == 401 -> "Token salah. Buka Pengaturan → Ambil token dari NetHunter."
        e is ApiError -> e.message ?: "Galat server"
        else -> "Server reditor tidak terjangkau. Nyalakan di layar NetHunter."
    }

    private fun Pesan.tampil() = Tampil(peran, teks, alat, galat, false, dihentikan)
}
