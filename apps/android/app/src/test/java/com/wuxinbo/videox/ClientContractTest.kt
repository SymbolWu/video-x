package com.wuxinbo.videox

import com.wuxinbo.videox.api.apis.CatalogApi
import com.wuxinbo.videox.api.models.MediaStatePatch
import com.wuxinbo.videox.api.models.MembershipChange
import com.wuxinbo.videox.api.models.MembershipPatch
import com.wuxinbo.videox.core.VideoXClient
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.*
import org.junit.Test
import java.util.UUID
import java.util.concurrent.TimeUnit

class ClientContractTest {
    @Test fun collectionPickerUsesSummariesAndOnlySendsMembershipChanges() = runBlocking {
        MockWebServer().use { server ->
            val api = VideoXClient(server.url("/").toString()) { "test-session" }.personal
            val film = UUID.randomUUID()
            val folder = UUID.randomUUID()
            server.enqueue(MockResponse().setBody("""{"items":[],"page":2,"pageSize":24,"total":48}"""))
            assertEquals(48, api.listManagementCollections(page = 2).body()!!.total)
            assertEquals("2", server.takeRequest().requestUrl!!.queryParameter("page"))
            server.enqueue(MockResponse().setBody("""[{"id":"$folder","name":"周末","description":null,"revision":3,"coverIds":[],"workCount":4,"included":true}]"""))
            val option = api.listCollectionOptions(film).body()!!.single()
            assertTrue(option.included)
            assertEquals("/api/media/$film/collections", server.takeRequest().path)
            server.enqueue(MockResponse().setBody("[]"))
            val patch = MembershipPatch(listOf(MembershipChange(option.id, false, option.revision)))
            assertTrue(api.updateMediaCollections(film, patch).body()!!.isEmpty())
            val request = server.takeRequest()
            assertEquals("PATCH", request.method)
            assertEquals("/api/media/$film/collections", request.path)
            val body = request.body.readUtf8()
            assertTrue(body.contains(folder.toString()))
            assertFalse(body.contains("mediaIds"))
        }
    }

    @Test fun recentFranchiseCanBeEmpty() = runBlocking {
        MockWebServer().use { server ->
            server.enqueue(MockResponse().setBody("""{"record":null,"watched":0}"""))
            val result = VideoXClient(server.url("/").toString()) { null }
                .personal.getRecentFranchise().body()!!
            assertNull(result.record)
            assertEquals(0, result.watched)
        }
    }

    @Test fun queryEnumsUseWireValuesAndBearerIsPresent() = runBlocking {
        MockWebServer().use { server ->
            server.enqueue(MockResponse().setBody("""{"items":[],"page":1,"pageSize":24,"total":0}"""))
            val response = VideoXClient(server.url("/").toString()) { "test-session" }.catalog.listMedia(sort = CatalogApi.SortListMedia.CREATED_AT, direction = CatalogApi.DirectionListMedia.ASC)
            assertTrue(response.isSuccessful)
            val request = server.takeRequest(2, TimeUnit.SECONDS)!!
            assertEquals("createdAt", request.requestUrl!!.queryParameter("sort"))
            assertEquals("asc", request.requestUrl!!.queryParameter("direction"))
            assertEquals("Bearer test-session", request.getHeader("Authorization"))
        }
    }
    @Test fun clearingRatingSendsNullAndPreservesOtherPersonalStates() = runBlocking {
        MockWebServer().use { server ->
            server.enqueue(MockResponse().setResponseCode(409).setBody("{}"))
            val id = UUID.fromString("50000000-0000-4000-8000-000000000001")
            VideoXClient(server.url("/").toString()) { "test-session" }.personal.updateMediaState(id, MediaStatePatch(3, true, null, false))
            val request = server.takeRequest(2, TimeUnit.SECONDS)!!
            val body = request.body.readUtf8()
            assertEquals("/api/media/$id/state", request.path)
            assertTrue(body.contains("\"rating\":null"))
            assertTrue(body.contains("\"isFavorite\":true"))
            assertTrue(body.contains("\"watched\":false"))
            assertTrue(body.contains("\"expectedRevision\":3"))
        }
    }
    @Test fun redirectDoesNotForwardCredentials() = runBlocking {
        MockWebServer().use { server -> MockWebServer().use { destination ->
            server.enqueue(MockResponse().setResponseCode(302).addHeader("Location", destination.url("/api/auth/me")))
            val response = VideoXClient(server.url("/").toString()) { "secret" }.identity.getProfile()
            assertEquals(302, response.code())
            assertEquals(0, destination.requestCount)
        } }
    }
    @Test fun nullableFieldsAndUuidDecodeFromServer() = runBlocking {
        MockWebServer().use { server ->
            server.enqueue(MockResponse().setBody("""[{"id":"20000000-0000-4000-8000-000000000001","name":"未分类","parentId":null,"isVisible":true,"revision":1}]"""))
            val result = VideoXClient(server.url("/").toString()) { null }.catalog.listCategories().body()!!
            assertEquals(UUID.fromString("20000000-0000-4000-8000-000000000001"), result.single().id)
            assertNull(result.single().parentId)
        }
    }
}
