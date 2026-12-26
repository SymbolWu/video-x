package com.wuxinbo.videox.api.apis

import com.wuxinbo.videox.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.squareup.moshi.Json

import com.wuxinbo.videox.api.models.ArchiveEntry
import com.wuxinbo.videox.api.models.ArtworkFrame
import com.wuxinbo.videox.api.models.ArtworkFrameRequest
import com.wuxinbo.videox.api.models.BrowseFacts
import com.wuxinbo.videox.api.models.Category
import com.wuxinbo.videox.api.models.CategoryCreate
import com.wuxinbo.videox.api.models.CategoryPatch
import com.wuxinbo.videox.api.models.CategoryVisibility
import com.wuxinbo.videox.api.models.DictionaryChoicePage
import com.wuxinbo.videox.api.models.DictionaryEdit
import com.wuxinbo.videox.api.models.DictionaryEntry
import com.wuxinbo.videox.api.models.DictionaryWrite
import com.wuxinbo.videox.api.models.EditionCheck
import com.wuxinbo.videox.api.models.EditionRestore
import com.wuxinbo.videox.api.models.ErrorResponse
import com.wuxinbo.videox.api.models.Franchise
import com.wuxinbo.videox.api.models.FranchiseCreate
import com.wuxinbo.videox.api.models.FranchisePage
import com.wuxinbo.videox.api.models.FranchisePatch
import com.wuxinbo.videox.api.models.FranchiseProfile
import com.wuxinbo.videox.api.models.ManagementMediaPage
import com.wuxinbo.videox.api.models.ManagementStudioPage
import com.wuxinbo.videox.api.models.MediaDetail
import com.wuxinbo.videox.api.models.MediaPage
import com.wuxinbo.videox.api.models.MediaPatch
import com.wuxinbo.videox.api.models.Person
import com.wuxinbo.videox.api.models.PersonCreate
import com.wuxinbo.videox.api.models.PersonPage
import com.wuxinbo.videox.api.models.PersonPatch
import com.wuxinbo.videox.api.models.PersonProfile
import com.wuxinbo.videox.api.models.RevisionInput
import com.wuxinbo.videox.api.models.ScanResult
import com.wuxinbo.videox.api.models.SpecialDetail
import com.wuxinbo.videox.api.models.SpecialEdit
import com.wuxinbo.videox.api.models.SpecialManagement
import com.wuxinbo.videox.api.models.SpecialPage
import com.wuxinbo.videox.api.models.SubtitleContent
import com.wuxinbo.videox.api.models.SubtitleFile
import com.wuxinbo.videox.api.models.SubtitleList
import com.wuxinbo.videox.api.models.SubtitleRemove
import com.wuxinbo.videox.api.models.SubtitleWrite
import com.wuxinbo.videox.api.models.TagTopic
import com.wuxinbo.videox.api.models.TagTopicCreate
import com.wuxinbo.videox.api.models.TagTopicEdit

interface CatalogApi {
    /**
     * POST api/media/{id}/editions/{editionId}/check
     * 重新检测版本文件
     * 检查登记路径上的原文件，并返回检测结果。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 作品 ID
     * @param editionId 播放版本 ID
     * @param revisionInput  (optional)
     * @return [EditionCheck]
     */
    @POST("api/media/{id}/editions/{editionId}/check")
    suspend fun checkEditionFile(@Path("id") id: java.util.UUID, @Path("editionId") editionId: java.util.UUID, @Body revisionInput: RevisionInput? = null): Response<EditionCheck>

    /**
     * POST api/categories
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param categoryCreate  (optional)
     * @return [Category]
     */
    @POST("api/categories")
    suspend fun createCategory(@Body categoryCreate: CategoryCreate? = null): Response<Category>

    /**
     * POST api/dictionary
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param dictionaryWrite  (optional)
     * @return [ScanResult]
     */
    @POST("api/dictionary")
    suspend fun createDictionaryEntry(@Body dictionaryWrite: DictionaryWrite? = null): Response<ScanResult>

    /**
     * POST api/franchises
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param franchiseCreate  (optional)
     * @return [Franchise]
     */
    @POST("api/franchises")
    suspend fun createFranchise(@Body franchiseCreate: FranchiseCreate? = null): Response<Franchise>

    /**
     * POST api/people
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param personCreate  (optional)
     * @return [Person]
     */
    @POST("api/people")
    suspend fun createPerson(@Body personCreate: PersonCreate? = null): Response<Person>

    /**
     * POST api/tag-topics
     * 新增标签主题
     * 在指定分类下创建一个空主题。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param tagTopicCreate  (optional)
     * @return [TagTopic]
     */
    @POST("api/tag-topics")
    suspend fun createTagTopic(@Body tagTopicCreate: TagTopicCreate? = null): Response<TagTopic>

    /**
     * PATCH api/dictionary/{id}
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 
     * @param dictionaryEdit  (optional)
     * @return [ScanResult]
     */
    @PATCH("api/dictionary/{id}")
    suspend fun editDictionaryEntry(@Path("id") id: java.util.UUID, @Body dictionaryEdit: DictionaryEdit? = null): Response<ScanResult>

    /**
     * PATCH api/manage/specials/{id}
     * 更新特辑资料与作品顺序
     * 校验版本后更新特辑本身。封面传空值恢复自动选图。提交排序时须包含全部作品。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 特辑 ID
     * @param specialEdit  (optional)
     * @return [SpecialManagement]
     */
    @PATCH("api/manage/specials/{id}")
    suspend fun editSpecial(@Path("id") id: java.util.UUID, @Body specialEdit: SpecialEdit? = null): Response<SpecialManagement>

    /**
     * PATCH api/tag-topics/{id}
     * 编辑标签主题
     * 修改名称或启用状态，保留标签及影片关联。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 主题 ID
     * @param tagTopicEdit  (optional)
     * @return [TagTopic]
     */
    @PATCH("api/tag-topics/{id}")
    suspend fun editTagTopic(@Path("id") id: java.util.UUID, @Body tagTopicEdit: TagTopicEdit? = null): Response<TagTopic>

    /**
     * POST api/art/frame
     * 从已绑定的草稿或版本提取单帧，不写入素材或播放记录
     * 缩略图按文件段相对位置取样，高清图按微秒时间点定位。逐帧操作使用上次返回的实际帧时间。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *  - 503: Default Response
     *
     * @param artworkFrameRequest  (optional)
     * @return [ArtworkFrame]
     */
    @POST("api/art/frame")
    suspend fun extractArtworkFrame(@Body artworkFrameRequest: ArtworkFrameRequest? = null): Response<ArtworkFrame>

    /**
     * GET api/browse/facts
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @return [BrowseFacts]
     */
    @GET("api/browse/facts")
    suspend fun getBrowseFacts(): Response<BrowseFacts>

    /**
     * GET api/franchises/{id}
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 
     * @return [FranchiseProfile]
     */
    @GET("api/franchises/{id}")
    suspend fun getFranchiseProfile(@Path("id") id: java.util.UUID): Response<FranchiseProfile>

    /**
     * GET api/media/{id}
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 
     * @return [MediaDetail]
     */
    @GET("api/media/{id}")
    suspend fun getMedia(@Path("id") id: java.util.UUID): Response<MediaDetail>

    /**
     * GET api/people/{id}
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 
     * @return [PersonProfile]
     */
    @GET("api/people/{id}")
    suspend fun getPersonProfile(@Path("id") id: java.util.UUID): Response<PersonProfile>

    /**
     * GET api/specials/{id}
     * 特辑目录
     * 按展示顺序返回已发布短片、人物、观看状态和首选播放项。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 特辑 ID
     * @param grouped 按作品展示容器与分集，默认平铺可播放视频 (optional)
     * @return [SpecialDetail]
     */
    @GET("api/specials/{id}")
    suspend fun getSpecial(@Path("id") id: java.util.UUID, @Query("grouped") grouped: kotlin.Boolean? = null): Response<SpecialDetail>

    /**
     * GET api/editions/{id}/subtitles/{subtitleId}
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *
     * @param id 
     * @param subtitleId 
     * @return [SubtitleContent]
     */
    @GET("api/editions/{id}/subtitles/{subtitleId}")
    suspend fun getSubtitle(@Path("id") id: java.util.UUID, @Path("subtitleId") subtitleId: java.util.UUID): Response<SubtitleContent>

    /**
     * GET api/catalog/archive
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @return [kotlin.collections.List<ArchiveEntry>]
     */
    @GET("api/catalog/archive")
    suspend fun listArchive(): Response<kotlin.collections.List<ArchiveEntry>>

    /**
     * GET api/categories
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @return [kotlin.collections.List<Category>]
     */
    @GET("api/categories")
    suspend fun listCategories(): Response<kotlin.collections.List<Category>>

    /**
     * GET api/dictionary
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @return [kotlin.collections.List<DictionaryEntry>]
     */
    @GET("api/dictionary")
    suspend fun listDictionary(): Response<kotlin.collections.List<DictionaryEntry>>


    /**
    * enum for parameter kind
    */
    enum class KindListDictionaryChoices(val value: kotlin.String) {
        @Json(name = "tag") TAG("tag"),
        @Json(name = "studio") STUDIO("studio")
    }


    /**
    * enum for parameter direction
    */
    enum class DirectionListDictionaryChoices(val value: kotlin.String) {
        @Json(name = "asc") ASC("asc"),
        @Json(name = "desc") DESC("desc")
    }

    /**
     * GET api/dictionary/choices
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param kind 
     * @param q  (optional)
     * @param categoryId  (optional)
     * @param direction  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @param ids  (optional)
     * @return [DictionaryChoicePage]
     */
    @GET("api/dictionary/choices")
    suspend fun listDictionaryChoices(@Query("kind") kind: KindListDictionaryChoices, @Query("q") q: kotlin.String? = null, @Query("categoryId") categoryId: java.util.UUID? = null, @Query("direction") direction: DirectionListDictionaryChoices? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("ids") ids: kotlin.String? = null): Response<DictionaryChoicePage>


    /**
    * enum for parameter direction
    */
    enum class DirectionListFranchises(val value: kotlin.String) {
        @Json(name = "asc") ASC("asc"),
        @Json(name = "desc") DESC("desc")
    }


    /**
    * enum for parameter sort
    */
    enum class SortListFranchises(val value: kotlin.String) {
        @Json(name = "createdAt") CREATED_AT("createdAt"),
        @Json(name = "name") NAME("name"),
        @Json(name = "count") COUNT("count")
    }

    /**
     * GET api/franchises
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param q  (optional)
     * @param categoryId  (optional)
     * @param direction  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @param sort  (optional)
     * @return [FranchisePage]
     */
    @GET("api/franchises")
    suspend fun listFranchises(@Query("q") q: kotlin.String? = null, @Query("categoryId") categoryId: java.util.UUID? = null, @Query("direction") direction: DirectionListFranchises? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("sort") sort: SortListFranchises? = null): Response<FranchisePage>


    /**
    * enum for parameter direction
    */
    enum class DirectionListManagementMedia(val value: kotlin.String) {
        @Json(name = "asc") ASC("asc"),
        @Json(name = "desc") DESC("desc")
    }


    /**
    * enum for parameter sort
    */
    enum class SortListManagementMedia(val value: kotlin.String) {
        @Json(name = "createdAt") CREATED_AT("createdAt"),
        @Json(name = "name") NAME("name"),
        @Json(name = "year") YEAR("year"),
        @Json(name = "rating") RATING("rating"),
        @Json(name = "lastPlayed") LAST_PLAYED("lastPlayed")
    }


    /**
    * enum for parameter resolution
    */
    enum class ResolutionListManagementMedia(val value: kotlin.String) {
        @Json(name = "2160p") _2160P("2160p"),
        @Json(name = "1080p") _1080P("1080p"),
        @Json(name = "720p") _720P("720p"),
        @Json(name = "576p") _576P("576p"),
        @Json(name = "480p") _480P("480p"),
        @Json(name = "below360p") BELOW360P("below360p"),
        @Json(name = "unknown") UNKNOWN("unknown")
    }


    /**
    * enum for parameter chineseSubtitles
    */
    enum class ChineseSubtitlesListManagementMedia(val value: kotlin.String) {
        @Json(name = "supported") SUPPORTED("supported"),
        @Json(name = "unsupported") UNSUPPORTED("unsupported"),
        @Json(name = "unknown") UNKNOWN("unknown")
    }

    /**
     * GET api/manage/media
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param q  (optional)
     * @param categoryId  (optional)
     * @param direction  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @param favorite  (optional)
     * @param watched  (optional)
     * @param year  (optional)
     * @param ratingMin  (optional)
     * @param unrated  (optional)
     * @param resumable  (optional)
     * @param personal  (optional)
     * @param episodesOnly  (optional)
     * @param includeEpisodes  (optional)
     * @param sort  (optional)
     * @param actorId  (optional)
     * @param franchiseId  (optional)
     * @param collectionId  (optional)
     * @param resolution Resolution tier of the default edition. (optional)
     * @param chineseSubtitles Catalog&#39;s Chinese support flag, as recorded in the film&#39;s metadata. (optional)
     * @return [ManagementMediaPage]
     */
    @GET("api/manage/media")
    suspend fun listManagementMedia(@Query("q") q: kotlin.String? = null, @Query("categoryId") categoryId: java.util.UUID? = null, @Query("direction") direction: DirectionListManagementMedia? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("favorite") favorite: kotlin.Boolean? = null, @Query("watched") watched: kotlin.Boolean? = null, @Query("year") year: kotlin.Int? = null, @Query("ratingMin") ratingMin: kotlin.Int? = null, @Query("unrated") unrated: kotlin.Boolean? = null, @Query("resumable") resumable: kotlin.Boolean? = null, @Query("personal") personal: kotlin.Boolean? = null, @Query("episodesOnly") episodesOnly: kotlin.Boolean? = null, @Query("includeEpisodes") includeEpisodes: kotlin.Boolean? = null, @Query("sort") sort: SortListManagementMedia? = null, @Query("actorId") actorId: java.util.UUID? = null, @Query("franchiseId") franchiseId: java.util.UUID? = null, @Query("collectionId") collectionId: java.util.UUID? = null, @Query("resolution") resolution: ResolutionListManagementMedia? = null, @Query("chineseSubtitles") chineseSubtitles: ChineseSubtitlesListManagementMedia? = null): Response<ManagementMediaPage>


    /**
    * enum for parameter direction
    */
    enum class DirectionListManagementSpecials(val value: kotlin.String) {
        @Json(name = "asc") ASC("asc"),
        @Json(name = "desc") DESC("desc")
    }


    /**
    * enum for parameter sort
    */
    enum class SortListManagementSpecials(val value: kotlin.String) {
        @Json(name = "createdAt") CREATED_AT("createdAt"),
        @Json(name = "name") NAME("name"),
        @Json(name = "count") COUNT("count")
    }

    /**
     * GET api/manage/specials
     * 录入可选特辑
     * 包含尚无已发布短片的特辑，供录入时追加成员。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param q  (optional)
     * @param categoryId  (optional)
     * @param direction  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @param sort  (optional)
     * @param grouped 按作品展示容器与分集，默认平铺可播放视频 (optional)
     * @return [SpecialPage]
     */
    @GET("api/manage/specials")
    suspend fun listManagementSpecials(@Query("q") q: kotlin.String? = null, @Query("categoryId") categoryId: java.util.UUID? = null, @Query("direction") direction: DirectionListManagementSpecials? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("sort") sort: SortListManagementSpecials? = null, @Query("grouped") grouped: kotlin.Boolean? = null): Response<SpecialPage>


    /**
    * enum for parameter direction
    */
    enum class DirectionListManagementStudios(val value: kotlin.String) {
        @Json(name = "asc") ASC("asc"),
        @Json(name = "desc") DESC("desc")
    }


    /**
    * enum for parameter sort
    */
    enum class SortListManagementStudios(val value: kotlin.String) {
        @Json(name = "createdAt") CREATED_AT("createdAt"),
        @Json(name = "count") COUNT("count")
    }

    /**
     * GET api/manage/organizations
     * 分页查询片商
     * 按名称或说明搜索，按是否关联作品筛选，支持创建时间和作品数量排序。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param q  (optional)
     * @param direction  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @param sort  (optional)
     * @param hasWorks  (optional)
     * @return [ManagementStudioPage]
     */
    @GET("api/manage/organizations")
    suspend fun listManagementStudios(@Query("q") q: kotlin.String? = null, @Query("direction") direction: DirectionListManagementStudios? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("sort") sort: SortListManagementStudios? = null, @Query("hasWorks") hasWorks: kotlin.Boolean? = null): Response<ManagementStudioPage>


    /**
    * enum for parameter direction
    */
    enum class DirectionListMedia(val value: kotlin.String) {
        @Json(name = "asc") ASC("asc"),
        @Json(name = "desc") DESC("desc")
    }


    /**
    * enum for parameter sort
    */
    enum class SortListMedia(val value: kotlin.String) {
        @Json(name = "createdAt") CREATED_AT("createdAt"),
        @Json(name = "name") NAME("name"),
        @Json(name = "year") YEAR("year"),
        @Json(name = "rating") RATING("rating"),
        @Json(name = "lastPlayed") LAST_PLAYED("lastPlayed")
    }

    /**
     * GET api/media
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param q  (optional)
     * @param categoryId  (optional)
     * @param direction  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @param favorite  (optional)
     * @param watched  (optional)
     * @param year  (optional)
     * @param ratingMin  (optional)
     * @param unrated  (optional)
     * @param resumable  (optional)
     * @param personal  (optional)
     * @param episodesOnly  (optional)
     * @param includeEpisodes  (optional)
     * @param sort  (optional)
     * @param actorId  (optional)
     * @param franchiseId  (optional)
     * @param collectionId  (optional)
     * @return [MediaPage]
     */
    @GET("api/media")
    suspend fun listMedia(@Query("q") q: kotlin.String? = null, @Query("categoryId") categoryId: java.util.UUID? = null, @Query("direction") direction: DirectionListMedia? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("favorite") favorite: kotlin.Boolean? = null, @Query("watched") watched: kotlin.Boolean? = null, @Query("year") year: kotlin.Int? = null, @Query("ratingMin") ratingMin: kotlin.Int? = null, @Query("unrated") unrated: kotlin.Boolean? = null, @Query("resumable") resumable: kotlin.Boolean? = null, @Query("personal") personal: kotlin.Boolean? = null, @Query("episodesOnly") episodesOnly: kotlin.Boolean? = null, @Query("includeEpisodes") includeEpisodes: kotlin.Boolean? = null, @Query("sort") sort: SortListMedia? = null, @Query("actorId") actorId: java.util.UUID? = null, @Query("franchiseId") franchiseId: java.util.UUID? = null, @Query("collectionId") collectionId: java.util.UUID? = null): Response<MediaPage>


    /**
    * enum for parameter direction
    */
    enum class DirectionListPeople(val value: kotlin.String) {
        @Json(name = "asc") ASC("asc"),
        @Json(name = "desc") DESC("desc")
    }


    /**
    * enum for parameter sort
    */
    enum class SortListPeople(val value: kotlin.String) {
        @Json(name = "createdAt") CREATED_AT("createdAt"),
        @Json(name = "name") NAME("name"),
        @Json(name = "count") COUNT("count"),
        @Json(name = "favoritedAt") FAVORITED_AT("favoritedAt")
    }


    /**
    * enum for parameter gender
    */
    enum class GenderListPeople(val value: kotlin.String) {
        @Json(name = "unknown") UNKNOWN("unknown"),
        @Json(name = "female") FEMALE("female"),
        @Json(name = "male") MALE("male"),
        @Json(name = "other") OTHER("other")
    }

    /**
     * GET api/people
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param q  (optional)
     * @param categoryId  (optional)
     * @param direction  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @param sort  (optional)
     * @param favorite  (optional)
     * @param gender  (optional)
     * @return [PersonPage]
     */
    @GET("api/people")
    suspend fun listPeople(@Query("q") q: kotlin.String? = null, @Query("categoryId") categoryId: java.util.UUID? = null, @Query("direction") direction: DirectionListPeople? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("sort") sort: SortListPeople? = null, @Query("favorite") favorite: kotlin.Boolean? = null, @Query("gender") gender: GenderListPeople? = null): Response<PersonPage>


    /**
    * enum for parameter direction
    */
    enum class DirectionListSpecials(val value: kotlin.String) {
        @Json(name = "asc") ASC("asc"),
        @Json(name = "desc") DESC("desc")
    }


    /**
    * enum for parameter sort
    */
    enum class SortListSpecials(val value: kotlin.String) {
        @Json(name = "createdAt") CREATED_AT("createdAt"),
        @Json(name = "name") NAME("name"),
        @Json(name = "count") COUNT("count")
    }

    /**
     * GET api/specials
     * 观看端特辑列表
     * 按分类和关键词分页，仅显示已有公开成员的特辑。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param q  (optional)
     * @param categoryId  (optional)
     * @param direction  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @param sort  (optional)
     * @param grouped 按作品展示容器与分集，默认平铺可播放视频 (optional)
     * @return [SpecialPage]
     */
    @GET("api/specials")
    suspend fun listSpecials(@Query("q") q: kotlin.String? = null, @Query("categoryId") categoryId: java.util.UUID? = null, @Query("direction") direction: DirectionListSpecials? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("sort") sort: SortListSpecials? = null, @Query("grouped") grouped: kotlin.Boolean? = null): Response<SpecialPage>

    /**
     * GET api/editions/{id}/subtitles
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *
     * @param id 
     * @return [SubtitleList]
     */
    @GET("api/editions/{id}/subtitles")
    suspend fun listSubtitles(@Path("id") id: java.util.UUID): Response<SubtitleList>

    /**
     * GET api/tag-topics
     * 列出各分类下的标签主题
     * 包括空主题和已禁用的主题。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @return [kotlin.collections.List<TagTopic>]
     */
    @GET("api/tag-topics")
    suspend fun listTagTopics(): Response<kotlin.collections.List<TagTopic>>

    /**
     * GET api/manage/specials/{id}
     * 特辑管理详情
     * 按作品返回已发布内容、待发布草稿和可选封面，分集容器占一个位置。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 特辑 ID
     * @return [SpecialManagement]
     */
    @GET("api/manage/specials/{id}")
    suspend fun manageSpecial(@Path("id") id: java.util.UUID): Response<SpecialManagement>

    /**
     * POST api/subtitles/preview
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *
     * @param subtitleFile  (optional)
     * @return [SubtitleContent]
     */
    @POST("api/subtitles/preview")
    suspend fun previewSubtitle(@Body subtitleFile: SubtitleFile? = null): Response<SubtitleContent>

    /**
     * POST api/editions/{id}/subtitles/remove
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *
     * @param id 
     * @param subtitleRemove  (optional)
     * @return [SubtitleList]
     */
    @POST("api/editions/{id}/subtitles/remove")
    suspend fun removeSubtitle(@Path("id") id: java.util.UUID, @Body subtitleRemove: SubtitleRemove? = null): Response<SubtitleList>

    /**
     * PATCH api/categories/{id}
     * 编辑分类名称
     * 按版本更新分类名称，保留显示状态、层级和已有的资料关联。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 分类 ID
     * @param categoryPatch  (optional)
     * @return [Category]
     */
    @PATCH("api/categories/{id}")
    suspend fun renameCategory(@Path("id") id: java.util.UUID, @Body categoryPatch: CategoryPatch? = null): Response<Category>

    /**
     * POST api/media/{id}/editions/{editionId}/restore
     * 恢复被替换的版本
     * 检测原文件通过后，将原版本恢复到播放列表。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 作品 ID
     * @param editionId 播放版本 ID
     * @param revisionInput  (optional)
     * @return [EditionRestore]
     */
    @POST("api/media/{id}/editions/{editionId}/restore")
    suspend fun restoreEditionFile(@Path("id") id: java.util.UUID, @Path("editionId") editionId: java.util.UUID, @Body revisionInput: RevisionInput? = null): Response<EditionRestore>

    /**
     * POST api/editions/{id}/subtitles
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *
     * @param id 
     * @param subtitleWrite  (optional)
     * @return [SubtitleList]
     */
    @POST("api/editions/{id}/subtitles")
    suspend fun saveSubtitle(@Path("id") id: java.util.UUID, @Body subtitleWrite: SubtitleWrite? = null): Response<SubtitleList>

    /**
     * PATCH api/categories/{id}/visibility
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 
     * @param categoryVisibility  (optional)
     * @return [Category]
     */
    @PATCH("api/categories/{id}/visibility")
    suspend fun setCategoryVisibility(@Path("id") id: java.util.UUID, @Body categoryVisibility: CategoryVisibility? = null): Response<Category>

    /**
     * POST api/media/{id}/editions/{editionId}/default
     * 设置默认播放版本
     * 更改作品的默认播放标记，保留各版本的播放进度。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 作品 ID
     * @param editionId 播放版本 ID
     * @param revisionInput  (optional)
     * @return [MediaDetail]
     */
    @POST("api/media/{id}/editions/{editionId}/default")
    suspend fun setDefaultEdition(@Path("id") id: java.util.UUID, @Path("editionId") editionId: java.util.UUID, @Body revisionInput: RevisionInput? = null): Response<MediaDetail>

    /**
     * PATCH api/franchises/{id}
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 
     * @param franchisePatch  (optional)
     * @return [Franchise]
     */
    @PATCH("api/franchises/{id}")
    suspend fun updateFranchise(@Path("id") id: java.util.UUID, @Body franchisePatch: FranchisePatch? = null): Response<Franchise>

    /**
     * PATCH api/media/{id}
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 
     * @param mediaPatch  (optional)
     * @return [MediaDetail]
     */
    @PATCH("api/media/{id}")
    suspend fun updateMedia(@Path("id") id: java.util.UUID, @Body mediaPatch: MediaPatch? = null): Response<MediaDetail>

    /**
     * PATCH api/people/{id}
     * 
     * 
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 
     * @param personPatch  (optional)
     * @return [Person]
     */
    @PATCH("api/people/{id}")
    suspend fun updatePerson(@Path("id") id: java.util.UUID, @Body personPatch: PersonPatch? = null): Response<Person>

}
