package com.wuxinbo.videox

import com.wuxinbo.videox.api.models.SubtitleCue
import com.wuxinbo.videox.ui.playback.SubtitleTimeline
import org.junit.Assert.assertEquals
import org.junit.Test

class SubtitleTest {
    @Test
    fun seekAndOverlap() {
        val timeline = SubtitleTimeline(listOf(
            SubtitleCue(500, 5000, "长句"),
            SubtitleCue(1000, 1500, "短句"),
            SubtitleCue(2000, 3000, "第三句"),
        ))
        assertEquals("", timeline.at(-1))
        assertEquals("长句\n短句", timeline.at(1000))
        assertEquals("长句", timeline.at(1500))
        assertEquals("长句\n第三句", timeline.at(2000))
        assertEquals("", timeline.at(5000))
        assertEquals("长句", timeline.at(500))
    }
}
