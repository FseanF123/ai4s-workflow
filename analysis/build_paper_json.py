"""Build data/paper.json from the parsed journal tables + curated metadata.

Input : data/tables_parsed.json  (HTML table extraction from the publisher page)
Output: data/paper.json          (curated, typed dataset used by the analysis)

Run:  python analysis/build_paper_json.py
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
IN = os.path.join(ROOT, "data", "tables_parsed.json")
OUT = os.path.join(ROOT, "data", "paper.json")

VAL = re.compile(r"^\s*([-+]?\d+(?:\.\d+)?)\s*[±±]\s*([-+]?\d+(?:\.\d+)?)\s*([a-z]+)?\s*$")


def parse_value(s):
    m = VAL.match(s)
    if not m:
        raise ValueError("cannot parse value: %r" % s)
    return {"mean": float(m.group(1)), "sd": float(m.group(2)), "letter": (m.group(3) or "")}


def num(s):
    m = re.search(r"[-+]?\d+(?:\.\d+)?", s)
    return float(m.group(0))


def clean_star(s):
    return s.replace("*", "").strip()


tables = json.load(open(IN, encoding="utf-8"))
T = {t["table"]: t["rows"] for t in tables}

TREAT = ["N0", "N1", "N2", "N3", "N4", "N5"]

# ---------- Table 1: shoot nutrient uptake (g/plant) ----------
rows = T[1][2:]
t1 = {}
cur_shoot = None
for r in rows:
    if len(r) == 8:
        cur_shoot = "spring" if "Spring" in r[0] else "autumn"
        treat = r[1]
        vals = r[2:]
    else:
        treat = r[0]
        vals = r[1:]
    assert cur_shoot is not None
    keys = ["leaf_N", "leaf_P2O5", "leaf_K2O", "twig_N", "twig_P2O5", "twig_K2O"]
    for k, v in zip(keys, vals):
        t1.setdefault(cur_shoot + "_" + k, {})[treat] = parse_value(v)

t1_series = []
labels1 = {
    "leaf_N": ("叶片 N", "g/株"),
    "leaf_P2O5": ("叶片 P₂O₅", "g/株"),
    "leaf_K2O": ("叶片 K₂O", "g/株"),
    "twig_N": ("枝条 N", "g/株"),
    "twig_P2O5": ("枝条 P₂O₅", "g/株"),
    "twig_K2O": ("枝条 K₂O", "g/株"),
}
for shoot in ("spring", "autumn"):
    for k in ["leaf_N", "leaf_P2O5", "leaf_K2O", "twig_N", "twig_P2O5", "twig_K2O"]:
        name, unit = labels1[k]
        t1_series.append({
            "key": shoot + "_" + k,
            "group": "春梢" if shoot == "spring" else "秋梢",
            "label": name,
            "unit": unit,
            "values": [dict(treat=t, **t1[shoot + "_" + k][t]) for t in TREAT],
        })

# ---------- Table 3: soil ----------
soil_cols = [("bd", "容重", "g/cm³"), ("om", "有机质", "g/kg"), ("avN", "碱解氮", "mg/kg"),
             ("avP", "有效磷", "mg/kg"), ("avK", "速效钾", "mg/kg")]
t3 = {c[0]: [] for c in soil_cols}
for r in T[3][1:]:
    for i, (key, _, _) in enumerate(soil_cols):
        t3[key].append(dict(treat=r[0], **parse_value(r[i + 1])))
soil_series = [{"key": k, "label": lab, "unit": unit, "values": t3[k]} for k, lab, unit in soil_cols]

# ---------- Table 4: fruit shape ----------
shape_cols = [("vd", "纵径", "mm"), ("td", "横径", "mm"), ("si", "果形指数", ""), ("pt", "果皮厚度", "mm")]
t4 = {c[0]: [] for c in shape_cols}
for r in T[4][1:]:
    for i, (key, _, _) in enumerate(shape_cols):
        t4[key].append(dict(treat=r[0], **parse_value(r[i + 1])))
shape_series = [{"key": k, "label": lab, "unit": unit, "values": t4[k]} for k, lab, unit in shape_cols]

# ---------- Table 5: fruit quality ----------
qual_cols = [("tss", "可溶性固形物 TSS", "%"), ("ta", "可滴定酸 TA", "%"), ("ratio", "固酸比 TSS/TA", "")]
t5 = {c[0]: [] for c in qual_cols}
for r in T[5][1:]:
    for i, (key, _, _) in enumerate(qual_cols):
        t5[key].append(dict(treat=r[0], **parse_value(r[i + 1])))
quality_series = [{"key": k, "label": lab, "unit": unit, "values": t5[k]} for k, lab, unit in qual_cols]

# ---------- Table 6: fruit colour ----------
col_cols = [("L", "亮度 L", ""), ("a", "红度 a", ""), ("b", "黄度 b", ""), ("ab", "着色度 a/b", "")]
t6 = {c[0]: [] for c in col_cols}
for r in T[6][1:]:
    for i, (key, _, _) in enumerate(col_cols):
        t6[key].append(dict(treat=r[0], **parse_value(r[i + 1])))
color_series = [{"key": k, "label": lab, "unit": unit, "values": t6[k]} for k, lab, unit in col_cols]

# ---------- Table 7 / 8: correlations ----------
t7rows = T[7][2:]
t7 = {
    "title": "表7 土壤、叶片氮含量与果实养分间的相关性 (n=18)",
    "cols": ["果实 N 含量", "果实 P₂O₅ 含量", "果实 K₂O 含量", "果实 N 带走量", "果实 P₂O₅ 带走量", "果实 K₂O 带走量"],
    "rows": [t7rows[0][0], t7rows[1][0], t7rows[2][0]],
    "matrix": [[clean_star(c) for c in r[1:]] for r in t7rows],
    "matrix_star": [[c for c in r[1:]] for r in t7rows],
}
t8rows = T[8][1:]
t8 = {
    "title": "表8 土壤、叶片氮含量与果实品质及产量的相关性 (n=18)",
    "cols": ["TSS", "TA", "固酸比", "Vc", "花色苷", "果皮厚度", "产量"],
    "rows": [r[0] for r in t8rows],
    "matrix": [[clean_star(c) for c in r[1:]] for r in t8rows],
    "matrix_star": [[c for c in r[1:]] for r in t8rows],
}

# ---------- equations (coefficients transcribed from Table 2 & Figures 9-10 / text) ----------
equations = [
    {"key": "removal_N", "label": "果实氮带走量", "group": "fruit_nutrient_removal", "x_unit": "纯N kg/株", "y_unit": "g/株",
     "source": "表2", "a": -48.976, "b": 65.859, "c": 28.176, "r2": 0.89, "p": 0.034, "reported_optimum": 0.67},
    {"key": "removal_P2O5", "label": "果实磷带走量 (P₂O₅)", "group": "fruit_nutrient_removal", "x_unit": "纯N kg/株", "y_unit": "g/株",
     "source": "表2", "a": -13.444, "b": 17.035, "c": 9.4192, "r2": 0.88, "p": 0.039, "reported_optimum": 0.63},
    {"key": "removal_K2O", "label": "果实钾带走量 (K₂O)", "group": "fruit_nutrient_removal", "x_unit": "纯N kg/株", "y_unit": "g/株",
     "source": "表2", "a": -55.59, "b": 74.182, "c": 32.222, "r2": 0.88, "p": 0.045, "reported_optimum": 0.67},
    {"key": "single_fruit_weight", "label": "单果质量", "group": "fruit_size", "x_unit": "纯N kg/株", "y_unit": "g",
     "source": "图9", "a": -44.204, "b": 69.042, "c": 175.95, "r2": 0.73, "p": 0.137, "reported_optimum": 0.78},
    {"key": "yield", "label": "株产", "group": "yield", "x_unit": "纯N kg/株", "y_unit": "kg/株",
     "source": "图9", "a": -32.342, "b": 43.469, "c": 20.857, "r2": 0.82, "p": 0.077, "reported_optimum": 0.67},
    {"key": "vc", "label": "维生素 C", "group": "quality", "x_unit": "纯N kg/株", "y_unit": "mg/L",
     "source": "图10", "a": -78.037, "b": 134.58, "c": 539.16, "r2": 0.95, "p": 0.012, "reported_optimum": 0.86},
    {"key": "anthocyanin", "label": "花色苷", "group": "quality", "x_unit": "纯N kg/株", "y_unit": "mg/L",
     "source": "图10", "a": -12.877, "b": 18.48, "c": 5.8258, "r2": 0.81, "p": 0.083, "reported_optimum": 0.72},
    {"key": "spring_leaf_dm", "label": "春梢叶片干物质量", "group": "vegetative", "x_unit": "纯N kg/株", "y_unit": "g/株",
     "source": "正文2.1", "a": -856.03, "b": 2242.5, "c": 1713.6, "r2": 0.97, "p": 0.006, "reported_optimum": 1.31},
    {"key": "spring_twig_dm", "label": "春梢枝条干物质量", "group": "vegetative", "x_unit": "纯N kg/株", "y_unit": "g/株",
     "source": "正文2.1", "a": -20.064, "b": 276.5, "c": 383.02, "r2": 0.92, "p": 0.0023, "reported_optimum": None},
    {"key": "autumn_leaf_dm", "label": "秋梢叶片干物质量", "group": "vegetative", "x_unit": "纯N kg/株", "y_unit": "g/株",
     "source": "正文2.1", "a": 348.16, "b": 385.86, "c": 847.52, "r2": 0.97, "p": 0.005, "reported_optimum": None},
    {"key": "autumn_twig_dm", "label": "秋梢枝条干物质量", "group": "vegetative", "x_unit": "纯N kg/株", "y_unit": "g/株",
     "source": "正文2.1", "a": 135.46, "b": 73.259, "c": 222.31, "r2": 0.96, "p": 0.007, "reported_optimum": None},
    {"key": "spring_leaf_N_uptake", "label": "春梢叶片吸氮量", "group": "vegetative", "x_unit": "纯N kg/株", "y_unit": "g/株",
     "source": "正文2.1", "a": -27.601, "b": 63.512, "c": 40.467, "r2": 0.84, "p": None, "reported_optimum": 1.15},
]

paper = {
    "meta": {
        "title": "三峡重庆库区施氮水平对塔罗科血橙树体养分、产量品质及土壤理化性质的影响",
        "authors": "杨江波, 张绩, 李俊杰, 郑永强, 吕强, 谢让金, 马岩岩, 邓烈, 何绍兰, 易时来",
        "journal": "中国农业科学",
        "year": 2019, "volume": "52", "issue": 5, "pages": "893-908",
        "doi": "10.3864/j.issn.0578-1752.2019.05.011",
        "url": "https://www.chinaagrisci.com/CN/10.3864/j.issn.0578-1752.2019.05.011",
        "site": "重庆市万州区甘宁镇（三峡重庆库区）",
        "crop": "7 年生‘塔罗科’血橙（Citrus sinensis ‘Tarocco’）/ ‘卡里佐’枳橙砧",
        "duration": "2016–2018（数据取 2017–2018 年度）",
        "design": "6 个施氮水平 × 3 次重复（每重复 5 株）",
        "statistics": "Excel 2016 + SPSS 19.0；邓肯氏新复极差法（P<0.05）",
        "recommendation_text": "三峡重庆库区塔罗科血橙年最适纯氮用量范围为 0.63—0.86 kg/株",
    },
    "treatments": [
        {"id": "N0", "urea": 0.0, "pureN": 0.0},
        {"id": "N1", "urea": 1.0, "pureN": 0.46},
        {"id": "N2", "urea": 1.5, "pureN": 0.69},
        {"id": "N3", "urea": 2.0, "pureN": 0.92},
        {"id": "N4", "urea": 2.5, "pureN": 1.15},
        {"id": "N5", "urea": 3.0, "pureN": 1.38},
    ],
    "treatment_note": "尿素含 N 46%，纯 N kg/株 = 尿素 kg/株 × 0.46；P₂O₅ 2.5 kg/株、K₂O 1.5 kg/株 各处理相同。",
    "other_factors": {"plants_per_ha": 660, "urea_N_fraction": 0.46, "P2O5_kg_per_plant": 2.5, "K2O_kg_per_plant": 1.5},
    "tables": {
        "T1_shoot_uptake": {"table": 1, "title": "表1 施氮对塔罗科血橙枝梢养分吸收量的影响", "series": t1_series},
        "T3_soil": {"table": 3, "title": "表3 施氮对血橙园土壤理化性质的影响", "series": soil_series},
        "T4_shape": {"table": 4, "title": "表4 施氮对血橙果实大小及果皮厚度的影响", "series": shape_series},
        "T5_quality": {"table": 5, "title": "表5 施氮对血橙果实品质的影响", "series": quality_series},
        "T6_color": {"table": 6, "title": "表6 施氮对血橙果面颜色的影响", "series": color_series},
        "T7_corr_nutrient": t7,
        "T8_corr_quality": t8,
    },
    "equations": equations,
    "reported_key_numbers": {
        "yield_N2_kg_plant": 38.62,
        "yield_loss_N4_vs_N2_pct": -41.9,
        "yield_loss_N5_vs_N2_pct": -43.5,
        "removal_N_N0": 28.37, "removal_P_N0": 9.35, "removal_K_N0": 30.72,
        "removal_N_N2": 53.82, "removal_P_N2": 15.92, "removal_K_N2": 63.31,
        "removal_increase_N2_vs_N0_pct": [89.8, 70.3, 106.2],
        "N5_vs_N0_TA_pct": 19.7,
        "avg_yield_gain_N2_vs_others_pct": 44,
        "N2_avg_others_note": "N2 较其他处理平均增产 44%",
    },
    "quality_notes": [
        "原文表1–6 给出均值±SD 与 Duncan 字母（P<0.05）；表7–8 给出 Pearson 相关系数（n=18）及 * / ** 显著性标记。",
        "摘要中的施氮水平 1.0–3.0 kg/株以尿素计；图9、图10 横轴与表2 的自变量 x 为纯氮 kg/株（0–1.38）。",
        "所有小数与原文保持 2 位（个别 4 位），未做四舍五入改动。",
    ],
}

os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(paper, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("wrote", OUT, os.path.getsize(OUT), "bytes")
