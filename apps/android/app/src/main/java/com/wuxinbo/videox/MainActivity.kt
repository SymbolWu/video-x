package com.wuxinbo.videox

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.invisibleToUser
import androidx.core.view.WindowCompat
import androidx.lifecycle.viewmodel.compose.viewModel
import com.wuxinbo.videox.ui.components.cinemaColors
import com.wuxinbo.videox.ui.library.LibraryApp
import com.wuxinbo.videox.ui.playback.PlaybackScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
        )
        setContent {
            val vm: LibraryViewModel = viewModel()
            val light = vm.lightMode
            val lightBars = light && vm.playback == null
            SideEffect {
                val controller = WindowCompat.getInsetsController(window, window.decorView)
                controller.isAppearanceLightStatusBars = lightBars
                controller.isAppearanceLightNavigationBars = lightBars
            }
            MaterialTheme(colorScheme = cinemaColors(vm.palette, light)) {
                Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    val playback = vm.playback
                    Box(Modifier.fillMaxSize()) {
                        Box(if (playback == null) Modifier else Modifier.clearAndSetSemantics { invisibleToUser() }) {
                            LibraryApp(vm)
                        }
                        if (playback != null) key(playback.sessionId) {
                            MaterialTheme(colorScheme = cinemaColors(vm.palette, light = false)) {
                                PlaybackScreen(vm, playback)
                            }
                        }
                    }
                }
            }
        }
    }
}
