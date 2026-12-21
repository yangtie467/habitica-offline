# 署名、来源与修改说明

本文件用于满足第三方许可的署名、来源、许可链接和“是否修改”说明要求。**本文件不是许可证**；具体权利以 `LICENSE`、`LICENSE-GPL-3.0.txt`、`LICENSES/` 中的许可全文及上游权利人声明为准。

本项目是 **Habitica 的非官方离线单机改编版**，面向个人/家庭非商业使用。项目与 Habitica、Mozilla BrowserQuest、K12 题库工厂、小马错题本、Zuma 原作者、feichao93/battle-city、NAMCO / 万代南梦宫、人教版教材出版方及相关学校/教育机构没有隶属、合作、赞助或背书关系。

## 1. 组件与许可总表

| 组件 | 主要文件 | 上游来源 | 记录许可 | 本项目中的使用/修改 |
|---|---|---|---|---|
| Habitica 代码与规则库 | `source/vendor/shared.iife.js`、`source/vendor/locale-zh.json` | https://github.com/HabitRPG/habitica ，5.53.1，commit `7066f807ce73273a5830b9dbc373457c0576c02a` | GPL-3.0 | 复用任务打分、属性、掉落、技能、成就、物品/副本内容与中文词条（9,264 条）；用 esbuild 打包为浏览器 IIFE；移除联网、多人、公会、聊天、挑战、支付等模块 |
| Habitica 设计素材 | `assets/images/`（10,287 张）、`assets/icons/`（22 个）、`assets/audio/`（15 套主题，135 个文件） | Habitica 官方仓库与官方素材站 | CC BY-NC-SA 3.0 | 选取、重命名、按离线应用目录重组；未自行重绘；剔除上游空音频文件与未使用的旧素材；素材仍按 CC BY-NC-SA 3.0 使用，不因代码 GPL 而改为 GPL |
| BrowserQuest 来源素材 | 以 `NOTICE.txt` 记载为准（如包含） | Mozilla BrowserQuest 项目 | CC BY-SA 3.0 | 上游 Habitica 的 NOTICE 记载部分设计素材可能来源于 BrowserQuest；如仓库中确实包含，则按 CC BY-SA 3.0 使用并保留本署名。若你能指出具体文件，请开 Issue，我们会细化清单 |
| Zuma 原项目的轨道与美术素材 | `assets/zuma/frog.svg`、`bg-leaf.svg`、`bg.svg`、`leaf-01..06.svg`（出处清单见 `assets/zuma/CREDITS.txt`） | https://github.com/lin-ting-yu/Zuma （DEMO：https://lin-ting-yu.github.io/Zuma/）；原作者 lin-ting-yu | 未在源项目中发现 LICENSE；按“保留出处”方式署名，版权状态暂缓处理 | 复用轨道形状、球链/射击概念与青蛙/叶片 SVG；新宿主 `source/src/game.js` 重写为声韵配对、连锁、七关、存档与离线界面。未修改素材内容；再分发时应保留 `assets/zuma/CREDITS.txt`。如权利人提出要求，将移除或替换素材 |
| 翻翻乐词库与配图 | `source/src/flip-data.js`、`source/src/flip.js`、`assets/flip/grade1..5/*.png`（546 张，出处见 `assets/flip/CREDITS.txt`） | 作者独立项目「小学英语单词翻翻乐」（`englishbase/flip-grade1`）合并；词条 id 带 `pep_` 前缀，对应人教版（PEP）小学英语 1–5 年级常见词汇 | 词库为常见词汇整理；配图来源与许可未在原项目注明，权利状态待确认 | 将独立项目重写为宿主 IIFE 模块与 `data-act="flip-*"` 事件委托；546 词按 1–5 年级分组（83/152/167/100/44），每局 8 对；图片按 `assets/flip/gradeN/` 存放。公开分发前需确认配图权利或替换 |
| 90 坦克 · 分解数大作战 | `assets/tank/index.html`、`assets/tank/assets/*`（出处见 `assets/tank/CREDITS.txt`） | https://github.com/feichao93/battle-city ，0.4.0，commit `86c41c8`；原作者 feichao93 | 上游 MIT（见 `LICENSES/MIT-battle-city.txt`）；内置 React/ReactDOM/scheduler、PixiJS、zustand 为 MIT（见 `LICENSES/MIT-runtime-deps.txt`） | 改造为分解数玩法（2–199 的 11-smooth 数、H/N/J/K/L 对应 2/3/5/7/11 号弹、整除才分解）、单人模式、移除双人与局域网与 AI 托管、虚拟按键、Bot 反应减半、同屏敌人 1–6 设置、五角星一次除尽、去外链与 GitHub 角标、失焦暂停；构建为静态产物嵌入游戏厅 iframe。原作《Battle City》名称/角色/美术权利属 NAMCO / 万代南梦宫，本项目不主张相关权利 |
| K12 题库工厂题目 | `question-bank/g{1..6}-{chinese,math,english}.xml` 中的大部分题目 | https://github.com/mtvtopcom/k12-question-bank | CC BY 4.0 | 87,767 道；字段映射、选项前缀清理、年级/学科归组、稳定 ID 命名、SVG 尺寸规范化；题目内容未逐题教师审定，`review="unchecked"` |
| 小马错题本/taxonomy 题目 | `question-bank/g{1..6}-{chinese,math,science,english}.xml` 中的部分题目 | https://github.com/margrop/wrong-notebook-question-bank ；上游 https://github.com/xiaoyang111222/cn-math-taxonomy | CC BY-NC 4.0 | 4,135 道活动题；四选一筛选、字段映射、归组、稳定 ID、SVG 安全检查；非商业使用 |
| CSQ 中文小学科学题目 | `question-bank/g{1..6}-science.xml` 中 `S{年级}{a\|d}-U9x-*` 条目 | https://github.com/D-Lee419/CSQ （数据文件 `CSQ_V1.5.json`） | CC BY 4.0（数据；仓库脚本代码为 Apache-2.0） | 11,556 道；选项字段解析与统一、判断题选项改为「正确/错误」、答案索引 0→1 基、年级/学期/领域归一、按类别切分为每条目 ≤30 题、稳定 ID、同类目题干去重、知识点并入解析；论文 Sci Data 13,291 (2026) |
| 独立数学应用题 | `question-bank/application-problems.json` | 同上（小马错题本/taxonomy 及 AI 数学思维来源） | CC BY-NC 4.0 | 597 道（206 道主观解答 + 391 道情境填空）；筛选、字段整理、答案/解析渲染适配；不进入活动题库、教学进度或宝石奖励 |
| 本项目原创代码 | `source/src/*.js`、`source/src/style.css`、`source/build.mjs` | 本项目 | GPL-3.0 | 界面、存档、教学、游戏厅（祖玛/翻翻乐/坦克外壳）、GM、日志等模块的原创/改编代码；与上游 GPL 代码兼容 |
| 本项目原创文档 | `README.md`、`ATTRIBUTION.md`、`免责声明与使用条款.md` 等 | 本项目 | CC BY 4.0（除非另有说明） | 可署名再使用；不得暗示官方背书 |
| 用户上传的奖励图片 | `assets/rewards/`（不进入本仓库） | 用户自行提供 | 由用户负责 | 仓库已忽略该目录；上传者应确保拥有权利、肖像/隐私授权 |

> 说明：活动题库总量为 103,458 道（87,767 K12 + 4,135 小马 + 11,556 CSQ），另有 597 道独立应用题。所有活动题当前 `review="unchecked"`，自动结构/来源检查不等于教师逐题审定。

## 2. Habitica

- 上游：Habitica（原名 HabitRPG），https://habitica.com ，源码 https://github.com/HabitRPG/habitica 。
- 版本：5.53.1，commit `7066f807ce73273a5830b9dbc373457c0576c02a`（2026-12-01）。
- 代码许可：GNU GPL v3.0，全文见 `LICENSE-GPL-3.0.txt`；官方页面 https://www.gnu.org/licenses/gpl-3.0.html 。
- 本项目改动：将上游 `website/common/script` 规则库打包为 `source/vendor/shared.iife.js`；复用中文词条；重写 HTML/CSS/原生 JS 界面与本地 XML 存档层；移除全部联网、多人、公会、聊天、挑战、世界首领、支付、邮件、推送、开放 API 与管理后台功能；新增教学题库、独立应用题、实物奖励记录、GM 工具与日志面板。
- 素材：Habitica 设计相关图片、图标、音频按上游 NOTICE 记载为 **CC BY-NC-SA 3.0**（非商业、相同方式共享）。本项目选取并重组素材，未自行绘制；具体素材清单以 `assets/` 与 `NOTICE.txt` 为准。
- 署名建议：`Based on Habitica (https://habitica.com), Copyright Habitica contributors, licensed GPL-3.0 (code) and CC BY-NC-SA 3.0 (art/audio). This is an unofficial offline adaptation.`

## 3. Mozilla BrowserQuest

- 上游：Mozilla BrowserQuest 项目。
- 许可：CC BY-SA 3.0，全文见 `LICENSES/CC-BY-SA-3.0.txt`；官方页面 https://creativecommons.org/licenses/by-sa/3.0/ 。
- 本项目情况：上游 Habitica 的 NOTICE 记载部分设计素材可能来源于 BrowserQuest。本仓库未单独建立 BrowserQuest 文件清单；如确实包含相关素材，按 CC BY-SA 3.0 使用，署名 `Mozilla BrowserQuest contributors`，并对改编部分按相同方式共享。
- 如你是权利人并能指出具体文件，请开 Issue，我们会补充逐文件清单或移除相关素材。

## 4. K12 题库工厂

- 上游：https://github.com/mtvtopcom/k12-question-bank 。
- 许可：CC BY 4.0，全文见 `LICENSES/CC-BY-4.0.txt`；官方页面 https://creativecommons.org/licenses/by/4.0/ 。
- 使用量：87,767 道小学语文/数学/英语四选一题。
- 修改：字段映射；清理选项前缀；按年级、学期、单元、知识点归组；分配稳定题目 ID；为安全 SVG 补全固有尺寸；对无法满足四选一/唯一答案/四选项非空等条件的题目不予导入。
- 署名建议：`Questions derived from K12 题库工厂 (https://github.com/mtvtopcom/k12-question-bank), licensed CC BY 4.0. Changes: field mapping, option-prefix cleanup, grade/subject grouping, stable IDs, and SVG sizing.`
- 注意：CC BY 4.0 允许商业使用，但本项目整包因其他 NC 组件仍按非商业处理；再分发时须保留署名、许可链接和修改说明。

## 5. 小马错题本 / taxonomy

- 上游：https://github.com/margrop/wrong-notebook-question-bank ；上游 taxonomy：https://github.com/xiaoyang111222/cn-math-taxonomy 。
- 许可：CC BY-NC 4.0，全文见 `LICENSES/CC-BY-NC-4.0.txt`；官方页面 https://creativecommons.org/licenses/by-nc/4.0/ 。
- 使用量：4,135 道活动题（语文、数学、科学、英语）+ 597 道独立数学应用题。
- 修改：筛选四选一/唯一答案/四选项非空且不重复的题；字段映射；按年级/学期/单元/知识点归组；分配稳定 ID；对 SVG 做安全白名单检查；将 597 道情境/解答题侧载到 `application-problems.json`；不把高年级题降级到低年级。
- 署名建议：`Questions derived from 小马错题本共享题库 (https://github.com/margrop/wrong-notebook-question-bank) and cn-math-taxonomy (https://github.com/xiaoyang111222/cn-math-taxonomy), licensed CC BY-NC 4.0. Changes: selection, field mapping, grouping, stable IDs, SVG safety checks, and application-problem side-loading. Non-commercial use only.`
- 注意：CC BY-NC 4.0 含非商业限制；未经权利人授权，不得将含这些题目的整包用于商业目的。

## 6. 独立应用题

- 文件：`question-bank/application-problems.json`，597 道。
- 来源与许可：小马错题本/taxonomy（CC BY-NC 4.0）及标注为 AI 数学思维的应用/经济题；逐题保留 `source`、`sourceId`、`license` 字段。
- 修改：从待审阅填空题中筛选具有明确数量、测量、购物、时间、分配、行程等情境且答案可核算的题；保留原标注年级；整理题干/答案/解析；适配 TeX 公式渲染。
- 隔离：不写入活动题库 XML、`progress-index.xml`、教学进度或宝石奖励；仅独立浏览。
- 注意：仍可能存在内容、答案、解析、单位或年级适配问题；不作为正式测评或学生能力诊断。

## 7. 游戏厅 · 拼音祖玛

- 文件：`assets/zuma/`（9 个 SVG + `CREDITS.txt`）、`source/src/game.js`。
- 来源：https://github.com/lin-ting-yu/Zuma ，原作者 lin-ting-yu；未修改素材内容，仅重命名/重组目录。
- 许可状态：原仓库未附 LICENSE 文件，本项目按“保留出处”方式署名，**不构成明示许可**；公开仓库或再分发前请确认原作者许可或替换素材。
- 本项目修改：`source/src/game.js` 重写为声母/韵母合法音节配对消除、连锁、7 关、存档与离线界面；原轨道与美术素材仅作本地展示。

## 7A. 游戏厅 · 小学英语单词翻翻乐

- 文件：`source/src/flip-data.js`（546 词）、`source/src/flip.js`、`assets/flip/`（`grade1..5` 共 546 张 PNG + `CREDITS.txt`）。
- 来源：从作者本机独立项目「小学英语单词翻翻乐」（`englishbase/flip-grade1`）合并；词条 id 带 `pep_` 前缀，按人教版（PEP）小学英语 1–5 年级常见词汇整理（1 年级 83、2 年级 152、3 年级 167、4 年级 100、5 年级 44；6 年级 7 词并入 5 年级）。
- 许可状态：原项目未注明配图的作者、生成工具或授权许可，本仓库未随附图片许可文件，**版权与再分发许可尚未确认**；公开前请确认权利或替换配图（保持文件名与 `flip-data.js` 路径一致即可）。
- 本项目修改：改写为宿主 IIFE 模块，样式前缀 `.flip-*`、事件委托 `data-act="flip-*"`；每局 8 对图片×英文配对、年级/主题筛选、浏览器语音合成发音、计时与星级结算；不写入主存档或教学进度。

## 7B. 游戏厅 · 90 坦克 · 分解数大作战

- 文件：`assets/tank/index.html`、`assets/tank/assets/`（24 个构建资源 + `CREDITS.txt`）、`LICENSES/MIT-battle-city.txt`、`LICENSES/MIT-runtime-deps.txt`。
- 上游：battle-city（坦克大战复刻版）0.4.0，commit `86c41c8`，作者 feichao93，https://github.com/feichao93/battle-city ，MIT License（Copyright (c) 2026 feichao93）。
- 内置运行库（MIT）：React 19.2.7 / ReactDOM 19.2.7 / scheduler 0.27.0（Meta Platforms, Inc. and affiliates）、PixiJS 8.19.0（Mathew Groves, Chad Engler）、zustand 5.0.14（Paul Henschel）；版权与许可全文见 `LICENSES/MIT-runtime-deps.txt`。
- 本项目修改：分解数玩法（敌坦显示 2–199 的 11-smooth 数；WASD 移动，H/N/J/K/L 发射 2/3/5/7/11 号子弹；整除才分解一次、到 1 才击毁）；改为单人模式并移除双人、局域网联机、AI 托管；虚拟按键与键位说明；Bot 反应能力减半（判定/开火/等待/重规划超时 ×2）；同屏敌人最大数量 1–6 设置；五角星一次除尽；移除 GitHub 角标与全部外链；透明背景与失焦自动暂停。
- 版权与商标：上游 MIT 仅覆盖其作者编写的代码；《Battle City / 坦克大战》原作名称、角色、美术、音乐等权利属于 NAMCO / 万代南梦宫（游戏内保留 © 1980 1985 NAMCO LTD. 字样）。本项目与 NAMCO / 万代南梦宫无隶属、合作、授权或背书关系，仅为非官方、个人非商业同人复刻；如权利人提出异议将立即移除或替换。

## 8. 本项目原创内容

- 代码：Copyright (C) 2026 yangtie467 and contributors，GPL-3.0。
- 文档：CC BY 4.0，除非文件内另有说明。
- 不授予商标、名称、角色形象、隐私或肖像权许可；不得暗示 Habitica、BrowserQuest、K12 题库工厂、小马错题本或任何学校/教育机构对本项目背书。

## 9. 再分发检查清单

1. 保留 `LICENSE`、`LICENSE-GPL-3.0.txt`、`NOTICE.txt`、`ATTRIBUTION.md`、`LICENSES/`（含 `MIT-battle-city.txt`、`MIT-runtime-deps.txt`）、`question-bank/SOURCES.txt`、`assets/zuma/CREDITS.txt`、`assets/flip/CREDITS.txt`、`assets/tank/CREDITS.txt`。
2. 保留题目记录中的 `source`、`sourceId`、`license` 字段，不删除来源信息。
3. 标明你对代码、素材或题库所做的修改。
4. 对 CC BY-SA 3.0 / CC BY-NC-SA 3.0 的改编部分，按相同或兼容许可共享。
5. 分发 GPL-3.0 代码时提供对应源码与构建说明；分发 90 坦克产物时保留 MIT 版权与许可声明（上游 battle-city 及内置 React/PixiJS/zustand）。
6. 不将含 CC BY-NC 组件的内容用于商业目的，除非取得权利人授权。
7. 不使用上游名称/标识（含 Habitica、BrowserQuest、K12 题库工厂、小马错题本、Zuma、NAMCO / 万代南梦宫、PEP 等）暗示官方关系或背书。
8. 公开前确认游戏厅素材权利：Zuma SVG 上游未附许可、翻翻乐 546 张配图许可未确认、90 坦克为《Battle City》非官方同人复刻；如无法确认，请保持仓库私有，或移除/替换无法合规分发的组件。

## 10. 联系与更正

如你是权利人、上游作者或使用者，发现署名、来源、许可或文件清单有误，请通过仓库 Issues 联系：

https://github.com/yangtie467/habitica-offline/issues

我们会核实并尽快补充、替换或移除相关内容；本文件不构成对任何第三方权利主张的对抗。
