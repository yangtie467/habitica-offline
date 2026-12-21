# 教学模块 · 当前题库说明

> Git 发布前请同时阅读项目根目录的 [README.md](../README.md) 与 [免责声明与使用条款](../免责声明与使用条款.md)，并核对每条数据的来源与许可。自动结构检查不等于教师逐题审校。

本目录是应用运行时读取的 24 个小学题库模块：1–6 年级语文、数学、科学、英语；一年级、二年级英语定位为启蒙内容。文件名为 `g{年级}-{学科}.xml`，按年级和学科懒加载；题目组织为「学期 → 单元 → 知识点 → 题目」。

## 当前导入范围

- 仅导入具备题干、唯一答案、2–4 个非空且不重复选项的单选题。教材生成题统一四选一；CSQ 科学补充题含判断题（2 项）与三选一，应用渲染与判题均按实际选项数处理。
- 支持题干与本地 SVG 配图；图片放在 `img/`，题目 XML 用相对路径引用。当前新增的一、二年级英语题未带可导入的 SVG 配图。
- 所有自动导入题都标记 `review="unchecked"`：结构通过不等于答案已核实。低年级英语的 11 道小马补充题源本标注为三年级，题目 XML 以 `sourceGrade="3"` 保留该信息，作为启蒙拓展而非原年级题目。
- 题目 ID 带来源前缀，进度按 ID 关联。旧题库和原进度快照已保存在 `../data/backups/question-bank-before-import-20261209-103228/`。
- `progress-index.xml` 内容为 JSON，供首页统计使用；请不要改成 XML。

## 一道题的格式

```xml
<q id="k12-imp-..." ans="2" review="unchecked" source="k12-factory" sourceId="imp-..." license="CC-BY-4.0">
  <stem>题干</stem>
  <img src="img/....svg"/>
  <o>选项一</o><o>选项二</o><o>选项三</o><o>选项四</o>
  <note>解析</note>
</q>
```

`ans` 是选项序号（从 1 开始，最大等于该题实际选项数）；`img` 可省略；`note` 是解析，可省略。题目内容与来源信息应一起保留，尤其不要删除 `source`、`sourceId`、`license` 属性。

## 来源、署名和许可

完整来源、改编说明与许可见 [`SOURCES.txt`](SOURCES.txt)；逐项署名与修改说明见项目根目录 [`ATTRIBUTION.md`](../ATTRIBUTION.md)，许可全文见 [`LICENSES/`](../LICENSES/README.md)。

当前整合数据包含 **CC BY 4.0**（K12 题库工厂、CSQ 中文小学科学）与 **CC BY-NC 4.0**（小马错题本/taxonomy）内容；由于含 CC BY-NC 4.0 题目，**整库分发应按非商业用途处理**，未经授权不得用于商业用途。CC BY 4.0 允许商业使用，但不改变整包因 NC 组件而应非商业处理的事实。GPL-3.0 代码许可不适用于题库数据。

公开分发时请保留：

- 本 README 与 `SOURCES.txt`；
- 每道题的 `source`、`sourceId`、`license` 属性；
- `../ATTRIBUTION.md`、`../LICENSES/`、`../NOTICE.txt`；
- 对字段映射、选项清理、归组、稳定 ID、SVG 处理、应用题侧载等修改的说明；
- `review="unchecked"` 状态，不要把未审定题标成已核验。

K12 题库工厂、小马错题本共享题库与 CSQ 的开放数据均仍建议按教材版本和教学要求人工复核。当前未导入题（含填空题、主观解答、缺图及字段异常等）及原始字段、原因，见项目根目录 `题库导入审阅/待审阅题目-最新版.jsonl`；导入前快照保留在 `待审阅题目.jsonl`。CSQ 的未导入明细（答案越界、选项无法解析等）见 `SOURCES.txt` 第 3 节。

`_catalog.json` 保留给原有目录/生成脚本使用，不参与应用运行时题库加载。

如你是权利人并认为某题使用不当，请通过仓库 Issues 联系：https://github.com/yangtie467/habitica-offline/issues 。
