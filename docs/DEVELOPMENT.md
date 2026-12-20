# 全年地图与动画课堂

## 从地图进入课程

项目使用原生 HTML、CSS 和 JavaScript。`scripts/build.cjs` 将模块按清单拼接成一段经典脚本，最后由 `settings.js` 调用 `init()`。通过 `npm test` 从 `src/template.html` 生成 `dist/index.html`，同时更新 `dist/game.js`、`dist/game.css` 和 `dist/` 下的媒体文件。页面使用相对路径，可直接打开或在子目录部署。只修改源码。

- `src/curriculum/` 定义 12 个单元和 4 次独立的阶段复习，详见[课程对照表](GRADE-ONE.md)。`data.unit` 和 `sel` 使用全年索引 0–11，地图地标连续编号 1–12，课程详情和学习册按上下册各显示 U1–U6。
- `island.js` 的 `hosts` 按单元给出老师中英文名和地图百分比坐标。地图复用同一幅世界画，选课仅更新地标状态和下方面板。每个单元用各自的 `guideN`、`siteN` 进入动画、练习和「问老师」。
- `startIsland()` 将海面、水花、河流和蒸汽绘制在 1672 × 941 的透明 Canvas 上。`seaBands` 标出海面能容纳波浪的区域，`drawBreakers()` 叠加三排近岸浪花，河水在两座桥面处分段。云、帆船、热气球和光照由 `scene.css` 控制。触控设备或 CPU 逻辑核心数不超过 4 时，绘制间隔从 32 毫秒调到 63 毫秒，并减少涟漪和浪花。更换地图需对照新图检查水路、灯光及 12 个点击区域。
- `wildlife.js` 的 `footpath()` 以脚底位置为锚点，将道路坐标插值后按距离取样。`islandWalk()` 根据角色行进距离选择步态，小鸭共用路线并保持间距。`islandFish()` 以 42 秒为一轮，在四处安排跳跃、落水和涟漪。所有动作与海浪共用地图动画帧。开启减少动态效果时只绘制静止的居民。
- `houses.js` 的 `islandHouses()` 在进入地图时加载现有课程道具，返回每帧使用的绘制函数。第 2、4 至 12 单元依次展示翻书、气球升降、玩具飞机起飞、小猴荡秋千、家人在窗前露面、开门迎客、整理书包、奶酪后找小鼠、小狗探头和毛毛虫变蝴蝶。第 1、3 单元继续使用原有灯光和时钟。
- 地图每帧调用一次 `walkerPoses()`。房屋读取同一帧橘猫、兔子和领头鸭的位置，再由 `islandWalk()` 把角色画在建筑前。车轮、门扇、奶酪和宠物窝使用底图的局部遮挡，更换地图时需用相同坐标系重新对齐。减少动态效果时只绘制静止画面。离线浏览器测试会核对各建筑区域在多个时间点的像素变化，并分别比较角色靠近和远离时的反应。
- `radio.js` 管理地图、愿望树和休息时共用的播放器。每轮打乱曲目，换轮避开上一首。地图的「声音与练习」面板实时预览音量，保存时写入 `musicVolume`（0 到 100，默认 75）。点读、进入课堂、其他设置页和页面隐藏时暂停。休息提示结束后接着播放，音乐和声音开关仍生效。
- `limits.js` 使用设备本地日期和绝对休息截止时间。独立键 `CloudIsland.time.v1` 优先同步写入 localStorage，不可用时回退到 IndexedDB 的 player 存储区。迁移只带走连续看屏幕和每日学习的时长设置，当日用量、加时和休息状态保留在目标设备。锁定使用单独的模态窗口，保留背后的课堂与讲解位置。`python -B tests/time_and_audio.py` 用离线 Chrome 验证计时边界、家长验证、刷新、语音和答题间隔。
- 第 3 单元钟楼的 SVG 表盘覆盖原图的固定指针。`syncTowerClock()` 每秒读取电脑本地时间，切回页面时立即校时。减少动态效果时仍可读时。离开地图时 `stopIsland()` 停止动画帧和校时定时器。
- `main.js` 的 `act()` 分派按钮操作。选中建筑后再点一次或按底部按钮，调用 `beginSchool()`。从地图的「复习」或上下册 U3、U6 结算页都能进入独立复习。

## 课程数据和构建

每个单元在 `src/curriculum/册-单元.json` 中维护，阶段复习为 `revision-1.json` 至 `revision-4.json`。每个单元有四小节，每次复习有一小节。按下面的顺序修改课程。

1. 在 `words` 中按 ID 写英文、释义和图标，在 `lines` 中按 ID 写英文、中文和演示动作或道具。修改顺序时保持已有 ID 稳定。
2. 在 `stages` 中设置小节标题、中文讲解 `note` 和有序的词句 ID。为 `games` 引用相应的词句。情境题的 `clue` 用于显示，`voice` 用于中文语音。单元挑战可引用整个单元的句子。
3. `chat` 的 `start`、`first`、`second` 各有老师台词、中文意思和两条英文建议。`extra` 收录学习册的拓展试听。阶段复习独立计分，复习时沿用所在单元的老师。
4. `scripts/compile.cjs` 校验引用、道具编号、配对选项、题目答案和拼句长度，在构建时把 ID 转为游戏运行时使用的索引。`scripts/course.cjs` 收集旁白、备选句、词块和对话等语音。构建脚本把课程数据写入 `dist/game.js`，本地打开时无需额外请求 JSON。

## 动画和任务

`curriculum.js` 将小节和关卡组合成 `steps`。`school.js` 展示 12 种玩法，处理回看、重试和结算。情境题可单独试听选项，选错的题在本轮末尾再练一次。单元挑战记录正确答案所在小节，回看时直接打开。拼句小火车按词块发音，按整句录音的播放比例估算高亮位置。听音接力先播两词，选完再播剩余两至三词，重听从未选的词开始。听音寻宝逐词播报。连线、认词、接力、寻宝、打地鼠和拼句在同一目标连续错两次后提示正确卡片。

`school.js` 的 `praise` 统一处理鼓励与答题复述。情境题和单元挑战在当前题依次播放鼓励、情境、过渡词、英文答案。播放结束并短暂停顿后再切题。离线浏览器测试 `python -B tests/feedback_transfer.py` 检查音频事件、题号、导入导出及旧版兼容。

`teacher.js` 在全屏弹窗播放讲解，暂停背后的题目。中文旁白、仔细听、跟着读、去闯关对应 `phase` 0–3。音频播完自动推进，第二遍加长停顿。可跳过、切换阶段或逐句操作。回看时保留当前题目和已选答案。`direction.js` 根据课程中的演示信息安排说话人、Sunny 姿态和舞台道具。旁白取首句、中间句和末句演示。改变词句时需核对图像、数量和方位。

`songs.js` 使用 Web Audio 合成旋律和鼓点，拍点前后 155 毫秒内点击拍手会触发鼓励和动作，按示范音播放进度估算词语高亮时机。静音或无法自动播放时可手动逐句练习。`media.js` 负责语音、回听、录音和识别。长句匹配允许遗漏部分虚词，主要词语、数字和否定词仍需正确。识别只用于练习。`chat.js` 的「问老师」从地图、讲解和练习进入。课堂暂存在内存中，返回时还原题目与讲解位置。模型接收本次会话最近 12 轮完整问答、当前问题、课程内容、已完成小节的部分例句和词汇、重试与提示使用情况。开场问题和两条选答使用当前单元的本地角色配音。首轮提示带入开场问题，未获回答的问题不进入后续请求。模型应返回 `{"en":"短英语","zh":"中文回答","replies":["选答一","选答二"]}`。回复选项独立校验，缺失或不安全时由本地补齐。「重新开始」与重新进入页面都会开始新会话，保留已有的家长记录。

百炼和 DeepSeek 预设启用 JSON 对象输出，检测与聊天共用解析器。兼容旧数组、分行双语和纯中文回答，朗读前检查内容和长度。未配置模型时使用本地分支。在线问答遇到空回复、截断、格式异常或 HTTP 502/503/504 时最多重试一次，两次共用 22 秒超时。鉴权失败、限流、内容拦截或主动取消不重试。失败时保留原问题供编辑重发，不向模型历史补入本地答案。

## 存档

`practice.js` 按第一个未完成单元计算解锁边界，不额外保存解锁编号。阶段复习只在对应三个单元完成后开放。家长在「学习记录」修改 `unitLock` 和 `autoReport`。默认均开启。旧版没有这两个字段时也使用默认值。

`reports.js` 把每单元累计观察及上一次生成的解读存入 `player` 的 `learning` 字段，独立于可导出的 `year`。不要把录音、ASR 原文、自由输入或对话原文写入这里。误选只用题库选项，口语只存目标句及匹配分类。阶段复习、地图聊天不归入单元。导入时终止旧报告请求，使用新版备份中的统计与报告。旧版文件缺少统计，确认后会清空。报告生成复用语言模型接口，用独立的超时控制器，按单元关联结果。家长报告只在家长验证后渲染。

数据库为 `CloudIslandClub`，版本 3，进度仓库 `player`，记录键 `v1`。`transfer.js` 使用 `CloudIsland-v2` 白名单格式迁移进度、已保存的偏好、接口参数、时间上限和学习报告，兼容 `CloudIsland-v1` 进度文件。密钥、对话原文和录音不导出。`credentials.js` 在独立的 `credentials` 仓库中按服务保存加密后的 Key 和不可导出的 CryptoKey。自定义 Key 只对原地址恢复。同源脚本仍能使用这些凭据，勿在不可信设备上保存。`history.js` 将「问老师」的每条文字单独写入 `teacherMessages`，按会话编号建立索引。升级时保留 `player`。记录不参与进度导入导出，不用于新会话的模型上下文。查看接口配置、学习记录和对话记录需先经过家长确认。

`practice.js` 按单元或复习 ID 管理进度。每条新版记录标记 `v: 2`。`counts` 保存各小节通过的关数，`pos` 为总和，`focus` 指向当前小节。`seen` 按位记录已完成的讲解，保留旧存档的已学标记。第一次播放必须走完旁白与两遍示范，进入阶段 3 时写入该位并清空对应的 `marks`。中途离开时从当前句重播。静音或音频故障时字幕按时长自动推进。`stars` 取历史最高值，`finished` 为通关次数。`school.js` 的 `stickerPieces` 按 12 个单元、每单元 4 小节映射道具。贴纸簿用 `donePart` 判断是否解锁，不另存状态。每完成一小节获得贴纸，累计完成 1、2、4 节分别点亮一颗星。阶段复习用通关记录显示奖章，不占全岛 36 颗星。

`main.js` 的 `migrate()` 兼容旧分册索引。`readProgress()` 校验进度范围和总数，按旧版任务量折算小节进度，保留历史星星和完成次数。只包含原六课记录的文件不会覆盖全年进度。调整关卡数量或小节顺序时仍需考虑旧记录的位置迁移。

## 素材制作

先打开[素材索引](catalog.html) 查文件名。[原画和提示词](ART-PROMPTS.md)列出了原始 PNG 和对应的游戏图。普通构建使用 `scripts/course.cjs` 的清单，将当前课程使用的 173 幅 WebP、1,035 段角色语音（847 条不同文本）和 12 首儿歌（每首含 Ogg 和 MP3 两个版本）分别复制到 `dist/art/`、`dist/audio/`、`dist/music/`。`img`、`actorFiles`、`speechFiles`、`islandSongs` 保存相对于 dist 内入口的资源路径。

更新 `assets/art/piece*.webp` 后，用安装了 FFmpeg 的环境运行 `node scripts/card-sheet.cjs`。它按道具编号打包 12 × 12 格的备用图集 `assets/art/cards.webp`。贴纸和词卡的单独图片加载失败时，`restoreCard` 按同一编号取图。

| 素材 | 用途 |
| --- | --- |
| `atlas`、`logo` | 全年地图和标题 |
| `stroll` | 756 × 756 的透明图，共 4 行 4 列，单帧 189 × 189 |
| `guide0` 至 `guide11` | 每位老师独立透明图 |
| `site0` 至 `site11` | 每单元独立场景 |
| `sun0` 至 `sun5` | Sunny 的待机、招手、回答、指物、阅读和庆祝 |
| `piece0` 至 `piece136` | 依照 `direction.js` 的 `propsByName` 排列 |

如修改原稿，安装带 libwebp 的 FFmpeg，运行 `npm run assets:art`。脚本按透明分隔线拆分人物和道具，切分背景，写到 `work/year-art/`。核对边缘后复制 WebP 到 `assets/art/`。历史参考图和音频编号仍留在素材目录。

### 制作地图音乐

[曲目表](../assets/music/playlist.json) 按单元顺序列出 12 首儿歌。每首的 `file` 为 Ogg/Opus 原版，`fallback` 为同名 MP3。两版均存放在 `assets/music/` 并随构建复制到 `dist/music/`。播放器根据浏览器的解码能力选择一个版本。

1. 替换某一首时，按原文件名更新 Ogg 原版和 MP3 备用版。可用 FFmpeg 转码，例如 `ffmpeg -i assets/music/u01-hello.ogg -c:a libmp3lame -b:a 128k assets/music/u01-hello.mp3`。如需改名，同步更新曲目表并移除旧发布文件。
2. 运行 `npm run assets:catalog` 和 `npm test` 更新素材索引、构建并检查发布资源。用 `python -B tests/relay_test.py` 检查启动器的音频路由。离线浏览器测试 `python -B tests/classroom_browser.py` 检查自动播放、曲终轮播、静音、刷新和点读暂停。

旧版合成音乐的乐谱保留在 `scripts/legacy-music.json`，仅供 `scripts/sing.ps1` 和 `scripts/music.py` 重制旧曲时使用，不参与当前构建。

### 制作课程角色语音

玩法和休息提示按 `assets/audio/tips.json` 的顺序对应 `数字-Guide.mp3`。14 条中文旁白使用百炼 `qwen3-tts-flash` 的 Cherry 音色，单声道 24 kHz，经 `qwen3-asr-flash` 回听核对。新增时在末尾追加，修改顺序时同步调整文件名。播放次数保存在本机进度的 `tutorials`，按类型统计，单元挑战独立计数。

在安装了 Python、requests 和 FFmpeg 的环境中执行 `python -B scripts/guide_speech.py sample` 生成打地鼠样音，`generate` 生成其余提示并转写。两项操作使用北京地域百炼 Key，可能计费。脚本从环境变量 `DASHSCOPE_API_KEY` 或终端隐藏输入读取密钥。音频与转写缓存位于 `work/guide-speech/`。试听确认后执行 `python -B scripts/guide_speech.py install`，仅在全部通过核对后覆盖提示音。最后运行 `npm run assets:catalog`、`npm run assets:check` 和 `npm test`。

游戏使用百炼 `qwen-audio-3.1-tts-plus` 预先合成的本地 MP3。地图音乐、麦克风回放和在线即兴对话仍走各自的播放流程。默认优先播放课程音频，开通在线对话后也不会逐句重新请求已有示范。

- 情境挑战与单元挑战中的“可以说”是角色台词，由本单元老师朗读，阶段复习沿用对应老师。单独重制时使用 `python -B scripts/bailian_speech.py generate --text "可以说"`，试听后用 `python -B scripts/bailian_speech.py install --text "可以说"` 校验并安装这 12 条录音。
- `assets/audio/cast.json` 为每个角色指定基础音色、音高倍率和表演提示。13 个角色共用四种基础音色。英文使用美式英语提示，中文使用普通话提示。语速由游戏控制。
- `src/js/roles.js` 决定讲解时由谁开口。台词本、学习册和歌谣使用相同规则。闯关时老师读提示，Sunny 示范回答。复习沿用该阶段最后一位老师。
- `scripts/course.cjs` 的 `speechPlan()` 按角色和原文去重。原文索引来自 `assets/audio/prompts.json`，新台词追加到末尾。第一次遇到的角色使用数字文件名，其他角色带英文名后缀。更改角色分配或课程顺序后需重新核对整份计划。
- 制作环境需要 Node.js、Python 3.10+、requests、numpy 和带 libmp3lame 的 FFmpeg。脚本使用北京地域。密钥可通过隐藏输入提供，或仅在进程中设置 `DASHSCOPE_API_KEY`。只运行生成命令会产生接口费用。请勿将密钥写进任何文件。
- 执行 `python -B scripts/bailian_speech.py sample` 生成少量样音，在 `work/bailian/` 试听。确认后用 `python -B scripts/bailian_speech.py generate` 合成完整课程。相同参数的原始音频缓存在 `work/bailian/cache/`，中断后可续作。清空缓存或在新机器执行可能产生全量费用。
- 抽听人名、字母、短词和双语提示后，运行 `python -B scripts/bailian_speech.py install`。这一步离线编码并逐条解码检查时长、音量和削波，全部通过后更新 `assets/audio/`。随后执行 `npm run assets:check`、`npm run assets:catalog` 和 `npm test`，同步素材索引和发布目录。

## 模型和验证

`bailian.js` 负责地域、模型、请求、WAV 转码、语音合成结果和检测按钮。`play/start_game.py` 是可选的本机转发服务，从 dist 目录读取页面并按限定路径提供 `dist/` 的资源。两种服务的识别检测都需要通过 HTTP 读取课程音频样例。模型请求使用固定域名、路径和模型白名单，仅供本机使用。更换模型时同时核对前端和转发白名单、消息格式、返回值、声音 ID 与测试。联调使用虚构语句，避免采集真实儿童的声音和个人信息。

`tests/game.cjs` 和 `tests/school.cjs` 模拟两轮全年课程，覆盖两遍示范、旁白动作、十二种游戏、回看、错题重练、继续学习、导入和对话。`tests/knowledge.cjs` 读取项目根目录的《一年级英语口语完整知识点.md》，检查词汇、口语输出、复习和单元挑战。`tests/bailian.cjs` 使用虚构凭据和模拟响应。`tests/resources.cjs` 检查教材内容、图像、语音和预览入口。`tests/relay_test.py` 使用模拟数据。

在 1366 × 768 和 1920 × 1080 的浏览器中检查地图、动画、长句和按钮。重点查看第 2 单元开合书、第 4 单元气球颜色、第 9 单元书包方位和第 12 单元毛毛虫吃午餐。答错后重试，完成一条连线后回看讲解并返回，走一次自主跟读，回地图刷新确认续学。
