package com.wuxinbo.videox.ui.detail

import com.wuxinbo.videox.ui.components.cinemaPanel
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.Scope
import com.wuxinbo.videox.api.models.MediaDetail
import com.wuxinbo.videox.ui.components.AccentInk
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.Glass
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Bg
import com.wuxinbo.videox.ui.components.Chip
import com.wuxinbo.videox.ui.components.Choice
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Gold
import com.wuxinbo.videox.ui.playback.EditionSheet
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SmallButton
import com.wuxinbo.videox.ui.components.durationLabel
import com.wuxinbo.videox.ui.playback.playbackClock

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun FilmDetail(vm: LibraryViewModel, collections: () -> Unit) {
    val film = vm.detail ?: return
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        FilmHeading(vm, film)
        Column(
            Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            PlaybackActions(vm, film)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TextButton(onClick = { vm.state(favorite = !film.isFavorite) }, enabled = !vm.saving) {
                    Glyph(if (film.isFavorite) R.drawable.vx_heart_filled else R.drawable.vx_heart, size = 15,
                        color = if (film.isFavorite) Pink else Dim)
                    Spacer(Modifier.width(5.dp))
                    Text(if (film.isFavorite) "已喜欢" else "喜欢")
                }
                TextButton(onClick = collections) { Text("加入收藏夹") }
                TextButton(onClick = { vm.state(watched = film.watchedAt == null) }, enabled = !vm.saving) {
                    Text(if (film.watchedAt == null) "标记已看" else "✓ 已看过")
                }
            }
            val edition = film.editions.orEmpty().firstOrNull { it.id == vm.chosenEdition }
                ?: film.editions.orEmpty().firstOrNull()
            val tags = listOfNotNull(
                edition?.height?.let { if (it == 2160) "4K UHD" else "${it}p" },
                edition?.width?.let { width -> edition.height?.let { height -> "${width}×${height}" } },
                edition?.videoCodec?.uppercase(),
                "支持中文".takeIf { film.supportsChinese == true },
            )
            if (tags.isNotEmpty()) FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)) {
                tags.forEach { Text(it, Modifier.background(Chip, ControlShape).padding(horizontal = 8.dp, vertical = 4.dp),
                    color = Dim, fontSize = 11.sp) }
            }
            film.summary?.takeIf { it.isNotBlank() }?.let { Text(it, color = Dim, style = MaterialTheme.typography.bodyMedium) }
            if (edition != null) {
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Glass)
                    .border(1.dp, GlassLine, RoundedCornerShape(16.dp)).padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("播放版本", style = MaterialTheme.typography.titleSmall)
                    film.editions.orEmpty().forEach { version ->
                        val selected = version.id == edition.id
                        Row(Modifier.fillMaxWidth().clip(ControlShape)
                            .background(if (selected) Pink.copy(alpha = .12f) else Color.Transparent)
                            .clickable(enabled = !vm.busy) { vm.chooseEdition(version.id) }.heightIn(min = 48.dp).padding(horizontal = 8.dp),
                            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            RadioButton(selected, onClick = null)
                            Column(Modifier.weight(1f)) {
                                Text(version.name, style = MaterialTheme.typography.bodyMedium)
                                val spec = listOfNotNull(version.width?.let { w -> version.height?.let { h -> "${w}×${h}" } },
                                    version.videoCodec?.uppercase()).joinToString(" · ")
                                if (spec.isNotEmpty()) Text(spec, fontSize = 11.sp, color = Dim)
                            }
                            if (selected) Glyph(R.drawable.vx_check, "已选版本", 15, Pink)
                        }
                    }
                    edition.filename.takeIf { it.isNotBlank() }?.let {
                        HorizontalDivider(color = GlassLine)
                        Text(it, color = Dim, fontSize = 11.sp)
                    }
                }
            }
            (vm.error ?: vm.playMessage)?.let { Text(it, color = Pink) }
            film.episodes.orEmpty().forEach { episode ->
                Choice(
                    "第 ${episode.episodeNumber} 集　${episode.title}",
                    false,
                    { vm.open(episode.id) },
                    Modifier.fillMaxWidth(),
                )
            }
            key(film.id) { FilmStills(vm, film.stillIds.orEmpty().toList()) }
            FilmCredits(vm, film)
            HorizontalDivider(color = GlassLine)
            Text("我的评分", style = MaterialTheme.typography.labelMedium, color = Dim)
            Row {
                (1..5).forEach { star ->
                    IconButton(
                        onClick = { vm.state(rating = if (film.rating == star) null else star) }
                    ) {
                        val selected = star <= (film.rating ?: 0)
                        Glyph(
                            if (selected) R.drawable.vx_star_filled else R.drawable.vx_star,
                            "$star 星",
                            22,
                            if (selected) Gold else Dim,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun FilmHeading(vm: LibraryViewModel, film: MediaDetail) {
    val image = film.backdropId ?: film.posterId
    val poster = film.posterId ?: film.backdropId
    Box(Modifier.fillMaxWidth()) {
        if (image != null) {
            Art(vm, image, null, Modifier.fillMaxWidth().height(200.dp))
            Box(Modifier.fillMaxWidth().height(200.dp).background(
                Brush.verticalGradient(listOf(Color.Black.copy(alpha = .35f), Color.Transparent, Bg))
            ))
        }
        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)) {
            Box(Modifier.clip(CircleShape).background(Glass)) {
                SmallButton(R.drawable.vx_arrow, "返回片库", vm::dismiss)
            }
            Spacer(Modifier.height(if (image == null) 8.dp else 58.dp))
            Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                if (poster != null) Art(vm, poster, null, Modifier.width(90.dp).aspectRatio(2f / 3)
                    .clip(RoundedCornerShape(11.dp)).border(1.dp, GlassLine, RoundedCornerShape(11.dp)))
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(film.title, fontSize = 23.sp, fontWeight = FontWeight.SemiBold)
                    Text(listOfNotNull(film.releaseYear?.toString(), film.durationMs?.let(::durationLabel), film.categoryName,
                        film.rating?.let { "★ $it" }, if (film.watchedAt != null) "已看" else "未看").joinToString(" · "),
                        color = Dim, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
    }
}

@Composable
private fun PlaybackActions(vm: LibraryViewModel, film: MediaDetail) {
    val episode = film.episodes?.firstOrNull()
    val bound = (film.linkedFileCount ?: 0) > 0
    val plan = vm.playPlan
    val label =
        when {
            episode != null -> "播放第 ${episode.episodeNumber} 集"
            !bound -> "尚未关联视频"
            plan?.mode == "resume" -> "继续播放 · ${playbackClock(plan.positionMs)}"
            plan?.completed == true -> "重新播放"
            else -> "播放影片"
        }
    Row(
        Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Button(
            onClick = { if (episode != null) vm.open(episode.id) else vm.startPlayer() },
            enabled = (episode != null || bound) && !vm.busy,
            modifier = Modifier.weight(1f).heightIn(min = 48.dp),
            shape = ControlShape,
        ) {
            Glyph(
                R.drawable.vx_play,
                null,
                16,
                if ((episode != null || bound) && !vm.busy) AccentInk else Dim,
            )
            Spacer(Modifier.width(6.dp))
            Text(label)
        }
        if (episode == null && bound && (plan?.mode == "resume" || vm.playMessage != null)) {
            TextButton(onClick = { vm.startPlayer(true) }, enabled = !vm.busy) { Text("从头播放") }
        }
    }
}

@Composable
private fun FilmCredits(vm: LibraryViewModel, film: MediaDetail) {
    if (film.actors.isNotEmpty()) {
        Text("主要演员", style = MaterialTheme.typography.titleMedium)
        LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            items(film.actors, key = { it.id }) { person ->
                Column(
                    Modifier.width(72.dp).clickable {
                        vm.explore(Scope(person.fullName, actor = person.id))
                    },
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Art(
                        vm,
                        person.portraitId,
                        person.fullName,
                        Modifier.size(54.dp).clip(CircleShape),
                    )
                    Text(
                        person.fullName,
                        Modifier.padding(top = 4.dp),
                        color = Dim,
                        maxLines = 2,
                        fontSize = 12.sp,
                    )
                }
            }
        }
    }
    if (film.franchises.isNotEmpty()) {
        Text("所属系列", style = MaterialTheme.typography.titleMedium)
        film.franchises.forEach { series ->
            ListItem(
                headlineContent = { Text(series.name) },
                supportingContent = { Text("${series.workCount} 部作品") },
                leadingContent = { Art(vm, series.coverId, series.name, Modifier.size(52.dp)) },
                modifier = Modifier.clickable { vm.explore(Scope(series.name, series = series.id)) },
            )
        }
    }
}
