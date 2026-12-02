package com.wuxinbo.videox.ui.library

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.wuxinbo.videox.Scope
import java.util.UUID

private data class DetailRoute(val scope: Scope?, val filmId: UUID?, val depth: Int)

@Composable
internal fun rememberDetailMotion(scope: Scope?, filmId: UUID?, depth: Int): Modifier {
    val route = DetailRoute(scope, filmId, depth)
    var previous by remember { mutableStateOf(route) }
    val direction = remember(route) {
        when {
            route == previous -> 0
            route.depth != previous.depth -> route.depth.compareTo(previous.depth)
            route.filmId == null -> -1
            else -> 1
        }
    }
    val progress = remember(route) { Animatable(if (direction == 0) 1f else 0f) }
    LaunchedEffect(route) {
        previous = route
        if (direction != 0) progress.animateTo(1f, tween(220, easing = FastOutSlowInEasing))
    }
    val horizontalDirection = if (LocalLayoutDirection.current == LayoutDirection.Ltr) direction else -direction
    return Modifier.graphicsLayer {
        val remaining = 1f - progress.value
        translationX = horizontalDirection * 24.dp.toPx() * remaining
        alpha = 1f - .16f * remaining
    }
}
