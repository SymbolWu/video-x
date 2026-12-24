package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.DiscoveryFeed
import com.wuxinbo.videox.DiscoveryPage
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.api.models.DailyPicks
import com.wuxinbo.videox.api.models.Media
import com.wuxinbo.videox.core.discoveryInstant
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SmallButton
import com.wuxinbo.videox.ui.components.recordBackdrop
import kotlinx.coroutines.launch
import java.time.ZoneId
import java.time.format.DateTimeFormatter

private val updateFormat = DateTimeFormatter.ofPattern("M/d HH:mm").withZone(ZoneId.of("Asia/Shanghai"))

internal fun DailyPicks.caption(): String {
    val update = discoveryInstant(nextUpdate)?.let { " · ${updateFormat.format(it)} 更新" }.orEmpty()
    return "${items.size} 部$update"
}

@Composable
internal fun DiscoveryScreen(
    vm: LibraryViewModel,
    page: DiscoveryPage,
    layer: GraphicsLayer?,
    top: Dp,
    bottom: Dp,
    motion: Modifier,
    back: () -> Unit,
) {
    val batch = vm.discovery.draw.result.takeIf { page == DiscoveryPage.RANDOM }
    Box(Modifier.fillMaxSize().then(motion)) {
        key(vm.page, batch?.sessionId, batch?.batch) {
            LazyColumn(
                Modifier.fillMaxSize().recordBackdrop(layer),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = top + 62.dp, bottom = bottom),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                vm.error?.let { item { Text(it, color = Pink, fontSize = 13.sp) } }
                when (page) {
                    DiscoveryPage.DAILY -> {
                        val feed = vm.discovery.daily
                        item {
                            FeedStatus(vm, feed, "本期暂无推荐，添加影片后再来看看吧".takeIf { feed.data?.items.isNullOrEmpty() })
                            feed.data?.let { Text("${it.period}  ·  ${it.caption()}", color = Dim, fontSize = 12.sp) }
                        }
                        filmRows(vm, feed.data?.items.orEmpty())
                    }
                    DiscoveryPage.RANDOM -> drawContent(vm, layer)
                    DiscoveryPage.HISTORY -> historyContent(vm, layer)
                }
            }
        }
        BrowseHeaderSurface(layer, top) {
            Row(Modifier.fillMaxWidth().height(48.dp), verticalAlignment = Alignment.CenterVertically) {
                SmallButton(R.drawable.vx_arrow, "返回", back)
                Text(page.title, fontWeight = FontWeight.SemiBold, fontSize = 17.sp)
            }
        }
    }
}

internal fun LazyListScope.filmRows(
    vm: LibraryViewModel,
    films: List<Media>,
    prefix: String = "film",
    inset: Dp = 0.dp,
) {
    items(films.chunked(FilmGridColumns), key = { "$prefix-${it.first().id}" }) { row ->
        Box(Modifier.padding(horizontal = inset)) {
            GridRow(row, FilmGridColumns) { film, modifier -> FilmCard(vm, film, modifier) }
        }
    }
}

@Composable
internal fun FeedStatus(vm: LibraryViewModel, feed: DiscoveryFeed<*>, empty: String? = null) {
    val scope = rememberCoroutineScope()
    when {
        feed.failed -> Text(
            "读取失败，点此重试", color = Pink, fontSize = 13.sp,
            modifier = Modifier.clickable(role = Role.Button) { scope.launch { vm.loadFeed(feed) } }
                .heightIn(min = 44.dp).padding(vertical = 11.dp),
        )
        feed.data == null -> Text("正在读取…", color = Dim, fontSize = 12.sp)
        empty != null -> Text(empty, color = Dim, fontSize = 12.sp)
    }
}
