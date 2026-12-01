package com.wuxinbo.videox.ui.library

import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.cinemaPanel
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.ui.components.CinemaPalette
import com.wuxinbo.videox.ui.components.Choice
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.Chip
import com.wuxinbo.videox.ui.components.Dim

internal fun LazyListScope.profileContent(vm: LibraryViewModel) {
    item {
        val name = vm.profile?.displayName.orEmpty()
        Row(
            Modifier.fillMaxWidth().padding(top = 12.dp).cinemaPanel()
                .background(Brush.horizontalGradient(listOf(CoralTint, Color.Transparent)))
                .padding(16.dp),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                Modifier.size(56.dp).background(CoralTint, CircleShape).border(1.dp, GlassLine, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Text(name.take(1), color = Pink, fontSize = 24.sp)
            }
            Text(name, fontWeight = FontWeight.SemiBold, fontSize = 23.sp)
        }
        Row(
            Modifier.padding(top = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(7.dp),
        ) {
            listOf(
                Triple("影片", vm.facts?.films, { vm.navigate("片库") }),
                Triple("已喜欢", vm.facts?.favorites, vm::showLikedFilms),
                Triple("已看", vm.facts?.watched, {
                    vm.navigate("片库"); vm.rules(null, FilmConditions(watched = true), "createdAt", false)
                })
            ).forEach { (label, value, action) ->
                    Column(Modifier.weight(1f).cinemaPanel().clickable(onClick = action).padding(10.dp)) {
                        Text(value?.toString() ?: "–", fontSize = 21.sp, fontWeight = FontWeight.SemiBold)
                        Text(label, color = Dim, fontSize = 12.sp)
                    }
                }
        }
    }
    item {
        Text("观看与收藏", color = Dim, modifier = Modifier.padding(top = 8.dp))
        Column(Modifier.fillMaxWidth().cinemaPanel().padding(horizontal = 12.dp)) {
            MenuLine(R.drawable.vx_play, "继续观看　${vm.resumableCount} 部") { vm.navigate("发现") }
            MenuLine(R.drawable.vx_folder, "收藏夹　${vm.collections.size} 个") { vm.navigate("收藏") }
        }
    }
    item {
        Column(Modifier.fillMaxWidth().cinemaPanel().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("外观", fontWeight = FontWeight.SemiBold)
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                CinemaPalette.entries.forEach { palette ->
                    Choice(palette.label, palette == vm.palette, { vm.choosePalette(palette) })
                }
            }
        }
    }
    item {
        Column(Modifier.fillMaxWidth().cinemaPanel().padding(horizontal = 12.dp)) {
            Text("连接", Modifier.padding(top = 10.dp), color = Dim)
            var editServer by remember { mutableStateOf(false) }
            MenuLine(R.drawable.vx_grid, "服务器地址　${vm.server}") { editServer = true }
            if (editServer) ServerConnection(vm) { editServer = false }
            MenuLine(R.drawable.vx_user, "退出登录", vm::logout)
        }
    }
}


@Composable
private fun ServerConnection(vm: LibraryViewModel, close: () -> Unit) {
    var address by remember { mutableStateOf(vm.server) }
    DisposableEffect(vm) { onDispose { vm.clearConnectionResult() } }
    AlertDialog(
        onDismissRequest = close,
        title = { Text("服务器连接") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                OutlinedTextField(address, { address = it; vm.clearConnectionResult() },
                    label = { Text("服务器地址") }, singleLine = true, shape = ControlShape)
                TextButton(onClick = { vm.testConnection(address) }, enabled = !vm.connectionTesting) {
                    Text(if (vm.connectionTesting) "正在测试…" else "测试连接")
                }
                vm.connectionResult?.let { Text(it, color = Dim) }
                if (address.trim() != vm.server) Text("更换地址后需要重新登录。", color = Dim)
            }
        },
        confirmButton = {
            TextButton(onClick = { if (vm.changeServer(address)) close() },
                enabled = !vm.connectionTesting && address.isNotBlank()) { Text("保存") }
        },
        dismissButton = { TextButton(onClick = close) { Text("取消") } },
    )
}
