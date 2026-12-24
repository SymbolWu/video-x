package com.wuxinbo.videox.ui.library

import android.os.Build
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.wuxinbo.videox.LibraryDestination
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.ui.account.LoginView
import com.wuxinbo.videox.ui.collections.FolderSheet
import com.wuxinbo.videox.ui.collections.NewFolderSheet
import com.wuxinbo.videox.ui.components.Bg
import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.LightAppearance
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.recordBackdrop
import com.wuxinbo.videox.ui.detail.FilmDetail

@Composable
fun LibraryApp(vm: LibraryViewModel = viewModel()) {
    val holder = key(vm.profile?.id) { rememberSaveableStateHolder() }
    var search by rememberSaveable { mutableStateOf(false) }
    var sheet by rememberSaveable { mutableStateOf("") }
    var newFolder by rememberSaveable { mutableStateOf(false) }
    val subpage = vm.discoveryPage
    val discover = vm.nav == LibraryDestination.DISCOVER
    val libraryHome = vm.nav == LibraryDestination.LIBRARY && vm.scope == null
    val folderGrid = vm.nav == LibraryDestination.COLLECTIONS && vm.scope == null && vm.section == Section.COLLECTIONS
    val signedIn = vm.profile != null
    val showBottomNavigation = signedIn && subpage == null && vm.scope == null && vm.detail == null
    val contentLayer = if (signedIn && Build.VERSION.SDK_INT >= 31) rememberGraphicsLayer() else null
    val safeInsets = WindowInsets.safeDrawing
    val safePadding = safeInsets.asPaddingValues()
    val statusPadding = safePadding.calculateTopPadding()
    val bottomInset = safePadding.calculateBottomPadding()
    val navigationBottomMargin = bottomInset + LibraryNavigationBottomSpacing
    val screenInsets = when {
        !signedIn -> safeInsets
        vm.detail != null -> safeInsets.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Top)
        else -> safeInsets.only(WindowInsetsSides.Horizontal)
    }
    val contentBottom = if (showBottomNavigation) navigationBottomMargin + LibraryNavigationHeight + 16.dp
        else bottomInset + 16.dp
    val filmStateKey = "film/${vm.filmEntryId}"
    val detailMotion = rememberDetailMotion(vm.scope, vm.detail?.id, vm.navigationDepth)
    val screenGlow = when {
        vm.detail != null -> SolidColor(Bg)
        discover -> with(LocalDensity.current) {
            Brush.linearGradient(
                listOf(if (LightAppearance) CoralTint else Color(0xFF1D1F23), Color.Transparent),
                end = Offset(270.dp.toPx(), 170.dp.toPx()),
            )
        }
        else -> Brush.verticalGradient(listOf(CoralTint, Color.Transparent), endY = 620f)
    }

    val backFromDetail = {
        if (!vm.saving) {
            if (vm.detail != null) holder.removeState(filmStateKey)
            else if (subpage != null) holder.removeState("discover/$subpage")
            vm.back()
        }
    }
    BackHandler(enabled = signedIn && vm.playback == null && (vm.detail != null || subpage != null || vm.scope != null || search || !discover)) {
        when {
            vm.detail != null || subpage != null || vm.scope != null -> backFromDetail()
            search -> search = false
            else -> vm.navigate(LibraryDestination.DISCOVER)
        }
    }

    Box(Modifier.fillMaxSize().background(Bg).background(screenGlow).windowInsetsPadding(screenInsets)) {
        val detail = vm.detail
        when {
            vm.profile == null -> Column(Modifier.padding(horizontal = 18.dp)) { LoginView(vm) }
            detail != null -> holder.SaveableStateProvider(filmStateKey) {
                Box(Modifier.fillMaxSize().then(detailMotion)) {
                    FilmDetail(vm, contentLayer, contentBottom, onBack = backFromDetail) { sheet = "collection" }
                }
            }
            subpage != null -> holder.SaveableStateProvider("discover/$subpage") {
                DiscoveryScreen(vm, subpage, contentLayer, statusPadding, contentBottom, detailMotion, backFromDetail)
            }
            else -> {
                val scope = vm.scope
                val listKey = "${vm.nav}/${vm.section}/${scope?.actor}/${scope?.series}/${scope?.collection}/${scope?.special}/${vm.page}"
                var headerHeightPx by remember(vm.nav, vm.section, vm.scope) { mutableIntStateOf(0) }
                val headerHeight = if (headerHeightPx == 0) statusPadding + 48.dp
                    else with(LocalDensity.current) { headerHeightPx.toDp() }
                val contentInset = if (discover) 0.dp else 16.dp
                val contentTop = headerHeight + when {
                    discover -> 0.dp
                    folderGrid -> 14.dp
                    libraryHome -> 10.dp
                    else -> 12.dp
                }
                val rowSpacing = when {
                    discover -> 0.dp
                    folderGrid -> 8.dp
                    else -> 12.dp
                }
                holder.SaveableStateProvider(listKey) {
                    val listState = key(if (libraryHome) vm.libraryStart else null) {
                        rememberLazyListState()
                    }
                    var clipSearch by rememberSaveable { mutableStateOf("") }
                    var clipFilter by rememberSaveable { mutableStateOf(ClipFilter.ALL) }
                    LazyColumn(
                        state = listState,
                        modifier = Modifier.fillMaxSize().then(detailMotion).recordBackdrop(contentLayer),
                        contentPadding = PaddingValues(
                            start = contentInset,
                            end = contentInset,
                            top = contentTop,
                            bottom = contentBottom,
                        ),
                        verticalArrangement = Arrangement.spacedBy(rowSpacing),
                    ) {
                        if (!discover) vm.error?.let { error ->
                            item(key = "browse-error") {
                                Text(error, color = Pink, modifier = Modifier.clickable { vm.refresh() }.padding(vertical = 12.dp))
                            }
                        }
                        when {
                            discover -> discoverContent(vm)
                            vm.nav == LibraryDestination.PROFILE -> profileContent(vm) { sheet = "server" }
                            vm.section == Section.COLLECTIONS -> collectionFolders(vm)
                            scope?.special != null -> specialDirectory(vm, clipSearch, clipFilter,
                                { clipSearch = it }, { clipFilter = it })
                            else -> libraryResults(vm)
                        }
                    }
                }
                BrowseHeaderSurface(
                    contentLayer, statusPadding,
                    Modifier.align(Alignment.TopCenter).onSizeChanged { headerHeightPx = it.height }.then(detailMotion),
                ) {
                    when {
                        vm.scope != null -> ScopedHeader(vm, backFromDetail)
                        libraryHome -> LibrarySearchTabs(vm, search) { search = it }
                        vm.nav == LibraryDestination.COLLECTIONS -> CollectionHeader(vm) { newFolder = true }
                        else -> BrowseTitle(vm.nav.label)
                    }
                    if (scope?.special == null && (vm.nav == LibraryDestination.LIBRARY || (vm.nav == LibraryDestination.COLLECTIONS && vm.section == Section.MEDIA))) {
                        LibraryBrowseControls(vm) { sheet = it }
                    }
                }
                if (sheet == "filters" || sheet == "sort") {
                    CinemaFilters(vm, sheet == "sort", contentLayer) { sheet = "" }
                }
            }
        }
        if (showBottomNavigation) LibraryBottomNavigation(
            selected = vm.nav,
            onSelect = { destination ->
                search = false
                vm.navigate(destination)
            },
            contentLayer = contentLayer,
            bottomMargin = navigationBottomMargin,
            modifier = Modifier.align(Alignment.BottomCenter),
        )
    }

    if (sheet == "collection" && vm.detail != null)
        FolderSheet(vm, contentLayer, close = { sheet = "" }, create = { newFolder = true })
    if (sheet == "server" && vm.profile != null) ServerConnection(vm, contentLayer) { sheet = "" }
    if (newFolder && vm.profile != null) NewFolderSheet(vm, contentLayer) { newFolder = false }
}
