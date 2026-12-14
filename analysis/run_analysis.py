# -*- coding: utf-8 -*-
"""Re-compute everything that is analytically recoverable from the published model.

Input : data/paper.json
Output: analysis/results.json  and  docs/data.js (for the static site)

The SKILL (skills/citrus-n-trial-repro/SKILL.md) prescribes: never re-fit when
only means are available; only recompute what the published equations allow,
and label every derived number with its input.

Run: python analysis/run_analysis.py
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PAPER = os.path.join(ROOT, "data", "paper.json")
OUT_JSON = os.path.join(ROOT, "analysis", "results.json")
OUT_JS = os.path.join(ROOT, "docs", "data.js")

paper = json.load(open(PAPER, encoding="utf-8"))
TREAT = [t["id"] for t in paper["treatments"]]
XMAX = max(t["pureN"] for t in paper["treatments"])

# ---------- 1. quadratic optima ----------
eq_out = []
for e in paper["equations"]:
    a, b, c = e["a"], e["b"], e["c"]
    vx = -b / (2 * a)
    vy = c - b * b / (4 * a)
    in_range = 0 <= vx <= XMAX
    interior_max = (a < 0) and in_range
    rep = e.get("reported_optimum")
    eq_out.append({
        "key": e["key"], "label": e["label"], "group": e["group"], "source": e["source"],
        "a": a, "b": b, "c": c, "r2": e["r2"], "p": e["p"],
        "x_unit": e["x_unit"], "y_unit": e["y_unit"],
        "vertex_x": round(vx, 4), "vertex_y": round(vy, 4),
        "in_range": in_range, "interior_max": interior_max,
        "reported_optimum": rep,
        "delta": (round(vx - rep, 4) if isinstance(rep, (int, float)) else None),
        "status": ("match" if (isinstance(rep, (int, float)) and abs(vx - rep) <= 0.011)
                   else ("no_reported" if rep is None else "out_of_range" if not in_range else "mismatch")),
    })

fruit_like_groups = {"fruit_nutrient_removal", "fruit_size", "yield", "quality"}
fruit_opt = [e for e in eq_out if e["group"] in fruit_like_groups and e["interior_max"]]
lo = min(e["vertex_x"] for e in fruit_opt)
hi = max(e["vertex_x"] for e in fruit_opt)
recommended = {"low": round(lo, 2), "high": round(hi, 2),
               "low_exact": lo, "high_exact": hi,
               "low_source": [e["key"] for e in fruit_opt if e["vertex_x"] == lo][0],
               "high_source": [e["key"] for e in fruit_opt if e["vertex_x"] == hi][0],
               "matches_paper": round(lo, 2) == 0.63 and round(hi, 2) == 0.86}

# ---------- 2. treatment ladder & urea equivalence ----------
frac_N = paper["other_factors"]["urea_N_fraction"]
density = paper["other_factors"]["plants_per_ha"]
ladder = []
for t in paper["treatments"]:
    ladder.append({
        "id": t["id"], "urea": t["urea"], "pureN": t["pureN"],
        "check_pureN": round(t["urea"] * frac_N, 2) == t["pureN"],
        "pureN_per_ha": round(t["pureN"] * density, 0),
    })
use = {
    "urea_low": round(recommended["low"] / frac_N, 2),
    "urea_high": round(recommended["high"] / frac_N, 2),
    "pureN_ha_low": round(recommended["low"] * density, 0),
    "pureN_ha_high": round(recommended["high"] * density, 0),
    "urea_saving_vs_N5_pct": [round((recommended["low"] / frac_N / 3.0 - 1) * 100, 1),
                              round((recommended["high"] / frac_N / 3.0 - 1) * 100, 1)],
    "urea_saving_vs_N4_pct": [round((recommended["low"] / frac_N / 2.5 - 1) * 100, 1),
                              round((recommended["high"] / frac_N / 2.5 - 1) * 100, 1)],
    "urea_saving_vs_N3_pct": [round((recommended["low"] / frac_N / 2.0 - 1) * 100, 1),
                              round((recommended["high"] / frac_N / 2.0 - 1) * 100, 1)],
    "N2_inside": recommended["low"] <= 0.69 <= recommended["high"],
    "cited_ha_benchmark": "文中引用：柑橘园纯N投入一般 150–300 kg/hm²；三峡库区 2010 年平均 409.7 kg/hm²",
    "note": "0.63–0.86 kg/株 × 660 株/hm² = 416–568 kg 纯N/hm²，高于文中引用的 150–300 kg/hm² 经验值。",
}

# ---------- 3. percent change vs N0 for every table series ----------
def pct_change(series, vals):
    v0 = vals[0]["mean"]
    out = []
    for v in vals:
        out.append({
            "treat": v["treat"], "mean": v["mean"],
            "pct_vs_N0": (round((v["mean"] / v0 - 1) * 100, 1) if v0 else None),
        })
    # max/min treatment on raw mean
    mx = max(vals, key=lambda d: d["mean"])
    mn = min(vals, key=lambda d: d["mean"])
    out_max = {"treat": mx["treat"], "mean": mx["mean"]}
    out_min = {"treat": mn["treat"], "mean": mn["mean"]}
    return {"changes": out, "max": out_max, "min": out_min}


changes = {}
for tkey, tab in paper["tables"].items():
    if "series" not in tab:
        continue
    changes[tkey] = {}
    for s in tab["series"]:
        changes[tkey][s["key"]] = pct_change(s, s["values"])

# ---------- 4. claim checks against the text ----------
def mean_of(tkey, skey, treat_id):
    for s in paper["tables"][tkey]["series"]:
        if s["key"] == skey:
            for v in s["values"]:
                if v["treat"] == treat_id:
                    return v["mean"]
    raise KeyError((tkey, skey, treat_id))


def pct(a, b):
    return round((a / b - 1) * 100, 1)


claims = [
    {"claim": "土壤有机质 N4 vs N0 降低 42.4%", "reported": -42.4,
     "computed": pct(mean_of("T3_soil", "om", "N4"), mean_of("T3_soil", "om", "N0"))},
    {"claim": "土壤有机质 N5 vs N0 降低 44.1%", "reported": -44.1,
     "computed": pct(mean_of("T3_soil", "om", "N5"), mean_of("T3_soil", "om", "N0"))},
    {"claim": "速效钾 N3 vs N0 提高 113.7%", "reported": 113.7,
     "computed": pct(mean_of("T3_soil", "avK", "N3"), mean_of("T3_soil", "avK", "N0"))},
    {"claim": "速效钾 N3 vs N5 提高 41.3%", "reported": 41.3,
     "computed": pct(mean_of("T3_soil", "avK", "N3"), mean_of("T3_soil", "avK", "N5"))},
    {"claim": "可滴定酸 N5 vs N0 提高 19.7%", "reported": 19.7,
     "computed": pct(mean_of("T5_quality", "ta", "N5"), mean_of("T5_quality", "ta", "N0"))},
]
for c in claims:
    c["delta"] = round(c["computed"] - c["reported"], 2)
    c["pass"] = abs(c["delta"]) <= 0.15

# ---------- 5. correlation star consistency (n = 18) ----------
# two-tailed critical values for Pearson r, n=18 (df=16): p<.05 -> 0.468, p<.01 -> 0.590
CRIT_05, CRIT_01 = 0.468, 0.590
corr_checks = {}
for tkey in ("T7_corr_nutrient", "T8_corr_quality"):
    tab = paper["tables"][tkey]
    stars = []
    mismatches = []
    for ri, row in enumerate(tab["matrix_star"]):
        for ci, cell in enumerate(row):
            try:
                r = float(str(cell).replace("*", ""))
            except ValueError:
                continue
            n_star = str(cell).count("*")
            expect = 2 if abs(r) >= CRIT_01 else (1 if abs(r) >= CRIT_05 else 0)
            stars.append({"r": r, "stars": n_star, "expected": expect})
            if n_star != expect:
                mismatches.append({"row": ri, "col": ci, "r": r, "stars": n_star, "expected": expect})
    corr_checks[tkey] = {"name": tab["title"], "n_cells": len(stars),
                         "n_starred": sum(1 for s in stars if s["stars"] > 0),
                         "mismatches": mismatches,
                         "all_consistent": len(mismatches) == 0,
                         "critical_values": {"p05": CRIT_05, "p01": CRIT_01}}

# ---------- 6. fit-vs-observed spot check (non-significant fits) ----------
def pred(e, x):
    return e["a"] * x * x + e["b"] * x + e["c"]


spot = []
for key, x, observed, label in [
    ("yield", 0.69, 38.62, "N2 株产实测 38.62 kg/株（正文）"),
    ("removal_N", 0.69, 53.82, "N2 果实氮带走量实测 53.82 g/株（正文）"),
    ("vc", 0.69, None, "N2 Vc 实测值正文未给出数字（仅图10）"),
]:
    e = next(x for x in paper["equations"] if x["key"] == key)
    y = pred(e, x)
    spot.append({"key": key, "x": x, "predicted": round(y, 2), "observed": observed,
                 "label": label,
                 "residual_pct": (round((y / observed - 1) * 100, 1) if observed else None)})

# ---------- 7. assemble & write ----------
results = {
    "generated_by": "analysis/run_analysis.py",
    "equations": eq_out,
    "recommended": recommended,
    "treatment_ladder": ladder,
    "use": use,
    "changes": changes,
    "claim_checks": claims,
    "correlation_checks": corr_checks,
    "fit_vs_observed": spot,
    "counts": {
        "treatments": len(TREAT),
        "tables_transcribed": 8,
        "equations": len(eq_out),
        "equations_matched": sum(1 for e in eq_out if e["status"] == "match"),
    },
}

os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
json.dump(results, open(OUT_JSON, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
js = "window.REPORT_DATA = " + json.dumps({"paper": paper, "results": results},
                                          ensure_ascii=False) + ";\n"
open(OUT_JS, "w", encoding="utf-8").write(js)

print("recommended:", recommended["low"], "-", recommended["high"],
      "| matched:", results["counts"]["equations_matched"], "/", len(eq_out))
print("claim checks pass:", sum(1 for c in claims if c["pass"]), "/", len(claims))
for k, v in corr_checks.items():
    print("corr", k, "consistent:", v["all_consistent"], "starred:", v["n_starred"])
print("spot:", [(s["key"], s["predicted"], s["observed"]) for s in spot])
