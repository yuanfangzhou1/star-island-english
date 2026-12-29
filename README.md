# 🎮 英语冒险岛 2：失落的精灵小镇 (Star Island)

面向**人教版小学英语五年级上册（全册 6 单元 85 条老师重点词句）**打造的 2D 开放岛屿冒险＋4 大独立室内/地牢探索＋精灵养成＋农场与餐厅经营游戏。离线可玩、无广告、自动存档，同时完美适配 **Mac** 与 **iPad 全屏桌面 App（PWA）**。

---

## 📱 发布到 GitHub Pages 并在 iPad 上安装游玩

### 第 1 步：把仓库推到你的 GitHub（仅需一次）
1. 在 GitHub 上新建一个**公开（Public）**空仓库，例如命名为 `star-island-english`（不要勾选 README / .gitignore）。
2. 在本目录下绑定远程地址并推送（或者直接把仓库 HTTPS 地址发给 Antigravity 帮你执行）：
   ```bash
   cd english-adventure-island
   git remote add origin https://github.com/<你的用户名>/star-island-english.git
   git push -u origin main
   ```
3. 打开 GitHub 仓库的 **Settings → Pages → Build and deployment → Source**，选择 **Deploy from a branch**，分支选 **`main`**、目录选 **`/ (root)`**，点 **Save**！
4. 约 30 秒后即可获得专属 HTTPS 网址：
   `https://yuanfangzhou1.github.io/star-island-english/`

### 第 2 步：在孩子的 iPad 上变成桌面 App（仅需一次）
1. 在 iPad 上打开 **Safari 浏览器**，输入上面的 `https://...github.io/...` 网址。
2. 点击右上角 **「分享」按钮** → 选择 **「添加到主屏幕」** → 点「添加」。
3. iPad 桌面会出现带星星岛与星光小猫的 **《星星岛冒险》** 图标！点开就是无地址栏全屏游戏，且支持**离线缓存**（外出没网也能玩）。

### 第 3 步：以后在 Antigravity 持续优化并自动更新到 iPad
以后你在 Mac 的 Antigravity 里改完代码，只要执行（或让 Antigravity 帮你执行）：
```bash
python3 release.py "本次更新说明"
```
脚本会自动递增版本号、刷新缓存标签并推送到 GitHub Pages；约 30 秒后，孩子在 iPad 联网打开《星星岛冒险》时，顶部会自动弹出 **「✨ 发现新版本 · 🚀 1秒立即更新」**，点一下即升级完成，**游戏存档与 85 条英语学习记录 100% 保留**！

---

## 💻 Mac 本机直接玩
- 双击 `开始游戏.command`，自动启动本地服务器并打开浏览器；
- 或运行 `python3 start_server.py`。
