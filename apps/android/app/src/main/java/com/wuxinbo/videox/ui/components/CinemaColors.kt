package com.wuxinbo.videox.ui.components

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.luminance

// Keep the stored Android identifiers and match packages/design-tokens/appearance.ts.
internal enum class CinemaPalette(val label: String, val dark: Color, val light: Color) {
    ROSE("玫瑰", Color(0xFFFF7096), Color(0xFFA82451)),
    AMBER("琥珀", Color(0xFFF0B072), Color(0xFF895016)),
    CORAL("珊瑚", Color(0xFFFF8F6B), Color(0xFFAC3A28)),
    JADE("翡翠", Color(0xFF5FD3A8), Color(0xFF126951)),
    BLUE("天青", Color(0xFF6FA8FF), Color(0xFF255AA7)),
    ORCHID("紫罗兰", Color(0xFFA98BFA), Color(0xFF6343A6));

    fun accent(lightMode: Boolean) = if (lightMode) light else dark
}

// White captions and controls on artwork always use a dark backing.
internal val MediaShade = Color(0xFF08090C)
private val DarkInk = Color(0xFF1A0A0E)
private val DarkText = Color(0xFFF4F5F8)
private val LightBg = Color(0xFFF5F6FA)
private val LightText = Color(0xFF232938)

internal fun cinemaColors(palette: CinemaPalette, light: Boolean) =
    if (light) lightColorScheme(
        primary = palette.light,
        onPrimary = Color.White,
        primaryContainer = palette.light.copy(alpha = .08f).compositeOver(Color.White),
        onPrimaryContainer = palette.light,
        secondary = palette.light,
        onSecondary = Color.White,
        inversePrimary = palette.dark,
        background = LightBg,
        onBackground = LightText,
        surface = Color.White,
        surfaceVariant = Color(0xFFEEF1F6),
        onSurface = LightText,
        onSurfaceVariant = Color(0xFF556075),
        outline = Color(0xFF778398),
        outlineVariant = Color(0x29242E43),
        error = Color(0xFFA82839),
    ) else darkColorScheme(
        primary = palette.dark,
        onPrimary = DarkInk,
        primaryContainer = Color(0xFF38232C),
        onPrimaryContainer = DarkText,
        secondary = Color(0xFFFFA0B0),
        onSecondary = DarkInk,
        inversePrimary = palette.light,
        background = MediaShade,
        onBackground = DarkText,
        surface = Color(0xFF13161D),
        surfaceVariant = Color(0xFF1A1E27),
        onSurface = DarkText,
        onSurfaceVariant = Color(0xFF9AA2B1),
        outline = Color(0xFF777985),
        outlineVariant = Color(0x20FFFFFF),
    )

internal val Bg: Color
    @Composable get() = MaterialTheme.colorScheme.background
internal val LightAppearance: Boolean
    @Composable get() = Bg.luminance() > .5f
internal val Panel: Color
    @Composable get() = MaterialTheme.colorScheme.surface
internal val Chip: Color
    @Composable get() = MaterialTheme.colorScheme.surfaceVariant
internal val TextColor: Color
    @Composable get() = MaterialTheme.colorScheme.onSurface
internal val Dim: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
internal val SecondaryText: Color
    @Composable get() = if (LightAppearance) Color(0xFF4E596B) else Color(0xFFBCC2CE)
internal val MutedText: Color
    @Composable get() = if (LightAppearance) Color(0xFF59667A) else Color(0xFF7B8494)
internal val Pink: Color
    @Composable get() = MaterialTheme.colorScheme.primary
internal val AccentInk: Color
    @Composable get() = MaterialTheme.colorScheme.onPrimary
internal val MediaAccent: Color
    @Composable get() = if (LightAppearance) MaterialTheme.colorScheme.inversePrimary else Pink
internal val CoralTint: Color
    @Composable get() = Pink.copy(alpha = if (LightAppearance) .08f else .14f)
internal val Gold: Color
    @Composable get() = if (LightAppearance) Color(0xFF895016) else Color(0xFFDFC69A)
internal val SubtitleText: Color
    @Composable get() = if (LightAppearance) Color(0xFF255AA7) else Color(0xFFBAC9FF)
internal val Glass: Color
    @Composable get() = if (LightAppearance) Color(0xEFFFFFFF) else Color(0xCC101218)
internal val GlassLine: Color
    @Composable get() = MaterialTheme.colorScheme.outlineVariant
internal val SubtleLine: Color
    @Composable get() = if (LightAppearance) Color(0x1F242E43) else Color(0x12FFFFFF)
internal val CardFill: Color
    @Composable get() = if (LightAppearance) Panel else Color.White.copy(alpha = .04f)
internal val ControlFill: Color
    @Composable get() = if (LightAppearance) TextColor.copy(alpha = .065f) else Color.White.copy(alpha = .07f)
internal val FieldFill: Color
    @Composable get() = if (LightAppearance) Panel else Color.Black.copy(alpha = .22f)
internal val SheetTint: Color
    @Composable get() = if (LightAppearance) Color(0xEFFFFFFF) else Color(0xDF0F1219)
internal val SheetBackground: Color
    @Composable get() = if (LightAppearance) Panel else Color(0xFF111319)
internal val SheetScrim: Color
    @Composable get() = if (LightAppearance) Color(0x24232938) else Color(0x52030407)
