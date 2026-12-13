// =====================================================================
// Transaction Categories in PR
// Clustered bar chart: taxable value vs ITC (eligible) / tax cost (non-eligible)
// per category, for one month or YTD, optionally compared with the previous
// month or the same period last year. Clicking a bar opens an invoice popup.
// Sample data below is generated (seeded) – replace buildSample() with real data.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const CATS = [
    { key: "input", label: "Input", share: 0.55, rates: [18, 18, 12, 5, 28], reasons: ["Raw material", "Consumables", "Packing material", "Stores & spares"] },
    { key: "service", label: "Input service", share: 0.25, rates: [18], reasons: ["Professional fees", "Repairs & maintenance", "IT services", "Freight inward"] },
    { key: "capital", label: "Capital goods", share: 0.08, rates: [18, 28], reasons: ["Plant & machinery", "Computers & servers", "Office equipment"] },
    { key: "nonelig", label: "Non eligible", share: 0.06, rates: [28, 18, 5], noItc: true, reasons: ["Sec 17(5) – Motor vehicle", "Sec 17(5) – Food & beverages", "Sec 17(5) – Works contract (building)", "Sec 17(5) – Personal consumption"] },
    { key: "rcm", label: "RCM", share: 0.06, rates: [18, 5], reasons: ["Legal services", "GTA (transport)", "Director sitting fees", "Import of services"] },
  ];
  const COLORS = { taxable: "#00338D", itc: "#5b8def", cost: "#d64545" };
  const STATUS_ORDER = { Open: 0, Pending: 1, Reconciled: 2 };
  const GSTINS = ["27AABCX1234F1Z5", "29AABCX1234F1Z1", "07AABCX1234F1Z9"];
  // month index 0 = Apr 2025 … 19 = Nov 2026 (data available up to Nov 2026)
  const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
  const mLabel = i => `${MONTHS[i % 12]} ${2025 + Math.floor((i + 3) / 12)}`;
  const FY_START = 12, LAST = 19;
  const MONTHLY_TAXABLE_CR = 2.6; // sample: total taxable value per month this FY

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function buildSample() {
    const r = rng(11), rows = [];
    const pick = a => a[Math.floor(r() * a.length)];
    const vendorW = Array.from({ length: 40 }, (_, i) => Math.exp(-0.08 * i));
    const wSum = vendorW.reduce((s, w) => s + w, 0);
    const vendor = () => { let u = r() * wSum, i = 0; while ((u -= vendorW[i]) > 0 && i < 39) i++; return i + 1; };
    const seq = {};
    for (let m = 0; m <= LAST; m++) {
      const yearF = m < FY_START ? 0.86 : 1;                     // last year ~14% lower
      const season = 1 + 0.12 * Math.sin((m % 12) / 12 * 2 * Math.PI); // mild seasonality
      CATS.forEach(c => {
        const target = MONTHLY_TAXABLE_CR * 100 * c.share * yearF * season * (0.9 + r() * 0.2); // ₹ L
        const n = 6 + Math.floor(r() * 8), raw = [];
        for (let i = 0; i < n; i++) raw.push(0.3 + r());
        const s = raw.reduce((a, b) => a + b, 0);
        raw.forEach(w => {
          const v = vendor(), rate = pick(c.rates);
          seq[v] = (seq[v] || 0) + 1;
          const taxable = w / s * target, tax = taxable * rate / 100;
          // older invoices are mostly reconciled; recent ones still open/pending
          const age = LAST - m, u = r();
          const status = age > 3 ? (u < 0.85 ? "Reconciled" : u < 0.95 ? "Pending" : "Open")
            : age > 0 ? (u < 0.5 ? "Reconciled" : u < 0.8 ? "Pending" : "Open")
            : (u < 0.2 ? "Reconciled" : u < 0.55 ? "Pending" : "Open");
          rows.push({ m, cat: c.key, vendor: `Vendor ${v}`, invNo: `T${v}/${m < FY_START ? "25-26" : "26-27"}/${String(seq[v]).padStart(4, "0")}`,
            gstin: pick(GSTINS), taxable, rate, tax, reason: pick(c.reasons), status });
        });
      });
    }
    return rows;
  }
  const ALL = buildSample();
  // per-GSTIN non-eligible (Sec 17(5)) tax in the latest month, for the Upcoming Dues list (₹ L)
  window.KPI = window.KPI || {};
  KPI.txn = g => ALL.filter(x => x.gstin === g && x.m === LAST && x.cat === "nonelig").reduce((s, x) => s + x.tax, 0);

  const state = { mode: "month", month: LAST, compare: "none", view: "chart", cat: null, status: "All", animate: true };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cr = l => `₹ ${(l / 100).toFixed(2)} Cr`;
  const amt = l => l >= 100 ? cr(l) : `₹ ${l.toFixed(2)} L`;
  const sum = (rows, k) => rows.reduce((s, x) => s + x[k], 0);

  // months covered by a period; null when the period has no data
  function months(mode, month) {
    if (month < 0) return null;
    if (mode === "month") return [month];
    const start = month >= FY_START ? FY_START : 0;
    return Array.from({ length: month - start + 1 }, (_, i) => start + i);
  }
  function comparePeriod() {
    if (state.compare === "none") return null;
    if (state.compare === "year") return months(state.mode, state.month - 12);
    // previous month: the month before (monthly) or YTD up to the month before (YTD, same FY only)
    const pm = state.month - 1;
    if (state.mode === "ytd" && state.month === FY_START) return null;
    return months(state.mode, pm);
  }
  const periodLabel = ms => !ms ? "n/a" : ms.length === 1 ? mLabel(ms[0]) : `${mLabel(ms[0])} – ${mLabel(ms[ms.length - 1])} (YTD)`;
  const rowsFor = ms => {
    if (!ms) return [];
    const g = $("gstinFilter").value, set = new Set(ms);
    return ALL.filter(x => set.has(x.m) && (g === "all" || x.gstin === g));
  };
  const totals = rows => CATS.map(c => {
    const l = rows.filter(x => x.cat === c.key);
    return { ...c, taxable: sum(l, "taxable"), tax: sum(l, "tax"), n: l.length };
  });

  // ---------- chart ----------
  // Horizontal Pareto: categories by taxable value, largest at the top; cumulative share line reads against the top axis
  function renderChart(t, p) {
    const el = $("txnChart"), W = 760, L = 110, R = 24, T = 44, B = 34, RH = 48, BH = 28;
    const list = t.map((c, i) => ({ ...c, prev: p ? p[i].taxable / 100 : null })).sort((a, b) => b.taxable - a.taxable);
    const H = T + RH * list.length + B, total = sum(list, "taxable") || 1;
    const max = Math.max(...list.map(c => Math.max(c.taxable / 100, c.prev || 0))) || 1;
    const step = [0.1, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50].find(n => max * 1.1 / n <= 4) || 50, top = step * 4;
    const x = v => L + (W - L - R) * v / top, xP = pct => L + (W - L - R) * pct / 100, foot = T + RH * list.length;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let k = 0; k <= 4; k++)
      s += `<line x1="${x(step * k)}" x2="${x(step * k)}" y1="${T}" y2="${foot}" class="grid"/>
        <text x="${x(step * k)}" y="${foot + 16}" class="xtick">${(step * k).toFixed(step < 1 ? 2 : 0)}</text>
        <text x="${x(step * k)}" y="${T - 12}" class="xtick" style="fill:#9a6f00">${25 * k}%</text>`;
    s += `<text x="${(L + W - R) / 2}" y="${H - 2}" class="xtick">Taxable value (₹ Cr)</text><text x="${(L + W - R) / 2}" y="12" class="xtick" style="fill:#9a6f00">Cumulative %</text>`;
    let run = 0;
    const pts = list.map((c, i) => {
      const cy = T + RH * i + RH / 2, v = c.taxable / 100, wide = x(v) - L > 44;
      run += c.taxable;
      s += `<g class="rbar" data-cat="${c.key}"><title>${c.label}: taxable ₹ ${v.toFixed(2)} Cr (${(c.taxable / total * 100).toFixed(1)}%) · ${c.noItc ? "tax cost" : "ITC"} ₹ ${(c.tax / 100).toFixed(2)} Cr${c.prev != null ? ` · earlier period ₹ ${c.prev.toFixed(2)} Cr` : ""}</title>
        <rect x="${L}" y="${cy - BH / 2}" width="${Math.max(x(v) - L, 1)}" height="${BH}" fill="${c.noItc ? COLORS.cost : COLORS.taxable}" rx="3"/>
        ${c.prev != null ? `<line class="cmp-mark" x1="${x(c.prev)}" x2="${x(c.prev)}" y1="${cy - BH / 2 - 4}" y2="${cy + BH / 2 + 4}"/>` : ""}
        <text x="${wide ? L + 8 : x(v) + 6}" y="${cy + 4}" style="font-size:11px;font-weight:700;fill:${wide ? "#fff" : "#1b2a4a"}">${v.toFixed(2)}</text></g>
        <text x="${L - 10}" y="${cy + 4}" class="xtick${c.noItc ? " neg" : ""}" style="text-anchor:end" data-cat="${c.key}">${c.label}</text>`;
      return [xP(run / total * 100), cy, run / total * 100];
    });
    s += `<polyline points="${pts.map(q => q[0] + "," + q[1]).join(" ")}" fill="none" stroke="#e9a800" stroke-width="2.5" stroke-linejoin="round"/>`;
    pts.forEach(([px, py, pct]) => {
      const left = px > W - 90;                                                 // keep the label inside the chart
      s += `<circle cx="${px}" cy="${py}" r="4.5" fill="#e9a800" stroke="#fff" stroke-width="1.5"><title>Cumulative ${pct.toFixed(1)}%</title></circle>
        <rect x="${left ? px - 60 : px + 9}" y="${py - 8}" width="50" height="16" rx="4" fill="#fff"/>
        <text x="${left ? px - 35 : px + 34}" y="${py + 4}" text-anchor="middle" class="cum-val">${pct.toFixed(1)}%</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  const delta = (cur, prev, invert) => {
    if (prev == null || !prev) return "";
    const d = (cur / prev - 1) * 100, good = invert ? d <= 0 : d >= 0;
    return `<span class="txn-delta ${good ? "up" : "down"}">${d >= 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)}%</span>`;
  };

  function renderCards(t, p, pLabel) {
    const f = list => {
      const tx = sum(list, "taxable"), ne = list.find(c => c.key === "nonelig");
      const itc = list.filter(c => !c.noItc).reduce((s, c) => s + c.tax, 0);
      return { tx, itc, cost: ne.tax, share: tx ? ne.taxable / tx * 100 : 0 };
    };
    const a = f(t), b = p ? f(p) : null;
    const vs = b ? `vs ${pLabel}` : "";
    $("txnCards").innerHTML = [
      ["Taxable value", cr(a.tx), b && delta(a.tx, b.tx), b ? `${vs}: ${cr(b.tx)}` : "All categories"],
      ["Eligible ITC", cr(a.itc), b && delta(a.itc, b.itc), b ? `${vs}: ${cr(b.itc)}` : "Input + input service + capital goods + RCM"],
      ["Tax cost (non eligible)", amt(a.cost), b && delta(a.cost, b.cost, true), b ? `${vs}: ${amt(b.cost)}` : "GST not available as credit"],
      ["Non eligible share", `${a.share.toFixed(1)}%`, b && delta(a.share, b.share, true), b ? `${vs}: ${b.share.toFixed(1)}%` : "Of taxable value"],
    ].map(([l, v, d, s]) => `<div class="kpi"><p class="kpi-label">${l}</p><p class="kpi-value">${v} ${d || ""}</p><p class="kpi-sub">${s}</p></div>`).join("");
  }

  function renderTable(t, p, pLabel) {
    const head = `<thead><tr><th>Category</th><th>Taxable value (₹ Cr)</th><th>ITC / Tax cost (₹ Cr)</th>
      ${p ? `<th>Taxable – ${esc(pLabel)}</th><th>ITC / Tax cost – ${esc(pLabel)}</th><th>Change (taxable)</th>` : ""}</tr></thead>`;
    const body = t.map((c, i) => `<tr class="clickable" data-cat="${c.key}"><td${c.noItc ? ' class="neg"' : ""}>${c.label}${c.noItc ? " (tax cost)" : ""}</td>
      <td>${(c.taxable / 100).toFixed(2)}</td><td${c.noItc ? ' class="neg"' : ""}>${(c.tax / 100).toFixed(2)}</td>
      ${p ? `<td>${(p[i].taxable / 100).toFixed(2)}</td><td>${(p[i].tax / 100).toFixed(2)}</td><td>${delta(c.taxable, p[i].taxable, c.noItc)}</td>` : ""}</tr>`).join("");
    const foot = `<tfoot><tr><td>Total</td><td>${(sum(t, "taxable") / 100).toFixed(2)}</td><td>${(sum(t, "tax") / 100).toFixed(2)}</td>
      ${p ? `<td>${(sum(p, "taxable") / 100).toFixed(2)}</td><td>${(sum(p, "tax") / 100).toFixed(2)}</td><td>${delta(sum(t, "taxable"), sum(p, "taxable"))}</td>` : ""}</tr></tfoot>`;
    $("txnTable").innerHTML = head + `<tbody>${body}</tbody>` + foot;
  }

  // ---------- popup ----------
  let modalRows = [];
  function renderModal() {
    const m = $("txnModal");
    if (!state.cat) { m.hidden = true; document.body.classList.remove("modal-open"); return; }
    const c = CATS.find(x => x.key === state.cat), ms = months(state.mode, state.month);
    const all = rowsFor(ms).filter(x => x.cat === c.key);
    const rows = all.filter(x => state.status === "All" || x.status === state.status);
    const total = sum(rows, "taxable");
    modalRows = rows.map(x => ({ ...x, share: total ? x.taxable / total * 100 : 0 }))
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.taxable - a.taxable);
    const count = s => s === "All" ? all.length : all.filter(x => x.status === s).length;
    $("txnTitle").innerHTML = `${c.label} <small>${periodLabel(ms)} · ${rows.length} invoices · ${amt(total)} taxable · ${c.noItc ? "tax cost" : "ITC"} ${amt(sum(rows, "tax"))}</small>`;
    $("txnStatusSummary").innerHTML = `<span class="control-label">Status</span>` + ["All", "Open", "Pending", "Reconciled"].map(s =>
      `<button class="status-filter f-${s.toLowerCase()}${state.status === s ? " on" : ""}" data-status="${s}">${s} <b>${count(s)}</b></button>`).join("");
    $("txnModalTable").innerHTML = `<thead><tr><th>Vendor</th><th>Invoice</th><th>Value (₹ L)</th><th>Share</th><th>Reason</th><th>Status</th></tr></thead><tbody>
      ${modalRows.map(x => `<tr><td>${esc(x.vendor)}</td><td class="mono">${esc(x.invNo)}</td><td>${x.taxable.toFixed(2)}</td>
        <td>${x.share.toFixed(1)}%</td><td>${esc(x.reason)}</td><td><span class="status s-${x.status.toLowerCase()}">${x.status}</span></td></tr>`).join("")
        || `<tr><td colspan="6">No invoices</td></tr>`}</tbody>`;
    m.hidden = false; document.body.classList.add("modal-open");
  }

  function downloadCsv() {
    if (!modalRows.length) return;
    const c = CATS.find(x => x.key === state.cat);
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [["Category", "Month", "Vendor", "Invoice", "Value (Rs L)", "Share %", "Rate %", "Tax (Rs L)", "Reason", "Status"].map(q).join(","),
      ...modalRows.map(x => [c.label, mLabel(x.m), x.vendor, x.invNo, x.taxable.toFixed(2), x.share.toFixed(1), x.rate, x.tax.toFixed(2), x.reason, x.status].map(q).join(","))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `pr_${c.key}${state.status === "All" ? "" : "_" + state.status.toLowerCase()}_${state.mode}_${mLabel(state.month).replace(" ", "")}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- AI overview (rule-based, from the current period's data) ----------
  // where to look in the books for each blocked-credit reason
  const GL_HINT = {
    "Sec 17(5) – Food & beverages": "employee welfare / canteen GLs",
    "Sec 17(5) – Personal consumption": "employee welfare and staff gift GLs",
    "Sec 17(5) – Motor vehicle": "vehicle running and fleet GLs",
    "Sec 17(5) – Works contract (building)": "capital goods / CWIP tagged as ineligible – plant & machinery may be mis-tagged",
  };
  const NE_LIMIT = { green: 5, amber: 7 }; // non eligible share thresholds, % of taxable value

  function renderInsights(ms, pms, t, p, pLabel) {
    const rows = rowsFor(ms), tx = sum(t, "taxable");
    if (!tx) { $("txnNarrative").textContent = "No purchase data for this selection."; $("txnGauge").innerHTML = ""; return; }
    const ne = t.find(c => c.key === "nonelig"), share = ne.taxable / tx * 100;
    const pShare = p ? p.find(c => c.key === "nonelig").taxable / sum(p, "taxable") * 100 : null;
    const by = (list, key, val) => {
      const m = new Map(); list.forEach(x => m.set(x[key], (m.get(x[key]) || 0) + x[val]));
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const neRows = rows.filter(x => x.cat === "nonelig");
    const reasons = by(neRows, "reason", "taxable");
    const period = ms.length === 1 ? "the current month" : "YTD";
    const parts = [];

    // 1. non eligible share + what to check
    let s1 = `Non eligible share is <b>${share.toFixed(1)}%</b> of taxable value for ${period} (${periodLabel(ms)})`;
    if (pShare != null) s1 += `, ${share > pShare ? "up" : "down"} from ${pShare.toFixed(1)}% in ${pLabel}`;
    s1 += `; tax cost of <b>${amt(ne.tax)}</b> cannot be claimed.`;
    if (reasons.length) {
      const checks = reasons.slice(0, 2).map(([r, v]) => `${GL_HINT[r] || r} (${amt(v)}, ${(v / ne.taxable * 100).toFixed(0)}%)`);
      s1 += share >= NE_LIMIT.green
        ? ` This is above the ${NE_LIMIT.green}% norm – check ${checks.join(" and ")}.`
        : ` Largest items: ${checks.join(" and ")}.`;
    }
    parts.push(s1);

    // 2. biggest movement vs comparison
    if (p) {
      const mv = t.map((c, i) => ({ c, d: c.taxable - p[i].taxable, pct: p[i].taxable ? (c.taxable / p[i].taxable - 1) * 100 : 0 }))
        .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
      parts.push(`Biggest change vs ${pLabel}: <b>${mv.c.label}</b> ${mv.d >= 0 ? "up" : "down"} ${amt(Math.abs(mv.d))} (${mv.pct >= 0 ? "+" : ""}${mv.pct.toFixed(1)}%).`);
    }

    // 3. capital goods + RCM reminders
    const cap = t.find(c => c.key === "capital"), rcm = t.find(c => c.key === "rcm");
    const capTop = by(rows.filter(x => x.cat === "capital"), "vendor", "taxable")[0];
    if (cap.tax) parts.push(`Capital goods ITC of ${amt(cap.tax)}${capTop ? ` (largest: ${capTop[0]}, ${amt(capTop[1])} taxable)` : ""} – confirm the assets are not used for exempt supplies or personal use, and that no depreciation is claimed on the tax component.`);
    if (rcm.tax) parts.push(`RCM ITC of ${amt(rcm.tax)} can be claimed only after the tax is paid in cash in GSTR-3B.`);

    // 4. unreconciled value
    const open = sum(rows.filter(x => x.status === "Open"), "taxable"), pend = sum(rows.filter(x => x.status === "Pending"), "taxable");
    if (open + pend) parts.push(`<b>${amt(open)}</b> of taxable value is still Open and ${amt(pend)} Pending (${((open + pend) / tx * 100).toFixed(0)}% of ${period}) – reconcile before filing GSTR-3B.`);

    $("txnNarrative").innerHTML = parts.join(" ");
    const color = share < NE_LIMIT.green ? "#2e9e5b" : share < NE_LIMIT.amber ? "#e9b300" : "#d64545";
    (window.KPI_STATUS = window.KPI_STATUS || {})["txnCard"] = color === "#2e9e5b" ? "ok" : color === "#e9b300" ? "warn" : "bad";   // section status on the Overview
    $("txnGauge").innerHTML = `
      <span class="rec-label">Non eligible share</span>
      <span class="rec-value" style="color:${color}">${share.toFixed(1)}%</span>
      <span class="rec-bar"><i style="width:${Math.min(share / 15 * 100, 100)}%;background:${color}"></i></span>
      <span class="rec-sub">Tax cost ${amt(ne.tax)} · green below ${NE_LIMIT.green}%, red from ${NE_LIMIT.amber}%</span>`;
  }

  // ---------- overview card ----------
  function renderOverviewCard() {
    if (!$("txnCardValue")) return;
    const t = totals(rowsFor(months("ytd", LAST))), tx = sum(t, "taxable");
    const pal = ["#00338D", "#5b8def", "#9db8ee", "#d64545", "#c9d6f2"];
    $("txnCardValue").textContent = cr(tx);
    $("txnCardStack").innerHTML = t.map((c, i) => `<i style="width:${c.taxable / tx * 100}%;background:${pal[i]}" title="${c.label}: ${Math.round(c.taxable / tx * 100)}% of YTD taxable"></i>`).join("");
    // legend only (shares stay in the bar tooltips)
    $("txnCardSub").innerHTML = `<table class="blk-legend">${[t.slice(0, 3), t.slice(3)].map((row, r) =>
      `<tr>${row.map((c, i) => `<td><i style="background:${pal[r * 3 + i]}"></i>${c.label}</td>`).join("")}</tr>`).join("")}</table>`;
  }

  function render() {
    const ms = months(state.mode, state.month), pms = comparePeriod();
    const t = totals(rowsFor(ms)), p = pms ? totals(rowsFor(pms)) : null, pLabel = periodLabel(pms);
    $("txnPeriod").textContent = `Showing ${periodLabel(ms)}` +
      (state.compare === "none" ? "" : pms ? ` · compared with ${pLabel} (line on each bar)` : " · no earlier period in this FY to compare");
    renderCards(t, p, pLabel);
    renderChart(t, p);
    renderTable(t, p, pLabel);
    renderInsights(ms, pms, t, p, pLabel);
    renderOverviewCard();
    $("txnChartView").hidden = state.view !== "chart";
    $("txnTableView").hidden = state.view !== "table";
    renderModal();
    state.animate = false;
  }

  // ---------- controls ----------
  $("txnMonth").innerHTML = Array.from({ length: LAST - FY_START + 1 }, (_, i) => FY_START + i)
    .map(m => `<option value="${m}"${m === LAST ? " selected" : ""}>${mLabel(m)}</option>`).join("");
  $("txnLegend").innerHTML = [["Taxable value", COLORS.taxable], ["Non eligible", COLORS.cost], ["Cumulative %", "#e9a800"]]
    .map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join("") + `<span class="cmp-key"><i></i>Comparison</span>`;
  const seg = (id, key) => $(id).addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    [...e.currentTarget.children].forEach(c => c.classList.toggle("on", c === btn));
    state[key] = btn.dataset.value; state.animate = true; render();
  });
  seg("txnModeToggle", "mode");
  seg("txnViewToggle", "view");
  $("txnMonth").addEventListener("change", e => { state.month = +e.target.value; state.animate = true; render(); });
  $("txnCompare").addEventListener("change", e => { state.compare = e.target.value; render(); });
  $("txnSection").addEventListener("click", e => {
    const el = e.target.closest("[data-cat]"); if (!el) return;
    state.cat = el.dataset.cat; state.status = "All"; renderModal();
  });
  $("txnStatusSummary").addEventListener("click", e => {
    const b = e.target.closest("[data-status]"); if (!b) return;
    state.status = b.dataset.status; renderModal();
  });
  const close = () => { state.cat = null; renderModal(); };
  $("txnClose").addEventListener("click", close);
  $("txnDownload").addEventListener("click", downloadCsv);
  $("txnModal").addEventListener("click", e => { if (e.target.id === "txnModal") close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && state.cat) close(); });
  document.addEventListener("filterschange", () => { state.animate = true; render(); });
  render();

  // monthly trend for the KIGS dashboard card (Apr–Nov)
  (window.KIGS_TREND = window.KIGS_TREND || {}).txnCard = () => {
    const g = $("gstinFilter").value, rows = ALL.filter(x => g === "all" || x.gstin === g);
    const of = from => [0, 1, 2, 3, 4, 5, 6, 7].map(i => rows.filter(x => x.m === from + i).reduce((s, x) => s + x.taxable, 0) / 100);
    return { unit: "cr", series: [{ name: "CY", c: "#2e9e5b", vals: of(FY_START) }, { name: "PY", c: "#d64545", vals: of(0) }] };
  };
})();
