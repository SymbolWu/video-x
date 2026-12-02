# home-media 迁入的本机片库

两套部署均由 Docker Compose 管理，网关仅监听本机回环地址。日常打开下表的固定入口。浏览器按主机保存登录 Cookie，测试用 localhost，生产用 127.0.0.1，两套页面可以同时登录。

| | 测试 | 生产 |
| --- | --- | --- |
| 来源 MySQL | `home_media_dev` | `home_media` |
| Compose 项目 | `video-x-test` | `video-x-production` |
| 观看端 | http://localhost:8280/ | http://127.0.0.1:8380/ |
| 管理端 | http://localhost:8280/manage/ | http://127.0.0.1:8380/manage/ |
| 安卓模拟器内的服务地址 | http://10.0.2.2:8280/ | http://10.0.2.2:8380/ |
| 本机配置目录 | `.runtime/environments/test/` | `.runtime/environments/production/` |

每套有自己的 PostgreSQL 数据卷、任务队列、图片仓库、录入目录和账号。登录名均为 `owner`，各自的密码存放在环境目录里的 `login.json`。测试库用来做界面和业务验收。自动化回归仍使用专用的临时数据库。

### Android 真机访问生产片库

与 Mac 在同一局域网的 Android 手机可使用专用预览包连接 `https://192.168.1.2:8381/`。登录启动项 `com.video-x.production-android-lan` 监听 Mac 的 `192.168.1.2:8381`，向 `127.0.0.1:8380` 转发观看端用到的 API，调用仍使用生产账号认证。管理页面和管理接口沿用本机入口。预览包内置该 IP 需要的本地证书信任配置，首次安装预填局域网地址。Mac 的局域网 IP 变化后需更新监听地址、证书和预览包。证书私钥与打包配置在本机 `.runtime/environments/production/android-lan/`。

从 `apps/android` 构建同配置的 APK，运行 `./gradlew :app:assembleDebug -PvideoXLanResources=../../.runtime/environments/production/android-lan/android-res`。验收时在登录页点「测试连接」并核对生产片库；从局域网入口请求 `/manage/` 和 `/api/manage/media` 应返回 `404`。要关闭入口，卸载 `~/Library/LaunchAgents/com.video-x.production-android-lan.plist` 对应的登录启动项。

## 运行和备份

在 video-x 仓库根目录执行以下命令查看各自的容器。将 `ps` 换成 `up -d --wait` 可以启动该环境，换成 `stop` 可以停止该环境并保留数据卷。

```sh
.runtime/environments/test/compose ps
.runtime/environments/production/compose ps
```

两个旧媒体盘须挂载到原卷名。8T 的标识文件在迁移时登记，12T 沿用原标识。test 和生产都在「系统状态 → 媒体存储」从两块登记的媒体盘选择下载目录。API 对实盘使用只读挂载。test API 挂载两个整卷供目录选择器浏览普通目录，选择器沿用隐藏目录和符号链接过滤。生产 API 挂载已登记的归档目录和下载候选目录。两套环境各有独立的录入工作区。

| 媒体盘 | test Worker 可写范围 | 生产 Worker 可写范围 |
| --- | --- | --- |
| `WD_12T_DISK` | 整卷目录 | 整卷目录 |
| `WD_8T_DISK` | 整卷目录 | 整卷目录 |

两套环境分别以只读方式将两个卷的 `.video-x-root` 绑定到 Worker。从实盘下载目录整理入库时，Worker 校验复制后的内容并保留下载源。

每套环境的 API 和 Worker 共用本环境的 `VIDEO_X_STORAGE_LAYOUT.targets` 归档目录清单。test 的实盘归档目录为两块盘各自的「日本」和「欧美」。生产 12T 的归档目录为「三级」「动漫」「国产 AV」「日本」「欧美」「国产」「上古av」「欧美系列」，8T 的归档目录为「国产 AV」「日本」「欧美」「国产」「欧美系列」。Worker 的整卷写权限与应用的入库目标登记各自生效。替换文件时，应用根据旧文件当前绑定的媒体盘和父目录锁定入库位置。

调整挂载后以运行中容器的挂载表为准。文件操作在 test 用独立样片验证实际路径和源文件摘要。生产发布核对目录树、替换入口、已有文件的只读状态及目录库记录摘要。原配置备份保存在各环境的 `backup/` 下。

系统状态区分录入工作区、图片仓库和已登记影片盘。盘标识通过容器内的 `.video-x-root` 核对。Docker Compose 通过 `VIDEO_X_HOST_STORAGE_SNAPSHOT` 指向只读挂载的宿主机容量快照，UUID 匹配且采样不超过三分钟时才显示容量。缺少有效读数时，挂载状态仍独立显示。本机登录启动项 `com.video-x.storage-status` 每分钟运行一次采集器。注册时用 `tooling/macos-storage-snapshot.mjs` 将盘根 UUID 标识与 macOS 卷 UUID 对照登记。后续采集只查询对应 macOS 卷的容量。采样文件位于 `~/Library/Application Support/video-x/storage-status/storage.json`。两套环境共用这些宿主机读数。

每套环境的 `migration/<快照摘要>/` 下保存以下文件。

- `snapshot.json` 是业务表的一致性只读快照。源库、快照时间和 SHA-256 在 `report.json`。
- `issues.json` 按旧记录 ID 列出缺文件、无效日期、重复标签和分集顺序等处理结果。`live-check.json` 记录从运行中容器和网关核验的结果。
- `before.dump` 为导入前的数据库备份，`reconciled.dump` 为最终迁移备份。恢复演练在独立 PostgreSQL 16 实例执行，结果在 `restore-check.json`。数据库备份引用的图片字节在本环境 `art/`，其 SHA-256 清单可从 `art-inventory.json` 取得。

迁移完成后的编辑需要另行备份。在该环境的目录执行 `./compose exec -T db pg_dump -U video_x -d video_x -Fc > 新备份.dump`，使用新的文件名，并一起备份本环境的图片、配置、账号文件和录入目录。恢复时先在单独的 PostgreSQL 16 实例建立 `video_x` 角色及空数据库，用 `pg_restore --exit-on-error` 将备份导入该空库。配套复制图片和录入文件，核对影片数、图片摘要、盘标识和播放计划后再切换入口。两个源库和旧系统继续独立运行。

## 影片盘离线的排查

1. 在 Mac 上确认卷已按原名挂载，并能读取该卷原有的 `.video-x-root`。卷尚未挂载时先检查线缆、供电、硬盘盒和磁盘工具里的状态。
2. Mac 能读卷标识时，检查 Docker Desktop 的文件共享路径是否覆盖两个卷，再新建一个只读容器尝试读同一卷标识。如果原容器报 `EBADF` 或 `ENOTDIR`、新容器也挂不上，故障在 Docker Desktop 文件共享层。再次重建应用容器也会使用同一文件共享层。需要恢复共享时，先检查整理任务。重启 Docker Desktop 会短暂中断同一个守护进程里的所有项目。
3. 新探测容器可读且只有原应用容器的挂载失效时，等整理任务完成后重建对应环境的 API 和 Worker，再重启该环境网关，让代理重新解析 API 地址。保留数据库卷和原盘标识。
4. 长时间运行时，检查 macOS 的接电休眠与硬盘空闲休眠设置。显示器熄屏、主机休眠、硬盘盒自行休眠和容器挂载异常需要分别确认。

2026-12-01 在本机 Docker Desktop 4.99.0 的 VirtioFS 下，用独立 APFS 镜像复现了外接卷重挂后的共享故障。Mac 重新挂载后可读取原标识，原容器仍报 `ENOTDIR`，新容器绑定也报 `operation not permitted`。同样的样片改由 macOS 回环服务用每次请求重新打开文件的方式提供，容器通过 `host.docker.internal` 请求字节范围，摘盘前返回 `206`，摘盘期间返回 `503`，重挂后同一容器和宿主进程恢复返回 `206`。这是播放读取的隔离验证，仍需接入鉴权、播放会话和部署后再验收实际影片。整理流程涉及写入，需要单独验证。

### test 播放的宿主机只读服务

当前 test 部署使用 `com.video-x.test-playback-reader` 登录启动项。服务监听 `127.0.0.1:5276`，test API 通过 `host.docker.internal` 连接。`.runtime/environments/test/playback-reader/active-host.json` 保存磁盘路径与服务密钥，`api.env` 保存对应的 API 配置，两个文件仅当前用户可读。test 的 `mounts.json` 加载该环境文件和专用 API 镜像，Worker 与管理端文件操作沿用 Compose 挂载。

- 更新宿主机程序前从仓库根目录运行 `pnpm --filter @video-x/server build`，将生成的 `apps/server/dist/entrypoints/playback-reader.js` 安装为 `.runtime/environments/test/playback-reader/playback-reader.mjs`，再运行 `launchctl kickstart -k gui/$(id -u)/com.video-x.test-playback-reader`。`host.json` 记录直读原盘的配置。
- 如需回退 test API，配置备份位于 `.runtime/environments/test/playback-reader/mounts.before.json`。恢复备份后使用 test 的 `compose up -d --no-deps --no-build api` 重建 API，并重载 8280 的 Nginx 代理。可用 `launchctl bootout gui/$(id -u)/com.video-x.test-playback-reader` 卸载宿主机进程。
- 2026-12-01 从 8281 实播 test 库的目标影片，验证 1080p、拖动保存断点、离线提示和挂载恢复后按原断点续播。故障注入仅对 test 的 APFS 镜像入口生效，影片字节来自现有硬盘。Docker 和生产容器在验收时保持运行。

### 重装 macOS 后恢复 test

从仓库根目录执行以下命令。备份仓库代码、锁文件和 test 的 `compose.env`、`mounts.json`、`login.json`、`playback-reader/host.json`，以及同批次的数据库 dump、`art/` 和 `media/`。`host.json` 含服务密钥，应加密保存。两块媒体盘保留原卷名、原 `.video-x-root` 和文件修改时间。当前 API 镜像是本地发布产物，重装前保留镜像归档。

```sh
test_compose=.runtime/environments/test/compose
"$test_compose" config --images | sort -u | xargs docker image save --output /path/to/test-images.tar
```

1. 在新 Mac 登录桌面，启动 Docker Desktop，安装仓库要求的 Node 和 pnpm。恢复上述文件到仓库相对位置并执行 `pnpm install --frozen-lockfile`。挂载两块原盘。独立安装系统状态的容量采集器时，沿用上面的 `com.video-x.storage-status` 说明。
2. 执行 `pnpm restore:test --prepare --images /path/to/test-images.tar`。工具调整 test 的本机路径，加载 Compose 所需镜像并只启动 test PostgreSQL。已有 test 镜像时可省略 `--images`。
3. 在新建空 test 数据库中导入备份。先核对目标项目和数据库为空，再执行下列命令。数据库导入由操作者单独发起，恢复命令只校验恢复结果。

   ```sh
   .runtime/environments/test/compose exec -T db pg_restore \
     --single-transaction --exit-on-error -U video_x -d video_x < /path/to/test.dump
   ```

4. 执行 `pnpm restore:test`。工具核对数据库和盘标识，从代码构建并注册只读服务，启动 test Compose，恢复 8280 的观看端静态资源，并检查 API 能用配对密钥访问宿主服务。日常可执行 `pnpm restore:test --check` 只做检查。启动后登录 [8280](http://localhost:8280/) 核对封面、收藏、续播，再实际播放并拖动进度。

### 日常开发发布

在仓库中修改代码后运行 `pnpm deploy:test`。API 和 Worker 共享本次构建的 test 镜像，观看端和管理端一同发布到 8280。上一次镜像配置保存在 `.runtime/environments/test/mounts.before-deploy.json`。数据库迁移单独执行。需要回退时，使用上次发布对应的源码与该镜像配置，再运行 `pnpm restore:test`。

原 `video-x-viewer-check` 预览项目已并入 8280，演员和发现接口统一由 test API 提供。预览数据卷留存用于追溯。

## 迁移口径

原影片、容器和分集逐条保留。影片和分集在确认文件身份、实际大小、修改时间、容器和视频轨道后绑定版本。父容器保留原有的分集关系。每份资料的原分类、简介、封面、剧照、演职员、系列、片商、标签、收藏和个人评分按来源关联迁入。缺失的原始文件及不能确认的容器留在异常清单。

同分类、同标签属性、规范化名称相同的旧标签合为一项，原标签编码分别保留，影片关联取并集。经产品确认，两条旧标签的可见性有分歧时，合并后的标签可见。来源已有的播放次数和最后播放时间保留，新的续播位置从 video-x 的实际播放建立。旧任务队列沿用此前确认的排除规则。

无效的历史发行日期保留原文供追溯，业务资料中的日期留空。旧系列编码失效而系列外键仍有效的，按有效外键迁移。测试库两个旧分集缺少序号，沿用旧端发行日期、创建时间的排序确定顺序，结果写入异常清单。
