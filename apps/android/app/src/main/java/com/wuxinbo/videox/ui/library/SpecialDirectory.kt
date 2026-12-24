package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.api.models.Media
import com.wuxinbo.videox.api.models.SpecialClip
import com.wuxinbo.videox.api.models.SpecialDetail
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

internal fun SpecialClip.progressText(): String {
    val parts = episodes.orEmpty()
    if (parts.isEmpty()) return media.resumeMs?.let { "看到 " + playbackClock(it) } ?: if (seen) "已看" else "未看"
    val format = when (parts.first().media.episodeLabel) {
        "上部" -> if (parts.size == 2) "上下部" else "上中下部"
        else -> "共 ${parts.size} 集"
    }
    return "$format · 已看 ${parts.count { it.seen }}/${parts.size}"
}

internal fun Media.playLabel(allSeen: Boolean): String {
    val part = episodeNumber?.let { partLabel() }
    return when {
        resumeMs != null -> listOfNotNull("继续观看", part, playbackClock(resumeMs)).joinToString(" · ")
        allSeen -> "从头播放"
        part != null -> "播放$part"
        else -> "播放首部未看"
    }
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
    val visible = directory.clips.filter { it.matchesClip(query, filter) }
    item(key = "intro") { SpecialIntro(vm, directory) }
    item(key = "filters") {
        SpecialControls(visible.size, query, filter, search, select)
    }
    if (visible.isEmpty()) item {
        Choice("没有匹配的作品 · 清除搜索与筛选", false, { search(""); select(ClipFilter.ALL) }, Modifier.fillMaxWidth())
    }
    items(visible.chunked(FilmGridColumns), key = { it.first().media.id.toString() }) { row ->
        GridRow(row, FilmGridColumns) { clip, modifier ->
            SpecialWorkCard(vm, clip, query, modifier)
        }
    }
}

@Composable
private fun SpecialIntro(vm: LibraryViewModel, directory: SpecialDetail) {
    val record = directory.record
    val work = directory.clips.firstOrNull { it.media.id == directory.startId } ?: return
    val start = work.nextVideo()
    val action = start.playLabel(record.watchedCount == record.workCount)
    Row(
        Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Art(vm, record.coverId, null, Modifier.fillMaxWidth(.32f).aspectRatio(FilmCoverRatio).clip(ControlShape))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                listOfNotNull(record.categoryName, record.durationMs?.let(::durationLabel),
                    "已看 ${record.watchedCount}/${record.workCount}").joinToString(" · "),
                color = SecondaryText, fontSize = 11.sp, lineHeight = 16.sp,
            )
            record.description?.takeIf { it.isNotBlank() }?.let {
                var expanded by rememberSaveable { mutableStateOf(false) }
                var truncated by remember(it) { mutableStateOf(false) }
                Text(
                    it, color = Dim, fontSize = 12.sp, lineHeight = 18.sp,
                    maxLines = if (expanded) Int.MAX_VALUE else 2, overflow = TextOverflow.Ellipsis,
                    onTextLayout = { layout -> truncated = layout.hasVisualOverflow },
                )
                if (expanded || truncated) {
                    Text(if (expanded) "收起简介" else "展开简介",
                        Modifier.browseLink { expanded = !expanded }.padding(vertical = 4.dp),
                        color = Pink, fontSize = 12.sp)
                }
            }
            Row(
                Modifier.fillMaxWidth().heightIn(min = 48.dp).clip(ControlShape)
                    .background(CoralTint).browseLink(start.id, action) { vm.open(start.id, play = true) }
                    .padding(horizontal = 9.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(7.dp),
            ) {
                Glyph(R.drawable.vx_play, size = 17, color = Pink)
                Column {
                    Text(
                        action,
                        color = Pink, fontSize = 12.sp, lineHeight = 17.sp, fontWeight = FontWeight.Medium,
                    )
                    Text(work.media.title, color = SecondaryText, fontSize = 11.sp,
                        lineHeight = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

@Composable
private fun SpecialControls(
    count: Int,
    query: String,
    filter: ClipFilter,
    search: (String) -> Unit,
    select: (ClipFilter) -> Unit,
) {
    var editing by remember { mutableStateOf(false) }
    Column {
        if (editing) {
            LibrarySearchField(query, search, "搜索作品、分集或人物") { editing = false }
        } else if (query.isNotEmpty()) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Glyph(R.drawable.vx_search, size = 16, color = Pink)
                Text(query, Modifier.weight(1f).browseLink { editing = true }.padding(8.dp), color = Pink,
                    fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                SmallButton(R.drawable.vx_close, "清除搜索", { search("") })
            }
        }
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("$count 部", Modifier.padding(end = 10.dp), fontSize = 11.sp, color = MutedText)
            Row(
                Modifier.weight(1f).horizontalScroll(rememberScrollState()).selectableGroup(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                ClipFilter.entries.forEach { value ->
                    CategoryPill(value.label, value == filter) { select(value) }
                }
            }
            if (!editing && query.isEmpty()) SmallButton(R.drawable.vx_search, "搜索特辑内的作品", { editing = true })
        }
    }
}

@Composable
private fun SpecialWorkCard(vm: LibraryViewModel, clip: SpecialClip, query: String, modifier: Modifier) {
    val media = clip.media
    val match = clip.matchingPart(query)?.media
    val next = clip.nextVideo()
    Column(modifier.browseLink(media.id) { vm.open(media.id, match = match?.id) }) {
        FilmCover(vm, media, next) {
            IconButton(onClick = { vm.open(next.id, play = true) }, modifier = Modifier.align(Alignment.BottomEnd)) {
                Box(Modifier.size(30.dp).background(MediaShade.copy(alpha = .7f), CircleShape),
                    contentAlignment = Alignment.Center) {
                    val label = listOfNotNull("播放", media.title, next.episodeNumber?.let { next.partLabel() })
                    Glyph(R.drawable.vx_play, label.joinToString(" "), 16, Color.White)
                }
            }
        }
        Text(media.title, Modifier.padding(top = 7.dp), fontSize = 11.5.sp, lineHeight = 16.sp,
            color = TextColor, maxLines = 2, overflow = TextOverflow.Ellipsis)
        Text(
            listOfNotNull(media.durationMs?.let(::durationLabel), clip.progressText()).joinToString(" · "),
            Modifier.padding(top = 3.dp), color = if (media.resumeMs != null) Pink else Dim,
            fontSize = 10.sp, lineHeight = 15.sp,
        )
        if (match != null) {
            Text("匹配 " + match.partLabel() + " · " + match.title, color = Pink, fontSize = 11.sp,
                lineHeight = 16.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
        } else if (clip.people.isNotEmpty()) {
            Text(clip.people.joinToString("、"), color = Dim, fontSize = 10.sp,
                lineHeight = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (next.id != media.id && next.resumeMs != null) {
            Text("继续" + next.partLabel() + " · " + playbackClock(next.resumeMs),
                color = Pink, fontSize = 11.sp, lineHeight = 16.sp)
        }
    }
}
