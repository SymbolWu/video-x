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
import com.wuxinbo.videox.api.models.SpecialClip
import com.wuxinbo.videox.ui.components.*

internal enum class ClipFilter(val label: String) {
    ALL("全部"), NEW("未看"), STARTED("观看中"), SEEN("已看")
}

internal fun SpecialClip.matchesClip(query: String, filter: ClipFilter): Boolean {
    val term = query.trim()
    val state = when {
        (media.resumeMs ?: 0) > 0 -> ClipFilter.STARTED
        seen -> ClipFilter.SEEN
        else -> ClipFilter.NEW
    }
    return (filter == ClipFilter.ALL || filter == state) &&
        (media.title.contains(term, ignoreCase = true) || people.any { it.contains(term, ignoreCase = true) })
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
    val start = directory.clips.first { it.media.id == directory.startId }.media
    val visible = directory.clips.filter { it.matchesClip(query, filter) }
    item(key = "intro") {
        Column(
            Modifier.fillMaxWidth().cinemaPanel().padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(record.title, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
            Text(
                listOfNotNull(record.categoryName, "${record.workCount} 条", record.durationMs?.let(::durationLabel),
                    "已看 ${record.watchedCount}/${record.workCount}").joinToString(" · "),
                color = Dim, fontSize = 12.sp,
            )
            record.description?.let { Text(it, color = SecondaryText, fontSize = 13.sp, lineHeight = 20.sp) }
            val action = when {
                start.resumeMs != null -> "继续观看"
                record.watchedCount == record.workCount -> "从头播放"
                else -> "播放首条未看"
            }
            Choice(listOfNotNull(action, start.title, start.resumeMs?.let(::discoverClock)).joinToString(" · "),
                true, { vm.open(start.id, play = true) }, Modifier.fillMaxWidth())
        }
    }
    if (directory.clips.size > 2 || query.isNotEmpty() || filter != ClipFilter.ALL) {
        item(key = "search") {
            OutlinedTextField(
                value = query, onValueChange = search, modifier = Modifier.fillMaxWidth(),
                singleLine = true, shape = ControlShape, placeholder = { Text("搜索短片标题或人物", fontSize = 13.sp) },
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
        Choice("没有匹配的短片 · 清除搜索与筛选", false, { search(""); select(ClipFilter.ALL) }, Modifier.fillMaxWidth())
    }
    items(visible, key = { it.media.id.toString() }) { clip ->
        val media = clip.media
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f).browseLink(media.id) { vm.open(media.id) },
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Art(vm, media.backdropId, null, Modifier.width(100.dp).aspectRatio(16f / 9).clip(ControlShape), fallbackId = media.posterId)
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(media.title, maxLines = 2, overflow = TextOverflow.Ellipsis, fontSize = 13.sp, lineHeight = 18.sp)
                    if (clip.people.isNotEmpty()) Text(clip.people.joinToString("、"), maxLines = 1,
                        overflow = TextOverflow.Ellipsis, color = Dim, fontSize = 11.sp)
                    val state = media.resumeMs?.let { "看到 " + discoverClock(it) } ?: if (clip.seen) "已看" else "未看"
                    Text(listOfNotNull(media.durationMs?.let(::durationLabel), state).joinToString(" · "),
                        color = if (media.resumeMs != null) Pink else Dim, fontSize = 11.sp)
                }
            }
            SmallButton(R.drawable.vx_play, "播放 " + media.title, { vm.open(media.id, play = true) })
        }
    }
}
