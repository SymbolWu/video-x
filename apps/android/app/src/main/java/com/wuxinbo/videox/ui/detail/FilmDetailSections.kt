package com.wuxinbo.videox.ui.detail

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Scope
import com.wuxinbo.videox.api.models.EditionInfo
import com.wuxinbo.videox.api.models.MediaDetail
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.CardFill
import com.wuxinbo.videox.ui.components.ControlFill
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Gold
import com.wuxinbo.videox.ui.components.Panel
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.components.SubtitleText
import com.wuxinbo.videox.ui.components.SubtleLine

@Composable
internal fun FilmSection(
    title: String,
    detail: String? = null,
    icon: Int? = null,
    action: @Composable () -> Unit = {},
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        HorizontalDivider(color = SubtleLine)
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            icon?.let { Glyph(it, size = 16) }
            Text(title, Modifier.weight(1f), fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            detail?.let { Text(it, fontSize = 11.sp, color = Dim) }
            action()
        }
        content()
    }
}

private fun EditionInfo.dimensions(): String? = width?.let { w -> height?.let { h -> "${w}×$h" } }

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun FilmBadges(film: MediaDetail, edition: EditionInfo?) {
    val chinese = "支持中文"
    val tags = listOfNotNull(
        edition?.height?.let { if (it == 2160) "4K UHD" else "${it}p" },
        edition?.dimensions(),
        edition?.videoCodec?.uppercase(),
        chinese.takeIf { film.supportsChinese == true },
    )
    if (tags.isEmpty()) return
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        val shape = RoundedCornerShape(6.dp)
        val subtitleColor = SubtitleText
        tags.forEach { tag ->
            val subtitle = tag == chinese
            Text(
                tag,
                Modifier.background(if (subtitle) subtitleColor.copy(alpha = .12f) else ControlFill, shape)
                    .border(1.dp, if (subtitle) subtitleColor.copy(alpha = .28f) else GlassLine, shape)
                    .padding(horizontal = 6.dp, vertical = 3.dp),
                color = if (subtitle) subtitleColor else SecondaryText,
                fontSize = 11.sp,
                lineHeight = 15.sp,
                letterSpacing = 0.sp,
            )
        }
    }
}

@Composable
internal fun FilmVersions(vm: LibraryViewModel, editions: List<EditionInfo>, edition: EditionInfo) {
    val shape = RoundedCornerShape(16.dp)
    val accent = Pink
    Column(
        Modifier.fillMaxWidth().clip(shape).background(Panel)
            .background(Brush.linearGradient(listOf(accent.copy(alpha = .11f), Color.Transparent)))
            .border(1.dp, GlassLine, shape).padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Glyph(R.drawable.vx_monitor, size = 16)
            Text("播放版本", Modifier.weight(1f), fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            Text("${editions.size} 个", color = Dim, fontSize = 11.sp)
        }
        Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            editions.forEach { version ->
                val selected = version.id == edition.id
                Row(
                    Modifier.fillMaxWidth().clip(ControlShape)
                        .background(if (selected) accent.copy(alpha = .11f) else CardFill)
                        .border(1.dp, if (selected) accent.copy(alpha = .37f) else SubtleLine, ControlShape)
                        .selectable(selected, enabled = !vm.busy, role = Role.RadioButton) { vm.chooseEdition(version.id) }
                        .heightIn(min = 48.dp).padding(horizontal = 9.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(9.dp),
                ) {
                    Box(
                        Modifier.size(14.dp).border(1.dp, if (selected) accent else GlassLine, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (selected) Box(Modifier.size(8.dp).background(accent, CircleShape))
                    }
                    Column(Modifier.weight(1f)) {
                        Text(version.name, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, lineHeight = 18.sp)
                        val spec = listOfNotNull(version.dimensions(), version.videoCodec?.uppercase()).joinToString(" · ")
                        if (spec.isNotEmpty()) Text(spec, color = Dim, fontSize = 11.sp, lineHeight = 15.sp)
                    }
                    if (selected) Glyph(R.drawable.vx_check, size = 15, color = accent)
                }
            }
        }
        if (edition.filename.isNotBlank()) {
            HorizontalDivider(color = SubtleLine)
            Text(edition.filename, color = Dim, fontFamily = FontFamily.Monospace, fontSize = 11.sp,
                lineHeight = 16.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
internal fun FilmCredits(vm: LibraryViewModel, film: MediaDetail) {
    if (film.actors.isEmpty()) return
    FilmSection("演员", "${film.actors.size} 位", icon = R.drawable.vx_users) {
        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            items(film.actors, key = { it.id }) { person ->
                Column(
                    Modifier.width(68.dp).clickable { vm.explore(Scope(person.fullName, actor = person.id)) },
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(5.dp),
                ) {
                    Art(vm, person.portraitId, null, Modifier.size(54.dp).clip(CircleShape).border(1.dp, GlassLine, CircleShape))
                    Text(person.fullName, color = SecondaryText, maxLines = 2, overflow = TextOverflow.Ellipsis,
                        fontSize = 11.sp, lineHeight = 15.sp, textAlign = TextAlign.Center)
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun FilmCollections(vm: LibraryViewModel, film: MediaDetail, openCollections: () -> Unit) {
    val folders = film.collections.orEmpty()
    FilmSection("在收藏夹里", icon = R.drawable.vx_bookmark, action = {
        TextButton(
            onClick = openCollections,
            modifier = Modifier.heightIn(min = 48.dp).semantics { contentDescription = "添加到收藏夹" },
            contentPadding = PaddingValues(horizontal = 7.dp),
        ) {
            Glyph(R.drawable.vx_plus, size = 12, color = Pink)
            Spacer(Modifier.width(4.dp))
            Text("加入", color = Pink, fontSize = 12.sp)
        }
    }) {
        if (folders.isEmpty()) {
            Text("还没有放进收藏夹", color = Dim, fontSize = 12.sp)
        } else {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                folders.forEach { folder ->
                    Text(
                        folder.name,
                        Modifier.clip(ControlShape).border(1.dp, SubtleLine, ControlShape)
                            .clickable(role = Role.Button) { vm.explore(Scope(folder.name, collection = folder.id)) }
                            .heightIn(min = 48.dp).padding(horizontal = 10.dp, vertical = 12.dp),
                        color = SecondaryText,
                        fontSize = 12.sp,
                    )
                }
            }
        }
    }
}

@Composable
internal fun FilmSeries(vm: LibraryViewModel, film: MediaDetail) {
    if (film.franchises.isEmpty()) return
    FilmSection("所属系列", icon = R.drawable.vx_layers) {
        film.franchises.forEach { series ->
            Row(
                Modifier.fillMaxWidth().clip(ControlShape)
                    .background(CardFill)
                    .border(1.dp, SubtleLine, ControlShape)
                    .clickable { vm.explore(Scope(series.name, series = series.id)) }.padding(8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Art(vm, series.coverId, null, Modifier.size(78.dp, 52.dp).clip(RoundedCornerShape(6.dp)))
                Column(Modifier.weight(1f)) {
                    Text(series.name, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                    Text("${series.workCount} 部作品", fontSize = 11.sp, color = Dim)
                }
                Glyph(R.drawable.vx_chevron, size = 15, color = Dim)
            }
        }
    }
}

@Composable
internal fun FilmFacts(vm: LibraryViewModel, film: MediaDetail) {
    FilmSection("资料", icon = R.drawable.vx_info) {
        val directors = film.directors.orEmpty().joinToString("、") { it.fullName }
        val facts = listOf(
            "导演" to directors,
            "分类" to film.categoryName,
            "入库" to film.createdAt.take(10).replace('-', '.'),
        )
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            facts.forEach { (name, value) ->
                if (value.isNotBlank()) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(name, color = Dim, fontSize = 12.sp)
                        Text(value, Modifier.weight(1f), color = SecondaryText, fontSize = 12.sp, textAlign = TextAlign.End)
                    }
                }
            }
        }
        Text("我的评分", color = SecondaryText, fontSize = 12.sp)
        Row {
            (1..5).forEach { star ->
                val selected = star <= (film.rating ?: 0)
                IconButton(
                    onClick = { vm.state(rating = if (film.rating == star) null else star) },
                    enabled = !vm.saving,
                    modifier = Modifier.size(48.dp),
                ) {
                    Glyph(if (selected) R.drawable.vx_star_filled else R.drawable.vx_star,
                        "$star 星", 20, if (selected) Gold else Dim)
                }
            }
        }
    }
}
