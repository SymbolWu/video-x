package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.R
import com.wuxinbo.videox.LibraryDestination
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.LightAppearance
import com.wuxinbo.videox.ui.components.Panel
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.components.TextColor
import com.wuxinbo.videox.ui.components.backdropGlass

private val NavigationInset = 16.dp
internal val LibraryNavigationHeight = 60.dp
internal val LibraryNavigationBottomSpacing = 30.dp
private val NavigationShape = RoundedCornerShape(22.dp)

private val destinations = listOf(
    LibraryDestination.DISCOVER to R.drawable.vx_nav_discover,
    LibraryDestination.LIBRARY to R.drawable.vx_nav_library,
    LibraryDestination.COLLECTIONS to R.drawable.vx_nav_collections,
    LibraryDestination.PROFILE to R.drawable.vx_nav_profile,
)

@Composable
internal fun LibraryBottomNavigation(
    selected: LibraryDestination,
    onSelect: (LibraryDestination) -> Unit,
    contentLayer: GraphicsLayer?,
    bottomMargin: Dp,
    modifier: Modifier = Modifier,
) {
    val light = LightAppearance
    val background = if (light) Panel else Color(0xFF101218)
    Row(
        modifier.padding(start = NavigationInset, end = NavigationInset, bottom = bottomMargin)
            .fillMaxWidth().height(LibraryNavigationHeight).clip(NavigationShape)
            .backdropGlass(
                source = contentLayer,
                alignment = Alignment.BottomCenter,
                tint = background.copy(alpha = if (light) .88f else .46f),
                fallbackTint = if (light) background else background.copy(alpha = .64f),
                offsetY = -bottomMargin,
            )
            .border(1.dp, GlassLine, NavigationShape)
            .padding(horizontal = 9.dp)
            .selectableGroup(),
    ) {
        val accent = Pink
        destinations.forEach { (destination, icon) ->
            val active = destination == selected
            Box(
                Modifier.weight(1f).fillMaxHeight()
                    .selectable(active, role = Role.Tab) { onSelect(destination) },
                contentAlignment = Alignment.Center,
            ) {
                if (active) {
                    Spacer(
                        Modifier.align(Alignment.TopCenter).padding(top = 5.dp).size(46.dp, 32.dp)
                            .drawWithCache {
                                val center = Offset(size.width / 2, size.height / 2)
                                val glow = Brush.radialGradient(
                                    0f to accent.copy(alpha = .22f),
                                    .78f to Color.Transparent,
                                    center = center,
                                    radius = size.height / 2,
                                )
                                onDrawBehind {
                                    scale(size.width / size.height, 1f, pivot = center) { drawRect(glow) }
                                }
                            },
                    )
                }
                Column(
                    Modifier.padding(top = 2.dp),
                    verticalArrangement = Arrangement.spacedBy(3.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(Modifier.offset(y = if (active) (-1).dp else 0.dp)) {
                        Glyph(icon, size = 18, color = if (active) accent else SecondaryText)
                    }
                    Text(
                        destination.label, color = if (active) TextColor else SecondaryText,
                        fontSize = 9.5.sp, lineHeight = 15.2.sp, letterSpacing = .095.sp,
                    )
                }
            }
        }
    }
}
