package com.wuxinbo.videox.ui.components

import android.os.Build
import android.view.WindowManager
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.window.DialogWindowProvider
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import java.util.UUID
import kotlinx.coroutines.CancellationException

internal fun durationLabel(ms: Long) = if (ms < 60000) "${ms/1000} 秒" else "${(ms+30000)/60000} 分钟"

internal val Bg = Color(0xFF0F1013)
internal val Panel = Color(0xFF191B22)
internal val Chip = Color(0xFF242630)
internal val TextColor = Color(0xFFF5F3F5)
internal val Dim = Color(0xFFB8B8C2)
internal val Pink = Color(0xFFFF5C7A)
internal val AccentInk = Color(0xFF1A0A0E)
internal val CoralTint = Pink.copy(alpha = .14f)
internal val Glass = Color(0xDD11131A)
internal val GlassLine = Color(0x36FFFFFF)
internal val ControlShape = RoundedCornerShape(9.dp)
internal val Gold = Color(0xFFDFC69A)
internal val cinemaColors =
    darkColorScheme(
        primary = Pink,
        onPrimary = AccentInk,
        primaryContainer = Color(0xFF38232C),
        onPrimaryContainer = TextColor,
        secondary = Color(0xFFFFA0B0),
        onSecondary = AccentInk,
        background = Bg,
        surface = Panel,
        surfaceVariant = Chip,
        onSurface = TextColor,
        onSurfaceVariant = Dim,
        onBackground = TextColor,
        outline = Color(0xFF777985),
        outlineVariant = GlassLine,
    )

@Composable
internal fun Glyph(id: Int, label: String? = null, size: Int = 20, color: Color = TextColor) {
    Icon(painterResource(id), label, Modifier.size(size.dp), tint = color)
}

@Composable
internal fun Art(
    vm: LibraryViewModel,
    id: UUID?,
    label: String,
    modifier: Modifier,
    contentScale: ContentScale = ContentScale.Crop,
) {
    val bmp by
        produceState<android.graphics.Bitmap?>(null, id, vm.server) {
            value = null
            if (id != null)
                try {
                    value = vm.artwork(id)
                } catch (e: CancellationException) {
                    throw e
                } catch (_: java.io.IOException) {}
        }
    Box(modifier.background(Chip), contentAlignment = Alignment.Center) {
        bmp?.let {
            Image(
                it.asImageBitmap(),
                label,
                Modifier.fillMaxSize(),
                contentScale = contentScale,
            )
        } ?: Glyph(R.drawable.vx_grid, null, 20, Dim.copy(alpha = .55f))
    }
}

@Composable
internal fun SmallButton(id: Int, label: String, action: () -> Unit, color: Color = TextColor) {
    IconButton(onClick = action, modifier = Modifier.size(48.dp)) { Glyph(id, label, 20, color) }
}

@Composable
internal fun Choice(
    label: String,
    selected: Boolean,
    action: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier
            .heightIn(min = 48.dp)
            .clip(RoundedCornerShape(7.dp))
            .background(if (selected) CoralTint else Chip)
            .clickable(onClick = action)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = if (selected) Pink else TextColor, fontSize = 12.sp, maxLines = 2)
    }
}

internal fun Modifier.cinemaPanel(color: Color = Panel) =
    clip(ControlShape).background(color).border(1.dp, GlassLine, ControlShape)

@Composable
internal fun GlassBackdropBlur() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
    val window = (LocalView.current.parent as? DialogWindowProvider)?.window ?: return
    val radius = with(LocalDensity.current) { 12.dp.roundToPx() }
    DisposableEffect(window, radius) {
        val previous = window.attributes.blurBehindRadius
        window.attributes = window.attributes.apply { blurBehindRadius = radius }
        window.addFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND)
        onDispose {
            window.clearFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND)
            window.attributes = window.attributes.apply { blurBehindRadius = previous }
        }
    }
}
