package com.wuxinbo.videox

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.wuxinbo.videox.api.apis.CatalogApi
import com.wuxinbo.videox.api.apis.PersonalApi
import com.wuxinbo.videox.api.models.*
import com.wuxinbo.videox.core.ApiFailure
import com.wuxinbo.videox.core.VideoXClient
import com.wuxinbo.videox.core.value
import com.wuxinbo.videox.core.discoveryInstant
import com.wuxinbo.videox.ui.library.FilmConditions
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.time.Instant
import java.util.UUID

internal enum class DiscoveryPage(val title: String) {
    DAILY("每日推荐"), RANDOM("随便看看"), HISTORY("最近观看")
}

internal class DiscoveryFeed<T>(private val fetch: suspend () -> T) {
    var data by mutableStateOf<T?>(null)
        private set
    var failed by mutableStateOf(false)
        private set

    suspend fun load() {
        failed = false
        try {
            data = fetch()
        } catch (e: Exception) {
            if (e is CancellationException || e is ApiFailure && e.status == 401) throw e
            failed = true
        }
    }
}

internal class DiscoveryState(private val client: VideoXClient, recentUpdates: Mutex) {
    val daily = DiscoveryFeed { client.personal.getDailyPicks().value() }
    val latest = DiscoveryFeed {
        client.catalog.listMedia(
            sort = CatalogApi.SortListMedia.CREATED_AT, direction = CatalogApi.DirectionListMedia.DESC, pageSize = 4,
        ).value()
    }
    val recent = DiscoveryFeed { client.personal.getWatchHistory(pageSize = 8).value() }
    val actors = DiscoveryFeed {
        client.catalog.listPeople(favorite = true, sort = CatalogApi.SortListPeople.FAVORITED_AT, pageSize = 5).value().items
    }
    val series = DiscoveryFeed { recentUpdates.withLock { client.personal.getRecentFranchise().value() } }
    val facts = DiscoveryFeed { client.catalog.getBrowseFacts().value() }
    val draw = FilmDraw(client.personal)
    var history by mutableStateOf(historyPage(1))
        private set

    private fun historyPage(page: Int) = DiscoveryFeed { client.personal.getWatchHistory(page, 24).value() }

    fun visits(id: UUID, page: Int) = DiscoveryFeed { client.personal.getFilmVisits(id, page, 10).value() }

    fun selectHistoryPage(page: Int) {
        history = historyPage(page)
    }

    // An open list should not rotate at 04:00 because a like or a detail return refreshed it.
    private suspend fun loadDaily(entering: Boolean) {
        val until = daily.data?.nextUpdate?.let(::discoveryInstant)
        if (entering || until == null || Instant.now().isBefore(until)) daily.load()
    }

    suspend fun load(page: DiscoveryPage?, entering: Boolean) {
        when (page) {
            DiscoveryPage.DAILY -> loadDaily(entering)
            DiscoveryPage.HISTORY -> history.load()
            DiscoveryPage.RANDOM -> draw.restore()
            null -> coroutineScope {
                launch { loadDaily(entering) }
                for (feed in listOf(latest, recent, actors, series, facts)) launch { feed.load() }
            }
        }
    }
}

internal data class DrawOptions(
    val source: PickFilters = PickFilters(),
    val filtered: Boolean = source != PickFilters(),
    val watched: Boolean? = null,
    val amount: DrawInput.Amount = DrawInput.Amount._10,
) {
    fun input(previous: DrawResult? = null) = DrawInput(
        amount, (if (filtered) source else PickFilters()).copy(watched = watched),
        previous?.sessionId, previous?.batch,
    )

    companion object {
        fun fromLibrary(query: String, category: UUID?, filters: FilmConditions) = DrawOptions(
            source = PickFilters(
                q = query.takeIf { it.isNotBlank() }, categoryId = category, year = filters.year,
                episodesOnly = filters.episodesOnly.takeIf { it }, favorite = filters.favorite,
                ratingMin = filters.rating?.takeIf { it > 0 }, unrated = true.takeIf { filters.rating == 0 },
            ),
            watched = filters.watched,
        )
    }
}

internal class FilmDraw(private val api: PersonalApi) {
    private data class Selection(val options: DrawOptions, val result: DrawResult? = null, val expired: Boolean = false)
    private var confirmed by mutableStateOf(Selection(DrawOptions()))
    private var current by mutableStateOf(confirmed)
    val hasResult get() = confirmed.result != null
    val options get() = current.options
    val result get() = current.result
    val expired get() = current.expired
    val exhausted get() = (result?.total ?: 0) <= options.amount.value
    var error by mutableStateOf<String?>(null)
        private set
    var submitting by mutableStateOf(false)
        private set

    fun enter(fromLibrary: DrawOptions?) {
        // Opening the form from the library must not overwrite the last successful draw.
        current = fromLibrary?.let { Selection(it) } ?: confirmed
        error = null
    }

    private fun handleFailure(e: Exception) {
        if (e is CancellationException || e is ApiFailure && e.status == 401) throw e
        if (e is ApiFailure && e.status == 410) {
            current = Selection(options, expired = true)
            confirmed = current
        } else {
            error = (e as? ApiFailure)?.message ?: "选片请求失败，请检查网络后重试"
        }
    }

    suspend fun restore() {
        val id = result?.sessionId ?: return
        error = null
        try {
            current = current.copy(result = api.getFilmDraw(id).value())
            confirmed = current
        } catch (e: Exception) {
            handleFailure(e)
        }
    }

    suspend fun submit(next: DrawOptions, replaceBatch: Boolean): DrawResult? {
        if (submitting || replaceBatch && exhausted) return null
        submitting = true
        error = null
        try {
            val batch = api.drawFilms(next.input(if (replaceBatch) result else null)).value()
            current = Selection(next, batch)
            confirmed = current
            return batch
        } catch (e: Exception) {
            handleFailure(e)
            return null
        } finally {
            submitting = false
        }
    }
}
