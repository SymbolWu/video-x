# DeepSeek Design · 2026-11-30

三端高保真原型：**Web 观看端、Web 管理端、原生移动端**。同一套令牌与玻璃材质，覆盖视频库的选片、维护与播放。

- 入口：[index.html](index.html)（设计总览，含三端实时预览与页面索引）
- 观看端：[web/index.html](web/index.html)
- 管理端：[admin/index.html](admin/index.html)
- 移动端：[mobile/index.html](mobile/index.html)
- 设计说明：[docs/design-system.md](docs/design-system.md)
- 参考与取舍：[docs/research.md](docs/research.md)

## 怎么看

**不能直接双击 index.html。** 原型用 ES Module 与相对路径，`file://` 下会被同源策略拦下（页面空白、链接和图片都失败）。必须起一个静态服务器，把 **本目录** 当根：

```bash
# 仓库根目录执行，零依赖
node design/deepseek-design-11-30/scripts/preview.mjs
# 等价写法
python3 -m http.server 4181 --bind 127.0.0.1 --directory design/deepseek-design-11-30
```

然后打开 <http://127.0.0.1:4181/index.html>。窗口宽 1440 × 900 对照桌面，390 左右看手机；移动端页面也可以直接在手机上打开，会铺满屏幕。

误用 `file://` 打开时，页面底部会给出上面这条命令的提示，三个客户端页也有同样的兜底。

原型是纯静态 HTML / CSS / ES Module，没有构建步骤，不依赖正式应用的服务端。播放进度、发布、隐藏分类等状态在内存里模拟，刷新即回到初始数据。

### 状态演示

数据视图可以强制进入加载或失败状态，用来评审这两个状态：

```
web/index.html?state=loading#/library
web/index.html?state=error#/library
admin/index.html?state=loading#/media
admin/index.html?state=error#/ingest
mobile/index.html?state=loading#/library
```

“重试”会把状态恢复正常并保留当前分类、排序与搜索词。

### 快捷键与手势

| 位置 | 操作 | 结果 |
| --- | --- | --- |
| 观看端 | `g` 然后 `d` / `l` / `c` | 发现 / 片库 / 收藏 |
| 观看端 | `⌘K` 或 `/` | 搜索面板（Tab 在面板内循环） |
| 管理端 | `g` 然后 `i` / `m` / `a` / `s` / `c` / `j` | 录入 / 影片 / 演员 / 系列 / 分类 / 任务 |
| 观看端 · 播放器 | `Space` / `K`、`←` `→`、`F`、`M` | 播放暂停、快退/快进 1%、全屏、静音 |
| 管理端 | 抽屉或弹窗打开时 | Tab 被限制在浮层内，Esc 关闭并回到触发按钮 |
| 观看端 · 收藏 | 拖动收藏夹卡片 | 调整顺序 |
| 手机 · 片库 | 长按海报 | 进入多选，点按继续选，底部出现操作条 |
| 手机 · 底部面板 | 向下拖动超过 90 px | 关闭面板 |
| 观看端 · 海报 | 悬停后点书签按钮 | 打开「加入收藏夹」多选面板 |
| 观看端 · 详情 | 点「收藏夹」或「在收藏夹里 · 加入」 | 同一个收藏面板，保存后徽标即时更新 |

### 收藏夹

海报悬停、详情页「收藏夹」按钮、详情侧栏「在收藏夹里 · 加入」都打开同一个面板：列出全部收藏夹（含封面与数量），多选后保存；面板里可以直接新建收藏夹，新建后立即选中并留在当前作品。一部作品可以进多个收藏夹，保存后详情页徽标与片单计数同步更新。

### 打印

管理端的资料库、分类与任务页可以直接 `⌘P` 打印或存 PDF：隐藏侧栏、工具条与主题入口，换成白底黑字，表格按整页展开。截图见 [evidence/print-admin.jpg](evidence/print-admin.jpg)。

## 三端与页面

| 端 | 路由 | 页面 |
| --- | --- | --- |
| Web 观看端 | `#/discover` | 发现：继续观看、片库精选、最近添加、系列与演员入口 |
| | `#/library` | 片库：影片 / 演员 / 系列，分类范围，排序、筛选、网格与列表 |
| | `#/film/:id` | 影片详情：版本与文件、演员、系列、收藏夹、技术资料 |
| | `#/series/:id` | 系列：有序作品、系列进度、续播定位 |
| | `#/person/:id` | 演员：馆藏作品 |
| | `#/collections` | 收藏：喜欢的影片、喜欢的演员、收藏夹 |
| | `#/player/:id` | 播放器：玻璃控件、章节、队列、版本切换 |
| Web 管理端 | `#/ingest` | 录入工作台：队列、检视面板、发布确认、最近处理 |
| | `#/media` | 影片资料库：表格与封面视图、批选、筛选 |
| | `#/media/:id` | 影片编辑：字段、版本、演员关系、标签、封面、字段锁定 |
| | `#/actors` | 演员：列表与资料抽屉（合并、归档） |
| | `#/series` `#/collections` | 系列成员与排序；收藏夹维护 |
| | `#/categories` | 分类树：计数、可见性、隐藏影响预览 |
| | `#/tags` | 标签：按属性组维护 |
| | `#/jobs` `#/settings` | 后台任务队列与日志；存储卷、健康、活动记录 |
| 原生移动端 | `#/discover` `#/library` | 发现；片库（影片 / 演员 / 系列 + 筛选面板） |
| | `#/film/:id` `#/player/:id` | 详情与版本面板；播放器玻璃控件 |
| | `#/collections` `#/profile` `#/person/:id` | 收藏；我的；演员 |

## 设计取向

**信息密度优先。** 桌面 1440 × 900 首屏可见 6 列海报（片库）或 12 行表格（管理端）；影片详情顶部只留 210 px 剧照带，不做全屏横幅。手机上 3 列海报、底栏悬浮，上一屏与下一屏之间保持 8–12 px 的紧凑节奏。

**玻璃是界面材质，不是装饰。** 导航、工具条、检视面板、浮层、播放控件、手机底栏使用玻璃；表格、表单和长文坐在实色表面上，12 号字在暗色下仍然清楚。玻璃最多三档（chrome / panel / sheet），统一由 `--blur-1/2/3` 与 `--mat-1/2/3` 驱动。

**毛玻璃只做三件事。** 半透明底色、背景模糊、1 px 描边加外阴影。没有镜面勾边，没有内高光，也没有指针跟随的柔光；三档模糊（chrome / panel / sheet）统一由 `--blur-1/2/3` 与 `--mat-1/2/3` 驱动。系统开启“减少动画”时，动效全部退化为即时状态。

**状态说清楚。** 观看端区分已看 / 未看 / 看到何处 / 缺演员资料；管理端区分待核对 / 待发布 / 已确认 / 失败，并在隐藏分类、发布、合并这类会影响数据的地方先说明影响范围。

## 与既有设计的关系

- `design/2026-11-film-catalog` 是三端设计基线，本套原型沿用它的信息架构与页面职责（发现 / 片库 / 收藏；录入 / 资料维护 / 运行）。
- `design/2026-11-opendesign` 探索观看端视觉，本套把它收敛成可复用的材质系统，并扩展到管理端与移动端。
- 产品规则以 `docs/planning/product.md` 与 `docs/standards/interface.md` 为准；本原型没有新增产品条款。

## 目录

```
deepseek-design-11-30/
  index.html            设计总览
  index.css index.js
  assets/
    css/tokens.css      语义令牌
    css/base.css        排版、按钮、表格、表单
    css/glass.css       材质、氛围背景、浮层
    js/icons.js         统一图标集
    js/data.js          38 部影片与三端共用数据
    js/ui.js            路由、浮层、提示
    media/              WebP · 海报 250/500、剧照 780、人物 96/138
    media.json          资产清单与 TMDB 出处
  web/                  观看端（index.html + web.css + web.js）
  admin/                管理端（index.html + admin.css + admin.js）
  mobile/               移动端（index.html + mobile.css + mobile.js）
  docs/                 设计系统与研究笔记
  evidence/             关键界面截图
```

## 素材

海报、剧照与人物头像来自 TMDB，仅用于本仓库设计原型的评审展示；清单与逐项出处见 [assets/media.json](assets/media.json)。数据里的影片、版本、文件大小、进度均为示例值。
## 主题

六套主色：玫瑰（默认）、琥珀、珊瑚、翡翠、天青、紫罗兰。只换强调色与背景氛围光，表面、文字和状态色保持不动。

- 总览页「主题」区：点一下同时切换本页与三个实时预览；
- Web 观看端与管理端右下角的调色板按钮：就地切换；
- 手机「我的 → 外观」：同一组色板；
- 直达链接：`?theme=jade`（不写入偏好），例如 `web/index.html?theme=jade#/discover`。

选择会写入 `localStorage`，四个页面共用。色值与使用约定见 [docs/design-system.md](docs/design-system.md#12-主题)。