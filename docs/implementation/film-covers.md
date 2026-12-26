# 从视频制作封面和剧照 · 第一期实施和验收

2026-12-21 在本地管理端验证。范围和后续阶段见[产品方案](../planning/film-covers.md)。

## 分集作品的剧照

服务端读取分集容器详情时，若 `stillIds` 为空，用一次查询取得可见分集的就绪剧照，调用[选图逻辑](../../apps/server/src/modules/catalog/episode-stills.ts)生成有序的 `episodeStillIds`。该字段仅用于观看端展示，不在保存契约中。手动剧照始终优先，容器与单集均保留原有 `stillIds`。只需更新 API、Web 观看端及 Android 客户端，不涉及数据库迁移、文件复制或批量补图脚本变更。

独立 PostgreSQL、临时图片目录和 API 联调使用一部上下集特辑作品，每集三张剧照，其中一张共用。

- [Web 桌面 1440 × 900](evidence/film-covers/episode-gallery1440.png)和[窄屏 390 × 844](evidence/film-covers/episode-gallery390.png)均显示五张。点击可预览，Esc 可返回。单集详情显示三张。
- Android API 36 模拟器从特辑进入[作品详情](evidence/film-covers/episode-group.png)可浏览五张，进入[上部详情](evidence/film-covers/episode-single.png)显示三张。使用独立安装包，不覆盖现有应用。
- 在管理端打开同一容器，剧照区为空。修改主编号并保存，请求没有提交剧照字段。重新读取时容器仍无自有剧照，精选结果保持不变。
- [服务端用例](../../apps/server/test/episode-stills.test.ts)覆盖均分、长系列、重复图片和补位。接口集成用例覆盖调序、手动覆盖、清空恢复、单集更新以及隐藏未发布和已归档分集。

## 已发布视频批量补剧照

在安装了对应环境的 Mac 上，从仓库根目录运行。预览只读数据库。执行需要对应环境的网关、API、媒体盘服务和本机 Chrome。先按[部署手册](deployment-runbook.md)核对环境和备份。以下命令使用生产环境，改为 `--env test` 可指定测试环境。

```sh
# 只读统计，输出跳过原因和前五条候选的管理端链接
pnpm stills:backfill --env production

# 实际补前五条，打开输出中的链接抽查
pnpm stills:backfill --env production --apply --limit 5

# 重新统计并逐条补齐剩余候选，执行期间避免 Mac 空闲睡眠
caffeinate -i pnpm stills:backfill --env production --apply
```

- [脚本](../../tooling/backfill-stills.mjs)核对 Compose 项目、卷和端口，用只读 SQL 获取候选，按媒体 UUID 升序截取批次。统计依赖已登记的文件状态，实际能否解码在执行时确认。没有 `--apply` 时不登录、不读视频、不上传。
- [执行会话](../../tooling/stills-session.mjs)使用部署目录的 `login.json` 登录本机网关，通过无头 Chrome 复用[管理端选帧模块](../../apps/admin/src/features/film-editor/artworkFrames.ts)。生成前后均读取详情，提交只包含原修订号和有序剧照 ID。发生冲突时不强制覆盖。图片保存在相应环境的图片卷，原视频不变。失败或跳过前已上传的素材仍按图片服务的规则保留。
- 按一次 Ctrl+C 等当前视频结束。重跑相同命令会跳过已有图片的条目。如果某条反复失败且限制了批量大小，可以追加 `--after <上次链接末尾的 UUID>` 从下一条开始。去掉该参数可重新检查前面跳过的内容。单条失败继续，鉴权失效时停止。结束时查看失败数和未处理数，失败时退出码为 1。
- 回归命令为 `node --test tooling/backfill-stills.test.mjs`。独立 PostgreSQL、临时图片目录与 API 联调时，22 秒 H.264 合成样片保存了 12 张不同的剧照，重新统计后移出候选。另一条在生成期间手工添加一张，脚本跳过保存，重读仍只有该图。片名、简介、备注、年份和主分类均未变化。

## 入口和保存

从录入工作台打开完整草稿，或从影片资料库打开已发布影片，进入「封面」。选择「从视频截取」，点候选图，微调到满意的画面后点「截取当前画面」。如果已有合适的剧照，可直接用「从剧照选择」进入取景。

横版封面与竖版海报分别对应 `backdropId` 和 `posterId`。选择「剧照」会保留原比例，向 `stillIds` 末尾追加。采用后回到原表单，点击「保存草稿」或「保存资料」生效。关闭选帧或取景弹窗不会覆盖原图。

## 2026-12-22 录入队列补剧照与草稿日期

### 使用方式与数据来源

- 在[草稿基本资料](evidence/film-covers/intake-draft-entry.jpg)点「使用文件添加日期」，使用 `GET /api/imports/{id}/file-date` 读取已绑定视频的参考时间。按浏览器本地日历日更新日期和年份，来源提示只在本次填写时显示。手动编辑、保存和核对沿用原表单。
- macOS 媒体读取进程校验目录、卷标识、文件大小和修改时间。通过已打开的文件描述符读取 `NSURLAddedToDirectoryDateKey`。存储不支持、读取失败、文件离线或旧版读取服务缺少该操作时，回退到 `media_files.first_seen_at`。修改时间、创建时间和当天日期均不参与填值。未绑定视频时无此入口。
- 在[勾选后的操作栏](evidence/film-covers/intake-queue.jpg)点「批量生成剧照」。[批量弹窗](../../apps/admin/src/features/intake/DraftBatchDialog.tsx)在当前页面依次处理视频。逐条读取最新草稿，复用[自动取样与导出](../../apps/admin/src/features/film-editor/artworkFrames.ts)。每个视频完成后通过 `PUT /api/imports/{id}/generated-stills` 提交修订号和 1 至 12 个图片 ID。数据库同时检查剧照为空、修订号一致和素材可用，只写入剧照并重置核对状态。
- 运行时请保持页面打开。停止后可继续，失败项可单独重试。同一窗口内复用已上传的图片。刷新后重新勾选并开始，已保存的条目会跳过。
- 涉及管理端、API 和宿主机媒体读取服务。使用宿主机读取的环境需要同步更新 reader 才能优先使用文件夹添加时间。无数据库迁移，未更改观看端或发布规则。

### 本地验收

在独立 PostgreSQL、临时样片和图片目录中使用本机 Chrome 运行正式管理页面。桌面视口 1440 × 900，窄屏视口 390 × 844。

| 场景 | 结果 |
| --- | --- |
| [文件夹日期](evidence/film-covers/intake-draft-folder.jpg)与[首次扫描日期](evidence/film-covers/intake-draft-scan.jpg) | 文件夹添加日期为 2022-10-22，优先采用。另一份样片暂时不可读，首次扫描时间为 UTC 2024-01-31 17:40，上海时区填入 2024-02-01。保存后重读相符。 |
| [混合选择](evidence/film-covers/intake-result.jpg)与[重复操作](evidence/film-covers/intake-skip.jpg) | 32 秒动态样片保存 12 张，2 秒静态竖屏样片去重后保存 1 张。已有 1 张的条目没有取帧请求，修订号和图片不变。再次全选 3 项全部跳过。 |
| [跨页勾选](evidence/film-covers/intake-paged.jpg) | 21 项中跳过已有剧照的 19 项。其余两项均可在没有编号时补图，未改编号。再次操作 21 项全部跳过。 |
| 中断与冲突 | 浏览器回归覆盖中途停止、继续、上传失败、只重试失败项和运行期间补图。数据库集成验证同一修订号并发写入仅一次成功，使用最新修订号也不能覆盖已有剧照。 |

`pnpm check` 通过，包含 62 项服务端测试、跨卷验收和契约重生成比对。`pnpm test:ui` 的 164 项浏览器回归通过。调整宽度以保持进度百分比在同一行后，复跑相关 7 项通过。`pnpm android:test` 和 `pnpm android:build` 通过，Android 只更新了生成的 SDK。

### 录入队列功能发布记录

2026-12-22 先发布 8280 测试，通过验收后将同一份宿主程序与镜像用于 8380 生产。管理端、API 和读取服务来自 `82ec8529c5377ac49fc83784ba99a0a9bc704a86` 及本次未提交的工作区改动。网关基于原有 `video-x-gateway:test-local-7514895c`，仅替换 `/manage/`。两套环境发布前后逐文件比对观看端资源和 Nginx 配置，摘要均一致。未发布观看端或 Android，未更换 Worker、数据库、卷或转发服务，未执行数据库迁移。

| 服务 | 实际版本 | SHA-256 |
| --- | --- | --- |
| 网关 | `video-x-gateway:admin-intake-20261222-212227` | `9118309d1344804f12b5cf6fb54dcdafac27a47bc93d7a4510c119083fefbbfe` |
| API | `video-x-api:test-local-6146850a` | `b9f2b98745a199fa44887789d82eff449b1ef1f1f1b46f8c448b894c0835ba92` |
| 宿主机读取服务 | `playback-reader.js` | `782c44ee5eb409b72fe149474c104aa8b8354f412350d848b1ee6e63f104524b` |

- 8280 在测试自有工作区用合成样片验证首次扫描日期回退、保存并重读、12 次取样去重为 1 张、再次勾选跳过。验收后移除本次临时草稿、样片与生成的测试图片。`pnpm restore:test --check` 通过。
- 8380 从草稿编辑页读取文件夹添加日期并放弃修改。勾选 15 项预览，已有剧照的 2 项跳过，13 项可生成。取消后核对草稿修订号、发行日期、剧照及核对状态均未改变。生产未执行批量生成。
- 两套环境各抽查两块媒体盘，均读到文件夹添加时间。封面、剧照、取帧、播放鉴权、HEAD 200、范围读取 206 和浏览器解码均通过。健康检查正常。两套环境都保留 `compose.intake-20261222-212227.before.json` 和 `playback-reader/app.before-intake-20261222-212227` 用于回退。

## 2026-12-22 批量生成剧照

从「剧照 → 从视频生成剧照」打开[批量选择窗口](../../apps/admin/src/features/film-editor/StillGenerator.tsx)。复用封面版本选择、自动选帧和导出逻辑。预览使用缩略图，确认后按时间戳逐张请求高清帧并上传。只在本批成功后更新表单的 `stillIds`。取消会中断正在进行的请求。该增量只涉及管理端，复用现有 API、图片服务和观看端剧照列表，无需数据库迁移。

在独立 PostgreSQL、临时图片目录和本机 Chrome 上，用 32 秒、960 × 540 的合成 MP4 验收。完整草稿和已发布影片各从零张开始，一次添加 12 张。保存后重新打开，12 张图片均可解码，尺寸为 960 × 540。再次选择同一帧后总数不变，横竖封面保持原值，播放会话数为零。

Web 观看端在 1440 × 900 和 390 × 844 视口分别按顺序打开全部 12 张大图，图片顺序与管理端保存记录一致。另用 2 秒静态竖屏 MP4 验证，重复画面只产生 1 张候选，保存后仍为 480 × 640。

- [桌面 1440 × 900，默认选中 12 张](evidence/film-covers/stills-desktop.png)
- [窄屏 390 × 844，取消选择两张](evidence/film-covers/stills-mobile.png)
- [已发布影片保存后重开](evidence/film-covers/stills-saved.png)

`pnpm check:standards` 和 `pnpm typecheck` 通过，`pnpm test:ui` 全部 147 项通过。浏览器回归另覆盖换批、切换版本和文件段、上传中取消、失败后重试、已有图片去重与剩余容量。

### 批量生成剧照发布记录

2026-12-22 北京时间 02:08 发布 8280 测试网关，验收通过后于 02:11 将同一个镜像发布到 8380 生产。源码为 `cf710ef28b2336746a474b352a6368e437ce54ea` 加当前工作区未提交改动。网关镜像为 `video-x-gateway:test-local-7514895c`，镜像 ID 为 `sha256:41fe0918678fc6c5ab2af0de60d36adf435685fe62e41838863d407926ae66c8`。

- 两个环境各从两块盘选取一部无剧照影片和一部已有剧照的影片。Chrome 从管理端打开剧照区，每部均展示 12 张候选。换批后时间点变化，取消勾选与全选正常。读取高清帧实测解码 640 × 480，观看端原有剧照可放大查看和关闭。
- 分别用 Esc 和「取消」退出。前后核对影片修订号、封面、剧照顺序和续播进度均未改变。两个环境均未上传图片或保存影片资料，实际批量保存使用上方独立样片验证。
- 两个网关就绪检查均通过。`pnpm restore:test --check` 通过。API、Worker、数据库与转发容器未更换，卷、挂载和端口未改变。未执行数据库迁移。

两套环境各自的部署目录保留 `compose.stills-20261222-020801.before.json`。回退按[部署手册](deployment-runbook.md)仅恢复网关，上一版镜像为 `video-x-gateway:test-local-c9c91127`。

## 实现边界

- [共用封面区](../../apps/admin/src/features/film-editor/FilmArtwork.tsx)读取当前表单中的剧照。已发布作品以版本和段号选择视频，未发布草稿使用已绑定的文件。无绑定的草稿、容器仍可使用剧照和图片上传。
- [选帧器](../../apps/admin/src/features/film-editor/FramePicker.tsx)按需串行取样，使用 64 × 36 的亮度、相邻像素差和帧间差异做筛选。取样失败可重试。换批调整每段的取样点。相似或亮度异常的候选全部被过滤时保留一张备选。用户自行判断内容是否合适。
- [截帧接口](../../apps/server/src/modules/catalog/frames.ts)通过登录会话访问。`POST /api/art/frame` 读取单帧，返回 JPEG、实际微秒时间戳和当前文件段时长。`GET /api/art/video` 支持 Range，供浏览器静音预览。两者都不创建播放会话。浏览器无法解码时仍可使用服务端时间轴和逐帧操作。
- [解码](../../apps/server/src/modules/imports/video-frame.ts)使用 FFmpeg 的视频帧显示时间，跳过附带的封面图。后退时先读前一帧时间，再解码选中的帧。单个读取进程最多同时执行两项选帧，每次 FFmpeg 调用限时 12 秒。缩略图长边最多 400 像素，精调图长边最多 3840 像素。读前读后核对文件大小及修改时间。
- [取景组件](../../apps/admin/src/features/film-editor/ArtworkCrop.tsx)在预览和导出时使用同一组原图坐标。缩放范围为 1 到 4 倍。采用时通过[共用导出逻辑](../../apps/admin/src/features/film-editor/artworkFrames.ts)生成长边不超过 2560 像素的 JPEG，经现有图片接口上传，按内容去重。已接收的图片素材和资料引用分别保存。
- 无数据库迁移。发布涉及管理端网关、API 和宿主机媒体读取服务 reader。启用 reader 时需同步更新，并保证该进程能从 FFprobe 同目录调用 FFmpeg。下方记录了两套环境的实际发布结果。

## 本地正式页面验收

使用 Chromium、独立 PostgreSQL 实例、临时图片目录和 FFmpeg 合成样片。没有使用真实片库或媒体盘。

| 场景 | 实测结果 |
| --- | --- |
| 完整草稿，1440 × 900 | 12 秒 MP4 显示 12 张[候选图](evidence/film-covers/grid.png)，换批后时间变化。[手动选帧](evidence/film-covers/manual.png)从 0.708 秒到 0.750 秒后可退回。浏览器静音播放实测解码 960 × 540。 |
| 横图和海报 | [桌面取景](evidence/film-covers/crop.png)与 [390 × 844 横图](evidence/film-covers/crop-mobile.png)显示 3∶2 卡片裁切。拖动到边界后仍填满取景框。追加视频帧为剧照，再从当前剧照[裁剪竖图](evidence/film-covers/poster-mobile.png)。[保存并重开](evidence/film-covers/saved.png)可见两种封面。 |
| 正式作品，1440 × 900 | 使用 640 × 360 的 MKV 样片制作横图，[保存并重开](evidence/film-covers/published.png)可见，海报字段和续播进度不变。 |
| 解码和文件校验 | 真实解码 MP4、MKV 和变帧率视频。验证非方形像素、首尾边界、过期修订号、文件改变、宿主机读盘、离线、无会话、无效时间及非法路径参数。 |
| 浏览器回归 | 模拟双版本和多个文件段、未绑定、离线重试、重复画面、上传失败重试。验证关闭恢复焦点，未提交标题、原横图和剧照顺序不变。 |

窄屏使用浏览器视口。未在真实 NAS 上测量大文件随机读取速度，也未用 Android 真机操作管理页面。

### 检查结果

- `pnpm check` 通过。OpenAPI、TypeScript、Kotlin 契约重生成一致。补充变帧率首尾用例后重新运行规范、类型、服务端测试及服务端构建，60 项服务端测试全部通过。跨卷用例使用单独挂载的临时 APFS 测试镜像。
- `pnpm test:ui` 独立运行 142 项全部通过。请与会重建同一份前端产物的全仓构建分开执行。
- `pnpm android:test` 和 `pnpm android:build` 通过，Android 端仅随契约更新生成的 SDK。

## 2026-12-21 · 8280 和 8380 发布

先在 8280 更新 reader、API 和网关。通过 `pnpm restore:test --check` 和实际页面验收后，将同一套程序及镜像用于 8380。构建来自 `1e53ad3687a0ed79bd02a99ac21cb2d1bffd6dc4` 及当时工作区的未提交改动，包含已部署的批次功能。两套环境均已执行到 0014，本次没有执行迁移。保留各自的 Worker、数据库服务、转发服务、命名卷和媒体挂载。

| 服务 | 本次版本 | SHA-256 |
| --- | --- | --- |
| API | `video-x-api:test-local-792a08ce` | `a034d78a433e1bb7b12614cbeed8eed79662550445faab2f48f85a3d19c8e4f8` |
| 网关 | `video-x-gateway:test-local-e0b4312f` | `70fc082f99ed20dcac99d4fea996ea691fa5586f7bf03847873343ef4f59e348` |
| macOS 读取程序 | `playback-reader/app/dist/entrypoints/playback-reader.js` | `7a56d308462d9e177426b04c26dbd462e29e7211a068709d21fb0592f56d36f5` |

两个环境分别通过健康检查和登录鉴权检查。用 Chrome 从管理端已发布影片进入，选择候选画面，检查横版卡片预览和竖版取景后取消。再从剧照进入裁剪并按 Esc 返回。每个环境在两块盘上各抽检一部已登记的影片，均能读取封面、剧照、缩略图和高清帧。前后逐帧往返时间戳一致。选帧预览和播放会话均返回 HEAD 200、Range 206，浏览器实测解码 640 × 480 和 960 × 720。验收结束后关闭抽检会话，未上报播放事件。资料修订号、封面、剧照和续播进度未改变。保存和重开使用上面的独立样片验证。

回退材料保留在各自部署目录的 `compose.covers-20261221-231323.before.json` 和 `playback-reader/app.before-covers-20261221-231323`。旧 API 镜像为 `video-x-api:test-local-d55bf97c`，旧网关镜像为 `video-x-gateway:test-local-62b0d8e6`。如需回退，按[部署手册](deployment-runbook.md)先核对任务和挂载，恢复应用配置及对应读取程序，保留各自的宿主配置。
