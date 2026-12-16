package com.wuxinbo.videox.ui.collections

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuxinbo.videox.LibraryViewModel
import com.wuxinbo.videox.R
import com.wuxinbo.videox.ui.components.Art
import com.wuxinbo.videox.ui.components.CinemaSheet
import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.CoralTint
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.Glyph
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.SecondaryText
import com.wuxinbo.videox.ui.components.SheetAction
import com.wuxinbo.videox.ui.components.SubtleLine
import com.wuxinbo.videox.ui.components.TextColor
import com.wuxinbo.videox.api.models.CollectionOption
import com.wuxinbo.videox.api.models.MembershipChange
import java.util.UUID

@Composable
internal fun FolderSheet(vm: LibraryViewModel, contentLayer: GraphicsLayer?, close: () -> Unit, create: () -> Unit) {
    val film = vm.detail ?: return
    var search by remember(film.id) { mutableStateOf("") }
    val draft = remember(film.id) { mutableStateMapOf<UUID, Boolean>() }
    val query = search.trim()
    var reload by remember(film.id) { mutableIntStateOf(0) }
    var options by remember(film.id) { mutableStateOf<List<CollectionOption>?>(null) }
    var loading by remember(film.id) { mutableStateOf(true) }
    LaunchedEffect(film.id, reload, vm.facts?.collections) {
        loading = true
        options = vm.collectionOptions(film.id)
        loading = false
    }
    val visible = options.orEmpty().filter {
        it.name.contains(query, ignoreCase = true) || it.description?.contains(query, ignoreCase = true) == true
    }
    CinemaSheet(
        title = "加入收藏夹",
        contentLayer = contentLayer,
        dismissEnabled = !vm.saving,
        close = close,
        subtitle = film.title,
        leading = {
            Art(vm, film.posterId ?: film.backdropId, null, Modifier.size(32.dp, 46.dp).clip(ControlShape))
        },
    ) {
        val focusManager = LocalFocusManager.current
        Row(
            Modifier.fillMaxWidth().padding(vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            val searchLabel = "搜索收藏夹"
            BasicTextField(
                value = search,
                onValueChange = { search = it },
                modifier = Modifier.weight(1f).semantics { contentDescription = searchLabel },
                enabled = !vm.saving,
                singleLine = true,
                textStyle = MaterialTheme.typography.bodyMedium.copy(color = TextColor, fontSize = 13.sp, letterSpacing = 0.sp),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                cursorBrush = SolidColor(Pink),
                decorationBox = { field ->
                    Row(
                        Modifier.fillMaxWidth().heightIn(min = 48.dp)
                            .background(Color.Black.copy(alpha = .22f), ControlShape)
                            .border(1.dp, SubtleLine, ControlShape).padding(horizontal = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Glyph(R.drawable.vx_search, size = 16, color = Dim)
                        Box(Modifier.weight(1f)) {
                            if (search.isEmpty()) {
                                Text(searchLabel, color = Dim, fontSize = 13.sp,
                                    maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            field()
                        }
                    }
                },
            )
            SheetAction("新建收藏夹", enabled = !vm.saving) {
                focusManager.clearFocus()
                create()
            }
        }
        LazyColumn(
            Modifier.weight(1f, fill = false).fillMaxWidth().heightIn(min = 72.dp),
            contentPadding = PaddingValues(bottom = 8.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            if (loading) {
                item { Text("正在加载收藏夹…", color = Dim) }
            } else if (options == null) {
                item { TextButton(onClick = { reload++ }) { Text("重试") } }
            } else if (visible.isEmpty()) {
                item {
                    Text(if (query.isEmpty()) "还没有收藏夹" else "没有匹配的收藏夹",
                        Modifier.padding(vertical = 12.dp), color = Dim, fontSize = 13.sp)
                }
            }
            items(if (loading) emptyList() else visible, key = { it.id.toString() }) { folder ->
                val checked = draft[folder.id] ?: folder.included
                Row(
                    Modifier.fillMaxWidth().clip(ControlShape)
                        .background(if (checked) CoralTint else Color.White.copy(alpha = .04f))
                        .border(1.dp, if (checked) Pink.copy(alpha = .4f) else SubtleLine, ControlShape)
                        .toggleable(checked, enabled = !vm.saving, role = Role.Checkbox) { draft[folder.id] = it }
                        .padding(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Art(vm, folder.coverIds.firstOrNull(), null,
                        Modifier.size(66.dp, 44.dp).clip(ControlShape))
                    Column(Modifier.weight(1f)) {
                        Text(folder.name, color = TextColor, fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                            maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text("${folder.workCount} 部影片", color = Dim, fontSize = 11.sp)
                    }
                    Checkbox(checked, onCheckedChange = null, enabled = !vm.saving)
                }
            }
        }
        vm.error?.let { Text(it, Modifier.padding(bottom = 8.dp), color = MaterialTheme.colorScheme.error, fontSize = 12.sp) }
        HorizontalDivider(color = SubtleLine)
        Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            SheetAction("取消", enabled = !vm.saving, onClick = close)
            SheetAction("保存", primary = true, enabled = !vm.saving && !loading && options != null) {
                val changes = options.orEmpty().mapNotNull { folder ->
                    val included = draft[folder.id] ?: return@mapNotNull null
                    if (included == folder.included) null else MembershipChange(folder.id, included, folder.revision)
                }
                vm.saveCollections(film.id, changes, close) { reload++ }
            }
        }
    }
}

@Composable
internal fun NewFolderSheet(vm: LibraryViewModel, contentLayer: GraphicsLayer?, close: () -> Unit) {
    var name by rememberSaveable { mutableStateOf("") }
    var submitted by remember { mutableStateOf(false) }
    var focused by remember { mutableStateOf(false) }
    val trimmedName = name.trim()
    val tooLong = trimmedName.codePointCount(0, trimmedName.length) > 120
    val validName = trimmedName.isNotEmpty() && !tooLong
    val fieldLabel = "收藏夹名称"
    val fieldShape = RoundedCornerShape(8.dp)
    val submit = {
        if (validName && !vm.saving) {
            submitted = true
            vm.createCollection(trimmedName, close)
        }
    }

    CinemaSheet("新建收藏夹", contentLayer, dismissEnabled = !vm.saving, close = close) {
        Column(
            Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()).padding(top = 12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(fieldLabel, color = SecondaryText, fontSize = 12.sp, lineHeight = 17.sp, fontWeight = FontWeight.SemiBold)
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                BasicTextField(
                    value = name,
                    onValueChange = {
                        name = it
                        submitted = false
                    },
                    modifier = Modifier.weight(1f).semantics { contentDescription = fieldLabel }
                        .onFocusChanged { focused = it.isFocused },
                    enabled = !vm.saving,
                    singleLine = true,
                    textStyle = MaterialTheme.typography.bodyMedium.copy(color = TextColor, fontSize = 16.sp, letterSpacing = 0.sp),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { submit() }),
                    cursorBrush = SolidColor(Pink),
                    decorationBox = { field ->
                        Box(
                            Modifier.fillMaxWidth().heightIn(min = 38.dp)
                                .background(Color.Black.copy(alpha = .22f), fieldShape)
                                .border(1.dp, if (focused) Pink.copy(alpha = .6f) else SubtleLine, fieldShape)
                                .padding(horizontal = 9.dp, vertical = 7.dp),
                            contentAlignment = Alignment.CenterStart,
                        ) { field() }
                    },
                )
                SheetAction("创建", primary = true, enabled = validName && !vm.saving, onClick = submit)
            }
            val error = if (tooLong) "名称最多 120 个字符" else vm.error.takeIf { submitted }
            error?.let { Text(it, color = MaterialTheme.colorScheme.error, fontSize = 12.sp) }
        }
    }
}
