package com.wuxinbo.videox.ui.library

import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.cinemaPanel
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.GlassLine
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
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
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph

internal fun LazyListScope.libraryResults(vm: LibraryViewModel) {
    when (vm.section) {
        Section.MEDIA -> {
            items(vm.movies.chunked(FilmGridColumns)) { row ->
                GridRow(row, FilmGridColumns) { movie, modifier -> FilmCard(vm, movie, modifier) }
            }
        }
        Section.PEOPLE ->
            items(vm.people.chunked(3)) { row ->
                GridRow(row, 3, columnSpacing = 12.dp) { person, modifier ->
                    val shape = RoundedCornerShape(12.dp)
                    Column(modifier.clip(shape).clickable { vm.explore(Scope(person.fullName, actor = person.id)) }) {
                        Art(
                            vm, person.portraitId, null,
                            Modifier.fillMaxWidth().aspectRatio(1f).clip(shape).border(1.dp, GlassLine, shape),
                        )
                        GridCaption(person.fullName, "${person.workCount} 部作品")
                    }
                }
            }
        Section.SPECIALS -> {
            items(vm.specials.chunked(2)) { row ->
                GridRow(row, 2) { special, modifier ->
                    Column(modifier.clip(ControlShape).browseLink(special.id) { vm.explore(Scope(special.title, special = special.id)) }) {
                        Art(vm, special.coverId, null, Modifier.fillMaxWidth().aspectRatio(16f / 9).clip(ControlShape))
                        GridCaption(special.title, listOfNotNull(special.categoryName, special.durationMs?.let { com.wuxinbo.videox.ui.components.durationLabel(it) }).joinToString(" · "))
                        Text("${special.workCount} 部 · 已看 ${special.watchedCount}/${special.workCount}", color = Dim, fontSize = 11.sp)
                    }
                }
            }
        }
        Section.SERIES -> {
            items(vm.series.chunked(2)) { row ->
                GridRow(row, 2) { series, modifier ->
                    Column(modifier.clip(ControlShape).clickable { vm.explore(Scope(series.name, series = series.id)) }) {
                        SeriesCovers(vm, (listOfNotNull(series.coverId) + series.coverIds.orEmpty()).distinct())
                        GridCaption(series.name, "${series.workCount} 部馆藏")
                    }
                }
            }
        }
        else -> Unit
    }
    if (vm.total == 0 && !vm.busy)
        item {
            val filtered = vm.query.isNotBlank() || vm.category != null || vm.extra != FilmConditions.forSection(vm.section)
            Column(
                Modifier.fillMaxWidth().cinemaPanel().padding(horizontal = 14.dp, vertical = 28.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Glyph(if (filtered) R.drawable.vx_search else R.drawable.vx_grid, size = 26, color = Pink)
                Text(
                    when {
                        filtered -> "没有符合条件的资料"
                        vm.nav == LibraryDestination.COLLECTIONS && vm.scope == null -> "还没有喜欢的影片"
                        vm.scope?.collection != null -> "这个收藏夹还没有影片"
                        else -> "暂无" + vm.section.label
                    },
                    color = Dim,
                )
                if (filtered) TextButton(onClick = {
                    vm.rules(null, FilmConditions.forSection(vm.section), vm.sort, vm.ascending)
                    if (vm.query.isNotBlank()) vm.search("")
                }) { Text("清除搜索与筛选") }
                else if (vm.scope?.collection != null) {
                    TextButton(onClick = { vm.navigate(LibraryDestination.LIBRARY) }) { Text("浏览片库") }
                }
            }
        }
    libraryPagination(vm)
}

internal fun LazyListScope.libraryPagination(vm: LibraryViewModel) {
    if (vm.total > 24 && vm.nav != LibraryDestination.DISCOVER)
        item {
            Row(Modifier.fillMaxWidth().cinemaPanel(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = { vm.move(-1) }, enabled = vm.page > 1) { Text("上一页") }
                Text("${vm.page} / ${(vm.total + 23) / 24}", color = Dim, fontSize = 12.sp)
                TextButton(onClick = { vm.move(1) }, enabled = vm.page * 24 < vm.total) {
                    Text("下一页")
                }
            }
        }
}


@Composable
internal fun <T> GridRow(
    items: List<T>,
    columns: Int,
    columnSpacing: Dp = 9.dp,
    content: @Composable (T, Modifier) -> Unit,
) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(columnSpacing)) {
        items.forEach { content(it, Modifier.weight(1f)) }
        repeat(columns - items.size) { Spacer(Modifier.weight(1f)) }
    }
}

@Composable
private fun GridCaption(title: String, subtitle: String) {
    Text(title, Modifier.padding(top = 6.dp), maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = 11.5.sp, lineHeight = 15.5.sp, fontWeight = FontWeight.Medium)
    Text(subtitle, Modifier.padding(top = 2.dp), maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = 9.5.sp, lineHeight = 15.2.sp, color = Dim)
}

@Composable
private fun SeriesCovers(vm: LibraryViewModel, covers: List<java.util.UUID>) {
    val visible = covers.take(3).ifEmpty { listOf(null) }
    Box(Modifier.fillMaxWidth().aspectRatio(3f / 2)) {
        visible.indices.reversed().forEach { index ->
            val alignment = when (index) {
                0 -> Alignment.CenterStart
                1 -> Alignment.Center
                else -> Alignment.CenterEnd
            }
            Box(
                Modifier.align(alignment)
                    .fillMaxWidth(if (visible.size == 1) 1f else .82f)
                    .fillMaxHeight(1f - index * .08f)
                    .clip(ControlShape).border(1.dp, GlassLine, ControlShape),
            ) {
                Art(vm, visible[index], null, Modifier.matchParentSize(), contentScale = ContentScale.FillHeight)
                if (index > 0) Box(Modifier.matchParentSize().background(Color.Black.copy(alpha = .26f * index)))
            }
        }
    }
}
