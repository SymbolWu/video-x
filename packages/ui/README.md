# @video-x/ui

管理端与观看端共享的交互原语。这里只放跨端一致的行为、可访问性和视觉变量；页面级组合（影片封面、演职员网格、录入工作台）留在各自应用里。

## 分层

- `@video-x/design-tokens`：颜色、字号、间距、圆角、玻璃材质（`--glass-bg`、`--glass-blur`）和组件基础样式。
- `@video-x/ui`：组件和 hook，依赖上面的 CSS 变量，不引入页面级样式。
- `apps/admin` / `apps/web`：业务页面与领域组合，按需使用原语。

## 预览

本地起管理端开发服务器后打开：

```bash
pnpm --filter @video-x/admin dev
# http://localhost:5181/gallery.html
```

构建后的管理端入口是 `/manage/gallery.html`。预览页不经过登录和业务接口，直接渲染 `packages/ui` 的组件。

## 现有原语

| 分组     | 导出                                                                            | 用途                                                              |
| -------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 按钮     | `Button`, `IconButton`                                                          | primary / secondary / ghost / danger，sm / md / lg，loading、图标 |
| 表单     | `Field`, `Input`, `Textarea`, `DatePicker`, `SearchField`                       | 字段标签、提示、错误、日历、搜索与清除                            |
| 选择     | `Select`, `SelectGroup`, `Checkbox`, `Switch`, `Radio`                          | 紧凑锚定下拉与原生选择行为                                        |
| 数据展示 | `Avatar`, `Badge`, `Chip`, `ChipAdd`, `Card`, `DataTable`                       | 头像、状态徽标、令牌、卡片、通用表格                              |
| 布局     | `Divider`                                                                       | 横向分隔内容、竖向分隔工具组，支持纯装饰模式                      |
| 反馈     | `ErrorNotice`, `EmptyState`, `Spinner`, `Skeleton`, `ToastProvider`, `useToast` | 错误、空态、加载、骨架和通知                                      |
| 浮层     | `Modal`, `Tooltip`, `Popover`                                                   | 焦点陷阱、Esc 关闭、锚定玻璃面板                                  |
| 导航     | `Tabs`, `TabsList`, `TabsTrigger`, `TabsPanel`, `SectionNav`, `Pager`           | 下划线滑动 Tabs、胶囊 Tabs、分区导航、分页                        |
| 排序     | `useSortable`                                                                   | HTML5 拖拽；键盘/触屏替代由调用方保留                             |
| 图标     | `Icon`, `iconNames`, `StudioIcon`, `studioNavIcons`                             | 管理端与观看端共用的一套 24 线性图标                              |
| 既有     | `AuthGate`, `Brand`, `Placeholder`                                              | 登录门、品牌、占位                                                |

## 约定

- `Button variant="link"` 用主题色呈现链接式动作。`Select size="xs"` 提供 24 px 高度的紧凑触发器。
- `DataTable` 的列可用 `fixed: "left"` 或 `fixed: "right"` 固定在滚动区两侧。给表格设置 `minWidth` 可在空间不足时横向滚动。
- 给 `Button` 传入 `disabledReason` 后，按钮进入禁用态。悬浮或键盘聚焦时，组件用共享 Tooltip 显示原因。
- `IconButton` 可用 `tooltipSide` 显示操作名称，并通过 `disabledReason` 同时显示禁用原因。
- `Input`、`Textarea`、`SearchField`、`Select` 和 `DatePicker` 支持可选的 `borderless` 布尔属性，例如 `<Input borderless />`。启用后隐藏常态边框，保留控件底色、尺寸、焦点和错误提示。
- 导航、工具栏和浮层共用一套毛玻璃材质。深浅主题使用各自的底色，统一为 60% 底色不透明度、18 px 背景模糊和 125% 饱和度。表格、表单与长文使用实底。
- 交互原语的焦点跟随当前主色。深色用半透明描边和柔光，浅色字段和下拉项用 1 px 描边。组合搜索框由外层显示输入焦点，按钮保留自己的键盘焦点。组件库预览页顶部可切换深浅背景和主色，弹出到文档根部的菜单、弹窗和通知继承同一外观。
- 下划线 Tabs 和 SectionNav 使用滑动指示条，切换时分段过渡；胶囊 Tabs 的选中项是内抬背景，不加描边。
- Radix 浮层会 Portal 到 `body`；主题变量必须放在 `documentElement`（或传入同主题的 portal container），否则 Select、Modal、Sheet 会继承根主题，而不是当前主题。
- 状态不能只靠颜色；焦点、悬停、禁用、处理中分别可见。
- 领域组合不要为了复用塞进这里；先抽共享行为，再在应用里组合。
- 组件样式使用 `.vx-*` 命名，不依赖具体页面的 `.editor-*` / `.catalog-*`。

## 下一步

- 在预览页补上组件的 props/用法说明和视觉回归截图。
- 把按组件 CSS 从 `design-tokens` 的公共基础层拆成可按需引入的样式入口。
- 观看端的 Tabs、筛选 `Overlay`、Toast 和集合切换迁移到共享原语；业务表单继续从页面级 `.editor-*` 换到这些原语。
