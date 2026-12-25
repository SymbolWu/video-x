# 录入工作台批次与历史

## 列表快捷编辑与核对纠错验收

2026-12-25 使用本地构建的管理端和 Chromium，从 `/manage/#ingest/batch/<批次 ID>` 进入。接口返回合成数据，封面取自组件库样图。未连接实际抓取服务、共享数据库或媒体盘。

- 对照 [1440 × 900 的录入队列](evidence/intake-batches/queue-workbench.png)和[深色主题](evidence/intake-batches/queue-dark.png)，检查长标题、缺图、已确认和已发布记录。桌面一屏可见八条普通记录。「状态」紧跟「整理目标」。[较长的缺项清单](evidence/intake-batches/queue-missing.png)按字段换行，其他计数可悬停或聚焦查看明细。
- 行末两个编辑按钮并排显示。表单闪电图标打开[基本资料](evidence/intake-batches/queue-basic.png)，只显示六项。取消不写入，保存后更新勾选记录。并发保存失败时保留输入，明确重新读取后再保存，其他位置更新的剧照保留。点铅笔进入完整编辑，返回后恢复原搜索和按钮焦点。
- 用键盘从[更多草稿操作](evidence/intake-batches/queue-more.png)展开和收起行内预览，焦点回到原行。已发布记录只保留预览菜单项。通过来源名打开 [JavDB 链接](evidence/intake-batches/queue-javdb-link.png)浮层，验证保存、刷新、批量抓取回填和清除。
- 行内红色标签可以直接修正对应草稿。[批量核对](evidence/intake-batches/queue-review.png)列出两条需修正的草稿。打开[片商单选](evidence/intake-batches/queue-resolve.png)时没有预选，保存后回到原清单。核对前有冲突时没有提交请求。另用同名草稿、跨页选择和提交中途失败验证定位与重试，成功项没有被重复提交。
- 在 1440、1280、1024、390 和 320 px 宽度检查列表无横向溢出。在 390 × 844 检查[窄屏队列](evidence/intake-batches/queue-workbench-390.png)、[基本资料](evidence/intake-batches/queue-basic-390.png)和[批量核对](evidence/intake-batches/queue-review-390.png)，在 320 × 480 检查表单和页脚。正文独立滚动、操作区保持可见。浏览器回归检查了深浅主题、减少动态效果、背景模糊和内部卡片透明度。

## 生成草稿编号本地验收

2026-12-23 在独立 PostgreSQL、运行中的管理端和 API 上用 3 条合成样片草稿验收。未操作测试或生产数据。

- [单条填入编号](evidence/intake-batches/identifier-preview.jpg)后读取草稿，修订号保持不变。[再次生成时取消换号](evidence/intake-batches/identifier-confirm.jpg)，表单原值保留。保存后草稿标记为本地编号。
- 勾选 3 条进入[批量生成编号预览](evidence/intake-batches/identifier-batch.jpg)。[390 px 窄屏结果](evidence/intake-batches/identifier-result.jpg)显示新增 2 条、跳过 1 条。重读确认 3 个编号互不相同，首条的编号保持原值，视频均在原路径。
- [编号分配与查重](../../apps/server/src/modules/imports/local-identifier.ts)由特辑和普通草稿共用。回归覆盖保存前被占号、并发补号、已保存编号重复请求、手填替换、批量取消和版本冲突。沿用现有数据库字段，无需迁移。

## 即时创建整理目录与发布验收

2026-12-23 21:39（上海时间）完成 8280 和 8380 发布。管理端使用 `1540551fb978c81a672fbd635ffe206af97199ae` 加工作区改动。沿用上一版服务端基线和标题补丁，增加目录创建与计划校验。两环境先后更新宿主媒体服务、API 和管理端。内置目录也由宿主服务写入，API 容器挂载保持只读。已核对测试 1 个、生产 14 个目标的路径和写入授权配置。

- 独立数据库与合成样片验收。打开[创建目录](evidence/intake-batches/target-creating.jpg)，输入时保存禁用。点击创建后[自动展开并选中](evidence/intake-batches/target-created.jpg)，再[创建下一层](evidence/intake-batches/target-nested.jpg)。取消后两层都在，草稿无计划。刷新后选中现有目录，保存计划只记录相对路径，样片原位保留。
- `pnpm check` 通过，66 项服务端测试没有跳过。192 项浏览器回归通过。另在发布源码上通过 14 项定向测试，含宿主映射、内置目录、链接拒绝、重名复用、旧请求拒绝及跨盘发布恢复。
- 8280 通过 `pnpm restore:test --check` 和临时样片的打开、输入与取消检查，样片已清理。8380 单条旧计划回填名称，批量入口选择子目录，未创建前均禁用保存。未在真实媒体盘上试建目录，生产 36 条未发布草稿和整理计划的发布前后摘要一致。历史计划允许按原规则发布。
- 两环境两块盘均通过播放鉴权、HEAD 200、范围读取 206 和首帧解码。Web 观看端静态文件摘要未变，数据库、Worker 和转发容器未重建，无迁移。各环境在部署目录保留 `compose.mkdir-20261223-211316-qyRNz2.before.json` 和 `playback-reader/app.before-mkdir-20261223-211316-qyRNz2`，另保留后缀为 `-internal` 的内置目录修正前版本。

| 程序 | 标识 | SHA-256 |
| --- | --- | --- |
| 管理端网关 | `video-x-gateway:mkdir-20261223-211316-qyrnz2` | `890c25b45dae5cdf4ca580416df9755ad518b0af62b2b91a60fb7760e551eb55` |
| API | `video-x-api:mkdir-20261223-211316-qyrnz2-internal` | `f14d7fe8205de574cf13cd9ec1e7642c82f15442bd62a6b09fb4ba6c4ec27880` |
| 宿主媒体服务 | `playback-reader.js` | `4609f68cc6f6ea9846a011f2be7d83bda8f2b13a9bb02b2dd4f518df178a4a55` |

## 整理目标目录树与快捷修改标题发布验收

2026-12-23 20:50（上海时间）完成 8280 测试、8380 生产发布。管理端来自 `1540551fb978c81a672fbd635ffe206af97199ae` 及当时工作区改动。为保留现网观看端，服务端以 `2812bc958a5b8af02911cf5fe349737f530e1c12` 为基线，核对构建结果与原运行版本一致（忽略依赖目录前缀），只应用草稿标题的契约、接口说明及保存逻辑。未带入 Web 观看偏好接口。网关只替换 `/manage/`，两环境发布前后的观看端文件和 Nginx 配置摘要一致。

| 服务 | 两环境共用镜像 | SHA-256 |
| --- | --- | --- |
| API | `video-x-api:target-title-20261223-203927-udtxgv` | `a2837a48eeebb427e7a45e70fbb1512c281c036b587564428c547fc45b595e6b` |
| 网关 | `video-x-gateway:target-title-20261223-203927-udtxgv` | `b33ed1cbadc85febbb10784dda92bf97d2d8530ec010666d194e212c259c4c8a` |

- 独立 PostgreSQL 的 4 项定向测试通过。8280 通过 `pnpm restore:test --check`。在测试内置工作区使用临时合成样片，通过管理端保存新标题并刷新核对，其他资料和源路径不变。验证在唯一整理位置拟定子目录后取消。已清理测试样片及临时记录。
- 8380 验证修改标题后取消，单条和批量设置整理目标均展示 14 个位置。勾选两条草稿，展开含子目录的位置，点击子目录右侧「＋」预览后取消。页面未提交业务写入，未发布草稿与整理计划的数据库摘要保持一致。
- 两环境各 5 个服务均正常。数据库、Worker、媒体数据库转发容器及挂载不变，未更新宿主媒体服务，未执行迁移。两套部署目录分别保留 `compose.target-title-20261223-203927-UdTXgv.before.json` 用于回退。

## 整理目标目录树本地验收

2026-12-23 在独立 PostgreSQL 和样片目录上运行管理端与 API。勾选 3 条草稿，打开[设置整理目标](evidence/intake-batches/target-roots.jpg)。6 个已登记位置在同一棵树中显示，尚未选择时保存按钮禁用。

- 同时展开资料盘和归档盘的「纪录片」，[选中归档盘下的「自然生态」](evidence/intake-batches/target-select.jpg)，再展开该目录。两个位置的同名目录独立，展开后选中目标保持不变。
- 点「山川」右侧的「＋」，输入「四季山野」，核对[桌面路径预览](evidence/intake-batches/target-new.jpg)和[390 px 窄屏布局](evidence/intake-batches/target-phone.jpg)。在窄屏保存后重新读取，3 条计划均指向归档盘的 `纪录片/自然生态/山川`，待建目录为 `四季山野`。原视频仍在原处，磁盘上尚未创建该子目录。
- 在 320 px 窄屏横向滚动草稿表格，点单条草稿的「更改目标」。弹窗选中「山川」并回填「四季山野」。展开另一盘的同名目录保留输入，改选该目录后清空待建名称。取消后重读，原计划不变。
- [整理目标弹窗](../../apps/admin/src/features/storage/OrganizeTargetDialog.tsx)与[目录树](../../apps/admin/src/features/storage/TargetDirectoryTree.tsx)沿用已有目录浏览和计划保存接口，无需数据库迁移。

## 快捷修改草稿标题本地验收

2026-12-23 使用独立 PostgreSQL、四份 FFmpeg 合成样片和运行中的管理端、API 验收。进入「录入工作台 → 未完成 → 全部草稿」，勾选一条无编号草稿，从[标题旁的铅笔](evidence/intake-batches/title-hover.jpg)打开[修改标题浮层](evidence/intake-batches/title-edit.jpg)。按 Enter 保存后核对[当前行和勾选](evidence/intake-batches/title-saved.jpg)。重新请求草稿，只有标题字段发生变化，原文件路径保持不变。刷新后点击新标题仍能打开完整编辑。

- [390 px 宽度](evidence/intake-batches/title-mobile.jpg)点「使用文件名」，按 Esc 取消后再次读取，标题与修订号不变。[320 px 宽度](evidence/intake-batches/title-popup320.jpg)封面和铅笔并排，标题在下方。两种宽度的浮层按钮都完整可见。
- [标题编辑](../../apps/admin/src/features/intake/DraftTitle.tsx)通过 `POST /api/imports/{id}/fill-metadata` 仅传入打开时的修订号和新标题。[服务端](../../apps/server/src/modules/imports/fill-metadata.ts)复用单项资料更新事务，检查版本和可编辑状态。无需数据库迁移。
- 服务端回归覆盖空值、超长、重复提交、过期修订、无编号草稿、已确认分集和已发布条目。浏览器回归覆盖输入法事件、焦点与快捷键、冲突后重读、窄屏与未绑定草稿。

## 草稿批量操作发布验收

2026-12-23 先发布测试 8280，验收后将相同镜像用于生产 8380。源码为 `82ec8529c5377ac49fc83784ba99a0a9bc704a86` 和当时的工作区变更。只更新 API 和网关中的管理端资源。Web 观看端文件逐一核对 SHA-256，均与发布前一致。两套环境的挂载与外部卷未变，数据库、Worker 和媒体数据库转发容器未重建，宿主媒体服务未更新。无需数据库迁移。

| 服务 | 镜像 | SHA-256 |
| --- | --- | --- |
| API | `video-x-api:test-local-9300c3e1` | `988940e238f14d69af884c4b373c35b38e9cc575d58431e7df527fb126bf7b0d` |
| 网关 | `video-x-gateway:admin-batch-20261223-010955` | `02abce78bc183b2017e39a6acd8242c5c206a9c196e153091c3b0bf75a3f51d5` |

- 两套环境各 5 个服务均运行正常。管理端登录、七项菜单、中文支持三种标记预览、封面预览、已有海报与剧照读取均通过。发布前后比对原有未发布草稿全行摘要，测试 1 条与生产 15 条均未变。
- 测试通过 `pnpm restore:test --check`。用独立临时草稿从页面批量保存「不支持」，重新读取确认写入，未绑定视频时服务端拒绝生成封面。已删除临时草稿。
- 生产全选 15 条草稿，默认跳过 15 条，勾选覆盖后预览为待生成 15 条。取消后核实未提交写入。实际取帧与裁剪使用下文隔离环境样片验收，未对线上视频执行生成。
- 两套安装目录均保留 `compose.batch-20261223-010955.before.json`。需要回退时按[部署手册](deployment-runbook.md#发布生产)还原对应环境的 API 和网关镜像，重载网关并验证健康状态。

## 草稿批量操作本地验收

2026-12-23 在独立 PostgreSQL、媒体目录和图片目录运行正式管理端和 API。使用 FFmpeg 合成四条 4 秒的 960×540 视频，片头 0.6 秒为黑场。通过「录入工作台 → 未完成 → 全部草稿」勾选四条后操作。

| 操作 | 实测结果 |
| --- | --- |
| 打开「更多」 | [桌面菜单](evidence/intake-batches/batch-more.jpg)与[390 px 窄屏菜单](evidence/intake-batches/batch-mobile.jpg)都提供七项操作，完成后保留勾选 |
| [设置中文支持](evidence/intake-batches/batch-chinese.jpg) | 预览显示两条未标注、一条不支持和一条支持。统一设为支持后保存三条、跳过一条，重新查询四条均为支持 |
| 首次设置封面 | 每条跳过 0.4 秒的黑场，读取 0.7 秒的高清帧。四条都成功保存，浏览器解码横图为 960×540，竖图为 360×540 |
| [只补缺图](evidence/intake-batches/batch-mixed.jpg) | 分别缺两图、缺竖图、缺横图和两图齐全。前三条补齐，原图片 ID 保留，第四条不取帧，修订号不变 |
| [勾选覆盖](evidence/intake-batches/batch-small.jpg) | 窄屏预览从跳过四条变成重做四条。用同一批样片重做，图片内容相同，四条均保留修订号 |

自动回归覆盖切换三种中文标记、封面预览后草稿变化、两张图只上传成功一张时保留原关联、失败重试及服务端写入校验。全量浏览器回归 173 项通过，服务端 65 项通过。

## 草稿与特辑发布验收

2026-12-22 先更新测试 8280，再将相同镜像与宿主程序发布到生产 8380。2026-12-23 凌晨完成复查。源码为 `82ec8529c5377ac49fc83784ba99a0a9bc704a86` 及工作区变更。两套数据库均执行了[迁移 0016](../../apps/server/migrations/0016_special_groups.sql)。网关沿用现网镜像，只替换 `/manage/`。发布前后分别核对了两套环境的 Web 观看端全部文件，摘要一致。

| 环境 | 原有未发布草稿 | 完整备份目录 | 恢复校验图片数 |
| --- | --- | --- | --- |
| 测试 8280 | 1 条 | `~/Video-X Backups/test/2026-12-22T15-43-59.195Z` | 46,346 |
| 生产 8380 | 15 条，同属 1 个特辑 | `~/Video-X Backups/production/2026-12-22T15-53-49.172Z` | 46,406 |

均由完整备份建立独立恢复环境，分别在旧版、迁移后旧版和升级后新版检查登录、片库、图片和两盘播放。首次测试演练发现管理端静态资源权限过窄，已在正式切换前修正并重验。两个演练项目和对应的专用卷已清理。正式项目各 5 个服务运行正常，原有数据库和图片卷保持不变。

- 8280 用两条临时无文件草稿验证追加演员、重复跳过、确认批量删除和删除后查询返回 404。已清理临时批次。原有草稿不变。`pnpm restore:test --check` 通过。
- 8380 在「录入工作台 → 全部草稿」全选 15 条核对删除清单后取消。任选两条预览上下部、读取发行日期来源和打开演员选择器，均未提交。迁移前、发布后及预览结束后的草稿全字段、特辑、文件 ID 和相对路径摘要均一致。没有清空草稿或改动真实媒体。
- 在 8280 和 8380 各抽查两盘影片，封面与剧照正常，播放流未登录返回 401，鉴权后 HEAD 200、范围读取 206，浏览器解码出 960 × 720 和 640 × 480 画面。关闭会话前后的播放计划一致。
- Android 测试接口与生产 8381 HTTPS 局域网代理均通过登录、特辑平铺与按作品读取、缺失详情检查。代理拦截管理端草稿访问和删除请求。两套线上环境均无已发布特辑，含分集内容的播放见[模拟器验收](specials.md#作品与分集容器的本地验收)。已构建并验签 `.artifacts/drafts-20261222-234253/` 下的 `video-x-test.apk` 和 `video-x-production.apk`，分别指向模拟器的 8280 和局域网 8381，未安装到用户设备。

| 服务 | 版本 | SHA-256 |
| --- | --- | --- |
| API、Worker、迁移工具 | `video-x-api:test-drafts-20261222-234253` | `2e673fb6e480c48a8eaa7b9735def3240aa653d78c571b23d0bc0b5dc8813d9b` |
| 网关 | `video-x-gateway:admin-drafts-20261222-234253` | `a025bf7cbcba4f3110507b3a4d3bded01958c5e9883a37af7340a4b7f6405e98` |
| 宿主媒体读取服务 | `playback-reader.js` | `db45c10073e49e057a852426b168a7dadd76f7b9bec9a7ed9613cd98e69b1713` |

两套部署目录均保留 `compose.drafts-20261222-234253.before.json` 和 `playback-reader/app.before-drafts-20261222-234253`。如需回退，按[部署手册](deployment-runbook.md#发布生产)核对新增数据。兼容性演练覆盖升级前的草稿。旧版不支持特辑分集写入，升级后如已产生这类数据，回退前应另行验证，避免直接恢复旧备份覆盖新增资料。

## 删除草稿与旧特辑升级

2026-12-22 · [产品规则](../planning/ingest-interaction-v07.md#删除草稿与重新录入) · [删除确认](../../apps/admin/src/features/intake/DeleteDraftDialog.tsx) · [服务端校验](../../apps/server/src/modules/imports/draft-selection.ts)

**升级时保留历史草稿。** 生产库只读检查时有 15 条未发布草稿，属于同一个特辑，均有本地编号和文件绑定，尚未核对。未发现跨库特辑归属、缺失位置、追加版本冲突或待处理的抓取和整理任务。[发布验收](#草稿与特辑发布验收)确认升级后原草稿和文件关联全部保留。

独立库先执行到 0015，使用 15 段合成视频建立同一特辑并分配编号。执行[迁移 0016](../../apps/server/migrations/0016_special_groups.sql)后，比对全部草稿字段、特辑标题、文件 ID 与路径，15 条逐条一致。另取其中两条旧草稿创建上下部，确认仍归属原特辑。此项是独立样片验证，正式发布前仍应按[部署手册](deployment-runbook.md#发布生产)备份和演练。

| 管理端正式页面 | 验收结果 |
| --- | --- |
| [单条入口与批量操作](evidence/intake-batches/delete-queue.jpg) | 录入工作台的「全部草稿」显示 15 条，勾选两条后出现「删除所选」。 |
| [确认清单](evidence/intake-batches/delete-prompt.jpg)与[窄屏确认](evidence/intake-batches/delete-mobile.jpg) | 逐条显示片名、特辑和文件路径。取消后再次查询，列表数据不变。 |
| [删除结果](evidence/intake-batches/delete-after.jpg) | 确认后剩余 13 条，仍属于原特辑。两个源文件逐字节比对均未改变。 |
| [重新录入](evidence/intake-batches/delete-readded.jpg) | 重新选择原文件后恢复至 15 条。两条新草稿没有旧编号、特辑归属或核对状态。 |
| [整组选择与删除确认](evidence/intake-batches/delete-group.jpg) | 确认清单包含上部和下部。取消后在独立库另做全选删除，15 条模拟草稿清空，空特辑仍在管理端可选，15 个文件逐字节比对一致。 |

`POST /api/imports/delete` 接收草稿 ID 和修订号，复用分组与发布的事务锁。校验整个选择范围后，一次性删除录入关联与草稿。绑定原扫描条目生成的隐藏合并记录一并清除。删除不调用文件服务，不清理共享图片，不改动已发布作品。[扫描逻辑](../../apps/server/src/modules/imports/scan.ts)仅在文件仍有录入或版本绑定时复用未变更文件的快速路径。

回归覆盖重复请求、过期版本、部分分集、抓取中、预设目标、待执行及失败的整理任务、已发布记录、重新扫描和手工绑定。浏览器覆盖取消、成功后保留其他勾选、批量冲突保留选择与确认清单。

本地通过 `pnpm check`、`pnpm test:ui`、`pnpm android:test` 和 `pnpm android:build`。22 项规范测试、64 项服务端测试和 170 项浏览器回归均无跳过。

## 批量补发行日期与添加演员

2026-12-22 用独立 PostgreSQL、实际 API、临时目录与 FFmpeg 合成样片验收管理端。操作规则见[录入交互](../planning/ingest-interaction-v07.md#批量补发行日期与添加演员)。本次无需迁移，未改动观看端和特辑的发布逻辑。

| 本地正式页面 | 验收结果 |
| --- | --- |
| [批量操作栏](evidence/intake-batches/metadata-actions.jpg) | 草稿队列勾选 4 条，两个新入口紧随「设置主分类」。取消预览后查询数据库，4 条草稿修订号均未变化 |
| [390 px 日期预览](evidence/intake-batches/metadata-date.jpg) | 两条采用文件夹添加日，离线样片首次扫描时间为 UTC 2024-10-31 17:00，上海时区填入 2024-11-01。已有 2024-09-13 的草稿保留原值 |
| [演员预览](evidence/intake-batches/metadata-actors.jpg) 与 [390 px 深色](evidence/intake-batches/metadata-actors-dark.jpg) | 选择程澈，已有程澈的草稿跳过，已有沈知夏的草稿保留原演员并追加。确认后查库，日期与演员都已有的那条修订号仍为 1 |
| [再次操作](evidence/intake-batches/metadata-skip.jpg) | 刷新重选后，两项操作均跳过全部 4 条，不再显示提交按钮 |
| [跨页勾选特辑草稿](evidence/intake-batches/metadata-cross-page.jpg) | 跨两页选 21 条，填入 21 个日期。选两位演员，20 条各追加两人，已有其中一人的 1 条保留原名单。再执行均跳过 21 条。数据库中的特辑归属、21 个本地编号和排序保留 |

[批量弹窗](../../apps/admin/src/features/intake/DraftBatchDialog.tsx)复用完整草稿的演员选择器与日期读取逻辑。预览只为日期空缺且已绑定的可处理草稿请求 `GET /api/imports/{id}/file-date`。确认后逐条调用 `POST /api/imports/{id}/fill-metadata`，携带预览时的修订号及日期或演员 ID。[服务端](../../apps/server/src/modules/imports/fill-metadata.ts)在事务中锁定草稿，复查版本、状态和重复值。发生冲突时保留最新数据。修改仅涉及本次指定的资料、修订和核对状态。

`pnpm check` 通过，包括 63 项服务端测试、构建和 OpenAPI 双端 SDK 重生成比对。浏览器全量回归最终 166 项通过，无跳过。Android 单元测试与构建通过。桌面使用 1440 × 900 的 Chrome，窄屏使用浏览器模拟 390 × 844。

## 批次与历史的初次验收

2026-12-21 在本机运行管理端构建版 `/manage/#ingest`。从侧栏进入准备新录入，选择多段视频后在同一批次核对，再结束本次录入或回到「未完成」继续。产品规则见[录入范围与批次](../planning/ingest-interaction-v07.md#录入范围与批次)。

## 页面验收

| 页面 | 验收结果 |
| --- | --- |
| [选文件页](evidence/intake-batches/start.png) | 有旧草稿时不加载录入明细和历史列表，保留最近批次的继续入口 |
| [本次录入](evidence/intake-batches/real-queue.png) | 同选两段视频，追加一段，刷新后只显示本批的三条记录 |
| [未完成](evidence/intake-batches/real-open.png) | 18 条未完成记录分属 14 批。按批次继续处理可回到原批，全部草稿可跨批处理 |
| [录入历史](evidence/intake-batches/real-history.png) | 50,000 个历史批次，每页只取 20 批，按样片名查询得到单批 |
| [320 px 历史详情](evidence/intake-batches/record-phone.png) | 分行展示原路径与整理目标，能打开正式作品，返回历史保留关键词、日期和页码 |

本次录入、未完成和历史列表使用独立的 PostgreSQL、实际 API、临时目录和 FFmpeg 合成视频。选文件页与窄屏详情通过浏览器回归加载固定的虚构响应及仓库示例图。未连接共享库或真实媒体盘。

## 数据与查询

- 第一条新草稿与 `selected_files` 批次在同一事务创建。`POST /api/imports/manual` 返回草稿和批次标识，后续文件携带同一个 `batchId`。重复选择返回原归属。追加只允许在同一下载卷、同一账号仍有未发布项的选文件批次内进行。
- `GET /api/imports/summary` 为侧栏和新录入页提供未完成记录数、异常和最近批次。带 `batchId` 时返回整批各阶段数量。取代逐状态请求列表计数。
- `GET /api/imports/batches` 按批次分页，`history=true` 只返回完成的批次。搜索先定位批次，再计算整批进度。日期范围使用本地日历日转换的左闭右开时间区间。
- `GET /api/imports` 可按 `batchId` 或 `unfinished=true` 限定明细范围。未限定范围的调用继续供后台任务等入口使用。分集操作仍按完整容器校验。
- `import_batches.finished_at` 沿用采集结束的含义。发布后仍在清理源文件、整理失败或处理中时保留在未完成里，直到整理结束。工作台不推测旧批次的边界，不重写原草稿或移动计划。

在 50,000 条单项已发布批次与 12 条未完成草稿的独立测试库中，连续调用 6 次服务层查询。未完成汇总约 0.4–0.8 毫秒。「全部草稿」先限定未完成项再关联文件和任务，查询由约 104–153 毫秒降到 3–6 毫秒。历史首页约 16–26 毫秒。该样本不含真实媒体库的图片和大量整理任务，计时不含网络或浏览器渲染。

## 检查与回退

- `pnpm check` 通过规范、类型、服务端集成、构建与契约重生成检查。58 项服务端测试全部通过，无跳过。独立测试卷覆盖跨卷复制中断及恢复，集成用例覆盖重复选取、拒绝向已完成批次追加、整组发布和清理失败。
- `pnpm test:ui` 的 140 项浏览器回归全部通过，覆盖选文件、部分失败重试、追加、切换批次、跨页勾选、编辑与刷新返回、历史日期组合搜索、清理重试和窄屏布局。
- [0014_intake_batches.sql](../../apps/server/migrations/0014_intake_batches.sql) 仅增加索引，旧版可继续读取原有数据。发布时按[部署手册](deployment-runbook.md)单独执行迁移，配套更新 API 和管理端。回退时先恢复旧管理端再恢复旧 API，可保留新增索引。
