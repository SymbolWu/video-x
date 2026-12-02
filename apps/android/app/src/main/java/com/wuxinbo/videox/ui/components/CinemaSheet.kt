package com.wuxinbo.videox.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import com.wuxinbo.videox.R
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun CinemaSheet(
    title: String,
    contentLayer: GraphicsLayer?,
    dismissEnabled: Boolean = true,
    close: () -> Unit,
    subtitle: String? = null,
    leading: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val canDismiss by rememberUpdatedState(dismissEnabled)
    val scope = rememberCoroutineScope()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true) {
        it != SheetValue.Hidden || canDismiss
    }
    val shape = RoundedCornerShape(26.dp)
    val inset = 8.dp
    val bottomInset = WindowInsets.safeDrawing.asPaddingValues().calculateBottomPadding()
    ModalBottomSheet(
        onDismissRequest = { if (canDismiss) close() },
        sheetState = sheetState,
        shape = RectangleShape,
        containerColor = Color.Transparent,
        contentColor = TextColor,
        scrimColor = Color(0x52030407),
        dragHandle = null,
        contentWindowInsets = { WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom) },
        properties = ModalBottomSheetProperties(shouldDismissOnBackPress = dismissEnabled),
    ) {
        val view = LocalView.current
        SideEffect {
            val window = (view.parent as? DialogWindowProvider)?.window
            if (window != null) {
                val insets = WindowCompat.getInsetsController(window, view)
                insets.isAppearanceLightStatusBars = false
                insets.isAppearanceLightNavigationBars = false
            }
        }
        Column(
            Modifier.fillMaxWidth().padding(start = inset, end = inset, bottom = inset)
                .heightIn(max = (LocalConfiguration.current.screenHeightDp * .86f).dp)
                .clip(shape)
                .backdropGlass(contentLayer, Alignment.BottomCenter, Color(0xDF0F1219), Color(0xFF111319),
                    offsetY = -(bottomInset + inset))
                .background(Brush.linearGradient(listOf(Color.White.copy(alpha = .075f), Color.Transparent)))
                .border(1.dp, GlassLine, shape)
                .padding(start = 14.dp, end = 14.dp, bottom = 12.dp),
        ) {
            Box(Modifier.fillMaxWidth().height(22.dp), contentAlignment = Alignment.Center) {
                Box(Modifier.size(36.dp, 4.dp).background(Color.White.copy(alpha = .28f), CircleShape))
            }
            Row(
                Modifier.fillMaxWidth().padding(bottom = 9.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                leading?.invoke()
                Column(Modifier.weight(1f)) {
                    Text(title, Modifier.semantics { heading() }, color = TextColor,
                        fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.SemiBold)
                    subtitle?.let {
                        Text(it, color = Dim, fontSize = 11.sp, lineHeight = 15.sp,
                            maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
                IconButton(
                    enabled = dismissEnabled,
                    onClick = { scope.launch { sheetState.hide(); if (!sheetState.isVisible) close() } },
                    modifier = Modifier.size(48.dp).background(Color.White.copy(alpha = .07f), CircleShape),
                ) {
                    Glyph(R.drawable.vx_close, "关闭", 18, SecondaryText)
                }
            }
            HorizontalDivider(color = SubtleLine)
            content()
        }
    }
}

@Composable
internal fun SheetAction(label: String, primary: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
    val background = if (primary && enabled) Pink else Color.White.copy(alpha = .07f)
    val color = when {
        !enabled -> Dim
        primary -> AccentInk
        else -> TextColor
    }
    Box(
        Modifier.minimumInteractiveComponentSize().clip(ControlShape).background(background)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .heightIn(min = 34.dp).padding(horizontal = 14.dp, vertical = 5.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = color, fontSize = 13.sp, lineHeight = 18.sp,
            fontWeight = if (primary) FontWeight.SemiBold else FontWeight.Medium)
    }
}
