package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.ui.components.Bg
import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.LightAppearance
import com.wuxinbo.videox.ui.components.MutedText
import com.wuxinbo.videox.ui.components.Panel
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.components.SmallButton
import com.wuxinbo.videox.ui.components.SubtleLine
import com.wuxinbo.videox.ui.components.TextColor
import com.wuxinbo.videox.ui.components.backdropGlass

@Composable
internal fun BrowseHeaderSurface(
    contentLayer: GraphicsLayer?,
    topInset: Dp,
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier.fillMaxWidth().clipToBounds()
            .backdropGlass(
                contentLayer, Alignment.TopCenter,
                tint = Bg.copy(alpha = if (LightAppearance) .88f else .64f),
                fallbackTint = Bg,
            )
            .background(Brush.linearGradient(listOf(Color.White.copy(alpha = .075f), Color.White.copy(alpha = .018f))))
            // Covered content must not receive taps through the header.
            .pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent() } }
            .padding(top = topInset),
    ) {
        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp), content = content)
        HorizontalDivider(color = SubtleLine)
    }
}

@Composable
internal fun BrowseTitle(title: String, action: @Composable RowScope.() -> Unit = {}) {
    Row(Modifier.fillMaxWidth().heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, Modifier.weight(1f), fontSize = 20.sp, fontWeight = FontWeight.SemiBold,
            maxLines = 1, overflow = TextOverflow.Ellipsis)
        action()
    }
}

@Composable
internal fun ScopedHeader(vm: LibraryViewModel, onBack: () -> Unit) {
    val scope = vm.scope ?: return
    Row(Modifier.fillMaxWidth().heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) {
        SmallButton(R.drawable.vx_arrow, "返回", onBack)
        val title = vm.specialDetail?.record?.takeIf { it.id == scope.special }?.title ?: scope.name
        Text(title, Modifier.weight(1f), fontSize = 17.sp, fontWeight = FontWeight.SemiBold,
            maxLines = 1, overflow = TextOverflow.Ellipsis)
        vm.actorProfile?.takeIf { it.id == scope.actor }?.let { actor ->
            SmallButton(
                if (actor.isFavorite) R.drawable.vx_heart_filled else R.drawable.vx_heart,
                if (actor.isFavorite) "取消收藏演员" else "收藏演员",
                vm::toggleActorFavorite, if (actor.isFavorite) Pink else TextColor,
            )
        }
    }
}

@Composable
internal fun LibrarySearchTabs(vm: LibraryViewModel, search: Boolean, setSearch: (Boolean) -> Unit) {
    val label = if (vm.section == Section.PEOPLE) "搜索演员姓名" else "搜索${vm.section.label}名称"
    Box(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 8.dp)) {
        if (search) {
            LibrarySearchField(vm.query, vm::search, label) { setSearch(false) }
        } else {
            val keyword = vm.query.trim()
            val searchColor = if (keyword.isEmpty()) SecondaryText else Pink
            Row(Modifier.fillMaxWidth().heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) {
                Row(Modifier.selectableGroup()) {
                    listOf(Section.MEDIA, Section.PEOPLE, Section.SERIES, Section.SPECIALS).forEach { section ->
                        LibraryTab(section.label, section == vm.section) { vm.select(section) }
                    }
                }
                Spacer(Modifier.weight(1f))
                Row(
                    Modifier.sizeIn(minWidth = 48.dp, minHeight = 48.dp)
                        .clickable(role = Role.Button) { setSearch(true) }
                        .semantics {
                            contentDescription = label
                            if (keyword.isNotEmpty()) stateDescription = "当前关键词 $keyword"
                        }
                        .padding(horizontal = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.End),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Glyph(R.drawable.vx_search, size = 18, color = searchColor)
                    if (keyword.isNotEmpty()) {
                        Text(
                            keyword, Modifier.widthIn(max = 112.dp).clearAndSetSemantics {},
                            color = searchColor, fontSize = 12.sp, lineHeight = 16.sp,
                            maxLines = 1, overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}

@Composable
internal fun LibraryTab(label: String, selected: Boolean, count: Int? = null, onSelect: () -> Unit) {
    val accent = Pink
    Box(
        Modifier.heightIn(min = 48.dp)
            .selectable(selected, interactionSource = null, indication = null, role = Role.Tab) {
                if (!selected) onSelect()
            }
            .padding(end = 14.dp),
        contentAlignment = Alignment.CenterStart,
    ) {
        Row(
            Modifier.drawBehind {
                if (selected) {
                    val line = 2.dp.toPx()
                    val glow = 4.dp.toPx()
                    val top = size.height - line
                    drawRoundRect(
                        Brush.verticalGradient(
                            0f to Color.Transparent,
                            .5f to accent.copy(alpha = .30f),
                            1f to Color.Transparent,
                            startY = top - glow,
                            endY = size.height + glow,
                        ),
                        topLeft = Offset(0f, top - glow),
                        size = Size(size.width, line + glow * 2),
                        cornerRadius = CornerRadius(glow),
                    )
                    drawRoundRect(accent, Offset(0f, top), Size(size.width, line), CornerRadius(line / 2))
                }
            }.padding(bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                label, fontSize = 13.sp, lineHeight = 18.sp, maxLines = 1,
                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                color = if (selected) TextColor else MutedText,
            )
            count?.let {
                Text(
                    it.toString(), color = if (selected) accent else MutedText, fontSize = 10.sp,
                    lineHeight = 14.sp, fontFamily = FontFamily.Monospace, maxLines = 1,
                )
            }
        }
    }
}

@Composable
internal fun LibrarySearchField(
    query: String,
    search: (String) -> Unit,
    label: String,
    onDone: () -> Unit,
) {
    val focus = remember { FocusRequester() }
    val shape = RoundedCornerShape(12.dp)
    Row(
        Modifier.fillMaxWidth().heightIn(min = 48.dp)
            .background(if (LightAppearance) Panel else Color.White.copy(alpha = .055f), shape)
            .border(1.dp, if (LightAppearance) Pink else Pink.copy(alpha = .55f), shape)
            .padding(start = 11.dp, end = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Glyph(R.drawable.vx_search, null, 18, Pink)
        BasicTextField(
            value = query,
            onValueChange = search,
            modifier = Modifier.weight(1f).focusRequester(focus).semantics { contentDescription = label },
            singleLine = true,
            textStyle = TextStyle(color = TextColor, fontSize = 14.sp),
            cursorBrush = SolidColor(Pink),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            keyboardActions = KeyboardActions(onSearch = { onDone() }),
            decorationBox = { editor ->
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterStart) {
                    if (query.isEmpty()) Text(label, fontSize = 13.sp, color = Dim)
                    editor()
                }
            },
        )
        if (query.isNotEmpty()) {
            IconButton(onClick = { search("") }, modifier = Modifier.size(40.dp)) {
                Glyph(R.drawable.vx_close, "清除搜索关键词", 16, SecondaryText)
            }
        }
        Box(
            Modifier.size(48.dp, 48.dp).clickable(role = Role.Button, onClick = onDone),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                Modifier.fillMaxWidth().heightIn(min = 32.dp).background(CoralTint, RoundedCornerShape(7.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text("完成", fontSize = 12.sp, color = Pink)
            }
        }
    }
    LaunchedEffect(focus) { focus.requestFocus() }
}
