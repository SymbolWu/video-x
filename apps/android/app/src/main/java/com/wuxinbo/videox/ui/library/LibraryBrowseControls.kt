package com.wuxinbo.videox.ui.library

import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.cinemaPanel
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Scope
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.Chip
import com.wuxinbo.videox.ui.components.Choice
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.TextColor

internal fun LazyListScope.libraryBrowseControls(
    vm: LibraryViewModel,
    wide: Boolean,
    toggleCovers: () -> Unit,
    openSheet: (String) -> Unit,
    newFolder: () -> Unit,
) {
    if (vm.nav == "收藏" && vm.scope == null) {
        item {
            Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Choice("收藏夹 · ${vm.collections.size}", vm.section == Section.COLLECTIONS, { vm.select(Section.COLLECTIONS) })
                Spacer(Modifier.width(4.dp))
                Choice("喜欢的影片 · ${vm.facts?.favorites ?: 0}", vm.section == Section.MEDIA, { vm.select(Section.MEDIA) })
                if (vm.section == Section.COLLECTIONS) {
                    Spacer(Modifier.weight(1f))
                    TextButton(onClick = newFolder, shape = ControlShape) { Text("新建收藏夹", fontSize = 12.sp) }
                }
            }
        }
        if (vm.section == Section.COLLECTIONS) {
            if (vm.collections.isEmpty() && !vm.busy) item {
                Text("还没有收藏夹", Modifier.padding(vertical = 14.dp), color = Dim)
            }
            items(vm.collections.chunked(2)) { row ->
                GridRow(row, 2) { folder, modifier ->
                    Column(modifier.cinemaPanel().clickable { vm.explore(Scope(folder.name, collection = folder.id)) }.padding(8.dp)) {
                        val covers = folder.coverIds.orEmpty().take(3)
                        Row(
                            Modifier.fillMaxWidth().aspectRatio(1.85f).clip(ControlShape),
                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                        ) {
                            if (folder.coverId != null || covers.isEmpty()) {
                                Art(vm, folder.coverId, null, Modifier.fillMaxSize())
                            } else {
                                covers.forEach { Art(vm, it, null, Modifier.weight(1f).fillMaxHeight()) }
                            }
                        }
                        GridCaption(folder.name, "${folder.mediaIds.size} 部影片")
                    }
                }
            }
            return
        }
    }
    item {
        if (vm.scope == null) Row(
            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(top = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Choice("全部", vm.category == null, { vm.rules(null, vm.extra, vm.sort, vm.ascending) })
            vm.categories
                .filter { it.isVisible }
                .forEach { c ->
                    Choice(
                        c.name,
                        vm.category == c.id,
                        { vm.rules(c.id, vm.extra, vm.sort, vm.ascending) },
                    )
                }
        }
        Row(
            Modifier.fillMaxWidth().heightIn(min = 48.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                "${vm.total} " +
                    when (vm.section) {
                        Section.MEDIA -> "部影片"
                        Section.PEOPLE -> "位演员"
                        else -> "个系列"
                    },
                Modifier.weight(1f),
                fontSize = 11.sp,
                color = Dim,
            )
            if (vm.section != Section.PEOPLE)
                Tool(R.drawable.vx_grid, if (wide) "海报" else "横图") { toggleCovers() }
            Tool(
                R.drawable.vx_sort,
                (if (vm.sort == "createdAt") if (vm.ascending) "最早添加" else "最近添加"
                else
                    librarySortOptions(vm.section)
                        .firstOrNull { it.first == vm.sort }
                        ?.second
                        .orEmpty()) + if (vm.ascending) " ↑" else " ↓",
            ) {
                openSheet("sort")
            }
            if (vm.section != Section.SERIES) Tool(
                R.drawable.vx_filter,
                "筛选" +
                    vm.extra.count.let {
                        if (it > 0) " $it" else ""
                    },
            ) {
                openSheet("filters")
            }
        }
    }
}
