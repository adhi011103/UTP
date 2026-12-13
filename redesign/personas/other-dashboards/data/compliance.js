// =====================================================================
// % ITC on Non-compliant Vendors
// Bar + line combo: ITC by vendor GSTR-1 filing status (bars, ₹ Cr, left axis)
// and cumulative % of ITC (line, right axis). Clicking a bar opens an invoice popup.
// AI overview predicts which vendors are likely to file late next period.
// Sample data below is generated (seeded) – replace buildSample() with real data.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const BUCKETS = [
    { key: "ontime", label: "Filed", color: "#2e9e5b", reasons: ["GSTR-1 filed by due date"] },
    { key: "late", label: "Delayed filing", color: "#e9a800", reasons: ["GSTR-1 filed after due date", "Filed through IFF late", "Invoice reported in a later period"] },
    { key: "notfiled", label: "Not filed", color: "#d64545", reasons: ["GSTR-1 not filed", "Registration suspended", "Registration cancelled", "Vendor not responding"] },
  ];
  const STATUS_ORDER = { Open: 0, Pending: 1, Reconciled: 2 };
  const GSTINS = ["27AABCX1234F1Z5", "29AABCX1234F1Z1", "07AABCX1234F1Z9"];
  const PERIODS = ["Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026", "Nov 2026"];
  const NEXT_PERIOD = "Dec 2026";
  const N_VENDORS = 40;

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function buildSample() {
    const r = rng(23), rows = [];
    const pick = a => a[Math.floor(r() * a.length)];
    // each vendor has its own filing habit
    const vendors = Array.from({ length: N_VENDORS }, (_, i) => {
      const u = r();
      const habit = u < 0.6 ? [0.95, 0.04] : u < 0.85 ? [0.7, 0.22] : [0.4, 0.3]; // [on time, late]; rest = not filed
      return { name: `Vendor ${i + 1}`, w: Math.exp(-0.07 * i), habit, seq: 0 };
    });
    PERIODS.forEach((_, p) => vendors.forEach(v => {
      const u = r(), recent = p >= 6 ? 0.08 : 0;       // the latest returns are still more often outstanding
      const filing = u < v.habit[0] - recent ? "ontime" : u < v.habit[0] + v.habit[1] - recent / 2 ? "late" : "notfiled";
      const b = BUCKETS.find(x => x.key === filing);
      const n = 1 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const itc = v.w * (0.4 + r()) * 1.15;               // ₹ L
        const age = PERIODS.length - 1 - p, s = r();
        const status = filing === "ontime" ? (s < 0.9 ? "Reconciled" : "Pending")
          : age > 2 ? (s < 0.45 ? "Reconciled" : s < 0.75 ? "Pending" : "Open")
          : (s < 0.15 ? "Reconciled" : s < 0.5 ? "Pending" : "Open");
        rows.push({ vendor: v.name, invNo: `C${v.name.slice(7)}/26-27/${String(++v.seq).padStart(4, "0")}`,
          gstin: pick(GSTINS), period: p, filing, itc, reason: pick(b.reasons), status });
      }
    }));
    return rows;
  }
  const ALL = buildSample();
  // per-GSTIN ITC with vendors who have not filed for the latest period, for the Upcoming Dues list (₹ L)
  window.KPI = window.KPI || {};
  KPI.comp = g => { const r = ALL.filter(x => x.gstin === g && x.period === PERIODS.length - 1 && x.filing === "notfiled");
    return { itc: r.reduce((s, x) => s + x.itc, 0), vendors: new Set(r.map(x => x.vendor)).size, period: PERIODS[PERIODS.length - 1] }; };

  const state = { view: "chart", bucket: null, fPeriod: "All", fVendor: "All", fStatus: "All", animate: true };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sum = (rows, k = "itc") => rows.reduce((s, x) => s + x[k], 0);
  const cr = l => `₹ ${(l / 100).toFixed(2)} Cr`;
  const amt = l => l >= 100 ? cr(l) : `₹ ${l.toFixed(2)} L`;
  const pLabel = p => `${p + 1} · ${PERIODS[p]}`;
  const data = () => { const g = $("gstinFilter").value; return ALL.filter(x => g === "all" || x.gstin === g); };
  const totals = rows => BUCKETS.map(b => {
    const l = rows.filter(x => x.filing === b.key);
    return { ...b, itc: sum(l), n: l.length, vendors: new Set(l.map(x => x.vendor)).size };
  });

  // ---------- horizontal Pareto: filing status by ITC, largest first; bars on the bottom axis, cumulative % on the top ----------
  function renderChart(t) {
    const el = $("compChart");
    const W = 760, H = 310, L = 118, R = 58, T = 46, B = 40;
    const list = [...t].sort((a, b) => b.itc - a.itc);
    const total = sum(t) || 1;
    const max = Math.max(...t.map(b => b.itc)) / 100 || 1;
    const nice = [0.1, 0.25, 0.5, 1, 2, 2.5, 5];
    const step = nice.find(s => max / s <= 4) || 5, top = step * 4;
    const xV = v => L + (W - L - R) * v / top, xP = pct => L + (W - L - R) * pct / 100;
    const gh = (H - T - B) / list.length, bh = Math.min(42, gh * 0.58);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let pct = 0; pct <= 100; pct += 25)
      s += `<line x1="${xP(pct)}" x2="${xP(pct)}" y1="${T}" y2="${H - B}" class="grid"/>
        <text x="${xP(pct)}" y="${T - 8}" class="xtick">${pct}%</text>
        <text x="${xP(pct)}" y="${H - B + 16}" class="xtick">${(top * pct / 100).toFixed(step < 1 ? 2 : 1)}</text>`;
    s += `<text x="${(L + W - R) / 2}" y="14" class="yaxis">Cumulative %</text><text x="${(L + W - R) / 2}" y="${H - 6}" class="yaxis">ITC (₹ Cr)</text>`;
    let cum = 0;
    const pts = list.map((b, i) => {
      const cy = T + gh * i + gh / 2, v = b.itc / 100;
      cum += b.itc;
      s += `<g class="rbar" data-bucket="${b.key}"><title>${b.label}: ${cr(b.itc)} · ${(b.itc / total * 100).toFixed(1)}% of ITC · ${b.vendors} vendors</title>
        <rect x="${L}" y="${cy - bh / 2}" width="${Math.max(xV(v) - L, 2)}" height="${bh}" fill="${b.color}" rx="3"/>
        <text x="${xV(v) + 6}" y="${cy + 15}" class="bval" style="text-anchor:start">${v.toFixed(2)}</text></g>
        <text x="${L - 10}" y="${cy + 4}" class="xtick" data-bucket="${b.key}" style="fill:${b.color};text-anchor:end">${b.label}</text>`;
      return [xP(cum / total * 100), cy, cum / total * 100];
    });
    s += `<polyline class="cum-line" points="${pts.map(p => p[0] + "," + p[1]).join(" ")}"/>`;
    pts.forEach(([x, y, pct]) => s += `<circle class="cum-dot" cx="${x}" cy="${y}" r="4.5"><title>Cumulative ${pct.toFixed(1)}%</title></circle>
      <text class="cum-val" x="${x + 9}" y="${y - 4}">${pct.toFixed(1)}%</text>`);
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  function renderTable(t) {
    const total = sum(t) || 1; let cum = 0;
    $("compTable").innerHTML = `<thead><tr><th>Filing status</th><th>ITC (₹ Cr)</th><th>% of ITC</th><th>Cumulative %</th><th>Vendors</th><th>Invoices</th></tr></thead><tbody>
      ${t.map(b => { cum += b.itc; return `<tr class="clickable" data-bucket="${b.key}"><td><span class="dot" style="background:${b.color}"></span>${b.label}</td>
        <td>${(b.itc / 100).toFixed(2)}</td><td>${(b.itc / total * 100).toFixed(1)}%</td><td>${(cum / total * 100).toFixed(1)}%</td><td>${b.vendors}</td><td>${b.n}</td></tr>`; }).join("")}
      </tbody><tfoot><tr><td>Total</td><td>${(sum(t) / 100).toFixed(2)}</td><td>100%</td><td></td><td></td><td>${t.reduce((a, b) => a + b.n, 0)}</td></tr></tfoot>`;
  }

  function renderCards(t) {
    const total = sum(t), g = k => t.find(b => b.key === k), pct = k => total ? g(k).itc / total * 100 : 0;
    const atRisk = g("notfiled").itc;
    $("compCards").innerHTML = [
      ["Filed on time", `${pct("ontime").toFixed(1)}%`, `${amt(g("ontime").itc)} ITC · ${g("ontime").vendors} vendors`, "ok"],
      ["Filed late", `${pct("late").toFixed(1)}%`, `${amt(g("late").itc)} ITC · ${g("late").vendors} vendors`, "warn"],
      ["Not filed", `${pct("notfiled").toFixed(1)}%`, `${amt(g("notfiled").itc)} ITC · ${g("notfiled").vendors} vendors`, "bad"],
      ["ITC at risk", amt(atRisk), "Not in GSTR-2B – cannot be claimed in GSTR-3B", "bad"],
    ].map(([l, v, s, c]) => `<div class="kpi comp-${c}"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${s}</p></div>`).join("");

    if ($("compCardValue")) { // Overview page card
      $("compCardValue").textContent = `${(pct("late") + pct("notfiled")).toFixed(1)}%`;
      $("compCardDelta").textContent = `₹ ${(atRisk / 100).toFixed(2)} Cr at risk`;
      $("compCardSub").textContent = `Not filed ${pct("notfiled").toFixed(1)}% · Filed late ${pct("late").toFixed(1)}%`;
    }
  }

  // ---------- AI overview ----------
  // Probability of filing late (or not at all) next period, from each vendor's history:
  // recent periods count more (weight 0.8^age), with a light prior (Laplace smoothing).
  function lateProbability(rows) {
    const by = new Map();
    rows.forEach(x => {
      let v = by.get(x.vendor); if (!v) by.set(x.vendor, v = { vendor: x.vendor, periods: new Map(), itc: 0 });
      v.periods.set(x.period, x.filing); v.itc += x.itc;
    });
    return [...by.values()].map(v => {
      let w = 0, bad = 0, lateCount = 0;
      v.periods.forEach((f, p) => {
        const wt = Math.pow(0.8, PERIODS.length - 1 - p);
        w += wt; if (f !== "ontime") { bad += wt; lateCount++; }
      });
      return { ...v, prob: (bad + 0.5) / (w + 1.5), lateCount, n: v.periods.size, avgItc: v.itc / PERIODS.length };
    }).sort((a, b) => b.prob - a.prob || b.itc - a.itc);
  }

  function renderInsights(rows, t) {
    const total = sum(t);
    if (!total) { $("compNarrative").textContent = "No data for this selection."; $("compGauge").innerHTML = ""; return; }
    const g = k => t.find(b => b.key === k);
    const nf = rows.filter(x => x.filing === "notfiled");
    const nfBy = [...nf.reduce((m, x) => m.set(x.vendor, (m.get(x.vendor) || 0) + x.itc), new Map())].sort((a, b) => b[1] - a[1]);
    const risk = lateProbability(rows);
    const top = risk[0], watch = risk.filter(v => v.prob >= 0.5);
    const exposure = watch.reduce((s, v) => s + v.avgItc, 0);
    const latest = rows.filter(x => x.period === PERIODS.length - 1 && x.filing !== "ontime");

    const parts = [
      `<b>${(g("ontime").itc / total * 100).toFixed(1)}%</b> of ITC (${cr(g("ontime").itc)}) is with vendors who filed GSTR-1 on time.`,
      `<b>${amt(g("notfiled").itc)}</b> is at risk because ${g("notfiled").vendors} vendors have not filed` +
        (nfBy.length ? ` – ${nfBy.slice(0, 2).map(([v, a]) => `${v} (${amt(a)})`).join(" and ")} hold the most; hold the GST portion of their payments until they file.` : "."),
      `<b>${top.vendor}</b> has a <b>${Math.round(top.prob * 100)}%</b> probability of filing late next month (${NEXT_PERIOD}) – late or not filed in ${top.lateCount} of the last ${top.n} periods, with about ${amt(top.avgItc)} ITC a month.`,
      watch.length > 1 ? `${watch.length} vendors are above 50% (${watch.slice(1, 4).map(v => `${v.vendor} ${Math.round(v.prob * 100)}%`).join(", ")}${watch.length > 4 ? ", …" : ""}); together about ${amt(exposure)} of monthly ITC could move to next period.` : "",
      latest.length ? `For ${PERIODS[PERIODS.length - 1]}, ${amt(sum(latest))} is still outstanding – follow up before the GSTR-3B due date.` : "",
    ];
    $("compNarrative").innerHTML = parts.filter(Boolean).join(" ");
    const share = (g("late").itc + g("notfiled").itc) / total * 100;
    const color = share < 5 ? "#2e9e5b" : share < 10 ? "#e9b300" : "#d64545";
    (window.KPI_STATUS = window.KPI_STATUS || {})["compCard"] = color === "#2e9e5b" ? "ok" : color === "#e9b300" ? "warn" : "bad";   // section status on the Overview
    $("compGauge").innerHTML = `
      <span class="rec-label">ITC on non-compliant vendors</span>
      <span class="rec-value" style="color:${color}">${share.toFixed(1)}%</span>
      <span class="rec-bar"><i style="width:${Math.min(share * 4, 100)}%;background:${color}"></i></span>
      <span class="rec-sub">${watch.length} vendors likely to file late in ${NEXT_PERIOD} · ~${amt(exposure)} ITC</span>`;
  }

  // ---------- popup ----------
  let modalRows = [];
  function renderModal() {
    const m = $("compModal");
    if (!state.bucket) { m.hidden = true; document.body.classList.remove("modal-open"); return; }
    const b = BUCKETS.find(x => x.key === state.bucket);
    const inB = data().filter(x => x.filing === b.key);
    const base = inB.filter(x => (state.fPeriod === "All" || x.period === +state.fPeriod) && (state.fVendor === "All" || x.vendor === state.fVendor));
    const rows = base.filter(x => state.fStatus === "All" || x.status === state.fStatus);
    const total = sum(rows);
    modalRows = rows.map(x => ({ ...x, share: total ? x.itc / total * 100 : 0 }))
      .sort((a, c) => STATUS_ORDER[a.status] - STATUS_ORDER[c.status] || c.itc - a.itc);

    $("compTitle").innerHTML = `<span class="dot" style="background:${b.color}"></span>${b.label} <small>${rows.length} invoices · ${amt(total)} ITC</small>`;
    // filter options (vendors limited to those in this bucket)
    const vendors = [...new Set(inB.map(x => x.vendor))].sort((a, c) => +a.slice(7) - +c.slice(7));
    $("compFPeriod").innerHTML = `<option value="All">All periods</option>` + PERIODS.map((_, i) => `<option value="${i}">${pLabel(i)}</option>`).join("");
    $("compFVendor").innerHTML = `<option value="All">All vendors</option>` + vendors.map(v => `<option>${v}</option>`).join("");
    $("compFPeriod").value = state.fPeriod; $("compFVendor").value = state.fVendor;
    const count = s => s === "All" ? base.length : base.filter(x => x.status === s).length;
    $("compFStatus").innerHTML = ["All", "Open", "Pending", "Reconciled"].map(s =>
      `<button class="status-filter f-${s.toLowerCase()}${state.fStatus === s ? " on" : ""}" data-status="${s}">${s} <b>${count(s)}</b></button>`).join("");

    $("compModalTable").innerHTML = `<thead><tr><th>Vendor</th><th>Invoice</th><th>Filing period</th><th>Value (ITC ₹ L)</th><th>Share</th><th>Reason</th><th>Status</th></tr></thead><tbody>
      ${modalRows.map(x => `<tr><td>${esc(x.vendor)}</td><td class="mono">${esc(x.invNo)}</td><td>${pLabel(x.period)}</td><td>${x.itc.toFixed(2)}</td>
        <td>${x.share.toFixed(1)}%</td><td>${esc(x.reason)}</td><td><span class="status s-${x.status.toLowerCase()}">${x.status}</span></td></tr>`).join("")
        || `<tr><td colspan="7">No invoices for these filters</td></tr>`}</tbody>`;
    m.hidden = false; document.body.classList.add("modal-open");
  }

  function downloadCsv() {
    if (!modalRows.length) return;
    const b = BUCKETS.find(x => x.key === state.bucket);
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [["Filing status", "Vendor", "Invoice", "Filing period", "ITC (Rs L)", "Share %", "Reason", "Status"].map(q).join(","),
      ...modalRows.map(x => [b.label, x.vendor, x.invNo, pLabel(x.period), x.itc.toFixed(2), x.share.toFixed(1), x.reason, x.status].map(q).join(","))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `vendor_compliance_${b.key}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function render() {
    const rows = data(), t = totals(rows);
    renderCards(t); renderChart(t); renderTable(t); renderInsights(rows, t);
    $("compChartView").hidden = state.view !== "chart";
    $("compTableView").hidden = state.view !== "table";
    renderModal();
    state.animate = false;
  }

  // ---------- events ----------
  $("compLegend").innerHTML = BUCKETS.map(b => `<span><i style="background:${b.color}"></i>${b.label}</span>`).join("") +
    `<span class="cmp-key cum-key"><i></i>Cumulative %</span>`;
  $("compSection").addEventListener("click", e => {
    const el = e.target.closest("[data-bucket]"); if (!el) return;
    Object.assign(state, { bucket: el.dataset.bucket, fPeriod: "All", fVendor: "All", fStatus: "All" }); renderModal();
  });
  $("compViewToggle").addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    [...e.currentTarget.children].forEach(c => c.classList.toggle("on", c === btn));
    state.view = btn.dataset.value; state.animate = true; render();
  });
  $("compFPeriod").addEventListener("change", e => { state.fPeriod = e.target.value; renderModal(); });
  $("compFVendor").addEventListener("change", e => { state.fVendor = e.target.value; renderModal(); });
  $("compFStatus").addEventListener("click", e => { const b = e.target.closest("[data-status]"); if (b) { state.fStatus = b.dataset.status; renderModal(); } });
  const close = () => { state.bucket = null; renderModal(); };
  $("compClose").addEventListener("click", close);
  $("compDownload").addEventListener("click", downloadCsv);
  $("compModal").addEventListener("click", e => { if (e.target.id === "compModal") close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && state.bucket) close(); });
  document.addEventListener("filterschange", () => { state.animate = true; render(); });
  render();

  // monthly trend for the KIGS dashboard card (Apr–Nov)
  (window.KIGS_TREND = window.KIGS_TREND || {}).compCard = () => {
    const rows = data(), share = k => PERIODS.map((_, p) => { const m = rows.filter(x => x.period === p); return m.length ? sum(m.filter(x => x.filing === k)) / sum(m) * 100 : null; });
    return { unit: "pct", series: [{ name: "Filed late", c: "#e9a800", vals: share("late") }, { name: "Not filed", c: "#d64545", vals: share("notfiled") }] };
  };
})();
