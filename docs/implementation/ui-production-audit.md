# UI 组件生产对照

对照基准：生产观看端 `http://127.0.0.1:8380/`，桌面 1440×900。以下数值均为浏览器 computed style，不是设计稿估算。

## 观看端已使用的共享组件

| 组件                       | 生产实测                                                                                               | 本地处理                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| Button / IconButton        | 筛选触发器 28 高 / 0 9 padding / 7 圆角 / 12 字号；筛选底部 28 / 0 10 / 5；详情播放 38 / 0 18 / 9 / 13 | 已对齐；sm 字号、圆角、焦点统一到 focus token |
| SearchField                | 搜索浮层输入行 55 高、无外框、只有底边；收藏夹搜索 36 高 / 9 圆角                                      | 已对齐                                        |
| Select                     | 筛选年份是原生 select：132×28 / 5 圆角 / 12 字号                                                       | 已恢复原生 select，不再用下拉抽屉             |
| Tabs                       | 顶部导航 13 字号；片库视图标签 14 字号                                                                 | 已对齐                                        |
| ChoiceChip                 | 分类 / 筛选项 26–28 高、胶囊                                                                           | 已对齐；筛选选项 26 高                        |
| Badge / Chip               | 详情标签 22 高 / 0 8 / 5 圆角 / 10.5 字号                                                              | 已对齐                                        |
| Avatar                     | 个人页 56、accent 底 + accent 边框                                                                     | 已对齐                                        |
| Breadcrumb                 | 11 字号                                                                                                | 已对齐                                        |
| DescriptionList            | 12 字号，320 宽                                                                                        | 已对齐                                        |
| RadioCard                  | 播放版本 57 高 / 9 padding / 9 圆角 / 13 字号                                                          | 已对齐                                        |
| SectionHeader / PageHeader | 详情 12；发现 15；个人页 13；页头 22                                                                   | 已对齐                                        |
| Modal / Sheet              | 播放列表、搜索、加入收藏夹桌面 480 居中；收藏夹 760；新建收藏夹 480；手机底部 Sheet                    | 已对齐；z-index 60，底部操作固定              |
| AnchoredPopover            | 筛选 330 / 82% 背景 / blur 26；排序 196；锚定在按钮下方                                                | 已对齐                                        |
| 筛选内容                   | 328×284，padding 4px 22px 18px；触发器 65×28 / 0 9 / 400 / muted；选项 26 高 / 999 胶囊                | 2026-12-08 复核后已对齐                       |
| EmptyState                 | 生产为普通段落 / role=status，不是虚线卡片                                                             | 播放列表、搜索、收藏夹空状态已恢复生产文本    |
| Toast                      | 观看端仍是本地 `.vx-toast`，未使用共享 Toast                                                           | N/A，未改                                     |
| Pager                      | 观看端仍是本地数字分页                                                                                 | N/A，共享 Pager 仅管理端                      |

## 生产观看端没有对照实例的共享组件

这些组件在观看端没有实际生产实例；保留组件库设计，不做“按默认值改生产”的改动：

- Field / Input / Textarea / DatePicker / Select 下拉、Card、SectionNav：仅管理端/组件预览使用，生产观看端没有对应实例。
- SegmentedControl、DropdownMenu、Tooltip、DataTable、Progress/Meter、Skeleton、OptionCard：仅组件预览，观看端没有实际生产实例。
- EmptyState、Spinner、Toast、Pager 的共享版本：观看端未使用或本地已有生产实现。

## 复核修正（2026-12-08）

第一次筛选审计不完整，并过早声明完成。实际漏掉了：

- `.vx-filter-content` 的 padding：我一度把测试/旧构建的 `4px 22px 18px` 当成生产，8380 生产实际为 `13px 14px 0`；此前方向搞反了
- 工具栏触发器的实际 padding / font-weight / 宽度：曾为 0 / 550 / 47px，生产为 0 9 / 400 / 65px；触发器变窄后，右对齐的面板整体向左偏移，造成左边距变大的观感
- ChoiceChip 的 shape：曾为 rounded 8px，生产为 999px 胶囊
- 验收时只看了源码/构建，没有重新检查正在运行的 5180 页面

对应修复：`a107027`、`ab4dd60`、`a1930f4`。复核时重新打开 8380 生产，实测 `.vx-filter-content` 为 328×286 / padding 13px 14px 0；本地构建已按此修改，并由 UI 回归断言。此前截图里的 `4px 22px 18px` 不是 8380 生产值。

## 管理端与组件预览

管理端是有意升级 UI，不按生产旧样式回退；Field / Input / Textarea / DatePicker / RelationPicker 使用组件库新版设计，不纳入生产观看端对照。组件预览页（gallery）是组件库本身，也不作为生产页面回退依据。

## 默认值

- PageHeader 页头字号已从 20 调整为生产观看端实测的 22。
- Badge 已从 20 高 / 7 padding 调整为生产观看端标签实测的 22 高 / 8 padding。
- 其余组件通过具体页面使用处覆盖尺寸，避免把某一页的尺寸硬编码成全局默认。
