# video-x 部署、备份与恢复操作手册

这是 8280 测试和 8380 生产的日常操作入口。历史迁移和实际验收见 [home-media 迁移记录](home-media-migration.md)。

## 先确认目标

1. 从任务确定环境、服务范围、是否包含数据库迁移，以及允许的中断范围。日常迭代先发布测试。生产变更按用户已授权的范围执行，Docker Desktop 重启会同时中断两个环境。
2. 在源码目录操作时先运行 `git rev-parse --show-toplevel` 和 `git status --short --branch`。保留工作区的已有变更，记录要发布的提交和是否包含未提交内容。
3. 从已安装目录读取有效 Compose 配置。输出只取服务名、镜像、端口、卷和必要字段。账号、连接令牌、数据库密码、证书私钥和备份密钥留在本机文件，避免在命令参数、日志和交付中打印明文。
4. 发布 Worker、变更媒体挂载或暂停服务前，检查该环境的扫描、整理和替换作业。让进行中的文件操作结束。真实媒体盘上的写入、移动和删除沿用 [仓库工作约定](../../AGENTS.md)。

在源码目录按环境运行任务检查，待处理的扫描、搬运或未结束的整理批次会导致命令失败。

```sh
environment=test                          # 生产改为 production
node --input-type=module - "$environment" <<'JS'
import { assertIdle, composeAt, installedDirectory } from "./tooling/deployment-layout.mjs";
const directory = installedDirectory(process.argv[2]);
assertIdle((args, options) => composeAt(directory, args, options));
JS
```

## 现行布局

以下 `state` 是 macOS 内置盘上的部署根目录。运行时使用这里的 Compose 和程序文件。

```sh
state="$HOME/Library/Application Support/video-x"
"$state/deploy/test/compose" ps
"$state/deploy/production/compose" ps
curl -fsS http://localhost:8280/api/health/ready
curl -fsS http://127.0.0.1:8380/api/health/ready
```

| 项目 | 测试 | 生产 |
| --- | --- | --- |
| 网关入口 | `http://localhost:8280/` | `http://127.0.0.1:8380/` |
| Compose 项目 | `video-x-test` | `video-x-production` |
| 已安装目录 | `$state/deploy/test` | `$state/deploy/production` |
| Docker 容器 | `gateway`、`api`、`worker`、`db`、`media-db-relay` | 同左，独立 Compose 项目 |
| PostgreSQL 命名卷 | `video-x-test_postgres` | `video-x-production_postgres` |
| 封面和剧照命名卷 | `video-x-test_artwork` | `video-x-production_artwork` |
| 外置盘录入工作区 | `/Volumes/WD_12T_DISK/DevDownload` 下载、`/Volumes/WD_12T_DISK/DevTarget` 整理 | 使用两块登记盘，在系统状态中选择下载目录，整理使用已登记目标 |
| macOS 媒体盘服务 | `com.video-x.test-playback-reader`，`127.0.0.1:5276` | `com.video-x.production-playback-reader`，`127.0.0.1:5376` |
| 媒体服务数据库转发 | `127.0.0.1:15432` | `127.0.0.1:15433` |
| 本机备份根目录 | `~/Video-X Backups/test` | `~/Video-X Backups/production` |
| 备份恢复演练入口 | `http://127.0.0.1:18280/` | `http://127.0.0.1:18380/` |

- 管理端路径为 `/manage/`。两套环境有各自的登录文件 `$state/deploy/<环境>/login.json`，它们是账号密码的来源。项目内的私有登记文档由本机维护，并由 Git 忽略。 [本机管理员账号与密码](../local-deployment-credentials.md)
- 四个卷均由各自 Compose 以 `external: true` 引用。数据库卷挂到 `db:/var/lib/postgresql/data`，图片卷挂到本环境 API 和 Worker 的 `/var/lib/video-x/art`。命名卷的数据在 Docker Desktop 的 `Docker.raw` 中。宿主机备份目录独立于这个文件。
- 两套 API 经 `host.docker.internal` 和各自的密钥访问 macOS 媒体盘服务。服务从各自数据库取文件任务，并在核对盘标识后访问外置盘。容器挂载本机工作区 `$state/workspaces/<环境>/media` 作兼容读取，外置媒体由宿主服务直接访问。程序在各自部署目录的 `playback-reader/app/dist/entrypoints/playback-reader.js`，由登录启动项启动，使用 macOS 上的 FFprobe 检测文件。配置可通过 `ffprobe` 指定绝对路径，默认查找 Homebrew 的安装路径。
- 管理端「系统状态 → 媒体存储」显示盘状态和目录。新提交的普通下载草稿在同卷发布成功后移除原下载路径。跨盘整理保留外置下载源。追加、替换版本和历史任务沿用原规则。整理目标取自 `VIDEO_X_STORAGE_LAYOUT.targets`。服务关系见 [当前媒体部署](architecture.md#当前媒体部署)。
- 局域网代理程序与证书在 `$state/deploy/production/android-lan`，负责把 `https://192.168.1.2:8381/` 的观看端接口转发到 8380。放行范围和日志见下方「安卓局域网请求排查」。IP 变化时同时核对监听地址、证书和 Android 打包配置。重新打包在 `apps/android` 运行 `./gradlew :app:assembleDebug -PvideoXLanResources="$state/deploy/production/android-lan/android-res"`。
- `com.video-x.storage-status` 独立采集两块盘的容量。脚本在 `$state/macos-storage-snapshot.mjs`，盘 UUID 登记在 `$state/storage-status/volume-identities.json`，`storage.json` 是可重新生成的输出。此采集器的启动项与登记文件随宿主机配置单独保管。
- 系统状态会列出当前环境通过 macOS 媒体服务登记的影片盘。「可读取」表示 API 能读到正确的磁盘标识。测试中的 WD 8T 盘仅供已登记影片播放读取。

## 安卓局域网请求排查

生产 Mac 上的 `com.video-x.production-android-lan` 只接收指定网段的 HTTPS 请求，按请求方法和路径匹配 `tooling/android-lan-proxy.mjs`，通过后转至本机 `127.0.0.1:8380`。增加安卓功能时核对涉及的读写接口，运行 `node --test tooling/android-lan-proxy.test.mjs`。代理脚本单独安装，更新 APK 或容器不会替换已安装的 `proxy.mjs`。

- `GET /api/manage/collections` 是三端共用的个人收藏夹分页查询。影片勾选状态由 `GET /api/media/{id}/collections` 读取，`PATCH` 同一路径保存。API 校验登录状态与收藏夹归属。管理页面 `/manage/`、`/api/manage/media` 和 `/api/manage/collections/{id}` 仍应在 8381 返回 404。
- 在 Mac 上复现时查看下列日志。`android.lan.denied` 的 `subnet` 表示来源网段被拒绝（403），`route` 表示请求方法或路径未列入允许范围（404）。记录使用 UTC 时间，每分钟最多 60 条，隐藏资源标识和未知路径段，不记录查询参数、请求头、正文或客户端地址。代理直接拒绝的请求不会出现在网关日志中。请求转发后，在生产网关日志核对时间、方法、路径和状态码。受保护接口在未登录时应返回 401。

```sh
lan="$HOME/Library/Application Support/video-x/deploy/production/android-lan"
tail -n 60 "$lan/stderr.log" | grep -F 'android.lan.denied'
```

## JavDB 登录凭据

为各环境的 API 和 Worker 配置同一个 `VIDEO_X_SOURCE_SECRET_KEY`，测试与生产分别用 `openssl rand -hex 32` 生成独立值。密钥放在各自的部署环境文件，随受限的部署配置单独保管。接口和 Worker 需要已执行 `0011_javdb_session` 迁移，且指向同一个 JavDB 站点。数据库备份只包含密文，恢复到另一个环境时需重新验证并保存该环境的 Cookie。

配置后从「系统状态 → 服务与恢复 → JavDB 登录」打开站点登录并保存 Cookie。已有 `VIDEO_X_JAVDB_COOKIE` 在尚未保存 Cookie 的环境中仍然可用。更新 Cookie 后可直接在录入工作台重试原抓取任务。

## 发布测试

日常开发用 `pnpm dev` 启动本地观看端、管理端和 5120 源码 API，使用 test 的 15432 数据库转发和图片卷。需要暂停测试环境或备份、恢复测试数据时，先停止连接共享数据的本地开发进程。发布前在本地核对改动，发布后从 8280 的实际入口验收。 [本地启动](../../README.md#本地启动)

在源码目录运行与改动对应的命令。多项相关变更选择覆盖这些服务的最小范围。

| 改动 | 命令 |
| --- | --- |
| Web 观看端或管理端 | `pnpm deploy:test --scope gateway` |
| API | `pnpm deploy:test --scope api` |
| Worker | `pnpm deploy:test --scope worker` |
| API 和 Worker | `pnpm deploy:test --scope backend` |
| API、Worker 和网关 | `pnpm deploy:test` |
| macOS 媒体盘服务 | `pnpm deploy:test --scope reader` |

- 按 [贡献指南](../../CONTRIBUTING.md) 执行改动对应的检查。查看脚本输出的实际镜像和源码版本，再运行 `pnpm restore:test --check`。在 8280 从正常入口验收受影响的业务。播放要经过鉴权、会话和范围读取，文件操作使用测试自有文件与测试工作区。
- 测试镜像回退用 `pnpm deploy:test --scope <相同范围> --rollback`。镜像记录在 `$state/deploy/test/images.before-deploy.json`。播放程序回退使用已验证版本重新发布。数据库迁移按对应的恢复方案处理。
- `pnpm deploy:layout prepare|cutover` 属于一次性的旧布局迁移。日常发布和重装使用本手册的发布或恢复入口。

## 发布生产

1. 核对 8280 的验收记录和要发布的服务，选定实际验收过的镜像标签与 ID。生产使用同一镜像内容和生产配置。记录 8380 当前的镜像 ID、挂载与健康状态。涉及数据、卷或数据库结构时先备份生产；数据库迁移要先在独立恢复库演练并确认版本兼容顺序。
2. 备份 `$state/deploy/production/compose.json`，在同目录用临时文件生成候选配置。普通应用发布仅改目标服务的 `image`。执行 `docker compose -f "$candidate" --profile tools config --quiet`，核对项目名仍为 `video-x-production`、两个外部卷名、媒体挂载和回环地址。候选文件与发布前配置按私有权限保存。数据库版本变更时将工具服务 `migrate` 的镜像对齐到已验收的迁移版本，用 `./compose --profile tools run --rm --no-deps migrate` 按已演练的顺序显式执行。
3. 将候选配置原子替换为 `compose.json`，用下面的命令按服务更新。一次更新多个服务时，把服务名作为独立参数传给同一条 `up`。如需更新 API，同时重载网关，让 Nginx 重新解析容器地址。

```sh
deploy="$HOME/Library/Application Support/video-x/deploy/production"
"$deploy/compose" up -d --wait --wait-timeout 75 --no-build --pull never --no-deps api
"$deploy/compose" exec -T gateway nginx -s reload
curl -fsS http://127.0.0.1:8380/api/health/ready
```

4. 对照容器实际镜像 ID、卷挂载和服务健康状态。在 8380 验收改动相关入口。播放改动抽检两块盘的已登记影片，确认鉴权、`HEAD 200`、范围请求 `206` 和解码。图片改动分别检查封面、剧照；涉及 Android 代理时核对 HTTPS 健康接口和管理路径的 404。记录未覆盖的验证项。
5. 验收失败时把发布前的配置还原，用相同的 `up` 重建受影响服务，API 变更后重载网关。数据库版本变化须按经验证的迁移或恢复方案处理，避免用镜像回滚覆盖数据差异。

macOS 媒体盘服务独立于 API 镜像更新。涉及读取协议或文件任务的发布先更新测试 `reader` 和 API，用独立样片检查目录浏览、整理、播放、盘离线和恢复，再把相同的程序和 API 镜像发布到生产。重启宿主媒体服务前先确认该环境的文件任务结束。生产先更新宿主程序，保持专用 `active-host.json` 和 LaunchAgent 参数，使用同一父目录中的暂存目录替换 `playback-reader/app`，再更新 API。执行 `launchctl kickstart -k "gui/$(id -u)/com.video-x.production-playback-reader"` 并按上面的两盘播放验收。保留发布前的程序包，失败时换回并再次重启该启动项。

从旧生产配置迁移时，用 `tooling/deployment-layout.mjs` 导出的 `productionApiWithoutMediaMounts` 生成 Compose 候选配置。它核对外置盘映射并移除 API 的媒体盘绑定。检查两个数据卷、Worker 挂载和网关端口，并核对 API 的容器挂载中没有 `/Volumes/`。旧备份按备份中的镜像和配置成套恢复，升级时按测试后生产的顺序重新切换。

## 媒体盘服务的宿主任务模式

播放读取入口支持可选的 `mediaJobs` 配置。测试与生产均已启用。同一 macOS 进程处理读取请求并消费该环境的 `media.scan` 和 `media.move`。盘别名、数据库中的相对路径、整理任务与恢复记录沿用现有格式。状态页优先通过宿主服务取外置盘容量，采集快照用于兼容和回退。容器 Worker 设置 `VIDEO_X_MEDIA_JOB_OWNER=host` 后只处理资料等非媒体任务。旧版 Docker 任务模式由容器 Worker 消费媒体任务。

在相应环境的宿主配置中，`mediaJobs` 包含环境 `environment`、本机回环地址或 Unix socket 的 `databaseUrl`、逻辑工作区 `primaryRoot`、实际内置盘路径 `workspace`、允许写入的别名 `writableRoots` 和与 API 一致的 `storageLayout`。外置盘别名对应现有的 `roots`。测试可启用外置样片区，下载来源固定为 `WD_12T_DISK/DevDownload`，目标仅限同一盘的 `DevTarget`。仅普通下载草稿新提交同卷移动、发布事务已提交且两端仍为同一文件时，允许移除 `DevDownload` 中对应的原路径。验收使用可丢弃样片。回退前先排空整理及清理队列，再回退 API 和宿主服务，已完成的移动不会自动撤销。生产只开放已登记的目标盘和目录。宿主配置与数据库连接凭据按现有私有配置权限保管。

使用独立的容器转发进程连接环境各自的 PostgreSQL 时，只向 Mac 回环地址发布端口。测试使用 15432，生产使用 15433，两者均转发到各自 Compose 网络的 `db:5432`。保留 PostgreSQL 认证和环境独立的数据库卷。转发进程使用同一后端镜像的 `dist/entrypoints/media-db-relay.js`。

切换任务执行者属于单独的变更。先在独立样片和测试数据库核对同盘与跨盘整理、源文件保留、同名冲突、掉盘与重试，再核对目标环境的数据库连接归属。切换时暂停提交新媒体任务，确认扫描、整理、替换及源清理队列已排空，停掉原媒体消费者后再启用新的消费者。测试和生产分别验证。只更新读取程序的发布不切换任务执行者。

确认宿主机能读取并核对卷标识、任务能消费并落到正确目录后，再计划解除容器的外置盘挂载。回退前也要确认媒体任务已排空，保留当前配置和任务记录，再恢复原执行者与挂载。

## 创建备份

本机完整备份按需生成。下面的可执行示例用当前 Mac 内置盘，亦可把 `backup` 指向已挂载的独立备份目录。重装或更换内置盘前，从当时运行的测试和生产各生成一份完整备份，把备份包复制到另一块盘，恢复密钥分开保存。

```sh
state="$HOME/Library/Application Support/video-x"
key="$state/keys/backup.key"
backup="$HOME/Video-X Backups"
environment=test                        # 生产改为 production
node "$state/deploy/$environment/deployment-data.mjs" backup \
  --env "$environment" --to "$backup" --key "$key"
```

- 演练或重装继续使用创建该备份时的密钥。首次建立备份体系才用 `node tooling/deployment-data.mjs keygen --key "$key"`，已有备份时先找到原密钥。
- 备份工具先保存镜像和部署配置，随后确认文件任务已结束，暂停该环境的 API 和 Worker，导出数据库、图片卷、本机工作区，再启动服务并重载网关。备份时安排对应环境的短暂停机、预留足够空间。遇到任务占用或服务无法恢复时，先排查；检查 API、Worker 和网关健康后再重试。
- 成功批次包含签名 `manifest.json`、`db.dump`、`art.tar`、`workspace.tar`、`images.tar`、`deployment.tar.gz.enc` 和两份工具脚本。部署配置、账号文件和宿主程序在加密包中。数据库和图片归档也属于私有数据。共享视频单独保存在媒体盘。
- 以工具成功退出、生成正式批次目录且原环境恢复健康作为完成标准。`.incomplete-*` 是失败或进行中的批次，先检查是否仍有进程持有它。核对所选环境、批次路径和密钥可用性，并记录备份位置、时间及恢复演练结果。

## 恢复演练与正式恢复

每次演练选择一个明确的已完成批次，从该批次目录里的脚本启动。先将 `VIDEO_X_RESTORE_BUNDLE` 设为备份工具输出的完整批次目录。测试和生产的参数要与清单一致。

```sh
state="$HOME/Library/Application Support/video-x"
environment=production
bundle="${VIDEO_X_RESTORE_BUNDLE:?请设置已完成备份批次的绝对路径}"
key="$state/keys/backup.key"
node "$bundle/deployment-data.mjs" restore \
  --env "$environment" --from "$bundle" --key "$key" --drill
```

1. 演练前确认对应的 18280 或 18380 未被其他演练占用，Docker 存储有可用空间。工具验证清单签名、归档摘要与镜像，创建独立 Compose 项目、数据库卷和图片卷，恢复后逐个校验被引用的图片。演练只有 PostgreSQL、API 和网关，媒体播放可以通过宿主只读服务验收。
2. 用工具返回的入口核对登录、片库记录、封面、剧照和两盘的可播放影片。需要验证备份里的宿主程序时，用临时回环端口启动恢复出的播放程序并读取两块盘，结束后停掉进程。记录各项结果和演练的准确项目名。
3. 正式重装或换盘先演练，准备 macOS、Node、Docker Desktop 和原命名的两块外置媒体盘，确认宿主机可读取正确的卷标识。使用同一命令，将 `--drill` 改成 `--install`。目标项目、部署目录、工作区和命名卷需要是全新的；同名旧数据先按单独确认的方案导出、保全或切换。工具拒绝覆盖已有目标。
4. 正式恢复会注册媒体服务和数据库回环转发，生产还会注册 Android 局域网代理。检查真实入口、盘标识、图片和播放。配置了宿主任务的媒体服务先以只读模式运行。核对恢复出的待处理任务、下载目录和目标目录后，将对应环境的 `playback-reader/active-host.with-media-jobs.json` 改名为 `active-host.json`，重启该环境的媒体服务以恢复文件任务，再用目标环境的 `./compose up -d --no-deps worker` 启动资料 Worker。

## 查看录入发布耗时

在运行服务的 Mac 项目目录执行以下只读命令。将 `production` 改成 `test` 可查看测试环境。

```sh
pnpm logs:publish --env production
pnpm logs:publish --env production --follow
pnpm --silent logs:publish --env production --json
```

- 默认取当前 API 容器最后 1000 行和宿主 `playback-reader/stdout.log` 最后 100 行，按时间显示其中最近 40 条 `import.publish` 记录。`--follow` 只输出启动后完成的请求和任务，Ctrl+C 停止。服务更换后重新执行命令。日志随容器和宿主日志保留，不补写历史任务。
- 提交请求与后台整理通过 `runId` 关联，原位发布只有请求记录。每次后台投递独立记录 `jobId` 和重试计数。后台合计为队列等待加本次处理，手动重试从新投递开始计时。API 接口时间可能与排队重叠，不能直接累加。录入列表活跃时约每秒刷新一次，页面刷新耗时另计。
- 阶段以毫秒计。等锁包括获取数据库连接，预检包含目录容量检查。文件准备、入库事务、清理和收尾分开记录。操作明细属于所在阶段，不能重复累加。copy 是实际复制，digest 是全文摘要，sync 是落盘，link 是建链接，publishLock 是等发布锁，relations 是匹配与同步来源资料。
- `fastMoves` 计同卷快速就位的文件数，`reusedTargets` 计已存在且归任务所有的目标，`copiedBytes` 计本次复制写入字节。复用旧目标仍可能计算全文摘要。失败记录保留阶段和错误码。`cleanupPending` 表示发布已提交，需检查清理状态。日志不含片名、路径、抓取内容或凭据。

## 影片盘故障

- 用 `test -r /Volumes/WD_12T_DISK/.video-x-root` 和 8T 对应的路径检查 macOS 是否能读到盘标识。无法读取时核对盘名、挂载和服务用户权限，保留原盘标识。
- 播放、目录浏览或文件检测失败时检查本环境的 LaunchAgent、媒体盘服务日志和 API 到 `host.docker.internal` 的连接。文件任务未消费时另查 `media-db-relay`、回环端口、数据库身份和文件任务状态。API 的健康检查应在媒体盘离线时继续通过。

## 清理部署与演练产物

- 先列出 `docker compose ls --all`，用 `com.docker.compose.project` 标签和容器挂载核对归属。保留 8280 与 8380 的正式项目、四个数据卷、当前和回退镜像、已完成备份、密钥及媒体盘。旧预览、开发数据库和历史迁移档案有各自的数据来源，单独评估。
- 演练完成后，取工具输出的完整 `video-x-<环境>-restore-<编号>` 项目名。确认演练目录下 Compose 的 `name`、容器项目标签，以及两个卷的 `io.video-x.environment` 标签都完全匹配。确认无需保留演练专有数据后，用演练目录的 `./compose down` 移除容器和网络，再按全名删除该演练的 `<项目名>_postgres` 及 `<项目名>_artwork`。卷是 external，`down` 之后要单独处理。最后清理对应的 `$state/rehearsals/<项目名>` 和已确认无进程使用的临时打包文件。
- 按精确对象清理。避免全局 prune、重置 Docker Desktop 和批量删除卷。删除旧部署副本前，先证明正式服务不引用它，并核对其数据已经备份或属于可重建的副本。清理后再检查 8280、8380、四个正式卷、两项播放服务和已验证的备份路径。
