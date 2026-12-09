package id.cetakinds.reditor.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/** Warna tambahan di luar skema Material (gelembung pesan, kode, garis). */
@Immutable
data class Warna(
    val latar: Color,
    val permukaan: Color,
    val gelembung: Color,
    val kode: Color,
    val garis: Color,
    val redup: Color,
    val aksen: Color,
    val laci: Color,
)

private val Terang = Warna(
    latar = Color(0xFFFAF9F5), permukaan = Color(0xFFFFFFFF), gelembung = Color(0xFFF0EEE6), kode = Color(0xFFF3F1EA),
    garis = Color(0xFFE5E2D9), redup = Color(0xFF73716B), aksen = Color(0xFFC2703D), laci = Color(0xFFF3F1EA),
)
private val Gelap = Warna(
    latar = Color(0xFF262624), permukaan = Color(0xFF30302E), gelembung = Color(0xFF141413), kode = Color(0xFF1F1E1D),
    garis = Color(0xFF3E3E3A), redup = Color(0xFFA6A39B), aksen = Color(0xFFE08A52), laci = Color(0xFF1F1E1D),
)

val LocalWarna = staticCompositionLocalOf { Terang }

val Serif = FontFamily.Serif

@Composable
fun ReditorTheme(tema: String, isi: @Composable () -> Unit) {
    val gelap = when (tema) { "gelap" -> true; "terang" -> false; else -> isSystemInDarkTheme() }
    val w = if (gelap) Gelap else Terang
    val skema = if (gelap) darkColorScheme(
        primary = w.aksen, onPrimary = Color.White, background = w.latar, surface = w.latar, onBackground = Color(0xFFF5F4EF),
        onSurface = Color(0xFFF5F4EF), surfaceVariant = w.permukaan, onSurfaceVariant = w.redup, outline = w.garis,
        surfaceContainer = w.permukaan, surfaceContainerHigh = w.permukaan, secondaryContainer = w.gelembung,
    ) else lightColorScheme(
        primary = w.aksen, onPrimary = Color.White, background = w.latar, surface = w.latar, onBackground = Color(0xFF1F1E1B),
        onSurface = Color(0xFF1F1E1B), surfaceVariant = w.permukaan, onSurfaceVariant = w.redup, outline = w.garis,
        surfaceContainer = w.permukaan, surfaceContainerHigh = w.permukaan, secondaryContainer = w.gelembung,
    )
    val dasar = Typography()
    val huruf = dasar.copy(
        bodyLarge = TextStyle(fontSize = 16.sp, lineHeight = 25.sp),
        bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 21.sp),
        headlineMedium = TextStyle(fontFamily = Serif, fontSize = 30.sp, lineHeight = 38.sp, fontWeight = FontWeight.Normal),
        titleMedium = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Medium),
    )
    androidx.compose.runtime.CompositionLocalProvider(LocalWarna provides w) {
        MaterialTheme(colorScheme = skema, typography = huruf) {
            androidx.compose.runtime.CompositionLocalProvider(
                androidx.compose.material3.LocalContentColor provides skema.onBackground, content = isi,
            )
        }
    }
}
