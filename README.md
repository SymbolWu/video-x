# video-x

个人影视资料库：观看 Web、管理 Web、Android 与模块化服务端共用真实 API。

M2 进行中，本地扫描、草稿编辑、人工发布以及 Web 和 Android 的真实播放与跨端毫秒续播已贯通。M0/M1 本地版本已交付，三端真实资料切片已运行；本机 Docker 构建、启动与重启验收已通过。能力及边界见 [阶段记录](docs/implementation/status.md)，完整目标见 [产品需求](docs/planning/product-requirements.md)。现有开发样例与用户旧库独立。

## 开发约定

从[贡献指南](CONTRIBUTING.md)开始。目录与依赖遵循[代码规范](docs/standards/code.md)，页面设计和验收遵循[界面与交互规范](docs/standards/interface.md)。仓库代理入口为 [AGENTS.md](AGENTS.md)。

## 本地启动

### Glass UI 组件库预览

使用 Node 24 和 pnpm 9，在仓库根目录执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm --filter @video-x/admin dev
```

打开 [Glass UI 2.0 总览](http://localhost:5181/glass-ui-v2.html) 或[组件目录](http://localhost:5181/glass-ui-v2.html#components)。可以在[玻璃材质](http://localhost:5181/glass-ui-v2.html#materials)切换背景、分别调节四种材质并对照默认值，或试用[家庭影院](http://localhost:5181/glass-ui-v2.html#cinema)和[资料管理](http://localhost:5181/glass-ui-v2.html#library)。播放器使用静帧和模拟时间轴，收藏、播放和资料修改只在预览中生效。详见[设计与验收记录](docs/implementation/glass-ui-v2.md)。

对照 1.0 时，打开 [Glass UI 预览](http://localhost:5181/glass-ui.html)，也可直接进入[组件目录](http://localhost:5181/glass-ui.html#components)或[组合场景](http://localhost:5181/glass-ui.html#scenarios)。

预览使用内置样例，启动管理端 Vite 即可浏览。若已通过 `pnpm dev` 启动前端，直接打开同一地址。

### 只开发前端

先确认 Docker 测试网关 8280 已运行。使用 Node 24 和 pnpm 9，在项目根目录执行以下命令。

```sh
curl -fsS http://127.0.0.1:8280/api/health/ready
pnpm install --frozen-lockfile
pnpm dev
```

- 观看端打开 <http://localhost:5180/>。
- 管理端打开 <http://localhost:5181/>。

`pnpm dev` 只启动这两个前端。`/api` 会转发到 8280，两端使用测试账号与数据。用 `localhost` 打开开发页面，让浏览器把测试登录与 `127.0.0.1:8380` 的生产登录分开保存。首次启动测试网关及测试账号入口见 [部署操作手册](docs/implementation/deployment-runbook.md)。

### 直接开发后端

需要运行 API 源码或本地数据库集成测试时，再准备独立的本机 PostgreSQL 16。Android 开发使用 JDK 17 和 SDK 36。

```sh
pnpm db:local
pnpm db:migrate
pnpm account:create
pnpm demo:seed
pnpm --filter @video-x/server dev
# 在另一个终端让前端接入本地 API
VIDEO_X_DEV_API_ORIGIN=http://127.0.0.1:5120 pnpm dev
# 需要处理后台任务时在独立终端运行
pnpm dev:worker
```

`db:local` 只管理本项目 `.runtime` 下的 PostgreSQL，端口 54339，生成权限受限的 `.env`；不会访问旧库。`account:create` 从标准输入设置单账号；`demo:seed` 仅用于开发，明确插入虚构资料，没有视频文件。已有配置不会被覆盖。

要将 PostgreSQL 状态放在仓库外，在本机 `.env` 设置 `VIDEO_X_LOCAL_STATE_DIR`，`db:local` 和 `db:stop` 都会使用该目录。移动已有目录前，先用 `pnpm db:stop` 停库，再一起迁移 `postgres` 与 `pg-password`。

源码 API 默认监听 `127.0.0.1:5120`。结束时 `pnpm db:stop` 仅停止本项目数据库。

## M2 录入和播放试用

先运行 `pnpm db:migrate`，用 `node tooling/media-sample.mjs` 准备项目专属的 22 秒测试片，启动开发服务与 worker。在管理端「系统状态」选择测试下载目录，回到「录入工作台」打开文件树并勾选测试片。设置整理目标，补齐完整发行日期、保存并核对，再手动发布。本地开发使用 PATH 中的 ffprobe，容器镜像内置该工具，无需向后端配置可执行文件路径。

发布后，在观看 Web 或 Android 打开该片详情并播放。暂停或退出后，另一端的详情会显示「继续播放」和断点时间。Android 模拟器连接开发 API 使用 `http://10.0.2.2:5120/`。目前已实测 MP4/H.264/AAC 的双向续播。

部署到真实媒体盘时选定一个专用根目录，首次放置一个仅含 UUID 的 `.video-x-root` 文件（已有标识须保留）。原生运行用 `VIDEO_X_MEDIA_ROOT` 指定根目录。容器运行把 `VIDEO_X_MEDIA_HOST_DIR` 指向这个目录，在原 Compose 命令上增加 `-f compose.yaml -f compose.media.yaml`；API 和 worker 使用同一只读挂载。界面不接受任意磁盘路径。

## 容器试用

Docker 测试入口为 <http://localhost:8280/>，生产入口为 <http://127.0.0.1:8380/>，各自的管理端在 `/manage/`。8180 是独立的基础容器验收入口，启动见 [开发与容器运行](docs/implementation/operations.md)。

## 验证

```sh
pnpm contracts:generate
pnpm typecheck
pnpm test
pnpm test:ui
pnpm build
pnpm contracts:check
pnpm android:build
```

浏览器回归使用本地构建和内置测试资料，覆盖管理端与窄屏观看端。可使用已安装的 Chrome，或先执行 `pnpm exec playwright install chromium`。

全新空开发库可用 `pnpm dev:bootstrap` 生成随机账号及样例。该命令生成的开发凭据仅限本机开发库使用。

[运行与容器说明](docs/implementation/operations.md) · [工程决定](docs/implementation/architecture.md) · [数据库启用清单](docs/implementation/schema-scope.md)。没有运行原型 localStorage 作为正式数据源。
