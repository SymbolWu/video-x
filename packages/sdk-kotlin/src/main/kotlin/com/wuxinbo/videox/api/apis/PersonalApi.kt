package com.wuxinbo.videox.api.apis

import com.wuxinbo.videox.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.squareup.moshi.Json

import com.wuxinbo.videox.api.models.Collection
import com.wuxinbo.videox.api.models.CollectionCreate
import com.wuxinbo.videox.api.models.CollectionItems
import com.wuxinbo.videox.api.models.CollectionOption
import com.wuxinbo.videox.api.models.CollectionPatch
import com.wuxinbo.videox.api.models.CollectionRef
import com.wuxinbo.videox.api.models.DailyPicks
import com.wuxinbo.videox.api.models.DrawInput
import com.wuxinbo.videox.api.models.DrawResult
import com.wuxinbo.videox.api.models.ErrorResponse
import com.wuxinbo.videox.api.models.HistoryPage
import com.wuxinbo.videox.api.models.ManagementCollection
import com.wuxinbo.videox.api.models.ManagementCollectionPage
import com.wuxinbo.videox.api.models.MediaDetail
import com.wuxinbo.videox.api.models.MediaStatePatch
import com.wuxinbo.videox.api.models.MembershipPatch
import com.wuxinbo.videox.api.models.Person
import com.wuxinbo.videox.api.models.PersonFavorite
import com.wuxinbo.videox.api.models.PlaybackVisitPage
import com.wuxinbo.videox.api.models.RecentFranchise
import com.wuxinbo.videox.api.models.RecentFranchiseInput

interface PersonalApi {
    /**
     * POST api/collections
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
     * @param collectionCreate  (optional)
     * @return [Collection]
     */
    @POST("api/collections")
    suspend fun createCollection(@Body collectionCreate: CollectionCreate? = null): Response<Collection>

    /**
     * POST api/discover/draw
     * 随机选片
     * 首次提交数量和筛选条件，换批时同时传入会话和当前批次。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 410: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param drawInput  (optional)
     * @return [DrawResult]
     */
    @POST("api/discover/draw")
    suspend fun drawFilms(@Body drawInput: DrawInput? = null): Response<DrawResult>

    /**
     * PATCH api/collections/{id}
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
     * @param collectionPatch  (optional)
     * @return [Collection]
     */
    @PATCH("api/collections/{id}")
    suspend fun editCollection(@Path("id") id: java.util.UUID, @Body collectionPatch: CollectionPatch? = null): Response<Collection>

    /**
     * GET api/discover/daily
     * 每日推荐
     * 返回当前用户本期有序片单和下次换期时间。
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
     * @return [DailyPicks]
     */
    @GET("api/discover/daily")
    suspend fun getDailyPicks(): Response<DailyPicks>

    /**
     * GET api/discover/draw/{id}
     * 查看本轮选片
     * 返回最近一次选片结果，不推进批次。
     * Responses:
     *  - 200: Default Response
     *  - 400: Default Response
     *  - 401: Default Response
     *  - 403: Default Response
     *  - 404: Default Response
     *  - 409: Default Response
     *  - 410: Default Response
     *  - 413: Default Response
     *  - 415: Default Response
     *  - 429: Default Response
     *  - 500: Default Response
     *
     * @param id 选片会话 ID
     * @return [DrawResult]
     */
    @GET("api/discover/draw/{id}")
    suspend fun getFilmDraw(@Path("id") id: java.util.UUID): Response<DrawResult>

    /**
     * GET api/discover/history/{id}
     * 单片播放记录
     * 按时间倒序分页读取实际起播的版本和位置。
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
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @return [PlaybackVisitPage]
     */
    @GET("api/discover/history/{id}")
    suspend fun getFilmVisits(@Path("id") id: java.util.UUID, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24): Response<PlaybackVisitPage>

    /**
     * GET api/manage/collections/{id}
     * 读取我的收藏夹资料
     * 返回收藏夹名称、说明、版本、封面和可见影片数量，影片列表按收藏夹 ID 另行查询。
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
     * @param id 收藏夹 ID
     * @return [ManagementCollection]
     */
    @GET("api/manage/collections/{id}")
    suspend fun getManagementCollection(@Path("id") id: java.util.UUID): Response<ManagementCollection>

    /**
     * GET api/discover/recent-franchise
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
     * @return [RecentFranchise]
     */
    @GET("api/discover/recent-franchise")
    suspend fun getRecentFranchise(): Response<RecentFranchise>

    /**
     * GET api/discover/history
     * 最近观看
     * 按作品去重，最近播放的作品排在前面。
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
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @return [HistoryPage]
     */
    @GET("api/discover/history")
    suspend fun getWatchHistory(@Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24): Response<HistoryPage>

    /**
     * GET api/media/{id}/collections
     * 读取加入收藏夹选项
     * 一次返回全部有效收藏夹的摘要和当前影片的选中状态，不包含成员列表。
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
     * @param id 当前影片 ID
     * @return [kotlin.collections.List<CollectionOption>]
     */
    @GET("api/media/{id}/collections")
    suspend fun listCollectionOptions(@Path("id") id: java.util.UUID): Response<kotlin.collections.List<CollectionOption>>

    /**
     * GET api/collections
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
     * @return [kotlin.collections.List<Collection>]
     */
    @GET("api/collections")
    suspend fun listCollections(): Response<kotlin.collections.List<Collection>>


    /**
    * enum for parameter direction
    */
    enum class DirectionListManagementCollections(val value: kotlin.String) {
        @Json(name = "asc") ASC("asc"),
        @Json(name = "desc") DESC("desc")
    }


    /**
    * enum for parameter sort
    */
    enum class SortListManagementCollections(val value: kotlin.String) {
        @Json(name = "createdAt") CREATED_AT("createdAt"),
        @Json(name = "count") COUNT("count")
    }

    /**
     * GET api/manage/collections
     * 分页查询我的收藏夹
     * 按名称或说明搜索，支持按创建时间或可见影片数量排序，默认按创建时间降序。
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
     * @return [ManagementCollectionPage]
     */
    @GET("api/manage/collections")
    suspend fun listManagementCollections(@Query("q") q: kotlin.String? = null, @Query("direction") direction: DirectionListManagementCollections? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("sort") sort: SortListManagementCollections? = null): Response<ManagementCollectionPage>

    /**
     * PUT api/collections/{id}/items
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
     * @param collectionItems  (optional)
     * @return [Collection]
     */
    @PUT("api/collections/{id}/items")
    suspend fun setCollectionItems(@Path("id") id: java.util.UUID, @Body collectionItems: CollectionItems? = null): Response<Collection>

    /**
     * PUT api/people/{id}/favorite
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
     * @param personFavorite  (optional)
     * @return [Person]
     */
    @PUT("api/people/{id}/favorite")
    suspend fun setPersonFavorite(@Path("id") id: java.util.UUID, @Body personFavorite: PersonFavorite? = null): Response<Person>

    /**
     * PUT api/discover/recent-franchise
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
     * @param recentFranchiseInput  (optional)
     * @return [RecentFranchise]
     */
    @PUT("api/discover/recent-franchise")
    suspend fun setRecentFranchise(@Body recentFranchiseInput: RecentFranchiseInput? = null): Response<RecentFranchise>

    /**
     * PATCH api/manage/collections/{id}
     * 编辑收藏夹资料
     * 校验版本后更新名称与说明，返回更新后的收藏夹摘要。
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
     * @param id 收藏夹 ID
     * @param collectionPatch  (optional)
     * @return [ManagementCollection]
     */
    @PATCH("api/manage/collections/{id}")
    suspend fun updateManagementCollection(@Path("id") id: java.util.UUID, @Body collectionPatch: CollectionPatch? = null): Response<ManagementCollection>

    /**
     * PATCH api/media/{id}/collections
     * 修改当前影片所属的收藏夹
     * 只提交勾选有变化的收藏夹。原子校验版本并更新，返回当前影片所属的收藏夹。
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
     * @param id 当前影片 ID
     * @param membershipPatch  (optional)
     * @return [kotlin.collections.List<CollectionRef>]
     */
    @PATCH("api/media/{id}/collections")
    suspend fun updateMediaCollections(@Path("id") id: java.util.UUID, @Body membershipPatch: MembershipPatch? = null): Response<kotlin.collections.List<CollectionRef>>

    /**
     * PATCH api/media/{id}/state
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
     * @param mediaStatePatch  (optional)
     * @return [MediaDetail]
     */
    @PATCH("api/media/{id}/state")
    suspend fun updateMediaState(@Path("id") id: java.util.UUID, @Body mediaStatePatch: MediaStatePatch? = null): Response<MediaDetail>

}
