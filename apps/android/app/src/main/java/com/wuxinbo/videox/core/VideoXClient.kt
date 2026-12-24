package com.wuxinbo.videox.core

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import com.squareup.moshi.FromJson
import com.squareup.moshi.ToJson
import java.time.LocalDate
import com.squareup.moshi.Json
import com.squareup.moshi.JsonAdapter
import com.squareup.moshi.JsonWriter
import com.squareup.moshi.Moshi
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory
import com.wuxinbo.videox.api.apis.CatalogApi
import com.wuxinbo.videox.api.apis.HealthApi
import com.wuxinbo.videox.api.apis.IdentityApi
import com.wuxinbo.videox.api.apis.PersonalApi
import com.wuxinbo.videox.api.infrastructure.UUIDAdapter
import com.wuxinbo.videox.api.models.DrawInput
import java.math.BigDecimal
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import retrofit2.Converter
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.moshi.MoshiConverterFactory
import java.lang.reflect.Type
import java.util.UUID
import java.util.concurrent.TimeUnit

// Retrofit's default query conversion uses enum.name, not the OpenAPI wire value.
class EnumQueryConverter : Converter.Factory() {
    override fun stringConverter(type: Type, annotations: Array<out Annotation>, retrofit: Retrofit): Converter<*, String>? {
        if (type !is Class<*> || !type.isEnum) return null
        return Converter<Any, String> { value ->
            val entry = value as Enum<*>
            type.getField(entry.name).getAnnotation(Json::class.java)?.name ?: entry.name
        }
    }
}
class ApiFailure(val status: Int, message: String) : Exception(message)
fun <T> Response<T>.value(): T {
    if (isSuccessful) return body() ?: throw ApiFailure(code(), "服务器返回空响应")
    // Do not display arbitrary server/proxy response bodies or credentials.
    throw ApiFailure(code(), when (code()) {
        401 -> "登录已失效或账号密码不正确"
        409 -> "资料已在别处修改，请刷新后重试"
        400 -> "输入不符合要求，请检查后重试"
        403 -> "当前设备或请求没有访问权限"
        else -> "请求失败（${code()}），请稍后重试"
    })
}
internal class LocalDateAdapter {
    @FromJson fun fromJson(value: String): LocalDate = LocalDate.parse(value)
    @ToJson fun toJson(value: LocalDate): String = value.toString()
}

internal class DiscoveryAdapter {
    // Optional draw fields must be omitted. Other writes still need explicit nulls (e.g. clearing a rating).
    @ToJson fun writeDraw(writer: JsonWriter, input: DrawInput, delegate: JsonAdapter<DrawInput>) {
        val serializeNulls = writer.serializeNulls
        try {
            writer.serializeNulls = false
            delegate.toJson(writer, input)
        } finally {
            writer.serializeNulls = serializeNulls
        }
    }

    @ToJson fun amount(value: DrawInput.Amount): Int = value.value
    @FromJson fun position(value: com.squareup.moshi.JsonReader): BigDecimal = value.nextString().toBigDecimal()
    @ToJson fun writePosition(writer: JsonWriter, value: BigDecimal) { writer.value(value) }
}

internal enum class ArtworkSize(val maxEdge: Int) {
    THUMBNAIL(384),
    PREVIEW(640),
    FULL(1200),
}

class VideoXClient(private val baseUrl: String, token: () -> String?) {
    private val http = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS).readTimeout(20, TimeUnit.SECONDS)
        .followRedirects(false).followSslRedirects(false)
        .addInterceptor { chain ->
            val request = chain.request().newBuilder()
            token()?.let { request.header("Authorization", "Bearer $it") }
            chain.proceed(request.build())
        }.build()
    private data class ArtworkKey(val id: UUID, val size: ArtworkSize)

    private class BitmapCache(megabytes: Int) : LruCache<ArtworkKey, Bitmap>(megabytes * 1024 * 1024) {
        override fun sizeOf(key: ArtworkKey, value: Bitmap) = value.allocationByteCount
    }

    // Browsing large images must not evict the covers used when returning to the collection grid.
    private val fullArtwork = BitmapCache(20)
    private val thumbnails = BitmapCache(12)

    private fun cacheFor(size: ArtworkSize) = if (size == ArtworkSize.FULL) fullArtwork else thumbnails

    internal fun cachedArtwork(id: UUID, size: ArtworkSize): Bitmap? = cacheFor(size).get(ArtworkKey(id, size))

    internal suspend fun artwork(id: UUID, size: ArtworkSize): Bitmap? {
        val key = ArtworkKey(id, size)
        val cache = cacheFor(size)
        cache.get(key)?.let { return it }
        return withContext(Dispatchers.IO) {
            cache.get(key)?.let { return@withContext it }
            val request = Request.Builder().url(baseUrl.trimEnd('/') + "/api/art/" + id).build()
            http.newCall(request).execute().use { response ->
                if (!response.isSuccessful) return@withContext null
                val bytes = response.body?.bytes() ?: return@withContext null
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
                var sampleSize = 1
                while (maxOf(bounds.outWidth, bounds.outHeight) / sampleSize > size.maxEdge) sampleSize *= 2
                val options = BitmapFactory.Options().apply { inSampleSize = sampleSize }
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)?.also { cache.put(key, it) }
            }
        }
    }
    private val moshi = Moshi.Builder().add(UUIDAdapter()).add(LocalDateAdapter()).add(DiscoveryAdapter()).addLast(KotlinJsonAdapterFactory()).build()
    private val retrofit = Retrofit.Builder().baseUrl(baseUrl).client(http)
        .addConverterFactory(EnumQueryConverter())
        // Personal-state writes send a complete versioned snapshot. Explicit rating=null clears it.
        // Do not use partially populated generated PATCH models for future metadata editing.
        .addConverterFactory(MoshiConverterFactory.create(moshi).withNullSerialization()).build()
    val health: HealthApi = retrofit.create(HealthApi::class.java)
    val identity: IdentityApi = retrofit.create(IdentityApi::class.java)
    val catalog: CatalogApi = retrofit.create(CatalogApi::class.java)
    val playback = retrofit.create(com.wuxinbo.videox.api.apis.PlaybackApi::class.java)
    val personal: PersonalApi = retrofit.create(PersonalApi::class.java)
    fun cancel() = http.dispatcher.cancelAll()
}
