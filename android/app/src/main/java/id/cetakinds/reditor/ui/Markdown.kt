package id.cetakinds.reditor.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Blok markdown sederhana: cukup untuk jawaban agen (judul, paragraf, daftar, kutipan, kode, garis, tabel ringan). */
sealed interface Blok {
    data class Judul(val level: Int, val teks: String) : Blok
    data class Paragraf(val teks: String) : Blok
    data class Daftar(val item: List<Pair<String, String>>) : Blok   // (penanda, teks)
    data class Kutip(val teks: String) : Blok
    data class Kode(val bahasa: String, val teks: String) : Blok
    data class Tabel(val baris: List<List<String>>) : Blok
    data object Garis : Blok
}

fun uraiMarkdown(md: String): List<Blok> {
    val out = mutableListOf<Blok>()
    val baris = md.replace("\r", "").lines()
    var i = 0
    val para = StringBuilder()
    fun tutupPara() {
        if (para.isNotBlank()) out += Blok.Paragraf(para.toString().trim())
        para.clear()
    }
    val reDaftar = Regex("""^\s*([-*+]|\d+[.)])\s+(.*)$""")
    while (i < baris.size) {
        val b = baris[i]
        val t = b.trim()
        when {
            t.startsWith("```") -> {
                tutupPara()
                val bhs = t.removePrefix("```").trim()
                val isi = StringBuilder()
                i++
                while (i < baris.size && !baris[i].trim().startsWith("```")) {
                    isi.appendLine(baris[i]); i++
                }
                out += Blok.Kode(bhs, isi.toString().trimEnd('\n'))
            }
            t.isEmpty() -> tutupPara()
            Regex("^#{1,6}\\s").containsMatchIn(t) -> {
                tutupPara()
                val lv = t.takeWhile { it == '#' }.length
                out += Blok.Judul(lv, t.drop(lv).trim())
            }
            t == "---" || t == "***" || t == "___" -> { tutupPara(); out += Blok.Garis }
            t.startsWith(">") -> {
                tutupPara()
                val isi = StringBuilder()
                while (i < baris.size && baris[i].trim().startsWith(">")) {
                    isi.appendLine(baris[i].trim().removePrefix(">").trim()); i++
                }
                out += Blok.Kutip(isi.toString().trim()); continue
            }
            t.startsWith("|") && i + 1 < baris.size && baris[i + 1].trim().matches(Regex("^\\|?\\s*:?-{2,}.*")) -> {
                tutupPara()
                val rows = mutableListOf<List<String>>()
                while (i < baris.size && baris[i].trim().startsWith("|")) {
                    val r = baris[i].trim().trim('|').split("|").map { it.trim() }
                    if (!r.all { it.matches(Regex(":?-{2,}:?")) }) rows += r
                    i++
                }
                out += Blok.Tabel(rows); continue
            }
            reDaftar.matches(b) -> {
                tutupPara()
                val item = mutableListOf<Pair<String, String>>()
                while (i < baris.size && (reDaftar.matches(baris[i]) || (item.isNotEmpty() && baris[i].startsWith("  ") && baris[i].isNotBlank()))) {
                    val m = reDaftar.find(baris[i])
                    if (m != null) {
                        val pen = m.groupValues[1]
                        val indent = baris[i].takeWhile { it == ' ' }.length
                        item += ((if (pen.first().isDigit()) pen else "•").let { "  ".repeat(indent / 2) + it }) to m.groupValues[2]
                    } else {
                        val (p, s) = item.removeAt(item.size - 1)
                        item += p to (s + " " + baris[i].trim())
                    }
                    i++
                }
                out += Blok.Daftar(item); continue
            }
            else -> para.append(if (para.isEmpty()) t else "\n$t")
        }
        i++
    }
    tutupPara()
    return out
}

/** Markdown sebaris: **tebal**, *miring*, `kode`, [tautan](url), ~~coret~~. */
fun sebaris(teks: String, kodeLatar: Color, aksen: Color): AnnotatedString = buildAnnotatedString {
    val re = Regex("""(\*\*|__)(.+?)\1|(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?!\w)|`([^`]+)`|\[([^\]]+)]\((\S+?)\)|~~(.+?)~~""")
    var pos = 0
    for (m in re.findAll(teks)) {
        append(teks.substring(pos, m.range.first))
        val g = m.groupValues
        when {
            g[2].isNotEmpty() -> withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append(sebaris(g[2], kodeLatar, aksen)) }
            g[3].isNotEmpty() -> withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { append(sebaris(g[3], kodeLatar, aksen)) }
            g[4].isNotEmpty() -> withStyle(SpanStyle(fontFamily = FontFamily.Monospace, background = kodeLatar, fontSize = 14.sp)) {
                append(" " + g[4] + " ")
            }
            g[5].isNotEmpty() -> withLink(
                LinkAnnotation.Url(g[6], TextLinkStyles(SpanStyle(color = aksen, textDecoration = TextDecoration.Underline)))
            ) { append(g[5]) }
            g[7].isNotEmpty() -> withStyle(SpanStyle(textDecoration = TextDecoration.LineThrough)) { append(g[7]) }
        }
        pos = m.range.last + 1
    }
    append(teks.substring(pos))
}

@Composable
fun Markdown(md: String, modifier: Modifier = Modifier) {
    val w = LocalWarna.current
    val blok = remember(md) { uraiMarkdown(md) }
    val gaya = MaterialTheme.typography.bodyLarge
    SelectionContainer(modifier) {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            for (b in blok) when (b) {
                is Blok.Judul -> Text(
                    sebaris(b.teks, w.kode, w.aksen),
                    style = gaya.copy(
                        fontSize = when (b.level) { 1 -> 22.sp; 2 -> 19.sp; else -> 17.sp },
                        fontWeight = FontWeight.SemiBold, lineHeight = 28.sp,
                    ),
                    modifier = Modifier.padding(top = 4.dp),
                )
                is Blok.Paragraf -> Text(sebaris(b.teks, w.kode, w.aksen), style = gaya)
                is Blok.Daftar -> Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    for ((p, s) in b.item) Row {
                        val ind = p.takeWhile { it == ' ' }.length
                        Text(p.trim(), style = gaya, color = w.redup,
                            modifier = Modifier.padding(start = (ind * 6).dp).width(if (p.trim() == "•") 18.dp else 26.dp))
                        Text(sebaris(s, w.kode, w.aksen), style = gaya)
                    }
                }
                is Blok.Kutip -> Row(Modifier.height(IntrinsicSize.Min)) {
                    Box(Modifier.width(3.dp).fillMaxHeight().background(w.garis, RoundedCornerShape(2.dp)))
                    Text(sebaris(b.teks, w.kode, w.aksen), style = gaya.copy(color = w.redup, fontStyle = FontStyle.Italic),
                        modifier = Modifier.padding(start = 12.dp))
                }
                is Blok.Kode -> BlokKode(b.bahasa, b.teks)
                is Blok.Tabel -> Column(
                    Modifier.fillMaxWidth().background(w.kode, RoundedCornerShape(10.dp)).horizontalScroll(rememberScrollState())
                        .padding(10.dp)
                ) {
                    b.baris.forEachIndexed { idx, r ->
                        Row {
                            for (c in r) Text(sebaris(c, w.kode, w.aksen), modifier = Modifier.width(140.dp).padding(end = 10.dp),
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = if (idx == 0) FontWeight.SemiBold else null))
                        }
                        if (idx == 0) HorizontalDivider(color = w.garis, modifier = Modifier.padding(vertical = 4.dp))
                    }
                }
                Blok.Garis -> HorizontalDivider(color = w.garis)
            }
        }
    }
}

@Composable
fun BlokKode(bahasa: String, teks: String) {
    val w = LocalWarna.current
    val papan = LocalClipboardManager.current
    Column(Modifier.fillMaxWidth().background(w.kode, RoundedCornerShape(12.dp))) {
        Row(Modifier.fillMaxWidth().padding(start = 14.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(bahasa.ifBlank { "kode" }, color = w.redup, style = MaterialTheme.typography.labelMedium,
                modifier = Modifier.weight(1f))
            IconButton(onClick = { papan.setText(AnnotatedString(teks)) }) {
                Icon(Icons.Outlined.ContentCopy, "Salin kode", tint = w.redup, modifier = Modifier.padding(2.dp))
            }
        }
        Text(
            teks, fontFamily = FontFamily.Monospace, fontSize = 13.sp, lineHeight = 19.sp,
            modifier = Modifier.horizontalScroll(rememberScrollState()).padding(start = 14.dp, end = 14.dp, bottom = 14.dp),
        )
    }
}
