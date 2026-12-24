# video-x

个人影视资料库：观看 Web、管理 Web、Android 与模块化服务端共用真实 API。

M2 进行中，本地扫描、草稿编辑、人工发布以及 Web 和 Android 的真实播放与跨端毫秒续播已贯通。M0/M1 本地版本已交付，三端真实资料切片已运行；本机 Docker 构建、启动与重启验收已通过。能力及边界见 [阶段记录](docs/implementation/status.md)，完整目标见 [产品需求](docs/planning/product-requirements.md)。现有开发样例与用户旧库独立。

后续功能讨论见 [AI 功能建议](docs/planning/ai-opportunities.md)，涵盖相似影片、标签整理、资料翻译与自然语言找片。

## 开发约定

从[贡献指南](CONTRIBUTING.md)开始。目录与依赖遵循[代码规范](docs/standards/code.md)，页面设计和验收遵循[界面与交互规范](docs/standards/interface.md)。仓库代理入口为 [AGENTS.md](AGENTS.md)。

## 本地启动

### Glass UI 组件库预览

管理端、Web 观看端和共享登录页共用 [Glass UI](packages/glass-ui/src/)。设计基础、组件、组合案例和样例素材都在同一份[预览](packages/ui-preview/)中。启动预览无需数据库或 API 服务。

使用 Node 24 和 pnpm 9，在仓库根目录执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm --filter @video-x/admin dev
```

打开 [Glass UI 总览](http://localhost:5181/glass-ui.html)。按 ⌘K 或 Ctrl+K 搜索名称和用途，回车进入第一项。窄屏可以打开左上角目录。

- 从[组件目录](http://localhost:5181/glass-ui.html#components)查看 49 个条目的示例、用法与 API。可在[玻璃材质](http://localhost:5181/glass-ui.html#materials)对照四种预设，或在[页面布局](http://localhost:5181/glass-ui.html#component-page-layout)试用筛选、空状态和重置。
- 切换顶栏的背景、主色和密度，再打开[管理端布局](http://localhost:5181/glass-ui.html#layout-admin)或[观看端布局](http://localhost:5181/glass-ui.html#layout-viewer)。[组合场景](http://localhost:5181/glass-ui.html#scenarios)可体验嵌套弹窗、目录选择与抽屉。
- [家庭影院](http://localhost:5181/glass-ui.html#cinema)和[资料管理](http://localhost:5181/glass-ui.html#library)使用[内置样图](http://localhost:5181/glass-ui.html#samples)。播放使用静帧和模拟时间轴，刷新后还原收藏、进度和编辑内容。

构建后入口为 `/manage/glass-ui.html`。已有 `glass-ui-v2.html` 书签会带着查询参数和锚点跳转。见[迁移验收与页面截图](docs/planning/glass-ui-migration.md#清理验收)。

### 日常开发

使用 Node 24 和 pnpm 9。确认本机 Docker Desktop 已运行，已安装的 test 项目中 `db` 和 `media-db-relay` 已就绪。在仓库根目录执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

| 本地进程 | 入口 |
| --- | --- |
| 观看端 | <http://localhost:5180/> |
| 管理端 | <http://localhost:5181/> |
| 源码 API | <http://127.0.0.1:5120/api/health/ready> |

两个前端的 `/api` 都转到本机 5120。服务端随源码改动自动重启，通过 `127.0.0.1:15432` 访问 test PostgreSQL。无需启动 8280 网关或测试 API。两个前端都已运行时，可以单独执行 `pnpm --filter @video-x/server dev`。

**使用测试账号登录，保存、上传、播放进度等操作会修改共享测试数据。** 封面和剧照使用 test 图片卷，媒体读取在本机开发进程内完成。启动时不会执行迁移、填入样例或启动 Worker。已提交的异步任务由共享队列原有的消费者处理。配置来源和排查步骤见[开发与容器运行](docs/implementation/operations.md#日常开发)，账号入口见[部署操作手册](docs/implementation/deployment-runbook.md)。

### 使用独立开发库

没有本机 test 部署，或需要调试迁移、Worker 和文件操作时，使用独立的本机 PostgreSQL 16 和样片。Android 开发使用 JDK 17 和 SDK 36。

```sh
pnpm db:local
pnpm db:migrate
pnpm account:create
pnpm demo:seed
pnpm dev:isolated
# 需要处理后台任务时在独立终端运行
pnpm dev:worker
```

`db:local` 只管理本项目 `.runtime` 下的 PostgreSQL，端口 54339，生成权限受限的 `.env`；不会访问旧库。`account:create` 从标准输入设置单账号；`demo:seed` 仅用于开发，明确插入虚构资料，没有视频文件。已有配置不会被覆盖。

要将 PostgreSQL 状态放在仓库外，在本机 `.env` 设置 `VIDEO_X_LOCAL_STATE_DIR`，`db:local` 和 `db:stop` 都会使用该目录。移动已有目录前，先用 `pnpm db:stop` 停库，再一起迁移 `postgres` 与 `pg-password`。

源码 API 默认监听 `127.0.0.1:5120`。结束时 `pnpm db:stop` 仅停止本项目数据库。

## M2 录入和播放试用

使用独立开发库，先运行 `pnpm db:migrate`，用 `node tooling/media-sample.mjs` 准备项目专属的 22 秒测试片，再分别启动 `pnpm dev:isolated` 和 `pnpm dev:worker`。在管理端「系统状态」选择测试下载目录，回到「录入工作台」打开文件树并勾选测试片。设置整理目标，补齐完整发行日期、保存并核对，再手动发布。本地开发使用 PATH 中的 ffprobe，容器镜像内置该工具，无需向后端配置可执行文件路径。

发布后，在观看 Web 或 Android 打开该片详情并播放。暂停或退出后，另一端的详情会显示「继续播放」和断点时间。Android 模拟器连接开发 API 使用 `http://10.0.2.2:5120/`。目前已实测 MP4/H.264/AAC 的双向续播。

部署到真实媒体盘时选定一个专用根目录，首次放置一个仅含 UUID 的 `.video-x-root` 文件（已有标识须保留）。原生运行用 `VIDEO_X_MEDIA_ROOT` 指定根目录。容器运行把 `VIDEO_X_MEDIA_HOST_DIR` 指向这个目录，在原 Compose 命令上增加 `-f compose.yaml -f compose.media.yaml`；API 和 worker 使用同一只读挂载。界面不接受任意磁盘路径。

## 容器试用

Docker 测试入口为 <http://localhost:8280/>，生产入口为 <http://127.0.0.1:8380/>，各自的管理端在 `/manage/`。8180 是独立的基础容器验收入口，启动见 [开发与容器运行](docs/implementation/operations.md)。

## 验证

日常用 `pnpm check:push` 检查当前工作区，也可单独运行 `pnpm lint` 或 `pnpm typecheck`。本地安装依赖后会启用[推送前检查](CONTRIBUTING.md#推送前检查)。

```sh
pnpm contracts:generate
pnpm typecheck
pnpm test
pnpm test:ui
pnpm build
pnpm contracts:check
pnpm android:build
```

浏览器回归使用本地构建和内置测试资料，覆盖管理端与窄屏观看端。播放用例需要可从命令行调用的 FFmpeg（含 libvpx），在临时目录生成独立样片。可使用已安装的 Chrome，或先执行 `pnpm exec playwright install chromium`。

全新空开发库可用 `pnpm dev:bootstrap` 生成随机账号及样例。该命令生成的开发凭据仅限本机开发库使用。

[运行与容器说明](docs/implementation/operations.md) · [工程决定](docs/implementation/architecture.md) · [数据库启用清单](docs/implementation/schema-scope.md)。没有运行原型 localStorage 作为正式数据源。
