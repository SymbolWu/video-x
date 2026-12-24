package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.api.models.Media
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Gold
import com.wuxinbo.videox.ui.components.MediaAccent
import com.wuxinbo.videox.ui.components.MediaShade
import com.wuxinbo.videox.ui.components.SubtleLine
import com.wuxinbo.videox.ui.components.TextColor

internal const val FilmGridColumns = 2
internal const val FilmCoverRatio = 3f / 2f

@Composable
internal fun FilmCard(
    vm: LibraryViewModel,
    film: Media,
    modifier: Modifier,
    showDetails: Boolean = true,
) {
    Column(modifier.browseLink(film.id) { vm.open(film.id) }) {
        FilmCover(vm, film) {
            FilmCoverBadges(film, Modifier.align(Alignment.BottomEnd).padding(6.dp))
            Box(
                Modifier.align(Alignment.BottomStart).padding(6.dp).size(22.dp).clip(CircleShape)
                    .background(MediaShade.copy(alpha = .55f))
                    .border(1.dp, Color.White.copy(alpha = .18f), CircleShape)
                    .toggleable(film.isFavorite, role = Role.Checkbox) { vm.like(film) }
                    .semantics { contentDescription = "喜欢" },
                contentAlignment = Alignment.Center,
            ) {
                Glyph(R.drawable.vx_nav_collections, size = 12, color = if (film.isFavorite) MediaAccent else Color.White)
            }
        }
        Text(
            film.title, Modifier.padding(top = 7.dp),
            fontSize = 11.5.sp, lineHeight = 15.5.sp, color = TextColor,
            maxLines = 1, overflow = TextOverflow.Ellipsis,
        )
        Row(Modifier.padding(top = 3.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(
                listOfNotNull(film.releaseYear?.toString(), film.categoryName, "已看".takeIf { film.watchedAt != null })
                    .joinToString(" · "),
                Modifier.weight(1f), fontSize = 9.5.sp, lineHeight = 15.2.sp, color = Dim,
                maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
            if (showDetails) film.rating?.let {
                Text("★ $it", Modifier.padding(start = 4.dp), fontSize = 10.sp, color = Gold)
            }
        }
    }
}

@Composable
internal fun FilmCover(
    vm: LibraryViewModel,
    film: Media,
    playable: Media = film,
    actions: @Composable BoxScope.() -> Unit,
) {
    val shape = RoundedCornerShape(10.dp)
    Box(Modifier.fillMaxWidth().aspectRatio(FilmCoverRatio).clip(shape).border(1.dp, SubtleLine, shape)) {
        Art(
            vm, film.backdropId ?: film.posterId, film.title, Modifier.matchParentSize(),
            fallbackId = film.posterId ?: playable.backdropId ?: playable.posterId,
        )
        val position = playable.resumeMs ?: 0L
        val duration = playable.durationMs ?: 0L
        if (position > 0 && duration > 0) {
            FilmProgress(
                (position.toFloat() / duration).coerceIn(0f, 1f), 2.5.dp,
                Modifier.align(Alignment.BottomStart),
            )
        }
        actions()
    }
}

@Composable
internal fun FilmCoverBadges(film: Media, modifier: Modifier = Modifier) {
    FilmCoverBadges(film.defaultEditionHeight, film.supportsChinese == true, modifier)
}

@Composable
internal fun FilmCoverBadges(height: Int?, hasChinese: Boolean, modifier: Modifier = Modifier) {
    if (height == null && !hasChinese) return

    Row(modifier, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        height?.let { FilmCoverBadge("${it}p") }
        if (hasChinese) FilmCoverBadge("中文字幕")
    }
}

@Composable
internal fun FilmProgress(
    progress: Float,
    height: Dp,
    modifier: Modifier = Modifier,
    brushed: Boolean = false,
) {
    val accent = MediaAccent
    Box(
        modifier.fillMaxWidth().height(height).clip(CircleShape)
            .background(if (brushed) Color.White.copy(alpha = .14f) else Color.Black.copy(alpha = .5f)),
    ) {
        val track = Modifier.fillMaxWidth(progress).fillMaxHeight().clip(CircleShape)
        Spacer(
            if (brushed) track.background(Brush.horizontalGradient(listOf(
                lerp(accent, Color.Black, .24f), accent, lerp(accent, Color.White, .24f),
            ))) else track.background(accent),
        )
    }
}

@Composable
private fun FilmCoverBadge(text: String) {
    Text(
        text,
        Modifier.background(Color.Black.copy(alpha = .72f), RoundedCornerShape(4.dp))
            .padding(horizontal = 4.dp, vertical = 1.dp),
        fontSize = 9.sp,
        lineHeight = 13.sp,
        color = Color.White,
        maxLines = 1,
    )
}
