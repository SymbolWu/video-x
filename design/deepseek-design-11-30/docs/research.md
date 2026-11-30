# 参考与取舍

这套原型不是从零发明视觉，而是把三类成熟做法拼在一起：**玻璃材质系统**、**高密度媒体库**、**紧凑的管理后台**。下面记录参考了什么、没参考什么。

## 1 玻璃：只做界面，不做背景

- Apple 在 2025 年把 Liquid Glass 描述为一种“让内容更突出”的材质，控件浮在内容之上、随上下文折射周围颜色，而不是给整页加一层模糊。[Apple Newsroom](https://www.apple.com.cn/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/)、[WWDC25 · Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/)
- 工程侧的共识是：玻璃适合 chrome（导航、工具条、浮层），不适合长篇正文与密集表格；并且要准备 `@supports` 实色降级与 `prefers-reduced-motion` 处理。见 [glass materials 实践笔记](https://github.com/njrini99-code/helmv3/blob/1dd5562/.claude/skills/modern-saas-ui/references/glass-materials.md) 的 “premium vs vibe-coded” 对照。
- 本项目的落地：三档材质（chrome / panel / sheet），表格与表单坐在实色表面；材质只保留半透明底色、背景模糊、1 px 描边与外阴影，不做镜面勾边、内高光和指针跟随的柔光，也不做玻璃叠玻璃。

## 2 媒体库：密度、版本、续播

- Plex 2025 年的改版在社区里最集中的抱怨是“内容变少、留白变多、找片变慢”，见 [Plex 论坛讨论](https://forums.plex.tv/t/what-is-going-on-with-plex-this-interface-is-terrible-edit-not-anymore/931605/22)。这直接决定了本套原型不做大幅 hero、不在片库顶部留大片空白。
- Jellyfin / Emby / Infuse 的版本选择是核心动作：同一部影片有 4K、1080p、不同音轨时，用户要能在一个面板里看清规格并切换。参考 [Infuse 社区关于列表与直连模式的讨论](https://community.firecore.com/t/list-view-for-direct-mode-emby-jellyfin-plex/51489/8)。
- 本项目的落地：海报网格默认 6 列（桌面）/ 3 列（手机）；影片详情右侧常驻“播放版本 + 文件 + 字幕”；播放器顶部只放版本与返回，避免遮挡画面。

## 3 管理后台：表格优先、状态先行

- Linear、Vercel 一类工具的后台把 12–13 px 正文、吸顶工具条、紧凑行高与键盘优先做成了标准；密度不是靠缩小字号，而是靠对齐与留白节奏。
- Carbon 的 Tabs 指南与 Material 3 的 Chips 指南给出“页签 = 视图切换、胶囊 = 范围选择”的分工。[Carbon Tabs](https://carbondesignsystem.com/building-blocks/core/components/tabs/guidelines)、[Material 3 Chips](https://m3.material.io/components/chips/overview)
- 本项目的落地：片库用页签切影片/演员/系列，用胶囊切分类；管理端表格 44–50 px 行高、表头吸顶、状态列带圆点；录入工作台是“队列 + 检视面板”，发布前必须看到会影响什么。

## 4 影院感：来自画面与排版，而不是大图

- 私人影院产品的观感来自三点：暗场、海报作为主要视觉、少量但准确的高光。参照 Apple TV、Infuse、Plex 的详情页，首屏都应尽快给出“播放 / 继续”与版本信息。
- 本项目的落地：背景是 #08090c 的暗场 + 三团极低透明度的极光；详情页顶图只 210 px，海报 196 px 叠在剧照带上；标题 36 px、行高 1.18，其余信息压到 11–13 px。

## 5 明确没有做的事

- 不做全屏视频 hero、不做自动轮播、不做营销式大字标语。
- 不做多层玻璃叠加（玻璃上再放玻璃），避免文字对比度失控。
- 不用霓虹发光、彩色渐变边框堆“科技感”——强调色只出现在主动作、选中与进度。
- 不引入新的产品条款：页面职责、导航结构、字段口径都沿用 `docs/planning/product.md` 与 `docs/standards/interface.md`。
