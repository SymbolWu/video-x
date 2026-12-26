package com.wuxinbo.videox.ui.playback

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.exoplayer.ExoPlayer
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.api.models.PlaybackSession
import com.wuxinbo.videox.api.models.PlaybackSubtitles
import com.wuxinbo.videox.api.models.SubtitleChoice
import com.wuxinbo.videox.api.models.SubtitleCue
import com.wuxinbo.videox.ui.components.Glass
import com.wuxinbo.videox.ui.components.TextColor
import java.util.UUID
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay

// Prefix maxima include long overlapping cues that started before the latest cue.
internal class SubtitleTimeline(private val cues: List<SubtitleCue>) {
    private val ends = IntArray(cues.size).also {
        var end = 0
        cues.forEachIndexed { index, cue ->
            end = maxOf(end, cue.endMs)
            it[index] = end
        }
    }

    fun at(ms: Long): String {
        var left = 0
        var right = cues.size
        while (left < right) {
            val mid = (left + right) / 2
            if (ends[mid] <= ms) left = mid + 1 else right = mid
        }
        if (left == cues.size || cues[left].startMs > ms) return ""
        return buildString {
            while (left < cues.size && cues[left].startMs <= ms) {
                val cue = cues[left++]
                if (cue.endMs > ms) {
                    if (isNotEmpty()) append('\n')
                    append(cue.text)
                }
            }
        }
    }
}

internal class SubtitleState(
    initial: PlaybackSubtitles,
    private val save: (SubtitleChoice, (Boolean) -> Unit) -> Unit,
) {
    var syncError by mutableStateOf(false)
    var tracks by mutableStateOf(initial.tracks)
    var selected by mutableStateOf(initial.selectedId)
    var timeline by mutableStateOf<SubtitleTimeline?>(null)
    var open by mutableStateOf(false)
    var failed by mutableStateOf(false)
    var retry by mutableIntStateOf(0)
    val current get() = tracks.find { it.id == selected }

    fun choose(id: UUID?, offset: Int? = null) {
        if (selected != id) {
            timeline = null
            failed = false
        }
        selected = id
        save(SubtitleChoice(id, offset)) { syncError = !it }
        if (offset != null) tracks = tracks.map { if (it.id == id) it.copy(offsetMs = offset) else it }
    }
}

@Composable
internal fun rememberSubtitles(vm: LibraryViewModel, session: PlaybackSession): SubtitleState? {
    val initial = session.subtitles?.takeIf { it.tracks.isNotEmpty() } ?: return null
    val state = remember(session.sessionId) {
        SubtitleState(initial) { choice, result -> vm.saveSubtitle(session.sessionId, choice, result) }
    }
    LaunchedEffect(state, state.selected, state.retry) {
        val id = state.selected ?: return@LaunchedEffect
        state.failed = false
        try {
            state.timeline = SubtitleTimeline(vm.loadSubtitle(session.sessionId, id))
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            state.failed = true
        }
    }
    return state
}

@Composable
internal fun SubtitleOverlay(player: ExoPlayer, state: SubtitleState, controls: Boolean, modifier: Modifier) {
    val timeline = state.timeline
    val offset = state.current?.offsetMs ?: 0
    var line by remember(timeline, offset) { mutableStateOf("") }
    LaunchedEffect(player, timeline, offset) {
        if (timeline == null) return@LaunchedEffect
        while (true) {
            line = timeline.at(player.currentPosition - offset)
            delay(60)
        }
    }
    val text = if (state.failed && controls) "字幕加载失败，请打开 CC 重试" else line
    if (text.isNotEmpty()) {
        Text(
            text, modifier.padding(bottom = if (controls) 92.dp else 24.dp).fillMaxWidth(.88f)
                .wrapContentWidth().background(Color.Black.copy(alpha = .72f), RoundedCornerShape(4.dp))
                .padding(horizontal = 8.dp, vertical = 2.dp),
            textAlign = TextAlign.Center, color = Color.White, fontSize = 18.sp, lineHeight = 23.sp,
        )
    }
    if (state.open) SubtitleSheet(state)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SubtitleSheet(state: SubtitleState) {
    ModalBottomSheet(
        onDismissRequest = { state.open = false },
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = Glass.copy(alpha = .97f), contentColor = TextColor,
    ) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp)) {
            Text("外挂字幕", style = MaterialTheme.typography.titleMedium)
            if (state.syncError) {
                TextButton(onClick = { state.choose(state.selected, state.current?.offsetMs) }) {
                    Text("未能同步，点此重试")
                }
            }
            TextButton(onClick = { state.choose(null) }) {
                Text(if (state.selected == null) "✓ 关闭字幕" else "关闭字幕")
            }
            state.tracks.forEach { track ->
                TextButton(onClick = { state.choose(track.id) }) {
                    Text((if (state.selected == track.id) "✓ " else "") +
                        track.label + " · " + track.language + if (track.isDefault) " · 默认" else "")
                }
            }
            state.current?.let { track ->
                val ms = track.offsetMs
                val timing = if (ms == 0) "已同步" else (if (ms > 0) "延后 " else "提前 ") + kotlin.math.abs(ms) / 1000f + " 秒"
                if (state.failed) {
                    TextButton(onClick = { state.retry++ }) { Text("字幕加载失败，重试") }
                } else {
                    if (state.timeline == null) Text("正在加载字幕…")
                    Text("字幕时间 · $timing")
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        TextButton(enabled = ms > -60000, onClick = { state.choose(track.id, ms - 500) }) { Text("提前 0.5 秒") }
                        TextButton(enabled = ms != 0, onClick = { state.choose(track.id, 0) }) { Text("重置") }
                        TextButton(enabled = ms < 60000, onClick = { state.choose(track.id, ms + 500) }) { Text("延后 0.5 秒") }
                    }
                }
            }
        }
    }
}
