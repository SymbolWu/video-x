package com.wuxinbo.videox

import com.wuxinbo.videox.core.VideoXClient
import com.wuxinbo.videox.core.value
import com.wuxinbo.videox.ui.detail.displayStills
import com.wuxinbo.videox.ui.library.ClipFilter
import com.wuxinbo.videox.ui.library.matchesClip
import com.wuxinbo.videox.ui.library.matchingPart
import com.wuxinbo.videox.ui.library.nextVideo
import com.wuxinbo.videox.ui.library.partLabel
import com.wuxinbo.videox.ui.library.playLabel
import com.wuxinbo.videox.ui.library.progressText
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.*
import org.junit.Test
import java.util.UUID

class SpecialContractTest {
    @Test fun groupStillsAreOrderedAndNeverReplaceTheEditableGallery() = runBlocking {
        MockWebServer().use { server ->
            val catalog = VideoXClient(server.url("/").toString()) { null }.catalog
            val work = UUID.randomUUID()
            val first = UUID.randomUUID()
            val last = UUID.randomUUID()
            server.enqueue(MockResponse().setBody("""
                {"id":"$work","title":"幕后","kind":"group","categoryId":"${UUID.randomUUID()}",
                "categoryName":"影片","revision":1,"stateRevision":0,"createdAt":"2026-12-24",
                "isFavorite":false,"actors":[],"franchises":[],"stillIds":[],"episodeStillIds":["$first","$last"]}
            """.trimIndent()))
            val group = catalog.getMedia(work).value()
            assertTrue(group.stillIds.orEmpty().isEmpty())
            assertEquals(listOf(first, last), group.displayStills())
            assertEquals(listOf(last), group.copy(stillIds = setOf(last)).displayStills())
            assertTrue(group.copy(episodeStillIds = null).displayStills().isEmpty())
        }
    }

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
            assertEquals("继续观看 · 12:30", clip.nextVideo().playLabel(false))
            assertEquals("看到 12:30", clip.progressText())
            assertEquals("从头播放", clip.media.copy(resumeMs = null).playLabel(true))
            assertTrue(clip.matchesClip("陈", ClipFilter.STARTED))
            assertTrue(clip.matchesClip("幕后", ClipFilter.ALL))
            assertFalse(clip.matchesClip("陈", ClipFilter.NEW))
            assertFalse(clip.matchesClip("其他", ClipFilter.ALL))
        }
    }

    @Test fun specialGroupsSearchEpisodesAndContinueOnTheCorrectFile() = runBlocking {
        MockWebServer().use { server ->
            val catalog = VideoXClient(server.url("/").toString()) { null }.catalog
            val special = UUID.randomUUID()
            val work = UUID.randomUUID()
            val upper = UUID.randomUUID()
            val lower = UUID.randomUUID()
            val fields = """"categoryId":"${UUID.randomUUID()}","categoryName":"影片","revision":1,"stateRevision":0,"createdAt":"2026-12-22","isFavorite":false"""
            server.enqueue(MockResponse().setBody("""
                {"record":{"id":"$special","title":"专访","categoryId":"${UUID.randomUUID()}","categoryName":"纪录片",
                 "workCount":1,"watchedCount":0},"startId":"$work","clips":[
                 {"people":[],"seen":false,"playId":"$lower","media":{"id":"$work","title":"幕后","kind":"group",$fields},
                  "episodes":[
                    {"people":[],"seen":true,"media":{"id":"$upper","title":"现场 #2","kind":"episode","episodeLabel":"上部","episodeNumber":1,$fields}},
                    {"people":["林老师"],"seen":false,"media":{"id":"$lower","title":"录音 #1","kind":"episode","episodeLabel":"下部","episodeNumber":2,"resumeMs":75000,$fields}}
                  ]}]}
            """.trimIndent()))
            val result = catalog.getSpecial(special, grouped = true).value()
            assertEquals("/api/specials/$special?grouped=true", server.takeRequest().path)
            val clip = result.clips.single()
            assertEquals(work, clip.media.id)
            assertEquals(lower, clip.nextVideo().id)
            assertEquals("下部", clip.nextVideo().partLabel())
            assertEquals(upper, clip.matchingPart("#2")?.media?.id)
            assertTrue(clip.matchesClip("林老师", ClipFilter.STARTED))
            assertFalse(clip.matchesClip("录音", ClipFilter.SEEN))
            val paused = clip.episodes!!.last()
            val between = clip.copy(episodes = listOf(clip.episodes.first(), paused.copy(media = paused.media.copy(resumeMs = null))))
            assertEquals("上下部 · 已看 1/2", clip.progressText())
            assertEquals("继续观看 · 下部 · 1:15", clip.nextVideo().playLabel(false))
            assertEquals("播放下部", between.nextVideo().playLabel(false))
            assertTrue(between.matchesClip("", ClipFilter.STARTED))
            assertTrue(between.copy(seen = true).matchesClip("", ClipFilter.SEEN))
        }
    }
}
