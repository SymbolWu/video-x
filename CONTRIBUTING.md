# 在 video-x 开发

## 开始一项改动

先用一句话写清用户从哪里进入、完成什么事、完成后回到哪里。列出受影响的端、数据和可观察的验收结果。缺少视觉细节时沿用相邻页面与现有组件。产品语义存在两种合理解释时，把会造成的具体差异交给负责人决定。一次局部样式修复只需在任务或提交说明中记录这几项。

- 模块归属、依赖和持久化规则见 [代码规范](docs/standards/code.md)。
- 页面布局、组件状态和跨端验收见 [界面与交互规范](docs/standards/interface.md)。
- 涉及数据模型和跨端 API 的决定沿用 [工程决定](docs/implementation/architecture.md) 和 [产品需求](docs/planning/product-requirements.md)。改变已有决定时同步更新对应条款，保留历史验收记录的日期。

## 分支与提交

1. `main` 是稳定主线。新开发从最新的 `main` 切出短期分支，例如 `git switch -c feat/film-catalog main`。同一个任务沿用自己的分支。需要并行开发时，每个任务使用独立 worktree。
2. 开发分支统一命名为 `feat/<短主题>`，主题使用小写英文、数字和短横线。功能、修复与重构都用 `feat/`，变更类型写在提交标题中。用 `pnpm check:branch` 验证开发分支名称。
3. 一次提交对应一项可验证、可单独回退的改动。标题写为 `type(scope): 行为摘要`，例如 `fix(catalog): 返回片库时恢复原卡片焦点`。检查暂存差异，按功能提交。
4. 开发分支验收通过后合入 `main`。配置远端后，使用以 `main` 为目标的 PR 并等待检查通过。本地开发按同一验收清单自审，优先用 `git merge --ff-only` 快进合入。共享提交通过后续修复或 `git revert` 回退，涉及迁移与文件操作时另记恢复步骤。

## 推送前检查

在仓库根目录运行 `pnpm install --frozen-lockfile` 时，安装脚本会为本仓库启用 [pre-push](.githooks/pre-push)。已有自定义 `core.hooksPath` 或其他 Git 钩子时保留原配置，可在现有 pre-push 中调用 `pnpm check:push`。CI 和没有 `.git` 的构建目录跳过安装。

推送分支时自动执行 `pnpm check:push`，依次检查 lint、格式、Web 源码边界、工程脚本测试和 TypeScript 类型。失败时推送中止，修复后重新提交并推送即可。提交、删除分支和单独推送标签不触发检查。GitHub CI 通过 `pnpm check` 复用这些检查。

手动运行 `pnpm check:push` 始终检查当前工作区。Git 钩子则检查每个待推送分支的最新提交。

- 推送当前提交且工作区干净时，直接检查本地代码。
- 有未提交的修改或推送其他版本时，钩子将待推送的提交导出到临时目录，按锁文件离线安装依赖并检查，保留工作区和暂存区原样。遇到离线缓存缺失时，在对应版本执行一次 `pnpm install --frozen-lockfile`。
- 推送尚未引入 `check:push` 的旧版本时，使用该版本的 `pnpm check:standards` 和 `pnpm typecheck`。

## 交付前怎么验

测试和生产发布均须有产品负责人对目标环境的明确指令。日常改动先在本地开发版和浏览器回归中验证。获得测试环境的发布指令后，再从 8280 实际入口验收受影响的流程。管理端和观看端使用 `http://localhost:8280`，安卓模拟器连接 `http://10.0.2.2:8280/`。测试发布记录注明 test 所运行的提交和实际验收结果。需要写入媒体的验收使用 test 自有目录中的样片。容器操作见 [部署、备份与恢复操作手册](docs/implementation/deployment-runbook.md)。

日常用 `pnpm dev` 启动 5180 观看端、5181 管理端和 5120 源码 API。API 连接共享测试库，保存会影响测试数据。迁移、文件操作和 Worker 验收用独立开发库与 `pnpm dev:isolated`。 [本地启动](README.md#本地启动)

在当前工作区用 `pnpm deploy:test --scope gateway` 发布管理端和 Web 观看端，或用 `--scope api`、`--scope worker`、`--scope backend` 发布对应服务。`pnpm deploy:test` 发布网关、API 和 Worker。播放读取服务有改动时单独执行 `pnpm deploy:test --scope reader`。数据库迁移单独执行，文件操作使用 test 的独立样片目录。发布与回滚命令见[发布测试](docs/implementation/deployment-runbook.md#发布测试)。

| 改动 | 验收方式 |
| --- | --- |
| 手写代码、依赖或工程结构 | `pnpm check:push`，包含 `pnpm check:standards` 和 `pnpm typecheck`。 |
| 管理端、观看端及共享 Web 组件 | `pnpm test:ui` 构建两个前端并运行浏览器回归。通过实际入口再走一次受影响流程。样式变化附典型内容和最容易出问题的状态对照。 |
| 服务端、Worker、迁移、SDK | `pnpm check` 包含规范、类型、独立数据库集成、构建和契约重生成比对。集成测试需要本机 PostgreSQL、FFmpeg 和指向专用 `*_test` 数据库的 `TEST_DATABASE_URL`。跨盘验收提供独立的测试文件系统，检查测试结果中的跳过项。 |
| Android | `pnpm android:test` 和 `pnpm android:build`。涉及交互或解码时，安装开发包验证目标场景，注明模拟器或真机及实际播放的版本。 |
| 文档、流程或检查工具 | 核对文档中的路径、命令及入口。修改检查规则时，用一个应通过和一个应被拒绝的样例验证边界。 |

首次运行浏览器回归，可执行 `pnpm exec playwright install chromium`，也可使用本机 Chrome。GitHub 工作流执行规范检查、浏览器回归、服务端与 Android 验证和容器检查。本地执行全仓检查前先保存手工编辑的契约，`contracts:check` 会运行生成器。

交付说明给出实际入口、验收数据、结果和未覆盖项。功能完成的依据是用户在目标端得到预期结果，且能取消、纠错或返回。重新抓取、长任务和版本切换还须检查重复提交、离开后回来和失败恢复。清单见 [合并请求模板](.github/pull_request_template.md)。
