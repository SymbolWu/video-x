package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.Section
import com.wuxinbo.videox.api.apis.CatalogApi.GenderListPeople
import com.wuxinbo.videox.ui.components.CinemaSheet
import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.components.SheetAction
import com.wuxinbo.videox.ui.components.SubtleLine
import com.wuxinbo.videox.ui.components.TextColor
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

data class FilmConditions(
    val favorite: Boolean? = null,
    val watched: Boolean? = null,
    val year: Int? = null,
    val rating: Int? = null,
    val episodesOnly: Boolean = false,
    val gender: GenderListPeople? = null,
) {
    val count: Int
        get() =
            listOf(favorite, watched, year, rating).count { it != null } +
                if (episodesOnly) 1 else 0

    companion object {
        fun forSection(section: Section) = FilmConditions(
            gender = GenderListPeople.FEMALE.takeIf { section == Section.PEOPLE }
        )
    }
}

fun librarySortOptions(section: Section) =
    if (section == Section.MEDIA)
        listOf("createdAt" to "添加时间", "year" to "发行年份", "rating" to "我的评分")
    else listOf("count" to "作品数量", "createdAt" to "添加时间")

@Composable
internal fun CinemaFilters(
    vm: LibraryViewModel,
    sortOnly: Boolean,
    contentLayer: GraphicsLayer?,
    close: () -> Unit,
) {
    val section = vm.section
    val sorts = librarySortOptions(section)
    val years = vm.facts?.years.orEmpty()
    val yearsScroll = rememberLazyListState(initialFirstVisibleItemIndex = years.indexOf(vm.extra.year).coerceAtLeast(0))
    val scope = rememberCoroutineScope()
    var filters by remember { mutableStateOf(vm.extra) }
    var order by remember { mutableStateOf(vm.sort) }
    var ascending by remember { mutableStateOf(vm.ascending) }
    var count by remember(filters) { mutableStateOf<Int?>(null) }
    LaunchedEffect(sortOnly, filters) {
        if (!sortOnly) {
            try {
                count = vm.preview(vm.category, filters)
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                // The list request still applies the draft when preview is unavailable.
            }
        }
    }

    CinemaSheet(if (sortOnly) "排序方式" else "筛选${section.label}", contentLayer, close = close) {
        Column(
            Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()).padding(vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (sortOnly) {
                Choices("排序依据", sorts.map { it.second }, sorts.indexOfFirst { it.first == order }) {
                    order = sorts[it].first
                }
                Choices("排列方向", listOf("降序 ↓", "升序 ↑"), if (ascending) 1 else 0) { ascending = it == 1 }
            } else {
                FilterChoices(section, filters, years, yearsScroll) { filters = it }
            }
        }
        HorizontalDivider(color = SubtleLine)
        Row(
            Modifier.fillMaxWidth().padding(top = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            SheetAction("重置") {
                if (sortOnly) {
                    order = sorts.first().first
                    ascending = false
                } else {
                    filters = FilmConditions.forSection(section)
                    if (section == Section.MEDIA) scope.launch { yearsScroll.scrollToItem(0) }
                }
            }
            Spacer(Modifier.weight(1f))
            val submitLabel = if (sortOnly) "确认" else count?.let { "查看 $it 个结果" } ?: "应用条件"
            SheetAction(submitLabel, primary = true) {
                vm.rules(vm.category, filters, order, ascending)
                close()
            }
        }
    }
}

@Composable
private fun FilterChoices(
    section: Section,
    filters: FilmConditions,
    years: List<Int>,
    yearsScroll: LazyListState,
    onChange: (FilmConditions) -> Unit,
) {
    when (section) {
        Section.MEDIA -> {
            val states = listOf(null, false, true)
            Choices("观看状态", listOf("全部", "未看", "已看"), states.indexOf(filters.watched)) {
                onChange(filters.copy(watched = states[it]))
            }
            Choices("喜欢状态", listOf("全部", "已喜欢", "未喜欢"), states.indexOf(filters.favorite)) {
                onChange(filters.copy(favorite = states[it]))
            }
            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                FilterHeading("发行年份")
                val selectedYear = filters.year
                val options = listOf("全部") + years.map(Int::toString)
                LazyRow(
                    state = yearsScroll,
                    modifier = Modifier.fillMaxWidth().selectableGroup(),
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                ) {
                    itemsIndexed(options, key = { _, label -> label }) { index, label ->
                        val year = years.getOrNull(index - 1)
                        FilterChoice(label, year == selectedYear) { onChange(filters.copy(year = year)) }
                    }
                }
            }
            Choices("我的评分", listOf("全部", "未评分") + (1..5).map { "${it} 星及以上" }, (filters.rating ?: -1) + 1) {
                onChange(filters.copy(rating = (it - 1).takeIf { n -> n >= 0 }))
            }
        }
        Section.PEOPLE -> {
            val favorites = listOf(true, false, null)
            Choices("收藏状态", listOf("已收藏", "未收藏", "全部"), favorites.indexOf(filters.favorite)) {
                onChange(filters.copy(favorite = favorites[it]))
            }
            val genders = listOf(GenderListPeople.FEMALE, GenderListPeople.MALE, null)
            Choices("演员性别", listOf("女演员", "男演员", "全部"), genders.indexOf(filters.gender)) {
                onChange(filters.copy(gender = genders[it]))
            }
        }
        else -> Unit
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Choices(title: String, list: List<String>, selected: Int, choose: (Int) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        FilterHeading(title)
        FlowRow(
            Modifier.fillMaxWidth().selectableGroup(),
            horizontalArrangement = Arrangement.spacedBy(5.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            list.forEachIndexed { index, label ->
                FilterChoice(label, index == selected) { choose(index) }
            }
        }
    }
}

@Composable
private fun FilterHeading(title: String) {
    Text(title, color = SecondaryText, fontSize = 12.sp, lineHeight = 17.sp, fontWeight = FontWeight.SemiBold)
}

@Composable
private fun FilterChoice(label: String, selected: Boolean, choose: () -> Unit) {
    Box(
        Modifier.minimumInteractiveComponentSize()
            .clip(CircleShape)
            .background(if (selected) CoralTint else Color.White.copy(alpha = .045f))
            .border(1.dp, if (selected) Pink.copy(alpha = .42f) else SubtleLine, CircleShape)
            .selectable(selected, role = Role.RadioButton, onClick = choose)
            .heightIn(min = 34.dp)
            .padding(horizontal = 10.dp, vertical = 4.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = if (selected) TextColor else SecondaryText, fontSize = 12.sp, lineHeight = 17.sp)
    }
}
