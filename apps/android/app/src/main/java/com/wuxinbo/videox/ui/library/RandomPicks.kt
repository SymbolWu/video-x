package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.DrawOptions
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.api.models.DrawInput
import com.wuxinbo.videox.api.models.PickFilters
import com.wuxinbo.videox.ui.components.*

private fun PickFilters.label(vm: LibraryViewModel) = listOfNotNull(
    q?.let { "「$it」" },
    categoryId?.let { id -> vm.categories.find { it.id == id }?.name ?: "所选分类" },
    "仅分集".takeIf { episodesOnly == true },
    year?.let { "${it} 年" },
    favorite?.let { if (it) "已喜欢" else "未喜欢" },
    ratingMin?.let { "$it 星及以上" },
    "未评分".takeIf { unrated == true },
).joinToString(" · ")

internal fun LazyListScope.drawContent(vm: LibraryViewModel, layer: GraphicsLayer?) {
    val draw = vm.discovery.draw
    val result = draw.result
    val options = draw.options
    if (result == null) {
        item(key = "conditions") {
            Column(Modifier.fillMaxWidth().cinemaPanel().padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                if (draw.expired) Text("本轮选片已过期，已保留条件，请重新抽取。", color = Dim, fontSize = 13.sp)
                DrawForm(vm, options)
            }
        }
        return
    }
    item(key = "result") {
        var editing by rememberSaveable { mutableStateOf(false) }
        val enabled = !vm.busy && !vm.saving
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val summary = listOfNotNull(
                if (options.filtered) options.source.label(vm) else "全部影片",
                options.watched?.let { if (it) "已看" else "未看" },
                "第 ${result.batch} 批", "${result.items.size} 部",
            )
            Text(summary.joinToString(" · "), color = Dim, fontSize = 12.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                SheetAction("调整条件", enabled = enabled) { editing = true }
                val next = if (options.amount == DrawInput.Amount._1) "再抽一部" else "换一批"
                SheetAction(if (draw.submitting) "选片中…" else next, primary = true, enabled = enabled && !draw.exhausted) {
                    vm.drawFilms(options, replaceBatch = true)
                }
            }
            if (!editing) draw.error?.let { Text(it, color = Pink, fontSize = 12.sp) }
            if (result.items.isEmpty()) Text("没有匹配的影片，请调整条件", color = Dim, fontSize = 13.sp)
            else if (draw.exhausted) Text("已展示全部匹配影片", color = Dim, fontSize = 13.sp)
        }
        if (editing) {
            CinemaSheet("调整条件", layer, dismissEnabled = !draw.submitting, close = { editing = false }) {
                Column(
                    Modifier.fillMaxWidth().weight(1f, fill = false).verticalScroll(rememberScrollState()).padding(top = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    DrawForm(vm, options) { editing = false }
                }
            }
        }
    }
    filmRows(vm, result.items)
}

@Composable
private fun DrawForm(vm: LibraryViewModel, options: DrawOptions, cancel: (() -> Unit)? = null) {
    val draw = vm.discovery.draw
    var filtered by rememberSaveable { mutableStateOf(options.filtered) }
    var watched by rememberSaveable { mutableStateOf(options.watched) }
    var amount by rememberSaveable { mutableStateOf(options.amount) }
    val amounts = DrawInput.Amount.entries
    val states = listOf(null, false, true)
    if (options.source == PickFilters()) {
        Text("选片范围 · 全部影片", color = SecondaryText, fontSize = 13.sp)
    } else {
        Choices("选片范围", listOf("当前筛选结果", "全部影片"), if (filtered) 0 else 1) {
            if (!draw.submitting) filtered = it == 0
        }
        if (filtered) Text(options.source.label(vm), color = Dim, fontSize = 12.sp)
    }
    Choices("选片数量", amounts.map { "${it.value} 部" }, amounts.indexOf(amount)) {
        if (!draw.submitting) amount = amounts[it]
    }
    Choices("观看状态", listOf("全部", "未看", "已看"), states.indexOf(watched)) {
        if (!draw.submitting) watched = states[it]
    }
    draw.error?.let { Text(it, color = Pink, fontSize = 12.sp) }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End)) {
        if (cancel != null) SheetAction("取消", enabled = !draw.submitting, onClick = cancel)
        val action = when {
            draw.submitting -> "选片中…"
            draw.expired -> "重新抽取"
            else -> "随机选片"
        }
        SheetAction(action, primary = true, enabled = !vm.busy && !vm.saving) {
            vm.drawFilms(options.copy(filtered = filtered, watched = watched, amount = amount), replaceBatch = false)
        }
    }
}
