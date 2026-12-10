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
import com.wuxinbo.videox.LibraryDestination
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Scope
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.api.models.Media
import com.wuxinbo.videox.api.models.RecentFranchise
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.Bg
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.TextColor
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.roundToInt

private val PageInset = 16.dp
private val QuietText = Color(0xFF7B8494)
private val SecondaryText = Color(0xFFBCC2CE)
private val CardLine = Color.White.copy(alpha = .07f)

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
    item(key = "discover-resume") {
        ResumeShelf(vm)
    }
    item(key = "discover-recent-heading") {
        Column(Modifier.padding(start = PageInset, end = PageInset, top = 24.dp)) {
            DiscoverHeading(
                "最近添加", count = (vm.facts?.films ?: vm.recentFilms.size).let { "$it 部" },
                link = "片库", onLink = { vm.navigate(LibraryDestination.LIBRARY) },
            )
            if (vm.recentFilms.isEmpty()) {
                DiscoverMessage(if (vm.busy) "正在读取影片…" else "片库里还没有影片")
            }
        }
    }
    items(vm.recentFilms.chunked(FilmGridColumns), key = { row -> "recent-${row.first().id}" }) { row ->
        Box(Modifier.padding(horizontal = PageInset).padding(bottom = 15.dp)) {
            GridRow(row, FilmGridColumns) { film, modifier ->
                FilmCard(vm, film, modifier, showDetails = false)
            }
        }
    }
    item(key = "discover-series") {
        Column(
            Modifier.padding(horizontal = PageInset).padding(
                top = if (vm.recentFilms.isEmpty()) 24.dp else 5.dp,
            ),
        ) {
            DiscoverHeading("沿着系列看", link = "全部系列", onLink = {
                vm.navigate(LibraryDestination.LIBRARY)
                vm.select(Section.SERIES)
            })
            val recent = vm.recentFranchise
            if (recent?.record != null) {
                RecentSeriesCard(vm, recent)
            } else if (!vm.busy) {
                DiscoverMessage("打开一个系列后，这里会记住它。")
            }
        }
    }
    item(key = "discover-actors") {
        Column(Modifier.padding(top = 24.dp)) {
            Box(Modifier.padding(horizontal = PageInset)) {
                DiscoverHeading("最近收藏的演员", link = "全部", onLink = {
                    vm.navigate(LibraryDestination.LIBRARY)
                    vm.select(Section.PEOPLE)
                })
            }
            if (vm.favoriteActors.isEmpty()) {
                if (!vm.busy) DiscoverMessage("在演员详情页收藏后，会显示在这里。", Modifier.padding(horizontal = PageInset))
            } else {
                BoxWithConstraints {
                    val width = ((maxWidth - PageInset * 2 - 32.dp) / 5)
                        .coerceIn(56.dp, 72.dp)
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = PageInset),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        items(vm.favoriteActors, key = { it.id }) { person ->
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
                                        .border(1.dp, Color.White.copy(alpha = .12f), CircleShape),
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
}

@Composable
private fun ResumeShelf(vm: LibraryViewModel) {
    val rail = rememberLazyListState()
    val coroutine = rememberCoroutineScope()
    val count = vm.continuing.size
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
            if (count == 0) {
                Column {
                    DiscoverHeading("继续观看")
                    DiscoverMessage(if (vm.busy) "正在读取观看进度…" else "开始播放后，进度会出现在这里。")
                }
            } else {
                DiscoverHeading("继续观看", "${current + 1} / $count".takeIf { count > 1 }) {
                    if (count > 1) Row {
                        ResumeArrow(R.drawable.vx_arrow, "上一部", enabled = current > 0) {
                            coroutine.launch { rail.animateScrollToItem(current - 1) }
                        }
                        ResumeArrow(R.drawable.vx_chevron, "下一部", enabled = current < count - 1) {
                            coroutine.launch { rail.animateScrollToItem(current + 1) }
                        }
                    }
                }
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
                    items(vm.continuing, key = { it.id }) { movie ->
                        ResumeCard(vm, movie, width)
                    }
                }
            }
        }
    }
}

@Composable
private fun ResumeCard(vm: LibraryViewModel, movie: Media, width: Dp) {
    val position = movie.resumeMs?.coerceAtLeast(0) ?: 0L
    val duration = movie.durationMs?.takeIf { it > 0 }
    val progress = duration?.let { (position.toFloat() / it).coerceIn(0f, 1f) }
    val shape = RoundedCornerShape(18.dp)
    Box(
        Modifier.width(width).aspectRatio(16f / 10).clip(shape).border(1.dp, CardLine, shape)
            .clickable(role = Role.Button, onClickLabel = "继续播放") { vm.open(movie.id, play = true) },
    ) {
        Art(vm, movie.backdropId, null, Modifier.matchParentSize(), fallbackId = movie.posterId)
        Box(
            Modifier.matchParentSize().background(
                Brush.verticalGradient(
                    0f to Bg.copy(alpha = .30f),
                    .42f to Bg.copy(alpha = .15f),
                    1f to Bg.copy(alpha = .92f),
                ),
            ),
        )
        Box(
            Modifier.align(Alignment.TopEnd).padding(10.dp).size(30.dp)
                .background(Color.White.copy(alpha = .16f), CircleShape)
                .border(1.dp, Color.White.copy(alpha = .35f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Glyph(R.drawable.vx_play, size = 12, color = Color.White)
        }
        Column(Modifier.align(Alignment.BottomStart).fillMaxWidth().padding(13.dp)) {
            Text(
                movie.title, fontSize = 14.sp, lineHeight = 16.5.sp, fontWeight = FontWeight.SemiBold,
                maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
            Row(
                Modifier.fillMaxWidth().padding(top = 3.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "看到 ${discoverClock(position)}", Modifier.weight(1f),
                    fontSize = 10.sp, lineHeight = 16.sp, color = Color.White.copy(alpha = .62f),
                )
                progress?.let { ProgressText("${(it * 100).roundToInt()}%") }
            }
            if (progress != null) {
                FilmProgress(progress, 3.dp, Modifier.padding(top = 8.dp), brushed = true)
            }
            if (duration != null || movie.defaultEditionHeight != null || movie.supportsChinese == true) {
                Row(
                    Modifier.fillMaxWidth().padding(top = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    duration?.let { ProgressText("剩余 ${discoverClock((it - position).coerceAtLeast(0))}") }
                    Spacer(Modifier.weight(1f))
                    FilmCoverBadges(movie)
                }
            }
        }
    }
}

@Composable
private fun RecentSeriesCard(vm: LibraryViewModel, recent: RecentFranchise) {
    val series = recent.record ?: return
    val shape = RoundedCornerShape(16.dp)
    Box(
        Modifier.fillMaxWidth().heightIn(min = 146.dp).clip(shape).border(1.dp, CardLine, shape)
            .clickable { vm.explore(Scope(series.name, series = series.id)) },
    ) {
        Art(vm, series.coverId ?: series.coverIds.orEmpty().firstOrNull(), null, Modifier.matchParentSize())
        Box(Modifier.matchParentSize().background(Brush.horizontalGradient(
            0f to Bg.copy(alpha = .88f), .85f to Color.Transparent,
        )))
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(
            .22f to Color.Transparent, 1f to Bg.copy(alpha = .83f),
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
        Modifier.fillMaxWidth().padding(bottom = 10.dp),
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
                fontSize = 9.5.sp, lineHeight = 15.2.sp, color = QuietText, fontFamily = FontFamily.Monospace,
            )
        }
        Spacer(Modifier.weight(1f))
        if (link != null) {
            Row(
                Modifier.clickable(role = Role.Button, onClick = onLink),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text(link, color = QuietText, fontSize = 10.5.sp, lineHeight = 18.3.sp)
                Glyph(R.drawable.vx_chevron, size = 12, color = QuietText)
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
private fun DiscoverMessage(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier, color = QuietText, fontSize = 12.sp, lineHeight = 18.sp)
}

@Composable
private fun ProgressText(text: String) {
    Text(
        text, color = Color.White.copy(alpha = .5f), fontSize = 9.sp, lineHeight = 14.4.sp,
        fontFamily = FontFamily.Monospace,
    )
}

private fun discoverClock(milliseconds: Long): String {
    val seconds = milliseconds / 1000
    val hours = seconds / 3600
    val minutes = seconds / 60 % 60
    return "%d:%02d:%02d".format(hours, minutes, seconds % 60)
}
