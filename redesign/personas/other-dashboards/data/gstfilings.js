// =====================================================================
// GST Filings on Time (CY vs PY)
// Clustered columns by month for the current year (FY 2026-27): filings due, filed on time, delayed, not filed.
// The previous year (FY 2025-26) is drawn as trend lines over the columns for on time, delayed and not filed.
// Sample data below is generated (seeded) – replace buildSample() with real data.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
  const GSTINS = ["27AABCX1234F1Z5", "29AABCX1234F1Z1", "07AABCX1234F1Z9"];
  const RETURNS = ["GSTR-1", "GSTR-3B"];                        // returns due every month, per GSTIN
  const COL = { due: "#005EB8", ontime: "#2e9e5b", delayed: "#e9b300", notfiled: "#d64545" };
  const BARS = [["due", "Due"], ["ontime", "On time"], ["delayed", "Delayed"], ["notfiled", "Not filed"]];

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // rows: {year: CY|PY, gstin, m, ontime, delayed, notfiled}; due = ontime + delayed + notfiled
  function buildSample() {
    const r = rng(1234), rows = [];
    ["PY", "CY"].forEach(year => GSTINS.forEach((g, gi) => MONTHS.forEach((_, m) => RETURNS.forEach(() => {
      const u = r(), late = year === "CY" ? 0.2 : 0.3, miss = year === "CY" ? 0.06 : 0.12;      // CY is better than PY
      const k = u < miss ? "notfiled" : u < miss + late ? "delayed" : "ontime";
      let row = rows.find(x => x.year === year && x.gstin === g && x.m === m);
      if (!row) rows.push(row = { year, gstin: g, m, ontime: 0, delayed: 0, notfiled: 0 });
      row[k]++;
    }))));
    return rows;
  }
  const ALL = buildSample();
  const state = { view: "chart" };
  const rows = () => { const g = $("gstinFilter") ? $("gstinFilter").value : "all"; return ALL.filter(x => g === "all" || x.gstin === g); };
  const monthly = (rs, year) => MONTHS.map((_, m) => { const a = rs.filter(x => x.year === year && x.m === m), s = k => a.reduce((t, x) => t + x[k], 0); const o = { ontime: s("ontime"), delayed: s("delayed"), notfiled: s("notfiled") }; o.due = o.ontime + o.delayed + o.notfiled; return o; });
  const pct = (a) => { const d = a.reduce((s, x) => s + x.due, 0), o = a.reduce((s, x) => s + x.ontime, 0); return d ? o / d * 100 : null; };

  function renderCard() {
    if (!$("gstfCardValue")) return;
    const rs = rows(), cy = pct(monthly(rs, "CY")), py = pct(monthly(rs, "PY"));
    (window.KPI_STATUS = window.KPI_STATUS || {})["gstfCard"] = cy == null ? "ok" : cy >= 85 ? "ok" : cy >= 75 ? "warn" : "bad";
    $("gstfCardValue").innerHTML = `${cy == null ? "–" : cy.toFixed(1) + "%"} <span class="kpi-unit">CY on time</span>`;
    const d = cy != null && py != null ? cy - py : null;
    $("gstfCardSub").innerHTML = py == null ? "" : `PY ${py.toFixed(1)}% · <b class="${d >= 0 ? "ktdh-up" : "ktdh-down"}">${d >= 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)} pts</b>`;
  }

  function renderChart(cy, py) {
    const W = 960, H = 360, L = 56, R = 16, T = 30, B = 46, iw = W - L - R, ih = H - T - B;
    const maxV = Math.max(1, ...cy.map(x => x.due), ...py.map(x => Math.max(x.ontime, x.delayed, x.notfiled))), top = Math.ceil(maxV / 2) * 2 || 2, step = top <= 10 ? 2 : Math.ceil(top / 5);
    const y = v => T + ih - (v / top) * ih, slot = iw / MONTHS.length, bw = Math.min(22, slot / 5.4), gap = 3, gw = BARS.length * bw + (BARS.length - 1) * gap;
    const cx = (i, j) => L + slot * i + (slot - gw) / 2 + j * (bw + gap) + bw / 2;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="delay-svg" role="img" aria-label="GST filings by month">`;
    for (let v = 0; v <= top + 1e-9; v += step) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e6eaf2"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#5b6477">${v}</text>`;
    s += `<text transform="translate(14 ${T + ih / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="#5b6477">No. of filings</text>`;
    cy.forEach((m, i) => {
      BARS.forEach(([k, lab], j) => {
        const v = m[k], x = cx(i, j) - bw / 2;
        s += `<g><title>${MONTHS[i]} CY – ${lab}: ${v} filings</title><rect x="${x}" y="${y(v)}" width="${bw}" height="${T + ih - y(v)}" rx="2" fill="${COL[k]}"/><text x="${x + bw / 2}" y="${y(v) - 4}" text-anchor="middle" font-size="11" fill="#1c2233">${v}</text></g>`;
      });
      s += `<text x="${L + slot * i + slot / 2}" y="${H - 20}" text-anchor="middle" font-size="12" fill="#414a5e">${MONTHS[i]}</text>`;
    });
    // PY trend lines over the columns (on time, delayed, not filed), each through the matching bar of every month
    [["ontime", 1], ["delayed", 2], ["notfiled", 3]].forEach(([k, j]) => {
      const pts = py.map((m, i) => [cx(i, j), y(m[k])]);
      s += `<g><polyline points="${pts.map(p => p.join(",")).join(" ")}" fill="none" stroke="${COL[k]}" stroke-width="2.5" stroke-linejoin="round"/>` +
        pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#fff" stroke="${COL[k]}" stroke-width="2"><title>${MONTHS[i]} PY – ${BARS[j][1]}: ${py[i][k]} filings</title></circle>`).join("") + `</g>`;
    });
    $("gstfChart").innerHTML = s + "</svg>";
    $("gstfLegend").innerHTML = BARS.map(([k, lab]) => `<span><i style="background:${COL[k]}"></i>${lab} (CY)</span>`).join("") +
      `<span><i class="lg-line"></i>PY trend (lines: on time, delayed, not filed)</span>`;
  }

  function renderTable(cy, py) {
    const t = (a, k) => a.reduce((s, x) => s + x[k], 0);
    $("gstfTable").innerHTML = `<thead><tr><th>Month</th><th>Due (CY)</th><th>On time (CY)</th><th>Delayed (CY)</th><th>Not filed (CY)</th><th>On time (PY)</th><th>Delayed (PY)</th><th>Not filed (PY)</th></tr></thead>
      <tbody>${MONTHS.map((mn, i) => `<tr><td>${mn}</td><td>${cy[i].due}</td><td>${cy[i].ontime}</td><td>${cy[i].delayed}</td><td>${cy[i].notfiled}</td><td>${py[i].ontime}</td><td>${py[i].delayed}</td><td>${py[i].notfiled}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td><b>Total</b></td><td><b>${t(cy, "due")}</b></td><td><b>${t(cy, "ontime")}</b></td><td><b>${t(cy, "delayed")}</b></td><td><b>${t(cy, "notfiled")}</b></td><td><b>${t(py, "ontime")}</b></td><td><b>${t(py, "delayed")}</b></td><td><b>${t(py, "notfiled")}</b></td></tr></tfoot>`;
  }

  function render() {
    renderCard();
    if (!$("gstfChart")) return;
    const rs = rows(), cy = monthly(rs, "CY"), py = monthly(rs, "PY");
    renderChart(cy, py); renderTable(cy, py);
    $("gstfChartView").hidden = state.view !== "chart"; $("gstfTableView").hidden = state.view !== "table";
  }
  const seg = $("gstfViewToggle");
  if (seg) seg.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); state.view = b.dataset.value; render();
  });
  document.addEventListener("filterschange", render);
  render();
})();
