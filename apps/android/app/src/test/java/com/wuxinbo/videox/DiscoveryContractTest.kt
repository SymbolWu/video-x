package com.wuxinbo.videox

import com.wuxinbo.videox.api.models.DrawInput
import com.wuxinbo.videox.api.models.PickFilters
import com.wuxinbo.videox.core.VideoXClient
import com.wuxinbo.videox.core.value
import com.wuxinbo.videox.core.discoveryInstant
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.*
import org.junit.Test
import java.util.UUID

class DiscoveryContractTest {
    @Test fun historyTimestampsAcceptPostgresAndIsoFormats() {
        val expected = java.time.Instant.parse("2026-12-17T11:55:45.340749Z")
        assertEquals(expected, discoveryInstant("2026-12-17 11:55:45.340749+00"))
        assertEquals(expected, discoveryInstant("2026-12-17T19:55:45.340749+08:00"))
        assertEquals(expected, discoveryInstant(expected.toString()))
        assertNull(discoveryInstant("unknown"))
    }

    @Test fun drawsUseNumericAmountsAndOmitUnsetFilters() = runBlocking {
        MockWebServer().use { server ->
            val api = VideoXClient(server.url("/").toString()) { null }.personal
            val id = UUID.randomUUID()
            val result = """{"sessionId":"$id","batch":1,"total":2,"items":[]}"""
            server.enqueue(MockResponse().setBody(result))
            val batch = api.drawFilms(DrawInput(DrawInput.Amount._10, PickFilters())).value()
            val request = server.takeRequest()
            assertEquals("/api/discover/draw", request.path)
            assertEquals("""{"amount":10,"filters":{}}""", request.body.readUtf8())

            server.enqueue(MockResponse().setBody(result))
            api.drawFilms(DrawInput(DrawInput.Amount._1, PickFilters(watched = false), batch.sessionId, batch.batch)).value()
            assertEquals(
                """{"amount":1,"filters":{"watched":false},"sessionId":"$id","batch":1}""",
                server.takeRequest().body.readUtf8(),
            )
        }
    }

    @Test fun playbackVisitsKeepNumericPositionsAndRequestTheSelectedPage() = runBlocking {
        MockWebServer().use { server ->
            val api = VideoXClient(server.url("/").toString()) { null }.personal
            val id = UUID.randomUUID()
            server.enqueue(MockResponse().setBody("""
                {"items":[{"id":"$id","edition":"剧场版","playedAt":"2026-12-01T00:00:00Z",
                "positionMs":12345.5,"completed":false}],"total":11,"page":2,"pageSize":10}
            """.trimIndent()))
            val visit = api.getFilmVisits(id, 2, 10).value().items.single()
            assertEquals("12345.5", visit.positionMs.toPlainString())
            assertEquals("/api/discover/history/$id?page=2&pageSize=10", server.takeRequest().path)
        }
    }
}
