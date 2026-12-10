# 署名、来源与修改说明

本文件用于满足第三方许可的署名、来源、许可链接和“是否修改”说明要求。**本文件不是许可证**；具体权利以 `LICENSE`、`LICENSE-GPL-3.0.txt`、`LICENSES/` 中的许可全文及上游权利人声明为准。

本项目是 **Habitica 的非官方离线单机改编版**，面向个人/家庭非商业使用。项目与 Habitica、Mozilla BrowserQuest、K12 题库工厂、小马错题本及相关学校/教育机构没有隶属、合作、赞助或背书关系。

## 1. 组件与许可总表

| 组件 | 主要文件 | 上游来源 | 记录许可 | 本项目中的使用/修改 |
|---|---|---|---|---|
| Habitica 代码与规则库 | `source/vendor/shared.iife.js`、`source/vendor/locale-zh.json` | https://github.com/HabitRPG/habitica ，5.53.1，commit `7066f807ce73273a5830b9dbc373457c0576c02a` | GPL-3.0 | 复用任务打分、属性、掉落、技能、成就、物品/副本内容与中文词条（9,264 条）；用 esbuild 打包为浏览器 IIFE；移除联网、多人、公会、聊天、挑战、支付等模块 |
| Habitica 设计素材 | `assets/images/`（10,515 张）、`assets/icons/`（186 个）、`assets/audio/`（15 套主题） | Habitica 官方仓库与官方素材站 | CC BY-NC-SA 3.0 | 选取、重命名、按离线应用目录重组；未自行重绘；剔除上游空音频文件；素材仍按 CC BY-NC-SA 3.0 使用，不因代码 GPL 而改为 GPL |
| BrowserQuest 来源素材 | 以 `NOTICE.txt` 记载为准（如包含） | Mozilla BrowserQuest 项目 | CC BY-SA 3.0 | 上游 Habitica 的 NOTICE 记载部分设计素材可能来源于 BrowserQuest；如仓库中确实包含，则按 CC BY-SA 3.0 使用并保留本署名。若你能指出具体文件，请开 Issue，我们会细化清单 |
| K12 题库工厂题目 | `question-bank/g{1..6}-{chinese,math,english}.xml` 中的大部分题目 | https://github.com/mtvtopcom/k12-question-bank | CC BY 4.0 | 87,767 道；字段映射、选项前缀清理、年级/学科归组、稳定 ID 命名、SVG 尺寸规范化；题目内容未逐题教师审定，`review="unchecked"` |
| 小马错题本/taxonomy 题目 | `question-bank/g{1..6}-{chinese,math,science,english}.xml` 中的部分题目 | https://github.com/margrop/wrong-notebook-question-bank ；上游 https://github.com/xiaoyang111222/cn-math-taxonomy | CC BY-NC 4.0 | 4,135 道活动题；四选一筛选、字段映射、归组、稳定 ID、SVG 安全检查；非商业使用 |
| 独立数学应用题 | `question-bank/application-problems.json` | 同上（小马错题本/taxonomy 及 AI 数学思维来源） | CC BY-NC 4.0 | 597 道（206 道主观解答 + 391 道情境填空）；筛选、字段整理、答案/解析渲染适配；不进入活动题库、教学进度或宝石奖励 |
| 本项目原创代码 | `source/src/*.js`、`source/src/style.css`、`source/build.mjs` | 本项目 | GPL-3.0 | 界面、存档、教学、GM、日志等模块的原创/改编代码；与上游 GPL 代码兼容 |
| 本项目原创文档 | `README.md`、`ATTRIBUTION.md`、`免责声明与使用条款.md` 等 | 本项目 | CC BY 4.0（除非另有说明） | 可署名再使用；不得暗示官方背书 |
| 用户上传的奖励图片 | `assets/rewards/`（不进入本仓库） | 用户自行提供 | 由用户负责 | 仓库已忽略该目录；上传者应确保拥有权利、肖像/隐私授权 |

> 说明：活动题库总量为 91,902 道（87,767 K12 + 4,135 小马），另有 597 道独立应用题。所有活动题当前 `review="unchecked"`，自动结构/来源检查不等于教师逐题审定。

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

## 7. 本项目原创内容

- 代码：Copyright (C) 2026 yangtie467 and contributors，GPL-3.0。
- 文档：CC BY 4.0，除非文件内另有说明。
- 不授予商标、名称、角色形象、隐私或肖像权许可；不得暗示 Habitica、BrowserQuest、K12 题库工厂、小马错题本或任何学校/教育机构对本项目背书。

## 8. 再分发检查清单

1. 保留 `LICENSE`、`LICENSE-GPL-3.0.txt`、`NOTICE.txt`、`ATTRIBUTION.md`、`LICENSES/`、`question-bank/SOURCES.txt`。
2. 保留题目记录中的 `source`、`sourceId`、`license` 字段，不删除来源信息。
3. 标明你对代码、素材或题库所做的修改。
4. 对 CC BY-SA 3.0 / CC BY-NC-SA 3.0 的改编部分，按相同或兼容许可共享。
5. 分发 GPL-3.0 代码时提供对应源码与构建说明。
6. 不将含 CC BY-NC 组件的内容用于商业目的，除非取得权利人授权。
7. 不使用上游名称/标识暗示官方关系。
8. 如无法满足上述条件，请保持仓库私有，或移除无法合规分发的组件。

## 9. 联系与更正

如你是权利人、上游作者或使用者，发现署名、来源、许可或文件清单有误，请通过仓库 Issues 联系：

https://github.com/yangtie467/habitica-offline/issues

我们会核实并尽快补充、替换或移除相关内容；本文件不构成对任何第三方权利主张的对抗。
