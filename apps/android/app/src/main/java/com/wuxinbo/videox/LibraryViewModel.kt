package com.wuxinbo.videox

import com.wuxinbo.videox.ui.library.FilmConditions
import com.wuxinbo.videox.ui.library.librarySortOptions
import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.wuxinbo.videox.api.apis.CatalogApi
import com.wuxinbo.videox.api.models.*
import com.wuxinbo.videox.core.*
import com.wuxinbo.videox.ui.components.CinemaPalette
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import java.util.UUID

enum class LibraryDestination(val label: String) {
    DISCOVER("发现"),
    LIBRARY("片库"),
    COLLECTIONS("收藏"),
    PROFILE("我的"),
}

enum class Section(val label: String) { MEDIA("影片"), PEOPLE("演员"), SERIES("系列"), SPECIALS("特辑"), COLLECTIONS("收藏夹") }
data class Scope(val name: String, val actor: UUID? = null, val series: UUID? = null, val collection: UUID? = null, val special: UUID? = null)
class LibraryViewModel(application: Application) : AndroidViewModel(application) {
    private val store = SessionStore(application)
    private var token = store.read()
    private var client = VideoXClient(store.server) { token }
    private var request: Job? = null
    private var mutation: Job? = null
    var server by mutableStateOf(store.server); private set
    internal var lightMode by mutableStateOf(store.lightMode)
        private set

    internal fun chooseLightMode(enabled: Boolean) {
        lightMode = enabled
        store.lightMode = enabled
    }

    internal var palette by mutableStateOf(CinemaPalette.entries.find { it.name == store.theme } ?: CinemaPalette.ROSE)
        private set
    internal fun choosePalette(next: CinemaPalette) {
        palette = next
        store.theme = next.name
    }

    var connectionTesting by mutableStateOf(false); private set
    var connectionResult by mutableStateOf<String?>(null); private set
    private var connectionProbe: Job? = null

    fun clearConnectionResult() {
        connectionProbe?.cancel()
        connectionTesting = false
        connectionResult = null
    }

    fun testConnection(address: String) {
        clearConnectionResult()
        connectionProbe = viewModelScope.launch {
            connectionTesting = true
            try {
                val url = serverUrl(address)
                val probe = VideoXClient(url.toString()) { null }
                try {
                    val health = withTimeoutOrNull(5000) { probe.health.healthReady() }
                    connectionResult = when {
                        health == null -> "连接超时，请检查地址和网络"
                        health.isSuccessful && health.body()?.status == Health.Status.OK -> "连接成功，片库服务已就绪"
                        health.code() == 503 -> "已连接，片库服务尚未就绪"
                        else -> "此地址未返回可用的片库服务"
                    }
                } finally { probe.cancel() }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                connectionResult = if (e is IllegalArgumentException) e.message else "连接失败，请检查地址和网络"
            } finally { connectionTesting = false }
        }
    }

    fun changeServer(address: String): Boolean {
        if (saving || playback != null) return false
        val next = try { serverUrl(address).toString() } catch (e: IllegalArgumentException) {
            connectionResult = e.message
            return false
        }
        if (next == server) return true
        request?.cancel()
        client.cancel()
        store.clear()
        token = null
        store.server = next
        server = next
        client = VideoXClient(next) { token }
        profile = null
        detail = null
        playPlan = null
        chosenEdition = null
        nav = LibraryDestination.DISCOVER
        section = Section.MEDIA
        page = 1
        scope = null
        query = ""
        category = null
        extra = FilmConditions()
        sort = "createdAt"
        ascending = false
        history.clear()
        libraryQueries.clear()
        categories = emptyList()
        movies = emptyList()
        people = emptyList()
        series = emptyList(); specials = emptyList(); specialDetail = null
        collections = emptyList()
        clearDiscovery()
        actorProfile = null
        error = null
        return true
    }
    var profile by mutableStateOf<Profile?>(null); private set
    var busy by mutableStateOf(false); private set
    var saving by mutableStateOf(false); private set
    var error by mutableStateOf<String?>(null); private set
    var section by mutableStateOf(Section.MEDIA); private set
    var categories by mutableStateOf<List<Category>>(emptyList()); private set
    var nav by mutableStateOf(LibraryDestination.DISCOVER); private set
    var extra by mutableStateOf(FilmConditions()); private set
    var actorProfile by mutableStateOf<Person?>(null); private set
    private val recentFranchiseUpdates = Mutex()
    internal var discovery by mutableStateOf(DiscoveryState(client, recentFranchiseUpdates))
        private set
    internal var discoveryPage by mutableStateOf<DiscoveryPage?>(null)
        private set
    val facts get() = discovery.facts.data
    internal var libraryStart by mutableIntStateOf(0)
        private set
    private data class FilmPosition(
        val media: MediaDetail,
        val entryId: Int,
        val editionId: UUID?,
        val plan: PlaybackPlan?,
        val message: String?,
    )
    private data class BrowsePosition(
        val nav: LibraryDestination,
        val section: Section,
        val category: UUID?,
        val filters: FilmConditions,
        val sort: String,
        val ascending: Boolean,
        val page: Int,
        val query: String,
        val scope: Scope?,
        val movies: List<Media>,
        val total: Int,
        val actorProfile: Person?,
        val film: FilmPosition?,
        val discoveryPage: DiscoveryPage?,
    )
    private val history = ArrayDeque<BrowsePosition>()
    private var nextFilmEntryId = 0
    internal var filmEntryId by mutableIntStateOf(0); private set
    internal val navigationDepth get() = history.size
    internal val parentWork get() = history.lastOrNull()?.film?.media?.takeIf { work ->
        work.special != null && work.episodes.orEmpty().any { it.id == detail?.id }
    }
    private val libraryQueries = mutableMapOf<Section, String>()
    private fun clearDiscovery() {
        discoveryPage = null
        discovery = DiscoveryState(client, recentFranchiseUpdates)
    }

    fun navigate(to: LibraryDestination) {
        if (saving) return
        history.clear()
        discoveryPage = null
        detail = null
        nav = to
        category = null
        select(if (to == LibraryDestination.COLLECTIONS) Section.COLLECTIONS else Section.MEDIA)
    }

    internal fun openLatest() {
        if (saving) return
        libraryQueries.remove(Section.MEDIA)
        libraryStart++
        navigate(LibraryDestination.LIBRARY)
    }

    internal fun enterDiscovery(next: DiscoveryPage) {
        if (saving || discoveryPage != null) return
        pushPosition()
        if (next == DiscoveryPage.RANDOM) {
            val source = if (nav == LibraryDestination.LIBRARY) DrawOptions.fromLibrary(query, category, extra) else null
            discovery.draw.enter(source)
        }
        if (next == DiscoveryPage.HISTORY) discovery.selectHistoryPage(1)
        discoveryPage = next
        page = 1
        refresh()
    }

    internal fun showHistoryPage(next: Int) {
        if (saving || busy || discoveryPage != DiscoveryPage.HISTORY) return
        page = next
        discovery.selectHistoryPage(next)
        refresh()
    }

    internal suspend fun loadFeed(feed: DiscoveryFeed<*>) {
        try {
            feed.load()
        } catch (e: ApiFailure) {
            failure(e)
        }
    }

    internal fun drawFilms(options: DrawOptions, replaceBatch: Boolean) {
        if (saving || busy || discoveryPage != DiscoveryPage.RANDOM) return
        runRequest {
            val result = discovery.draw.submit(options, replaceBatch) ?: return@runRequest
            if (options.amount == DrawInput.Amount._1) result.items.singleOrNull()?.let { openFilm(it.id, false) }
        }
    }

    fun rules(categoryId:UUID?,filters:FilmConditions,order:String,asc:Boolean) {extra=filters;applyFilters(categoryId,order,asc)}
    suspend fun preview(categoryId: UUID?, filters: FilmConditions): Int = when (section) {
        Section.PEOPLE -> client.catalog.listPeople(
            q = query, categoryId = categoryId, favorite = filters.favorite,
            gender = filters.gender, pageSize = 1,
        ).value().total
        else -> client.catalog.listMedia(
            q = query, categoryId = categoryId, episodesOnly = filters.episodesOnly.takeIf { it },
            personal = true.takeIf { nav == LibraryDestination.COLLECTIONS },
            favorite = if (nav == LibraryDestination.COLLECTIONS && scope == null) true else filters.favorite,
            watched = filters.watched, year = filters.year, ratingMin = filters.rating?.takeIf { it > 0 },
            unrated = true.takeIf { filters.rating == 0 }, actorId = scope?.actor,
            franchiseId = scope?.series, collectionId = scope?.collection, pageSize = 1,
        ).value().total
    }
    internal fun cachedArtwork(id: UUID, size: ArtworkSize) = client.cachedArtwork(id, size)
    internal suspend fun artwork(id: UUID, size: ArtworkSize) = client.artwork(id, size)
    fun like(m:Media)=mutate {client.personal.updateMediaState(m.id,MediaStatePatch(m.stateRevision,!m.isFavorite,m.rating,m.watchedAt!=null)).value()}
    var category by mutableStateOf<UUID?>(null); private set
    var query by mutableStateOf(""); private set
    var sort by mutableStateOf("createdAt"); private set
    var ascending by mutableStateOf(false); private set
    var page by mutableStateOf(1); private set
    var total by mutableStateOf(0); private set
    var scope by mutableStateOf<Scope?>(null); private set
    var movies by mutableStateOf<List<Media>>(emptyList()); private set
    var people by mutableStateOf<List<Person>>(emptyList()); private set
    var specials by mutableStateOf<List<Special>>(emptyList()); private set
    var specialDetail by mutableStateOf<SpecialDetail?>(null); private set
    var series by mutableStateOf<List<Franchise>>(emptyList()); private set
    var collections by mutableStateOf<List<ManagementCollection>>(emptyList()); private set
    var detail by mutableStateOf<MediaDetail?>(null); private set
    init { if (token != null) runRequest { profile = client.identity.getProfile().value(); initialLoad() } }
    private fun failure(t: Throwable) {
        if (t is CancellationException) throw t
        if (t is ApiFailure && t.status == 401) { store.clear(); token = null; profile = null; detail = null; scope = null; history.clear(); movies = emptyList(); people = emptyList(); series = emptyList(); specials = emptyList(); specialDetail = null; collections = emptyList(); clearDiscovery() }
        error = if (t is ApiFailure || t is IllegalArgumentException) t.message else "无法连接服务器，请检查地址和网络"
    }
    private fun runRequest(background: Boolean = false, block: suspend () -> Unit) {
        request?.cancel()
        request = viewModelScope.launch {
            busy = !background
            error = null
            try {
                block()
            } catch (t: Throwable) {
                // Background refreshes retain the restored page when the server is unreachable.
                if (!background || t is CancellationException || t is ApiFailure && t.status == 401) failure(t)
            } finally {
                busy = false
            }
        }
    }
    private suspend fun initialLoad() {
        nav = LibraryDestination.DISCOVER
        section = Section.MEDIA
        page = 1
        clearDiscovery()
        load(entering = true)
    }
    private fun serverUrl(address: String): okhttp3.HttpUrl {
        val url = address.trim().toHttpUrlOrNull()
            ?: throw IllegalArgumentException("请填写完整的服务器地址")

        require(url.encodedPath == "/" && url.query == null && url.fragment == null && url.username.isEmpty() && url.password.isEmpty()) { "请填写服务器根地址，例如 https://media.example.com/" }
        require(url.isHttps || (BuildConfig.DEBUG && url.host in setOf("10.0.2.2", "127.0.0.1", "localhost"))) { "请使用 HTTPS；开发包只允许本机调试地址使用 HTTP" }
        return url
    }

    fun login(address: String, username: String, password: String) = runRequest {
        val url = serverUrl(address)
        client.cancel(); token = null; store.clear()
        client = VideoXClient(url.toString()) { token }
        val result = client.identity.login(Login(username, password, store.installationId, Login.ClientKind.ANDROID, android.os.Build.MODEL)).value()
        val session = requireNotNull(result.token) { "服务器没有返回移动端会话" }
        store.server = url.toString(); store.save(session); server = store.server; token = session; profile = result.profile
        initialLoad()
    }
    fun logout() {
        if (saving) return
        runRequest {
            client.identity.logout().value()
            store.clear(); token = null; profile = null; detail = null
            movies = emptyList(); people = emptyList(); series = emptyList(); specials = emptyList(); specialDetail = null; collections = emptyList(); scope = null; query = ""; page = 1
            clearDiscovery()
            history.clear()
            libraryQueries.clear()
        }
    }
    fun select(next: Section) { if (saving) return; section = next; scope = null; extra=FilmConditions.forSection(next);page = 1; sort = if(next==Section.PEOPLE || next==Section.SERIES) "count" else "createdAt"; ascending = false; query = if (nav == LibraryDestination.LIBRARY && scope == null) libraryQueries[next].orEmpty() else ""; refresh() }
    fun applyFilters(nextCategory: UUID?, nextSort: String, nextAscending: Boolean) {
        if (saving) return
        require(librarySortOptions(section).any { it.first == nextSort })
        category = nextCategory
        sort = nextSort
        ascending = nextAscending
        page = 1
        refresh()
    }
    fun search(text: String) {
        query = text
        if (nav == LibraryDestination.LIBRARY && scope == null) libraryQueries[section] = text
        page = 1
        refresh()
    }
    fun showLikedFilms() {
        navigate(LibraryDestination.COLLECTIONS)
        select(Section.MEDIA)
    }
    fun move(delta: Int) { page = (page + delta).coerceAtLeast(1); refresh() }
    private fun pushPosition() {
        val film = detail?.let { FilmPosition(it, filmEntryId, chosenEdition, playPlan, playMessage) }
        history.addLast(BrowsePosition(nav, section, category, extra, sort, ascending, page, query, scope, movies, total, actorProfile, film, discoveryPage))
    }

    fun explore(next: Scope) {
        if (saving) return
        pushPosition()
        Snapshot.withMutableSnapshot {
            discoveryPage = null
            nav = if (next.collection != null) LibraryDestination.COLLECTIONS else LibraryDestination.LIBRARY
            detail = null
            scope = next
            section = if (next.special != null) Section.SPECIALS else Section.MEDIA
            category = null
            extra = FilmConditions()
            query = ""
            page = 1
            sort = if (next.actor != null) "year" else "createdAt"
            ascending = false
            movies = emptyList()
            total = 0
        }
        refresh()
        val id = next.series ?: return
        val activeClient = client
        val profileId = profile?.id
        viewModelScope.launch {
            try {
                recentFranchiseUpdates.withLock {
                    if (activeClient == client && profileId == profile?.id)
                        client.personal.setRecentFranchise(RecentFranchiseInput(id)).value()
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                if (activeClient == client && profileId == profile?.id && nav == LibraryDestination.DISCOVER) failure(e)
            }
        }
    }
    fun toggleActorFavorite() {
        val actor = actorProfile?.takeIf { it.id == scope?.actor } ?: return
        mutate { client.personal.setPersonFavorite(actor.id, PersonFavorite(!actor.isFavorite)).value() }
    }
    fun back() {
        if (saving) return
        val old = history.removeLastOrNull() ?: return navigate(LibraryDestination.DISCOVER)
        val film = old.film
        Snapshot.withMutableSnapshot {
            discoveryPage = old.discoveryPage
            nav = old.nav
            section = old.section
            category = old.category
            extra = old.filters
            sort = old.sort
            ascending = old.ascending
            page = old.page
            query = old.query
            scope = old.scope
            movies = old.movies
            total = old.total
            actorProfile = old.actorProfile
            detail = film?.media
            filmEntryId = film?.entryId ?: 0
            chosenEdition = film?.editionId
            playPlan = film?.plan
            playMessage = film?.message
        }
        runRequest(background = true) {
            if (film == null) {
                load()
            } else {
                val latest = client.catalog.getMedia(film.media.id).value()
                val edition = film.editionId?.takeIf { id -> latest.editions.orEmpty().any { it.id == id } }
                    ?: preferredEdition(latest)
                val hasFiles = (latest.linkedFileCount ?: 0) > 0
                Snapshot.withMutableSnapshot {
                    if (!hasFiles || chosenEdition != edition) {
                        playPlan = null
                        playMessage = null
                    }
                    chosenEdition = edition
                    detail = latest
                }
                if (hasFiles) loadPlan(latest.id)
            }
        }
    }
    fun refresh() { if (!saving) runRequest { load(entering = true) } }
    private suspend fun load(entering: Boolean = false) {
        if (discoveryPage != null || nav == LibraryDestination.DISCOVER) {
            discovery.load(discoveryPage, entering)
            return
        }
        if (nav == LibraryDestination.PROFILE) {
            discovery.recent.load()
            return
        }
        if (categories.isEmpty()) categories = client.catalog.listCategories().value()
        if (facts == null) discovery.facts.load()
        actorProfile = scope?.actor?.let { client.catalog.getPersonProfile(it).value().record }
        when (section) {
            Section.MEDIA -> {
                val result = client.catalog.listMedia(q = query, categoryId = category, personal = true.takeIf { nav == LibraryDestination.COLLECTIONS },episodesOnly=extra.episodesOnly.takeIf{it}, favorite=if (nav == LibraryDestination.COLLECTIONS && scope == null) true else extra.favorite, watched=extra.watched,year=extra.year,ratingMin=extra.rating?.takeIf{it>0},unrated=if(extra.rating==0)true else null,
                    sort = CatalogApi.SortListMedia.entries.first { it.value == sort },
                    direction = if(ascending) CatalogApi.DirectionListMedia.ASC else CatalogApi.DirectionListMedia.DESC,
                    page = page, pageSize = 24, actorId = scope?.actor, franchiseId = scope?.series, collectionId = scope?.collection).value()
                movies = result.items; total = result.total
            }
            Section.PEOPLE -> {
                val result = client.catalog.listPeople(q = query, categoryId = category, favorite = extra.favorite, gender = extra.gender,
                    sort = CatalogApi.SortListPeople.entries.first { it.value == sort },
                    direction = if(ascending) CatalogApi.DirectionListPeople.ASC else CatalogApi.DirectionListPeople.DESC, page = page, pageSize = 24).value()
                people = result.items; total = result.total
            }
            Section.SPECIALS -> {
                val id = scope?.special
                if (id == null) {
                    val result = client.catalog.listSpecials(
                        grouped = true, q = query, categoryId = category,
                        sort = CatalogApi.SortListSpecials.entries.first { it.value == sort },
                        direction = if (ascending) CatalogApi.DirectionListSpecials.ASC else CatalogApi.DirectionListSpecials.DESC,
                        page = page, pageSize = 24,
                    ).value()
                    specials = result.items
                    total = result.total
                } else {
                    val directory = client.catalog.getSpecial(id, grouped = true).value()
                    specialDetail = directory
                    total = directory.clips.size
                }
            }
            Section.SERIES -> {
                val result = client.catalog.listFranchises(q = query, categoryId = category,
                    sort = CatalogApi.SortListFranchises.entries.first { it.value == sort },
                    direction = if(ascending) CatalogApi.DirectionListFranchises.ASC else CatalogApi.DirectionListFranchises.DESC, page = page, pageSize = 24).value()
                series = result.items; total = result.total
            }
            Section.COLLECTIONS -> {
                val result = client.personal.listManagementCollections(page = page, pageSize = 24).value()
                collections = result.items
                total = result.total
            }
        }
    }
    var playPlan by mutableStateOf<PlaybackPlan?>(null); private set
    var playback by mutableStateOf<PlaybackSession?>(null); private set
    var playMessage by mutableStateOf<String?>(null); private set
    private val outbox = PlaybackOutbox(application)
    private val sequence = mutableMapOf<UUID, Int>()
    private fun scopeFor(id: UUID) = "${store.server}/${profile?.id}/$id"
    var chosenEdition by mutableStateOf<UUID?>(null); private set
    fun chooseEdition(edition: UUID, startPlayback: Boolean = false) {
        val id = detail?.id ?: return
        if (busy || playback != null) return
        runRequest {
            chosenEdition = edition
            playPlan = null
            playMessage = null
            loadPlan(id)
            if (startPlayback && detail?.id == id) openSession(id, restart = false)
        }
    }
    private suspend fun loadPlan(id: UUID) {
        val edition = chosenEdition
        val scope = scopeFor(id)
        outbox.flush(scope, client.playback, null)
        val result = client.playback.getPlaybackPlan(PlaybackRequest(id, PlaybackRequest.Intent.PLAY, edition)).value()
        if (detail?.id == id && chosenEdition == edition) {
            playPlan = result
            playMessage = null
        }
    }
    private fun preferredEdition(film: MediaDetail): UUID? =
        film.editions.orEmpty().firstOrNull { it.id == film.resumeEditionId }?.id
            ?: film.editions.orEmpty().firstOrNull { it.isDefault }?.id

    internal var matchingEpisode: UUID? = null
        private set

    fun open(id: UUID, play: Boolean = false, match: UUID? = null) {
        if (saving || discovery.draw.submitting) return
        runRequest { openFilm(id, play, match) }
    }

    private suspend fun openFilm(id: UUID, play: Boolean, match: UUID? = null) {
        val film = client.catalog.getMedia(id).value()
        val newEntry = detail?.id != id
        if (newEntry) pushPosition()
        Snapshot.withMutableSnapshot {
            matchingEpisode = match
            detail = film
            if (newEntry) filmEntryId = ++nextFilmEntryId
            chosenEdition = preferredEdition(film)
            playPlan = null
            playMessage = null
        }
        if ((film.linkedFileCount ?: 0) > 0) try { loadPlan(id) } catch (e: Exception) {
            if (e is CancellationException) throw e
            playMessage = "文件或断点暂不可用，请检查媒体目录。"
        }
        if (play && detail?.id == id && playPlan != null && (film.special != null || playPlan?.mode == "resume")) openSession(id, restart = false)
    }

    fun startPlayer(restart: Boolean = false) {
        val id = detail?.id ?: return
        if (busy || playback != null) return
        runRequest { openSession(id, restart) }
    }

    private suspend fun openSession(id: UUID, restart: Boolean) {
        outbox.flush(scopeFor(id), client.playback, null)
        val intent = when {
            restart -> PlaybackOpen.Intent.RESTART
            playPlan?.mode == "resume" -> PlaybackOpen.Intent.RESUME
            else -> PlaybackOpen.Intent.PLAY
        }
        val session = client.playback.openPlayback(
            PlaybackOpen(id, intent, UUID.randomUUID(), chosenEdition)
        ).value()
        if (detail?.id != id) {
            client.playback.closePlayback(session.sessionId)
            return
        }
        sequence[session.sessionId] = 0
        playMessage = null
        playback = session
    }
    @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
    private val subtitleWrites = Mutex()

    fun saveSubtitle(sessionId: UUID, choice: SubtitleChoice, onResult: (Boolean) -> Unit) {
        val api = client.playback
        viewModelScope.launch {
            subtitleWrites.withLock {
                try {
                    api.chooseSubtitle(sessionId, choice).value()
                    onResult(true)
                } catch (e: CancellationException) {
                    throw e
                } catch (_: Exception) {
                    onResult(false)
                }
            }
        }
    }

    suspend fun loadSubtitle(sessionId: UUID, subtitleId: UUID): List<SubtitleCue> =
        client.playback.playbackSubtitle(sessionId, subtitleId).value().cues

    fun mediaSource(session: PlaybackSession): androidx.media3.exoplayer.source.MediaSource {
        val streamPath = "/api/playback/sessions/${session.sessionId}/stream"
        require(session.streamUrl == streamPath)
        val url = store.server.toHttpUrl().resolve(streamPath)!!
        val source = androidx.media3.datasource.DefaultHttpDataSource.Factory()
            .setDefaultRequestProperties(mapOf("Authorization" to "Bearer $token"))
        val item = androidx.media3.common.MediaItem.fromUri(url.toString())
        return androidx.media3.exoplayer.source.ProgressiveMediaSource.Factory(source).createMediaSource(item)
    }
    fun record(s: PlaybackSession, kind: PlaybackEvent.Kind, ms: Long) {
        if (!sequence.containsKey(s.sessionId)) return
        saveEvent(s, kind, ms.coerceIn(0L, s.durationMs))
    }
    private fun saveEvent(s: PlaybackSession, kind: PlaybackEvent.Kind?, position: Long) {
        val scope = scopeFor(s.mediaId)
        val next = (sequence[s.sessionId] ?: return) + 1
        sequence[s.sessionId] = next
        outbox.enqueue(scope, s, next, kind, position)
        viewModelScope.launch {
            try {
                if (kind == null) subtitleWrites.withLock { /* Finish queued choices before closing. */ }
                val status = outbox.flush(scope, client.playback, s.sessionId)
                if (playback?.sessionId == s.sessionId && status in listOf("taken_over", "invalid", "closed")) {
                    sequence.remove(s.sessionId)
                    playback = null
                    playMessage = if(status == "taken_over") "已在其他设备继续播放。" else "请重新打开播放器。"
                } else if (kind == null && detail?.id == s.mediaId && playback == null) loadPlan(s.mediaId)
            } catch(e: Exception) {
                if(e is CancellationException) throw e
                playMessage = "观看进度待同步，恢复连接后重试。"
            }
        }
    }
    fun leavePlayer() { playback = null }
    fun closeAttempt(s: PlaybackSession) {
        saveEvent(s, null, 0)
        sequence.remove(s.sessionId)
    }
    private fun mutate(block: suspend () -> Unit) {
        if (saving || discovery.draw.submitting) return
        request?.cancel()
        mutation = viewModelScope.launch {
            saving = true
            error = null
            try {
                block()
                if (nav != LibraryDestination.DISCOVER || discoveryPage != null) discovery.facts.load()
                load()
            } catch (t: Throwable) {
                failure(t)
                if (t is ApiFailure && t.status == 409) detail?.id?.let { id ->
                    runCatching { client.catalog.getMedia(id).value() }.onSuccess { detail = it }
                }
            } finally {
                saving = false
            }
        }
    }
    fun state(favorite: Boolean? = detail?.isFavorite, rating: Int? = detail?.rating, watched: Boolean? = detail?.watchedAt?.let { true } ?: false) {
        val current = detail ?: return
        mutate { detail = client.personal.updateMediaState(current.id, MediaStatePatch(current.stateRevision, favorite ?: current.isFavorite, rating, watched ?: false)).value() }
    }
    fun createCollection(name: String, onSaved: () -> Unit) = mutate {
        client.personal.createCollection(CollectionCreate(name.trim())).value()
        if (section == Section.COLLECTIONS) page = 1
        onSaved()
    }

    suspend fun collectionOptions(id: UUID): List<CollectionOption>? {
        error = null
        return try {
            client.personal.listCollectionOptions(id).value()
        } catch (e: Exception) {
            failure(e)
            null
        }
    }

    fun saveCollections(id: UUID, changes: List<MembershipChange>, onSaved: () -> Unit, onConflict: () -> Unit) {
        if (detail?.id != id) return
        if (changes.isEmpty()) return onSaved()
        mutate {
            val joined = try {
                client.personal.updateMediaCollections(id, MembershipPatch(changes)).value()
            } catch (e: ApiFailure) {
                if (e.status == 409 || e.status == 404) onConflict()
                throw e
            }
            detail = detail?.copy(collections = joined)
            onSaved()
        }
    }
    override fun onCleared() { client.cancel(); super.onCleared() }
}
