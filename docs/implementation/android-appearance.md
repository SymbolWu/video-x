# Android 浅色模式验收

2026-12-21，Android 16 Medium Phone API 36.1 模拟器，1080 × 2400 px。使用本机 5120 开发服务和测试库。外观设置与 [Web 观看端](../../packages/design-tokens/appearance.ts) 共用六种色相及其深浅色值，独立保存在设备上。

- 覆盖安装后进入「我的 → 外观」。未设置过背景时使用[深色](evidence/android-appearance/profile-dark.png)，切换到[浅色](evidence/android-appearance/profile-light.png)后保持当前页。状态栏图标和导航按钮随背景变化。
- 将主色改为天青，切到深色再切回浅色，强制关闭应用并重启。浅色和天青均保留。切回玫瑰后再次覆盖安装局域网 APK，仍保留浅色、玫瑰、原连接和登录状态。
- 浅色下查看[随便看看](evidence/android-appearance/options-light.png)、片库筛选、搜索、收藏夹和服务器地址面板。由每日推荐进入详情，打开「加入收藏夹」，用系统返回逐级回到详情和发现页。没有提交收藏改动。
- `pnpm android:test` 共 15 项通过，包含六种主色在两种背景下的文字和主按钮对比度。开发包与局域网包均构建成功。局域网包默认连接 `https://192.168.1.2:8381/`，签名与此前的局域网包相同，已核对内置 CA。模拟器保留原开发地址，未连接生产账号，未实测实体手机或视频播放。
