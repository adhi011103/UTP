// =====================================================================
// Cash Paid in One GSTIN vs ITC Accumulating in Another (State-wise ITC Rebalancing)
// Clustered columns by state: utilised ITC (closing), cash paid (regular + RCM) and cash ledger balance, ₹ Cr.
// Table view: the same figures with cash paid split into regular and RCM.
// Sample data below is hand-set – replace SAMPLE with real data.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const SERIES = [
    { key: "itc", label: "Utilised ITC (closing)", color: "#2e9e5b" },
    { key: "cash", label: "Cash paid (regular + RCM)", color: "#d64545" },
    { key: "ledger", label: "Cash ledger balance", color: "#9db8ee" },
  ];
  // ₹ Cr per state/GSTIN. cash = regular + rcm
  const SAMPLE = [
    { state: "Maharashtra", code: "MH", gstin: "27AABCX1234F1Z5", itc: 0.62, regular: 1.31, rcm: 0.17, ledger: 0.31 },
    { state: "Karnataka", code: "KA", gstin: "29AABCX1234F1Z1", itc: 1.85, regular: 0.29, rcm: 0.05, ledger: 0.12 },
    { state: "Delhi", code: "DL", gstin: "07AABCX1234F1Z9", itc: 1.12, regular: 0.86, rcm: 0.09, ledger: 0.22 },
  ].map(x => ({ ...x, cash: x.regular + x.rcm }));
  const state = { view: "chart" };
  const rows = () => { const g = $("gstinFilter") ? $("gstinFilter").value : "all"; return SAMPLE.filter(x => g === "all" || x.gstin === g); };
  const f2 = v => v.toFixed(2);

  // ITC that could move from states with surplus ITC to states paying cash
  function rebalance(r) {
    const surplus = r.reduce((s, x) => s + Math.max(0, x.itc - x.cash), 0), deficit = r.reduce((s, x) => s + Math.max(0, x.cash - x.itc), 0);
    return Math.min(surplus, deficit);
  }

  function renderCard() {
    if (!$("rebalCardValue")) return;
    const r = rows(), rb = rebalance(r);
    (window.KPI_STATUS = window.KPI_STATUS || {})["rebalCard"] = rb > 0.5 ? "bad" : rb > 0.2 ? "warn" : "ok";
    $("rebalCardValue").innerHTML = `₹ ${f2(rb)} Cr <span class="kpi-unit">could be rebalanced</span>`;
    $("rebalCardSub").textContent = `Cash paid ₹ ${f2(r.reduce((s, x) => s + x.cash, 0))} Cr · closing ITC ₹ ${f2(r.reduce((s, x) => s + x.itc, 0))} Cr`;
  }

  function renderChart(r) {
    const W = 900, H = 340, L = 64, Rm = 16, T = 28, B = 56, iw = W - L - Rm, ih = H - T - B;
    const maxV = Math.max(0.1, ...r.flatMap(x => SERIES.map(s => x[s.key]))), step = [0.1, 0.2, 0.25, 0.5, 1, 2, 5].find(s => maxV / s <= 5) || 5, top = Math.ceil(maxV / step) * step;
    const y = v => T + ih - (v / top) * ih, slot = iw / r.length, bw = Math.min(48, slot / 4.6), gap = 6;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="delay-svg" role="img" aria-label="ITC and cash by state">`;
    for (let v = 0; v <= top + 1e-9; v += step) s += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" stroke="#e6eaf2"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#5b6477">${v.toFixed(2)}</text>`;
    s += `<text transform="translate(16 ${T + ih / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="#5b6477">Value (₹ Cr)</text>`;
    r.forEach((st, i) => {
      const gw = SERIES.length * bw + (SERIES.length - 1) * gap, x0 = L + slot * i + (slot - gw) / 2;
      SERIES.forEach((se, j) => {
        const v = st[se.key], x = x0 + j * (bw + gap);
        s += `<g><title>${st.state} – ${se.label}: ₹ ${f2(v)} Cr</title><rect x="${x}" y="${y(v)}" width="${bw}" height="${T + ih - y(v)}" rx="3" fill="${se.color}"/><text x="${x + bw / 2}" y="${y(v) - 6}" text-anchor="middle" font-size="12" font-weight="500" fill="#1c2233">${f2(v)}</text></g>`;
      });
      s += `<text x="${L + slot * i + slot / 2}" y="${H - 22}" text-anchor="middle" font-size="13" fill="#414a5e">${st.code}</text>`;
    });
    $("rebalChart").innerHTML = s + "</svg>";
    $("rebalLegend").innerHTML = SERIES.map(se => `<span><i style="background:${se.color}"></i>${se.label}</span>`).join("");
  }


  // ---------- India map: utilised ITC (closing) by state, light red = low, dark red = high ----------
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const STOPS = ["#fbd9d9", "#d64545", "#7a1020"].map(hex);
  const shade = t => { const k = Math.min(1, Math.max(0, t)) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(k)), f = k - i; return "#" + STOPS[i].map((c, j) => Math.round(c + (STOPS[i + 1][j] - c) * f).toString(16).padStart(2, "0")).join(""); };
  function renderMap(r) {
    const M = window.INDIA_MAP; if (!M || !$("rebalMap")) return;
    const byName = new Map(r.map(x => [x.state, x])), vals = r.map(x => x.itc), lo = Math.min(...vals), hi = Math.max(...vals);
    const tone = v => hi > lo ? 0.12 + 0.88 * (v - lo) / (hi - lo) : 0.7;
    const centre = d => { const n = d.match(/-?\d+\.?\d*/g).map(Number); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); } return [(x0 + x1) / 2, (y0 + y1) / 2]; };
    let paths = "", marks = "";
    M.states.forEach(st => {
      const x = byName.get(st.name), fill = x ? shade(tone(x.itc)) : "#e9edf4";
      paths += `<path d="${st.d}" fill="${fill}" stroke="#fff" stroke-width="1" stroke-linejoin="round">${x ? `<title>${x.state} – ${x.code}: utilised ITC (closing) ₹ ${f2(x.itc)} Cr</title>` : ""}</path>`;
      if (x) {
        const [cx, cy] = centre(st.d), small = x.code === "DL", lx = small ? cx + 40 : cx, ly = small ? cy - 22 : cy;
        const light = tone(x.itc) < 0.45;
        if (small) marks += `<circle cx="${cx}" cy="${cy}" r="8" fill="#d64545" fill-opacity=".35" stroke="#1c2233" stroke-width="2.5"/><line x1="${cx + 4}" y1="${cy - 4}" x2="${lx - 4}" y2="${ly + 4}" stroke="#1c2233" stroke-width="1"/>`;
        marks += `<text x="${lx}" y="${ly - 4}" text-anchor="middle" font-size="23" font-weight="700" fill="#1c2233" stroke="#fff" stroke-width="4.5" paint-order="stroke">${x.code}</text><text x="${lx}" y="${ly + 19}" text-anchor="middle" font-size="20" font-weight="500" fill="#1c2233" stroke="#fff" stroke-width="4.5" paint-order="stroke">${f2(x.itc)}</text>`;
      }
    });
    $("rebalMap").innerHTML = `<svg viewBox="0 0 ${M.w} ${M.h}" role="img" aria-label="Utilised ITC (closing) by state">${paths}${marks}</svg>`;
  }

  function renderTable(r) {
    const t = k => r.reduce((s, x) => s + x[k], 0);
    $("rebalTable").innerHTML = `<thead><tr><th>State</th><th>GSTIN</th><th>Utilised ITC – closing (₹ Cr)</th><th>Cash paid – regular (₹ Cr)</th><th>Cash paid – RCM (₹ Cr)</th><th>Cash paid – total (₹ Cr)</th><th>Cash ledger balance (₹ Cr)</th></tr></thead>
      <tbody>${r.map(x => `<tr><td>${x.state} – ${x.code}</td><td class="mono">${x.gstin}</td><td>${f2(x.itc)}</td><td>${f2(x.regular)}</td><td>${f2(x.rcm)}</td><td><b>${f2(x.cash)}</b></td><td>${f2(x.ledger)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td colspan="2"><b>Total</b></td><td><b>${f2(t("itc"))}</b></td><td><b>${f2(t("regular"))}</b></td><td><b>${f2(t("rcm"))}</b></td><td><b>${f2(t("cash"))}</b></td><td><b>${f2(t("ledger"))}</b></td></tr></tfoot>`;
  }

  function render() {
    renderCard();
    if (!$("rebalChart")) return;
    const r = rows(); renderChart(r); renderMap(r); renderTable(r);
    $("rebalChartView").hidden = state.view !== "chart"; $("rebalTableView").hidden = state.view !== "table";
  }
  const seg = $("rebalViewToggle");
  if (seg) seg.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); state.view = b.dataset.value; render();
  });
  document.addEventListener("filterschange", render);
  render();
})();
