// =====================================================================
// ITC Movement – Opening + Availed − Utilised = Closing
// Uses the same electronic credit ledger as the ITC Utilisation Ratio section
// (window.UTIL_LEDGER from data/utilisation.js), so both sections always agree.
// Clustered bars: opening vs closing ITC by month; waterfall for the From–To range.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const { ALL, MONTHS, HEADS } = window.UTIL_LEDGER;
  const KINDS = {
    opening: { label: "Opening ITC", color: "#00338D" },
    availed: { label: "ITC availed", color: "#2e9e5b" },
    utilised: { label: "ITC utilised", color: "#d64545" },
    closing: { label: "Closing ITC", color: "#00338D" },
  };
  const BAR = { opening: "#9db8ee", closing: "#00338D" };   // clustered chart colours
  const STATUS_ORDER = { Open: 0, Pending: 1, Reconciled: 2 };
  const WORST = ["Open", "Pending", "Reconciled"];

  const state = { view: "chart", from: 0, to: MONTHS.length - 1, monthlyOpen: false, modal: null, fHead: "All", fStatus: "All", animate: true };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sum = rows => rows.reduce((s, x) => s + x.value, 0);
  const cr = l => `₹ ${(l / 100).toFixed(2)} Cr`;
  const amt = l => Math.abs(l) >= 100 ? cr(l) : `₹ ${l.toFixed(2)} L`;
  const data = () => { const g = $("gstinFilter").value; return ALL.filter(x => g === "all" || x.gstin === g); };
  const headLabel = x => `Head ${x.no} (${x.head})`;
  const worst = rows => WORST.find(s => rows.some(x => x.status === s)) || "Reconciled";

  // ledger entries behind each figure
  const isOpening = x => x.kind === "avail" && x.reason === "Opening balance";
  function closingRows(rows, m) {
    const out = [];
    [...new Set(rows.map(x => x.gstin))].forEach(g => HEADS.forEach(h => {
      const r = rows.filter(x => x.gstin === g && x.head === h && x.month === m);
      if (!r.length) return;
      const v = sum(r.filter(x => x.kind === "avail")) - sum(r.filter(x => x.kind === "used"));
      out.push({ gstin: g, month: m, head: h, value: v, reason: "Closing balance", status: worst(r) });
    }));
    return out;
  }
  function openingRows(rows, m) {
    return rows.filter(x => x.month === m && isOpening(x)).map(x => {
      const prev = rows.filter(y => y.month === m - 1 && y.gstin === x.gstin && y.head === x.head);
      return { ...x, reason: m ? `Opening balance (b/f from ${MONTHS[m - 1]})` : "Opening balance (b/f from FY 2025-26)", status: m ? worst(prev) : "Reconciled" };
    });
  }
  function entries(rows, kind, from, to) {
    if (kind === "opening") return openingRows(rows, from);
    if (kind === "closing") return closingRows(rows, to);
    const inRange = rows.filter(x => x.month >= from && x.month <= to);
    return kind === "availed" ? inRange.filter(x => x.kind === "avail" && !isOpening(x)) : inRange.filter(x => x.kind === "used");
  }

  function monthly(rows) {
    return MONTHS.map((label, m) => {
      const r = rows.filter(x => x.month === m);
      const opening = sum(r.filter(isOpening)), availed = sum(r.filter(x => x.kind === "avail")) - opening, utilised = sum(r.filter(x => x.kind === "used"));
      return { m, label, opening, availed, utilised, closing: opening + availed - utilised };
    });
  }
  const range = t => {
    const s = t.slice(state.from, state.to + 1);
    const availed = s.reduce((a, x) => a + x.availed, 0), utilised = s.reduce((a, x) => a + x.utilised, 0);
    return { months: s, opening: s[0].opening, availed, utilised, closing: s[s.length - 1].closing };
  };
  const rangeLabel = () => state.from === state.to ? MONTHS[state.from] : `${MONTHS[state.from]} – ${MONTHS[state.to]}`;

  // ---------- clustered chart: opening vs closing ----------
  function renderChart(t) {
    const r = range(t), el = $("mvChart");
    const W = 760, H = 300, L = 58, R = 20, B = 40, T = 18;
    const max = Math.max(...r.months.map(x => Math.max(x.opening, x.closing))) / 100 * 1.15 || 0.01;
    const nice = [0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1];
    const step = nice.find(s => max / s <= 5) || 1, top = Math.ceil(max / step) * step;
    const y = v => T + (H - T - B) * (1 - v / top);
    const gw = (W - L - R) / r.months.length, bw = Math.min(42, gw * 0.3);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let v = 0; v <= top + 1e-9; v += step)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ytick">${v.toFixed(2)}</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">ITC (₹ Cr)</text>`;
    r.months.forEach((x, i) => {
      const cx = L + gw * i + gw / 2;
      [["opening", x.opening, -1], ["closing", x.closing, 1]].forEach(([k, val, side]) => {
        const v = val / 100, bx = side < 0 ? cx - bw - 2 : cx + 2;
        s += `<g class="rbar" data-kind="${k}" data-month="${x.m}"><title>${x.label} · ${KINDS[k].label}: ${amt(val)}</title>
          <rect x="${bx}" y="${y(v)}" width="${bw}" height="${Math.max(y(0) - y(v), 0)}" fill="${BAR[k]}" rx="3"/>
          <text x="${bx + bw / 2}" y="${y(v) - 5}" class="bval util-bval">${v.toFixed(3)}</text></g>`;
      });
      s += `<text x="${cx}" y="${H - B + 18}" class="xtick">${x.label}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  // ---------- waterfall for the From–To range ----------
  function renderWaterfall(t) {
    const r = range(t), el = $("mvWaterfall");
    $("mvWfTitle").textContent = `ITC Movement Waterfall – ${rangeLabel()} (₹ Cr)`;
    const steps = [
      { k: "opening", lo: 0, hi: r.opening, v: r.opening },
      { k: "availed", lo: r.opening, hi: r.opening + r.availed, v: r.availed },
      { k: "utilised", lo: r.closing, hi: r.opening + r.availed, v: -r.utilised },
      { k: "closing", lo: 0, hi: r.closing, v: r.closing },
    ];
    const W = 760, H = 300, L = 58, R = 20, B = 40, T = 18;
    const max = (r.opening + r.availed) / 100 * 1.12 || 0.01;
    const nice = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5];
    const step = nice.find(s => max / s <= 5) || 5, top = Math.ceil(max / step) * step;
    const y = v => T + (H - T - B) * (1 - v / 100 / top);
    const gw = (W - L - R) / 4, bw = Math.min(110, gw * 0.5);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let v = 0; v <= top + 1e-9; v += step)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(v * 100)}" y2="${y(v * 100)}" class="grid"/><text x="${L - 8}" y="${y(v * 100) + 4}" class="ytick">${v.toFixed(2)}</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">ITC (₹ Cr)</text>`;
    steps.forEach((st, i) => {
      const cx = L + gw * i + gw / 2, k = KINDS[st.k];
      if (i < 3) { const lvl = i === 0 ? st.hi : i === 1 ? st.hi : st.lo;
        s += `<line class="wf-link" x1="${cx + bw / 2}" x2="${cx + gw - bw / 2}" y1="${y(lvl)}" y2="${y(lvl)}"/>`; }
      s += `<g class="rbar" data-kind="${st.k}" data-range="1"><title>${k.label}: ${amt(Math.abs(st.v))}</title>
        <rect x="${cx - bw / 2}" y="${y(st.hi)}" width="${bw}" height="${Math.max(y(st.lo) - y(st.hi), 1)}" fill="${k.color}" rx="3"/>
        <text x="${cx}" y="${y(st.hi) - 6}" class="bval">${st.k === "availed" ? "+" : st.k === "utilised" ? "−" : ""}${(Math.abs(st.v) / 100).toFixed(2)}</text></g>
        <text x="${cx}" y="${H - B + 18}" class="xtick" style="fill:${k.color}">${st.k === "opening" ? "Opening" : st.k === "availed" ? "Availed" : st.k === "utilised" ? "Utilised" : "Closing"}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  function renderTable(t) {
    const r = range(t);
    const cell = (m, k, v) => `<td class="cell-link" data-kind="${k}" data-month="${m}" title="See entries">${(v / 100).toFixed(3)}</td>`;
    const net = v => `<td class="${v > 0.005 ? "pos" : v < -0.005 ? "neg" : ""}">${v >= 0 ? "+" : "−"}${Math.abs(v / 100).toFixed(3)}</td>`;
    $("mvTable").innerHTML = `<thead><tr><th>Month</th><th>Opening (₹ Cr)</th><th>Availed (₹ Cr)</th><th>Utilised (₹ Cr)</th><th>Closing (₹ Cr)</th><th>Net movement (₹ Cr)</th></tr></thead><tbody>
      ${r.months.map(x => `<tr><td>${x.label}</td>${cell(x.m, "opening", x.opening)}${cell(x.m, "availed", x.availed)}${cell(x.m, "utilised", x.utilised)}${cell(x.m, "closing", x.closing)}${net(x.closing - x.opening)}</tr>`).join("")}
      </tbody><tfoot><tr><td>${rangeLabel()}</td><td>${(r.opening / 100).toFixed(3)}</td><td>${(r.availed / 100).toFixed(3)}</td><td>${(r.utilised / 100).toFixed(3)}</td>
        <td>${(r.closing / 100).toFixed(3)}</td>${net(r.closing - r.opening)}</tr></tfoot>`;
  }

  // ---------- collapsible monthly movement for the From–To range ----------
  function renderMonthly(t) {
    const r = range(t);
    $("mvMonthlyBtn").innerHTML = `${state.monthlyOpen ? "▾ Hide" : "▸ Show"} monthly movement · ${rangeLabel()} <b>${r.months.length}</b>`;
    $("mvMonthlyBtn").setAttribute("aria-expanded", state.monthlyOpen);
    $("mvMonthly").hidden = !state.monthlyOpen;
    const f = v => `₹ ${(v / 100).toFixed(3)} Cr`;
    const net = v => `<td class="${v > 0.005 ? "neg" : v < -0.005 ? "pos" : ""}">${v >= 0 ? "+" : "−"}${f(Math.abs(v)).slice(2)}</td>`;
    const pct = (u, o, a) => o + a ? u / (o + a) * 100 : 0;
    const pctCell = p => `<td class="${p >= 95 ? "pos" : p >= 85 ? "mid" : "neg"}">${p.toFixed(1)}%</td>`;
    $("mvMonthlyTable").innerHTML = `<thead><tr><th>Month</th><th>Opening</th><th>Availed</th><th>Utilised</th><th>Closing</th><th>Net movement</th><th>Utilisation %</th></tr></thead><tbody>
      ${r.months.map(x => `<tr><td>${x.label}</td><td>${f(x.opening)}</td><td>${f(x.availed)}</td><td>${f(x.utilised)}</td><td>${f(x.closing)}</td>
        ${net(x.closing - x.opening)}${pctCell(pct(x.utilised, x.opening, x.availed))}</tr>`).join("")}
      </tbody><tfoot><tr><td>${rangeLabel()}</td><td>${f(r.opening)}</td><td>${f(r.availed)}</td><td>${f(r.utilised)}</td><td>${f(r.closing)}</td>
        ${net(r.closing - r.opening)}${pctCell(pct(r.utilised, r.opening, r.availed))}</tr></tfoot>`;
  }

  function renderCards(t) {
    const r = range(t), net = r.closing - r.opening;
    $("mvCards").innerHTML = [
      ["Opening ITC", amt(r.opening), `As on 1st of ${MONTHS[state.from]}`, ""],
      ["ITC availed", amt(r.availed), `${rangeLabel()} · credit added to the ledger`, "ok"],
      ["ITC utilised", amt(r.utilised), `${(r.utilised / (r.opening + r.availed) * 100).toFixed(1)}% of opening + availed`, "bad"],
      ["Closing ITC", amt(r.closing), `As at end of ${MONTHS[state.to]}`, ""],
      ["Net movement", `${net >= 0 ? "+" : "−"}${amt(Math.abs(net))}`, net >= 0 ? "Credit built up – availed more than used" : "Credit drawn down – used more than availed", net > 0 ? "warn" : "ok"],
    ].map(([l, v, s, c]) => `<div class="kpi${c ? " comp-" + c : ""}"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${s}</p></div>`).join("");

    if ($("mvCardValue")) { // Overview page card – always the full year to date
      const all = t, o = all[0].opening, a = all.reduce((s, x) => s + x.availed, 0), u = all.reduce((s, x) => s + x.utilised, 0), c = all[all.length - 1].closing;
      $("mvCardValue").textContent = `₹ ${(c / 100).toFixed(2)} Cr`;
    }
  }

  // ---------- AI overview ----------
  function renderInsights(rows, t) {
    if (!rows.length) { $("mvNarrative").textContent = "No data for this selection."; $("mvGauge").innerHTML = ""; return; }
    const r = range(t), net = r.closing - r.opening;
    const build = [...r.months].sort((a, b) => (b.closing - b.opening) - (a.closing - a.opening))[0];
    const close = closingRows(rows, state.to);
    const byHead = HEADS.map(h => ({ h, v: sum(close.filter(x => x.head === h)) })).sort((a, b) => b.v - a.v);
    const cof = parseFloat($("cofFilter")?.value) || 0, cost = r.closing * cof / 100 / 12;
    const months = r.months.length;
    const parts = [
      `Over ${rangeLabel()}, ITC moved from <b>${amt(r.opening)}</b> to <b>${amt(r.closing)}</b>: ${amt(r.availed)} availed and ${amt(r.utilised)} utilised, a net ${net >= 0 ? "build-up" : "draw-down"} of <b>${amt(Math.abs(net))}</b>.`,
      months > 1 && build.closing - build.opening > 0.5 ? `The biggest build-up was in <b>${build.label}</b> (+${amt(build.closing - build.opening)}), when less credit was set off than was availed.` : "",
      r.closing > 0.5 ? `${byHead[0].h} holds the most of the closing balance (${amt(byHead[0].v)}, ${(byHead[0].v / r.closing * 100).toFixed(0)}%)` +
        (byHead[0].h === "IGST" ? " – use it against CGST/SGST output before paying those heads in cash." : " – CGST and SGST credit cannot be set off against each other, so it can only be used against its own head or IGST.") : "The ledger closes almost fully used.",
      cof && r.closing > 0.5 ? `At ${cof}% cost of funds the closing balance ties up about <b>${amt(cost)}</b> a month.` : "",
    ];
    $("mvNarrative").innerHTML = parts.filter(Boolean).join(" ");
    const pct = r.availed ? r.closing / r.availed * 100 : 0;    // closing as % of credit availed in the range
    const color = pct < 5 ? "#2e9e5b" : pct < 15 ? "#e9b300" : "#d64545";
    (window.KPI_STATUS = window.KPI_STATUS || {})["mvCard"] = color === "#2e9e5b" ? "ok" : color === "#e9b300" ? "warn" : "bad";   // section status on the Overview
    $("mvGauge").innerHTML = `
      <span class="rec-label">Closing ITC as % of availed</span>
      <span class="rec-value" style="color:${color}">${pct.toFixed(1)}%</span>
      <span class="rec-bar"><i style="width:${Math.min(pct * 4, 100)}%;background:${color}"></i></span>
      <span class="rec-sub">${amt(r.closing)} carried forward at end of ${MONTHS[state.to]}</span>`;
  }

  // ---------- popup (same layout as ITC Utilisation Ratio) ----------
  let modalRows = [];
  function renderModal() {
    const md = $("mvModal");
    if (!state.modal) { md.hidden = true; document.body.classList.remove("modal-open"); return; }
    const { kind, from, to } = state.modal, k = KINDS[kind];
    const byOrder = (a, c) => STATUS_ORDER[a.status] - STATUS_ORDER[c.status] || c.value - a.value;
    const all = entries(data(), kind, from, to).sort(byOrder).map((x, i) => ({ ...x, no: i + 1 }));
    const base = all.filter(x => state.fHead === "All" || x.head === state.fHead);
    const rows = base.filter(x => state.fStatus === "All" || x.status === state.fStatus);
    const total = sum(rows);
    modalRows = rows.map(x => ({ ...x, share: total ? x.value / total * 100 : 0 }));
    const when = kind === "opening" ? MONTHS[from] : kind === "closing" ? MONTHS[to] : from === to ? MONTHS[from] : `${MONTHS[from]} – ${MONTHS[to]}`;
    $("mvTitle").innerHTML = `<span class="dot" style="background:${k.color}"></span>${k.label} · ${when} <small>${rows.length} entries · ${amt(total)}</small>`;
    $("mvFHead").innerHTML = `<option value="All">All categories</option>` + HEADS.map(h => `<option>${h}</option>`).join("");
    $("mvFHead").value = state.fHead;
    const count = s => s === "All" ? base.length : base.filter(x => x.status === s).length;
    $("mvFStatus").innerHTML = ["All", "Open", "Pending", "Reconciled"].map(s =>
      `<button class="status-filter f-${s.toLowerCase()}${state.fStatus === s ? " on" : ""}" data-status="${s}">${s} <b>${count(s)}</b></button>`).join("");
    $("mvModalTable").innerHTML = `<thead><tr><th>Head (CGST / IGST / SGST)</th><th>Value (₹ L)</th><th>Share</th><th>Reason</th><th>Status</th></tr></thead><tbody>
      ${modalRows.map(x => `<tr><td><b>${headLabel(x)}</b></td><td>${x.value.toFixed(2)}</td><td>${x.share.toFixed(1)}%</td>
        <td>${esc(x.reason)}</td><td><span class="status s-${x.status.toLowerCase()}">${x.status}</span></td></tr>`).join("")
        || `<tr><td colspan="5">No entries for these filters</td></tr>`}</tbody>`;
    md.hidden = false; document.body.classList.add("modal-open");
  }

  function downloadCsv() {
    if (!modalRows.length) return;
    const { kind } = state.modal;
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [["Month", "Type", "Head (CGST / IGST / SGST)", "Value (Rs L)", "Share %", "Reason", "Status"].map(q).join(","),
      ...modalRows.map(x => [MONTHS[x.month], KINDS[kind].label, headLabel(x), x.value.toFixed(2), x.share.toFixed(1), x.reason, x.status].map(q).join(","))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `itc_movement_${kind}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function render() {
    const rows = data(), t = monthly(rows);
    renderCards(t); renderChart(t); renderTable(t); renderWaterfall(t); renderMonthly(t); renderInsights(rows, t);
    $("mvChartView").hidden = state.view !== "chart";
    $("mvTableView").hidden = state.view !== "table";
    renderModal();
    state.animate = false;
  }

  // ---------- events ----------
  const opts = MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join("");
  $("mvFrom").innerHTML = opts; $("mvTo").innerHTML = opts;
  $("mvFrom").value = state.from; $("mvTo").value = state.to;
  const setRange = (which, v) => {
    state[which] = +v;
    if (state.from > state.to) { if (which === "from") state.to = state.from; else state.from = state.to; }
    $("mvFrom").value = state.from; $("mvTo").value = state.to;
    state.animate = true; render();
  };
  $("mvFrom").addEventListener("change", e => setRange("from", e.target.value));
  $("mvTo").addEventListener("change", e => setRange("to", e.target.value));
  $("mvLegend").innerHTML = [["#00338D", "Opening / closing"], [KINDS.availed.color, "ITC availed"], [KINDS.utilised.color, "ITC utilised"]].map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join("");
  $("mvSection").addEventListener("click", e => {
    const el = e.target.closest("[data-kind]"); if (!el) return;
    const m = el.dataset.month;
    state.modal = { kind: el.dataset.kind, from: m !== undefined ? +m : state.from, to: m !== undefined ? +m : state.to };
    state.fHead = "All"; state.fStatus = "All"; renderModal();
  });
  $("mvMonthlyBtn").addEventListener("click", () => { state.monthlyOpen = !state.monthlyOpen; render(); });
  $("mvViewToggle").addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    [...e.currentTarget.children].forEach(c => c.classList.toggle("on", c === btn));
    state.view = btn.dataset.value; state.animate = true; render();
  });
  $("mvFHead").addEventListener("change", e => { state.fHead = e.target.value; renderModal(); });
  $("mvFStatus").addEventListener("click", e => { const b = e.target.closest("[data-status]"); if (b) { state.fStatus = b.dataset.status; renderModal(); } });
  const close = () => { state.modal = null; renderModal(); };
  $("mvClose").addEventListener("click", close);
  $("mvDownload").addEventListener("click", downloadCsv);
  $("mvModal").addEventListener("click", e => { if (e.target.id === "mvModal") close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && state.modal) close(); });
  document.addEventListener("filterschange", () => { state.animate = true; render(); });
  render();

  // monthly trend for the KIGS dashboard card (Apr–Nov)
  (window.KIGS_TREND = window.KIGS_TREND || {}).mvCard = () => {
    const t = monthly(data());
    return { unit: "cr", series: [{ name: "Opening", c: "#7fa6e8", vals: t.map(x => x.opening / 100) }, { name: "Closing", c: "#00338D", vals: t.map(x => x.closing / 100) }] };
  };
})();
