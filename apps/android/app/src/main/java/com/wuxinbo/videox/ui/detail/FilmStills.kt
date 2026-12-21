package com.wuxinbo.videox.ui.detail

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.ControlFill
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.LightAppearance
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.components.SheetBackground
import com.wuxinbo.videox.ui.components.SheetTint
import com.wuxinbo.videox.ui.components.SubtleLine
import com.wuxinbo.videox.ui.components.TextColor
import com.wuxinbo.videox.ui.components.backdropGlass
import java.util.UUID
import kotlinx.coroutines.launch

@Composable
internal fun FilmStills(vm: LibraryViewModel, ids: List<UUID>, inset: Dp, contentLayer: GraphicsLayer?) {
    var opened by rememberSaveable { mutableStateOf<UUID?>(null) }
    FilmSection("剧照", "${ids.size} 张") {
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val width = maxWidth * .66f
            val shape = RoundedCornerShape(11.dp)
            LazyRow(
                modifier = Modifier.requiredWidth(maxWidth + inset * 2),
                contentPadding = PaddingValues(horizontal = inset),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                itemsIndexed(ids, key = { _, id -> id }) { index, id ->
                    Art(vm, id, "第 ${index + 1} 张剧照", Modifier.width(width).aspectRatio(16f / 9)
                        .clip(shape).border(1.dp, SubtleLine, shape)
                        .clickable(onClickLabel = "查看大图") { opened = id })
                }
            }
        }
    }
    val initial = ids.indexOf(opened)
    if (initial >= 0) {
        StillGallery(vm, ids, initial, contentLayer) { opened = null }
    }
}

@Composable
private fun StillGallery(
    vm: LibraryViewModel,
    ids: List<UUID>,
    initial: Int,
    contentLayer: GraphicsLayer?,
    close: () -> Unit,
) {
    Dialog(onDismissRequest = close, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        val window = (LocalView.current.parent as? DialogWindowProvider)?.window
        val light = LightAppearance
        SideEffect { window?.setDimAmount(if (light) .14f else .32f) }

        val screenHeight = LocalConfiguration.current.screenHeightDp.dp
        val looping = ids.size > 1
        val pageCount = if (looping) Int.MAX_VALUE else 1
        // Start on the requested image in the middle of the repeated pages.
        val firstPage = if (looping) (pageCount / 2 / ids.size) * ids.size + initial else 0
        val pager = rememberPagerState(initialPage = firstPage) { pageCount }
        val scope = rememberCoroutineScope()
        val current = pager.settledPage % ids.size
        val step: (Int) -> Unit = { delta ->
            scope.launch { pager.animateScrollToPage((pager.currentPage + delta).coerceIn(0, pageCount - 1)) }
        }

        val shape = RoundedCornerShape(26.dp)
        Column(
            Modifier.fillMaxWidth().padding(horizontal = 8.dp).heightIn(max = screenHeight * .90f)
                .clip(shape)
                .backdropGlass(contentLayer, Alignment.Center,
                    if (light) SheetTint else Color(0xAB0E1118), SheetBackground)
                .background(Brush.linearGradient(listOf(Color.White.copy(alpha = .09f), Color.Transparent)))
                .border(1.dp, GlassLine, shape)
                .verticalScroll(rememberScrollState())
                .padding(start = 11.dp, end = 11.dp, top = 10.dp, bottom = 12.dp),
        ) {
            Row(
                Modifier.fillMaxWidth().padding(start = 2.dp, end = 2.dp, bottom = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "剧照 ${current + 1} / ${ids.size}",
                    Modifier.weight(1f).semantics { heading(); liveRegion = LiveRegionMode.Polite },
                    color = TextColor,
                    fontSize = 15.sp,
                    lineHeight = 21.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                IconButton(
                    onClick = close,
                    modifier = Modifier.size(48.dp).background(ControlFill, CircleShape),
                ) {
                    Glyph(R.drawable.vx_close, "关闭剧照预览", 18, SecondaryText)
                }
            }
            HorizontalDivider(color = SubtleLine)
            Spacer(Modifier.height(8.dp))
            BoxWithConstraints(Modifier.fillMaxWidth()) {
                val imageHeight = (maxWidth * (10f / 16f)).coerceAtMost(screenHeight * .55f)
                HorizontalPager(
                    state = pager,
                    modifier = Modifier.fillMaxWidth().height(imageHeight)
                        .clip(RoundedCornerShape(11.dp)).background(if (light) ControlFill else Color.Black.copy(alpha = .27f)),
                ) { page ->
                    val index = page % ids.size
                    Art(
                        vm, ids[index], "第 ${index + 1} 张剧照", Modifier.fillMaxSize(),
                        contentScale = ContentScale.Fit, backgroundColor = Color.Transparent,
                    )
                }
            }
            if (looping) {
                Row(
                    Modifier.fillMaxWidth().padding(top = 9.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    StillStep("上一张", previous = true) { step(-1) }
                    StillStep("下一张", previous = false) { step(1) }
                }
            }
        }
    }
}

@Composable
private fun RowScope.StillStep(label: String, previous: Boolean, onClick: () -> Unit) {
    TextButton(
        onClick = onClick,
        modifier = Modifier.weight(1f).heightIn(min = 48.dp)
            .background(ControlFill, ControlShape),
        shape = ControlShape,
        contentPadding = PaddingValues(horizontal = 8.dp),
    ) {
        if (previous) Glyph(R.drawable.vx_arrow, size = 16)
        Text(label, Modifier.padding(horizontal = 6.dp), color = TextColor, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
        if (!previous) Glyph(R.drawable.vx_chevron, size = 16)
    }
}
