package com.wuxinbo.videox.ui.playback

import android.content.pm.ActivityInfo
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.Glass
import kotlin.math.roundToLong
import kotlinx.coroutines.delay

@Composable
internal fun ImmersivePlaybackWindow() {
    val activity = LocalContext.current.activity()
    val window = (LocalView.current.parent as? DialogWindowProvider)?.window
    DisposableEffect(activity, window) {
        val orientation = activity?.requestedOrientation
        val windows = listOfNotNull(activity?.window, window).distinct()
        val bars = windows.map { WindowCompat.getInsetsController(it, it.decorView) }
        val previous = bars.map { it.systemBarsBehavior }
        activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        bars.forEach {
            it.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            it.hide(WindowInsetsCompat.Type.systemBars())
        }
        onDispose {
            if (orientation != null) activity?.requestedOrientation = orientation
            bars.forEachIndexed { index, controller ->
                controller.systemBarsBehavior = previous[index]
                controller.show(WindowInsetsCompat.Type.systemBars())
            }
        }
    }
}

@androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
@Composable
internal fun FullscreenPlayer(
    player: ExoPlayer,
    title: String,
    aligned: Boolean,
    message: String?,
    version: String?,
    onVersion: () -> Unit,
    onExit: () -> Unit,
) {
    var controls by remember { mutableStateOf(true) }
    var pulse by remember { mutableIntStateOf(0) }
    var playing by remember { mutableStateOf(player.isPlaying) }
    var position by remember { mutableLongStateOf(player.currentPosition) }
    var duration by remember { mutableLongStateOf(0L) }
    var preview by remember { mutableStateOf<Long?>(null) }
    var speedBoost by remember { mutableStateOf(false) }

    fun reveal() { controls = true; pulse++ }
    fun seek(to: Long) {
        if (aligned && duration > 0) player.seekTo(to.coerceIn(0, duration))
        reveal()
    }

    DisposableEffect(player) {
        val observer = object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                playing = isPlaying
                if (!isPlaying) reveal()
            }
        }
        player.addListener(observer)
        onDispose { player.removeListener(observer) }
    }
    LaunchedEffect(player) {
        while (true) {
            position = player.currentPosition.coerceAtLeast(0)
            duration = player.duration.coerceAtLeast(0)
            delay(220)
        }
    }
    LaunchedEffect(controls, pulse, preview, speedBoost, playing, message) {
        if (controls && playing && preview == null && !speedBoost && message == null) {
            delay(3000)
            controls = false
        }
    }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        AndroidView(
            factory = { context ->
                PlayerView(context).apply {
                    this.player = player
                    useController = false
                }
            },
            modifier = Modifier.matchParentSize(),
        )
        Box(
            Modifier.matchParentSize()
                .pointerInput(player, aligned) {
                    detectTapGestures(
                        onTap = { if (controls && playing) controls = false else reveal() },
                        onDoubleTap = { tap ->
                            when {
                                tap.x < size.width / 3f -> seek(player.currentPosition - 10000)
                                tap.x > size.width * 2 / 3f -> seek(player.currentPosition + 10000)
                                else -> reveal()
                            }
                        },
                        onLongPress = if (aligned) {{ speedBoost = true }} else null,
                        onPress = {
                            try { tryAwaitRelease() } finally { speedBoost = false }
                        },
                    )
                }
                .pointerInput(player, aligned) {
                    var initial = 0L
                    var offset = 0f
                    detectHorizontalDragGestures(
                        onDragStart = {
                            initial = player.currentPosition
                            offset = 0f
                            reveal()
                        },
                        onDragCancel = { preview = null },
                        onDragEnd = {
                            preview?.let(::seek)
                            preview = null
                        },
                        onHorizontalDrag = { _, delta ->
                            if (aligned && duration > 0 && size.width > 0) {
                                offset += delta
                                preview = (initial + (offset / size.width * duration * .85f).roundToLong())
                                    .coerceIn(0, duration)
                            }
                        },
                    )
                },
        )
        DisposableEffect(speedBoost, player) {
            val speed = player.playbackParameters.speed
            if (speedBoost) player.setPlaybackSpeed(2f)
            onDispose { if (speedBoost) player.setPlaybackSpeed(speed) }
        }
        if (controls || !aligned || message != null) {
            Row(
                Modifier.align(Alignment.TopCenter).fillMaxWidth().background(Glass)
                    .windowInsetsPadding(WindowInsets.displayCutout)
                    .padding(horizontal = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                TextButton(onClick = onExit) { Text("退出播放") }
                Text(
                    title, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium,
                    maxLines = 1, overflow = TextOverflow.Ellipsis,
                )
                if (version != null)
                    TextButton(onClick = onVersion) {
                        Text("版本 · $version", maxLines = 1, overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.widthIn(max = 155.dp))
                    }
            }
            if (aligned) {
                Column(
                    Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                        .background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .84f))))
                        .windowInsetsPadding(WindowInsets.displayCutout)
                        .padding(horizontal = 24.dp, vertical = 7.dp),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        TextButton(onClick = { seek(position - 10000) }) { Text("−10 秒") }
                        TextButton(onClick = { if (player.isPlaying) player.pause() else player.play(); reveal() }) {
                            Text(if (playing) "暂停" else "播放")
                        }
                        TextButton(onClick = { seek(position + 10000) }) { Text("+10 秒") }
                        Spacer(Modifier.weight(1f))
                        Text(playbackClock(preview ?: position) + " / " + playbackClock(duration))
                    }
                    Slider(
                        value = if (duration > 0) ((preview ?: position).toFloat() / duration).coerceIn(0f, 1f) else 0f,
                        onValueChange = { preview = (it * duration).roundToLong() },
                        onValueChangeFinished = { preview?.let(::seek); preview = null },
                        enabled = duration > 0,
                        modifier = Modifier.fillMaxWidth().height(34.dp),
                    )
                }
            }
        }
        if (message != null || speedBoost || preview != null || !aligned) {
            Text(
                message ?: when {
                    speedBoost -> "2× 倍速"
                    preview != null -> playbackClock(preview ?: 0)
                    else -> "正在准备播放…"
                },
                Modifier.align(Alignment.Center).background(Glass, ControlShape).padding(14.dp),
                color = Color.White,
            )
        }
    }
}
