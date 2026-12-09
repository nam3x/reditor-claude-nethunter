package id.cetakinds.reditor.ui

import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
private fun Kepala(judul: String, kembali: () -> Unit, aksi: @Composable () -> Unit = {}) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = kembali) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Kembali") }
        Text(judul, style = MaterialTheme.typography.titleMedium.copy(fontSize = 18.sp), modifier = Modifier.weight(1f))
        aksi()
    }
}

fun bukaAplikasi(ctx: Context, paket: String, nama: String) {
    val i = ctx.packageManager.getLaunchIntentForPackage(paket)
    if (i != null) ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    else Toast.makeText(ctx, "$nama belum terpasang", Toast.LENGTH_SHORT).show()
}

// ------------------------------------------------------------------ NetHunter
@Composable
fun NetHunterScreen(vm: AppViewModel) {
    val w = LocalWarna.current
    val ctx = LocalContext.current
    BackHandler { vm.layar = Layar.CHAT }
    var cmd by remember { mutableStateOf("") }
    val term = rememberLazyListState()
    LaunchedEffect(vm.terminal.size) { if (vm.terminal.isNotEmpty()) term.animateScrollToItem(vm.terminal.lastIndex) }
    val st = vm.status
    val hijau = Color(0xFF4CAF50)
    val merah = Color(0xFFE5534B)
    Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().imePadding()) {
        Kepala("NetHunter", { vm.layar = Layar.CHAT }) {
            if (vm.sibukRoot) CircularProgressIndicator(Modifier.size(20.dp).padding(end = 4.dp), strokeWidth = 2.dp)
            IconButton(onClick = vm::cekNetHunter) { Icon(Icons.Outlined.Refresh, "Periksa ulang") }
        }
        Column(Modifier.padding(horizontal = 16.dp).fillMaxWidth().background(w.permukaan, RoundedCornerShape(16.dp))
            .border(1.dp, w.garis, RoundedCornerShape(16.dp)).padding(vertical = 6.dp)) {
            BarisStatus("Akses root", when (vm.adaRoot) { true -> "diizinkan"; false -> "ditolak"; null -> "belum dicek" },
                when (vm.adaRoot) { true -> hijau; false -> merah; null -> w.redup })
            BarisStatus("Chroot Kali", vm.chroot ?: "tidak ditemukan", if (vm.chroot != null) hijau else merah)
            BarisStatus("Server reditor", when (vm.koneksi) {
                Koneksi.TERHUBUNG -> "terhubung · ${vm.prefs.baseUrl}"; Koneksi.MENGECEK -> "memeriksa…"
                Koneksi.TOKEN_SALAH -> "token salah"; Koneksi.SERVER_MATI -> "mati"
            }, if (vm.koneksi == Koneksi.TERHUBUNG) hijau else if (vm.koneksi == Koneksi.MENGECEK) w.redup else merah)
            BarisStatus("Hermes Agent", if (st == null) "-" else if (st.hermes) st.hermesVersi.ifBlank { "terpasang" } else "belum terpasang",
                if (st?.hermes == true) hijau else merah)
            BarisStatus("Model", st?.model?.ifBlank { "belum diatur (hermes model)" } ?: "-", if (st?.model?.isNotBlank() == true) hijau else w.redup)
            BarisStatus("9Router", if (st == null) "-" else if (st.router) "hidup · ${st.routerUrl}" else "mati · ${st.routerUrl}",
                if (st?.router == true) hijau else merah)
        }
        Row(Modifier.padding(horizontal = 16.dp, vertical = 10.dp).horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = vm::nyalakanServer, enabled = !vm.sibukRoot) { Text("Nyalakan server") }
            OutlinedButton(onClick = vm::matikanServer, enabled = !vm.sibukRoot) { Text("Matikan") }
            OutlinedButton(onClick = vm::ambilToken, enabled = !vm.sibukRoot) { Text("Ambil token") }
        }
        Row(Modifier.padding(horizontal = 16.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AssistChip(onClick = { bukaAplikasi(ctx, "com.offsec.nhterm", "NetHunter Terminal") }, label = { Text("Buka NetHunter Terminal") })
            AssistChip(onClick = { bukaAplikasi(ctx, "com.offsec.nethunter", "NetHunter") }, label = { Text("Buka NetHunter") })
        }
        Text("Terminal chroot (root)", style = MaterialTheme.typography.labelLarge, color = w.redup,
            modifier = Modifier.padding(start = 18.dp, top = 14.dp, bottom = 6.dp))
        Box(Modifier.weight(1f).padding(horizontal = 16.dp).fillMaxWidth().background(Color(0xFF141413), RoundedCornerShape(14.dp))) {
            LazyColumn(state = term, modifier = Modifier.fillMaxSize().padding(12.dp)) {
                if (vm.terminal.isEmpty()) item {
                    Text("Perintah dijalankan sebagai root di dalam chroot Kali, di folder repo reditor.\nContoh: reditor doctor",
                        color = Color(0xFF8A8780), fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                }
                items(vm.terminal) { b ->
                    Text(b, color = if (b.startsWith("$ ")) Color(0xFFE8A15A) else Color(0xFFE6E3DA), fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp, lineHeight = 17.sp, modifier = Modifier.padding(vertical = 2.dp))
                }
            }
        }
        Row(Modifier.padding(horizontal = 16.dp, vertical = 6.dp).horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("reditor doctor", "reditor app status", "hermes --version", "hermes config get model", "uname -a", "df -h /").forEach { c ->
                AssistChip(onClick = { vm.jalankanPerintah(c) }, label = { Text(c, fontFamily = FontFamily.Monospace, fontSize = 12.sp) })
            }
        }
        Row(Modifier.padding(start = 16.dp, end = 8.dp, bottom = 8.dp).fillMaxWidth().background(w.permukaan, RoundedCornerShape(14.dp))
            .border(1.dp, w.garis, RoundedCornerShape(14.dp)).padding(start = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("#", fontFamily = FontFamily.Monospace, color = w.aksen)
            Spacer(Modifier.size(8.dp))
            BasicTextField(cmd, { cmd = it }, singleLine = true, modifier = Modifier.weight(1f),
                textStyle = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurface),
                cursorBrush = SolidColor(w.aksen),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go, autoCorrectEnabled = false),
                keyboardActions = KeyboardActions(onGo = { if (cmd.isNotBlank()) { vm.jalankanPerintah(cmd); cmd = "" } }))
            IconButton(onClick = { if (cmd.isNotBlank()) { vm.jalankanPerintah(cmd); cmd = "" } }, enabled = !vm.sibukRoot) {
                Icon(Icons.Outlined.PlayArrow, "Jalankan", tint = w.aksen)
            }
        }
    }
}

@Composable
private fun BarisStatus(label: String, nilai: String, warna: Color) {
    val w = LocalWarna.current
    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
        Titik(warna)
        Spacer(Modifier.size(10.dp))
        Text(label, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(0.42f))
        Text(nilai, style = MaterialTheme.typography.bodySmall, color = w.redup, modifier = Modifier.weight(0.58f), maxLines = 2)
    }
}

// ------------------------------------------------------------------ Pengaturan
@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun PengaturanScreen(vm: AppViewModel) {
    val w = LocalWarna.current
    val p = vm.prefs
    BackHandler { vm.layar = Layar.CHAT }
    var host by remember { mutableStateOf(p.host) }
    var port by remember { mutableStateOf(p.port.toString()) }
    var token by remember { mutableStateOf(p.token) }
    var chroot by remember { mutableStateOf(p.chroot) }
    var repo by remember { mutableStateOf(p.repo) }
    var auto by remember { mutableStateOf(p.autoNyala) }
    fun simpan() {
        p.host = host.ifBlank { "127.0.0.1" }
        p.port = port.toIntOrNull() ?: 5174
        p.token = token
        p.chroot = chroot
        p.repo = repo.ifBlank { "/root/reditor-claude-nethunter" }
        p.autoNyala = auto
        vm.beriTahu("Pengaturan disimpan")
        vm.segarkan()
    }
    Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().imePadding()) {
        Kepala("Pengaturan", { vm.layar = Layar.CHAT })
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Judul("Tampilan")
            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                listOf("sistem" to "Sistem", "terang" to "Terang", "gelap" to "Gelap").forEachIndexed { i, (k, l) ->
                    SegmentedButton(selected = vm.tema == k, onClick = { vm.pilihTema(k) }, shape = SegmentedButtonDefaults.itemShape(i, 3)) { Text(l) }
                }
            }
            Judul("Server reditor (kantor/app_server.py)")
            OutlinedTextField(host, { host = it }, label = { Text("Host") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(port, { port = it.filter(Char::isDigit) }, label = { Text("Port") }, singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.fillMaxWidth())
            OutlinedTextField(token, { token = it }, label = { Text("Token") }, singleLine = true,
                visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth(),
                supportingText = { Text("Isi otomatis lewat root dari .reditor-work/webui.token") })
            OutlinedButton(onClick = vm::ambilToken) { Text("Ambil token dari NetHunter") }
            Judul("NetHunter")
            OutlinedTextField(chroot, { chroot = it }, label = { Text("Folder chroot Kali") }, singleLine = true,
                placeholder = { Text("otomatis (/data/local/nhsystem/kalifs)") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(repo, { repo = it }, label = { Text("Folder repo di dalam chroot") }, singleLine = true,
                modifier = Modifier.fillMaxWidth())
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Nyalakan server otomatis", style = MaterialTheme.typography.bodyLarge)
                    Text("Saat aplikasi dibuka dan server belum jalan (butuh root)", color = w.redup, style = MaterialTheme.typography.bodySmall)
                }
                Switch(auto, { auto = it })
            }
            Button(onClick = ::simpan, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = w.aksen)) {
                Text("Simpan")
            }
            Spacer(Modifier.height(8.dp))
            Judul("Tentang")
            Text("Reditor ${id.cetakinds.reditor.BuildConfig.VERSION_NAME} — antarmuka chat untuk Hermes Agent (Nous Research) yang " +
                "berjalan lokal di chroot Kali NetHunter lewat 9Router. Bagian dari repo reditor-claude-nethunter milik Cetakinds.",
                color = w.redup, style = MaterialTheme.typography.bodySmall)
            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
private fun Judul(t: String) = Text(t, style = MaterialTheme.typography.labelLarge, color = LocalWarna.current.aksen,
    modifier = Modifier.padding(top = 8.dp))
