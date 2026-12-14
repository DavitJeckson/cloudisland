# 云朵英语岛 · 一年级英语动画课堂

全年 12 个单元在一张可以自由选课的岛屿地图上。点一栋建筑，跟本单元的动物老师和小太阳 Sunny 走进课堂。36 段情景动画穿插 100 个互动任务，完成一段得一颗星。游戏用原生 HTML、CSS 和 JavaScript 编写，存档保存在浏览器 IndexedDB。默认无需外部模型或账号。

## 直接试玩

用桌面浏览器打开项目根目录的 [index.html](index.html)。请将 `dist/` 与 `index.html` 放在同一目录。课程、插画、示范音和音乐均可离线使用。麦克风、系统语音、浏览器识别与联网请求受设备和浏览器权限影响。

- [一年级课程对照表](docs/GRADE-ONE.md) 可查上下册的学习目标、练习和存档规则。
- [原画与提示词](docs/ART-PROMPTS.md) 记录了新地图、老师、主角、场景和道具的制作来源。
- [素材索引](docs/catalog.html) 可离线查图和试听。保持文件夹相对位置不变。
- [玩家使用说明](play/使用说明.txt) 包含操作、百炼配置和存档迁移方法。
- [开发说明](docs/DEVELOPMENT.md) 介绍课程格式、动画、存档、语音和资源工具。
- [Codex 接手说明](AGENTS.md) 提供模块入口、改动建议和验收方法。

## 岛上的小故事

看看 Sunny 和橘猫分别走过哪座桥。橘猫靠近第 6 课的小屋时，小猴荡得更高。兔子路过第 8 课的粉色小屋，主人会开门迎客。小鸭走近第 11 课的宠物店，小狗就会探出头来。再找找第 10 课藏在奶酪后的小鼠，看看第 12 课蛋糕上的毛毛虫会变成什么。

## 在岛上听歌

进入地图后音乐自动播放。如果浏览器限制有声自动播放，点击地图或按键后会重试。地图上不显示播放器。原有的静音和音乐偏好会保留，单独关闭音乐可到「设置 → 声音与练习」。

四首原创音乐按下表循环播放。两首英语儿歌使用合成歌声。点读、打开学习册、进入课堂或切到其他标签页时，音乐会暂停。回到地图后接着播放。

| 曲目 | 可以跟着做什么 |
| --- | --- |
| [一起跳 · Jump With Me](assets/music/jump.mp3) | 边数数边拍手、踏脚，学小动物跳跃 |
| [小帆船 · Paper Sails](assets/music/sails.mp3) | 跟着三拍子的纯音乐轻轻摇摆 |
| [彩色风筝 · My Red Kite](assets/music/colors.mp3) | 跟唱颜色词，再回答 “What do you like?” |
| [海岛集市 · Market Day](assets/music/market.mp3) | 听木琴与簧管的纯音乐，跟着节拍拍手 |

## 从源码运行

在解压后的 `CloudIsland` 根目录执行。需要 Node.js 18 或更高版本，建议 Node.js 22 或 24。没有第三方 npm 依赖，无需运行 `npm install`。

```sh
npm test
npm run dev
```

访问 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)。每次刷新都会从源码重新构建，终端按 Ctrl+C 停止。预览服务仅读取并返回本机游戏页面，不提供模型转发。若端口被占用，可在环境变量 `PORT` 中指定其他端口。

| 工作 | 命令 | 结果 |
| --- | --- | --- |
| 构建 | `npm run build` | 生成根目录 `index.html` 和配套的 `dist/` 目录 |
| 游戏与资源回归 | `npm test` | 重新构建，跑完两轮全年任务与动画讲解，检查对话、模型请求、资源和预览路由 |
| 浏览器离线回归（可选） | `python -B tests/classroom_browser.py` | 构建后用 Python Playwright 与本机 Chrome 检查真实音频播放、两种屏幕尺寸、答错重试和刷新续学 |
| 比对原版 | `npm run verify:baseline` | 只用于核对历史 v2 单文件版本的原始 SHA-256 |
| 本机转发测试 | `python3 -B tests/relay_test.py` | 用模拟响应测试地域、路径、模型和鉴权限制 |
| 检查示范音 | `npm run assets:check` | 对照课程台词和音频索引 |
| 更新素材页 | `npm run assets:catalog` | 重建 `docs/catalog.html` |

Windows 也可使用 `py -3 -B tests/relay_test.py`。若只有 Node.js，可直接运行 `node scripts/build.cjs` 和 `node scripts/dev.cjs`。

## 静态发布

只需一起发布以下文件和目录，保留相对位置。入口可以放在站点根目录或子目录。无需部署源码、原始大图、测试和本机启动器。

```text
index.html
dist/
  game.js
  game.css
  art/       游戏图
  audio/     课堂语音
  music/     地图音乐
```

构建会从 `src/template.html` 生成根目录入口。`dist/` 随源码提交。GitHub Pages 可从 `main` 分支的根目录发布。修改源码后运行 `npm test`，将更新的 `index.html` 和 `dist/` 一并提交。

## 百炼与隐私

- 右上角「百炼 AI」接受一个按量付费 API Key。默认北京，也支持新加坡。对话、语音识别、语音合成分别使用 `qwen3.5-flash`、`qwen3-asr-flash` 和 `qwen3-tts-flash`。
- 家长启用后，相关文本和录音会发往所选服务，调用和可选检测可能产生费用。Key 只在当前页面使用，刷新后清除。请勿把真实 Key 放入仓库、截图、测试、压缩包或聊天消息。
- 浏览器直接请求受限时，构建后用 `python3 play/start_game.py`，Windows 可双击 `play/Start-Windows.cmd`。需要 Python 3.9+，仅用标准库。启动器默认从 `127.0.0.1:18539` 起寻找空闲端口，打开带本机转发功能的页面。
- 不同网址、端口和本地文件的进度可能互相独立。更换入口前到「设置 → 学习记录」导出进度，再到新入口导入。个人存档不在源码包内。

## 验证范围

原版指纹保留用于对照历史构建。全年地图版的输出指纹会不同。测试使用模拟 DOM、语音识别文本及网络响应，未用真实百炼 Key 进行付费测试。真人语音、设备权限、模型可用性和动画观感仍需在目标电脑验收。
