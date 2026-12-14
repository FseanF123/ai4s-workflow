/* ai4s-workflow · 图表与表格渲染（原生 SVG，无外部依赖） */
(function () {
  "use strict";
  var DATA = window.REPORT_DATA;
  if (!DATA) { return; }
  var P = DATA.paper, R = DATA.results;

  var NS = "http://www.w3.org/2000/svg";
  var C = {
    ink: "#16211c", ink2: "#3c4a43", muted: "#6f7c75", axis: "#9aa7a0",
    grid: "#eef1ec", line: "#d7dfd8", green: "#2f7d4f", greenDeep: "#1f5c39",
    orange: "#e0863a", violet: "#7353b8", red: "#c0504d", blue: "#2f6f9f", slate: "#94a3b8"
  };
  var GROUP_COLOR = {
    fruit_nutrient_removal: "#2f7d4f", fruit_size: "#e0863a", yield: "#b45309",
    quality: "#7353b8", vegetative: "#94a3b8"
  };
  var GROUP_LABEL = {
    fruit_nutrient_removal: "果实养分带走量", fruit_size: "果形", yield: "产量",
    quality: "品质", vegetative: "营养生长"
  };
  var TREAT_COLOR = { N0: "#c9d6cf", N1: "#a9c7b4", N2: "#2f7d4f", N3: "#7fb494", N4: "#d9a066", N5: "#c26b4a" };

  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) { Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); }
    if (parent) { parent.appendChild(e); }
    return e;
  }
  function svgText(parent, x, y, str, attrs) {
    var t = svgEl("text", Object.assign({ x: x, y: y, "font-size": 11, fill: C.ink2 }, attrs || {}), parent);
    t.textContent = str;
    return t;
  }
  function fmt(v, d) { return (v === null || v === undefined) ? "—" : Number(v).toFixed(d === undefined ? 2 : d); }
  function signed(v, d) { var s = fmt(Math.abs(v), d); return (v > 0 ? "+" : v < 0 ? "−" : "") + s; }

  function niceTicks(min, max, count) {
    var span = max - min, step = span / count;
    var mag = Math.pow(10, Math.floor(Math.log10(step)));
    var norm = step / mag, cand;
    if (norm <= 1) cand = 1; else if (norm <= 2) cand = 2; else if (norm <= 2.5) cand = 2.5; else if (norm <= 5) cand = 5; else cand = 10;
    step = cand * mag;
    var ticks = [], t = Math.ceil(min / step) * step;
    for (; t <= max + step * 0.001; t += step) { ticks.push(Math.round(t / step) * step); }
    return { ticks: ticks, step: step };
  }

  function clear(node) { while (node.firstChild) { node.removeChild(node.firstChild); } }

  /* ================= 1. curve ================= */
  var curveSel = document.getElementById("curveSel");
  var curveChart = document.getElementById("curveChart");
  var curveEq = document.getElementById("curveEq");
  var curveNote = document.getElementById("curveNote");

  R.equations.forEach(function (e) {
    var o = document.createElement("option");
    o.value = e.key;
    o.textContent = e.label + " · " + e.source + (e.group === "vegetative" ? "（营养生长）" : "");
    curveSel.appendChild(o);
  });

  function renderCurve() {
    var key = curveSel.value || "yield";
    var e = R.equations.filter(function (x) { return x.key === key; })[0];
    if (!e) return;
    clear(curveChart);
    var W = 520, H = 330, mL = 56, mR = 18, mT = 26, mB = 56;
    var iw = W - mL - mR, ih = H - mT - mB;
    var xmax = 1.5;
    var f = function (x) { return e.a * x * x + e.b * x + e.c; };
    var ys = [], i, x, y, N = 120;
    for (i = 0; i <= N; i++) { x = xmax * i / N; ys.push(f(x)); }
    var ymin = Math.min.apply(null, ys), ymax = Math.max.apply(null, ys);
    var pad = (ymax - ymin) * 0.14 || 1;
    ymin -= pad; ymax += pad;
    var nt = niceTicks(ymin, ymax, 4);
    ymin = Math.min(ymin, nt.ticks[0]); ymax = Math.max(ymax, nt.ticks[nt.ticks.length - 1]);
    var sx = function (v) { return mL + v / xmax * iw; };
    var sy = function (v) { return mT + (ymax - v) / (ymax - ymin) * ih; };

    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": e.label + " 响应曲线" }, curveChart);

    // recommended band
    var rec = R.recommended;
    svgEl("rect", { x: sx(rec.low), y: mT, width: sx(rec.high) - sx(rec.low), height: ih, fill: "rgba(47,125,79,.10)" }, svg);
    svgText(svg, (sx(rec.low) + sx(rec.high)) / 2, mT + 13, "推荐 0.63–0.86", { "font-size": 10, fill: C.greenDeep, "text-anchor": "middle", "font-weight": 600 });

    // grid + y ticks
    nt.ticks.forEach(function (t) {
      svgEl("line", { x1: mL, x2: W - mR, y1: sy(t), y2: sy(t), stroke: C.grid, "stroke-width": 1 }, svg);
      svgText(svg, mL - 8, sy(t) + 4, fmt(t, Math.abs(nt.step) < 0.1 ? 1 : 0), { "text-anchor": "end", "font-size": 10.5, fill: C.muted });
    });
    // x ticks 0..1.5
    [0, 0.3, 0.6, 0.9, 1.2, 1.5].forEach(function (t) {
      svgEl("line", { x1: sx(t), x2: sx(t), y1: mT + ih, y2: mT + ih + 4, stroke: C.axis, "stroke-width": 1 }, svg);
      svgText(svg, sx(t), mT + ih + 17, t.toFixed(1), { "text-anchor": "middle", "font-size": 10.5, fill: C.muted });
    });
    // treatment ticks + names
    P.treatments.forEach(function (t) {
      svgEl("line", { x1: sx(t.pureN), x2: sx(t.pureN), y1: mT, y2: mT + ih, stroke: "rgba(111,124,117,.18)", "stroke-width": 1, "stroke-dasharray": "2 4" }, svg);
      var lab = svgText(svg, sx(t.pureN), mT + ih + 30, t.id, { "text-anchor": "end", "font-size": 9.5, fill: C.muted, transform: "rotate(-42 " + sx(t.pureN) + " " + (mT + ih + 30) + ")" });
    });
    // axis
    svgEl("line", { x1: mL, x2: W - mR, y1: mT + ih, y2: mT + ih, stroke: C.axis, "stroke-width": 1.2 }, svg);
    svgEl("line", { x1: mL, x2: mL, y1: mT, y2: mT + ih, stroke: C.axis, "stroke-width": 1.2 }, svg);
    svgText(svg, mL + iw / 2, H - 6, "施氮量（纯 N，kg/株）", { "text-anchor": "middle", "font-size": 11, fill: C.muted });
    svgText(svg, mL - 8, 14, e.y_unit, { "text-anchor": "end", "font-size": 10, fill: C.muted });

    // curve
    var d = "";
    for (i = 0; i <= N; i++) {
      x = xmax * i / N; y = f(x);
      d += (i ? " L " : "M ") + sx(x).toFixed(1) + " " + sy(y).toFixed(1);
    }
    svgEl("path", {
      d: d, fill: "none", stroke: C.greenDeep, "stroke-width": 2.2,
      "stroke-dasharray": (e.p !== null && e.p > 0.05) ? "6 4" : "none"
    }, svg);

    // vertex
    if (e.interior_max) {
      var vx = sx(e.vertex_x), vy = sy(f(e.vertex_x));
      svgEl("line", { x1: vx, x2: vx, y1: vy, y2: mT + ih, stroke: C.green, "stroke-width": 1, "stroke-dasharray": "3 3" }, svg);
      svgEl("circle", { cx: vx, cy: vy, r: 5.2, fill: C.orange, stroke: "#fff", "stroke-width": 1.5 }, svg);
      var anchor = (vx > W - mR - 96) ? "end" : "start";
      var tx = vx + (anchor === "end" ? -8 : 8), ty = vy - 10;
      svgText(svg, tx, ty, "x* = " + fmt(e.vertex_x, 3), { "font-size": 11, "font-weight": 700, fill: C.ink, "text-anchor": anchor });
    } else if (e.in_range) {
      var vx2 = sx(e.vertex_x), vy2 = sy(f(e.vertex_x));
      svgEl("circle", { cx: vx2, cy: vy2, r: 4.5, fill: C.slate }, svg);
    }

    // equation box
    clear(curveEq);
    var eq = "y = " + e.a + "x² " + (e.b >= 0 ? "+ " : "− ") + Math.abs(e.b) + "x " + (e.c >= 0 ? "+ " : "− ") + Math.abs(e.c);
    var span = function (html, cls) { var s = document.createElement("span"); s.className = cls || ""; s.innerHTML = html; curveEq.appendChild(s); };
    span(eq, "eq");
    span("x：纯 N kg/株 · y：" + e.y_unit);
    span("R² = " + e.r2 + " · P = " + (e.p === null ? "未报告" : e.p));
    if (e.interior_max) span("复算顶点 <b>x* = " + fmt(e.vertex_x, 3) + "</b>（y* = " + fmt(e.vertex_y, 2) + "）");
    if (e.reported_optimum !== null) {
      span("原文最适 <b>" + e.reported_optimum + "</b>" + (e.status === "match" ? " <span class='badge ok'>一致</span>" : " <span class='badge warn'>待复核</span>"));
    } else {
      span("<span class='badge neutral'>原文未报告最适值</span>");
    }
    if (e.p !== null && e.p > 0.05) span("<span class='badge warn'>拟合不显著（P&gt;0.05）</span>");

    var note = "来源：" + e.source + "。虚线竖线标出 6 个试验处理对应的纯 N 水平（N0–N5：0、0.46、0.69、0.92、1.15、1.38 kg/株）。";
    if (e.p !== null && e.p > 0.05) note += " 该方程 P = " + e.p + "，曲线仅作趋势参考，不应把顶点当作统计显著的精确最优点。";
    if (!e.in_range) note += " 顶点 x* = " + fmt(e.vertex_x, 2) + " 超出试验范围 0–1.38 kg/株，不能外推。";
    if (!e.interior_max && e.in_range) note += " 方程开口向上（a > 0），在试验范围内没有内部极大值。";
    curveNote.textContent = note;
  }
  curveSel.addEventListener("change", renderCurve);

  /* ================= 2. bars ================= */
  var barSel = document.getElementById("barSel");
  var barChart = document.getElementById("barChart");
  var barChips = document.getElementById("barChips");

  var TABLE_ORDER = [
    ["T3_soil", "表3 土壤"],
    ["T5_quality", "表5 品质"],
    ["T4_shape", "表4 果形"],
    ["T6_color", "表6 果色"],
    ["T1_shoot_uptake", "表1 枝梢养分"]
  ];
  TABLE_ORDER.forEach(function (pair) {
    var tkey = pair[0], tab = P.tables[tkey];
    if (!tab || !tab.series) return;
    var og = document.createElement("optgroup");
    og.label = pair[1];
    tab.series.forEach(function (s) {
      var o = document.createElement("option");
      o.value = tkey + "|" + s.key;
      var prefix = s.group ? s.group + " · " : "";
      o.textContent = prefix + s.label + (s.unit ? "（" + s.unit + "）" : "");
      og.appendChild(o);
    });
    barSel.appendChild(og);
  });
  barSel.value = "T3_soil|om";

  function renderBars() {
    var parts = (barSel.value || "T3_soil|om").split("|");
    var tkey = parts[0], skey = parts[1];
    var tab = P.tables[tkey];
    var s = tab.series.filter(function (x) { return x.key === skey; })[0];
    if (!s) return;
    clear(barChart);
    var W = 520, H = 330, mL = 56, mR = 14, mT = 34, mB = 50;
    var iw = W - mL - mR, ih = H - mT - mB;
    var vals = s.values;
    var ymax = 0;
    vals.forEach(function (v) { ymax = Math.max(ymax, v.mean + v.sd); });
    ymax *= 1.16;
    var nt = niceTicks(0, ymax, 4);
    ymax = Math.max(ymax, nt.ticks[nt.ticks.length - 1]);
    var sy = function (v) { return mT + (ymax - v) / ymax * ih; };
    var band = iw / vals.length;
    var bw = band * 0.56;
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": s.label + " 处理效应" }, barChart);

    nt.ticks.forEach(function (t) {
      svgEl("line", { x1: mL, x2: W - mR, y1: sy(t), y2: sy(t), stroke: C.grid, "stroke-width": 1 }, svg);
      svgText(svg, mL - 8, sy(t) + 4, fmt(t, (Math.abs(nt.step) < 0.1 ? 2 : (Math.abs(nt.step) < 1 ? 1 : 0))), { "text-anchor": "end", "font-size": 10.5, fill: C.muted });
    });
    svgEl("line", { x1: mL, x2: W - mR, y1: mT + ih, y2: mT + ih, stroke: C.axis, "stroke-width": 1.2 }, svg);
    svgEl("line", { x1: mL, x2: mL, y1: mT, y2: mT + ih, stroke: C.axis, "stroke-width": 1.2 }, svg);
    svgText(svg, mL - 8, 16, s.unit ? "单位：" + s.unit : "", { "text-anchor": "end", "font-size": 10, fill: C.muted });
    svgText(svg, mL + iw / 2, H - 6, "处理（N0–N5；纯 N 0–1.38 kg/株）", { "text-anchor": "middle", "font-size": 11, fill: C.muted });

    vals.forEach(function (v, i) {
      var xc = mL + band * (i + 0.5);
      var x0 = xc - bw / 2;
      var top = sy(v.mean);
      var h = sy(0) - top;
      svgEl("rect", { x: x0, y: top, width: bw, height: h, rx: 4, fill: TREAT_COLOR[v.treat] || C.green }, svg);
      // error bar
      var y1 = sy(v.mean + v.sd), y2 = sy(Math.max(0, v.mean - v.sd));
      svgEl("line", { x1: xc, x2: xc, y1: y1, y2: y2, stroke: C.ink2, "stroke-width": 1.1 }, svg);
      svgEl("line", { x1: xc - 6, x2: xc + 6, y1: y1, y2: y1, stroke: C.ink2, "stroke-width": 1.1 }, svg);
      svgEl("line", { x1: xc - 6, x2: xc + 6, y1: y2, y2: y2, stroke: C.ink2, "stroke-width": 1.1 }, svg);
      // value + letter
      var dec = (Math.abs(v.mean) >= 100) ? 1 : 2;
      var valLabel = fmt(v.mean, dec) + (v.letter ? " " + v.letter : "");
      svgText(svg, xc, y1 - 7, valLabel, { "text-anchor": "middle", "font-size": 10.5, "font-weight": 600, fill: C.ink });
      // x label
      svgText(svg, xc, mT + ih + 16, v.treat, { "text-anchor": "middle", "font-size": 10.5, fill: C.ink2, "font-weight": 600 });
    });

    // chips: pct vs N0
    clear(barChips);
    var ch = R.changes[tkey] && R.changes[tkey][skey];
    if (ch) {
      ch.changes.forEach(function (c) {
        if (c.treat === "N0") return;
        var sp = document.createElement("span");
        sp.className = "mini-chip";
        var pctTxt = c.pct_vs_N0 === null ? "—" : signed(c.pct_vs_N0, 1) + "%";
        sp.innerHTML = c.treat + " <b>" + pctTxt + "</b>";
        barChips.appendChild(sp);
      });
      var hi = document.createElement("span");
      hi.className = "mini-chip";
      hi.innerHTML = "最高 <b>" + ch.max.treat + "</b>（" + fmt(ch.max.mean, 2) + "）· 最低 <b>" + ch.min.treat + "</b>（" + fmt(ch.min.mean, 2) + "）";
      barChips.appendChild(hi);
    }
  }
  barSel.addEventListener("change", renderBars);

  /* ================= 3. heatmap ================= */
  var heatChart = document.getElementById("heatChart");
  var heatNote = document.getElementById("heatNote");
  var heatSeg = document.getElementById("heatSeg");

  function mix(a, b, t) {
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * t) + "," + Math.round(a[1] + (b[1] - a[1]) * t) + "," + Math.round(a[2] + (b[2] - a[2]) * t) + ")";
  }
  function heatBg(r) {
    var a = Math.min(1, Math.abs(r) / 0.9) * 0.88;
    return r >= 0 ? mix([255, 255, 255], [192, 80, 77], a) : mix([255, 255, 255], [47, 111, 159], a);
  }

  var SHORT_ROWS = {
    "春梢叶氮含量 Nitrogen content in spring leaves": "春梢叶氮",
    "秋梢叶氮含量 Nitrogen content in autumn leaves": "秋梢叶氮",
    "碱解氮含量 Available Nitrogen content": "碱解氮",
    "碱解氮含量 Available nitrogen content": "碱解氮"
  };
  var SHORT_T7 = ["N 含量", "P₂O₅ 含量", "K₂O 含量", "N 带走", "P₂O₅ 带走", "K₂O 带走"];
  var SHORT_T8 = ["TSS", "TA", "固酸比", "Vc", "花色苷", "果皮厚度", "产量"];

  function renderHeat(tkey) {
    var tab = P.tables[tkey];
    if (!tab) return;
    clear(heatChart);
    var cols = (tkey === "T7_corr_nutrient") ? SHORT_T7 : SHORT_T8;
    var wrap = document.createElement("div");
    wrap.style.overflowX = "auto";
    var table = document.createElement("table");
    table.style.borderCollapse = "separate";
    table.style.borderSpacing = "4px";
    table.style.width = "100%";
    table.style.fontSize = "12px";
    table.style.marginTop = "4px";
    // header
    var tr = document.createElement("tr");
    var th0 = document.createElement("th");
    th0.style.padding = "4px 6px";
    tr.appendChild(th0);
    cols.forEach(function (c) {
      var th = document.createElement("th");
      th.textContent = c;
      th.style.fontSize = "11px";
      th.style.fontWeight = "600";
      th.style.color = C.muted;
      th.style.padding = "4px 4px";
      th.style.whiteSpace = "nowrap";
      tr.appendChild(th);
    });
    table.appendChild(tr);
    tab.matrix_star.forEach(function (row, ri) {
      var tr2 = document.createElement("tr");
      var th = document.createElement("th");
      th.textContent = SHORT_ROWS[tab.rows[ri]] || tab.rows[ri];
      th.style.textAlign = "right";
      th.style.fontWeight = "600";
      th.style.fontSize = "11.5px";
      th.style.color = C.ink2;
      th.style.padding = "4px 8px 4px 2px";
      th.style.whiteSpace = "nowrap";
      tr2.appendChild(th);
      row.forEach(function (cell, ci) {
        var r = parseFloat(String(cell).replace("*", ""));
        var td = document.createElement("td");
        td.textContent = cell;
        td.title = tab.rows[ri] + " × " + (tab.cols[ci] || cols[ci]) + " : r = " + cell;
        var a = Math.min(1, Math.abs(r) / 0.9) * 0.88;
        td.style.background = heatBg(r);
        td.style.color = a > 0.55 ? "#ffffff" : C.ink;
        td.style.textAlign = "center";
        td.style.padding = "9px 6px";
        td.style.borderRadius = "8px";
        td.style.fontVariantNumeric = "tabular-nums";
        td.style.fontWeight = String(cell).indexOf("*") >= 0 ? "700" : "500";
        td.style.minWidth = "46px";
        tr2.appendChild(td);
      });
      table.appendChild(tr2);
    });
    wrap.appendChild(table);
    heatChart.appendChild(wrap);

    // legend
    var legend = document.createElement("div");
    legend.style.display = "flex";
    legend.style.alignItems = "center";
    legend.style.gap = "8px";
    legend.style.marginTop = "10px";
    legend.style.fontSize = "11.5px";
    legend.style.color = C.muted;
    legend.innerHTML = "<span>−1</span><span style='display:inline-block;width:90px;height:8px;border-radius:4px;background:linear-gradient(90deg," + heatBg(-0.9) + ",#ffffff," + heatBg(0.9) + ")'></span><span>+1</span><span style='margin-left:8px'>颜色越深，|r| 越大；* P&lt;0.05，** P&lt;0.01（n = 18）</span>";
    heatChart.appendChild(legend);

    // note
    var list = [];
    tab.matrix_star.forEach(function (row, ri) {
      row.forEach(function (cell, ci) {
        if (String(cell).indexOf("*") >= 0) {
          list.push((SHORT_ROWS[tab.rows[ri]] || tab.rows[ri]) + " × " + cols[ci] + "：" + cell);
        }
      });
    });
    heatNote.textContent = tab.title + "。显著项 " + list.length + " 个：" + list.join("；") + "。";
  }
  heatSeg.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("button") : null;
    if (!b) return;
    Array.prototype.forEach.call(heatSeg.querySelectorAll("button"), function (x) { x.classList.remove("on"); });
    b.classList.add("on");
    renderHeat(b.getAttribute("data-key"));
  });

  /* ================= 4. optima ladder ================= */
  var ladderChart = document.getElementById("ladderChart");

  function renderLadder() {
    clear(ladderChart);
    var rows = R.equations;
    var W = 520, mL = 148, mR = 56, mT = 34, mB = 34, rh = 27;
    var H = mT + rows.length * rh + mB;
    var iw = W - mL - mR;
    var xmax = 1.45;
    var sx = function (v) { return mL + Math.min(v, xmax) / xmax * iw; };
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "最优点阶梯图" }, ladderChart);

    // band
    var rec = R.recommended;
    svgEl("rect", { x: sx(rec.low), y: mT - 8, width: sx(rec.high) - sx(rec.low), height: rows.length * rh + 10, fill: "rgba(47,125,79,.10)" }, svg);
    svgText(svg, (sx(rec.low) + sx(rec.high)) / 2, 14, "推荐区间 0.63–0.86", { "text-anchor": "middle", "font-size": 10, fill: C.greenDeep, "font-weight": 600 });

    // x grid
    [0, 0.3, 0.6, 0.9, 1.2, 1.4].forEach(function (t) {
      svgEl("line", { x1: sx(t), x2: sx(t), y1: mT - 8, y2: mT + rows.length * rh, stroke: C.grid, "stroke-width": 1 }, svg);
      svgText(svg, sx(t), mT + rows.length * rh + 16, t.toFixed(1), { "text-anchor": "middle", "font-size": 10, fill: C.muted });
    });
    svgText(svg, mL + iw / 2, H - 3, "最适纯 N（kg/株）", { "text-anchor": "middle", "font-size": 10.5, fill: C.muted });

    rows.forEach(function (e, i) {
      var y = mT + i * rh + rh / 2;
      var lab = svgText(svg, mL - 10, y + 4, e.label, { "text-anchor": "end", "font-size": 11.2, fill: C.ink2 });
      if (e.interior_max) {
        var x = sx(e.vertex_x);
        svgEl("line", { x1: mL, x2: x, y1: y, y2: y, stroke: "#e3e9e3", "stroke-width": 2.5 }, svg);
        svgEl("circle", { cx: x, cy: y, r: 4.6, fill: GROUP_COLOR[e.group] || C.green }, svg);
        svgText(svg, x + 8, y + 3.8, fmt(e.vertex_x, 3), { "font-size": 10.5, fill: C.ink, "font-weight": 600 });
      } else {
        var msg = (!e.in_range && e.a < 0) ? ("超范围（x*=" + fmt(e.vertex_x, 2) + "）") : "无内部极大值（a>0）";
        svgText(svg, mL + 4, y + 3.8, msg, { "font-size": 10.2, fill: C.muted, "font-style": "italic" });
      }
    });

    // legend
    var lg = document.createElement("div");
    lg.className = "legend";
    var keys = ["fruit_nutrient_removal", "yield", "fruit_size", "quality", "vegetative"];
    lg.innerHTML = keys.map(function (k) {
      return "<span><i style='background:" + GROUP_COLOR[k] + "'></i>" + GROUP_LABEL[k] + "</span>";
    }).join("");
    ladderChart.appendChild(lg);
  }

  /* ================= 5. tables ================= */
  function badge(status) {
    if (status === "match") return "<span class='badge ok'>一致</span>";
    if (status === "no_reported") return "<span class='badge neutral'>原文未报告</span>";
    if (status === "out_of_range") return "<span class='badge warn'>超范围</span>";
    return "<span class='badge bad'>不一致</span>";
  }

  (function fillOptima() {
    var tb = document.getElementById("optimaBody");
    if (!tb) return;
    R.equations.forEach(function (e) {
      var tr = document.createElement("tr");
      var pTxt = (e.p === null) ? "P 未报告" : "P=" + e.p;
      tr.innerHTML =
        "<td><strong>" + e.label + "</strong></td>" +
        "<td>" + e.source + " · R²=" + e.r2 + " · " + pTxt + "</td>" +
        "<td class='num'>" + (e.reported_optimum === null ? "—" : e.reported_optimum) + "</td>" +
        "<td class='num'>" + fmt(e.vertex_x, 3) + "</td>" +
        "<td class='num'>" + (e.delta === null ? "—" : signed(e.delta, 3)) + "</td>" +
        "<td>" + badge(e.status) + "</td>";
      tb.appendChild(tr);
    });
  })();

  (function fillClaims() {
    var tb = document.getElementById("claimsBody");
    if (!tb) return;
    R.claim_checks.forEach(function (c) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + c.claim + "</td>" +
        "<td class='num'>" + signed(c.reported, 1) + "%</td>" +
        "<td class='num'>" + signed(c.computed, 1) + "%</td>" +
        "<td>" + (c.pass ? "<span class='badge ok'>通过</span>" : "<span class='badge bad'>复核</span>") + "</td>";
      tb.appendChild(tr);
    });
  })();

  (function fillSpot() {
    var tb = document.getElementById("spotBody");
    if (!tb) return;
    R.fit_vs_observed.forEach(function (s) {
      var e = R.equations.filter(function (x) { return x.key === s.key; })[0];
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + (e ? e.label : s.key) + "（x = " + s.x + "）</td>" +
        "<td class='num'>" + fmt(s.predicted, 2) + "</td>" +
        "<td class='num'>" + (s.observed === null ? "—" : fmt(s.observed, 2)) + "</td>" +
        "<td class='num'>" + (s.residual_pct === null ? "—" : signed(s.residual_pct, 1) + "%") + "</td>";
      tb.appendChild(tr);
    });
  })();

  (function fillCorr() {
    var box = document.getElementById("corrSummary");
    if (!box) return;
    var html = "<div style='display:grid;gap:8px'>";
    Object.keys(R.correlation_checks).forEach(function (k) {
      var c = R.correlation_checks[k];
      html += "<div style='display:flex;justify-content:space-between;gap:12px;align-items:center;font-size:13px;color:var(--ink-2);background:#fafbf9;border:1px solid var(--line-2);border-radius:10px;padding:9px 12px'>" +
        "<span>" + c.name.replace(/^表\d+\s*/, "") + "</span>" +
        "<span><b>" + c.n_starred + "</b> 个显著 / " + c.n_cells + " 格 · " +
        (c.all_consistent ? "<span class='badge ok'>星号一致</span>" : "<span class='badge bad'>星号不一致</span>") +
        "</span></div>";
    });
    html += "</div>";
    html += "<p class='note-line'>按 n = 18（df = 16）的 Pearson 临界值校验：|r| ≥ 0.468 记 *，≥ 0.590 记 **；<code>results.json.correlation_checks</code> 中逐格记录。</p>";
    box.innerHTML = html;
  })();

  /* ================= init ================= */
  curveSel.value = "yield";
  renderCurve();
  renderBars();
  renderHeat("T7_corr_nutrient");
  renderLadder();
})();
