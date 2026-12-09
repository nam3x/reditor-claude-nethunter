package id.cetakinds.reditor.data

import android.content.Context

/** Pengaturan aplikasi (SharedPreferences). */
class Prefs(ctx: Context) {
    private val sp = ctx.getSharedPreferences("reditor", Context.MODE_PRIVATE)

    var host: String
        get() = sp.getString("host", "127.0.0.1")!!
        set(v) = sp.edit().putString("host", v.trim()).apply()

    var port: Int
        get() = sp.getInt("port", 5174)
        set(v) = sp.edit().putInt("port", v).apply()

    var token: String
        get() = sp.getString("token", "")!!
        set(v) = sp.edit().putString("token", v.trim()).apply()

    /** Folder chroot Kali NetHunter di Android. Kosong = deteksi otomatis. */
    var chroot: String
        get() = sp.getString("chroot", "")!!
        set(v) = sp.edit().putString("chroot", v.trim()).apply()

    /** Folder repo reditor DI DALAM chroot. */
    var repo: String
        get() = sp.getString("repo", "/root/reditor-claude-nethunter")!!
        set(v) = sp.edit().putString("repo", v.trim()).apply()

    var model: String
        get() = sp.getString("model", "")!!
        set(v) = sp.edit().putString("model", v).apply()

    /** "sistem" | "terang" | "gelap" */
    var tema: String
        get() = sp.getString("tema", "sistem")!!
        set(v) = sp.edit().putString("tema", v).apply()

    var autoNyala: Boolean
        get() = sp.getBoolean("auto_nyala", true)
        set(v) = sp.edit().putBoolean("auto_nyala", v).apply()

    val baseUrl: String get() = "http://$host:$port"
}
