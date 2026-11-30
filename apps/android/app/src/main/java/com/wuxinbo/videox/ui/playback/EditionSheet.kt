package com.wuxinbo.videox.ui.playback

import com.wuxinbo.videox.ui.components.GlassBackdropBlur
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.wuxinbo.videox.api.models.EditionInfo
import com.wuxinbo.videox.ui.components.Bg
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glass
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.TextColor
import java.util.UUID

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun EditionSheet(
    editions: List<EditionInfo>,
    selected: UUID?,
    dismiss: () -> Unit,
    selectedHint: String? = null,
    choose: (UUID) -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = dismiss,
        shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp),
        containerColor = Glass,
        contentColor = TextColor,
        scrimColor = Bg.copy(alpha = .30f),
    ) {
        GlassBackdropBlur()
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState())
                .padding(start = 16.dp, end = 16.dp, bottom = 20.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text("播放版本", style = MaterialTheme.typography.titleMedium)
            Column(
                Modifier.selectableGroup(),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                editions.forEach { edition ->
                    val active = selected == edition.id
                    val width = edition.width
                    val height = edition.height
                    val resolution = when {
                        width != null && height != null -> "$width × $height"
                        height != null -> "${height}p"
                        else -> null
                    }
                    val hint = if (active) selectedHint ?: resolution else resolution
                    Row(
                        Modifier.fillMaxWidth().heightIn(min = 52.dp)
                            .clip(ControlShape)
                            .background(if (active) CoralTint else Color.Transparent)
                            .border(1.dp, if (active) Pink.copy(alpha = .55f) else GlassLine, ControlShape)
                            .selectable(active, role = Role.RadioButton) { choose(edition.id) }
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        RadioButton(selected = active, onClick = null)
                        Column(Modifier.weight(1f)) {
                            Text(edition.name, fontWeight = FontWeight.SemiBold)
                            hint?.let {
                                Text(it, color = Dim, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }
            }
        }
    }
}
