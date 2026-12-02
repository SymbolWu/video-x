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
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.core.ArtworkSize
import java.util.UUID

internal fun durationLabel(ms: Long) = if (ms < 60000) "${ms/1000} 秒" else "${(ms+30000)/60000} 分钟"

internal val Bg = Color(0xFF08090C)
internal val Panel = Color(0xFF13161D)
internal val Chip = Color(0xFF1A1E27)
internal val TextColor = Color(0xFFF4F5F8)
internal val SecondaryText = Color(0xFFBCC2CE)
internal val Dim = Color(0xFF9AA2B1)
internal val MutedText = Color(0xFF7B8494)
internal enum class CinemaPalette(val label: String, val accent: Color) {
    ROSE("玫瑰", Color(0xFFFF7096)),
    AMBER("琥珀", Color(0xFFF0B072)),
    CORAL("珊瑚", Color(0xFFFF8F6B)),
    JADE("翡翠", Color(0xFF5FD3A8)),
    BLUE("天青", Color(0xFF6FA8FF)),
    ORCHID("紫罗兰", Color(0xFFA98BFA)),
}

internal val Pink: Color
    @Composable get() = MaterialTheme.colorScheme.primary
internal val AccentInk = Color(0xFF1A0A0E)
internal val CoralTint: Color
    @Composable get() = Pink.copy(alpha = .14f)
internal val Glass = Color(0xCC101218)
internal val GlassLine = Color(0x20FFFFFF)
internal val SubtleLine = Color(0x12FFFFFF)
internal val ControlShape = RoundedCornerShape(9.dp)
internal val Gold = Color(0xFFDFC69A)
internal fun cinemaColors(palette: CinemaPalette) =
    darkColorScheme(
        primary = palette.accent,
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
    label: String?,
    modifier: Modifier,
    contentScale: ContentScale = ContentScale.Crop,
    fallbackId: UUID? = null,
    fitWithBackdrop: Boolean = false,
    backgroundColor: Color = Chip,
    artworkSize: ArtworkSize = ArtworkSize.FULL,
) {
    val bmp by key(vm, vm.server, vm.profile?.id, id, fallbackId, artworkSize) {
        val artworkIds = remember { listOfNotNull(id, fallbackId).distinct() }
        val cached = remember { artworkIds.firstNotNullOfOrNull { vm.cachedArtwork(it, artworkSize) } }
        produceState(initialValue = cached) {
            for (artworkId in artworkIds) {
                val image = try {
                    vm.artwork(artworkId, artworkSize)
                } catch (_: java.io.IOException) {
                    null
                }
                if (image != null) {
                    value = image
                    break
                }
            }
        }
    }
    Box(modifier.background(backgroundColor), contentAlignment = Alignment.Center) {
        bmp?.let {
            val image = it.asImageBitmap()
            if (fitWithBackdrop) Image(
                image,
                null,
                Modifier.matchParentSize().graphicsLayer {
                    alpha = .45f
                    scaleX = 1.16f
                    scaleY = 1.16f
                }.blur(12.dp),
                contentScale = ContentScale.Crop,
            )
            Image(
                image,
                label,
                Modifier.fillMaxSize(),
                contentScale = if (fitWithBackdrop) ContentScale.Fit else contentScale,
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
