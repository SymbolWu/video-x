package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.gestures.snapping.rememberSnapFlingBehavior
import kotlinx.coroutines.launch
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Scope
import com.wuxinbo.videox.ui.components.*
import com.wuxinbo.videox.ui.playback.playbackClock

internal fun LazyListScope.discoverContent(vm: LibraryViewModel) {
    item {
        val rail = rememberLazyListState()
        val coroutine = rememberCoroutineScope()
        val count = vm.continuing.size
        DiscoverHeading("继续观看", if (count > 0) "${rail.firstVisibleItemIndex + 1} / $count" else null) {
            if (count > 1) {
                IconButton(onClick = { coroutine.launch { rail.animateScrollToItem((rail.firstVisibleItemIndex - 1).coerceAtLeast(0)) } },
                    enabled = rail.canScrollBackward) { Glyph(R.drawable.vx_arrow, "上一部", 15, Dim) }
                IconButton(onClick = { coroutine.launch { rail.animateScrollToItem((rail.firstVisibleItemIndex + 1).coerceAtMost(count - 1)) } },
                    enabled = rail.canScrollForward) { Glyph(R.drawable.vx_chevron, "下一部", 15, Dim) }
            }
        }
        if (vm.continuing.isEmpty()) {
            if (!vm.busy) Text("开始播放后，进度会出现在这里。", color = Dim)
        } else {
            LazyRow(state = rail, flingBehavior = rememberSnapFlingBehavior(rail), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                items(vm.continuing, key = { it.id.toString() }) { movie ->
                    val position = movie.resumeMs ?: 0L
                    val shape = RoundedCornerShape(16.dp)
                    Box(
                        Modifier.width(250.dp).aspectRatio(1.65f).clip(shape)
                            .border(1.dp, GlassLine, shape)
                            .clickable(onClickLabel = "继续播放") { vm.open(movie.id, play = true) }
                    ) {
                        Art(vm, movie.backdropId ?: movie.posterId, null, Modifier.fillMaxSize())
                        Box(Modifier.fillMaxSize().background(
                            Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .9f)))
                        ))
                        Box(
                            Modifier.align(Alignment.TopEnd).padding(10.dp).size(34.dp)
                                .background(Color.Black.copy(alpha = .5f), CircleShape),
                            contentAlignment = Alignment.Center,
                        ) { Glyph(R.drawable.vx_play, size = 14) }
                        Column(Modifier.align(Alignment.BottomStart).padding(12.dp)) {
                            Text(movie.title, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("看到 " + playbackClock(position), fontSize = 11.sp, color = TextColor)
                            movie.durationMs?.takeIf { it > 0 }?.let { duration ->
                                LinearProgressIndicator(
                                    progress = { (position.toFloat() / duration).coerceIn(0f, 1f) },
                                    modifier = Modifier.fillMaxWidth().padding(top = 7.dp),
                                    color = Pink,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
    item { DiscoverHeading("最近添加") { TextButton(onClick = { vm.navigate("片库") }) { Text("片库") } } }
    items(vm.movies.take(9).chunked(3)) { row ->
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
            row.forEach { FilmCard(vm, it, false, Modifier.weight(1f)) }
            repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
        }
    }
    item {
        DiscoverHeading("沿着系列看") { TextButton(onClick = { vm.navigate("片库"); vm.select(com.wuxinbo.videox.Section.SERIES) }) { Text("全部系列") } }
        val recent = vm.recentFranchise
        val series = recent?.record
        if (series != null) {
            Box(Modifier.fillMaxWidth().height(102.dp).clip(RoundedCornerShape(15.dp))
                .clickable { vm.explore(Scope(series.name, series = series.id)) }) {
                Art(vm, series.coverId ?: series.coverIds.orEmpty().firstOrNull(), null, Modifier.matchParentSize())
                Box(Modifier.matchParentSize().background(Brush.horizontalGradient(listOf(Bg.copy(alpha = .95f), Bg.copy(alpha = .33f)))))
                Row(Modifier.matchParentSize().padding(horizontal = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("最近浏览", color = Dim, fontSize = 10.sp)
                        Text(series.name, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Text("${series.workCount} 部馆藏 · 已看 ${recent?.watched ?: 0} 部", color = TextColor, fontSize = 11.sp)
                    }
                    Glyph(R.drawable.vx_chevron, size = 17)
                }
            }
        } else if (!vm.busy) Text("打开一个系列后，这里会记住它。", color = Dim)
    }
    item {
        DiscoverHeading("最近收藏的演员")
        if (vm.favoriteActors.isEmpty()) {
            if (!vm.busy) Text("在演员详情页收藏后，会显示在这里。", color = Dim)
        } else {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                items(vm.favoriteActors, key = { it.id.toString() }) { person ->
                    Column(
                        Modifier.width(64.dp).clickable { vm.explore(Scope(person.fullName, actor = person.id)) },
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Art(vm, person.portraitId, null, Modifier.size(54.dp).clip(CircleShape))
                        Text(person.fullName, Modifier.padding(top = 5.dp), maxLines = 2, overflow = TextOverflow.Ellipsis, fontSize = 11.sp)
                    }
                }
            }
        }
    }
    item {
        vm.facts?.let { facts ->
            DiscoverHeading("片库统计")
            Row(
                Modifier.fillMaxWidth().cinemaPanel().padding(vertical = 13.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
            ) {
                listOf(facts.films to "影片", facts.actors to "演员", facts.series to "系列").forEach { (count, title) ->
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(count.toString(), fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
                        Text(title, color = Dim, fontSize = 11.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun DiscoverHeading(title: String, count: String? = null, end: @Composable () -> Unit = {}) {
    Row(
        Modifier.fillMaxWidth().padding(top = 11.dp, bottom = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(title, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
        count?.let { Text(it, fontSize = 11.sp, color = Dim) }
        Spacer(Modifier.weight(1f))
        end()
    }
}
