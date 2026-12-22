package com.wuxinbo.videox

import com.wuxinbo.videox.core.VideoXClient
import com.wuxinbo.videox.core.value
import com.wuxinbo.videox.ui.library.ClipFilter
import com.wuxinbo.videox.ui.library.matchesClip
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.*
import org.junit.Test
import java.util.UUID

class SpecialContractTest {
    @Test fun directoryPreservesClipIdentityAndResumePosition() = runBlocking {
        MockWebServer().use { server ->
            val catalog = VideoXClient(server.url("/").toString()) { null }.catalog
            val id = UUID.randomUUID()
            val clipId = UUID.randomUUID()
            val category = UUID.randomUUID()
            val record = """{"id":"$id","title":"专访","categoryId":"$category","categoryName":"纪录片",
                "description":null,"workCount":1,"coverId":null,"watchedCount":0,"durationMs":1250000}"""
            server.enqueue(MockResponse().setBody("""{"page":1,"pageSize":24,"total":1,"items":[$record]}"""))
            assertEquals(id, catalog.listSpecials(categoryId = category).value().items.single().id)
            assertTrue(server.takeRequest().path!!.startsWith("/api/specials?categoryId=$category"))
            server.enqueue(MockResponse().setBody("""
                {"record":$record,"startId":"$clipId","clips":[{"people":["陈老师"],"seen":false,"media":{
                "id":"$clipId","title":"幕后故事","kind":"video","categoryId":"$category","categoryName":"纪录片",
                "special":{"id":"$id","title":"专访"},"revision":1,"stateRevision":0,"createdAt":"2026-12-22",
                "isFavorite":false,"resumeMs":750000}}]}
            """.trimIndent()))
            val result = catalog.getSpecial(id).value()
            assertEquals("/api/specials/$id", server.takeRequest().path)
            val clip = result.clips.single()
            assertEquals(result.startId, clip.media.id)
            assertEquals(id, clip.media.special?.id)
            assertEquals(750000L, clip.media.resumeMs)
            assertTrue(clip.matchesClip("陈", ClipFilter.STARTED))
            assertTrue(clip.matchesClip("幕后", ClipFilter.ALL))
            assertFalse(clip.matchesClip("陈", ClipFilter.NEW))
            assertFalse(clip.matchesClip("其他", ClipFilter.ALL))
        }
    }
}
