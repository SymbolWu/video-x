# DeepSeek Design Ultra · 2026-11-30

三端高保真原型：**Web 观看端、Web 管理端、原生移动端**。同一套令牌与玻璃材质，覆盖视频库的选片、维护与播放。

- 入口：[index.html](index.html)（设计总览，含三端实时预览与页面索引）
- 观看端：[web/index.html](web/index.html)
- 管理端：[admin/index.html](admin/index.html)
- 移动端：[mobile/index.html](mobile/index.html)
- 设计规范与原则：[docs/design-guide.md](docs/design-guide.md)
- 参考与取舍：[docs/research.md](docs/research.md)

## 怎么看

**不能直接双击 index.html。** 原型用 ES Module 与相对路径，`file://` 下会被同源策略拦下（页面空白、链接和图片都失败）。必须起一个静态服务器，把 **本目录** 当根：

```bash
# 仓库根目录执行，零依赖
node design/deepseek-design-11-30-ultra/scripts/preview.mjs
```

然后打开 <http://127.0.0.1:4192/index.html>。窗口宽 1440 × 900 对照桌面，390 左右看手机；移动端页面也可以直接在手机上打开，会铺满屏幕。

误用 `file://` 打开时，页面底部会给出上面这条命令的提示，三个客户端页也有同样的兜底。

原型是纯静态 HTML / CSS / ES Module，没有构建步骤，不依赖正式应用的服务端。播放进度、发布、隐藏分类等状态在内存里模拟，刷新即回到初始数据。最近浏览的系列和最近收藏的演员保存在当前浏览器，同源的 Web 与移动端原型共用。

### Ultra 观看端

[发现](http://127.0.0.1:4192/web/index.html#/discover) 沿用原版的模块和示例数据。观看端顶栏使用 OpenDesign 标识，主导航和片库页签的指示线随选中项滑动。「我的」打开设置面板，可切换主题或进入 Ultra 管理端。

[片库](http://127.0.0.1:4192/web/index.html#/library) 切换页签或分类时保留顶栏、标题和页签。排序与筛选从按钮下方展开。排序字段与方向一并确认，重置恢复当前页签的默认排序。影片可按添加时间、发行年份和评分排序，可组合观看状态、喜欢状态、发行年份和评分条件。

[演员](http://127.0.0.1:4192/web/index.html#/library/people) 默认显示女演员，可按收藏状态和性别筛选，并以作品数量或添加时间升降序排列。在演员详情可收藏或取消收藏，返回目录可看到更新。

[系列](http://127.0.0.1:4192/web/index.html#/library/series) 通过外侧分类栏筛选，按作品数量或添加时间升降序排列。海报与横图两种布局可对照黑暗骑士、沙丘和侏罗纪公园的三层、双层与单层封面。

### Ultra 移动端

[发现](http://127.0.0.1:4192/mobile/index.html#/discover) 支持触屏横滑、桌面拖动和按钮切换继续观看卡片，点卡片进入续播。沿着系列看展示最近打开的一个系列，最近收藏的演员最多展示五位，Web 发现页采用同一份记录。

[片库](http://127.0.0.1:4192/mobile/index.html#/library) 片库页签右侧的搜索按钮在原位展开输入框，展开和收起占用同一行。完成后恢复页签并在按钮上显示当前关键词，影片、演员和系列各自保留关键词。结果随输入更新，并与当前分类和筛选叠加。排序和筛选用毛玻璃底部面板。先选择条件，再确认，关闭面板会放弃草稿。影片和系列均支持三列海报、两列横图，系列封面叠放。演员为三列网格，默认显示女演员，系列只使用外侧分类。

[收藏](http://127.0.0.1:4192/mobile/index.html#/collections) 默认显示收藏夹，右上角可新建。横图可作为单张封面，海报可以拼接。点击收藏夹进入片单，另一个页签展示喜欢的影片。影片详情可搜索、新建和多选收藏夹。

[影片详情](http://127.0.0.1:4192/mobile/index.html#/film/dune2) 沿用 Web 的版本和影片资料。点选版本会更新分辨率、编码和文件信息，并用于进入播放器。剧照缩略图可横向浏览，打开大图后支持横滑、上下张按钮和键盘方向键。喜欢与收藏夹是独立操作，收藏夹面板支持按名称或简介搜索、多选和新建，保存后详情立即更新，取消保留原有归属。

[我的](http://127.0.0.1:4192/mobile/index.html#/profile) 按现有接口展示显示名、影片／喜欢／已看统计、可续播作品数与收藏夹数量，原型使用样本数据。喜欢和已看统计可点入对应列表，继续观看跳转到发现页的续播区。外观可切换本机主题，连接区可编辑服务器地址。「测试连接」从运行预览的电脑查询所填地址的 `/api/health/ready`，显示成功、服务尚未就绪或连接失败。「保存地址」单独写入浏览器，原型片库仍使用样本数据。

| 页面内容 | 正式接口与数据来源 |
| --- | --- |
| 显示名与首字头像 | `GET /api/auth/me` 的 `displayName`，来源为 `profiles.display_name` |
| 影片、已喜欢、已看 | `GET /api/browse/facts` 的 `films`、`favorites`、`watched`，基于已发布作品与 `user_media_state` |
| 已看列表与继续观看 | `GET /api/media?watched=true` 和 `GET /api/media?resumable=true&sort=lastPlayed`，分别使用 `watched_at` 和可用的 `playback_progress` |
| 收藏夹数量 | `GET /api/collections` 的返回列表，基于当前个人资料的未归档收藏夹 |

完整观看历史与累计观看时长当前没有读取接口。默认清晰度、字幕语言、局域网限制和主题色也没有个人偏好读写接口。服务器版本来自管理端的运行状态接口，健康检查反映服务就绪状态。原型主题可在总览、Web 观看端或移动端「我的」切换。

### 验证

启动预览后，在仓库根目录运行以下命令。使用已安装的 Chrome，验证 1440 × 900 和 390 × 844 下的顶栏、下悬面板和片库切换。追加 `--evidence` 可以重拍[验收截图](evidence/README.md)。

```bash
ULTRA_BROWSER_CHANNEL=chrome node design/deepseek-design-11-30-ultra/scripts/check-library.mjs
ULTRA_BROWSER_CHANNEL=chrome node design/deepseek-design-11-30-ultra/scripts/check-mobile.mjs
ULTRA_BROWSER_CHANNEL=chrome node design/deepseek-design-11-30-ultra/scripts/check-mobile-film.mjs
```

连接测试回归默认使用临时健康检查服务。设置 `ULTRA_TEST_SERVER_URL=http://127.0.0.1:8280/` 可一并验证本机 test 环境。浏览器预览在电脑上发起请求，模拟器专用地址 `10.0.2.2` 对应电脑上的 `127.0.0.1`。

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
| 观看端 · 收藏 | 点右上角「新建收藏夹」 | 新建空收藏夹并显示在列表首位 |
| 手机 · 片库 | 长按海报 | 进入多选，点按继续选，底部出现操作条 |
| 手机 · 底部面板 | 从顶部手柄向下拖动超过 90 px | 关闭面板 |
| 观看端 · 海报 | 悬停后点书签按钮 | 打开「加入收藏夹」多选面板 |
| 观看端 · 详情 | 点「收藏夹」或「在收藏夹里 · 加入」 | 同一个收藏面板，保存后徽标即时更新 |

### 收藏夹

海报悬停、详情页「收藏夹」按钮、详情侧栏「在收藏夹里 · 加入」都打开同一个面板：面板可按名称或简介搜索，显示横图或海报封面和影片数量；切换搜索词保留多选。新建后自动选中，点保存后创建收藏夹并提交选择。一部作品可以进多个收藏夹，保存后详情页徽标与片单计数同步更新。要验证多收藏夹场景，打开 [24 个收藏夹示例](http://127.0.0.1:4192/web/index.html?demo=collections#/film/dune2)。

### 打印

管理端的资料库、分类与任务页可以直接 `⌘P` 打印或存 PDF：隐藏侧栏、工具条与主题入口，换成白底黑字，表格按整页展开。截图见 [evidence/print-admin.jpg](evidence/print-admin.jpg)。

## 三端与页面

| 端 | 路由 | 页面 |
| --- | --- | --- |
| Web 观看端 | `#/discover` | 发现：继续观看、片库精选、最近添加、系列与演员入口 |
| | `#/library` | 片库：影片 / 演员 / 系列，分类、排序与筛选，影片和系列支持海报与横图 |
| | `#/film/:id` | 影片详情：版本与文件、演员、系列、收藏夹、技术资料 |
| | `#/series/:id` | 系列：有序作品、系列进度、续播定位 |
| | `#/person/:id` | 演员：馆藏作品 |
| | `#/collections` | 收藏：收藏夹（默认）、喜欢的影片 |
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

**信息密度优先。** 桌面 1440 × 900 的片库影片海报和演员各显示 8 列，管理端首屏可见 12 行表格；影片详情顶部只留 210 px 剧照带，不做全屏横幅。手机上 3 列海报、底栏悬浮，上一屏与下一屏之间保持 8–12 px 的紧凑节奏。

**玻璃是界面材质，不是装饰。** 导航、工具条、检视面板、浮层、播放控件、手机底栏使用玻璃；表格、表单和长文坐在实色表面上，12 号字在暗色下仍然清楚。玻璃最多三档（chrome / panel / sheet），统一由 `--blur-1/2/3` 与 `--mat-1/2/3` 驱动。

**毛玻璃只做三件事。** 半透明底色、背景模糊、1 px 描边加外阴影。没有镜面勾边，没有内高光，也没有指针跟随的柔光；三档模糊（chrome / panel / sheet）统一由 `--blur-1/2/3` 与 `--mat-1/2/3` 驱动。系统开启“减少动画”时，动效全部退化为即时状态。

**状态说清楚。** 观看端区分已看 / 未看 / 看到何处 / 缺演员资料；管理端区分待核对 / 待发布 / 已确认 / 失败，并在隐藏分类、发布、合并这类会影响数据的地方先说明影响范围。

## 与既有设计的关系

- `design/2026-11-film-catalog` 是三端设计基线，本套原型沿用它的信息架构与页面职责（发现 / 片库 / 收藏；录入 / 资料维护 / 运行）。
- `design/2026-11-opendesign` 探索观看端视觉，本套把它收敛成可复用的材质系统，并扩展到管理端与移动端。
- 产品规则以 `docs/planning/product.md` 与 `docs/standards/interface.md` 为准；本原型没有新增产品条款。

## 目录

```
deepseek-design-11-30-ultra/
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
- 手机「我的 → 外观」：切换本机主题；
- Web 观看端「我的」以及管理端右下角的调色板按钮：就地切换；
- 直达链接：`?theme=jade`（不写入偏好），例如 `web/index.html?theme=jade#/discover`。

选择会写入 `localStorage`，四个页面共用。色值与使用约定见 [docs/design-guide.md](docs/design-guide.md#6-主题)。
