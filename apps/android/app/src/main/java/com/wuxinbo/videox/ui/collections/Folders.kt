package com.wuxinbo.videox.ui.collections

import com.wuxinbo.videox.ui.components.Bg
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glass
import com.wuxinbo.videox.ui.components.GlassBackdropBlur
import com.wuxinbo.videox.ui.components.TextColor
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.ui.components.Choice
import com.wuxinbo.videox.ui.components.Panel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FolderSheet(vm: LibraryViewModel, close: () -> Unit, create: () -> Unit) {
    ModalBottomSheet(
        onDismissRequest = close,
        shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp),
        containerColor = Glass,
        contentColor = TextColor,
        scrimColor = Bg.copy(alpha = .30f),
    ) {
        GlassBackdropBlur()
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text("加入收藏夹", fontSize = 19.sp)
            if (vm.collections.isEmpty()) Text("还没有收藏夹", color = Dim)
            vm.collections.forEach { f ->
                Choice(
                    f.name + " · " + f.mediaIds.size + " 部影片",
                    vm.detail?.id in f.mediaIds,
                    { vm.toggleCollection(f) },
                    Modifier.fillMaxWidth(),
                )
            }
            TextButton(onClick = create) { Text("新建收藏夹") }
            Button(onClick = close, shape = ControlShape, modifier = Modifier.fillMaxWidth()) { Text("完成") }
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
