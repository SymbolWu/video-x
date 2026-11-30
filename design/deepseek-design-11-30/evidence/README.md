# 验收截图

均来自实际运行的页面（Chrome headless，1440 × 900 桌面；移动端为 393 × 852 设备画面放在评审台上）。没有后期修饰。

| 文件 | 页面 | 视口 |
| --- | --- | --- |
| `overview.jpg` | 设计总览（三端实时预览） | 1440 × 1000 |
| `web-discover.jpg` | 观看端 · 发现 | 1440 × 900 |
| `web-library.jpg` | 观看端 · 片库 | 1440 × 900 |
| `web-film.jpg` | 观看端 · 影片详情 | 1440 × 900 |
| `web-collections.jpg` | 观看端 · 收藏 | 1440 × 900 |
| `web-player.jpg` | 观看端 · 播放器 | 1440 × 900 |
| `admin-ingest.jpg` | 管理端 · 录入工作台 | 1440 × 900 |
| `admin-media.jpg` | 管理端 · 影片资料库 | 1440 × 900 |
| `admin-edit.jpg` | 管理端 · 影片编辑 | 1440 × 900 |
| `admin-actors.jpg` | 管理端 · 演员 | 1440 × 900 |
| `admin-categories.jpg` | 管理端 · 分类与可见性 | 1440 × 900 |
| `mobile-discover.jpg` | 移动端 · 发现 | 393 × 852 |
| `mobile-film.jpg` | 移动端 · 影片详情 | 393 × 852 |
| `mobile-player.jpg` | 移动端 · 播放器 | 393 × 852 |
| `detail-tabbar.jpg` | 移动端底栏细节（2× 渲染裁切） | 393 × 852 @2x |
| `detail-film-head.jpg` | 观看端详情页头部细节（2× 渲染裁切） | 1440 × 900 @2x |
| `detail-player-idle.jpg` | 播放器 2.6 s 无操作后控件自动隐藏 | 1440 × 900 |
| `themes.jpg` | 总览页「主题」区，六套主色（珊瑚选中） | 1440 × 640 |
| `theme-jade.jpg` | 观看端 · 翡翠主题 | 1440 × 900 |
| `mobile-profile.jpg` | 手机「我的」· 紫罗兰主题与主题色设置 | 393 × 852 |
| `state-loading.jpg` | 观看端片库 · 加载骨架 | 1440 × 900 |
| `state-error.jpg` | 观看端片库 · 失败与重试 | 1440 × 900 |
| `mobile-select.jpg` | 手机片库 · 长按多选与操作条 | 393 × 852 |
| `print-admin.jpg` | 管理端片库 · 打印预览 | 1440 × 2374 |
| `collector.jpg` | 观看端 · 加入收藏夹面板 | 1440 × 900 |
| `search-glass.jpg` | 观看端 · 毛玻璃搜索面板 | 1440 × 900 |

复现：

```bash
python3 -m http.server 4181 --bind 127.0.0.1 --directory design/deepseek-design-11-30
```

然后打开对应路由，例如 `http://127.0.0.1:4181/admin/index.html#/ingest`。