package com.wuxinbo.videox.ui.library

import androidx.compose.foundation.clickable
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.Role

// The surrounding page and lazy item retain this target when a detail replaces the list.
@Composable
internal fun Modifier.browseLink(
    target: Any = Unit,
    label: String? = null,
    open: () -> Unit,
): Modifier {
    val input = LocalInputModeManager.current
    val requester = remember { FocusRequester() }
    var restore by rememberSaveable { mutableStateOf<String?>(null) }
    LaunchedEffect(target) {
        if (restore == target.toString() && input.inputMode == InputMode.Keyboard) requester.requestFocus()
        restore = null
    }
    return focusRequester(requester).clickable(role = Role.Button, onClickLabel = label) {
        if (input.inputMode == InputMode.Keyboard) restore = target.toString()
        open()
    }
}
