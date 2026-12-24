package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.api.models.HistoryItem
import com.wuxinbo.videox.ui.components.*
import com.wuxinbo.videox.core.discoveryInstant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

internal val HistoryItem.resumePosition get() = resumeMs?.takeIf { !completed && it > 0 } ?: 0L

internal val HistoryItem.progressLabel get() = when {
    completed -> "已看完"
    resumePosition > 0 -> "看到 ${discoverClock(resumePosition)}"
    else -> "查看详情"
}

private val visitFormat = DateTimeFormatter.ofPattern("yyyy/M/d HH:mm").withZone(ZoneId.systemDefault())
internal fun visitTime(value: String): String = discoveryInstant(value)?.let(visitFormat::format) ?: "时间未知"

@Composable
internal fun EmptyHistory(vm: LibraryViewModel) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text("还没有观看记录", color = Dim, fontSize = 12.sp)
        TextButton(onClick = vm::openLatest) { Text("去片库") }
    }
}

internal fun LazyListScope.historyContent(vm: LibraryViewModel, layer: GraphicsLayer?) {
    val feed = vm.discovery.history
    val history = feed.data
    item(key = "history-summary") {
        FeedStatus(vm, feed)
        if (history != null) {
            if (history.items.isEmpty()) EmptyHistory(vm)
            else Text("共 ${history.total} 部", fontSize = 12.sp, color = Dim)
        }
    }
    if (history == null) return
    items(history.items, key = { it.id }) { film ->
        var visits by rememberSaveable { mutableStateOf(false) }
        val position = film.resumePosition
        Column {
            Row(
                Modifier.fillMaxWidth().browseLink(film.id, "查看详情") { vm.open(film.id) },
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.fillMaxWidth(.39f).aspectRatio(FilmCoverRatio).clip(ControlShape)) {
                    Art(vm, film.backdropId, null, Modifier.matchParentSize(), fallbackId = film.posterId)
                    film.durationMs?.takeIf { position > 0 && it > 0 }?.let {
                        FilmProgress((position.toFloat() / it).coerceIn(0f, 1f), 3.dp, Modifier.align(Alignment.BottomStart))
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(film.title, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text(visitTime(film.playedAt), fontSize = 11.sp, color = Dim)
                    Text(film.progressLabel, fontSize = 12.sp, color = SecondaryText)
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                if (position > 0) TextButton(onClick = { vm.open(film.id, play = true) }) { Text("继续播放") }
                TextButton(onClick = { visits = true }) { Text("播放记录", color = SecondaryText) }
            }
            HorizontalDivider(color = SubtleLine)
        }
        if (visits) VisitSheet(vm, film, layer) { visits = false }
    }
    item { HistoryPages(history.page, history.pageSize, history.total, vm::showHistoryPage) }
}

@Composable
private fun HistoryPages(page: Int, size: Int, total: Int, select: (Int) -> Unit) {
    if (total <= size && page == 1) return
    val pages = (total + size - 1) / size
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        TextButton(enabled = page > 1, onClick = { select(page - 1) }) { Text("上一页") }
        Text("$page / $pages", color = Dim, fontSize = 12.sp)
        TextButton(enabled = page < pages, onClick = { select(page + 1) }) { Text("下一页") }
    }
}

@Composable
private fun VisitSheet(vm: LibraryViewModel, film: HistoryItem, layer: GraphicsLayer?, close: () -> Unit) {
    var page by rememberSaveable { mutableIntStateOf(1) }
    val feed = remember(film.id, page) { vm.discovery.visits(film.id, page) }
    LaunchedEffect(feed) { vm.loadFeed(feed) }
    CinemaSheet("播放记录", layer, close = close, subtitle = film.title) {
        val data = feed.data
        FeedStatus(vm, feed, "暂无播放记录".takeIf { data?.items.isNullOrEmpty() })
        if (data != null) {
            key(page) {
                LazyColumn(Modifier.fillMaxWidth().weight(1f, fill = false)) {
                    items(data.items, key = { it.id }) { visit ->
                        Column(Modifier.padding(vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(visitTime(visit.playedAt), fontSize = 13.sp)
                            val progress = if (visit.completed) "已看完" else "看到 ${discoverClock(visit.positionMs.toLong())}"
                            Text("${visit.edition} · $progress", color = Dim, fontSize = 12.sp)
                        }
                        HorizontalDivider(color = SubtleLine)
                    }
                }
            }
            HistoryPages(data.page, data.pageSize, data.total) { page = it }
        }
    }
}
