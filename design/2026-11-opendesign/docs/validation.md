# 本次验收

2026-11-27，独立 HTML 原型；正式应用代码没有修改。

## 实际运行入口

- 归档工程：使用 `scripts/preview.mjs` 启动，实测端口 `4178`。
- OpenDesign：当前项目 `video-x-watch-refinement-20261127` 的真实预览入口，实测端口 `61234`；该端口不是跨机器固定配置。
- 两个入口均验证 1440×900、390×844、320×844 的操作。补充截图的最窄视口为 320×750。

## 结果

[浏览器记录](../evidence/current/browser-review.json)中 68 项检查通过，无脚本错误。覆盖：

1. 系列目录有 7 项；叠层来自不同成员，偏移和层级有序；单部系列只显示一张海报。
2. 「007」有 25 个不同影片 ID，海报均从本机资源加载。
3. 滚轮能滚至长页中段与底部，打开末尾影片后返回，恢复滚动位置与卡片焦点。
4. 已看筛选显示 7 / 25，保留系列范围；新增影片详情如实显示未关联播放文件。
5. 三档宽度无横向溢出；减少动画偏好下保留封面叠放构图。

[布局记录](../evidence/current/layout-metrics.json)中，007 页面高度分别约为桌面 1824px、390px 窗口 4623px、320px 窗口 3940px；25 张作品海报全部加载。

截图位于 [evidence/current/](../evidence/current/)：`series-stack-*` 为封面目录，`bond-top-*`、`bond-middle-*`、`bond-bottom-*` 为长页的不同滚动位置。

仓库检查 `pnpm check:standards` 与 `pnpm typecheck` 均通过。新增预览脚本及原型 JavaScript 通过 Node 语法检查；归档内相对文档链接和文件清单已核对。

本轮不包含真实媒体播放、生产环境发布或完整设备无障碍认证。触控布局是浏览器视口检查，未使用实体手机。

## 2026-11-28 Web 观看端调整

使用本机 Chrome 验证 1440 × 900 和 390 × 844。回归覆盖影片的四个时间排序方向、字幕与清晰度组合条件、取消与返回恢复、封面字幕标记、演员性别及四个排序方向、007 系列叠放、详情首屏间距、剧照打开与 Esc 复位、银翼杀手单片系列的摘要跳转。

运行预览后，通过 `node design/2026-11-opendesign/scripts/watch-regression.mjs` 复验，需要本仓库的 Playwright 依赖和本机 Chrome。

- [手机影片筛选](../evidence/current/web-mobile-filter.jpg)
- [桌面系列封面](../evidence/current/web-series-refinement.jpg)
- [桌面剧照查看](../evidence/current/web-still-view.jpg)

同轮复验了半透明筛选、排序和版本菜单，系列馆藏数量双向排序，以及《沙丘2》4 张示例图的循环切换与返回焦点。

- [播放版本毛玻璃](../evidence/current/web-edition-glass.jpg)
- [沙丘2 四张剧照](../evidence/current/web-dune-gallery.jpg)

在 1440 × 900 和 390 × 844 复验了去掉外框后的系列海报叠放、剧照容器毛玻璃，以及左右方向键、按钮循环切换和 Esc 返回缩略图焦点。

复验竖版与横版叠放、不同方向的成员封面，以及通过观看者菜单打开测试管理端并保留当前页面。[管理端入口截图](../evidence/current/web-manage-entry.jpg)

系列布局切换已在桌面和手机复验。覆盖横竖源图、两种画框比例、每层模糊填充和打开系列后返回恢复。[海报布局](../evidence/current/web-series-refinement.jpg) · [横图布局](../evidence/current/web-series-landscape.jpg)

发现页验收覆盖直接续播、关闭后焦点恢复、最近添加顺序、影片详情返回及全部影片跳转。[桌面](../evidence/current/web-discover-desktop.jpg) · [手机](../evidence/current/web-discover-mobile.jpg)

播放器实测覆盖《沙丘2》从 38:00 续播、键盘快进、版本切换保持时间、字幕选择、分层退出与原入口回焦。[桌面](../evidence/current/web-player-desktop.jpg) · [手机](../evidence/current/web-player-mobile.jpg)

收藏夹验收覆盖总览到片单、影片详情返回和空状态，四套主题均可切换并在刷新后保留。 [主题与收藏夹截图](../evidence/current/web-collections-iris.jpg)

收藏夹单图封面在 1440 × 900 和 390 × 844 验收。覆盖宽幅取图、空片单、加入只有竖版海报的影片后回退封面、进入影片后返回，以及四套配色。[桌面](../evidence/current/web-collections-rose.jpg) · [手机](../evidence/current/web-collections-mobile.jpg)
