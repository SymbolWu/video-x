package com.wuxinbo.videox

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import com.wuxinbo.videox.ui.components.CinemaPalette
import com.wuxinbo.videox.ui.components.cinemaColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CinemaColorsTest {
    @Test
    fun palettesKeepTheirIdentifiersAndMatchTheSelectedAppearance() {
        val existing = listOf("ROSE", "AMBER", "CORAL", "JADE", "BLUE", "ORCHID")
        for (id in existing) {
            val palette = CinemaPalette.valueOf(id)
            val light = cinemaColors(palette, light = true)
            val dark = cinemaColors(palette, light = false)
            assertEquals(palette.accent(true), light.primary)
            assertEquals(palette.accent(false), dark.primary)
            assertEquals(dark.primary, light.inversePrimary)
            assertEquals(Color.White, light.onPrimary)
            assertTrue(light.background.luminance() > .8f)
            assertTrue(dark.background.luminance() < .1f)
        }
    }

    @Test
    fun labelsAndPrimaryActionsStayReadableInBothModes() {
        for (palette in CinemaPalette.entries) {
            for (light in listOf(false, true)) {
                val colors = cinemaColors(palette, light)
                fun readable(text: Color, background: Color) {
                    val a = text.luminance()
                    val b = background.luminance()
                    val ratio = (maxOf(a, b) + .05f) / (minOf(a, b) + .05f)
                    assertTrue("$palette light=$light $text on $background contrast=$ratio", ratio >= 4.5f)
                }
                readable(colors.onPrimary, colors.primary)
                readable(colors.onBackground, colors.background)
                readable(colors.onSurface, colors.surface)
                readable(colors.onSurfaceVariant, colors.surfaceVariant)
                readable(colors.primary, colors.surface)
                readable(colors.primary, colors.background)
            }
        }
    }
}
