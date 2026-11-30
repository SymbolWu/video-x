package com.wuxinbo.videox.ui.library

import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.GlassLine
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.cinemaPanel
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.ui.components.Chip
import com.wuxinbo.videox.ui.components.Dim

internal fun LazyListScope.profileContent(vm: LibraryViewModel) {
    item {
        val name = vm.profile?.displayName.orEmpty()
        Row(
            Modifier.fillMaxWidth().padding(top = 12.dp).cinemaPanel()
                .background(Brush.horizontalGradient(listOf(CoralTint, Color.Transparent)))
                .padding(16.dp),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                Modifier.size(56.dp).background(CoralTint, CircleShape).border(1.dp, GlassLine, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Text(name.take(1), color = Pink, fontSize = 24.sp)
            }
            Text(name, fontWeight = FontWeight.SemiBold, fontSize = 23.sp)
        }
        Row(
            Modifier.padding(top = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(7.dp),
        ) {
            listOf("影片" to vm.facts?.films, "喜欢" to vm.facts?.favorites, "已看" to vm.facts?.watched)
                .forEach { (label, value) ->
                    Column(Modifier.weight(1f).cinemaPanel().padding(10.dp)) {
                        Text(value?.toString() ?: "–", fontSize = 21.sp, fontWeight = FontWeight.SemiBold)
                        Text(label, color = Dim, fontSize = 12.sp)
                    }
                }
        }
    }
    item {
        Column(Modifier.fillMaxWidth().cinemaPanel().padding(horizontal = 12.dp)) {
            MenuLine(R.drawable.vx_folder, "我的收藏") { vm.navigate("收藏") }
            MenuLine(R.drawable.vx_check, "看过的影片") {
                vm.navigate("片库")
                vm.rules(null, FilmConditions(watched = true), "createdAt", false)
            }
            MenuLine(R.drawable.vx_user, "退出登录", vm::logout)
        }
    }
}
