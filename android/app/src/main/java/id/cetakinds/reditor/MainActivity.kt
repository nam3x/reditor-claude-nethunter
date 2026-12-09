package id.cetakinds.reditor

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import id.cetakinds.reditor.ui.App
import id.cetakinds.reditor.ui.AppViewModel
import id.cetakinds.reditor.ui.ReditorTheme

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        terimaBagikan(intent)
        setContent {
            val gelap = when (vm.tema) {
                "gelap" -> true
                "terang" -> false
                else -> resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK ==
                    android.content.res.Configuration.UI_MODE_NIGHT_YES
            }
            enableEdgeToEdge(
                statusBarStyle = if (gelap) SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
                else SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT),
            )
            ReditorTheme(vm.tema) { App(vm) }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        terimaBagikan(intent)
    }

    override fun onResume() {
        super.onResume()
        vm.saatTampil()
    }

    /** Teks yang dibagikan dari aplikasi lain (mis. link YouTube) masuk ke kolom pesan. */
    private fun terimaBagikan(i: Intent?) {
        if (i?.action == Intent.ACTION_SEND) {
            i.getStringExtra(Intent.EXTRA_TEXT)?.let { vm.draf = it }
        }
    }
}
