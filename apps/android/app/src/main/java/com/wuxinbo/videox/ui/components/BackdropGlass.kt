package com.wuxinbo.videox.ui.components

import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.RenderEffect
import android.graphics.Shader
import android.os.Build
import androidx.compose.foundation.background
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

internal fun Modifier.recordBackdrop(layer: GraphicsLayer?) =
    if (layer == null) this else drawWithContent {
        layer.record { this@drawWithContent.drawContent() }
        drawLayer(layer)
    }

@Composable
internal fun Modifier.backdropGlass(
    source: GraphicsLayer?,
    alignment: Alignment,
    tint: Color,
    fallbackTint: Color,
    offsetY: Dp = 0.dp,
): Modifier {
    if (source == null || Build.VERSION.SDK_INT < 31) return background(fallbackTint)
    val background = Bg
    val blurred = rememberGraphicsLayer()
    return drawWithCache {
        val radius = 21.dp.toPx()
        val extra = (radius * 2).roundToInt()
        val panelSize = IntSize(size.width.roundToInt(), size.height.roundToInt())
        val verticalOffset = offsetY.toPx()
        val blur = RenderEffect.createBlurEffect(radius, radius, Shader.TileMode.CLAMP)
        val saturation = ColorMatrix().apply { setSaturation(1.35f) }
        blurred.renderEffect = RenderEffect.createColorFilterEffect(
            ColorMatrixColorFilter(saturation), blur,
        ).asComposeRenderEffect()

        onDrawBehind {
            if (source.size.height > 0) {
                val position = alignment.align(panelSize, source.size, layoutDirection)
                // Include neighboring pixels so the blur stays even at the panel edges.
                blurred.record(size = IntSize(panelSize.width + extra * 2, panelSize.height + extra * 2)) {
                    drawRect(background)
                    translate((extra - position.x).toFloat(), extra - position.y - verticalOffset) {
                        drawLayer(source)
                    }
                }
                translate(-extra.toFloat(), -extra.toFloat()) { drawLayer(blurred) }
            }
            drawRect(tint)
        }
    }
}
