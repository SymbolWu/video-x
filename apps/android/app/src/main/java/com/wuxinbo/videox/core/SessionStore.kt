package com.wuxinbo.videox.core

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.wuxinbo.videox.R
import java.security.KeyStore
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class SessionStore(context: Context) {
    private val prefs = context.getSharedPreferences("connection", Context.MODE_PRIVATE)
    private val defaultServer = context.getString(R.string.default_server_url)
    private val alias = "video-x-session-v1"
    var server: String
        get() = prefs.getString("server", defaultServer) ?: defaultServer
        set(value) { prefs.edit().putString("server", value).apply() }
    var theme: String
        get() = prefs.getString("viewer-theme", "ROSE") ?: "ROSE"
        set(value) { prefs.edit().putString("viewer-theme", value).apply() }
    var lightMode: Boolean
        get() = prefs.getString("viewer-appearance", null) == "light"
        set(value) { prefs.edit().putString("viewer-appearance", if (value) "light" else "dark").apply() }
    val installationId: UUID = UUID.fromString(prefs.getString("installation", null)
        ?: UUID.randomUUID().toString().also { prefs.edit().putString("installation", it).apply() })
    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return store.getKey(alias, null) as? SecretKey ?: KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
            generateKey()
        }
    }
    fun read(): String? = runCatching {
        val encoded = prefs.getString("session", null) ?: return null
        val pieces = encoded.split(":")
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, Base64.decode(pieces[0], Base64.NO_WRAP)))
        String(cipher.doFinal(Base64.decode(pieces[1], Base64.NO_WRAP)), Charsets.UTF_8)
    }.getOrElse { clear(); null }
    fun save(token: String) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
        val text = Base64.encodeToString(cipher.iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(cipher.doFinal(token.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
        prefs.edit().putString("session", text).apply()
    }
    fun clear() { prefs.edit().remove("session").apply() }
}
