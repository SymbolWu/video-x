package com.wuxinbo.videox.ui.detail

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.api.models.MediaDetail
import com.wuxinbo.videox.ui.components.AccentInk
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.playback.playbackClock
import com.wuxinbo.videox.ui.library.partLabel

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun FilmActions(vm: LibraryViewModel, film: MediaDetail, collections: () -> Unit) {
    val episode = film.episodes?.firstOrNull { it.id == film.playEpisodeId } ?: film.episodes?.firstOrNull()
    val bound = (film.linkedFileCount ?: 0) > 0
    val plan = vm.playPlan
    val resume = plan?.takeIf { it.mode == "resume" }
    val canPlay = (episode != null || bound) && !vm.busy && !vm.saving
    val label = when {
        episode != null && film.special != null && episode.resumeMs != null ->
            "继续" + episode.partLabel() + " · " + playbackClock(episode.resumeMs)
        episode != null -> "播放" + episode.partLabel()
        !bound -> "尚未关联视频"
        resume != null -> "继续播放 · ${playbackClock(resume.positionMs)}"
        plan?.completed == true -> "重新播放"
        else -> "播放影片"
    }
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Button(
                onClick = { if (episode != null) vm.open(episode.id, play = film.special != null) else vm.startPlayer() },
                enabled = canPlay,
                modifier = Modifier.minimumInteractiveComponentSize(),
                shape = RoundedCornerShape(10.dp),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
            ) {
                Glyph(R.drawable.vx_play, size = 15, color = if (canPlay) AccentInk else Dim)
                Spacer(Modifier.width(6.dp))
                Text(label, fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.SemiBold)
            }
            if (episode == null && bound && (resume != null || vm.playMessage != null)) {
                FilmActionText("从头播放", enabled = canPlay) { vm.startPlayer(restart = true) }
            }
        }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            FilmActionText(
                if (film.isFavorite) "已喜欢" else "喜欢",
                if (film.isFavorite) R.drawable.vx_heart_filled else R.drawable.vx_heart,
                active = film.isFavorite,
                enabled = !vm.saving,
            ) { vm.state(favorite = !film.isFavorite) }
            FilmActionText("加入收藏夹", R.drawable.vx_bookmark, onClick = collections)
            if (film.special == null || episode == null) FilmActionText(
                if (film.watchedAt == null) "标记已看" else "已看过",
                R.drawable.vx_check,
                active = film.watchedAt != null,
                enabled = !vm.saving,
            ) { vm.state(watched = film.watchedAt == null) }
        }
    }
}

@Composable
private fun FilmActionText(
    label: String,
    icon: Int? = null,
    active: Boolean = false,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    val color = if (active) Pink else SecondaryText
    TextButton(
        onClick = onClick,
        enabled = enabled,
        colors = ButtonDefaults.textButtonColors(contentColor = color, disabledContentColor = Dim),
        modifier = Modifier.minimumInteractiveComponentSize(),
        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
    ) {
        if (icon != null) {
            Glyph(icon, size = 15, color = if (enabled) color else Dim)
            Spacer(Modifier.width(5.dp))
        }
        Text(label, fontSize = 12.sp, lineHeight = 17.sp)
    }
}
