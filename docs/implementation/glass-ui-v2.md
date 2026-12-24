# Glass UI 2.0 设计与验收

2026-12-14 · [启动预览](../../README.md#glass-ui-组件库预览) · [组件目录](http://localhost:5181/glass-ui.html#components)

本文保留 2.0 的设计对照和历史验收画面。[统一版本](../planning/glass-ui-migration.md)后，文中的预览和源码链接已指向当前实现。

从[总览](http://localhost:5181/glass-ui.html)切换观看端和管理端，比较同一组影片与演员。左侧目录支持按中文名称、英文组件名或用途搜索，桌面按 ⌘ K 或 Ctrl K 聚焦。手机从左上角打开目录。所有截图来自运行中的本地页面。

## 当前预览框架

2026-12-14 更新。两版当时复用[预览框架和目录](../../packages/ui-preview/src/glass-ui/PreviewFrame.tsx)。2.0 在 1.0 的通栏顶栏、分组侧栏和单一内容区中加入媒体区块与组合案例。顶栏直接切换密度、深浅模式和主色，背景保留多层渐变与当前影片的环境色。统一后的预览继续读取原 2.0 的主色和深浅模式偏好。

- 从[组件目录](http://localhost:5181/glass-ui.html#components)查找基础组件。左侧「查找菜单」也能检索媒体区块与案例。打开组件详情后，侧栏定位到对应条目，右侧直接呈现实例与 API。
- 紧凑模式正文 12 px，片名与演员名 13 px，区块标题 15 px。标准模式分别为 13、14、16 px。紧凑模式的卡片间距为 12 px，区块间距为 16 px。基础令牌页按原始字号展示排版样本。
- 去掉侧栏、播放器、影视卡片、演员卡片与示例区的常驻外框。覆盖在影片上的文字保留深色玻璃底。选中、聚焦和可输入区域保留识别提示。

| 实测视口 | 当前画面 |
| --- | --- |
| 1440 × 900 深色 | [总览](evidence/glass-ui-v2/frame/overview.jpg) · [前一版对照](evidence/glass-ui-v2/review/05-overview.jpg) |
| 1174 × 918 浅色 | [组件目录](evidence/glass-ui-v2/frame/directory.jpg) · [玻璃材质](evidence/glass-ui-v2/frame/materials.jpg) · [演员卡片](evidence/glass-ui-v2/frame/actors.jpg) · [资料管理](evidence/glass-ui-v2/frame/library.jpg) |
| 390 × 844 深色 | [总览](evidence/glass-ui-v2/frame/overview-mobile.jpg) · [家庭影院](evidence/glass-ui-v2/frame/cinema.jpg) · [抽屉目录](evidence/glass-ui-v2/frame/menu.jpg) |

### 主按钮

2026-12-16 在[按钮示例](http://localhost:5181/glass-ui.html#component-button)用琥珀色核对[浅色](evidence/glass-ui-v2/buttons/primary-light.png)与[深色](evidence/glass-ui-v2/buttons/primary-dark.png)。主按钮在静止、悬停、按下和键盘聚焦时均为纯色，无渐变、高光或阴影。影片编辑页的「保存资料」回归覆盖启用、悬停和禁用状态。

2026-12-24 在[按钮示例](http://localhost:5181/glass-ui.html#component-button)增加[柔和高光对照](evidence/glass-ui-v2/buttons/highlight-flush.png)。[初版](evidence/glass-ui-v2/buttons/soft-highlight.png)的内阴影从 1 px 边框内侧开始，主按钮顶部露出一条底色。右侧示例去掉可用按钮的边框，沿用分段选中项的 `inset 0 1px 1px #ffffff30`。[六倍放大对照](evidence/glass-ui-v2/buttons/highlight-edge.png)可见高光从顶沿向内渐隐。两端正式按钮保持原样。

深浅外观、六种主色和两类按钮共 24 组对照中，文字色和底色一致。禁用时两侧均使用原有禁用样式。琥珀色另核对了悬停、按下和键盘焦点。紧凑和标准密度下各检查了 320 至 1440 px 的八种视口宽度，切换禁用状态时按钮尺寸和文字位置保持不变。

### 按钮与分段选择的高光

2026-12-24 将上述柔和高光移入 Glass UI。[按钮](http://localhost:5181/glass-ui.html#component-button)和[分段选择](http://localhost:5181/glass-ui.html#component-segmented)的第二个示例都可切换「显示高光」，见[开关对照](evidence/glass-ui-v2/buttons/highlight-toggle.png)。两者共用顶沿内阴影。按钮保留边框占位，高光覆盖至外沿。普通分段切换时高光随滑块移动，胶囊直接跟随选中项。

| 组件 | 省略 `highlight` | `highlight={true}` | `highlight={false}` |
| --- | --- | --- | --- |
| `Button` | 主按钮纯色，次要按钮保留细亮边 | 显示贴顶高光 | 隐藏高光及细亮边 |
| `Segmented` | 普通分段开启，胶囊关闭 | 高光标识选中项 | 保留选中底色和原有动效 |

禁用或加载中的按钮沿用禁用样式，禁用的分段选项不显示高光。用本地开发版组件在紧凑与标准密度下核对了四种尺寸，覆盖文字、纯图标、链接、加载及禁用按钮，切换前后尺寸及内容位置一致。320 px 和 390 px 视口下两个示例的开关都能操作，页面无横向溢出。

## 弹窗与抽屉的默认材质

2026-12-23 更新。管理端、Web 观看端和组件预览统一使用「加入收藏夹」的面板与蒙层。[共享材质](../../packages/glass-ui/src/components/GlassSurface/styles.css)直接读取[主题变量](../../packages/design-tokens/foundation.css)。编辑、确认、搜索、图片预览、导航和播放列表均沿用默认材质。业务样式负责内容布局、尺寸和滚动。

| 对象 | 默认表现 | 减少透明度时 |
| --- | --- | --- |
| 面板 | 60% 底色、18 px 模糊、125% 饱和度，边框和阴影跟随主题 | 实底，取消模糊 |
| 蒙层 | 2 px 模糊，深色不透明度 26%，浅色 14% | 保留遮罩颜色，取消模糊 |

- 从管理端录入工作台打开「设置整理目标」，核对[浅色](evidence/glass-ui-v2/overlays/organize-light.jpg)与[深色](evidence/glass-ui-v2/overlays/organize-dark.jpg)下的目录文字、下拉和底部操作。打开影片编辑的关联选择和移除确认，关闭后回到原入口。
- 在观看端手机布局打开[喜欢的影片筛选](evidence/glass-ui-v2/overlays/viewer-filters.jpg)。检查加入和新建收藏夹、搜索、播放列表以及剧照预览。播放器只共用蒙层，视频画面保留深色实底。
- 用[弹窗](http://localhost:5181/glass-ui.html#component-modal)、[抽屉](http://localhost:5181/glass-ui.html#component-drawer)与[组合场景](http://localhost:5181/glass-ui.html#scenarios)检查确认框、左右抽屉、[底部面板](evidence/glass-ui-v2/overlays/glass-ui-scenario-drawer-mobile.jpg)、嵌套弹窗及减少透明度模式。按 Esc 逐层关闭，核对焦点返回。

本机 Chromium 运行两端构建页面，使用模拟接口与样例数据。截图左侧为统一前，右侧为统一后。`pnpm check:push` 与 `pnpm test:ui` 通过，共 185 项浏览器回归。未在真机或其他浏览器验收，未发布。

## 管理端框架接入

正式管理端从[录入工作台](http://localhost:5181/#ingest)和[影片资料库](http://localhost:5181/#media)进入。构建版路径为 `/manage/`。[AdminShell](../../apps/admin/src/app/AdminShell.tsx) 将现有分组、链接、当前路由和待核对计数交给 AppShell。背景和品牌与示例共用，正式管理端只使用主题渐变，不加载预览样片。侧栏独立滚动，顶栏和侧栏固定可见，正文保留浏览器滚动以兼容片库、草稿和分集的返回位置。

- 桌面顶栏保留当前位置和头像。侧栏右下角的按钮收起导航，[收起后](evidence/glass-ui-v2/film-editor/collapsed.jpg)可在底部重新展开。窄屏保留顶栏的导航抽屉入口。管理端示例中演示的搜索框仅用于预览，正式页面在原有工具栏搜索。
- 从右上角头像打开[用户菜单](../../apps/admin/src/app/AdminUserMenu.tsx)。切换深浅模式和主色后按 Esc，焦点回到头像。刷新后核对管理端外观，进入观看端确认两端偏好独立。
- 在窄屏抽屉切换页面，关闭后检查路径和开关焦点。退出登录出错时在面板中重试，成功后回到登录页。

2026-12-15 在本机 Chrome 运行管理端开发页，拦截 API 请求并使用虚构账号、影片和草稿。1440 × 900 下核对[片库与用户菜单](evidence/glass-ui-v2/admin-shell/menu.jpg)，390 × 844 触屏模拟下核对[浅色头像面板](evidence/glass-ui-v2/admin-shell/touch-menu.jpg)和[导航抽屉](evidence/glass-ui-v2/admin-shell/touch-drawer.jpg)。在 710 px 宽的窗口收起侧栏后，主区域左沿从 184 px 移至 60 px，进入抽屉模式后为 0 px。

### 管理端正文宽度

2026-12-16 在本机 Chrome 使用虚构资料和仓库示例图片，对比 1440、1536、1600 和 1680 px 四种正文宽度。最终将管理端正文上限定为 1536 px，此时影片资料库和演员参演作品每行 6 张，演员列表每行 8 张，默认每页 24 条都能排满整行。全局顶栏继续通栏显示。

- [录入工作台](http://localhost:5181/#ingest)在 2560 × 1080 视口下对照[调整前](evidence/glass-ui-v2/admin-width/ingest-before.jpg)和[居中后](evidence/glass-ui-v2/admin-width/ingest-2560.jpg)，正文宽度从 2325 px 收至 1536 px。侧栏展开、浏览器预留 15 px 滚动条时，两侧各留 412.5 px。[1920 px 视口](evidence/glass-ui-v2/admin-width/ingest-1920.jpg)两侧各留 92.5 px。
- 在 320 至 2560 px 的 9 档宽度下核对表格、影片网格、演员列表和详情、草稿编辑。[早期草稿保存栏](evidence/glass-ui-v2/admin-width/draft-2560.jpg)曾经铺满侧栏右侧，后续调整见[完整草稿编辑](#完整草稿编辑)。浏览器回归覆盖收起侧栏和窄屏抽屉。

## 影片资料库接入

本节保留早期工具栏和选择器的验收记录。当前布局见[管理端影片筛选面板](#管理端影片筛选面板)和[管理端列表筛选与排序](#管理端列表筛选与排序)。

2026-12-15 在本机 Chrome 打开[影片资料库](http://localhost:5181/#media)，拦截 API 请求，使用虚构的影片数据和仓库内的示例封面。影片资料库与录入工作台共用页头样式。影片卡片、封面和表格沿用原有组件。

对照 [PageLayout 页面布局示例](http://localhost:5181/glass-ui.html#component-page-layout)与[浅色片库](evidence/glass-ui-v2/catalog/light.jpg)，两处标题实测均为 24 px、字重 700、行高 36 px。影片总数为 12 px，与标题相隔 12 px，文字基线对齐。这版截图中五个下拉均为无边框，搜索框保留描边。

| 视口 | 操作与结果 |
| --- | --- |
| 1440 × 900 | [深色工具栏](evidence/glass-ui-v2/catalog/desktop.jpg)的搜索、筛选、排序和视图切换同高。选择 1080p 后，[浅色下拉](evidence/glass-ui-v2/catalog/filter.jpg)显示勾号，标题右侧显示 98 部。 |
| 1440 × 900 | 367 部样片每页 24 条。跳到第 5 页后显示第 97–120 条。[每页条数菜单](evidence/glass-ui-v2/catalog/sizes.jpg)从底部向上展开。 |
| 390 × 844 触屏模拟 | [筛选区](evidence/glass-ui-v2/catalog/phone.jpg)分三行显示。[简洁分页](evidence/glass-ui-v2/catalog/phone-pagination.jpg)可输入页码，下一页与每页条数同行。[无匹配结果](evidence/glass-ui-v2/catalog/phone-empty.jpg)可清除搜索与筛选。 |

构建入口 `/manage/#media` 的离线回归还覆盖 320 px 触屏布局、下拉之间直接切换、Esc 焦点、排序保留、末页禁用和原页重试。从编辑页返回时，分别检查横图的滚动位置和焦点，以及列表的视图、页码和编辑按钮焦点。

### 录入范围切换动效

2026-12-24 在本地构建的[录入工作台](http://localhost:5181/#ingest)用浏览器回归的模拟数据[录制切换过程](evidence/intake-batches/range-motion.mp4)。切换「本次录入」「未完成」「录入历史」时保留同一个分段控件，选中底色在 180 ms 内滑到目标项并调整宽度。下方列表按范围和批次独立重置。

鼠标、方向键、浏览器前进与后退均可切换，开启减少动态效果后直接定位。320 px 和 390 px 触屏模拟下连续点按后，选中项与页面一致，控件无横向溢出。`pnpm check:push` 通过，`pnpm test:ui` 的 201 项浏览器回归全部通过。

### 影片资料库与录入工作台的简洁版选择器

2026-12-16 在本机 Chrome 打开[影片资料库](http://localhost:5181/#media)和[录入工作台](http://localhost:5181/#ingest)，用虚构影片、五条草稿和仓库示例图验收。两个页面沿用演员列表的有边框简洁版 `Select`。

- [影片资料库](evidence/glass-ui-v2/filters/media-light.jpg)顶部的分类、分辨率、中文字幕、排序字段、排序方向都使用透明底和 1 px 描边，两个排序框相距 8 px。内容宽度小于 940 px 时，[排序与视图切换移到下一行](evidence/glass-ui-v2/filters/media-1168.jpg)。
- [录入工作台](evidence/glass-ui-v2/filters/ingest-dark.jpg)的「更多状态」使用相同描边，表格行内分类保留无边框样式。桌面[展开菜单](evidence/glass-ui-v2/filters/ingest-open.jpg)后可见八个选项，按 Esc 关闭并将焦点还给触发器。
- 在 [320 px 窄屏](evidence/glass-ui-v2/filters/media-320.jpg)至 1920 px 之间的 69 档宽度下检查两页，默认选项文字完整，搜索框、选择器和分段控件均在各自工具栏内。

## 影片资料编辑接入

### 从影片编辑直接追加播放版本

2026-12-23 在本机 Chrome 从「影片资料库 → 影片资料编辑 → 播放版本」进入。管理端构建连接独立 PostgreSQL、API 和媒体任务服务，使用虚构影片「蓝色时区」和临时目录中的两段 MP4 样片。

- 1440 × 900 下，[首个版本](evidence/glass-ui-v2/film-editor/append-first.png)直接选择下载文件和入库目录，版本名自动填入「原版」。确认后回到播放版本，首版自动成为默认。
- 390 × 844 下，[目录树](evidence/glass-ui-v2/film-editor/append-directory.png)展开唯一的入库位置。按 Esc [回到弹窗](evidence/glass-ui-v2/film-editor/append-phone.png)后保留文件、入库位置和名称，焦点回到「更换目录」。
- 再选「高清版.mp4」时沿用「经典影片」目录。[发布结果](evidence/glass-ui-v2/film-editor/append-result.png)显示两个在线版本，默认仍为原版。FFmpeg 解码通过，分别为 640 × 360 和 1280 × 720。下载源均保留，与入库文件逐字节一致。

### 与完整草稿共用连续分区

2026-12-16 在本机开发版从[影片资料库](http://localhost:5181/#media)和[录入工作台](http://localhost:5181/#ingest)分别进入影片编辑与完整草稿。浏览器拦截 API 请求，使用虚构影片「云海之上」和仓库示例图，未读写真实媒体。

- [浅色桌面](evidence/glass-ui-v2/film-editor/continuous-desktop.png)下，左侧目录、中间表单、右侧观看端预览顶部对齐。两页前五个分区依次为基本资料、封面、剧照、演职员、归类与关联。影片和单集有「播放版本」，分集容器有「分集」，草稿有「版本与文件」和「来源核对」。
- [深色封面分区](evidence/glass-ui-v2/film-editor/continuous-cover.png)中，改片名后跳转，预览与输入一致。保留未保存提示、「重置」和「保存资料」。1280 × 510 下跳到播放版本后仍可操作。单集返回时焦点回到原分集，录入工作台返回时焦点回到「追加版本」，两次返回的目录高亮均正确。
- [390 px 窄屏](evidence/glass-ui-v2/film-editor/continuous-phone.png)中，用分区选择器跳转到剧照，滚动后再次选择「剧照」能回到分区标题，标题可见且获得焦点。操作栏保留在顶部，预览移至表单下方。
- [带封面的长标题](evidence/glass-ui-v2/film-editor/continuous-long-title.png)在 320 px 屏幕上与编号分行省略显示。使用长标题、长编号和海报，在 320 至 2560 px 的 11 档宽度检查了基本资料和播放版本，页面无横向溢出，保存按钮始终可见。

### 早期页签布局记录

2026-12-15 在本机 Chrome 从[影片资料库](http://localhost:5181/#media)打开虚构影片「云海之上」，使用仓库示例图片和拦截的 API 响应。版本维护只检查界面交互与请求内容，未操作真实文件或发布服务。

- 1440 × 900 下检查[深色编辑页](evidence/glass-ui-v2/film-editor/desktop.jpg)、[浅色编辑页](evidence/glass-ui-v2/film-editor/light.jpg)和[封面编辑](evidence/glass-ui-v2/film-editor/cover.jpg)。标题沿用共享页头的 24 px 字号，基本资料使用字段、输入框、日期、下拉和文本域。右侧预览使用只读的 `MediaCard`，资料概况使用 `Descriptions`。双栏时预览与当前分区卡片顶部对齐。
- 六种主色分别测试深浅模式。禁用的「保存资料」文字对比度在浅色下为 6.01∶1 至 6.14∶1，深色下为 9.06∶1 至 9.48∶1。[修改片名后](evidence/glass-ui-v2/film-editor/active.jpg)按钮恢复主色，预览同步更新。
- 390 × 844 触屏模拟下检查[单列表单](evidence/glass-ui-v2/film-editor/phone.jpg)、[演员选择](evidence/glass-ui-v2/film-editor/phone-picker.jpg)和[双版本](evidence/glass-ui-v2/film-editor/phone-files.jpg)。在 [320 px 窄屏](evidence/glass-ui-v2/film-editor/overflow.jpg)从「更多」切换到版本与文件，再回到基本资料，超长片名与编号不撑宽页面。
- [归类与关联](evidence/glass-ui-v2/film-editor/taxonomy.jpg)使用分段选择器，系列和片商以普通文本显示。四行间距为 20 px，系列、标签、片商的添加按钮与可移除标签实测均为 24 px 高。[390 px 窄屏](evidence/glass-ui-v2/film-editor/taxonomy-mobile.jpg)下主分类和标签自动换行。录屏对照[桌面端单行选择与侧栏收放](evidence/glass-ui-v2/film-editor/film-editor-desktop.mp4)和[窄屏跨行选择](evidence/glass-ui-v2/film-editor/film-editor-phone.mp4)。逐帧验证滑块移动到新选项，开启减少动态效果时直接切换。
- 离线回归检查日期键入、无效日期定位、保存失败重试、封面移除确认、图片选择、剧照重排、演职员跨页勾选、分类重置、版本追加与替换、分集和片库返回焦点。

## 演员列表接入

以下截图记录列表的演进。当前工具栏见[管理端列表筛选与排序](#管理端列表筛选与排序)。

2026-12-15 在本机 Chrome 打开[管理端演员列表](http://localhost:5181/#actors)，拦截 API 请求，使用虚构的演员资料和仓库中的预览图片。正式页面从 `/api/people` 获取筛选和排序后的分页结果，头像由 `/api/art/{id}` 提供。

- [默认列表](evidence/glass-ui-v2/actors/default-1280.jpg)显示 10 位女演员，按作品数量从多到少排列。右侧保留新增入口，底部使用与影片资料库相同的分页。
- [清除筛选后的浅色列表](evidence/glass-ui-v2/actors/all-1440.jpg)显示全部 14 位演员。[性别下拉](evidence/glass-ui-v2/actors/select.jpg)支持单独筛选未填写性别的人物。检查缺图、图片请求失败、长姓名与零部作品。
- [320 px 触屏](evidence/glass-ui-v2/actors/all-320.jpg)下肖像卡保持两列。另在 320 至 1920 px 间检查各档宽度，默认筛选文字完整，页面无横向滚动。在 1160 × 550 的窗口从列表进入演员详情后返回，滚动位置恢复到 418 px，焦点回到原卡片。

在 1280 × 810 视口延迟演员请求，首张骨架和实卡均位于 (202, 162)，宽高相同。先选「已收藏」再切换性别，结果从 3 人变成 2 人。反转排序后两张卡片互换位置。模拟「未收藏」请求失败，重试后显示 9 人。

构建版回归从 `/manage/#actors` 进入，核对首次请求、分页、搜索与多项筛选组合、清除筛选、刷新和无结果恢复。新增、编辑和详情沿用原有入口。

### 肖像与信息栏分开显示

同一批样例在[改动前](evidence/glass-ui-v2/actors/all-1440.jpg)和[改动后](evidence/glass-ui-v2/actors/below/all-1440.jpg)保持每行七张卡。管理端使用 `ActorCard` 的 `captionPlacement="below"`，方形照片区完整显示原图，初版在下方保留独立的深色玻璃栏。观看端继续使用原布局。

在[深色桌面](evidence/glass-ui-v2/actors/below/default-1280.jpg)延迟请求后，首张骨架和实卡的位置、宽高一致。[320 px 触屏](evidence/glass-ui-v2/actors/below/all-320.jpg)保留双列。1160 × 550 下从详情返回，滚动位置恢复到 457 px，焦点回到原卡片。构建版回归用竖图检查悬停和不同视口下的前景图边界，确保信息栏不覆盖照片。

### 跟随外观的玻璃栏（试排）

2026-12-15 在 Chrome 打开管理端 `#actors`，使用 7 条虚构资料和仓库预览图模拟竖幅照片、缺图、加载失败、长姓名、长分类和零部作品。[浅色桌面](evidence/glass-ui-v2/actors/theme/light.jpg)与[深色桌面](evidence/glass-ui-v2/actors/theme/dark.jpg)均为 1440 × 900，照片和信息栏尺寸保持一致。[320 px 窄屏](evidence/glass-ui-v2/actors/theme/mobile.jpg)仍为双列，长分类截断后作品数可见。

试排时，`captionPlacement="below"` 使用 `frost` 材质，移除信息栏高光、描边和阴影。照片两侧用模糊原图混合主题底色。叠在照片上的 `overlay` 仍使用 `cinema`。

### 竖幅肖像与下置文字（2026-12-15）

管理端演员列表采用 4:5 竖幅肖像，完整展示原图。模糊填充只出现在图片区内。姓名、收藏、分类和作品数量直接排在照片下方，去掉整卡投影和信息栏玻璃。覆盖在照片上的 `overlay` 样式不变。

2026-12-15 在 Chrome 打开[管理端演员列表](http://localhost:5181/#actors)，沿用上面的 7 条虚构资料。[浅色](evidence/glass-ui-v2/actors/portrait/light.jpg)和[深色](evidence/glass-ui-v2/actors/portrait/dark.jpg)下，1440 × 900 视口每行显示七张卡，照片区约 158 × 198 px，缺图和加载失败的卡片保持同一高度。[320 px 窄屏](evidence/glass-ui-v2/actors/portrait/mobile.jpg)保持双列，长姓名和分类截断后作品数量仍可见。

在 1160 × 550 视口用 24 条虚构资料打开第 18 张卡片，再从详情返回。滚动位置恢复到 924 px，卡片顶部距视口顶部仍为 139.75 px，键盘焦点回到原卡片。

### 方形头像与简洁版选择器（当前方案）

2026-12-16 在 Chrome 打开[管理端演员列表](http://localhost:5181/#actors)，使用虚构演员资料和仓库预览图核对照片、缺图占位和筛选区。[浅色桌面](evidence/glass-ui-v2/actors/square/default-1440.jpg)的头像约为 158 × 158 px，圆角为 13 px。方图铺满容器，非方图按原比例完整显示。姓名、分类和作品数留在图下。[深色桌面](evidence/glass-ui-v2/actors/square/default-1280.jpg)和[320 px 窄屏](evidence/glass-ui-v2/actors/square/all-320.jpg)保持相同比例，窄屏每行两张。

三个筛选和两个排序都使用 `variant="simple"`，默认透明底、细描边。[展开性别筛选](evidence/glass-ui-v2/actors/square/gender-1440.jpg)时描边和箭头使用主题色。清除筛选后，在 320 至 1920 px 的 29 档宽度下检查，五个触发器的文字均完整显示，页面无横向溢出。在 1160 × 550 视口从详情返回，滚动位置保持在 457 px，焦点回到原卡片。

[Select 示例](http://localhost:5181/glass-ui.html#component-select)展示[标准版、简洁版与边框的四种组合](evidence/glass-ui-v2/actors/square/variants.jpg)。两种外观都可用 `borderless` 隐藏描边。录入表格的行内分类使用 `variant="simple" borderless`。

## 演员详情接入

2026-12-15 在本机 Chrome 打开管理端 `#actors/{id}`，用虚构人物和仓库预览图拦截资料、头像及作品请求。详情从 `/api/people/{id}` 读取人物资料，作品通过 `/api/media` 按 `actorId`、排序字段和方向分页。页头馆藏数读取人物资料的 `workCount`，参演作品标题旁显示作品接口的总数。

- [浅色桌面](evidence/glass-ui-v2/actors/detail/profile-1440.jpg)和[深色桌面](evidence/glass-ui-v2/actors/detail/profile-1280.jpg)检查了人物信息、合作演员、横图比例和长片名换行。[390 px 触屏](evidence/glass-ui-v2/actors/detail/profile-390.jpg)下作品保持双列。
- 在 1920 px 宽屏下对照[调整前](evidence/glass-ui-v2/actors/detail/spacing-before.jpg)和[调整后](evidence/glass-ui-v2/actors/detail/main-1920.jpg)，馆藏数量向姓名靠近 100 px。三项统计的起点间距分别从 215 px 和 284 px 收至 152 px 和 188 px。返回、编辑和排序入口悬停时背景透明，无边框和阴影。
- [修复前](evidence/glass-ui-v2/actors/detail/hover-before.jpg)，普通按钮的悬停背景遮住了第一行第三张卡片。整卡点击层保持透明后，[浅色](evidence/glass-ui-v2/actors/detail/hover-1440.jpg)和[深色](evidence/glass-ui-v2/actors/detail/hover-1280.jpg)下显示提示时仍可看清封面、片名、年份及分类。
- [桌面排序浮层](evidence/glass-ui-v2/actors/detail/sort-1440.jpg)和[手机底部抽屉](evidence/glass-ui-v2/actors/detail/sort-390.jpg)支持添加时间、发行年份和我的评分。验证了默认降序、Esc 放弃改动、重置、确认和回到第一页。
- [320 px 编辑弹窗](evidence/glass-ui-v2/actors/detail/editor-320.jpg)检查头像操作、表单和底部按钮。[无关联作品](evidence/glass-ui-v2/actors/detail/empty.jpg)检查姓名首字占位及空状态。
- 在 320 至 1920 px 的 15 档窗口宽度下使用超长连续英文姓名、详细名称、分类和合作演员姓名，页面和资料区均无横向溢出。
- 构建版回归检查横图优先、加载出错后回退海报、无图占位、翻页、年份排序、进入影片编辑后返回、取消编辑后焦点恢复。使用拦截的上传和保存请求验证移除头像、版本校验、失败后保留输入与成功后刷新。

### 演员资料分割线

2026-12-16 在 2560 × 1080 视口对比[调整前](evidence/glass-ui-v2/admin-width/detail-before.jpg)和[调整后](evidence/glass-ui-v2/admin-width/detail-2560.jpg)。示例中的姓名区由 272 px 收至约 103 px，分割线距左侧文字和右侧馆藏图标均为 36 px。[中英文长名](evidence/glass-ui-v2/admin-width/long-1920.jpg)按可用宽度换行。[390 px 窄屏](evidence/glass-ui-v2/admin-width/detail-390.jpg)隐藏分割线，统计移到头像下方并与头像左沿对齐。

## 管理端系列列表与详情

2026-12-16，在 Chrome 打开[管理端系列列表](http://localhost:5181/#series)。正式页面使用 `/api/franchises` 和 `/api/franchises/{id}` 获取系列和统计，作品查询使用 `/api/media` 的 `franchiseId`。验收时拦截 API 请求，使用示例系列资料与仓库预览图。没有向媒体库写入数据。

- 系列卡片与收藏夹共用网格、封面比例和圆角。在管理端正式列表使用六组示例数据检查了[浅色桌面](evidence/glass-ui-v2/series/cards-light-1440.jpg)、[深色桌面](evidence/glass-ui-v2/series/cards-dark-1440.jpg)、[390 px 浅色](evidence/glass-ui-v2/series/cards-light-390.jpg)和[320 px 深色](evidence/glass-ui-v2/series/cards-dark-320.jpg)。标题与分类、作品数分两行显示在拼图下方，窄屏保持两列。回归覆盖了缺图、加载失败、长名称和从详情返回时的焦点恢复。[旧版叠字效果](evidence/glass-ui-v2/series/list-light-1440.jpg)保留用于对照。
- [浅色详情](evidence/glass-ui-v2/series/detail-light-1440.jpg)和[深色详情](evidence/glass-ui-v2/series/detail-dark-1440.jpg)展示封面、分类、名称、馆藏作品数、年份、参演演员和说明。[390 px](evidence/glass-ui-v2/series/detail-light-390.jpg)和[320 px](evidence/glass-ui-v2/series/detail-dark-320.jpg)下统计移到名称下方，作品保留两列。说明超过两行时可展开和收起。
- [桌面排序](evidence/glass-ui-v2/series/sort-light-1440.jpg)和[手机排序](evidence/glass-ui-v2/series/sort-light-390.jpg)都默认按发行年份升序。确认后回到第一页，重置恢复该系列作品的默认排序。[编辑弹窗](evidence/glass-ui-v2/series/edit-light-390.jpg)保留名称、说明、分类和独立封面，未改动封面时不提交该字段。
- 在 320 至 1920 px 间抽查 17 个宽度，用长名称和长说明检查了列表、详情及展开收起操作，未出现页面横向溢出。在 850 × 500 视口从列表最后一张卡片进入详情再返回，滚动位置前后均为 502 px，焦点回到原卡片。
- 构建版回归核对骨架尺寸、搜索、清除分类、翻页、排序重置、作品编辑返回、空结果恢复、无作品、封面加载失败及编辑失败后重试。写请求全部使用模拟响应。

## 管理端影片筛选面板

2026-12-16，管理端的三个常规入口共用「筛选影片」。在 Chrome 打开实际开发页面，拦截接口并使用虚构资料、仓库示例封面。没有写入媒体库。

- [影片资料库](http://localhost:5181/#media)将原来平铺的分类、分辨率和中文字幕收进[筛选面板](evidence/glass-ui-v2/filters/media-selected-light-1440.jpg)。搜索与筛选按钮同排，排序和视图切换在[窄屏](evidence/glass-ui-v2/filters/media-results-light-390.jpg)换到下一行。切换横图和列表时保留条件。
- [系列](http://localhost:5181/#series)列表按作品数量或添加时间排序。打开详情后可在当前系列内搜索片名、编号或演员，[筛选](evidence/glass-ui-v2/series/selected-light-1440.jpg)和[结果](evidence/glass-ui-v2/series/results-light-1440.jpg)均保留已提交的关键词。作品默认按发行年份升序排列。
- [演员](http://localhost:5181/#actors)详情在参演作品的排序旁提供筛选。[底部面板](evidence/glass-ui-v2/filters/actors-selected-dark-390.jpg)只统计当前演员的参演作品，[应用后](evidence/glass-ui-v2/filters/actors-results-dark-390.jpg)标题显示匹配数，资料区保留馆藏总数。默认按添加时间降序排列。

桌面浮层宽 408 px，跟随[浅色](evidence/glass-ui-v2/series/filter-light.png)和[深色](evidence/glass-ui-v2/series/filter-dark.png)外观。发行年份、所属分类、我的评分和分辨率用两列选择器，收藏状态、观看状态和中文字幕各占一行。匹配数随选择更新，点「查看」才应用并回到第一页。关闭时舍弃草稿，重置只清空面板里的七项条件。已选条件可单独移除或一次清除，保留关键词与排序。编辑影片返回时恢复已应用的条件。

年份来自全库的 `/api/browse/facts`，分类沿用管理端分类。计数和结果查询复用同一组条件。详情页分别携带 `actorId` 或 `franchiseId`。影片资料库、面板计数及涉及分辨率或中文字幕的查询使用 `/api/manage/media`，其他详情作品查询使用 `/api/media`。分辨率按默认版本，中文字幕按影片的中文资料标记。评分可选未评分或最低星级。

在 320 至 1920 px 间抽查 23 个视口宽度，三个页面应用条件后均未出现横向溢出。浏览器回归覆盖组合查询、零结果、重置、编辑返回、按 Esc 逐层关闭、键盘焦点和 850 × 500 窗口内的面板定位。

## 管理端列表筛选与排序

2026-12-16，在 Chrome 使用本地开发入口、拦截的 API 响应和仓库示例肖像验收。以下截图使用虚构资料。

- [演员列表](http://localhost:5181/#actors)在[桌面工具栏](evidence/glass-ui-v2/filters/actors-start-light-1280.jpg)左侧展示已选条件，右侧放搜索、筛选和排序。[筛选演员](evidence/glass-ui-v2/filters/actors-panel.png)与影片筛选共用浮层、[底部抽屉](evidence/glass-ui-v2/filters/actors-filter-dark-390.jpg)和可移除标签。首次进入默认女，重置后确认解除全部限制。人数查询使用 `/api/people`，携带已提交的关键词和面板中的分类、收藏状态和性别。
- [演员排序](evidence/glass-ui-v2/filters/actors-order.png)与[系列排序](evidence/glass-ui-v2/filters/series-sort-dark-320.jpg)支持作品数量和添加时间，默认作品数量降序。系列保留独立分类下拉。[影片资料库排序](evidence/glass-ui-v2/filters/media-order.png)支持添加时间和发行年份，默认添加时间降序。[手机排序](evidence/glass-ui-v2/filters/media-sort-dark-390.jpg)和桌面使用相同的选择与确认流程。
- 三个列表均在一个面板内选择字段和方向。点「重置」恢复默认选项，点「确认」应用并回到第一页。关闭或按 Esc 放弃未确认的选择，返回列表后保留已应用的条件和排序。
- 在 320 至 1920 px 间检查 18 个视口宽度，工具栏控件均在内容区内。回归覆盖人数查询、默认条件、逐项移除、关闭、重置、排序确认、翻页及从详情返回。

## 管理端收藏夹

在 Chrome 打开[管理端收藏夹](http://localhost:5181/#collections)，使用拦截的示例数据与仓库内的封面检查正式页面。服务端查询另用独立 PostgreSQL 测试库验证。

- [桌面列表](evidence/glass-ui-v2/collections/list-light-1280.jpg)和[手机列表](evidence/glass-ui-v2/collections/list-dark-390.jpg)展示三张、两张、单张和空封面。按名称或说明搜索后，[排序面板](evidence/glass-ui-v2/collections/sort-light-1280.jpg)可切换创建时间或影片数量。确认后回到第一页。
- [桌面详情](evidence/glass-ui-v2/collections/detail-light-1280.jpg)和[小屏详情](evidence/glass-ui-v2/collections/detail-light-320.jpg)共用资料区、编辑入口与影片网格。[手机筛选](evidence/glass-ui-v2/collections/filter-dark-390.jpg)在当前收藏夹内预览匹配数量。详情默认按影片入库时间降序。
- 回归覆盖空收藏夹、新建、保存失败重试、按说明搜索、排序确认、分页、筛选计数与编辑影片后逐级返回。

### 收藏夹跨端加载验收

2026-12-16 使用虚构数据验证收藏夹查询。管理端编辑名称和说明后只返回该收藏夹的摘要。服务端在独立测试库中创建 100 多个收藏夹，检查分页、全量选项无成员 ID、重复请求幂等及多项变更冲突回滚。

Web 观看端浏览器回归覆盖第二页进入详情并返回、影片所属收藏夹标签、在 100 个选项中按说明搜索及一次提交加入和移出。Android 使用 API 36.1 的独立模拟器、开发包和本地模拟接口。启动和打开影片详情没有请求收藏夹列表，打开弹窗后搜索并加入第 100 个收藏夹，保存只提交该项，再次打开选中状态正确。进入收藏页请求第一页 24 条。

## 管理端分类接入

2026-12-16 在本地运行[管理端分类页](http://localhost:5181/#categories)，使用虚构的分类和影片数量验收。

- [桌面表格](evidence/glass-ui-v2/categories/table-light-1280.jpg)展示四列，名称列同时提示上级分类。[手机深色模式](evidence/glass-ui-v2/categories/table-dark-390.jpg)与 [320 px 窄屏](evidence/glass-ui-v2/categories/table-light-320.jpg)保留四列和两项操作。
- [编辑分类名称](evidence/glass-ui-v2/categories/edit-light-1280.jpg)只提交名称和版本。[隐藏确认](evidence/glass-ui-v2/categories/hide-dark-390.jpg)在打开时统计本级和子分类的影片，取消后保持原状。
- 在 390 px 宽的开发页面模拟分类和影片数量读取失败，两处均可重试。数量未知时无法确认隐藏，重试得到零部影片后可以确认。按 Esc 退出改名或取消隐藏后，焦点回到原操作按钮。
- 浏览器回归覆盖空表新增、改名失败重试、版本冲突后重新读取、取消隐藏、隐藏及恢复显示。服务端在独立测试库验证改名、创建时间、状态和版本校验。

## 管理端标签与影片标签选择

2026-12-16 使用本地运行的[标签管理](http://localhost:5181/#tags)与影片编辑入口，截图使用虚构分类和影片资料。

- [进入页面](evidence/glass-ui-v2/tags/first-light-1280.jpg)默认选中第一个分类。[窄屏切换分类](evidence/glass-ui-v2/tags/selected-light-320.jpg)后只展示当前分类的主题和标签，搜索与数量同步切换。主题可以为空，禁用状态保留维护入口。
- [主题编辑](evidence/glass-ui-v2/tags/topic-light-320.jpg)支持改名和启用开关。[标签编辑](evidence/glass-ui-v2/tags/edit-dark-390.jpg)可以修改归属并查看关联影片数量。保存时校验版本，冲突保留输入并允许重新读取。
- 影片编辑进入「归类与关联」后点击「添加标签」。[桌面](evidence/glass-ui-v2/tags/picker-light-1280.jpg)与[手机](evidence/glass-ui-v2/tags/picker-dark-390.jpg)沿用 2.0 的弹窗、搜索框、分区标题、按钮和已选标签，分类切换改用分段选择器。[打开时](evidence/glass-ui-v2/tags/before-light-1280.jpg)已有标签同步显示在主题区和已选区。点击已选标签或底部移除按钮可以取消选择，确认后回到编辑页。浏览器回归覆盖按主题搜索、同名区分、禁用过滤、键盘切换、取消、跨分类增减和清空保存。

## 片商与运行页面

2026-12-16，在本机 Chrome 打开管理端正式页面，拦截 API 并使用虚构片商、录入记录和存储状态。桌面截图为 1280 px 浅色模式，手机截图为 390 px 深色模式。另在 320 px 下检查了页面、表格和卡片的横向宽度。验收没有写入真实媒体库、下载目录或登录配置。

- [片商](http://localhost:5181/#organizations)使用 `/api/manage/organizations` 服务端分页，每页 24 家。[桌面表格](evidence/glass-ui-v2/operations/organizations.jpg)显示名称与说明、作品数量、创建时间和编辑操作。[手机表格](evidence/glass-ui-v2/operations/organizations-mobile.jpg)将日期和时间分行，保留四列。[筛选弹层](evidence/glass-ui-v2/operations/filter.jpg)及[手机抽屉](evidence/glass-ui-v2/operations/filter-mobile.jpg)预览符合条件的数量，确认后回到第一页。
- [后台任务](http://localhost:5181/#jobs)保留 5 秒刷新和每页 25 条记录。[桌面](evidence/glass-ui-v2/operations/jobs.jpg)与[手机](evidence/glass-ui-v2/operations/jobs-mobile.jpg)均能直接查看探测结果与录入状态，文件路径换行。
- [系统状态](http://localhost:5181/#settings)保留 15 秒刷新。[桌面双列](evidence/glass-ui-v2/operations/settings.jpg)与[手机单列](evidence/glass-ui-v2/operations/settings-mobile.jpg)分别展示媒体存储、影片盘、服务与恢复、发布与运行。影片盘使用服务端返回的容量和采样时间。下载目录选择与登录配置沿用原接口。

## 录入工作台接入

2026-12-15 在本机 Chrome 打开[正式录入工作台](http://localhost:5181/#ingest)，拦截 API 请求并使用虚构草稿和仓库内的示例封面。浏览器回归使用构建入口 `/manage/#ingest`。验收期间未写入媒体盘或调用真实发布服务。

- 1440 × 900 下对照[深色队列](evidence/glass-ui-v2/intake/workbench.jpg)和[浅色批量操作](evidence/glass-ui-v2/intake/selection.jpg)。搜索后进入完整编辑，返回时保留搜索词和结果。核对后按接口返回的版本更新跨页选中项，发布仍需单独确认。
- 在[分集容器](evidence/glass-ui-v2/intake/episodes.jpg)内切换资料来源和起始集号，调整顺序后核对提交的成员和版本。批量核对时打开来源字段，按 Esc 回到上层的原按钮。
- 390 × 844 触屏模拟下检查[行内预览](evidence/glass-ui-v2/intake/phone-preview.jpg)和[整理目标](evidence/glass-ui-v2/intake/phone-target.jpg)。预览随表格可视宽度排版，目录展开与选中互相独立。文件选择、目录树和资料来源表单与影片编辑共用新版控件，系统设置保留原入口。

### 完整草稿编辑

2026-12-16 在本机浏览器打开管理端构建入口 `/manage/#ingest`，从「完整编辑」进入 `/manage/#draft/{id}`。验收使用离线接口、虚构草稿和仓库示例图。在开发版[录入工作台](http://localhost:5181/#ingest)逐个检查七个分区的跳转和焦点，保存后切换到窄屏，打开核对弹窗再返回编辑。桌面视口为 1440 × 900，手机模拟为 390 × 844，另在 320 px 宽度检查溢出和必填项定位。

原页的页头、表单、封面和关联选择已经使用 Glass UI 2.0。原先的草稿读取失败按钮、文件摘要和核对弹窗内的旧布局已替换。来源与绑定表单直接使用共享控件，队列里的核对弹窗也复用同一张对比表。日期校验仍用原工具函数。浏览器刷新和历史导航保留离开保护。

1. [编辑基本资料](evidence/glass-ui-v2/draft/01-basic.png)通过。简介和备注并排，右侧概览同时显示海报与横版封面。改片名后概览同步更新。首次读取时使用骨架，模拟读取失败后可原位重试。
2. [核对来源](evidence/glass-ui-v2/draft/02-compare.png)通过。跳转后分区导航保持可见。实测回车跳转、Tab 移入分区、空格勾选和点击候选值。取消预选后只勾选发行日期，采用请求只携带该字段和对应的来源、草稿版本。
3. [保存与纠错](evidence/glass-ui-v2/draft/03-error.png)通过。从文件分区保存空标题时，焦点回到可见的标题框。模拟版本冲突时右侧操作区展示错误，片名仍可编辑。重试保留版本校验。
4. [确认与返回](evidence/glass-ui-v2/draft/04-review.png)通过。取消核对保留输入。再次确认时先保存再使用返回的版本核对，点击返回后，队列显示新片名和「已确认」状态。验证了未保存时继续编辑、放弃并返回两条路径。
5. [窄屏长片名](evidence/glass-ui-v2/draft/05-mobile.png)通过。标题单行省略，表单保留原值。未绑定视频时，顶部操作区显示处理位置。
6. [窄屏文件绑定入口](evidence/glass-ui-v2/draft/06-binding.png)通过。选择「版本与文件」后可直接看到路径框和绑定操作。只验证界面与请求，未改动真实媒体或发布。键盘回归未覆盖读屏软件和真机输入法。
7. [宽屏分区导航](evidence/glass-ui-v2/draft/07-cover-wide.png)通过。在 2560 × 900 视口内，正文保持 1536 px，左侧目录与中间分区顶部对齐，滚动到剧照时当前项随之变化。展开和收起侧栏后，两个操作仍在右侧概览下方。
8. [矮屏操作区](evidence/glass-ui-v2/draft/08-short.png)通过。1280 × 510 下封面缩略图与片名并排，首次进入和滚动后都能看到保存、核对按钮。在 710 px 宽度展开和收起应用侧栏，分区选择和操作区都与表单等宽。

#### 草稿演职员分组

2026-12-17 在本机[录入工作台](http://localhost:5181/#ingest)打开「完整编辑」，跳转到「演职员」。使用虚构草稿、仓库示例头像和拦截的 API 响应。

- [1440 × 900 浅色桌面](evidence/glass-ui-v2/draft/09-credits.png)中，三位来源候选与两位从资料库选择的演员分组计数，头像尺寸和列位置一致。导演只有来源候选，隐藏空的已选区。
- [390 × 844 深色窄屏](evidence/glass-ui-v2/draft/10-credits-mobile.png)中，头像网格自动换行。使用方向键调整已选演员顺序，移除同名候选后已选演员仍在。保存请求保留已选人员顺序、剩余候选姓名和其他标签。清空导演候选后显示空状态。

#### 影片与草稿的关联弹窗

2026-12-17 在本机管理端 5181 的完整草稿与影片资料编辑页使用虚构资料和模拟 API 验收。以下截图取自运行中的添加弹窗。

- [草稿系列单选](evidence/glass-ui-v2/draft/11-series.png)展示两个来源候选和分页资料库。手选替换来源，切换页码保留已选，取消改选后仍保留原系列。
- [窄屏影片编辑](evidence/glass-ui-v2/draft/12-series-mobile.png)验证历史多系列记录仅改片名时保留原关联，主动选择后可替换或清空。
- [标签多选](evidence/glass-ui-v2/draft/13-tags.png)将已选数量与移除入口放在分类下方。演员、导演、片商、系列与标签弹窗均检查了深浅色、焦点恢复、已选区和页脚位置。

在正式管理端构建产物上，用模拟 API 和虚构影片复核完整选择与单选流程。

- [已有演员](evidence/glass-ui-v2/draft/14-actor-picker.png)打开时全部列在顶部，演员与导演均可取消勾选。已选演员取消后再选回，顺序保持不变。
- [草稿归类与关联](evidence/glass-ui-v2/draft/15-draft-taxonomy.png)将三项来源标签和一项库内标签合计为四项。片商按演职员的方式分组，使用首字头像和独立移除按钮。
- [草稿标签](evidence/glass-ui-v2/draft/16-draft-tags.png)中，「山峰」在主分类唯一匹配，「自然」未收录，「旅行」有多个同名标签。后两者在来源标签组回显。取消与保存后重新打开均验证了对应选择。
- [窄屏片商单选](evidence/glass-ui-v2/draft/17-studio-mobile.png)中，来源候选与库内片商共用一组单选框，顶部可移除选中项。取消改选仍保留原候选，确认后只保留所选项。

独立 PostgreSQL 测试库使用临时样片验证多个来源系列或片商阻止核对、手选覆盖、清空后重新采用来源与发布时只写入选定系列和片商。

#### 草稿的整理目标

在完整草稿的「版本与文件」中，用正式管理端页面和模拟 API 验证了设置、回显与改选。

- [待设置](evidence/glass-ui-v2/draft/18-target-missing.png)时，下载文件的相对路径下方有设置入口。「核对并确认」提示先设置目标。
- [已设置](evidence/glass-ui-v2/draft/19-target-section.png)时，显示整理位置、目录和文件名。设置目标后保留未保存的片名，核对时先按最新版本保存片名。
- [更改目标](evidence/glass-ui-v2/draft/20-target-edit.png)时，复用工作台弹窗，定位到第二个整理位置及其下的「自然/山川」，待新建的「雪山」仍在输入框中。取消后保留原目标。
- [390 px 窄屏](evidence/glass-ui-v2/draft/21-target-mobile.png)下，重新打开已核对的草稿并改选「自然/风景」，草稿回到待核对状态。回到工作台打开同一条计划时，目录树也选中「风景」。

独立 PostgreSQL 和临时样片验证了根目录、已有目录、待建子目录的回显及过期版本冲突。保存计划后源文件内容保持不变，待建目录尚未创建。

#### 核对当前草稿

2026-12-17 在正式管理端构建页面上使用虚构草稿和模拟 API 验收。单条核对共用一个弹窗，批量核对复用同一份资料布局。核对和发布仍需分别确认。

- [工作台单条核对](evidence/glass-ui-v2/draft/22-review-queue.png)中，资料库演员和来源演员一同列出，文件位置和整理目标分行展示。放大封面后按 Esc 回到封面按钮，点击「返回」回到队列原入口，没有提交核对。
- [编辑页核对](evidence/glass-ui-v2/draft/23-review-editor.png)中，未保存的新片名与已保存的整理目标同时可见。另验证了改选系列后立即核对会显示新系列。返回编辑保留输入，确认时先保存，随后按返回的版本核对。
- [390 px 深色模式](evidence/glass-ui-v2/draft/24-review-mobile.png)下，路径在状态下方换行，页脚沿用弹窗底色。320 × 480 下滚动正文，返回和确认按钮仍在原位。

在本机[录入工作台](http://localhost:5181/#ingest)另用缺封面、长片名和长路径的草稿走通「核对确认 → 修改 → 核对并确认 → 返回编辑」。检查了 1366、600、390 和 320 px 宽度下的路径换行与按钮可见性。请求由浏览器拦截，未写入共享库或移动文件。

#### 手动发布所选资料

2026-12-17 在管理端构建入口 `/manage/#ingest` 使用模拟 API 和虚构草稿验证发布前的清单。

- [草稿基本资料](evidence/glass-ui-v2/draft/29-optional-date.png)与影片编辑共用必填标记。主编号只含空白时，保存会定位到编号。发行日期可留空或清除，非法日期仍会提示。
- [单条发布](evidence/glass-ui-v2/draft/25-publish-single.png)展示封面、片名、编号与格式。当前位置和整理目标分行显示，标签与路径共用行中心，目标包含待建子目录与文件名。取消后焦点回到「手动发布」。
- [混合发布](evidence/glass-ui-v2/draft/26-publish-mixed.png)同时显示移动和原位发布两种方式。两条草稿中只有一份文件需要移动，顶部汇总 617.22 MB。模拟第二条失败后，清单只保留失败的草稿，重试未重复提交第一条。
- [390 px 深色模式](evidence/glass-ui-v2/draft/27-publish-mobile.png)下，路径在标签下方换行。缩到 320 × 480 后滚动清单，取消和提交按钮仍在视口内。
- [分集发布](evidence/glass-ui-v2/draft/28-publish-episodes.png)中，清单顶部汇总两条暂时无法发布的草稿，第二集和第三集分别标出「文件离线」和「待核对」。确认按钮禁用，按 Esc 回到「发布整个容器」。

在本机[录入工作台](http://localhost:5181/#ingest)另用缺图、长片名和长路径的单条与分集草稿验证了 1366、600、390 和 320 px 宽度下的显示与取消返回。回归覆盖了分集加载中取消、未核对和离线分集阻止提交。所有请求均使用模拟数据，未操作真实文件或发布影片。

### 状态筛选与草稿表格

在[录入工作台](http://localhost:5181/#ingest)用五条样例草稿检查 [1440 px 浅色页面](evidence/glass-ui-v2/intake/layout/desktop.jpg)。标题使用 PageHeader 的 24 px 字号。对照[浅色页头](evidence/glass-ui-v2/intake/layout/title-aligned.png)和[深色页头](evidence/glass-ui-v2/intake/layout/title-dark.png)，标题与下载路径共用文字基线，文件夹图标与路径垂直居中。[320 px 窄屏](evidence/glass-ui-v2/intake/layout/title-small.png)空间不足时，图标和路径一起换行。分段选择器保留各阶段计数，选择「缺少资料」后可用方向键切换「待核对」，请求保留两项条件并回到第一页。表格分别展示有封面、缺封面、长片名、多人和已移动的记录。

[封面提示](evidence/glass-ui-v2/intake/layout/hint.jpg)和[深色字段清单](evidence/glass-ui-v2/intake/layout/dark.jpg)沿用 Select 的玻璃材质。逐帧检查封面提示，面板上沿保持在 178 px，模糊保持 16 px，只有文字移动 3 px。开启减少动态效果后，提示层无入场动画。

在 [390 px](evidence/glass-ui-v2/intake/layout/phone.jpg) 和 [320 px](evidence/glass-ui-v2/intake/layout/small.jpg) 触屏视口检查分段选择器、长片名和缺图占位。表格右侧始终保留行操作，左侧作品信息按剩余宽度换行或截断，中间列可横向滚动查看。

### 队列加载

2026-12-15 在本机 Chrome 打开[录入工作台](http://localhost:5181/#ingest)，分别延迟目录和队列接口。使用同一组五条样例草稿，比较数据返回前后的页面布局。工作台和表格随管理端入口加载，队列等待时只播报一次加载状态。后台轮询保留已显示的草稿。翻页时使用前一页的行数占位，保留跨页勾选。

| 视口 | 等待数据 | 数据返回 | 表格上沿 |
| --- | --- | --- | --- |
| 1440 × 900 浅色 | [队列骨架](evidence/glass-ui-v2/intake/loading/desktop-loading.jpg) | [草稿列表](evidence/glass-ui-v2/intake/loading/desktop-ready.jpg) | 均为 160 px |
| 390 × 844 深色 | [目录和队列骨架](evidence/glass-ui-v2/intake/loading/phone-start.jpg) | [草稿列表](evidence/glass-ui-v2/intake/loading/phone-ready.jpg) | 均为 282 px |

等待时和返回后，七列表头的坐标与宽度一致。首屏默认五行，实际行高随字段内容换行。两组五条草稿的截图中，表格总高度均相差 4 px。用三条草稿复测时，表格上沿同样保持原位，下沿随实际内容收短。离线回归另外覆盖 20 条草稿翻页、慢速筛选、队列失败和减少动态效果。

构建时移除未用的组件代码，保留样式导入。管理端入口 HTML 引用和预加载的 JavaScript 按文件 gzip 后合计从约 189 kB 变为约 256 kB，工作台和底层表格随入口下载，首次显示草稿无需再分两次请求这两部分代码。直接打开其他管理页面也会提前下载它们。

### 选择器

2026-12-15 在同一工作台使用样例草稿打开「更多状态」，对比[调整前](evidence/glass-ui-v2/select/before-light.png)、[新版浅色](evidence/glass-ui-v2/select/select-light.png)和[新版深色](evidence/glass-ui-v2/select/select-dark.png)。1440 × 900 下，120 px 的触发器与 180 px 的面板右对齐，八项全部可见。逐帧检查时面板上沿保持在 150 px，选项在 190 ms 内从上方 5 px 处淡入。

在 [390 × 844 触屏视口](evidence/glass-ui-v2/select/select-mobile.jpg)中，每个选项高 44 px。在「设置主分类」弹窗里加载 30 个分类，[面板向上展开](evidence/glass-ui-v2/select/select-long.jpg)。方向键将当前项滚入视野，按 Esc 保留弹窗。滚轮滚动后选中一项，再次打开仍能看到该项。另在[选择器预览](http://localhost:5181/glass-ui.html#component-select)选中「剧情」后输入「动画」，核对输入和结果。

## 应用布局

在[应用框架](http://localhost:5181/glass-ui.html#component-app-shell)切换管理端和观看端。选择「窄屏预览」可在桌面检查抽屉和底部导航。选择「独立预览」可移除组件目录，右上角头像可调整预览外观，关闭按钮返回应用框架。

| 组件 | 用途 | 验收操作 |
| --- | --- | --- |
| [AppShell](http://localhost:5181/glass-ui.html#component-app-shell) | 撑满父容器，固定导航，让正文独立滚动 | 在[管理端示例](http://localhost:5181/glass-ui.html#layout-admin)滚动片库，检查顶栏位置。在[观看端示例](http://localhost:5181/glass-ui.html#layout-viewer)选中收藏，缩窄窗口，检查底部当前项 |
| [SideMenu](http://localhost:5181/glass-ui.html#component-side-menu) | 分组导航，支持链接、选择回调和计数 | 点击展开菜单中的演员资料，检查收起菜单高亮。用 Tab 聚焦图标查看名称。窄屏打开抽屉后按 Esc 回到入口 |
| [TopBar](http://localhost:5181/glass-ui.html#component-top-bar) | 组合左侧路径或品牌、紧跟品牌的主导航和右侧操作 | 管理端示例搜索片名，清空后恢复列表。观看端悬停时只提亮文字，切换发现、片库和收藏时下划线滑到新选项下方。开启减少动态效果后复查即时定位。检查品牌和右侧操作分别对齐内容两端 |

在两端独立预览中点击头像切换深浅模式和主色，返回组件库后核对背景渐变与同一部样片的环境色。紧凑模式桌面顶栏高度为观看端 56 px、管理端 46 px。

在[观看端独立预览](http://localhost:5181/glass-ui.html#layout-viewer)点击搜索或按 ⌘ K / Ctrl K。搜索「林屿」查看参演作品，搜索「在路上」展开系列。用方向键选择结果，按 Enter 查看详情，按 Esc 返回顶栏。内嵌示例将快捷键留给组件目录。

打开顶栏播放列表，移除「雨夜列车」，核对数量角标和播放器的队列同步变化。在影片详情重新加入后，从列表选片可回到发现页模拟播放。队列仅在本次预览中生效。

## 基础组件调整

2026-12-14 在共享包和两版预览同步更新。正式观看端、管理端使用的 `@video-x/ui` 保持原状。以下截图来自桌面和手机宽度下的预览页。另在 320、390、1174、1440 px 下检查了示例与页面宽度。

| 页面 | 复查步骤与结果 | 实页 |
| --- | --- | --- |
| [Pagination 分页](http://localhost:5181/glass-ui.html#component-pagination) | 完整、简洁两种模式分别从第一页翻到末页。可用箭头显示手形和悬浮反馈，已到边界的箭头禁用并显示禁止光标 | [第四页](evidence/glass-ui-v2/controls/pagination.jpg) |
| [Switch 开关](http://localhost:5181/glass-ui.html#component-switch) | 在深浅主题开关「显示已发布」，两个位置的圆钮均为白色。禁用开关保持低对比度 | [深色](evidence/glass-ui-v2/controls/switch.jpg) · [浅色手机](evidence/glass-ui-v2/controls/switch-light.jpg) |
| [Tag 标签](http://localhost:5181/glass-ui.html#component-tag) | 原有状态文字改为 `<Tag variant="status" tone="success" dot>已发布</Tag>`。核对媒体属性、在线状态、语义色与移除后恢复 | [状态与标签](evidence/glass-ui-v2/controls/tag.jpg) |
| [Badge 徽标](http://localhost:5181/glass-ui.html#component-badge) | 未读消息从 4 开始，清零后保留图标。独立计数可显式显示 0。128 默认显示 99+，无障碍名称保留完整数字 | [深色](evidence/glass-ui-v2/controls/badge.jpg) · [浅色手机](evidence/glass-ui-v2/controls/badge-mobile.jpg) |
| [Segmented 分段选择](http://localhost:5181/glass-ui.html#component-segmented) | 通过 `@video-x/glass-ui` 或 `@video-x/glass-ui/segmented` 导入 `Segmented`。旧地址 `#component-segmented-control` 自动定位新页面。复查方向键、焦点和禁用状态 | [分段选择](evidence/glass-ui-v2/controls/segmented.jpg) |
| [Progress 进度条](http://localhost:5181/glass-ui.html#component-progress) | 同宽轨道和填充均为 8 px 高，端点保持半圆。0% 无填充，68% 按实际宽度显示，100% 正好铺满。可点击「推进 20%」检查更新 | [进度条](evidence/glass-ui-v2/controls/progress.jpg) |

## 1.0 对照与设计选择

| 1.0 中的局限 | 2.0 的处理 | 如何检查 |
| --- | --- | --- |
| 玻璃共用 18 px 模糊、60% 底色，无法分别控制导航的通透感和文字浮层的遮盖程度 | 四档材质共享边缘高光、阴影和饱和度。初版弹窗使用较厚底色，后续改用[统一材质](#弹窗与抽屉的默认材质)。图像上的叠字保持深色玻璃 | [材质页](http://localhost:5181/glass-ui.html#materials)切换暗色车窗、明亮沙漠与山景。调整任一材质并还原，再切换浅色 |
| 1.0 示例中的玻璃参数写在说明里，难以对照同一背景下的不同参数 | 预览将磨砂半径和底色比例直接传给组件，用法代码同步变化 | 在同一位置来回切换「对照默认」与「返回调整」，核对样片与代码 |
| 基础卡片缺少影视专用的封面回退、进度操作和角色信息 | 图像、独立操作、播放器和两种资料卡按职责拆开。管理端保留原图和状态，观看端提供横版、海报、演员肖像和小头像 | [影视卡片](http://localhost:5181/glass-ui.html#media)与[演员卡片](http://localhost:5181/glass-ui.html#cast)检查长片名、缺图和详情 |
| 弹窗只将动画名传给 rc-dialog。入场被快速保存打断时，曾复现透明容器继续拦截点击 | 2.0 对弹窗和蒙层使用独立的进出场关键帧，保持玻璃模糊强度，遵循减少动态效果设置 | 资料管理中打开编辑、取消、立即重开并保存，再切换到演员 |
| 目录的示例样式和 1.0 外壳写在同一文件，第二套预览会引入无关的页面规则 | 两套预览共享顶栏、目录、文档样式、API 表和 46 个基础条目。附加菜单与外观偏好由各自入口管理 | 从[组件目录](http://localhost:5181/glass-ui.html#components)进入任一组件，核对示例和 API |

## 前一版的五轮实页评审

2026-12-14 在本地 Chrome 用同一批样例复查。先从[总览](http://localhost:5181/glass-ui.html)看整体，再进入[材质](http://localhost:5181/glass-ui.html#materials)、[家庭影院](http://localhost:5181/glass-ui.html#cinema)和[资料管理](http://localhost:5181/glass-ui.html#library)。以下问题均已修复并复查。高影响表示有操作无法完成，中影响表示容易误判或需要额外操作。

| 轮次 | 发现与影响 | 修改后怎样验证 | 实页对照 |
| --- | --- | --- | --- |
| 1 · 浮层与布局 | 高。390 px 下，影片弹窗的内容撑开网格，关闭与收藏落在屏外，整页宽度检测仍通过 | 用 320 和 390 px 打开「雨夜列车」，核对弹窗、关闭、播放和收藏四个边界。关闭后焦点回到海报 | [修正前](evidence/glass-ui-v2/review/04-before.jpg) · [修正后](evidence/glass-ui-v2/review/04-after.jpg) |
| 1 · 卡片比例 | 中。中等宽度的横卡突然变成竖卡，演员行被挤出首屏 | 在 1130 × 810 的紧凑模式下，横卡由 211 × 239 变为 211 × 167，演员行完整可见。环境色随当前影片切换 | [修正前](evidence/glass-ui-v2/review/01-before.jpg) · [修正后](evidence/glass-ui-v2/review/01-after.jpg) · [大屏总览](evidence/glass-ui-v2/review/05-overview.jpg) |
| 2 · 材质对照 | 中。四张样片背景各异，只有磨砂可调，很难判断差异来自背景还是玻璃 | 在固定位置更换四种材质或五幅背景。每种材质分别调节模糊和底色，只还原当前材质。减少透明度时展示实底并说明效果 | [修正前](evidence/glass-ui-v2/review/02-before.jpg) · [修正后](evidence/glass-ui-v2/review/02-after.jpg) · [手机](evidence/glass-ui-v2/review/06-material-mobile.jpg) |
| 3 · 影院和播放器 | 中。手机重复显示片名，遮掉首行海报信息。全屏后键盘焦点留在弹窗外壳上 | 详情入口移入播放器右上角。390 × 844 首行海报上移 148 px，评分可见。画面聚焦时按 F 进入全屏，再按空格播放。切换预览页仍保留各片进度 | [初版](evidence/glass-ui-v2/review/03-before.jpg) · [第一轮](evidence/glass-ui-v2/review/03-pass1.jpg) · [修正后](evidence/glass-ui-v2/review/03-after.jpg) · [时间提示](evidence/glass-ui-v2/review/08-player.jpg) |
| 4 · 编辑与返回 | 中。按「雨夜」搜索，把「雨夜列车」改名为「夜班列车」，保存后只剩空列表且键盘失焦 | 确认已保存并保留原筛选。焦点转到「查看新名称」，按回车可显示修改后的记录，返回搜索框 | [修正前](evidence/glass-ui-v2/review/09-before.jpg) · [修正后](evidence/glass-ui-v2/review/09-after.jpg) |
| 5 · 状态一致性 | 中。对照默认时画面是 24 px，滑杆仍是 25 px。音量 71 时静音，全屏后恢复到 75 | 对照时滑杆暂时只读，数值与样片及代码一致，返回后还原调整值。两种播放视图共用静音状态，恢复到 71 | [浅色调节](evidence/glass-ui-v2/review/07-lab-light.jpg) · [回归用例](../../tooling/ui-regression.test.mjs) |

画面聚焦时，空格播放或暂停，左右方向键每次跳转 10 秒，M 控制静音，C 切换字幕，F 进入或退出全屏。进度滑杆聚焦后方向键仍按 1 秒微调，悬停只显示目标时间。传入自定义媒体子元素时，调用方负责画面手势和快捷键。

## 接入边界

统一后，[共享包公开入口](../../packages/glass-ui/src/index.ts)从 `@video-x/glass-ui` 一并导出基础控件、布局、材质、媒体组件及对应类型。预览、管理端和观看端都加载 `@video-x/glass-ui/styles.css`。弹窗和抽屉从根元素读取主题与蒙层变量，挂到 body 的浮层与页面主题一致。

| GlassSurface 材质 | 默认模糊 | 默认底色不透明度 | 用途 |
| --- | ---: | ---: | --- |
| mist 轻透 | 12 px | 24% | 人物卡片、轻量工具 |
| frost 磨砂 | 24 px | 54% | 筛选工具栏、导航 |
| dense 凝霜 | 32 px | 82% | 登录面板 |
| cinema 映像 | 20 px | 54% | 影视图片上的操作和说明 |

底色比例与模糊半径可以单独覆盖。`Select` 使用 54% 底色和 16 px 模糊，以细描边和柔和阴影区分列表与背后的表格。减少透明度或缺少背景模糊支持时退回实底。[2.0 内容卡片](evidence/glass-ui-v2/film-editor/card.jpg)使用与组件演示容器相同的 68% 面板底色，叠加 18 px 背景模糊。表格、文字输入和[播放版本的文件资料](evidence/glass-ui-v2/film-editor/files.jpg)保留实底。

- `MediaArtwork` 处理首选图、后备图与缺图。完整展示模式用低亮度模糊图补齐留白。`MediaAction` 提供独立命名的图标按钮。
- `MediaCard` 与 `ActorCard` 通过 `variant` 区分用途。详情、收藏、编辑均由上层处理。
- [MediaPlayer](http://localhost:5181/glass-ui.html#player) 使用受控进度、音量和倍速，支持媒体子元素。[播放器示例](../../packages/ui-preview/src/glass-ui/PlayerDemo.tsx)管理静帧时钟和全屏展示。播放器和观看端顶栏通过[预览数据](../../packages/ui-preview/src/glass-ui/useSamples.tsx)共享播放列表和当前影片。样例中的 4K 等标签用于版式检查，不代表实际解码。
- [家庭影院](http://localhost:5181/glass-ui.html#cinema)和[资料管理](http://localhost:5181/glass-ui.html#library)共享内存样例。播放队列切换保留各片进度，编辑取消后回到入口，空名称不能保存。刷新重置业务样例。预览主题和主色使用独立的 `glass-ui-v2` 存储范围。

## 验收范围与结果

在本机 Chrome 运行正式预览入口，用五部虚构影片和四位虚构演员验收。回归使用打包后的 HTML 与离线拦截，不连接实际 API。最新截图见「当前预览框架」，下面保留评审开始前的初版基线。

| 视口 | 画面 |
| --- | --- |
| 1440 × 900 | [总览](evidence/glass-ui-v2/overview.jpg) · [材质](evidence/glass-ui-v2/materials.jpg) · [演员卡](evidence/glass-ui-v2/cast.jpg) |
| 1440 × 900 浅色 | [资料管理](evidence/glass-ui-v2/library-light.jpg) · [编辑样例](evidence/glass-ui-v2/edit-light.jpg) |
| 390 × 844 | [总览](evidence/glass-ui-v2/mobile.jpg) · [演员肖像](evidence/glass-ui-v2/portrait.jpg) |

- `pnpm check:standards` 与 `pnpm typecheck` 通过。边界检查允许公开入口，拒绝直接引用 `@video-x/glass-ui/src/v2`。
- `pnpm test:ui` 通过 75 项。覆盖分页光标、开关圆钮、标签迁移、数字徽标、分段选择、进度条、共享框架、字号密度、菜单定位、主题隔离、减少透明度、材质调节、进度与倍速、队列切换、全屏退出、收藏、搜索、编辑取消与保存，以及 390 px 和 320 px 触屏布局。
- 对总览、材质、影院、资料管理、影视卡片、演员卡片、播放器、组件目录、颜色令牌、弹窗示例和组合场景，在 320 至 1440 px 间抽取 15 个宽度，分别检查紧凑和标准模式。330 组布局未发现页面横向溢出。另在 390 和 1174 px 视口遍历 46 个基础组件条目，未发现页面级横向溢出。1174 px 下每个当前项均在侧栏滚动区内可见。未验证真机、跨浏览器渲染、视频解码和真实片库。没有发布或迁移业务页面。

[合成图像与生成提示词](../../packages/ui-preview/src/glass-ui/art/README.md)
