# 全年地图与动画课堂

## 从地图进入课程

项目使用原生 HTML、CSS 和 JavaScript。`scripts/build.cjs` 将模块按清单拼接成一段经典脚本，最后由 `settings.js` 调用 `init()`。通过 `npm test` 从 `src/template.html` 生成 `dist/index.html`，同时更新 `dist/game.js`、`dist/game.css` 和 `dist/` 下的媒体文件。页面使用相对路径，可直接打开或在子目录部署。只修改源码。

- `curriculum.js` 定义 12 个单元，原顺序及 ID 保持不变，详见[课程对照表](GRADE-ONE.md)。`data.unit` 和 `sel` 现在都使用全年索引 0–11。地图和学习册显示 1–12。
- `island.js` 的 `hosts` 按单元给出老师中英文名和地图百分比坐标。地图复用同一幅世界画，选课仅更新地标状态和下方面板。每个单元用各自的 `guideN`、`siteN` 进入动画、练习和对话屋。
- `startIsland()` 将海面、水花、河流和蒸汽绘制在 1672 × 941 的透明 Canvas 上。`seaBands` 标出海面能容纳波浪的区域，`drawBreakers()` 叠加三排近岸浪花，河水在两座桥面处分段。云、帆船、热气球和光照由 `scene.css` 控制。更换地图需对照新图检查水路、灯光及 12 个点击区域。
- `wildlife.js` 的 `footpath()` 以脚底位置为锚点，将道路坐标插值后按距离取样。`islandWalk()` 根据角色行进距离选择步态，小鸭共用路线并保持间距。`islandFish()` 以 42 秒为一轮，在四处安排跳跃、落水和涟漪。所有动作与海浪共用地图动画帧。开启减少动态效果时只绘制静止的居民。
- `houses.js` 的 `islandHouses()` 在进入地图时加载现有课程道具，返回每帧使用的绘制函数。第 2、4 至 12 单元依次展示翻书、气球升降、玩具飞机起飞、小猴荡秋千、家人在窗前露面、开门迎客、整理书包、奶酪后找小鼠、小狗探头和毛毛虫变蝴蝶。第 1、3 单元继续使用原有灯光和时钟。
- 地图每帧调用一次 `walkerPoses()`。房屋读取同一帧橘猫、兔子和领头鸭的位置，再由 `islandWalk()` 把角色画在建筑前。车轮、门扇、奶酪和宠物窝使用底图的局部遮挡，更换地图时需用相同坐标系重新对齐。减少动态效果时只绘制静止画面。离线浏览器测试会核对各建筑区域在多个时间点的像素变化，并分别比较角色靠近和远离时的反应。
- `radio.js` 管理主地图的单个音乐播放器。进入地图时自动播放，浏览器限制自动播放时由地图点击或按键重试。地图隐藏、弹窗打开、点读中、禁用音乐或静音时不播放。点读由 `media.js` 的 `mapReading` 标记。离开地图时暂停并保留播放位置。曲终自动换曲，刷新后从第一首开始，音乐开关随本机存档保留。
- 第 3 单元钟楼的 SVG 表盘覆盖原图的固定指针。`syncTowerClock()` 每秒读取电脑本地时间，切回页面时立即校时。减少动态效果时仍可读时。离开地图时 `stopIsland()` 停止动画帧和校时定时器。
- `main.js` 的 `act()` 分派按钮操作。选中建筑后再点一次或按底部按钮，调用 `beginSchool()`。从第 6 单元结算可以直接进入第 7 单元。

## 动画和任务

每单元三个 `parts`，每段有中文 `note`、词卡 `words`、示范 `lines` 和 `games`。`curriculum.js` 把游戏展平为 `steps`。`school.js` 按当前进度取题。问题 `ask`、示范 `line` 和可选回答 `choices` 引用本段的示范序号。听音接力的 `order` 引用本段词卡序号。

`teacher.js` 用全屏对话框展示场景，暂停背后的题目。中文旁白、仔细听、跟着读、结束对应 `phase` 0–3。自动播放依靠音频完成事件推进，第二遍加长停顿。默认用内置音频。关闭声音、暂停或音频播放失败时可逐句手动完成。台词本可单句点读。回看在原题上打开，关闭后保留未完成的连线和答案。首次看完点「开始闯关」才写入 `taught`。

`direction.js` 里的 `guideCue` 和 `introLines` 决定中文旁白开始、约三分之一和三分之二处的道具和动作，切换由 `media.js` 的播放进度驱动。`playMoment()` 为每一条词句返回说话人、Sunny 姿态和舞台道具，`cinema.css` 控制它们的动作。调整词句顺序时同步核对这两套序号。书和书包的四种位置由课堂和方位练习共用。系统开启减少动态效果时保留静态画面和声音。

`schoolWin()` 每题保存进度，每段最后一次跟读点亮一星。语音、回听及手动练习见 `media.js`。对话屋用 `chat.js` 的 `chatLine()` 选出当前课程的本地问题和回答。模型可选，服务错误时转回本地。模型输出为英文、中文和两条建议的四元素数组。

## 存档

数据库为 `CloudIslandClub`，版本 1，仓库 `player`，记录键 `v1`。按 `year[id]` 保存 `pos`、已解锁段号 `taught`、历史最好星数 `stars` 和完成次数 `finished`。增删或调整任务顺序时需迁移对应单元的进度。

`main.js` 的 `migrate()` 按旧的 `book * 6 + unit` 把分册选中项换为全年索引，并移除册别字段，避免下次加载重复偏移。原六课模式已移除，旧本机记录保留，原六课的星星不计入全年。导出格式仍为 `CloudIsland-v1`，只导出 `year`。导入时 `readProgress()` 检查 12 个单元和字段范围，遇到只有旧六课的导出文件会保留现有进度。密钥、对话和录音不写入存档。

## 素材制作

先打开[素材索引](catalog.html) 查文件名。[原画和提示词](ART-PROMPTS.md)列出了原始 PNG 和对应的游戏图。普通构建使用 `scripts/course.cjs` 的清单，将当前课程使用的 113 幅 WebP、345 条语音和 4 首音乐分别复制到 `dist/art/`、`dist/audio/`、`dist/music/`。`img`、`speechFiles`、`islandSongs` 保存相对于 dist 内入口的资源路径。

| 素材 | 用途 |
| --- | --- |
| `atlas`、`logo` | 全年地图和标题 |
| `stroll` | 756 × 756 的透明图，共 4 行 4 列，单帧 189 × 189 |
| `guide0` 至 `guide11` | 每位老师独立透明图 |
| `site0` 至 `site11` | 每单元独立场景 |
| `sun0` 至 `sun5` | Sunny 的待机、招手、回答、指物、阅读和庆祝 |
| `piece0` 至 `piece79` | 依照 `direction.js` 的 `propsByName` 排列 |

如修改原稿，安装带 libwebp 的 FFmpeg，运行 `npm run assets:art`。脚本按透明分隔线拆分人物和道具，切分背景，写到 `work/year-art/`。核对边缘后复制 WebP 到 `assets/art/`。历史参考图和音频编号仍留在素材目录。

### 制作地图音乐

[曲目表](../assets/music/playlist.json) 保存播放顺序、标题、节拍与英文歌词。构建直接使用同目录的 MP3。以下步骤仅在重新制作音乐时需要。

1. 在有美式英语 SAPI 语音的 Windows 上运行 `./scripts/sing.ps1`，将歌词拆成单词，在 `work/syllables/` 生成 WAV。
2. 安装 FFmpeg、Python 3.10 或更高版本及 numpy、scipy、praat-parselmouth。用 `python -B scripts/music.py` 渲染四首曲目，或在命令后加 `jump.mp3` 只渲染《一起跳》。脚本合成乐器，并依照旋律调整每个单词的音高和长度。改变歌词时须同步核对音符与单词的数量。
3. 试听 `work/music/` 里的混音，确认后复制 MP3 到 `assets/music/`，再运行 `npm run assets:catalog` 和 `npm test`。离线浏览器测试 `python -B tests/classroom_browser.py` 会检查自动播放、浏览器拦截后的重试、曲终轮播、静音、刷新和点读时暂停。

### 添加示范音或旁白

1. 修改课程或对话后，运行 `npm run assets:check` 查看尚未收录的台词。模型即兴回复不在检查范围内。
2. 在 `assets/audio/prompts.json` 末尾追加新句子。保留原有拼写、标点和顺序，数组下标对应 MP3 文件名。原版占 0 至 278，一年级和阶段讲解占 279 至 600，老师英文自我介绍占 601 至 612。
3. 可录制同名 MP3。Windows 本地 SAPI 与 FFmpeg 可通过 PowerShell 7 的 `.\scripts\voices.ps1 -Ids 279,280` 合成中英文。英文也可用启用 Flite 的 FFmpeg 运行 `npm run assets:audio -- 601`。省略编号会重做全部英文。读音替换见 `pronunciations.json`。
4. 试听 `work/audio/` 的结果，确认后复制到 `assets/audio/`，重跑 `npm run assets:check`、`npm run assets:catalog` 和 `npm test`。

## 模型和验证

`bailian.js` 负责地域、模型、请求、WAV 转码、语音合成结果和检测按钮。`play/start_game.py` 是可选的本机转发服务，从 dist 目录读取页面并按限定路径提供 `dist/` 的资源。百炼识别检测需要通过 HTTP 读取课程音频样例。模型请求使用固定域名、路径和模型白名单，仅供本机使用。更换模型时同时核对前端和转发白名单、消息格式、返回值、声音 ID 与测试。联调使用虚构语句，避免采集真实儿童的声音和个人信息。

`tests/game.cjs` 和 `tests/school.cjs` 模拟两轮全年课程，覆盖两遍示范、旁白动作、九种游戏、回看、继续学习、导入和对话。`tests/bailian.cjs` 使用虚构凭据和模拟响应。`tests/resources.cjs` 检查教材内容、图像、语音和预览入口。`tests/relay_test.py` 使用模拟数据。

在 1366 × 768 和 1920 × 1080 的浏览器中检查地图、动画、长句和按钮。重点查看第 2 单元开合书、第 4 单元气球颜色、第 9 单元书包方位和第 12 单元毛毛虫吃午餐。答错后重试，完成一条连线后回看讲解并返回，走一次自主跟读，回地图刷新确认续学。
