# ai4s-workflow

第三次作业《AI 生成 Skill 并实践》：从需求提出 → AI 生成 Skill → 调用 Skill 复现论文 → 结果运用的完整工作流。

## 这个仓库是什么

- **Skill**：`skills/citrus-n-trial-repro/SKILL.md`，一个可复用的「果树施氮梯度田间试验论文复现」技能，规定了口径核对、解析复算、质检关卡与可视化步骤。
- **实践对象**：杨江波 等，*三峡重庆库区施氮水平对塔罗科血橙树体养分、产量品质及土壤理化性质的影响*，中国农业科学，2019，52(5)：893–908，DOI: 10.3864/j.issn.0578-1752.2019.05.011。
- **用 Skill 做的事**：转录 8 张表与 12 个二次响应方程 → 复算最适施氮量与推荐区间 → 逐条核对原文结论 → 输出可执行的施肥建议 → 生成静态报告页。

## 在线报告

GitHub Pages：https://FseanF123.github.io/ai4s-workflow/

## 目录结构

```
skills/citrus-n-trial-repro/SKILL.md   Skill 本体（触发条件、工作流、质检关卡、常见陷阱）
data/tables_parsed.json                表 1–8 的解析结果（均值 / ±SD / 显著性字母 / 相关系数）
data/paper.json                        论文元数据、处理设计、全部表格与方程
analysis/build_paper_json.py           表格 → data/paper.json
analysis/run_analysis.py               复算（顶点、推荐区间、变化率、星号一致性、残差）
analysis/results.json                  复算结果（可重跑）
docs/index.html · style.css · app.js   静态报告页（原生 SVG 图表，无外部依赖）
docs/data.js                           页面数据（由 run_analysis.py 生成）
process/run-log.md                     全过程记录：需求 → Skill 生成 → 调用 → 发现 → 运用
```

## 复现

```bash
python analysis/build_paper_json.py   # data/tables_parsed.json -> data/paper.json
python analysis/run_analysis.py       # -> analysis/results.json + docs/data.js
# 本地预览报告
python -m http.server 8000 --directory docs   # 打开 http://localhost:8000
```

Python 3.12，仅标准库；页面直接打开 `docs/index.html` 也能显示（需同目录的 `data.js`）。

## 核心发现

- 摘要的 0–3 kg/株是**尿素**；图 9/10 与表 2 横轴是**纯 N**（0–1.38 kg/株），换算：尿素 × 0.46 = 纯 N。
- 12 个二次方程中，原文报告的 9 个最适值全部与复算顶点一致（|Δ| ≤ 0.011）；另 3 个无报告值（春梢枝条顶点超范围、秋梢两条 a>0 无内部极大值）。
- 推荐区间 0.6336–0.8623 kg 纯 N/株，可由 7 个果实相关方程的顶点 min–max 复现（原文 0.63–0.86）。
- 7 个果实相关方程中仅 4 个 P<0.05；x=0.69 时株产方程预测 35.45 kg/株 vs 实测 38.62 kg/株（−8.2%），「最适值」应视为趋势外推。
- 换算到每公顷 416–568 kg 纯 N/hm²（660 株/hm²），高于文中引用的 150–300 kg/hm² 经验值——推荐值依赖树龄、密度与目标产量。

## 结果运用

对三峡库区 7 年生枳橙砧塔罗科血橙：年施纯 N 0.63–0.86 kg/株（尿素约 1.37–1.87 kg/株，3 月、7 月各 50%），P₂O₅ 2.5 kg/株、K₂O 1.5 kg/株保持试验水平；相对 N5（3.0 kg 尿素/株）减少尿素 37.8%–54.4%。果实带走量顺序 K₂O > N > P₂O₅，与 week-01「减氮稳钾」课题一致；「以果定肥」需结合土壤供给与利用率，不能等同于按带走量补回。

## AI 使用声明

表格提取、复算脚本、图表与页面由 AI 助手（DeepSeek Harness）按 `SKILL.md` 生成与执行；论文数据来自公开出版商页面与 PDF，版权归《中国农业科学》编辑部，本仓库仅保存用于复现的数值与引用说明。所有数字可由 `analysis/run_analysis.py` 重算。
