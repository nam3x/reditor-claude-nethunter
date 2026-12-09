package id.cetakinds.reditor.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

data class Ringkas(val id: String, val judul: String, val diubah: Double, val jumlah: Int, val cuplikan: String, val berjalan: String?)

data class Pesan(
    val peran: String,            // "pengguna" | "hermes"
    val teks: String,
    val alat: List<String> = emptyList(),
    val galat: List<String> = emptyList(),
    val dihentikan: Boolean = false,
    val waktu: Double = 0.0,
)

data class Percakapan(val id: String, val judul: String, val sesi: String?, val pesan: List<Pesan>, val berjalan: String?)

data class Status(
    val hermes: Boolean, val hermesVersi: String, val model: String, val router: Boolean, val routerUrl: String,
    val root: String, val versi: String,
)

/** Event aliran jawaban dari server: delta | tool | error | selesai. */
data class Event(val i: Int, val kind: String, val text: String)

class ApiError(val kode: Int, pesan: String) : IOException(pesan)

/** Klien API `reditor app` (kantor/app_server.py). */
class Api(private val prefs: Prefs) {
    private val http = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()
    private val aliran = http.newBuilder().readTimeout(0, TimeUnit.SECONDS).build()
    private val JSON = "application/json; charset=utf-8".toMediaType()

    private fun req(path: String) = Request.Builder().url(prefs.baseUrl + path)
        .header("Authorization", "Bearer " + prefs.token)

    private suspend fun panggil(metode: String, path: String, badan: JSONObject? = null): JSONObject = withContext(Dispatchers.IO) {
        val body = badan?.toString()?.toRequestBody(JSON)
        val r = req(path).method(metode, body ?: if (metode == "POST" || metode == "PATCH") "{}".toRequestBody(JSON) else null).build()
        http.newCall(r).execute().use { resp ->
            val teks = resp.body?.string().orEmpty()
            val o = runCatching { JSONObject(teks) }.getOrElse { JSONObject() }
            if (!resp.isSuccessful) throw ApiError(resp.code, o.optString("error", "HTTP ${resp.code}"))
            o
        }
    }

    suspend fun ping(): Boolean = withContext(Dispatchers.IO) {
        runCatching {
            http.newCall(Request.Builder().url(prefs.baseUrl + "/api/ping").build()).execute().use { it.isSuccessful }
        }.getOrDefault(false)
    }

    suspend fun status(): Status = panggil("GET", "/api/status").let {
        Status(
            it.optBoolean("hermes"), it.optString("hermes_versi"), it.optString("model"), it.optBoolean("router"),
            it.optString("router_url"), it.optString("root"), it.optString("versi"),
        )
    }

    suspend fun combo(): List<String> = panggil("GET", "/api/model").optJSONArray("combo").strings()

    suspend fun daftar(): List<Ringkas> {
        val arr = panggil("GET", "/api/percakapan").optJSONArray("percakapan") ?: JSONArray()
        return (0 until arr.length()).map { arr.getJSONObject(it) }.map {
            Ringkas(it.getString("id"), it.optString("judul"), it.optDouble("diubah"), it.optInt("jumlah"),
                it.optString("cuplikan"), it.optString("berjalan").takeIf { s -> s.isNotBlank() && s != "null" })
        }
    }

    suspend fun baru(): Percakapan = percakapan(panggil("POST", "/api/percakapan", JSONObject()))

    suspend fun buka(id: String): Percakapan = percakapan(panggil("GET", "/api/percakapan/$id"))

    suspend fun ganti(id: String, judul: String) {
        panggil("PATCH", "/api/percakapan/$id", JSONObject().put("judul", judul))
    }

    suspend fun hapus(id: String) {
        panggil("DELETE", "/api/percakapan/$id")
    }

    suspend fun kirim(id: String, teks: String, model: String?): String {
        val b = JSONObject().put("teks", teks)
        if (!model.isNullOrBlank()) b.put("model", model)
        return panggil("POST", "/api/percakapan/$id/kirim", b).getString("run")
    }

    suspend fun stop(run: String) {
        runCatching { panggil("POST", "/api/run/$run/stop") }
    }

    /** Aliran event jawaban (SSE). Selesai saat server mengirim event "selesai". */
    fun dengar(run: String, dari: Int = 0): Flow<Event> = callbackFlow {
        val call = aliran.newCall(req("/api/run/$run/sse?dari=$dari").header("Accept", "text/event-stream").build())
        val t = Thread {
            try {
                call.execute().use { resp ->
                    if (!resp.isSuccessful) throw ApiError(resp.code, "HTTP ${resp.code}")
                    val src = resp.body!!.source()
                    while (!src.exhausted()) {
                        val baris = src.readUtf8Line() ?: break
                        if (!baris.startsWith("data:")) continue
                        val o = JSONObject(baris.removePrefix("data:").trim())
                        val ev = Event(o.optInt("i"), o.optString("kind"), o.optString("text"))
                        trySend(ev)
                        if (ev.kind == "selesai") break
                    }
                }
                close()
            } catch (e: Exception) {
                close(if (call.isCanceled()) null else e)
            }
        }
        t.start()
        awaitClose { call.cancel() }
    }.flowOn(Dispatchers.IO)

    private fun percakapan(o: JSONObject): Percakapan {
        val arr = o.optJSONArray("pesan") ?: JSONArray()
        val pesan = (0 until arr.length()).map { arr.getJSONObject(it) }.map {
            Pesan(it.optString("peran"), it.optString("teks"), it.optJSONArray("alat").strings(),
                it.optJSONArray("galat").strings(), it.optBoolean("dihentikan"), it.optDouble("waktu"))
        }
        val sesi = o.optString("sesi").takeIf { it.isNotBlank() && it != "null" }
        val jalan = o.optString("berjalan").takeIf { it.isNotBlank() && it != "null" }
        return Percakapan(o.getString("id"), o.optString("judul"), sesi, pesan, jalan)
    }
}

private fun JSONArray?.strings(): List<String> = if (this == null) emptyList() else (0 until length()).map { optString(it) }
