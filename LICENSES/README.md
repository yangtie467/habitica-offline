# 许可文本与适用范围

本仓库**不是单一许可项目**。不同目录和文件适用不同许可；本目录保存公开分发时需要随附的第三方许可全文，便于逐项履行署名、许可链接、修改说明和相同方式共享等义务。

| 文件 | 许可 | 主要适用内容 | 官方页面 |
|---|---|---|---|
| [`../LICENSE-GPL-3.0.txt`](../LICENSE-GPL-3.0.txt) | GNU GPL v3.0 | Habitica 上游代码/规则库、本项目原创代码 | https://www.gnu.org/licenses/gpl-3.0.html |
| [`CC-BY-NC-SA-3.0.txt`](CC-BY-NC-SA-3.0.txt) | CC BY-NC-SA 3.0 | Habitica 设计素材（图片、图标、音频） | https://creativecommons.org/licenses/by-nc-sa/3.0/ |
| [`CC-BY-SA-3.0.txt`](CC-BY-SA-3.0.txt) | CC BY-SA 3.0 | NOTICE 中记载的 Mozilla BrowserQuest 来源素材（如包含） | https://creativecommons.org/licenses/by-sa/3.0/ |
| [`CC-BY-4.0.txt`](CC-BY-4.0.txt) | CC BY 4.0 | K12 题库工厂题目、CSQ 中文小学科学题目、本项目原创文档（除非另有说明） | https://creativecommons.org/licenses/by/4.0/ |
| [`CC-BY-NC-4.0.txt`](CC-BY-NC-4.0.txt) | CC BY-NC 4.0 | 小马错题本/taxonomy 题目、597 道独立应用题 | https://creativecommons.org/licenses/by-nc/4.0/ |
| [`MIT-battle-city.txt`](MIT-battle-city.txt) | MIT | 游戏厅 90 坦克的上游项目 feichao93/battle-city（0.4.0，Copyright (c) 2026 feichao93） | https://github.com/feichao93/battle-city |
| [`MIT-runtime-deps.txt`](MIT-runtime-deps.txt) | MIT | 90 坦克构建产物内置的 React / ReactDOM / scheduler、PixiJS、zustand | 见文件内各依赖仓库 |

## 无许可或权利状态待确认的素材

以下游戏厅素材不适用上述许可文本，公开分发前请特别注意：

- `assets/zuma/`：拼音祖玛 SVG 素材，上游仓库 https://github.com/lin-ting-yu/Zuma 未附 LICENSE，本项目仅按“保留出处”署名，版权状态待确认；见 `assets/zuma/CREDITS.txt`。
- `assets/flip/`：翻翻乐 546 张单词配图，来自作者独立项目合并，原项目未注明配图作者与许可，权利状态待确认；见 `assets/flip/CREDITS.txt`。
- `assets/tank/`：90 坦克基于 MIT 许可的 battle-city 改造，但《Battle City / 坦克大战》原作名称、角色与美术权利属于 NAMCO / 万代南梦宫，本项目为非官方同人复刻，不主张相关权利；见 `assets/tank/CREDITS.txt`。

## 使用规则

1. **按组件遵守许可**：代码、素材、题库不是同一个许可。不能因为代码是 GPL-3.0，就推定图片、音频或题目也可按 GPL 使用；也不能因为题库含 CC BY 4.0 题目，就推定整个题库可商用。
2. **整包按非商业处理**：Habitica 素材为 CC BY-NC-SA 3.0，小马题库为 CC BY-NC 4.0。含这些内容的整包不得用于商业目的，除非取得相应权利人的单独授权。GPL-3.0 代码本身不禁止商业使用，但商业使用整包会触发上述 NC 限制。
3. **署名与修改说明**：再分发时必须保留 `ATTRIBUTION.md`、`NOTICE.txt`、`question-bank/SOURCES.txt`，并说明是否修改。逐项署名见 `ATTRIBUTION.md`。
4. **相同方式共享**：对 CC BY-SA 3.0 或 CC BY-NC-SA 3.0 素材的改编/混合，再分发时须按相同或兼容许可共享相应部分；不能给这些部分附加额外法律或技术限制。
5. **GPL 源码义务**：分发基于 GPL-3.0 代码的衍生作品时，须提供对应源码、保留版权与许可声明，并标明修改。本仓库已包含 `source/` 与构建说明。
6. **无商标许可**：本目录和整个仓库不授予 Habitica、BrowserQuest、K12 题库工厂、小马错题本、Zuma、battle-city、NAMCO / 万代南梦宫、人教版（PEP）等名称、标识、角色形象的商标或形象权许可；不得暗示官方背书。
7. **游戏厅素材另核**：Zuma SVG 与翻翻乐配图的许可状态尚未确认，90 坦克为同人复刻；公开前请按 `assets/*/CREDITS.txt` 核实，必要时替换或保持私有。
8. **权利人联系**：如你是权利人并认为某文件使用不当，请通过仓库 Issues 联系。核实后我们会移除、替换或补充署名，不以本声明对抗权利人的合法主张。

## 这不是法律意见

本目录只整理许可文本和项目记录，不构成法律意见，也不保证所有组合在所有司法辖区均可用。公开分发、商业使用或遇到权利人异议时，请咨询具备相应资质的律师。
