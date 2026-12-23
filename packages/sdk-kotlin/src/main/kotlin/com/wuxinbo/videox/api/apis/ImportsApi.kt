package com.wuxinbo.videox.api.apis

import com.wuxinbo.videox.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.squareup.moshi.Json

import com.wuxinbo.videox.api.models.AppendEditionFile
import com.wuxinbo.videox.api.models.ApplyLookup
import com.wuxinbo.videox.api.models.BindFile
import com.wuxinbo.videox.api.models.CheckReplacementName
import com.wuxinbo.videox.api.models.CreateTargetDirectory
import com.wuxinbo.videox.api.models.DeleteDrafts
import com.wuxinbo.videox.api.models.DirectoryView
import com.wuxinbo.videox.api.models.DownloadDirectory
import com.wuxinbo.videox.api.models.DraftJavdbUrl
import com.wuxinbo.videox.api.models.ErrorResponse
import com.wuxinbo.videox.api.models.FillDraftMetadata
import com.wuxinbo.videox.api.models.GeneratedStills
import com.wuxinbo.videox.api.models.GroupInput
import com.wuxinbo.videox.api.models.ImportBatches
import com.wuxinbo.videox.api.models.ImportEdit
import com.wuxinbo.videox.api.models.ImportFileDate
import com.wuxinbo.videox.api.models.ImportQueue
import com.wuxinbo.videox.api.models.ImportRow
import com.wuxinbo.videox.api.models.ImportSummary
import com.wuxinbo.videox.api.models.InspectAppendEdition
import com.wuxinbo.videox.api.models.InspectReplacement
import com.wuxinbo.videox.api.models.JavdbCookie
import com.wuxinbo.videox.api.models.JavdbSessionStatus
import com.wuxinbo.videox.api.models.LocalIdentifierPreview
import com.wuxinbo.videox.api.models.ManualFile
import com.wuxinbo.videox.api.models.NewDraft
import com.wuxinbo.videox.api.models.PlanCount
import com.wuxinbo.videox.api.models.PublishEdition
import com.wuxinbo.videox.api.models.RemoveSpecialDrafts
import com.wuxinbo.videox.api.models.ReplacementFileInfo
import com.wuxinbo.videox.api.models.ReplacementNameCheck
import com.wuxinbo.videox.api.models.RevisionInput
import com.wuxinbo.videox.api.models.RunLookup
import com.wuxinbo.videox.api.models.ScanResult
import com.wuxinbo.videox.api.models.SelectedImport
import com.wuxinbo.videox.api.models.SourceProvider
import com.wuxinbo.videox.api.models.SpecialInput
import com.wuxinbo.videox.api.models.SpecialRef
import com.wuxinbo.videox.api.models.SubmitAppendEdition
import com.wuxinbo.videox.api.models.SubmitReplacement
import com.wuxinbo.videox.api.models.TargetDirectoryResult
import com.wuxinbo.videox.api.models.TargetPlan

interface ImportsApi {
    /**
     * POST api/imports/{id}/lookup/apply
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
     * @param applyLookup  (optional)
     * @return [ImportRow]
     */
    @POST("api/imports/{id}/lookup/apply")
    suspend fun applyDraftCandidate(@Path("id") id: java.util.UUID, @Body applyLookup: ApplyLookup? = null): Response<ImportRow>

    /**
     * POST api/imports/specials
     * 批量加入特辑
     * 新建或选择已有特辑，按提交顺序追加短片，可补齐缺失编号。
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
     * @param specialInput  (optional)
     * @return [SpecialRef]
     */
    @POST("api/imports/specials")
    suspend fun assignSpecial(@Body specialInput: SpecialInput? = null): Response<SpecialRef>

    /**
     * POST api/imports/{id}/file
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
     * @param bindFile  (optional)
     * @return [ImportRow]
     */
    @POST("api/imports/{id}/file")
    suspend fun bindDraftFile(@Path("id") id: java.util.UUID, @Body bindFile: BindFile? = null): Response<ImportRow>


    /**
    * enum for parameter area
    */
    enum class AreaBrowseStorageDirectory(val value: kotlin.String) {
        @Json(name = "inbox") INBOX("inbox"),
        @Json(name = "volume") VOLUME("volume"),
        @Json(name = "target") TARGET("target")
    }

    /**
     * GET api/storage/browse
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
     * @param summaryOnly  (optional)
     * @param volumeId  (optional)
     * @param area  (optional)
     * @param target  (optional)
     * @param dir  (optional)
     * @return [DirectoryView]
     */
    @GET("api/storage/browse")
    suspend fun browseStorageDirectory(@Query("summaryOnly") summaryOnly: kotlin.Boolean? = null, @Query("volumeId") volumeId: java.util.UUID? = null, @Query("area") area: AreaBrowseStorageDirectory? = null, @Query("target") target: kotlin.String? = null, @Query("dir") dir: kotlin.String? = null): Response<DirectoryView>

    /**
     * POST api/sources/javdb/session/check
     * 检测 JavDB 登录
     * 从服务端验证当前 Cookie 并返回新的登录状态。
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
     * @return [JavdbSessionStatus]
     */
    @POST("api/sources/javdb/session/check")
    suspend fun checkJavdbSession(): Response<JavdbSessionStatus>

    /**
     * POST api/media/{id}/editions/{editionId}/replacement/name
     * 检查替换文件名
     * 检查替换文件名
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
     * @param checkReplacementName  (optional)
     * @return [ReplacementNameCheck]
     */
    @POST("api/media/{id}/editions/{editionId}/replacement/name")
    suspend fun checkReplacementName(@Path("id") id: java.util.UUID, @Path("editionId") editionId: java.util.UUID, @Body checkReplacementName: CheckReplacementName? = null): Response<ReplacementNameCheck>

    /**
     * POST api/imports/drafts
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
     * @param newDraft  (optional)
     * @return [ImportRow]
     */
    @POST("api/imports/drafts")
    suspend fun createFilelessDraft(@Body newDraft: NewDraft? = null): Response<ImportRow>

    /**
     * POST api/storage/target-directories
     * 在已登记的整理位置立即创建或选用一个子目录
     * 只创建一层目录。已存在时返回实际名称，不修改草稿或移动文件。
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
     * @param createTargetDirectory  (optional)
     * @return [TargetDirectoryResult]
     */
    @POST("api/storage/target-directories")
    suspend fun createTargetDirectory(@Body createTargetDirectory: CreateTargetDirectory? = null): Response<TargetDirectoryResult>

    /**
     * POST api/imports/delete
     * 删除未发布草稿
     * 按版本整批删除所选草稿及其录入关联，保留特辑和原文件。分集容器必须整组选中。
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
     * @param deleteDrafts  (optional)
     * @return [PlanCount]
     */
    @POST("api/imports/delete")
    suspend fun deleteDrafts(@Body deleteDrafts: DeleteDrafts? = null): Response<PlanCount>

    /**
     * PUT api/imports/{id}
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
     * @param importEdit  (optional)
     * @return [ImportRow]
     */
    @PUT("api/imports/{id}")
    suspend fun editImport(@Path("id") id: java.util.UUID, @Body importEdit: ImportEdit? = null): Response<ImportRow>

    /**
     * POST api/imports/{id}/fill-metadata
     * 更新草稿的单项资料
     * 每次选择修改标题、补空白日期、追加不重复的演员、设置中文支持或保存视频封面中的一项。仅在明确覆盖时替换已有封面。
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
     * @param id 录入草稿 ID
     * @param fillDraftMetadata  (optional)
     * @return [ImportRow]
     */
    @POST("api/imports/{id}/fill-metadata")
    suspend fun fillDraftMetadata(@Path("id") id: java.util.UUID, @Body fillDraftMetadata: FillDraftMetadata? = null): Response<ImportRow>

    /**
     * POST api/imports/{id}/local-identifier
     * 为草稿补本地编号
     * 只为没有编号的普通或特辑草稿生成并保存编号，不触发抓取或发布。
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
     * @param id 录入草稿 ID
     * @param revisionInput  (optional)
     * @return [ImportRow]
     */
    @POST("api/imports/{id}/local-identifier")
    suspend fun generateSpecialIdentifier(@Path("id") id: java.util.UUID, @Body revisionInput: RevisionInput? = null): Response<ImportRow>

    /**
     * GET api/imports/{id}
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
     * @return [ImportRow]
     */
    @GET("api/imports/{id}")
    suspend fun getImport(@Path("id") id: java.util.UUID): Response<ImportRow>

    /**
     * GET api/imports/{id}/file-date
     * 读取草稿的视频文件添加时间
     * 优先返回文件加入当前文件夹的时间，无法读取时返回平台首次扫描时间。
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
     * @param id 录入草稿 ID
     * @param expectedRevision 当前草稿修订号
     * @return [ImportFileDate]
     */
    @GET("api/imports/{id}/file-date")
    suspend fun getImportFileDate(@Path("id") id: java.util.UUID, @Query("expectedRevision") expectedRevision: kotlin.Int): Response<ImportFileDate>

    /**
     * POST api/imports/groups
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
     * @param groupInput  (optional)
     * @return [ScanResult]
     */
    @POST("api/imports/groups")
    suspend fun groupDrafts(@Body groupInput: GroupInput? = null): Response<ScanResult>

    /**
     * GET api/imports/summary
     * 读取录入进度
     * 提供批次标识时统计整个批次，省略时仅统计未完成记录，包含仍需整理的已发布文件。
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
     * @param batchId  (optional)
     * @return [ImportSummary]
     */
    @GET("api/imports/summary")
    suspend fun importSummary(@Query("batchId") batchId: java.util.UUID? = null): Response<ImportSummary>

    /**
     * POST api/media/{id}/editions/inspect
     * 检查追加版本的下载文件
     * 核对下载文件并返回默认版本所在目录下的入库路径。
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
     * @param inspectAppendEdition  (optional)
     * @return [AppendEditionFile]
     */
    @POST("api/media/{id}/editions/inspect")
    suspend fun inspectAppendEdition(@Path("id") id: java.util.UUID, @Body inspectAppendEdition: InspectAppendEdition? = null): Response<AppendEditionFile>

    /**
     * POST api/media/{id}/editions/{editionId}/replacement/inspect
     * 检测下载文件
     * 检测下载文件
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
     * @param inspectReplacement  (optional)
     * @return [ReplacementFileInfo]
     */
    @POST("api/media/{id}/editions/{editionId}/replacement/inspect")
    suspend fun inspectReplacement(@Path("id") id: java.util.UUID, @Path("editionId") editionId: java.util.UUID, @Body inspectReplacement: InspectReplacement? = null): Response<ReplacementFileInfo>

    /**
     * GET api/imports/batches
     * 分页查询录入批次
     * 默认查询未完成的批次。历史只包含已全部发布并结束整理的批次。起始时间包含在内，结束时间不包含在内。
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
     * @param history  (optional)
     * @param q  (optional)
     * @param from  (optional)
     * @param until  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @return [ImportBatches]
     */
    @GET("api/imports/batches")
    suspend fun listImportBatches(@Query("history") history: kotlin.Boolean? = null, @Query("q") q: kotlin.String? = null, @Query("from") from: java.time.OffsetDateTime? = null, @Query("until") until: java.time.OffsetDateTime? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24): Response<ImportBatches>


    /**
    * enum for parameter stage
    */
    enum class StageListImports(val value: kotlin.String) {
        @Json(name = "pending") PENDING("pending"),
        @Json(name = "reviewed") REVIEWED("reviewed"),
        @Json(name = "published") PUBLISHED("published")
    }


    /**
    * enum for parameter status
    */
    enum class StatusListImports(val value: kotlin.String) {
        @Json(name = "episode") EPISODE("episode"),
        @Json(name = "all") ALL("all"),
        @Json(name = "pending") PENDING("pending"),
        @Json(name = "missing") MISSING("missing"),
        @Json(name = "blocked") BLOCKED("blocked"),
        @Json(name = "failed") FAILED("failed"),
        @Json(name = "unbound") UNBOUND("unbound"),
        @Json(name = "lookupFailed") LOOKUP_FAILED("lookupFailed"),
        @Json(name = "retrieved") RETRIEVED("retrieved"),
        @Json(name = "reviewed") REVIEWED("reviewed"),
        @Json(name = "published") PUBLISHED("published")
    }

    /**
     * GET api/imports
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
     * @param batchId  (optional)
     * @param unfinished  (optional)
     * @param groupId  (optional)
     * @param stage  (optional)
     * @param q  (optional)
     * @param page  (optional, default to 1)
     * @param pageSize  (optional, default to 24)
     * @param status  (optional)
     * @return [ImportQueue]
     */
    @GET("api/imports")
    suspend fun listImports(@Query("batchId") batchId: java.util.UUID? = null, @Query("unfinished") unfinished: kotlin.Boolean? = null, @Query("groupId") groupId: java.util.UUID? = null, @Query("stage") stage: StageListImports? = null, @Query("q") q: kotlin.String? = null, @Query("page") page: kotlin.Int? = 1, @Query("pageSize") pageSize: kotlin.Int? = 24, @Query("status") status: StatusListImports? = null): Response<ImportQueue>

    /**
     * GET api/sources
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
     * @return [kotlin.collections.List<SourceProvider>]
     */
    @GET("api/sources")
    suspend fun listSourceProviders(): Response<kotlin.collections.List<SourceProvider>>

    /**
     * POST api/imports/{id}/lookup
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
     * @param runLookup  (optional)
     * @return [ScanResult]
     */
    @POST("api/imports/{id}/lookup")
    suspend fun lookupDraftMetadata(@Path("id") id: java.util.UUID, @Body runLookup: RunLookup? = null): Response<ScanResult>

    /**
     * POST api/imports/manual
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
     * @param manualFile  (optional)
     * @return [SelectedImport]
     */
    @POST("api/imports/manual")
    suspend fun manualFile(@Body manualFile: ManualFile? = null): Response<SelectedImport>

    /**
     * POST api/imports/targets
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
     * @param targetPlan  (optional)
     * @return [PlanCount]
     */
    @POST("api/imports/targets")
    suspend fun planStorageTargets(@Body targetPlan: TargetPlan? = null): Response<PlanCount>

    /**
     * POST api/imports/{id}/local-identifier/preview
     * 生成草稿编号候选
     * 返回一个可填入编辑器的 VX 编号。保存草稿时再次查重。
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
     * @param id 录入草稿 ID
     * @param revisionInput  (optional)
     * @return [LocalIdentifierPreview]
     */
    @POST("api/imports/{id}/local-identifier/preview")
    suspend fun previewDraftIdentifier(@Path("id") id: java.util.UUID, @Body revisionInput: RevisionInput? = null): Response<LocalIdentifierPreview>

    /**
     * POST api/imports/{id}/publish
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
     * @param revisionInput  (optional)
     * @return [ImportRow]
     */
    @POST("api/imports/{id}/publish")
    suspend fun publishImport(@Path("id") id: java.util.UUID, @Body revisionInput: RevisionInput? = null): Response<ImportRow>

    /**
     * POST api/imports/{id}/publish-edition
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
     * @param publishEdition  (optional)
     * @return [ImportRow]
     */
    @POST("api/imports/{id}/publish-edition")
    suspend fun publishImportAsEdition(@Path("id") id: java.util.UUID, @Body publishEdition: PublishEdition? = null): Response<ImportRow>

    /**
     * GET api/sources/javdb/session
     * 读取 JavDB 登录状态
     * 返回当前环境已有的状态与凭据来源，不返回 Cookie。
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
     * @return [JavdbSessionStatus]
     */
    @GET("api/sources/javdb/session")
    suspend fun readJavdbSession(): Response<JavdbSessionStatus>

    /**
     * POST api/imports/specials/remove
     * 从特辑移出草稿
     * 校验整个选择范围并解除草稿归属，保留文件和编号。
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
     * @param removeSpecialDrafts  (optional)
     * @return [PlanCount]
     */
    @POST("api/imports/specials/remove")
    suspend fun removeSpecialDrafts(@Body removeSpecialDrafts: RemoveSpecialDrafts? = null): Response<PlanCount>

    /**
     * POST api/imports/{id}/review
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
     * @param revisionInput  (optional)
     * @return [ImportRow]
     */
    @POST("api/imports/{id}/review")
    suspend fun reviewImport(@Path("id") id: java.util.UUID, @Body revisionInput: RevisionInput? = null): Response<ImportRow>

    /**
     * PUT api/imports/{id}/javdb-url
     * 保存或清除草稿的 JavDB 详情页链接
     * 仅供后续查询预填，传入 null 清除链接。保存不会触发抓取或修改已确认的资料。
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
     * @param id 未发布草稿 ID
     * @param draftJavdbUrl  (optional)
     * @return [ImportRow]
     */
    @PUT("api/imports/{id}/javdb-url")
    suspend fun saveDraftJavdbUrl(@Path("id") id: java.util.UUID, @Body draftJavdbUrl: DraftJavdbUrl? = null): Response<ImportRow>

    /**
     * PUT api/imports/{id}/generated-stills
     * 为无剧照草稿保存自动选帧结果
     * 校验修订号和空剧照列表，一次保存该视频的全部剧照并重置核对状态。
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
     * @param id 录入草稿 ID
     * @param generatedStills  (optional)
     * @return [ImportRow]
     */
    @PUT("api/imports/{id}/generated-stills")
    suspend fun saveGeneratedStills(@Path("id") id: java.util.UUID, @Body generatedStills: GeneratedStills? = null): Response<ImportRow>

    /**
     * PUT api/sources/javdb/session
     * 验证并保存 JavDB Cookie
     * 只有确认登录后才替换当前环境的已保存凭据。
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
     * @param javdbCookie  (optional)
     * @return [JavdbSessionStatus]
     */
    @PUT("api/sources/javdb/session")
    suspend fun saveJavdbSession(@Body javdbCookie: JavdbCookie? = null): Response<JavdbSessionStatus>

    /**
     * POST api/imports/scan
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
     * @return [ScanResult]
     */
    @POST("api/imports/scan")
    suspend fun scanLocalFiles(): Response<ScanResult>

    /**
     * PUT api/storage/inbox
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
     * @param downloadDirectory  (optional)
     * @return [DirectoryView]
     */
    @PUT("api/storage/inbox")
    suspend fun setDownloadDirectory(@Body downloadDirectory: DownloadDirectory? = null): Response<DirectoryView>

    /**
     * POST api/media/{id}/editions
     * 从下载目录追加播放版本
     * 确认后安排文件整理和版本发布，保留下载源。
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
     * @param submitAppendEdition  (optional)
     * @return [ImportRow]
     */
    @POST("api/media/{id}/editions")
    suspend fun submitAppendEdition(@Path("id") id: java.util.UUID, @Body submitAppendEdition: SubmitAppendEdition? = null): Response<ImportRow>

    /**
     * POST api/media/{id}/editions/{editionId}/replacement
     * 在原目录替换播放文件
     * 在原目录替换播放文件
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
     * @param submitReplacement  (optional)
     * @return [ImportRow]
     */
    @POST("api/media/{id}/editions/{editionId}/replacement")
    suspend fun submitReplacement(@Path("id") id: java.util.UUID, @Path("editionId") editionId: java.util.UUID, @Body submitReplacement: SubmitReplacement? = null): Response<ImportRow>

    /**
     * DELETE api/imports/groups/{id}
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
     * @return [ScanResult]
     */
    @DELETE("api/imports/groups/{id}")
    suspend fun ungroupDrafts(@Path("id") id: java.util.UUID): Response<ScanResult>

    /**
     * PUT api/imports/groups/{id}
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
     * @param groupInput  (optional)
     * @return [ScanResult]
     */
    @PUT("api/imports/groups/{id}")
    suspend fun updateDraftGroup(@Path("id") id: java.util.UUID, @Body groupInput: GroupInput? = null): Response<ScanResult>

}
