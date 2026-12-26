package com.wuxinbo.videox.ui.playback

import android.content.pm.ActivityInfo
import android.os.Build
import android.view.ViewTreeObserver
import android.view.WindowManager
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import kotlin.math.roundToLong
import kotlinx.coroutines.delay

@Composable
internal fun ImmersivePlaybackWindow() {
    val activity = LocalContext.current.activity() ?: return
    DisposableEffect(activity) {
        val window = activity.window
        val decor = window.decorView
        val controller = WindowCompat.getInsetsController(window, decor)
        val orientation = activity.requestedOrientation
        val previousBehavior = controller.systemBarsBehavior
        val previousInsets = ViewCompat.getRootWindowInsets(decor)
        val status = WindowInsetsCompat.Type.statusBars()
        val navigation = WindowInsetsCompat.Type.navigationBars()
        val keepScreenOn = window.attributes.flags and WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON != 0
        val previousCutoutMode = if (Build.VERSION.SDK_INT >= 28) window.attributes.layoutInDisplayCutoutMode else null
        if (Build.VERSION.SDK_INT >= 28) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = if (Build.VERSION.SDK_INT >= 30)
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                else WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(status or navigation)
        val focusListener = ViewTreeObserver.OnWindowFocusChangeListener { focused ->
            if (focused) controller.hide(status or navigation)
        }
        decor.viewTreeObserver.addOnWindowFocusChangeListener(focusListener)

        onDispose {
            decor.viewTreeObserver.removeOnWindowFocusChangeListener(focusListener)
            if (!keepScreenOn) window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            if (Build.VERSION.SDK_INT >= 28 && previousCutoutMode != null) {
                window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = previousCutoutMode }
            }
            activity.requestedOrientation = orientation
            controller.systemBarsBehavior = previousBehavior
            if (previousInsets?.isVisible(status) != false) controller.show(status)
            if (previousInsets?.isVisible(navigation) != false) controller.show(navigation)
        }
    }
}

internal const val PlaybackSeekStepMs = 10_000L

@androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
@Composable
internal fun FullscreenPlayer(
    player: ExoPlayer,
    subtitles: SubtitleState?,
    aligned: Boolean,
    message: String?,
    version: String?,
    onVersion: () -> Unit,
    onExit: () -> Unit,
) {
    var controls by remember { mutableStateOf(true) }
    var pulse by remember { mutableIntStateOf(0) }
    var playing by remember { mutableStateOf(player.isPlaying) }
    var buffering by remember { mutableStateOf(false) }
    var position by remember { mutableLongStateOf(player.currentPosition) }
    var duration by remember { mutableLongStateOf(0L) }
    var preview by remember { mutableStateOf<Long?>(null) }
    var speedBoost by remember { mutableStateOf(false) }

    fun reveal() {
        controls = true
        pulse++
    }

    fun seek(to: Long) {
        if (aligned && duration > 0) {
            val target = to.coerceIn(0, duration)
            player.seekTo(target)
            position = target
        }
        reveal()
    }

    DisposableEffect(player) {
        val observer = object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                playing = isPlaying
                if (!isPlaying) reveal()
            }

            override fun onPlaybackStateChanged(state: Int) {
                buffering = state == Player.STATE_BUFFERING
            }
        }
        buffering = player.playbackState == Player.STATE_BUFFERING
        player.addListener(observer)
        onDispose { player.removeListener(observer) }
    }
    LaunchedEffect(player) {
        while (true) {
            position = player.currentPosition.coerceAtLeast(0)
            duration = player.duration.coerceAtLeast(0)
            delay(200)
        }
    }
    LaunchedEffect(controls, pulse, preview, speedBoost, aligned, message) {
        if (controls && aligned && preview == null && !speedBoost && message == null) {
            delay(3000)
            controls = false
        }
    }
    DisposableEffect(speedBoost, player) {
        val previousSpeed = player.playbackParameters.speed
        if (speedBoost) player.setPlaybackSpeed(2f)
        onDispose { if (speedBoost) player.setPlaybackSpeed(previousSpeed) }
    }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        AndroidView(
            factory = { context ->
                PlayerView(context).apply {
                    this.player = player
                    useController = false
                    resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                }
            },
            modifier = Modifier.matchParentSize(),
            update = { view ->
                view.subtitleView?.visibility = if (subtitles?.timeline != null) android.view.View.INVISIBLE else android.view.View.VISIBLE
            },
            onRelease = { it.player = null },
        )
        Box(
            Modifier.matchParentSize()
                .pointerInput(player, aligned) {
                    detectTapGestures(
                        onTap = { reveal() },
                        onDoubleTap = { tap ->
                            when {
                                tap.x < size.width / 3f -> seek(player.currentPosition - PlaybackSeekStepMs)
                                tap.x > size.width * 2 / 3f -> seek(player.currentPosition + PlaybackSeekStepMs)
                                else -> reveal()
                            }
                        },
                        onLongPress = if (aligned) {
                            {
                                speedBoost = true
                                reveal()
                            }
                        } else null,
                        onPress = {
                            try {
                                tryAwaitRelease()
                            } finally {
                                speedBoost = false
                            }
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

        if (subtitles != null && aligned && message == null) {
            SubtitleOverlay(player, subtitles, controls, Modifier.align(Alignment.BottomCenter))
        }
        AnimatedVisibility(
            visible = controls || !aligned || message != null,
            modifier = Modifier.matchParentSize(),
            enter = fadeIn(),
            exit = fadeOut(),
        ) {
            PlaybackControls(
                playing = playing,
                canControl = aligned && message == null,
                elapsed = preview ?: position,
                duration = duration,
                version = version,
                onSubtitles = subtitles?.let { { it.open = true } },
                onVersion = onVersion,
                onExit = onExit,
                onTogglePlay = {
                    if (player.playWhenReady) player.pause() else player.play()
                    reveal()
                },
                onSeekBy = { seek(player.currentPosition + it) },
                onScrub = { preview = (it * duration).roundToLong() },
                onScrubEnd = {
                    preview?.let(::seek)
                    preview = null
                },
            )
        }

        AnimatedVisibility(
            visible = message != null || buffering || !aligned || preview != null || speedBoost,
            modifier = Modifier.align(Alignment.Center),
            enter = fadeIn(),
            exit = fadeOut(),
        ) {
            val status = message ?: when {
                speedBoost -> "2× 倍速"
                preview != null -> playbackClock(preview ?: 0)
                else -> null
            }
            if (status != null) {
                Text(status, Modifier.background(Color.Black.copy(alpha = .6f), RoundedCornerShape(12.dp)).padding(12.dp),
                    color = Color.White)
            } else if (buffering || !aligned) {
                CircularProgressIndicator(Modifier.size(30.dp), strokeWidth = 2.dp, color = Color.White)
            }
        }
    }
}
