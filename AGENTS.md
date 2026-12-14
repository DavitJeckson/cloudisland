# 云朵英语岛 · Codex 接手说明

本目录是独立项目根目录。先阅读 `README.md` 和 `docs/DEVELOPMENT.md`，再按当前任务打开相关模块。修改前运行 `npm test` 建立基线。源码是 `src/`，资源是 `assets/`。避免把内嵌 Base64 的整页 HTML 当作源码读入上下文。

## 产品约定

- 面向非英语母语小学生，电脑屏幕优先，中文引导，基础英语听说和认读。新练习尽量让孩子说的话改变场景或道具，同时保留鼠标、键盘和无麦克风练习路径。
- 默认可用静态单文件启动。在线模型是可选功能。发生语音权限拒绝、无网络或服务超时时，学生仍应能完成本课。
- 保持既有存档可读。学生进度在 IndexedDB，Key、聊天内容和录音不写入存档或导出文件。使用虚构角色名。调用付费接口前由使用者自行配置。
- 修改素材请先在 `docs/catalog.html` 对照文件名。原始 PNG 在 `assets/masters/`，游戏使用 `assets/art/` 中的 WebP。

## 任务入口

| 改动 | 先看 |
| --- | --- |
| 课程、剧情、词汇和题目 | `src/js/lessons.js`、`src/js/games.js` |
| 地图、收藏、星星和存档 | `src/js/main.js`、`src/js/settings.js` |
| 角色移动、碰撞、拖放和粒子 | `src/js/stage.js` |
| 特定台词对应的动作和道具 | `src/js/direction.js`、`src/styles/cues.css` |
| 陪练和模型回复 | `src/js/chat.js`、`src/js/bailian.js` |
| 录音、朗读、语音判断和音乐 | `src/js/media.js` |
| 百炼地域、模型 ID 和本机转发 | `src/js/bailian.js`、`play/start_game.py`、`tests/bailian.cjs`、`tests/relay_test.py` |
| 调整打包顺序、添加模块 | `scripts/build.cjs` |

## 开发与验收

1. `npm run dev` 启动本地预览，刷新页面重新构建。代码按顺序拼成同一段经典脚本，新增模块需加入构建清单，避免顶层重名。`settings.js` 末尾调用 `init()`。
2. 修改课程后运行 `npm run assets:check`。若调整台词或原图，请同步音频、游戏图和素材索引。不要直接编辑自动生成的 HTML。
3. 运行 `npm test`。改过本机启动器时，另跑 `python3 -B tests/relay_test.py`。`npm run verify:baseline` 检查原始版本指纹，正常改版后会不同，不要为通过这项检查而改掉原始指纹。
4. 涉及界面时在 1366×768 和 1920×1080 检查角色、气泡、长句和按钮。实测一次答错重试、跟读跳转、切回地图、刷新续学。注意关闭弹窗和切换场景时清理定时器、音频、麦克风和异步回调。
5. 向用户说明改动、测试和未实测的部分。涉及模型的单元测试使用模拟数据，不发送真实录音或 Key。

## 需要留意

当前有六课和固定索引。新增关卡或调整进度节点前，重点检查 `edges`、`TOTAL`、`sel` 条件、素材编号、地图锚点、结算与导入验证，并设计旧存档迁移。仅在 `lessons` 末尾追加一项还不够。
