package com.wuxinbo.videox.ui.playback

import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import com.wuxinbo.videox.R
import com.wuxinbo.videox.ui.components.Glyph

@Composable
internal fun PlaybackControls(
    playing: Boolean,
    canControl: Boolean,
    elapsed: Long,
    duration: Long,
    version: String?,
    onSubtitles: (() -> Unit)?,
    onVersion: () -> Unit,
    onExit: () -> Unit,
    onTogglePlay: () -> Unit,
    onSeekBy: (Long) -> Unit,
    onScrub: (Float) -> Unit,
    onScrubEnd: () -> Unit,
) {
    Box(Modifier.fillMaxSize()) {
        Row(
            Modifier.align(Alignment.TopCenter).fillMaxWidth()
                .windowInsetsPadding(WindowInsets.displayCutout.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Top))
                .padding(4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onExit) {
                Glyph(R.drawable.vx_player_back, "退出播放", size = 24, color = Color.White)
            }
            Spacer(Modifier.weight(1f))
            if (onSubtitles != null) {
                IconButton(onClick = onSubtitles, modifier = Modifier.semantics { contentDescription = "外挂字幕" }) {
                    Text("CC", color = Color.White, style = MaterialTheme.typography.titleMedium)
                }
            }
            if (version != null) {
                IconButton(onClick = onVersion) {
                    Glyph(R.drawable.vx_layers, label = "播放版本 · $version", size = 22, color = Color.White)
                }
            }
            if (canControl) {
                IconButton(onClick = onTogglePlay) {
                    Glyph(if (playing) R.drawable.vx_player_pause else R.drawable.vx_player_play,
                        if (playing) "暂停" else "播放", size = 24, color = Color.White)
                }
            }
            IconButton(onClick = onExit) {
                Glyph(R.drawable.vx_player_exit_fullscreen, "退出全屏", size = 24, color = Color.White)
            }
        }

        if (canControl) {
            Column(
                Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                    .background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .72f))))
                    .windowInsetsPadding(WindowInsets.displayCutout.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom))
                    .padding(horizontal = 12.dp, vertical = 10.dp),
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    TimeChip(playbackClock(elapsed))
                    TimeChip(if (duration > 0) playbackClock(duration) else "—")
                }
                PlaybackTimeline(elapsed, duration, onScrub, onScrubEnd)
            }
            Row(
                Modifier.align(Alignment.BottomStart)
                    .windowInsetsPadding(WindowInsets.displayCutout.only(WindowInsetsSides.Start + WindowInsetsSides.Bottom))
                    .padding(start = 28.dp, bottom = 68.dp)
                    .background(Color.Black.copy(alpha = .12f), CircleShape)
                    .padding(horizontal = 6.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                SeekButton(R.drawable.vx_player_rewind, "后退 10 秒") { onSeekBy(-PlaybackSeekStepMs) }
                SeekButton(R.drawable.vx_player_fast_forward, "前进 10 秒") { onSeekBy(PlaybackSeekStepMs) }
            }
        }
    }
}

@Composable
private fun SeekButton(icon: Int, label: String, onClick: () -> Unit) {
    IconButton(
        onClick = onClick,
        modifier = Modifier.size(52.dp).background(Color.Black.copy(alpha = .2f), CircleShape),
    ) {
        Column(
            Modifier.semantics(mergeDescendants = true) { contentDescription = label },
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Glyph(icon, size = 24, color = Color.White.copy(alpha = .86f))
            Text("10s", color = Color.White.copy(alpha = .84f), style = MaterialTheme.typography.labelSmall)
        }
    }
}

@Composable
private fun TimeChip(text: String) {
    Text(
        text,
        Modifier.background(Color.Black.copy(alpha = .28f), CircleShape).padding(horizontal = 8.dp, vertical = 4.dp),
        color = Color.White,
        style = MaterialTheme.typography.labelSmall,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PlaybackTimeline(elapsed: Long, duration: Long, onScrub: (Float) -> Unit, onScrubEnd: () -> Unit) {
    val interactions = remember { MutableInteractionSource() }
    val accent = MaterialTheme.colorScheme.primary
    val inactive = Color.White.copy(alpha = .28f)
    val enabled = duration > 0
    val value = if (enabled) (elapsed.toFloat() / duration).coerceIn(0f, 1f) else 0f
    val colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = accent, inactiveTrackColor = inactive)
    Slider(
        value = value,
        onValueChange = onScrub,
        onValueChangeFinished = onScrubEnd,
        modifier = Modifier.fillMaxWidth().semantics { contentDescription = "播放进度" },
        enabled = enabled,
        colors = colors,
        interactionSource = interactions,
        thumb = {
            SliderDefaults.Thumb(interactions, colors = colors, enabled = enabled, thumbSize = DpSize(8.dp, 20.dp))
        },
        track = { state ->
            Box(Modifier.fillMaxWidth().height(5.dp).background(inactive, CircleShape)) {
                Box(Modifier.fillMaxHeight().fillMaxWidth(state.value).background(accent, CircleShape))
            }
        },
    )
}
