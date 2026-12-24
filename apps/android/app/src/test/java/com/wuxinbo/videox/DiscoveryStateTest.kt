package com.wuxinbo.videox

import com.wuxinbo.videox.api.models.DrawInput
import com.wuxinbo.videox.api.models.PickFilters
import com.wuxinbo.videox.core.ApiFailure
import com.wuxinbo.videox.core.VideoXClient
import com.wuxinbo.videox.ui.library.FilmConditions
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.*
import org.junit.Test
import java.util.UUID

class DiscoveryStateTest {
    @Test fun onlyTheWatchFilterIsReplacedWhenInheritingTheLibrary() {
        val id = UUID.randomUUID()
        val filters = FilmConditions(favorite = false, watched = true, year = 2024, rating = 0, episodesOnly = true)
        val options = DrawOptions.fromLibrary("星", id, filters)
        assertEquals(PickFilters("星", id, true, 2024, false, false, unrated = true), options.copy(watched = false).input().filters)
        assertEquals(PickFilters(watched = true), options.copy(filtered = false).input().filters)
        assertEquals(4, DrawOptions.fromLibrary("", null, FilmConditions(rating = 4)).input().filters.ratingMin)
        assertEquals(DrawOptions(), DrawOptions.fromLibrary("", null, FilmConditions()))
    }

    @Test fun cancelFailureAndExpirationPreserveTheLastConfirmedSelection() = runBlocking {
        MockWebServer().use { server ->
            val draw = FilmDraw(VideoXClient(server.url("/").toString()) { null }.personal)
            val id = UUID.randomUUID()
            val options = DrawOptions(watched = false, amount = DrawInput.Amount._20)
            server.enqueue(MockResponse().setBody("""{"sessionId":"$id","batch":2,"total":80,"items":[]}"""))
            val result = draw.submit(options, false)
            assertNotNull(result)
            server.takeRequest()
            draw.enter(DrawOptions.fromLibrary("星", null, FilmConditions()))
            assertNull(draw.result)
            draw.enter(null)
            assertEquals(options, draw.options)
            assertEquals(result, draw.result)

            server.enqueue(MockResponse().setResponseCode(503))
            assertNull(draw.submit(options, true))
            assertNotNull(draw.error)
            assertEquals(result, draw.result)
            assertTrue(server.takeRequest().body.readUtf8().contains("\"batch\":2"))
            server.enqueue(MockResponse().setResponseCode(410))
            draw.restore()
            assertEquals("/api/discover/draw/$id", server.takeRequest().path)
            assertTrue(draw.expired)
            assertFalse(draw.hasResult)
            assertEquals(options, draw.options)
            assertNull(draw.result)
        }
    }

    @Test fun smallCandidatePoolsDoNotSubmitAnotherBatch() = runBlocking {
        MockWebServer().use { server ->
            val draw = FilmDraw(VideoXClient(server.url("/").toString()) { null }.personal)
            server.enqueue(MockResponse().setBody("""{"sessionId":"${UUID.randomUUID()}","batch":1,"total":10,"items":[]}"""))
            draw.submit(DrawOptions(), false)
            assertTrue(draw.exhausted)
            assertNull(draw.submit(draw.options, true))
            assertEquals(1, server.requestCount)
        }
    }

    @Test fun localRetryRetainsDataButAuthenticationErrorsPropagate() = runBlocking {
        var status = 0
        val feed = DiscoveryFeed {
            if (status != 0) throw ApiFailure(status, "failed")
            "ok"
        }
        feed.load()
        status = 503
        feed.load()
        assertEquals("ok", feed.data)
        assertTrue(feed.failed)
        status = 0
        feed.load()
        assertFalse(feed.failed)
        status = 401
        assertEquals(401, (runCatching { feed.load() }.exceptionOrNull() as ApiFailure).status)
    }
}
