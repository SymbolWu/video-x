package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.api.models.Media
import com.wuxinbo.videox.api.models.SpecialClip
import com.wuxinbo.videox.api.models.SpecialEpisode
import com.wuxinbo.videox.ui.components.*
import com.wuxinbo.videox.ui.playback.playbackClock

internal enum class ClipFilter(val label: String) {
    ALL("全部"), NEW("未看"), STARTED("观看中"), SEEN("已看")
}

internal fun Media.partLabel(): String = episodeLabel ?: "第 $episodeNumber 集"

internal fun SpecialClip.matchingPart(query: String): SpecialEpisode? {
    val term = query.trim().takeIf { it.isNotEmpty() } ?: return null
    return episodes?.firstOrNull { part ->
        part.media.title.contains(term, ignoreCase = true) || part.people.any { it.contains(term, ignoreCase = true) }
    }
}

internal fun SpecialClip.nextVideo(): Media =
    episodes?.firstOrNull { it.media.id == playId }?.media ?: episodes?.firstOrNull()?.media ?: media

internal fun SpecialClip.matchesClip(query: String, filter: ClipFilter): Boolean {
    val term = query.trim()
    val state = when {
        (nextVideo().resumeMs ?: 0) > 0 || (!seen && episodes.orEmpty().any { it.seen }) -> ClipFilter.STARTED
        seen -> ClipFilter.SEEN
        else -> ClipFilter.NEW
    }
    return (filter == ClipFilter.ALL || filter == state) &&
        (media.title.contains(term, ignoreCase = true) || people.any { it.contains(term, ignoreCase = true) } ||
            matchingPart(term) != null)
}

private fun SpecialClip.progressText(): String {
    val parts = episodes.orEmpty()
    if (parts.isEmpty()) return media.resumeMs?.let { "看到 " + playbackClock(it) } ?: if (seen) "已看" else "未看"
    val format = when (parts.first().media.episodeLabel) {
        "上部" -> if (parts.size == 2) "上下部" else "上中下部"
        else -> "共 ${parts.size} 集"
    }
    return "$format · 已看 ${parts.count { it.seen }}/${parts.size}"
}

internal fun LazyListScope.specialDirectory(
    vm: LibraryViewModel,
    query: String,
    filter: ClipFilter,
    search: (String) -> Unit,
    select: (ClipFilter) -> Unit,
) {
    val directory = vm.specialDetail?.takeIf { it.record.id == vm.scope?.special }
    if (directory == null) {
        if (vm.busy) item { Text("正在读取特辑…", color = Dim) }
        return
    }
    val record = directory.record
    val work = directory.clips.first { it.media.id == directory.startId }
    val start = work.nextVideo()
    val visible = directory.clips.filter { it.matchesClip(query, filter) }
    item(key = "intro") {
        Column(
            Modifier.fillMaxWidth().cinemaPanel().padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(record.title, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
            Text(
                listOfNotNull(record.categoryName, "${record.workCount} 部", record.durationMs?.let(::durationLabel),
                    "已看 ${record.watchedCount}/${record.workCount}").joinToString(" · "),
                color = Dim, fontSize = 12.sp,
            )
            record.description?.let { Text(it, color = SecondaryText, fontSize = 13.sp, lineHeight = 20.sp) }
            val action = when {
                start.resumeMs != null -> "继续观看"
                record.watchedCount == record.workCount -> "从头播放"
                else -> "播放首部未看"
            }
            Choice(listOfNotNull(action, work.media.title, start.takeIf { it.episodeNumber != null }?.partLabel(), start.resumeMs?.let(::playbackClock)).joinToString(" · "),
                true, { vm.open(start.id, play = true) }, Modifier.fillMaxWidth())
        }
    }
    if (directory.clips.size > 2 || directory.clips.any { !it.episodes.isNullOrEmpty() } || query.isNotEmpty() || filter != ClipFilter.ALL) {
        item(key = "search") {
            OutlinedTextField(
                value = query, onValueChange = search, modifier = Modifier.fillMaxWidth(),
                singleLine = true, shape = ControlShape, placeholder = { Text("搜索作品、分集或人物", fontSize = 13.sp) },
                trailingIcon = {
                    if (query.isNotEmpty()) SmallButton(R.drawable.vx_close, "清除搜索", { search("") })
                },
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = Pink, unfocusedBorderColor = GlassLine,
                    focusedTextColor = TextColor, unfocusedTextColor = TextColor, cursorColor = Pink,
                    focusedPlaceholderColor = Dim, unfocusedPlaceholderColor = Dim,
                ),
            )
        }
        item(key = "filters") {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                ClipFilter.entries.forEach { value ->
                    Choice(value.label, value == filter, { select(value) }, Modifier.weight(1f))
                }
            }
        }
    }
    if (visible.isEmpty()) item {
        Choice("没有匹配的作品 · 清除搜索与筛选", false, { search(""); select(ClipFilter.ALL) }, Modifier.fillMaxWidth())
    }
    items(visible, key = { it.media.id.toString() }) { clip ->
        val media = clip.media
        val match = clip.matchingPart(query)
        val next = clip.nextVideo()
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f).browseLink(media.id) { vm.open(media.id, match = match?.media?.id) },
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Art(vm, media.backdropId, null, Modifier.width(100.dp).aspectRatio(16f / 9).clip(ControlShape), fallbackId = media.posterId)
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(media.title, maxLines = 2, overflow = TextOverflow.Ellipsis, fontSize = 13.sp, lineHeight = 18.sp)
                    if (clip.people.isNotEmpty()) Text(clip.people.joinToString("、"), maxLines = 1,
                        overflow = TextOverflow.Ellipsis, color = Dim, fontSize = 11.sp)
                    Text(listOfNotNull(media.durationMs?.let(::durationLabel), clip.progressText()).joinToString(" · "),
                        color = if (media.resumeMs != null) Pink else Dim, fontSize = 11.sp, lineHeight = 16.sp)
                    if (next.id != media.id && next.resumeMs != null) {
                        Text("继续" + next.partLabel() + " · " + playbackClock(next.resumeMs), color = Pink, fontSize = 11.sp)
                    }
                    match?.let {
                        Text("匹配 " + it.media.partLabel() + " · " + it.media.title, color = Pink,
                            fontSize = 11.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            SmallButton(R.drawable.vx_play, "播放 " + media.title, { vm.open(next.id, play = true) })
        }
    }
}
