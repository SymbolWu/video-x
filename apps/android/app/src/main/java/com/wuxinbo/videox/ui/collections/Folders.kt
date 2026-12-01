package com.wuxinbo.videox.ui.collections

import com.wuxinbo.videox.ui.components.Bg
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glass
import com.wuxinbo.videox.ui.components.GlassBackdropBlur
import com.wuxinbo.videox.ui.components.TextColor
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.CoralTint
import java.util.UUID

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FolderSheet(vm: LibraryViewModel, close: () -> Unit, create: () -> Unit) {
    var search by remember { mutableStateOf("") }
    val film = vm.detail ?: return
    val draft = remember(film.id) { mutableStateMapOf<UUID, Boolean>() }
    val visible = vm.collections.filter {
        it.name.contains(search.trim(), ignoreCase = true) || it.description?.contains(search.trim(), ignoreCase = true) == true
    }
    ModalBottomSheet(
        onDismissRequest = { if (!vm.saving) close() },
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp),
        containerColor = Glass,
        contentColor = TextColor,
        scrimColor = Bg.copy(alpha = .30f),
    ) {
        GlassBackdropBlur()
        Column(
            Modifier.fillMaxWidth().heightIn(max = 560.dp).padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Art(vm, film.posterId ?: film.backdropId, null, Modifier.size(32.dp, 46.dp).clip(ControlShape))
                Column(Modifier.weight(1f).padding(start = 8.dp)) {
                    Text("加入收藏夹", fontSize = 19.sp)
                    Text(film.title, fontSize = 11.sp, color = Dim, maxLines = 1)
                }
                TextButton(onClick = create) { Text("新建收藏夹") }
            }
            OutlinedTextField(search, { search = it }, Modifier.fillMaxWidth(),
                label = { Text("搜索收藏夹") }, singleLine = true, shape = ControlShape)
            if (visible.isEmpty()) Text(if (search.isBlank()) "还没有收藏夹" else "没有匹配的收藏夹", color = Dim)
            LazyColumn(Modifier.weight(1f, fill = false), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                items(visible, key = { it.id.toString() }) { folder ->
                    val checked = draft[folder.id] ?: (film.id in folder.mediaIds)
                    Row(
                        Modifier.fillMaxWidth().clip(ControlShape)
                            .background(if (checked) CoralTint else androidx.compose.ui.graphics.Color.Transparent)
                            .toggleable(checked, enabled = !vm.saving, role = Role.Checkbox) { draft[folder.id] = it }
                            .padding(7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Art(vm, folder.coverId ?: folder.coverIds.orEmpty().firstOrNull(), null,
                            Modifier.size(70.dp, 45.dp).clip(ControlShape))
                        Column(Modifier.weight(1f)) {
                            Text(folder.name)
                            Text("${folder.mediaIds.size} 部影片", color = Dim, fontSize = 11.sp)
                        }
                        Checkbox(checked, onCheckedChange = null)
                    }
                }
            }
            vm.error?.let { Text(it, color = MaterialTheme.colorScheme.error, fontSize = 12.sp) }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                TextButton(onClick = close, enabled = !vm.saving) { Text("取消") }
                Button(onClick = { vm.saveCollections(draft.toMap(), close) }, enabled = !vm.saving, shape = ControlShape) { Text("保存") }
            }
        }
    }
}

@Composable
fun FolderDialog(vm: LibraryViewModel, close: () -> Unit) {
    var name by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = close,
        shape = ControlShape,
        containerColor = Glass,
        title = { Text("新建收藏夹") },
        text = {
            OutlinedTextField(name, { name = it }, label = { Text("名称") }, singleLine = true, shape = ControlShape)
        },
        confirmButton = {
            TextButton(
                enabled = name.isNotBlank() && !vm.saving,
                onClick = { vm.createCollection(name, close) },
            ) {
                Text("创建")
            }
        },
        dismissButton = { TextButton(onClick = close) { Text("取消") } },
    )
}
