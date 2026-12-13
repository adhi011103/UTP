// =====================================================================
// ITC Utilisation Ratio
// Bar + line combo by month: ITC available (opening + availed) and ITC utilised
// (bars, ₹ Cr, left axis) with the utilisation % line (right axis).
// Clicking a bar opens a popup of ledger entries by tax head (IGST / CGST / SGST).
// Sample data below is generated (seeded) – replace buildSample() with real data.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const HEADS = ["CGST", "IGST", "SGST"];
  const headLabel = x => `Head ${x.no} (${x.head})`;   // fixed number from the unfiltered table; category in brackets
  const HEAD_SHARE = { IGST: 0.45, CGST: 0.275, SGST: 0.275 };
  const KINDS = {
    avail: { label: "ITC available", color: "#9db8ee" },
    used: { label: "ITC utilised", color: "#00338D" },
  };
  const STATUS_ORDER = { Open: 0, Pending: 1, Reconciled: 2 };
  const GSTINS = ["27AABCX1234F1Z5", "29AABCX1234F1Z1", "07AABCX1234F1Z9"];
  const GSTIN_SHARE = [0.5, 0.3, 0.2];
  const MONTHS = ["Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026", "Nov 2026"];
  const AVAIL_REASONS = {
    IGST: ["Availed – GSTR-2B B2B invoices", "Availed – Import of goods (BoE)", "Availed – RCM paid", "Reclaimed – earlier reversal"],
    CGST: ["Availed – GSTR-2B B2B invoices", "Availed – RCM paid", "Reclaimed – earlier reversal"],
    SGST: ["Availed – GSTR-2B B2B invoices", "Availed – RCM paid", "Reclaimed – earlier reversal"],
  };
  // Sec 49A/49B order: IGST credit first against IGST, then CGST/SGST; CGST/SGST against own head, then IGST
  const USE_REASONS = {
    IGST: ["Set off – IGST output", "Set off – CGST output (cross)", "Set off – SGST output (cross)"],
    CGST: ["Set off – CGST output", "Set off – IGST output (cross)"],
    SGST: ["Set off – SGST output", "Set off – IGST output (cross)"],
  };

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // rows: one ledger entry each {gstin, month, kind: avail|used, head, value (₹ L), reason, status}
  function buildSample() {
    const r = rng(41), rows = [];
    const pick = a => a[Math.floor(r() * a.length)];
    const statusFor = (m, reason) => {
      if (reason === "Opening balance") return "Reconciled";
      const age = MONTHS.length - 1 - m, s = r();
      return age > 2 ? (s < 0.85 ? "Reconciled" : s < 0.95 ? "Pending" : "Open")
        : age > 0 ? (s < 0.55 ? "Reconciled" : s < 0.85 ? "Pending" : "Open")
        : (s < 0.2 ? "Reconciled" : s < 0.55 ? "Pending" : "Open");
    };
    const split = (total, n) => { const w = Array.from({ length: n }, () => 0.4 + r()); const s = w.reduce((a, b) => a + b, 0); return w.map(x => total * x / s); };
    GSTINS.forEach((g, gi) => HEADS.forEach(h => {
      let bal = 28 * GSTIN_SHARE[gi] * HEAD_SHARE[h];                  // opening for Apr (₹ L)
      MONTHS.forEach((_, m) => {
        const availed = 39.4 * GSTIN_SHARE[gi] * HEAD_SHARE[h] * (0.8 + r() * 0.4);
        // utilisation dips mid-year (Jul–Aug) and for CGST/SGST in one state
        const dip = (m === 3 ? 0.38 : m === 4 ? 0.3 : m === 6 ? 0.22 : 0) + (h !== "IGST" && gi === 2 ? 0.06 : 0);
        const ratio = Math.max(0.5, 0.975 - dip - r() * 0.05);
        const used = (bal + availed) * ratio;
        rows.push({ gstin: g, month: m, kind: "avail", head: h, value: bal, reason: "Opening balance", status: "Reconciled" });
        const reasons = AVAIL_REASONS[h], n = 2 + Math.floor(r() * 2);
        split(availed, n).forEach((v, i) => {
          const reason = i === 0 ? reasons[0] : pick(reasons.slice(1));
          rows.push({ gstin: g, month: m, kind: "avail", head: h, value: v, reason, status: statusFor(m, reason) });
        });
        const ur = USE_REASONS[h];
        const w = split(1, ur.length).map((v, i) => i === 0 ? v * 2.5 : v);   // own head takes most of it
        const ws = w.reduce((a, b) => a + b, 0);
        w.forEach((v, i) => rows.push({ gstin: g, month: m, kind: "used", head: h, value: used * v / ws, reason: ur[i], status: statusFor(m, ur[i]) }));
        bal = bal + availed - used;
      });
    }));
    return rows;
  }
  const ALL = buildSample();
  window.UTIL_LEDGER = { ALL, MONTHS, HEADS };
  // per-GSTIN closing ITC balance for the latest month, for the Upcoming Dues list (₹ L)
  window.KPI = window.KPI || {};
  KPI.util = g => ALL.filter(x => x.gstin === g && x.month === MONTHS.length - 1).reduce((s, x) => s + (x.kind === "avail" ? x.value : -x.value), 0);   // shared with the ITC Movement section (data/movement.js)

  const state = { view: "chart", month: null, kind: null, fHead: "All", fStatus: "All", animate: true };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sum = rows => rows.reduce((s, x) => s + x.value, 0);
  const cr = l => `₹ ${(l / 100).toFixed(2)} Cr`;
  const amt = l => l >= 100 ? cr(l) : l >= 1 ? `₹ ${l.toFixed(2)} L` : `₹ ${Math.round(l * 1e5).toLocaleString("en-IN")}`;
  const data = () => { const g = $("gstinFilter").value; return ALL.filter(x => g === "all" || x.gstin === g); };
  const cof = () => parseFloat($("cofFilter")?.value) || 0;

  function monthly(rows) {
    return MONTHS.map((label, m) => {
      const r = rows.filter(x => x.month === m);
      const opening = sum(r.filter(x => x.kind === "avail" && x.reason === "Opening balance"));
      const avail = sum(r.filter(x => x.kind === "avail"));
      const used = sum(r.filter(x => x.kind === "used"));
      const byHead = Object.fromEntries(HEADS.map(h => [h, {
        avail: sum(r.filter(x => x.head === h && x.kind === "avail")),
        used: sum(r.filter(x => x.head === h && x.kind === "used")) }]));
      return { m, label, opening, availed: avail - opening, avail, used, closing: avail - used, pct: avail ? used / avail * 100 : 0, byHead };
    });
  }

  // red / amber / green by utilisation %, the same limits as the table and card status
  const rag = pct => pct >= 95 ? "#2e9e5b" : pct >= 85 ? "#e9a800" : "#d64545";
  const RAG_KEY = [["#2e9e5b", "95% and above"], ["#e9a800", "85% to 95%"], ["#d64545", "Below 85%"]];

  // ---------- Pareto: months by ITC available, largest first; available and utilised bars with the utilisation % line ----------
  function renderChart(t) {
    const el = $("utilChart");
    const W = 760, H = 310, L = 58, R = 54, B = 40, T = 24;
    const list = t.map((x, m) => ({ ...x, m })).sort((a, b) => b.avail - a.avail);
    const max = Math.max(...list.map(x => x.avail)) / 100 || 1;
    const nice = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2];
    const step = nice.find(s => max / s <= 4) || 2, top = step * 4;
    const yL = v => T + (H - T - B) * (1 - v / top), yR = pct => T + (H - T - B) * (1 - pct / 100);
    const gw = (W - L - R) / list.length, bw = Math.min(30, gw * 0.36);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let pct = 0; pct <= 100; pct += 25)
      s += `<line x1="${L}" x2="${W - R}" y1="${yR(pct)}" y2="${yR(pct)}" class="grid"/><text x="${L - 8}" y="${yR(pct) + 4}" class="ytick">${(top * pct / 100).toFixed(2)}</text>
        <text x="${W - R + 8}" y="${yR(pct) + 4}" class="ytick right">${pct}%</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">ITC (₹ Cr)</text><text transform="translate(${W - 10} ${(H - B) / 2}) rotate(90)" class="yaxis">Utilisation %</text>`;
    const pts = list.map((x, i) => {
      const cx = L + gw * i + gw / 2;
      [["avail", x.avail, cx - bw - 1, "#c9d3e3"], ["used", x.used, cx + 1, rag(x.pct)]].forEach(([k, val, bx, fill]) => {
        const v = val / 100;
        s += `<g class="rbar" data-month="${x.m}" data-kind="${k}"><title>${x.label} · ${KINDS[k].label}: ${cr(val)}</title>
          <rect x="${bx}" y="${yL(v)}" width="${bw}" height="${Math.max(yL(0) - yL(v), 0)}" fill="${fill}" rx="3"/>
          <text x="${bx + bw / 2}" y="${yL(0) - 6}" class="bval util-bval">${v.toFixed(2)}</text></g>`;
      });
      s += `<text x="${cx}" y="${H - B + 18}" class="xtick">${x.label}</text>`;
      return [cx, yR(x.pct), x.pct];
    });
    s += `<polyline class="cum-line" points="${pts.map(p => p[0] + "," + p[1]).join(" ")}"/>`;
    pts.forEach(([x, y, pct]) => s += `<circle class="cum-dot" style="fill:${rag(pct)};stroke:#fff" cx="${x}" cy="${y}" r="4.5"><title>Utilisation ${pct.toFixed(1)}%</title></circle>
      <rect x="${x - 22}" y="${y - 23}" width="44" height="15" rx="4" fill="#fff"/><text class="cum-val" style="fill:${rag(pct)}" x="${x}" y="${y - 12}" text-anchor="middle">${pct.toFixed(1)}%</text>`);
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  function renderTable(t) {
    const tot = { opening: t[0]?.opening || 0, availed: t.reduce((a, x) => a + x.availed, 0), used: t.reduce((a, x) => a + x.used, 0) };
    const cell = (x, k, v) => `<td class="cell-link" data-month="${x.m}" data-kind="${k}" title="See ${KINDS[k].label.toLowerCase()} entries">${(v / 100).toFixed(2)}</td>`;
    $("utilTable").innerHTML = `<thead><tr><th>Month</th><th>Opening (₹ Cr)</th><th>Availed (₹ Cr)</th><th>Available (₹ Cr)</th><th>Utilised (₹ Cr)</th><th>Closing (₹ Cr)</th><th>Utilisation %</th></tr></thead><tbody>
      ${t.map(x => `<tr><td>${x.label}</td><td>${(x.opening / 100).toFixed(2)}</td><td>${(x.availed / 100).toFixed(2)}</td>
        ${cell(x, "avail", x.avail)}${cell(x, "used", x.used)}<td>${(x.closing / 100).toFixed(2)}</td>
        <td class="${x.pct >= 95 ? "pos" : x.pct >= 85 ? "mid" : "neg"}">${x.pct.toFixed(1)}%</td></tr>`).join("")}
      </tbody><tfoot><tr><td>FY to date</td><td>${(tot.opening / 100).toFixed(2)}</td><td>${(tot.availed / 100).toFixed(2)}</td>
        <td>${((tot.opening + tot.availed) / 100).toFixed(2)}</td><td>${(tot.used / 100).toFixed(2)}</td>
        <td>${((tot.opening + tot.availed - tot.used) / 100).toFixed(2)}</td><td>${avgPct(t).toFixed(1)}%</td></tr></tfoot>`;
  }

  const avgPct = t => t.length ? t.reduce((a, x) => a + x.pct, 0) / t.length : 0;
  const fyTotals = t => {
    const avail = (t[0]?.opening || 0) + t.reduce((a, x) => a + x.availed, 0), used = t.reduce((a, x) => a + x.used, 0);
    return { avail, used, closing: avail - used };
  };

  function renderCards(t) {
    const avg = avgPct(t), fy = fyTotals(t);
    const best = [...t].sort((a, b) => b.pct - a.pct)[0], worst = [...t].sort((a, b) => a.pct - b.pct)[0];
    const tone = avg >= 95 ? "ok" : avg >= 85 ? "warn" : "bad";
    $("utilCards").innerHTML = [
      ["Avg utilisation %", `${avg.toFixed(1)}%`, `Best ${best.label} ${best.pct.toFixed(1)}% · lowest ${worst.label} ${worst.pct.toFixed(1)}%`, tone],
      ["ITC available", cr(fy.avail), `Opening ${amt(t[0].opening)} + availed ${cr(fy.avail - t[0].opening)}`, ""],
      ["ITC utilised", cr(fy.used), `FY ${(fy.used / fy.avail * 100).toFixed(1)}% of available · closing ${amt(fy.closing)}`, ""],
    ].map(([l, v, s, c]) => `<div class="kpi${c ? " comp-" + c : ""}"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${s}</p></div>`).join("");

    if ($("utilCardValue")) { // Overview page card
      $("utilCardValue").textContent = `${avg.toFixed(1)}%`;
      $("utilCardMeter").style.width = `${Math.min(avg, 100)}%`;
      $("utilCardSub").textContent = `Utilised ${cr(fy.used)} of ${cr(fy.avail)} available`;
    }
  }

  // ---------- AI overview ----------
  function renderInsights(rows, t) {
    if (!rows.length) { $("utilNarrative").textContent = "No data for this selection."; $("utilGauge").innerHTML = ""; return; }
    const avg = avgPct(t), fy = fyTotals(t), last = t[t.length - 1];
    const low = t.filter(x => x.pct < 90);
    const heads = HEADS.map(h => ({ h, closing: last.byHead[h].avail - last.byHead[h].used, pct: last.byHead[h].avail ? last.byHead[h].used / last.byHead[h].avail * 100 : 0 }))
      .sort((a, b) => b.closing - a.closing);
    const idleCost = last.closing * cof() / 100 / 12;
    const open = rows.filter(x => x.month === last.m && x.status === "Open");
    const parts = [
      `Average utilisation is <b>${avg.toFixed(1)}%</b> – ${cr(fy.used)} of ${cr(fy.avail)} ITC available this year was set off against output tax.`,
      low.length ? `It dipped below 90% in <b>${low.map(x => `${x.label} (${x.pct.toFixed(1)}%)`).join(", ")}</b>, when credit built up faster than output liability.` : `Every month stayed above 90%.`,
      `${last.label} closes with <b>${amt(last.closing)}</b> unused; ${heads[0].h} holds the most (${amt(heads[0].closing)}, ${heads[0].pct.toFixed(1)}% used)` +
        (heads[0].h !== "IGST" ? ` – CGST and SGST credit cannot be set off against each other, so plan intra-state outward supplies or check if it can be used against IGST.` : ` – use it against CGST/SGST output before paying those heads in cash.`),
      cof() ? `At ${cof()}% cost of funds this idle balance costs about <b>${amt(idleCost)}</b> a month.` : "",
      open.length ? `${open.length} ${last.label} entries (${amt(sum(open))}) are still open – clear them before filing GSTR-3B.` : "",
    ];
    $("utilNarrative").innerHTML = parts.filter(Boolean).join(" ");
    const color = avg >= 95 ? "#2e9e5b" : avg >= 85 ? "#e9b300" : "#d64545";
    (window.KPI_STATUS = window.KPI_STATUS || {})["utilCard"] = color === "#2e9e5b" ? "ok" : color === "#e9b300" ? "warn" : "bad";   // section status on the Overview
    $("utilGauge").innerHTML = `
      <span class="rec-label">Average ITC utilisation</span>
      <span class="rec-value" style="color:${color}">${avg.toFixed(1)}%</span>
      <span class="rec-bar"><i style="width:${Math.min(avg, 100)}%;background:${color}"></i></span>
      <span class="rec-sub">${amt(last.closing)} idle at ${last.label} close${cof() ? ` · ~${amt(idleCost)}/month at ${cof()}% CoF` : ""}</span>`;
  }

  // ---------- popup ----------
  let modalRows = [];
  function renderModal() {
    const md = $("utilModal");
    if (state.month === null) { md.hidden = true; document.body.classList.remove("modal-open"); return; }
    const k = KINDS[state.kind];
    const byOrder = (a, c) => STATUS_ORDER[a.status] - STATUS_ORDER[c.status] || c.value - a.value;
    // number every entry once in the unfiltered order, so filters keep the original head numbers
    const inSel = data().filter(x => x.month === state.month && x.kind === state.kind).sort(byOrder).map((x, i) => ({ ...x, no: i + 1 }));
    const base = inSel.filter(x => state.fHead === "All" || x.head === state.fHead);
    const rows = base.filter(x => state.fStatus === "All" || x.status === state.fStatus);
    const total = sum(rows);
    modalRows = rows.map(x => ({ ...x, share: total ? x.value / total * 100 : 0 }))
      .sort((a, c) => STATUS_ORDER[a.status] - STATUS_ORDER[c.status] || c.value - a.value);

    $("utilTitle").innerHTML = `<span class="dot" style="background:${k.color}"></span>${k.label} · ${MONTHS[state.month]} <small>${rows.length} entries · ${amt(total)}</small>`;
    $("utilFHead").innerHTML = `<option value="All">All categories</option>` + HEADS.map(h => `<option>${h}</option>`).join("");
    $("utilFHead").value = state.fHead;
    const count = s => s === "All" ? base.length : base.filter(x => x.status === s).length;
    $("utilFStatus").innerHTML = ["All", "Open", "Pending", "Reconciled"].map(s =>
      `<button class="status-filter f-${s.toLowerCase()}${state.fStatus === s ? " on" : ""}" data-status="${s}">${s} <b>${count(s)}</b></button>`).join("");

    $("utilModalTable").innerHTML = `<thead><tr><th>Head (CGST / IGST / SGST)</th><th>Value (₹ L)</th><th>Share</th><th>Reason</th><th>Status</th></tr></thead><tbody>
      ${modalRows.map((x, i) => `<tr><td><b>${headLabel(x)}</b></td><td>${x.value.toFixed(2)}</td><td>${x.share.toFixed(1)}%</td>
        <td>${esc(x.reason)}</td><td><span class="status s-${x.status.toLowerCase()}">${x.status}</span></td></tr>`).join("")
        || `<tr><td colspan="5">No entries for these filters</td></tr>`}</tbody>`;
    md.hidden = false; document.body.classList.add("modal-open");
  }

  function downloadCsv() {
    if (!modalRows.length) return;
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [["Month", "Type", "Head (CGST / IGST / SGST)", "Value (Rs L)", "Share %", "Reason", "Status"].map(q).join(","),
      ...modalRows.map((x, i) => [MONTHS[x.month], KINDS[x.kind].label, headLabel(x), x.value.toFixed(2), x.share.toFixed(1), x.reason, x.status].map(q).join(","))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `itc_${state.kind === "avail" ? "available" : "utilised"}_${MONTHS[state.month].replace(" ", "_")}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function render() {
    const rows = data(), t = monthly(rows);
    renderCards(t); renderChart(t); renderTable(t); renderInsights(rows, t);
    $("utilChartView").hidden = state.view !== "chart";
    $("utilTableView").hidden = state.view !== "table";
    renderModal();
    state.animate = false;
  }

  // ---------- events ----------
  $("utilLegend").innerHTML = [["#c9d3e3", "ITC available"]].concat(RAG_KEY.map(([c, l]) => [c, "Utilised, " + l.toLowerCase()]))
    .map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join("") + `<span class="cmp-key cum-key"><i></i>Utilisation %</span>`;
  $("utilSection").addEventListener("click", e => {
    const el = e.target.closest("[data-month]"); if (!el) return;
    Object.assign(state, { month: +el.dataset.month, kind: el.dataset.kind, fHead: "All", fStatus: "All" }); renderModal();
  });
  $("utilViewToggle").addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    [...e.currentTarget.children].forEach(c => c.classList.toggle("on", c === btn));
    state.view = btn.dataset.value; state.animate = true; render();
  });
  $("utilFHead").addEventListener("change", e => { state.fHead = e.target.value; renderModal(); });
  $("utilFStatus").addEventListener("click", e => { const b = e.target.closest("[data-status]"); if (b) { state.fStatus = b.dataset.status; renderModal(); } });
  const close = () => { state.month = null; renderModal(); };
  $("utilClose").addEventListener("click", close);
  $("utilDownload").addEventListener("click", downloadCsv);
  $("utilModal").addEventListener("click", e => { if (e.target.id === "utilModal") close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && state.month !== null) close(); });
  document.addEventListener("filterschange", () => { state.animate = true; render(); });
  render();

  // monthly trend for the KIGS dashboard card (Apr–Nov)
  (window.KIGS_TREND = window.KIGS_TREND || {}).utilCard = () => {
    const g = $("gstinFilter").value, rows = ALL.filter(x => g === "all" || x.gstin === g);
    const of = (m, k) => rows.filter(x => x.month === m && x.kind === k).reduce((s, x) => s + x.value, 0);
    const vals = MONTHS.map((_, m) => of(m, "used") / of(m, "avail") * 100);
    return { unit: "pct", series: [{ name: "Utilisation", c: "#9aa8c4", vals, dots: vals.map(rag) }], legend: [{ c: "#2e9e5b", l: "95%+" }, { c: "#e9a800", l: "85–95%" }, { c: "#d64545", l: "Below 85%" }] };
  };
})();
