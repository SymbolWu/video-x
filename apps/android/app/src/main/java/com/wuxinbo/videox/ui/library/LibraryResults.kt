package com.wuxinbo.videox.ui.library

import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.cinemaPanel
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.GlassLine
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Scope
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.TextColor

internal fun LazyListScope.libraryResults(vm: LibraryViewModel, wide: Boolean) {
    when (vm.section) {
        Section.MEDIA -> {
            val columns = if (wide) 2 else 3
            items((if (vm.nav == "发现") vm.movies.take(6) else vm.movies).chunked(columns)) { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    row.forEach { m -> FilmCard(vm, m, wide, Modifier.weight(1f)) }
                    repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        }
        Section.PEOPLE ->
            items(vm.people.chunked(3)) { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    row.forEach { p ->
                        Column(
                            Modifier.weight(1f).cinemaPanel().clickable {
                                vm.explore(Scope(p.fullName, actor = p.id))
                            }.padding(horizontal = 8.dp, vertical = 9.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Art(
                                vm,
                                p.portraitId,
                                p.fullName,
                                Modifier.fillMaxWidth().aspectRatio(1f).clip(CircleShape),
                            )
                            Text(
                                p.fullName,
                                Modifier.padding(top = 7.dp),
                                maxLines = 1,
                                fontSize = 14.sp,
                            )
                            Text(
                                "${p.categoryName} · ${p.workCount} 部作品",
                                Modifier.padding(top = 3.dp),
                                maxLines = 2,
                                textAlign = TextAlign.Center,
                                fontSize = 10.sp,
                                color = Dim,
                            )
                        }
                    }
                    repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        Section.SERIES ->
            items(vm.series) { f ->
                Box(
                    Modifier.fillMaxWidth()
                        .aspectRatio(2.17f)
                        .clip(ControlShape).border(1.dp, GlassLine, ControlShape)
                        .clickable { vm.explore(Scope(f.name, series = f.id)) }
                ) {
                    Art(vm, f.coverId, f.name, Modifier.fillMaxSize())
                    Box(
                        Modifier.fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    listOf(Color.Transparent, Color.Black.copy(alpha = .82f))
                                )
                            )
                    )
                    Column(Modifier.align(Alignment.BottomStart).padding(start = 16.dp, bottom = 16.dp, end = 45.dp)) {
                        Text(
                            "${f.categoryName} / ${f.workCount} 部作品",
                            color = TextColor,
                            fontSize = 11.sp,
                        )
                        Text(
                            f.name,
                            Modifier.padding(top = 6.dp),
                            fontSize = 19.sp,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                    Box(Modifier.align(Alignment.BottomEnd).padding(16.dp)) {
                        Glyph(R.drawable.vx_chevron)
                    }
                }
            }
        else -> Unit
    }
    if (vm.total == 0 && !vm.busy)
        item {
            val filtered = vm.query.isNotBlank() || vm.category != null || vm.extra.count > 0
            Column(
                Modifier.fillMaxWidth().cinemaPanel().padding(horizontal = 14.dp, vertical = 28.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Glyph(if (filtered) R.drawable.vx_search else R.drawable.vx_grid, size = 26, color = Pink)
                Text(
                    when {
                        filtered -> "没有符合条件的资料"
                        vm.nav == "收藏" && vm.scope == null -> "还没有喜欢的影片"
                        else -> "暂无" + vm.section.label
                    },
                    color = Dim,
                )
                if (filtered) TextButton(onClick = {
                    vm.rules(null, FilmConditions(), vm.sort, vm.ascending)
                    if (vm.query.isNotBlank()) vm.search("")
                }) { Text("清除搜索与筛选") }
            }
        }
    if (vm.total > 24 && vm.nav != "发现")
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
