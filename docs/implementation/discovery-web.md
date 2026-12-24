# Web 观看端发现页实施和验收

2026-12-17 · [产品方案与回归用例](../planning/discovery-picks.md)

Web 延用观看端原有组件和深浅主题。Android 和管理端界面未改动。契约变更同步生成 TypeScript 和 Kotlin SDK。

## 页面与数据

| 入口 | 页面 | 数据与交互 |
| --- | --- | --- |
| 每日推荐 | `#/discover/daily` | `GET /api/discover/daily` 返回当期片单。首页按顺序预览，完整页展示日期、数量和下次更新时间 |
| 最近添加 | `#/library` | 首页只请求前 5 部，窄屏按列数展示。进入片库后打开影片页签第 1 页，按添加时间降序 |
| 随便看看 | `#/discover/random` | `POST /api/discover/draw` 确认抽片或换批。携带原会话和批次重试不会多推进一批。`GET /api/discover/draw/{id}` 恢复结果 |
| 最近观看 | `#/discover/history` | `GET /api/discover/history` 从已起播的会话按作品去重，首页预览 8 部，完整页每页 48 部。`GET /api/discover/history/{id}` 按需读取单片记录 |

迁移 `0013_discovery` 新增两张表。每日推荐按用户、日期加锁生成，日期对应北京时间当日 04:00 至次日 04:00。片单只存有序作品 ID，展示时重新读取有效作品和个人状态。选片会话保留两小时，成功换批后续期。服务端按片库相同的查询条件抽样，客户端不下载全库 ID。浏览器标签页按用户保存当前会话标识和已确认的条件。

## 实测

在本地开发库的 Web 应用上用 Chrome 验收，包含 210 部影片、21 部有起播记录的作品。截图来自实际运行页面。

| 视口 | 画面 |
| --- | --- |
| 1440 × 900 深色 | [发现首页](evidence/discovery/home.png) · [每日推荐](evidence/discovery/daily.png) · [选片结果](evidence/discovery/draw.png) · [最近观看](evidence/discovery/history.png) |
| 390 × 844 浅色 | [发现首页](evidence/discovery/narrow.png) · [从科幻分类进入选片](evidence/discovery/filtered.png) |
| 320 × 700 浅色 | 片库和选片条件页均无横向溢出 |

- 实际接口连续抽取 11 批，每批 20 部。前 10 批共 200 部不同影片，第 11 批先给出余下 10 部，补齐后批内无重复。前后对比每日推荐顺序和观看历史均未变化。
- 页面回归覆盖首页顺序、详情返回与焦点、片库第 3 页筛选继承、单片进入详情、换批失败重试、会话过期、原条件保留、无匹配和单片播放记录。
- `pnpm check` 通过，独立测试库检查了真实起播后的进度和历史。缺少独立文件系统，跳过一项跨卷复制恢复用例。`pnpm test:ui` 全部 135 项通过。
