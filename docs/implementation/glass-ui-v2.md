# Glass UI 2.0 设计与验收

2026-12-14 · [启动预览](../../README.md#glass-ui-组件库预览) · [1.0 对照](http://localhost:5181/glass-ui.html)

从[总览](http://localhost:5181/glass-ui-v2.html)切换观看端和管理端，比较同一组影片与演员。左侧目录支持按中文名称、英文组件名或用途搜索，桌面按 ⌘ K 或 Ctrl K 聚焦。手机从左上角打开目录。所有截图来自运行中的本地页面。

## 当前预览框架

2026-12-14 更新。两版复用[预览框架和目录](../../apps/admin/src/features/glass-ui/PreviewFrame.tsx)。2.0 在 1.0 的通栏顶栏、分组侧栏和单一内容区中加入媒体区块与组合案例。顶栏直接切换密度、深浅模式和主色，背景保留多层渐变与当前影片的环境色。主色和深浅模式分别存储，切换预览版本不会改动另一版的偏好。

- 从[组件目录](http://localhost:5181/glass-ui-v2.html#components)查找基础组件。左侧「查找菜单」也能检索媒体区块与案例。打开组件详情后，侧栏定位到对应条目，右侧直接呈现实例与 API。
- 紧凑模式正文 12 px，片名与演员名 13 px，区块标题 15 px。标准模式分别为 13、14、16 px。紧凑模式的卡片间距为 12 px，区块间距为 16 px。基础令牌页按原始字号展示排版样本。
- 去掉侧栏、播放器、影视卡片、演员卡片与示例区的常驻外框。覆盖在影片上的文字保留深色玻璃底。选中、聚焦和可输入区域保留识别提示。

| 实测视口 | 当前画面 |
| --- | --- |
| 1440 × 900 深色 | [总览](evidence/glass-ui-v2/frame/overview.jpg) · [前一版对照](evidence/glass-ui-v2/review/05-overview.jpg) |
| 1174 × 918 浅色 | [组件目录](evidence/glass-ui-v2/frame/directory.jpg) · [玻璃材质](evidence/glass-ui-v2/frame/materials.jpg) · [演员卡片](evidence/glass-ui-v2/frame/actors.jpg) · [资料管理](evidence/glass-ui-v2/frame/library.jpg) |
| 390 × 844 深色 | [总览](evidence/glass-ui-v2/frame/overview-mobile.jpg) · [家庭影院](evidence/glass-ui-v2/frame/cinema.jpg) · [抽屉目录](evidence/glass-ui-v2/frame/menu.jpg) |

## 应用布局

在[应用框架](http://localhost:5181/glass-ui-v2.html#component-app-shell)切换管理端和观看端。选择「窄屏预览」可在桌面检查抽屉和底部导航。选择「独立预览」可移除组件目录，右上角头像可调整预览外观，关闭按钮返回应用框架。

| 组件 | 用途 | 验收操作 |
| --- | --- | --- |
| [AppShell](http://localhost:5181/glass-ui-v2.html#component-app-shell) | 撑满父容器，固定导航，让正文独立滚动 | 在[管理端示例](http://localhost:5181/glass-ui-v2.html#layout-admin)滚动片库，检查顶栏位置。在[观看端示例](http://localhost:5181/glass-ui-v2.html#layout-viewer)选中收藏，缩窄窗口，检查底部当前项 |
| [SideMenu](http://localhost:5181/glass-ui-v2.html#component-side-menu) | 分组导航，支持链接、选择回调和计数 | 点击展开菜单中的演员资料，检查收起菜单高亮。用 Tab 聚焦图标查看名称。窄屏打开抽屉后按 Esc 回到入口 |
| [TopBar](http://localhost:5181/glass-ui-v2.html#component-top-bar) | 组合左侧路径或品牌、紧跟品牌的主导航和右侧操作 | 管理端示例搜索片名，清空后恢复列表。观看端悬停时只提亮文字，切换发现、片库和收藏时下划线滑到新选项下方。开启减少动态效果后复查即时定位。检查品牌和右侧操作分别对齐内容两端 |

在两端独立预览中点击头像切换深浅模式和主色，返回组件库后核对背景渐变与同一部样片的环境色。紧凑模式桌面顶栏高度为观看端 56 px、管理端 46 px。

在[观看端独立预览](http://localhost:5181/glass-ui-v2.html#layout-viewer)点击搜索或按 ⌘ K / Ctrl K。搜索「林屿」查看参演作品，搜索「在路上」展开系列。用方向键选择结果，按 Enter 查看详情，按 Esc 返回顶栏。内嵌示例将快捷键留给组件目录。

打开顶栏播放列表，移除「雨夜列车」，核对数量角标和播放器的队列同步变化。在影片详情重新加入后，从列表选片可回到发现页模拟播放。队列仅在本次预览中生效。

## 基础组件调整

2026-12-14 在共享包和两版预览同步更新。正式观看端、管理端使用的 `@video-x/ui` 保持原状。以下截图来自桌面和手机宽度下的预览页。另在 320、390、1174、1440 px 下检查了示例与页面宽度。

| 页面 | 复查步骤与结果 | 实页 |
| --- | --- | --- |
| [Pagination 分页](http://localhost:5181/glass-ui-v2.html#component-pagination) | 完整、简洁两种模式分别从第一页翻到末页。可用箭头显示手形和悬浮反馈，已到边界的箭头禁用并显示禁止光标 | [第四页](evidence/glass-ui-v2/controls/pagination.jpg) |
| [Switch 开关](http://localhost:5181/glass-ui-v2.html#component-switch) | 在深浅主题开关「显示已发布」，两个位置的圆钮均为白色。禁用开关保持低对比度 | [深色](evidence/glass-ui-v2/controls/switch.jpg) · [浅色手机](evidence/glass-ui-v2/controls/switch-light.jpg) |
| [Tag 标签](http://localhost:5181/glass-ui-v2.html#component-tag) | 原有状态文字改为 `<Tag variant="status" tone="success" dot>已发布</Tag>`。核对媒体属性、在线状态、语义色与移除后恢复 | [状态与标签](evidence/glass-ui-v2/controls/tag.jpg) |
| [Badge 徽标](http://localhost:5181/glass-ui-v2.html#component-badge) | 未读消息从 4 开始，清零后保留图标。独立计数可显式显示 0。128 默认显示 99+，无障碍名称保留完整数字 | [深色](evidence/glass-ui-v2/controls/badge.jpg) · [浅色手机](evidence/glass-ui-v2/controls/badge-mobile.jpg) |
| [Segmented 分段选择](http://localhost:5181/glass-ui-v2.html#component-segmented) | 通过 `@video-x/glass-ui` 或 `@video-x/glass-ui/segmented` 导入 `Segmented`。旧地址 `#component-segmented-control` 自动定位新页面。复查方向键、焦点和禁用状态 | [分段选择](evidence/glass-ui-v2/controls/segmented.jpg) |
| [Progress 进度条](http://localhost:5181/glass-ui-v2.html#component-progress) | 同宽轨道和填充均为 8 px 高，端点保持半圆。0% 无填充，68% 按实际宽度显示，100% 正好铺满。可点击「推进 20%」检查更新 | [进度条](evidence/glass-ui-v2/controls/progress.jpg) |

## 1.0 对照与设计选择

| 1.0 中的局限 | 2.0 的处理 | 如何检查 |
| --- | --- | --- |
| 玻璃共用 18 px 模糊、60% 底色，无法分别控制导航的通透感和文字浮层的遮盖程度 | 四档材质共享边缘高光、阴影和饱和度。弹窗用较厚底色，图像上的叠字保持深色玻璃 | [材质页](http://localhost:5181/glass-ui-v2.html#materials)切换暗色车窗、明亮沙漠与山景。调整任一材质并还原，再切换浅色 |
| 1.0 示例中的玻璃参数写在说明里，难以对照同一背景下的不同参数 | 预览将磨砂半径和底色比例直接传给组件，用法代码同步变化 | 在同一位置来回切换「对照默认」与「返回调整」，核对样片与代码 |
| 基础卡片缺少影视专用的封面回退、进度操作和角色信息 | 图像、独立操作、播放器和两种资料卡按职责拆开。管理端保留原图和状态，观看端提供横版、海报、演员肖像和小头像 | [影视卡片](http://localhost:5181/glass-ui-v2.html#media)与[演员卡片](http://localhost:5181/glass-ui-v2.html#cast)检查长片名、缺图和详情 |
| 弹窗只将动画名传给 rc-dialog。入场被快速保存打断时，曾复现透明容器继续拦截点击 | 2.0 对弹窗和蒙层使用独立的进出场关键帧，保持玻璃模糊强度，遵循减少动态效果设置 | 资料管理中打开编辑、取消、立即重开并保存，再切换到演员 |
| 目录的示例样式和 1.0 外壳写在同一文件，第二套预览会引入无关的页面规则 | 两套预览共享顶栏、目录、文档样式、API 表和 46 个基础条目。附加菜单与外观偏好由各自入口管理 | 从[组件目录](http://localhost:5181/glass-ui-v2.html#components)进入任一组件，再回到 1.0 对比 |

## 前一版的五轮实页评审

2026-12-14 在本地 Chrome 用同一批样例复查。先从[总览](http://localhost:5181/glass-ui-v2.html)看整体，再进入[材质](http://localhost:5181/glass-ui-v2.html#materials)、[家庭影院](http://localhost:5181/glass-ui-v2.html#cinema)和[资料管理](http://localhost:5181/glass-ui-v2.html#library)。以下问题均已修复并复查。高影响表示有操作无法完成，中影响表示容易误判或需要额外操作。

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

[共享包公开入口](../../packages/glass-ui/src/v2.ts)导出布局、材质和媒体组件及对应属性类型。基础控件沿用 `@video-x/glass-ui`。预览在 HTML 根元素设置 `data-glass-version="2"` 以覆盖挂到 body 的菜单和弹窗，并加载 `@video-x/glass-ui/v2.css`。管理端也加载 2.0 样式，将版本标记放在 body 上，使头像浮层和抽屉使用对应材质，同时保留页面原有的根元素颜色变量。观看端保持原样。

| GlassSurface 材质 | 默认模糊 | 默认底色不透明度 | 用途 |
| --- | ---: | ---: | --- |
| mist 轻透 | 12 px | 24% | 人物卡片、轻量工具 |
| frost 磨砂 | 24 px | 54% | 筛选工具栏、导航 |
| dense 凝霜 | 32 px | 82% | 弹窗、用户菜单 |
| cinema 映像 | 20 px | 54% | 影视图片上的操作和说明 |

底色比例与模糊半径可以单独覆盖。`Select` 使用 54% 底色和 16 px 模糊，以细描边和柔和阴影区分列表与背后的表格。减少透明度或缺少背景模糊支持时退回实底。2.0 内容卡片使用与组件演示容器相同的 68% 面板底色，叠加 18 px 背景模糊。表格、文字输入和文件资料保留实底。

- `MediaArtwork` 处理首选图、后备图与缺图。完整展示模式用低亮度模糊图补齐留白。`MediaAction` 提供独立命名的图标按钮。
- `MediaCard` 与 `ActorCard` 通过 `variant` 区分用途。详情、收藏、编辑均由上层处理。
- [MediaPlayer](http://localhost:5181/glass-ui-v2.html#player) 使用受控进度、音量和倍速，支持媒体子元素。[播放器示例](../../apps/admin/src/features/glass-ui-v2/PlayerDemo.tsx)管理静帧时钟和全屏展示。播放器和观看端顶栏通过[预览数据](../../apps/admin/src/features/glass-ui-v2/useSamples.tsx)共享播放列表和当前影片。样例中的 4K 等标签用于版式检查，不代表实际解码。
- [家庭影院](http://localhost:5181/glass-ui-v2.html#cinema)和[资料管理](http://localhost:5181/glass-ui-v2.html#library)共享内存样例。播放队列切换保留各片进度，编辑取消后回到入口，空名称不能保存。刷新重置业务样例。预览主题和主色使用独立的 `glass-ui-v2` 存储范围。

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

[合成图像与生成提示词](../../apps/admin/src/features/glass-ui-v2/art/README.md)
