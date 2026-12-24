package com.wuxinbo.videox.ui.detail

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.api.models.MediaDetail
import com.wuxinbo.videox.ui.library.partLabel
import com.wuxinbo.videox.ui.playback.playbackClock
import com.wuxinbo.videox.api.models.Media
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.Bg
import com.wuxinbo.videox.ui.components.Choice
import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Gold
import com.wuxinbo.videox.ui.components.MutedText
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.components.SmallButton
import com.wuxinbo.videox.ui.components.recordBackdrop

private val FilmInset = 16.dp

internal fun MediaDetail.displayStills() = stillIds.orEmpty().toList().ifEmpty { episodeStillIds.orEmpty() }

@Composable
internal fun FilmDetail(
    vm: LibraryViewModel,
    contentLayer: GraphicsLayer?,
    bottomPadding: Dp,
    onBack: () -> Unit,
    collections: () -> Unit,
) {
    val film = vm.detail ?: return
    val editions = film.editions.orEmpty()
    val episodes = film.episodes.orEmpty()
    val stills = film.displayStills()
    val edition = editions.firstOrNull { it.id == vm.chosenEdition }
        ?: editions.firstOrNull { it.isDefault }
        ?: editions.firstOrNull()
    Column(Modifier.fillMaxSize().recordBackdrop(contentLayer).verticalScroll(rememberScrollState())) {
        FilmHeading(vm, film, onBack)
        Column(
            Modifier.fillMaxWidth().padding(start = FilmInset, end = FilmInset, top = 12.dp, bottom = bottomPadding),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            film.special?.let { special ->
                val work = vm.parentWork
                val label = if (work != null) "返回作品 · ${work.title}" else "所属特辑 · ${special.title}"
                Choice(label, false, {
                    if (work != null || vm.scope?.special == special.id) onBack()
                    else vm.explore(com.wuxinbo.videox.Scope(special.title, special = special.id))
                }, Modifier.fillMaxWidth())
            }
            FilmActions(vm, film, collections)
            (vm.error ?: vm.playMessage)?.let { Text(it, color = Pink, fontSize = 12.sp, lineHeight = 18.sp) }
            FilmBadges(film, edition)
            film.summary?.takeIf { it.isNotBlank() }?.let {
                Text(it, color = SecondaryText, fontSize = 13.sp, lineHeight = 22.sp, letterSpacing = 0.sp)
            }
            if (edition != null) FilmVersions(vm, editions, edition)
            if (episodes.isNotEmpty()) {
                FilmSection("分集", "${episodes.size} 集") {
                    if (film.special != null) {
                        SpecialEpisodes(vm, episodes)
                    } else {
                        episodes.forEach { episode ->
                            Choice(episode.partLabel() + "　" + episode.title, false,
                                { vm.open(episode.id) }, Modifier.fillMaxWidth())
                        }
                    }
                }
            }
            if (stills.isNotEmpty()) {
                key(film.id) { FilmStills(vm, stills, FilmInset, contentLayer) }
            }
            FilmCredits(vm, film)
            FilmCollections(vm, film, collections)
            FilmSeries(vm, film)
            FilmFacts(vm, film)
        }
    }
}

@Composable
private fun FilmHeading(vm: LibraryViewModel, film: MediaDetail, onBack: () -> Unit) {
    val hero = film.backdropId ?: film.posterId
    val poster = film.posterId ?: film.backdropId
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val heroHeight = (maxWidth * .49f).coerceIn(160.dp, 202.dp)
        val posterWidth = (maxWidth * .22f).coerceIn(72.dp, 88.dp)
        val titleSize = (maxWidth.value * .063f).coerceIn(21f, 28f)
        Box(Modifier.fillMaxWidth().height(heroHeight)) {
            if (hero != null) {
                Art(vm, hero, null, Modifier.matchParentSize(), fallbackId = film.posterId)
                Box(Modifier.matchParentSize().background(Brush.verticalGradient(
                    0f to Bg.copy(alpha = .42f),
                    .42f to Color.Transparent,
                )))
            } else {
                Box(Modifier.matchParentSize().background(Brush.verticalGradient(listOf(CoralTint, Bg))))
            }
            Box(Modifier.matchParentSize().background(Brush.verticalGradient(
                .20f to Color.Transparent,
                .76f to Bg.copy(alpha = .74f),
                1f to Bg,
            )))
        }
        Row(
            Modifier.fillMaxWidth().padding(start = FilmInset, end = FilmInset, top = heroHeight - 62.dp),
            verticalAlignment = Alignment.Bottom,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            val shape = RoundedCornerShape(12.dp)
            Art(vm, poster, null, Modifier.width(posterWidth).aspectRatio(2f / 3)
                .clip(shape).border(1.dp, GlassLine, shape),
                fitWithBackdrop = film.posterId == null && film.backdropId != null)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(film.title, fontSize = titleSize.sp, lineHeight = (titleSize * 1.17f).sp,
                    letterSpacing = (-titleSize * .025f).sp, fontWeight = FontWeight.Bold)
                val plan = vm.playPlan?.takeIf { film.special != null && it.mediaId == film.id }
                val bits = listOfNotNull(
                    film.releaseYear?.toString(),
                    (film.durationMs ?: film.episodes?.takeIf { film.special != null && it.isNotEmpty() }
                        ?.sumOf { it.durationMs ?: 0L }?.takeIf { it > 0 })?.let(::filmRuntime),
                    film.categoryName.takeIf { it.isNotBlank() },
                    film.rating?.let { "★ $it" },
                    when {
                        film.special != null && !film.episodes.isNullOrEmpty() ->
                            "已看 ${film.episodes.count { it.specialSeen == true }}/${film.episodes.size}"
                        plan?.mode == "resume" -> "观看中"
                        plan?.completed == true -> "已看完"
                        film.watchedAt != null -> "已看"
                        film.specialSeen == true -> "已看完"
                        film.resumeMs != null && film.special != null -> "观看中"
                        else -> "未看"
                    },
                )
                Text(buildAnnotatedString {
                    bits.forEachIndexed { index, bit ->
                        if (index != 0) withStyle(SpanStyle(color = MutedText)) { append("  ·  ") }
                        withStyle(SpanStyle(color = if (bit.startsWith("★")) Gold else SecondaryText)) { append(bit) }
                    }
                }, fontSize = 11.sp, lineHeight = 17.sp, letterSpacing = 0.sp)
            }
        }
        Box(
            Modifier.padding(start = FilmInset, top = 4.dp).clip(CircleShape)
                .background(Bg.copy(alpha = .62f)).border(1.dp, GlassLine, CircleShape),
        ) {
            SmallButton(R.drawable.vx_arrow, "返回", onBack)
        }
    }
}

private fun filmRuntime(milliseconds: Long): String {
    if (milliseconds < 60_000) return com.wuxinbo.videox.ui.components.durationLabel(milliseconds)
    val minutes = milliseconds / 60_000
    return if (minutes < 60) "$minutes 分钟" else "${minutes / 60} 小时 ${minutes % 60} 分"
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun SpecialEpisodes(vm: LibraryViewModel, episodes: List<Media>) {
    val match = rememberSaveable { vm.matchingEpisode?.toString().orEmpty() }
    val located = rememberSaveable { mutableStateOf(false) }
    episodes.forEach { episode ->
        val selected = episode.id.toString() == match
        val target = remember { BringIntoViewRequester() }
        val state = episode.resumeMs?.let { "看到 " + playbackClock(it) }
            ?: if (episode.specialSeen == true) "已看" else "未看"
        Row(Modifier.fillMaxWidth().bringIntoViewRequester(target),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Choice("${episode.partLabel()} · $state\n${episode.title}", selected,
                { vm.open(episode.id) }, Modifier.weight(1f))
            SmallButton(R.drawable.vx_play, "播放" + episode.partLabel(), { vm.open(episode.id, play = true) })
        }
        if (selected && !located.value) LaunchedEffect(episode.id) {
            target.bringIntoView()
            located.value = true
        }
    }
}
