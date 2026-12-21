package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.DiscoveryPage
import com.wuxinbo.videox.LibraryDestination
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.ui.components.CardFill
import com.wuxinbo.videox.ui.components.CinemaPalette
import com.wuxinbo.videox.ui.components.CinemaSheet
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SheetAction
import com.wuxinbo.videox.ui.components.SubtleLine
import com.wuxinbo.videox.ui.components.TextColor
import com.wuxinbo.videox.ui.components.cinemaPanel

internal fun LazyListScope.profileContent(vm: LibraryViewModel, openServer: () -> Unit) {
    item(key = "profile-summary") {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ProfileStat("影片", vm.facts?.films, Modifier.weight(1f)) { vm.navigate(LibraryDestination.LIBRARY) }
            ProfileStat("已喜欢", vm.facts?.favorites, Modifier.weight(1f), vm::showLikedFilms)
            ProfileStat("已看", vm.facts?.watched, Modifier.weight(1f)) {
                vm.navigate(LibraryDestination.LIBRARY)
                vm.rules(null, FilmConditions(watched = true), "createdAt", false)
            }
        }
    }
    item(key = "profile-watching") {
        ProfileSection("观看与收藏") {
            Column(Modifier.fillMaxWidth().cinemaPanel(Color.Transparent)) {
                ProfileLine(R.drawable.vx_play, "观看历史", vm.discovery.recent.data?.let { "${it.total} 部" }.orEmpty()) {
                    vm.enterDiscovery(DiscoveryPage.HISTORY)
                }
                HorizontalDivider(color = GlassLine)
                ProfileLine(R.drawable.vx_folder, "收藏夹", "${vm.facts?.collections ?: 0} 个") { vm.navigate(LibraryDestination.COLLECTIONS) }
            }
        }
    }
    item(key = "profile-appearance") {
        ProfileSection("外观") {
            AppearanceSelector(vm.lightMode, vm::chooseLightMode)
            Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                CinemaPalette.entries.chunked(3).forEach { row ->
                    GridRow(row, 3) { palette, modifier ->
                        val selected = vm.palette == palette
                        Row(
                            modifier.heightIn(min = 48.dp).clip(ControlShape)
                                .background(if (selected) CoralTint else CardFill)
                                .border(1.dp, if (selected) Pink.copy(alpha = .4f) else GlassLine, ControlShape)
                                .selectable(selected, role = Role.RadioButton) { vm.choosePalette(palette) }
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(7.dp),
                        ) {
                            Box(Modifier.size(13.dp).background(palette.accent(vm.lightMode), CircleShape)
                                .border(1.dp, GlassLine, CircleShape))
                            Text(palette.label, color = if (selected) TextColor else Dim, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
    item(key = "profile-server") {
        ProfileSection("连接") {
            Column(Modifier.fillMaxWidth().cinemaPanel(Color.Transparent)) {
                ProfileLine(R.drawable.vx_connection, "服务器地址", vm.server, openServer)
            }
        }
    }
    item(key = "profile-logout") {
        Column(Modifier.fillMaxWidth().cinemaPanel(Color.Transparent)) {
            ProfileLine(R.drawable.vx_user, "退出登录", action = vm::logout)
        }
    }
}

@Composable
private fun AppearanceSelector(lightMode: Boolean, select: (Boolean) -> Unit) {
    Row(
        Modifier.fillMaxWidth().selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(9.dp),
    ) {
        for (light in listOf(false, true)) {
            val selected = light == lightMode
            val color = if (selected) Pink else TextColor
            Row(
                Modifier.weight(1f).heightIn(min = 48.dp).clip(ControlShape)
                    .background(if (selected) CoralTint else CardFill)
                    .border(1.dp, if (selected) Pink else GlassLine, ControlShape)
                    .selectable(selected, role = Role.RadioButton) { select(light) }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Glyph(if (light) R.drawable.vx_sun else R.drawable.vx_moon, size = 18, color = color)
                Text(if (light) "浅色" else "深色", Modifier.weight(1f), color = color,
                    fontSize = 13.sp, fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal)
                if (selected) Glyph(R.drawable.vx_check, size = 16, color = color)
            }
        }
    }
}

@Composable
internal fun ProfileStat(label: String, number: Int?, modifier: Modifier, action: () -> Unit) {
    Column(
        modifier.cinemaPanel(CardFill)
            .clickable(role = Role.Button, onClick = action)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(number?.toString() ?: "–", fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.SemiBold)
        Text(label, color = Dim, fontSize = 11.sp)
    }
}

@Composable
private fun ProfileSection(title: String, content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxWidth().padding(top = 4.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
        content()
    }
}

@Composable
private fun ProfileLine(icon: Int, label: String, value: String = "", action: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().heightIn(min = 50.dp).browseLink(icon, open = action)
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Glyph(icon, null, 18, Dim)
        Text(label, fontSize = 13.sp)
        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterEnd) {
            if (value.isNotEmpty()) Text(value, color = Dim, fontSize = 12.sp,
                maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Glyph(R.drawable.vx_chevron, null, 15, Dim)
    }
}

@Composable
internal fun ServerConnection(vm: LibraryViewModel, contentLayer: GraphicsLayer?, close: () -> Unit) {
    var address by rememberSaveable(vm.server) { mutableStateOf(vm.server) }
    DisposableEffect(vm) { onDispose { vm.clearConnectionResult() } }
    val canSubmit = !vm.connectionTesting && address.isNotBlank()
    CinemaSheet("服务器地址", contentLayer, close = close) {
        Column(
            Modifier.fillMaxWidth().weight(1f, fill = false).verticalScroll(rememberScrollState())
                .padding(vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            OutlinedTextField(
                address,
                {
                    address = it
                    vm.clearConnectionResult()
                },
                Modifier.fillMaxWidth(),
                label = { Text("服务器根地址") },
                singleLine = true,
                shape = ControlShape,
                colors = OutlinedTextFieldDefaults.colors(unfocusedBorderColor = GlassLine),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
            )
            vm.connectionResult?.let { result ->
                Text(result, Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                    color = TextColor, fontSize = 13.sp)
            }
            if (address.trim() != vm.server)
                Text("更换地址后需要重新登录。", color = Dim, fontSize = 12.sp)
        }
        HorizontalDivider(color = SubtleLine)
        Row(
            Modifier.fillMaxWidth().padding(top = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            SheetAction(if (vm.connectionTesting) "正在测试…" else "测试连接", enabled = canSubmit) {
                vm.testConnection(address)
            }
            Spacer(Modifier.weight(1f))
            SheetAction("保存地址", primary = true, enabled = canSubmit) {
                if (vm.changeServer(address)) close()
            }
        }
    }
}
