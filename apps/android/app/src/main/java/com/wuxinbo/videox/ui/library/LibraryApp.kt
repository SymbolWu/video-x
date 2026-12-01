package com.wuxinbo.videox.ui.library

import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.Glass
import com.wuxinbo.videox.ui.components.GlassLine
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.ui.account.LoginView
import com.wuxinbo.videox.ui.collections.FolderDialog
import com.wuxinbo.videox.ui.collections.FolderSheet
import com.wuxinbo.videox.ui.components.Bg
import com.wuxinbo.videox.ui.components.Chip
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SmallButton
import com.wuxinbo.videox.ui.components.TextColor
import com.wuxinbo.videox.ui.detail.FilmDetail
import com.wuxinbo.videox.ui.playback.PlaybackScreen

@Composable
fun LibraryApp(vm: LibraryViewModel = viewModel()) {
    val holder = rememberSaveableStateHolder()
    var search by rememberSaveable { mutableStateOf(false) }
    var sheet by rememberSaveable { mutableStateOf("") }
    var filmWide by rememberSaveable { mutableStateOf(false) }
    var seriesWide by rememberSaveable { mutableStateOf(false) }
    val seriesTab = vm.section == Section.SERIES
    val wide = if (seriesTab) seriesWide else filmWide
    var newFolder by rememberSaveable { mutableStateOf(false) }
    val navs =
        listOf(
            "发现" to R.drawable.vx_discover,
            "片库" to R.drawable.vx_grid,
            "收藏" to R.drawable.vx_heart,
            "我的" to R.drawable.vx_user,
        )
    BackHandler(enabled = vm.detail != null || vm.scope != null || search || vm.nav != "片库") {
        when {
            vm.detail != null -> vm.dismiss()
            vm.scope != null -> vm.backScope()
            search -> search = false
            else -> vm.navigate("片库")
        }
    }
    Box(
        Modifier.fillMaxSize()
            .background(Bg)
            .background(Brush.verticalGradient(listOf(CoralTint, Color.Transparent), endY = 620f))
            .safeDrawingPadding()
    ) {
        if (vm.profile == null) {
            Column(Modifier.padding(horizontal = 18.dp)) {
                LoginView(vm)
            }
        } else if (vm.detail != null) {
            key(vm.detail!!.id) { FilmDetail(vm, { sheet = "collection" }) }
        } else
            Column(Modifier.fillMaxSize()) {
                if (vm.nav == "片库" && vm.scope == null) {
                    LibraryHeader(vm, search, { search = it })
                } else if (vm.nav != "我的") {
                    Row(
                        Modifier.fillMaxWidth().heightIn(min = 62.dp).padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (vm.scope != null) SmallButton(R.drawable.vx_arrow, "返回", vm::backScope)
                        Column(Modifier.weight(1f)) {
                            if (vm.nav == "发现") {
                                val today = java.time.LocalDate.now()
                                Text("私人影院 · ${today.monthValue} 月 ${today.dayOfMonth} 日", color = Dim, fontSize = 11.sp)
                                val hour = java.time.LocalTime.now().hour
                                Text(if (hour < 12) "早上好" else if (hour < 18) "下午好" else "晚上好",
                                    fontSize = 22.sp, fontWeight = FontWeight.SemiBold)
                            } else Text(vm.scope?.name ?: vm.nav, fontSize = 21.sp, fontWeight = FontWeight.SemiBold,
                                maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        vm.actorProfile?.takeIf { it.id == vm.scope?.actor }?.let { actor ->
                            SmallButton(if (actor.isFavorite) R.drawable.vx_heart_filled else R.drawable.vx_heart,
                                if (actor.isFavorite) "取消收藏演员" else "收藏演员", vm::toggleActorFavorite,
                                if (actor.isFavorite) Pink else TextColor)
                        }
                        if (vm.nav == "发现") {
                            SmallButton(R.drawable.vx_search, "搜索片库", { vm.navigate("片库"); search = true })
                            Box(Modifier.size(34.dp).clip(CircleShape)
                                .background(Brush.linearGradient(listOf(Color(0xFFFF9AB4), Color(0xFF8E6BFF))))
                                .clickable { vm.navigate("我的") }, contentAlignment = Alignment.Center) {
                                Text(vm.profile!!.displayName.take(1), fontWeight = FontWeight.Bold, color = Color(0xFF261329))
                            }
                        }
                    }
                }
                vm.error?.let {
                    Text(
                        it,
                        color = Pink,
                        modifier = Modifier.clickable { vm.refresh() }.padding(horizontal = 16.dp),
                    )
                }
                Box(Modifier.weight(1f)) {
                    val listKey = "${vm.nav}/${vm.section}/${vm.scope}/${vm.page}"
                    holder.SaveableStateProvider(listKey) {
                        LazyColumn(
                            contentPadding =
                                PaddingValues(start = 16.dp, end = 16.dp, bottom = 86.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            if (vm.nav == "我的") {
                                profileContent(vm)
                            } else {
                                if (vm.nav == "发现") {
                                    discoverContent(vm)
                                } else {
                                    libraryBrowseControls(
                                        vm,
                                        wide,
                                        { if (seriesTab) seriesWide = !seriesWide else filmWide = !filmWide },
                                        { sheet = it },
                                        { newFolder = true },
                                    )
                                    if (vm.section != Section.COLLECTIONS) libraryResults(vm, wide)
                                }
                            }
                        }
                    }
                Row(
                    Modifier.align(Alignment.BottomCenter).padding(start = 14.dp, end = 14.dp, bottom = 8.dp)
                        .fillMaxWidth().height(58.dp).clip(RoundedCornerShape(20.dp))
                        .background(Glass.copy(alpha = .74f)).border(1.dp, GlassLine, RoundedCornerShape(20.dp))
                        .padding(horizontal = 6.dp, vertical = 4.dp).selectableGroup(),
                    horizontalArrangement = Arrangement.spacedBy(3.dp),
                ) {
                    navs.forEach { (name, icon) ->
                        val active = vm.nav == name
                        Column(
                            Modifier.weight(1f).fillMaxHeight().clip(ControlShape)
                                .background(Color.Transparent)
                                .selectable(active, role = Role.Tab) {
                                search = false
                                vm.navigate(name)
                            },
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Glyph(icon, name, 21, if (active) Pink else Dim)
                            Text(
                                name,
                                fontSize = 11.sp,
                                color = if (active) TextColor else Dim,
                            )
                        }
                    }
                }
                }
            }
    }
    if (sheet == "filters" || sheet == "sort") CinemaFilters(vm, sheet == "sort") { sheet = "" }
    if (sheet == "collection" && vm.detail != null)
        FolderSheet(vm, { sheet = "" }, { newFolder = true })
    if (newFolder) FolderDialog(vm) { newFolder = false }
    vm.playback?.let { key(it.sessionId) { PlaybackScreen(vm, it) } }
}


@Composable
private fun LibraryHeader(vm: LibraryViewModel, search: Boolean, setSearch: (Boolean) -> Unit) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        Text("片库", Modifier.padding(top = 8.dp), fontSize = 21.sp, fontWeight = FontWeight.SemiBold)
        Row(Modifier.fillMaxWidth().height(55.dp), verticalAlignment = Alignment.CenterVertically) {
            if (search) {
                val focus = remember { androidx.compose.ui.focus.FocusRequester() }
                OutlinedTextField(vm.query, vm::search, Modifier.weight(1f).focusRequester(focus),
                    placeholder = { Text("搜索${vm.section.label}") }, singleLine = true, shape = RoundedCornerShape(22.dp))
                LaunchedEffect(focus) { focus.requestFocus() }
                if (vm.query.isNotEmpty()) SmallButton(R.drawable.vx_close, "清空", { vm.search("") })
                TextButton(onClick = { setSearch(false) }) { Text("完成") }
            } else {
                Row(Modifier.weight(1f).selectableGroup(), horizontalArrangement = Arrangement.spacedBy(15.dp)) {
                    listOf(Section.MEDIA, Section.PEOPLE, Section.SERIES).forEach { section ->
                        val active = section == vm.section
                        Box(Modifier.height(48.dp).selectable(active, role = Role.Tab) { vm.select(section) },
                            contentAlignment = Alignment.Center) {
                            Text(section.label, fontWeight = FontWeight.Medium, color = if (active) TextColor else Dim)
                            if (active) Box(Modifier.align(Alignment.BottomCenter).size(22.dp, 2.dp).background(Pink, CircleShape))
                        }
                    }
                }
                if (vm.query.isNotEmpty()) Text(vm.query, Modifier.widthIn(max = 86.dp), color = Dim,
                    maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = 11.sp)
                SmallButton(R.drawable.vx_search, "搜索${vm.section.label}", { setSearch(true) })
            }
        }
        HorizontalDivider(color = GlassLine)
    }
}
