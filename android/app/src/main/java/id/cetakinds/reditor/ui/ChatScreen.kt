package id.cetakinds.reditor.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Chat
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ArrowUpward
import androidx.compose.material.icons.outlined.Build
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.EditNote
import androidx.compose.material.icons.outlined.ExpandLess
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.KeyboardArrowDown
import androidx.compose.material.icons.outlined.Menu
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Stop
import androidx.compose.material.icons.outlined.Terminal
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.res.painterResource
import id.cetakinds.reditor.R
import id.cetakinds.reditor.data.Ringkas
import kotlinx.coroutines.launch
import java.util.Calendar

@Composable
fun App(vm: AppViewModel) {
    val laci = rememberDrawerState(DrawerValue.Closed)
    val cakupan = rememberCoroutineScope()
    val snack = remember { SnackbarHostState() }
    LaunchedEffect(vm.info) {
        vm.info?.let { snack.showSnackbar(it); vm.info = null }
    }
    LaunchedEffect(laci.isOpen) { if (laci.isOpen) vm.muatDaftar() }
    ModalNavigationDrawer(
        drawerState = laci,
        gesturesEnabled = vm.layar == Layar.CHAT,
        drawerContent = {
            Laci(vm) { cakupan.launch { laci.close() } }
        },
    ) {
        Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
            when (vm.layar) {
                Layar.CHAT -> ChatScreen(vm) { cakupan.launch { laci.open() } }
                Layar.NETHUNTER -> NetHunterScreen(vm)
                Layar.PENGATURAN -> PengaturanScreen(vm)
            }
            SnackbarHost(snack, Modifier.align(Alignment.BottomCenter).navigationBarsPadding().imePadding().padding(bottom = 90.dp))
        }
    }
}

// ------------------------------------------------------------------ laci
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun Laci(vm: AppViewModel, tutup: () -> Unit) {
    val w = LocalWarna.current
    var cari by rememberSaveable { mutableStateOf("") }
    var menu by remember { mutableStateOf<Ringkas?>(null) }
    var ganti by remember { mutableStateOf<Ringkas?>(null) }
    ModalDrawerSheet(drawerContainerColor = w.laci, drawerShape = RoundedCornerShape(topEnd = 20.dp, bottomEnd = 20.dp)) {
        Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding()) {
            Text("Reditor", style = MaterialTheme.typography.headlineMedium.copy(fontSize = 26.sp),
                modifier = Modifier.padding(start = 20.dp, top = 18.dp, bottom = 14.dp))
            ItemLaci(Icons.Outlined.EditNote, "Percakapan baru", aksen = true) { vm.percakapanBaru(); tutup() }
            Row(
                Modifier.padding(horizontal = 14.dp, vertical = 8.dp).fillMaxWidth()
                    .background(MaterialTheme.colorScheme.background, RoundedCornerShape(12.dp)).padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Outlined.Search, null, tint = w.redup, modifier = Modifier.size(18.dp))
                Spacer(Modifier.size(8.dp))
                BasicTextField(cari, { cari = it }, singleLine = true, modifier = Modifier.weight(1f),
                    textStyle = MaterialTheme.typography.bodyMedium.copy(color = MaterialTheme.colorScheme.onSurface),
                    cursorBrush = SolidColor(w.aksen),
                    decorationBox = { f -> if (cari.isEmpty()) Text("Cari percakapan", color = w.redup, style = MaterialTheme.typography.bodyMedium); f() })
            }
            Text("Terbaru", color = w.redup, style = MaterialTheme.typography.labelMedium,
                modifier = Modifier.padding(start = 20.dp, top = 12.dp, bottom = 6.dp))
            val tampil = vm.daftar.filter { cari.isBlank() || it.judul.contains(cari, true) || it.cuplikan.contains(cari, true) }
            LazyColumn(Modifier.weight(1f)) {
                if (tampil.isEmpty()) item {
                    Text(if (vm.koneksi == Koneksi.TERHUBUNG) "Belum ada percakapan" else "Server reditor belum terhubung",
                        color = w.redup, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(20.dp))
                }
                itemsIndexed(tampil, key = { _, r -> r.id }) { _, r ->
                    val pilih = r.id == vm.idAktif
                    Box {
                        Row(
                            Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 1.dp).clip(RoundedCornerShape(10.dp))
                                .background(if (pilih) MaterialTheme.colorScheme.background else Color.Transparent)
                                .combinedClickable(onClick = { vm.buka(r.id); tutup() }, onLongClick = { menu = r })
                                .padding(horizontal = 12.dp, vertical = 11.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(r.judul, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f),
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = if (pilih) FontWeight.Medium else null))
                            if (r.berjalan != null) Titik(w.aksen)
                        }
                        DropdownMenu(expanded = menu?.id == r.id, onDismissRequest = { menu = null }) {
                            DropdownMenuItem(text = { Text("Ganti nama") }, leadingIcon = { Icon(Icons.Outlined.Edit, null) },
                                onClick = { ganti = r; menu = null })
                            DropdownMenuItem(text = { Text("Hapus", color = MaterialTheme.colorScheme.error) },
                                leadingIcon = { Icon(Icons.Outlined.Delete, null, tint = MaterialTheme.colorScheme.error) },
                                onClick = { vm.hapus(r.id); menu = null })
                        }
                    }
                }
            }
            HorizontalDivider(color = w.garis)
            ItemLaci(Icons.Outlined.Terminal, "NetHunter", ekor = {
                Titik(when (vm.koneksi) { Koneksi.TERHUBUNG -> Color(0xFF4CAF50); Koneksi.MENGECEK -> w.redup; else -> Color(0xFFE5534B) })
            }) { vm.layar = Layar.NETHUNTER; vm.cekNetHunter(); tutup() }
            ItemLaci(Icons.Outlined.Settings, "Pengaturan") { vm.layar = Layar.PENGATURAN; tutup() }
            Spacer(Modifier.size(8.dp))
        }
    }
    ganti?.let { r ->
        var nama by remember(r.id) { mutableStateOf(r.judul) }
        AlertDialog(
            onDismissRequest = { ganti = null },
            title = { Text("Ganti nama percakapan") },
            text = { OutlinedTextField(nama, { nama = it }, singleLine = true) },
            confirmButton = { TextButton(onClick = { vm.gantiNama(r.id, nama); ganti = null }) { Text("Simpan") } },
            dismissButton = { TextButton(onClick = { ganti = null }) { Text("Batal") } },
        )
    }
}

@Composable
private fun ItemLaci(ikon: ImageVector, teks: String, aksen: Boolean = false, ekor: @Composable () -> Unit = {}, klik: () -> Unit) {
    val w = LocalWarna.current
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 2.dp).clip(RoundedCornerShape(10.dp)).clickable(onClick = klik)
            .padding(horizontal = 12.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(ikon, null, tint = if (aksen) w.aksen else MaterialTheme.colorScheme.onSurface, modifier = Modifier.size(20.dp))
        Spacer(Modifier.size(14.dp))
        Text(teks, style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium), modifier = Modifier.weight(1f),
            color = if (aksen) w.aksen else MaterialTheme.colorScheme.onSurface)
        ekor()
    }
}

@Composable
fun Titik(warna: Color) = Box(Modifier.size(8.dp).background(warna, CircleShape))

// ------------------------------------------------------------------ layar chat
@Composable
fun ChatScreen(vm: AppViewModel, bukaLaci: () -> Unit) {
    val w = LocalWarna.current
    val daftar = rememberLazyListState()
    LaunchedEffect(vm.pesan.size, vm.pesan.lastOrNull()?.teks?.length) {
        if (vm.pesan.isNotEmpty()) daftar.animateScrollToItem(vm.pesan.size)
    }
    Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().imePadding()) {
        BarAtas(vm, bukaLaci)
        if (vm.koneksi != Koneksi.TERHUBUNG && vm.koneksi != Koneksi.MENGECEK) SpandukServer(vm)
        Box(Modifier.weight(1f)) {
            if (vm.pesan.isEmpty()) Sambutan(vm)
            else LazyColumn(state = daftar, contentPadding = PaddingValues(horizontal = 18.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(18.dp), modifier = Modifier.fillMaxSize()) {
                itemsIndexed(vm.pesan) { i, p ->
                    if (p.peran == "pengguna") GelembungPengguna(p.teks)
                    else JawabanHermes(p, terakhir = i == vm.pesan.lastIndex, ulangi = vm::ulangi)
                }
                item { Spacer(Modifier.size(4.dp)) }
            }
        }
        Komposer(vm)
        Text("Hermes berjalan lokal di NetHunter dan bisa keliru. Periksa fakta penting.", color = w.redup,
            style = MaterialTheme.typography.labelSmall, modifier = Modifier.align(Alignment.CenterHorizontally).padding(bottom = 6.dp))
    }
}

@Composable
private fun BarAtas(vm: AppViewModel, bukaLaci: () -> Unit) {
    val w = LocalWarna.current
    var menuModel by remember { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = bukaLaci) { Icon(Icons.Outlined.Menu, "Menu") }
        Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(vm.judul, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleMedium)
            Box {
                Row(Modifier.clip(RoundedCornerShape(8.dp)).clickable { menuModel = true }.padding(horizontal = 6.dp, vertical = 1.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    Text("Hermes · " + vm.model.ifBlank { vm.status?.model?.ifBlank { null } ?: "model bawaan" }, color = w.redup,
                        style = MaterialTheme.typography.labelMedium, maxLines = 1)
                    Icon(Icons.Outlined.KeyboardArrowDown, null, tint = w.redup, modifier = Modifier.size(16.dp))
                }
                MenuModel(vm, menuModel) { menuModel = false }
            }
        }
        IconButton(onClick = vm::percakapanBaru) { Icon(Icons.AutoMirrored.Outlined.Chat, "Percakapan baru") }
    }
}

@Composable
fun MenuModel(vm: AppViewModel, buka: Boolean, tutup: () -> Unit) {
    DropdownMenu(expanded = buka, onDismissRequest = tutup) {
        DropdownMenuItem(text = { Column { Text("Bawaan Hermes"); Text(vm.status?.model ?: "dari `hermes model`",
            style = MaterialTheme.typography.labelSmall, color = LocalWarna.current.redup) } },
            onClick = { vm.pilihModel(""); tutup() }, trailingIcon = { if (vm.model.isBlank()) Titik(LocalWarna.current.aksen) })
        vm.combo.forEach { c ->
            DropdownMenuItem(text = { Column { Text(c); Text(if (c.contains("gratis")) "9Router · model gratis" else "9Router · model berbayar",
                style = MaterialTheme.typography.labelSmall, color = LocalWarna.current.redup) } },
                onClick = { vm.pilihModel(c); tutup() }, trailingIcon = { if (vm.model == c) Titik(LocalWarna.current.aksen) })
        }
    }
}

@Composable
private fun SpandukServer(vm: AppViewModel) {
    val w = LocalWarna.current
    Row(
        Modifier.padding(horizontal = 16.dp, vertical = 6.dp).fillMaxWidth().background(w.permukaan, RoundedCornerShape(14.dp))
            .border(1.dp, w.garis, RoundedCornerShape(14.dp)).padding(start = 14.dp, end = 4.dp, top = 6.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(if (vm.koneksi == Koneksi.TOKEN_SALAH) "Token server salah" else "Server reditor di NetHunter belum jalan",
            style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
        TextButton(onClick = { if (vm.koneksi == Koneksi.TOKEN_SALAH) vm.ambilToken() else vm.nyalakanServer() }) {
            Text(if (vm.koneksi == Koneksi.TOKEN_SALAH) "Ambil token" else "Nyalakan")
        }
    }
}

@Composable
private fun Sambutan(vm: AppViewModel) {
    val w = LocalWarna.current
    val jam = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
    val salam = when (jam) { in 4..10 -> "Selamat pagi"; in 11..14 -> "Selamat siang"; in 15..17 -> "Selamat sore"; else -> "Selamat malam" }
    val saran = listOf(
        "Cari 5 ide video Shorts tentang ekonomi barang sehari-hari",
        "Tulis naskah VO 60 detik soal mesin cetak offset",
        "Cek kesiapan reditor (reditor doctor)",
        "Riset topik: kenapa harga kemasan naik?",
    )
    Column(Modifier.fillMaxSize().padding(horizontal = 24.dp), verticalArrangement = Arrangement.Center) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Lambang(Modifier.size(44.dp))
            Spacer(Modifier.size(6.dp))
            Text("$salam, Cetakinds", style = MaterialTheme.typography.headlineMedium)
        }
        Text("Hermes siap membantu channel dan video kamu.", color = w.redup, style = MaterialTheme.typography.bodyLarge,
            modifier = Modifier.padding(top = 6.dp, bottom = 22.dp))
        saran.forEach { s ->
            Text(s, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(vertical = 4.dp).fillMaxWidth()
                .clip(RoundedCornerShape(12.dp)).border(1.dp, w.garis, RoundedCornerShape(12.dp))
                .clickable { vm.kirim(s) }.padding(horizontal = 14.dp, vertical = 12.dp))
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun GelembungPengguna(teks: String) {
    val w = LocalWarna.current
    val papan = LocalClipboardManager.current
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
        Text(teks, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.widthIn(max = 320.dp)
            .clip(RoundedCornerShape(20.dp)).background(w.gelembung)
            .combinedClickable(onClick = {}, onLongClick = { papan.setText(AnnotatedString(teks)) })
            .padding(horizontal = 16.dp, vertical = 10.dp))
    }
}

@Composable
private fun JawabanHermes(p: Tampil, terakhir: Boolean, ulangi: () -> Unit) {
    val w = LocalWarna.current
    val papan = LocalClipboardManager.current
    var bukaAlat by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxWidth()) {
        if (p.alat.isNotEmpty()) {
            Row(Modifier.clip(RoundedCornerShape(10.dp)).border(1.dp, w.garis, RoundedCornerShape(10.dp))
                .clickable { bukaAlat = !bukaAlat }.padding(horizontal = 10.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Build, null, tint = w.redup, modifier = Modifier.size(15.dp))
                Spacer(Modifier.size(8.dp))
                Text(if (p.mengalir) p.alat.last().take(48) else "${p.alat.size} langkah alat", color = w.redup,
                    style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.widthIn(max = 260.dp))
                Icon(if (bukaAlat) Icons.Outlined.ExpandLess else Icons.Outlined.ExpandMore, null, tint = w.redup, modifier = Modifier.size(18.dp))
            }
            AnimatedVisibility(bukaAlat) {
                Column(Modifier.padding(top = 6.dp).fillMaxWidth().background(w.kode, RoundedCornerShape(10.dp)).padding(10.dp)) {
                    p.alat.forEach { Text("› $it", style = MaterialTheme.typography.bodySmall, color = w.redup) }
                }
            }
            Spacer(Modifier.size(10.dp))
        }
        if (p.teks.isNotBlank()) Markdown(p.teks)
        if (p.mengalir) Berpikir(Modifier.padding(top = if (p.teks.isBlank()) 2.dp else 8.dp))
        p.galat.forEach {
            Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(top = 8.dp).fillMaxWidth()
                    .background(MaterialTheme.colorScheme.error.copy(alpha = 0.08f), RoundedCornerShape(10.dp)).padding(10.dp))
        }
        if (p.dihentikan) Text("Dihentikan", color = w.redup, style = MaterialTheme.typography.labelMedium, modifier = Modifier.padding(top = 6.dp))
        if (!p.mengalir && p.teks.isNotBlank()) Row(Modifier.padding(top = 4.dp)) {
            IconButton(onClick = { papan.setText(AnnotatedString(p.teks)) }, modifier = Modifier.size(34.dp)) {
                Icon(Icons.Outlined.ContentCopy, "Salin", tint = w.redup, modifier = Modifier.size(17.dp))
            }
            if (terakhir) IconButton(onClick = ulangi, modifier = Modifier.size(34.dp)) {
                Icon(Icons.Outlined.Refresh, "Ulangi", tint = w.redup, modifier = Modifier.size(18.dp))
            }
        }
    }
}

/** Lambang aplikasi (sayap orisinal) dengan warna aksen. */
@Composable
fun Lambang(modifier: Modifier = Modifier) {
    Icon(painterResource(R.drawable.ic_lambang), null, tint = LocalWarna.current.aksen, modifier = modifier)
}

/** Penanda "sedang berpikir": lambang yang berdenyut. */
@Composable
fun Berpikir(modifier: Modifier = Modifier) {
    val t = rememberInfiniteTransition(label = "denyut")
    val a by t.animateFloat(0.25f, 1f, infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "alpha")
    Lambang(modifier.size(30.dp).alpha(a))
}

@Composable
private fun Komposer(vm: AppViewModel) {
    val w = LocalWarna.current
    var menuTambah by remember { mutableStateOf(false) }
    var menuModel by remember { mutableStateOf(false) }
    val cepat = listOf(
        "Riset" to "Riset bersumber untuk topik: ",
        "Naskah VO" to "Tulis naskah VO Shorts 60 detik tentang ",
        "Ide video" to "Beri 5 ide video untuk channel Cetakinds tentang ",
        "Cek reditor" to "Jalankan `reditor doctor` dan jelaskan hasilnya singkat.",
    )
    Column(
        Modifier.padding(horizontal = 12.dp, vertical = 6.dp).fillMaxWidth()
            .background(w.permukaan, RoundedCornerShape(24.dp)).border(1.dp, w.garis, RoundedCornerShape(24.dp))
            .padding(start = 16.dp, end = 8.dp, top = 12.dp, bottom = 6.dp)
    ) {
        BasicTextField(
            value = vm.draf, onValueChange = { vm.draf = it },
            textStyle = MaterialTheme.typography.bodyLarge.copy(color = MaterialTheme.colorScheme.onSurface),
            cursorBrush = SolidColor(w.aksen), maxLines = 8,
            modifier = Modifier.fillMaxWidth().heightIn(min = 26.dp).padding(end = 8.dp),
            decorationBox = { f ->
                if (vm.draf.isEmpty()) Text(if (vm.pesan.isEmpty()) "Tanya Hermes apa saja" else "Balas ke Hermes…",
                    color = w.redup, style = MaterialTheme.typography.bodyLarge)
                f()
            },
        )
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 6.dp)) {
            Box {
                IconButton(onClick = { menuTambah = true }, modifier = Modifier.size(36.dp).border(1.dp, w.garis, CircleShape)) {
                    Icon(Icons.Outlined.Add, "Perintah cepat", modifier = Modifier.size(20.dp))
                }
                DropdownMenu(expanded = menuTambah, onDismissRequest = { menuTambah = false }) {
                    cepat.forEach { (label, isi) ->
                        DropdownMenuItem(text = { Text(label) }, onClick = { vm.draf = isi; menuTambah = false })
                    }
                }
            }
            Spacer(Modifier.size(8.dp))
            Box {
                Row(Modifier.clip(RoundedCornerShape(10.dp)).clickable { menuModel = true }.padding(horizontal = 8.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    Text(vm.model.ifBlank { "Bawaan" }, style = MaterialTheme.typography.labelLarge, color = w.redup)
                    Icon(Icons.Outlined.KeyboardArrowDown, null, tint = w.redup, modifier = Modifier.size(16.dp))
                }
                MenuModel(vm, menuModel) { menuModel = false }
            }
            Spacer(Modifier.weight(1f))
            val jalan = vm.berjalan != null
            val bisa = jalan || vm.draf.isNotBlank()
            IconButton(
                onClick = { if (jalan) vm.hentikan() else vm.kirim() }, enabled = bisa,
                modifier = Modifier.size(36.dp).background(if (bisa) w.aksen else w.garis, CircleShape),
            ) {
                Icon(if (jalan) Icons.Outlined.Stop else Icons.Outlined.ArrowUpward, if (jalan) "Hentikan" else "Kirim",
                    tint = Color.White, modifier = Modifier.size(20.dp))
            }
        }
    }
}
