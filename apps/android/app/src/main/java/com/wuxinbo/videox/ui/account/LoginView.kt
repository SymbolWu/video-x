package com.wuxinbo.videox.ui.account

import com.wuxinbo.videox.ui.components.ControlShape
import com.wuxinbo.videox.ui.components.Pink
import com.wuxinbo.videox.ui.components.Dim
import com.wuxinbo.videox.ui.components.cinemaPanel
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.wuxinbo.videox.LibraryViewModel

@Composable
fun LoginView(vm: LibraryViewModel) {
    var address by rememberSaveable { mutableStateOf(vm.server) }
    DisposableEffect(vm) { onDispose { vm.clearConnectionResult() } }
    var username by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    Column(
        Modifier.fillMaxWidth().imePadding().verticalScroll(rememberScrollState())
            .padding(top = 32.dp, bottom = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Column(
            Modifier.widthIn(max = 460.dp).fillMaxWidth().cinemaPanel().padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text("video—x", color = Pink, fontSize = 21.sp, fontWeight = FontWeight.Bold)
            Text("连接我的片库", style = MaterialTheme.typography.headlineSmall)
            OutlinedTextField(
                address,
                { address = it; vm.clearConnectionResult() },
                label = { Text("服务器地址") },
                singleLine = true,
                shape = ControlShape,
                modifier = Modifier.fillMaxWidth(),
            )
            TextButton(onClick = { vm.testConnection(address) }, enabled = !vm.connectionTesting && !vm.busy) {
                Text(if (vm.connectionTesting) "正在测试…" else "测试连接")
            }
            vm.connectionResult?.let { Text(it, color = Dim, style = MaterialTheme.typography.bodySmall) }
            OutlinedTextField(
                username,
                { username = it },
                label = { Text("账号") },
                singleLine = true,
                shape = ControlShape,
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                password,
                { password = it },
                label = { Text("密码") },
                visualTransformation = PasswordVisualTransformation(),
                singleLine = true,
                shape = ControlShape,
                modifier = Modifier.fillMaxWidth(),
            )
            Button(
                onClick = {
                    vm.login(address, username, password)
                    password = ""
                },
                enabled = !vm.busy && username.isNotBlank() && password.isNotEmpty(),
                shape = ControlShape,
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
            ) {
                Text("进入片库")
            }
            Text("影片与个人状态会在设备间同步。", color = Dim, style = MaterialTheme.typography.bodySmall)
            vm.error?.let { Text(it, color = Pink, style = MaterialTheme.typography.bodySmall) }
        }
    }
}
