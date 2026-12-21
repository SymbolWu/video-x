package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.snapping.SnapPosition
import androidx.compose.foundation.gestures.snapping.rememberSnapFlingBehavior
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.DiscoveryPage
import com.wuxinbo.videox.LibraryDestination
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Scope
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.api.models.HistoryItem
import com.wuxinbo.videox.api.models.RecentFranchise
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.MediaShade
import com.wuxinbo.videox.ui.components.MutedText
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.components.SubtleLine
import com.wuxinbo.videox.ui.components.cinemaPanel
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.roundToInt

private val PageInset = 16.dp

internal fun LazyListScope.discoverContent(vm: LibraryViewModel) {
    vm.error?.let { error ->
        item(key = "discover-error") {
            Text(
                "$error · 重试", color = Pink, fontSize = 12.sp,
                modifier = Modifier.padding(horizontal = PageInset)
                    .clickable(role = Role.Button, onClickLabel = "重试", onClick = vm::refresh)
                    .heightIn(min = 48.dp).padding(vertical = 12.dp),
            )
        }
    }
    val feed = vm.discovery
    val picks = feed.daily.data
    item(key = "discover-daily") {
        Column(Modifier.padding(horizontal = PageInset)) {
            DiscoverHeading("每日推荐", picks?.caption(), "查看全部", { vm.enterDiscovery(DiscoveryPage.DAILY) })
            FeedStatus(vm, feed.daily, "本期暂无推荐，添加影片后再来看看吧".takeIf { picks?.items.isNullOrEmpty() })
        }
    }
    filmRows(vm, picks?.items.orEmpty().take(2), "daily", PageInset)
    val latest = feed.latest.data
    item(key = "discover-recent-heading") {
        Column(Modifier.padding(horizontal = PageInset).padding(top = 8.dp)) {
            DiscoverHeading("最近添加", link = "进入片库", onLink = vm::openLatest)
            FeedStatus(vm, feed.latest, "片库里还没有影片，请先在管理端添加影片".takeIf { latest?.items.isNullOrEmpty() })
        }
    }
    items(latest?.items.orEmpty().chunked(FilmGridColumns), key = { "recent-${it.first().id}" }) { row ->
        Box(Modifier.padding(horizontal = PageInset).padding(bottom = 12.dp)) {
            GridRow(row, FilmGridColumns) { film, modifier ->
                FilmCard(vm, film, modifier, showDetails = false)
            }
        }
    }
    item(key = "discover-random") {
        val saved = feed.draw.hasResult
        Row(
            Modifier.padding(horizontal = PageInset, vertical = 8.dp).fillMaxWidth()
                .cinemaPanel(CoralTint)
                .browseLink { vm.enterDiscovery(DiscoveryPage.RANDOM) }
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Glyph(R.drawable.vx_discover, size = 24, color = Pink)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text("随便看看", fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Text(if (saved) "上次的选片结果已保留" else "从片库随机选 1、10 或 20 部", color = Dim, fontSize = 11.sp)
            }
            Text(if (saved) "继续查看" else "去选片", color = Pink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            Glyph(R.drawable.vx_chevron, size = 14, color = Pink)
        }
    }
    item(key = "discover-resume") { ResumeShelf(vm) }
    item(key = "discover-series") {
        Column(Modifier.padding(horizontal = PageInset).padding(top = 12.dp)) {
            DiscoverHeading("沿着系列看", link = "全部系列", onLink = {
                vm.navigate(LibraryDestination.LIBRARY)
                vm.select(Section.SERIES)
            })
            val recent = feed.series.data
            FeedStatus(vm, feed.series, "打开一个系列后，这里会记住它。".takeIf { recent?.record == null })
            if (recent?.record != null) RecentSeriesCard(vm, recent)
        }
    }
    val actors = feed.actors.data.orEmpty()
    if (actors.isNotEmpty() || feed.actors.failed) item(key = "discover-actors") {
        Column(Modifier.padding(top = 12.dp)) {
            Box(Modifier.padding(horizontal = PageInset)) {
                DiscoverHeading("最近收藏的演员", link = "全部", onLink = {
                    vm.navigate(LibraryDestination.LIBRARY)
                    vm.select(Section.PEOPLE)
                })
            }
            Box(Modifier.padding(horizontal = PageInset)) { FeedStatus(vm, feed.actors) }
            if (actors.isNotEmpty()) {
                BoxWithConstraints {
                    val width = ((maxWidth - PageInset * 2 - 32.dp) / 5)
                        .coerceIn(56.dp, 72.dp)
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = PageInset),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        items(actors, key = { it.id }) { person ->
                            Column(
                                Modifier.width(width).clickable {
                                    vm.explore(Scope(person.fullName, actor = person.id))
                                },
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(5.dp),
                            ) {
                                Art(
                                    vm, person.portraitId, null,
                                    Modifier.size(54.dp).clip(CircleShape)
                                        .border(1.dp, GlassLine, CircleShape),
                                )
                                Text(
                                    person.fullName, color = SecondaryText,
                                    fontSize = 9.5.sp, lineHeight = 15.2.sp,
                                    maxLines = 1, overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
    item(key = "discover-overview") {
        Column(Modifier.padding(horizontal = PageInset).padding(top = 12.dp)) {
            DiscoverHeading("片库概览")
            FeedStatus(vm, feed.facts)
            vm.facts?.let { facts ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ProfileStat("影片", facts.films, Modifier.weight(1f), vm::openLatest)
                    ProfileStat("演员", facts.actors, Modifier.weight(1f)) {
                        vm.navigate(LibraryDestination.LIBRARY)
                        vm.select(Section.PEOPLE)
                    }
                    ProfileStat("系列", facts.series, Modifier.weight(1f)) {
                        vm.navigate(LibraryDestination.LIBRARY)
                        vm.select(Section.SERIES)
                    }
                }
            }
        }
    }
}

@Composable
private fun ResumeShelf(vm: LibraryViewModel) {
    val rail = rememberLazyListState()
    val coroutine = rememberCoroutineScope()
    val feed = vm.discovery.recent
    val films = feed.data?.items.orEmpty()
    val count = films.size
    val current by remember(rail, count) {
        derivedStateOf {
            if (count == 0) 0
            else if (rail.canScrollBackward && !rail.canScrollForward) count - 1
            else (rail.layoutInfo.visibleItemsInfo.minByOrNull { abs(it.offset) }?.index ?: 0)
                .coerceIn(0, count - 1)
        }
    }
    Column(Modifier.padding(top = 8.dp)) {
        Box(Modifier.padding(horizontal = PageInset)) {
            Column {
                DiscoverHeading(
                    "最近观看", "${current + 1} / $count".takeIf { count > 1 }, "查看全部",
                    { vm.enterDiscovery(DiscoveryPage.HISTORY) },
                ) {
                    if (count > 1) Row {
                        ResumeArrow(R.drawable.vx_arrow, "上一部", enabled = current > 0) {
                            coroutine.launch { rail.animateScrollToItem(current - 1) }
                        }
                        ResumeArrow(R.drawable.vx_chevron, "下一部", enabled = current < count - 1) {
                            coroutine.launch { rail.animateScrollToItem(current + 1) }
                        }
                    }
                }
                FeedStatus(vm, feed)
                if (count == 0 && !feed.failed && feed.data != null) EmptyHistory(vm)
            }
        }
        if (count > 0) {
            BoxWithConstraints(Modifier.fillMaxWidth().padding(bottom = 4.dp)) {
                val width = ((maxWidth - PageInset * 2) * .76f).coerceAtMost(310.dp)
                LazyRow(
                    state = rail,
                    flingBehavior = rememberSnapFlingBehavior(rail, snapPosition = SnapPosition.Start),
                    contentPadding = PaddingValues(horizontal = PageInset),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(films, key = { it.id }) { movie ->
                        ResumeCard(vm, movie, width)
                    }
                }
            }
        }
    }
}

@Composable
private fun ResumeCard(vm: LibraryViewModel, movie: HistoryItem, width: Dp) {
    val position = movie.resumePosition
    val duration = movie.durationMs?.takeIf { it > 0 }
    val progress = duration?.takeIf { position > 0 }?.let { (position.toFloat() / it).coerceIn(0f, 1f) }
    val shape = RoundedCornerShape(18.dp)
    Box(
        Modifier.width(width).aspectRatio(16f / 10).clip(shape).border(1.dp, SubtleLine, shape)
            .browseLink(movie.id, if (position > 0) "继续播放" else "查看详情") {
                vm.open(movie.id, play = position > 0)
            },
    ) {
        Art(vm, movie.backdropId, null, Modifier.matchParentSize(), fallbackId = movie.posterId)
        Box(
            Modifier.matchParentSize().background(
                Brush.verticalGradient(
                    0f to MediaShade.copy(alpha = .30f),
                    .42f to MediaShade.copy(alpha = .15f),
                    1f to MediaShade.copy(alpha = .92f),
                ),
            ),
        )
        if (position > 0) Box(
            Modifier.align(Alignment.TopEnd).padding(10.dp).size(30.dp)
                .background(Color.White.copy(alpha = .16f), CircleShape)
                .border(1.dp, Color.White.copy(alpha = .35f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Glyph(R.drawable.vx_play, size = 12, color = Color.White)
        }
        Column(Modifier.align(Alignment.BottomStart).fillMaxWidth().padding(13.dp)) {
            Text(
                movie.title, color = Color.White, fontSize = 14.sp, lineHeight = 16.5.sp, fontWeight = FontWeight.SemiBold,
                maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
            Row(
                Modifier.fillMaxWidth().padding(top = 3.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    movie.progressLabel, Modifier.weight(1f),
                    fontSize = 10.sp, lineHeight = 16.sp, color = Color.White.copy(alpha = .62f),
                )
                progress?.let { ProgressText("${(it * 100).roundToInt()}%") }
            }
            if (progress != null) {
                FilmProgress(progress, 3.dp, Modifier.padding(top = 8.dp), brushed = true)
            }
            Row(
                Modifier.fillMaxWidth().padding(top = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                ProgressText(visitTime(movie.playedAt))
                Spacer(Modifier.weight(1f))
                FilmCoverBadges(movie.defaultEditionHeight, movie.supportsChinese == true)
            }
        }
    }
}

@Composable
private fun RecentSeriesCard(vm: LibraryViewModel, recent: RecentFranchise) {
    val series = recent.record ?: return
    val shape = RoundedCornerShape(16.dp)
    Box(
        Modifier.fillMaxWidth().heightIn(min = 146.dp).clip(shape).border(1.dp, SubtleLine, shape)
            .clickable { vm.explore(Scope(series.name, series = series.id)) },
    ) {
        Art(vm, series.coverId ?: series.coverIds.orEmpty().firstOrNull(), null, Modifier.matchParentSize())
        Box(Modifier.matchParentSize().background(Brush.horizontalGradient(
            0f to MediaShade.copy(alpha = .88f), .85f to Color.Transparent,
        )))
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(
            .22f to Color.Transparent, 1f to MediaShade.copy(alpha = .83f),
        )))
        Row(
            Modifier.align(Alignment.BottomStart).fillMaxWidth().padding(15.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            val secondary = Color.White.copy(alpha = .76f)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text("最近浏览", color = secondary, fontSize = 11.sp, lineHeight = 17.6.sp)
                Text(
                    series.name, color = Color.White, fontSize = 17.sp, lineHeight = 22.sp,
                    fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis,
                )
                Text(
                    "${series.workCount} 部馆藏 · 已看 ${recent.watched} 部",
                    color = secondary, fontSize = 11.sp, lineHeight = 17.6.sp,
                )
            }
            Glyph(R.drawable.vx_chevron, size = 18, color = Color.White)
        }
    }
}

@Composable
private fun DiscoverHeading(
    title: String,
    count: String? = null,
    link: String? = null,
    onLink: () -> Unit = {},
    actions: (@Composable RowScope.() -> Unit)? = null,
) {
    Row(
        Modifier.fillMaxWidth().heightIn(min = 44.dp)
            .then(if (link != null) Modifier.browseLink(open = onLink) else Modifier),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        Text(
            title, Modifier.semantics { heading() }, fontSize = 14.sp, lineHeight = 16.5.sp,
            fontWeight = FontWeight.SemiBold, letterSpacing = (-.14).sp,
        )
        count?.let {
            Text(
                it,
                fontSize = 9.5.sp, lineHeight = 15.2.sp, color = Dim, fontFamily = FontFamily.Monospace,
            )
        }
        Spacer(Modifier.weight(1f))
        if (link != null) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text(link, color = SecondaryText, fontSize = 12.sp, lineHeight = 18.3.sp)
                Glyph(R.drawable.vx_chevron, size = 12, color = MutedText)
            }
        }
        actions?.invoke(this)
    }
}

@Composable
private fun ResumeArrow(icon: Int, label: String, enabled: Boolean, onClick: () -> Unit) {
    IconButton(onClick = onClick, enabled = enabled, modifier = Modifier.size(40.dp)) {
        Glyph(icon, label, size = 16, color = if (enabled) SecondaryText else SecondaryText.copy(alpha = .36f))
    }
}

@Composable
private fun ProgressText(text: String) {
    Text(
        text, color = Color.White.copy(alpha = .5f), fontSize = 9.sp, lineHeight = 14.4.sp,
        fontFamily = FontFamily.Monospace,
    )
}

internal fun discoverClock(milliseconds: Long): String {
    val seconds = milliseconds / 1000
    val hours = seconds / 3600
    val minutes = seconds / 60 % 60
    return "%d:%02d:%02d".format(hours, minutes, seconds % 60)
}
