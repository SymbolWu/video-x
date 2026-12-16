package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import com.wuxinbo.videox.Scope
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.core.ArtworkSize
import com.wuxinbo.videox.api.models.ManagementCollection
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SubtleLine
import com.wuxinbo.videox.ui.components.TextColor

@Composable
internal fun CollectionHeader(vm: LibraryViewModel, newFolder: () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(top = 8.dp)) {
        BrowseTitle("收藏") {
            if (vm.section == Section.COLLECTIONS) {
                IconButton(onClick = newFolder, modifier = Modifier.size(48.dp)) {
                    Glyph(R.drawable.vx_plus, "新建收藏夹", 20, Pink)
                }
            }
        }
        Row(Modifier.fillMaxWidth().selectableGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            LibraryTab("收藏夹", vm.section == Section.COLLECTIONS, if (vm.section == Section.COLLECTIONS) vm.total else vm.facts?.collections) {
                vm.select(Section.COLLECTIONS)
            }
            LibraryTab("喜欢的影片", vm.section == Section.MEDIA, vm.facts?.favorites) {
                vm.select(Section.MEDIA)
            }
        }
    }
}

internal fun LazyListScope.collectionFolders(vm: LibraryViewModel) {
    if (vm.collections.isEmpty() && !vm.busy) {
        item { Text("还没有收藏夹", Modifier.padding(vertical = 14.dp), color = Dim) }
    }
    items(vm.collections.chunked(2), key = { it.first().id.toString() }) { row ->
        GridRow(row, 2, columnSpacing = 8.dp) { folder, modifier ->
            val shape = RoundedCornerShape(12.dp)
            Column(
                modifier.clip(shape).background(Color.White.copy(alpha = .04f))
                    .border(1.dp, SubtleLine, shape)
                    .clickable { vm.explore(Scope(folder.name, collection = folder.id)) }
                    .padding(8.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                FolderCovers(vm, folder, Modifier.fillMaxWidth())
                Text(folder.name, color = TextColor, fontSize = 12.sp, lineHeight = 19.2.sp,
                    letterSpacing = 0.sp, fontWeight = FontWeight.Bold,
                    maxLines = 1, overflow = TextOverflow.Ellipsis)
                folder.description?.takeIf { it.isNotBlank() }?.let {
                    FolderMetadata(it)
                }
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    FolderMetadata("${folder.workCount} 部影片", Modifier.weight(1f))
                    Glyph(R.drawable.vx_chevron, size = 12, color = Dim)
                }
            }
        }
    }
    libraryPagination(vm)
}

@Composable
private fun FolderMetadata(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier, color = Dim, fontSize = 11.sp, lineHeight = 17.6.sp, letterSpacing = 0.sp,
        maxLines = 1, overflow = TextOverflow.Ellipsis)
}

@Composable
private fun FolderCovers(vm: LibraryViewModel, folder: ManagementCollection, modifier: Modifier) {
    val covers = folder.coverIds.take(3).ifEmpty { listOf(null) }
    Row(modifier.aspectRatio(2f), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        covers.forEach { cover ->
            Art(
                vm, cover, null, Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(5.dp)),
                fitWithBackdrop = covers.size < 3,
                artworkSize = if (covers.size == 1) ArtworkSize.PREVIEW else ArtworkSize.THUMBNAIL,
            )
        }
    }
}
