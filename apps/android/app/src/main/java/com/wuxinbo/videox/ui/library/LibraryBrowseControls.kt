package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.DiscoveryPage
import com.wuxinbo.videox.LibraryDestination
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.ui.components.CardFill
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.MutedText
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.components.SubtleLine
import com.wuxinbo.videox.ui.components.TextColor

@Composable
internal fun LibraryBrowseControls(
    vm: LibraryViewModel,
    openSheet: (String) -> Unit,
) {
    if (vm.scope == null) {
        Row(
            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).selectableGroup(),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            CategoryPill("全部", vm.category == null) { vm.rules(null, vm.extra, vm.sort, vm.ascending) }
            vm.categories.filter { it.isVisible }.forEach { category ->
                CategoryPill(category.name, vm.category == category.id) {
                    vm.rules(category.id, vm.extra, vm.sort, vm.ascending)
                }
            }
        }
    }
    Row(
        Modifier.fillMaxWidth().heightIn(min = 38.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        val noun = when {
            vm.nav == LibraryDestination.LIBRARY && vm.scope == null -> "个结果"
            vm.section == Section.MEDIA -> "部影片"
            vm.section == Section.PEOPLE -> "位演员"
            else -> "个系列"
        }
        Text(
            "${vm.total} $noun", Modifier.weight(1f),
            fontSize = 10.sp, lineHeight = 14.sp, fontFamily = FontFamily.Monospace, color = MutedText,
            maxLines = 1, overflow = TextOverflow.Ellipsis,
        )

        if (vm.nav == LibraryDestination.LIBRARY && vm.scope == null && vm.section == Section.MEDIA) {
            BrowseAction(R.drawable.vx_discover, "随便看看") { vm.enterDiscovery(DiscoveryPage.RANDOM) }
        }
        val sortLabel = librarySortOptions(vm.section).firstOrNull { it.first == vm.sort }?.second.orEmpty()
        BrowseAction(R.drawable.vx_sort, "$sortLabel ${if (vm.ascending) "↑" else "↓"}") { openSheet("sort") }
        if (vm.section != Section.SERIES && vm.section != Section.SPECIALS) {
            val filterCount = vm.extra.count
            BrowseAction(R.drawable.vx_filter, if (filterCount > 0) "筛选 $filterCount" else "筛选") { openSheet("filters") }
        }
    }
}

@Composable
internal fun CategoryPill(label: String, selected: Boolean, onSelect: () -> Unit) {
    val accent = Pink
    Box(
        Modifier.heightIn(min = 30.dp).clip(CircleShape)
            .selectable(selected, role = Role.RadioButton, onClick = onSelect),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            Modifier.heightIn(min = 24.dp)
                .then(
                    if (selected) Modifier.background(
                        Brush.verticalGradient(listOf(accent.copy(alpha = .24f), accent.copy(alpha = .14f))),
                        CircleShape,
                    ) else Modifier.background(CardFill, CircleShape),
                )
                .border(1.dp, if (selected) accent.copy(alpha = .45f) else SubtleLine, CircleShape)
                .padding(horizontal = 10.dp, vertical = 2.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                label, fontSize = 10.5.sp, lineHeight = 15.sp,
                color = if (selected) TextColor else SecondaryText, maxLines = 1,
            )
        }
    }
}

@Composable
private fun BrowseAction(icon: Int, label: String, onClick: () -> Unit) {
    Row(
        Modifier.heightIn(min = 38.dp).browseLink(icon, open = onClick),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Glyph(icon, size = 13, color = SecondaryText)
        Text(label, fontSize = 10.5.sp, lineHeight = 15.sp, color = SecondaryText, maxLines = 1)
    }
}
