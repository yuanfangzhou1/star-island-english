# AGENTS.md — 《英语冒险岛 2：失落的精灵小镇》项目级 Agent 规范

> 本文件仅作用于当前 `english-adventure-island` 项目目录，不影响本机其他项目。Antigravity 与 Codex 均可自动识别。

---

## 1. 项目概览与技术约束

- **项目名称**：《英语冒险岛 2：失落的精灵小镇》（Star Island）
- **目标用户**：小学五年级上册（人教版）学生，英语基础一般、需要强正反馈与视觉吸引力；主要游玩端为 **iPad Safari 全屏 PWA**，辅助在 Mac 浏览器调试。
- **教学内容**：完整覆盖五年级上册 **Unit 1–Unit 6 全部 85 条老师词句默写重点**（见 `js/curriculum.js` 中 `TEACHER_85`）及六维掌握度追踪（见 `js/learning_engine.js`）。
- **技术栈**：纯原生 HTML5 Canvas + CSS + Classic `<script>` JS + Web Audio + Web Speech API + LocalStorage + PWA（`manifest.json` + `sw.js`）。**零 Node / npm 构建依赖**，本机可通过 `python3 start_server.py` 预览。
- **线上部署信息**：
  - GitHub 仓库：`https://github.com/yuanfangzhou1/star-island-english`（Public，`main` 分支）
  - 线上正式地址：`https://yuanfangzhou1.github.io/star-island-english/`
  - 部署方式：GitHub Pages `Deploy from a branch`（`main` 分支 `/ (root)` + `.nojekyll`）

---

## 2. 一键发布触发流程（重点）

当用户说出类似 **「帮我更新到 iPad 上」「发布到 iPad」「推一版上线」「发新版」** 等指令时，Agent **必须自动执行以下完整发布流程**，无需用户反复说明步骤：

1. **检查改动状态**：
   - 在 `english-adventure-island` 目录下检查 `git status` 和本次改动，确保没有语法错误、调试残留或破坏性改动（如刚改动代码且尚未本地验证，先启动 `python3 start_server.py 8765 --no-open` 或检查关键逻辑，确认无报错后停止临时本地服务）。
2. **执行一键发版脚本（`release.py`）**：
   - 在 `english-adventure-island` 目录执行：
     ```bash
     python3 release.py "<简明中文更新说明>"
     ```
   - `release.py` 会自动完成：
     - 递增 `version.json` 的 `version` 与 `build`；
     - 同步更新 `index.html` 中所有 CSS/JS 的 `?v=<build>` 与 `data-build` / `data-version`；
     - 同步更新 `sw.js` 的 `CACHE_NAME = 'star-island-v<build>'`；
     - 执行 `git add -A`、`git commit` 与 `git push origin main`。
   - *(注：如沙箱阻止网络连接，将本地递增提交与 `git push origin main` 拆分，仅对推送联网步骤申请放行。)*
3. **验证线上生效**：
   - 推送完成后等待 GitHub Pages 自动构建（约 30～60 秒），通过访问 `https://yuanfangzhou1.github.io/star-island-english/version.json` 或检查仓库最新 Actions 运行结果，确认返回 **`HTTP 200`** 且 `build` 已更新为最新版本号。
4. **向用户汇报结果**：
   - 告知最新版本号（如 `v1.0.1 / Build 12`）、本次更新内容，并提醒：**孩子在 iPad 联网打开桌面《星星岛冒险》图标，点击顶部弹出的「🚀 1秒立即更新」即可完成升级（存档 100% 保留，切勿删除桌面图标）。**

---

## 3. 代码结构速查

| 文件 | 职责 |
|---|---|
| `index.html` | 入口页面、HUD 布局、对话框、模态框、版本号标记（`data-build`）与热更新横幅 |
| `css/styles.css` | 童话风 UI、iPad 触屏大按钮与响应式布局（含 `@media (pointer: coarse)`） |
| `js/curriculum.js` | 人教版五上 Unit 1–6 全部 85 条老师重点词句（`TEACHER_85`）与词汇词典 |
| `js/learning_engine.js` | 六维掌握度分析、防乱点机制、间隔复习调度与家长报告汇总 |
| `js/audio.js` | 清晰英语朗读（自动过滤 macOS 怪声语音、符号清洗、iPadOS 首次触屏解锁）与柔和音效 |
| `js/state.js` | 游戏状态、12 只精灵、商店/食谱、智能分步指引 `getSmartNextStep()` 与存档兼容加载 |
| `js/map_data.js` | 72×56 星星岛主世界地形、11 区域定义、实体配置与 A* 网格寻路 |
| `js/scenes.js` | 4 张独立可走动室内/地牢地图（小木屋、餐厅、瀑布水帘洞、星光矿洞）及室内寻路 |
| `js/renderer.js` | 原生 2× Retina Canvas 渲染器、离屏地形/名牌/NPC 缓存、动效（烟花、飞物、光柱、虹膜转场） |
| `js/minigames.js` | 孵化、厨房、做菜、植物观察盆、拼写石门、钓鱼、精灵战斗、家居装修、Unit 1–6 任务 |
| `js/ui.js` | 对话框、背包、图鉴、商店、地图、85 词词句本、10 秒玩法指南、家长中心与存档口令备份 |
| `js/main.js` | 主循环、点击寻路、场景切换、精灵技能反馈、`version.json` 自动更新检测 |
| `version.json` / `sw.js` / `manifest.json` | 版本元数据、联网优先离线兜底 Service Worker、iPad PWA 图标与桌面配置 |
| `release.py` / `start_server.py` | 一键自动发版脚本 / 本机 Mac 预览服务器 |

---

## 4. 开发红线（必须严格遵守）

1. **绝不破坏孩子现有存档**：
   - **禁止修改** `js/state.js` 中的 `SAVE_KEY = 'star_island_save_v2'`；
   - 任何新增的状态字段（尤其是 `flags`、`inventory`、`restaurant` 下的新键），都必须在 `state.js` 的 `load()` 中通过浅拷贝合并默认结构（`Object.assign({}, base.xxx, parsed.game.xxx || {})`），并在读取处做好空值兜底，确保旧存档无缝升级。
2. **禁止添加 `.github/workflows/*.yml`**：
   - 当前本地 HTTPS GitHub Token 不含 `workflow` 权限，添加 Actions 工作流会导致 `git push` 被拒；GitHub Pages 已配置 `main` 分支根目录直连自动部署，保持 `.nojekyll` 即可。
3. **保持 60fps 流畅与 2× Retina 清晰度**：
   - **禁止**在 60fps 全屏 `<canvas>` 上方使用 `backdrop-filter: blur(...)`；
   - **禁止**在主渲染循环中频繁使用 `shadowBlur` 或未缓存的彩色 Emoji `fillText` / `measureText`；新增贴图或名牌需复用 2× 离屏缓存机制。
4. **保持英语发音纯净与 iPad 触屏友好**：
   - 严禁移除 `audio.js` 中的 macOS 怪声语音黑名单和标点符号清洗；背景音乐默认保持关闭，避免干扰听读；
   - 保持 `index.html` 中 PNG 格式的 `apple-touch-icon`（`icon-180.png`），因为 iPadOS Safari 不支持 SVG 桌面图标；
   - 操作保持直观低门槛，不堆砌复杂菜单；每步任务都要有清晰的视觉反馈和指引。
