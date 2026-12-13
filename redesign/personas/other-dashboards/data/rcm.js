// =====================================================================
// RCM Paid vs Claimed
// Clustered bars by month: RCM paid in cash and RCM ITC claimed in GSTR-3B (₹ L),
// with the monthly variance (paid − claimed) as a red line on the same axis.
// Clicking a bar opens a popup of entries by RCM category (Import of services / Inward supply).
// Sample data below is generated (seeded) – replace buildSample() with real data.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const CATS = {
    import: { label: "Import of services", services: ["Software subscription (overseas)", "Consulting – overseas", "Cloud hosting", "Overseas legal fees"] },
    inward: { label: "Inward supply", services: ["GTA freight", "Legal services", "Director sitting fees", "Security services", "Renting of motor vehicle"] },
  };
  const KINDS = {
    paid: { label: "RCM paid", color: "#9db8ee" },
    claimed: { label: "RCM ITC claimed", color: "#00338D" },
  };
  const STATUS_ORDER = { Open: 0, Pending: 1, Reconciled: 2 };
  const GSTINS = ["27AABCX1234F1Z5", "29AABCX1234F1Z1", "07AABCX1234F1Z9"];
  const GSTIN_SHARE = [0.5, 0.3, 0.2];
  const MONTHS = ["Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026", "Nov 2026"];
  const OPENING = 0.9;            // ₹ L paid in FY 2025-26 but not yet claimed

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // rows: {gstin, month, kind: paid|claimed, cat, value (₹ L), reason, status}; opening: unclaimed balance per GSTIN
  function buildSample() {
    const r = rng(77), rows = [], opening = {};
    const pick = a => a[Math.floor(r() * a.length)];
    // share of the month's RCM claimed in the same month; low months build a gap, later catch-up months close it
    const CLAIM_RATE = [0.8, 0.78, 0.7, 0.66, 0.75, 0.74, 0.68, 0.74];
    const CATCH_UP = [0.03, 0.04, 0.02, 0.02, 0.06, 0.03, 0.02, 0.06];   // small: claims lag, so the variance stays positive
    const statusFor = m => {
      const age = MONTHS.length - 1 - m, s = r();
      return age > 2 ? (s < 0.8 ? "Reconciled" : s < 0.93 ? "Pending" : "Open")
        : age > 0 ? (s < 0.5 ? "Reconciled" : s < 0.82 ? "Pending" : "Open")
        : (s < 0.2 ? "Reconciled" : s < 0.55 ? "Pending" : "Open");
    };
    GSTINS.forEach((g, gi) => {
      let gap = opening[g] = OPENING * GSTIN_SHARE[gi];
      MONTHS.forEach((_, m) => {
        let paid = 0;
        Object.entries(CATS).forEach(([ck, c]) => {
          const n = ck === "import" ? 1 + Math.floor(r() * 2) : 2 + Math.floor(r() * 3);
          for (let i = 0; i < n; i++) {
            const v = 2.3 * GSTIN_SHARE[gi] * (ck === "import" ? 0.35 : 0.65) / (ck === "import" ? 1.5 : 3) * (0.5 + r());
            paid += v;
            rows.push({ gstin: g, month: m, kind: "paid", cat: ck, value: v, reason: `Paid – ${pick(c.services)}`, status: statusFor(m) });
          }
        });
        const rate = Math.min(1, CLAIM_RATE[m] + (r() - 0.5) * 0.08);
        const claimed = paid * rate + gap * CATCH_UP[m];
        gap += paid - claimed;
        // split the claim into entries by category
        const impShare = 0.3 + r() * 0.1;
        [["import", impShare], ["inward", 1 - impShare]].forEach(([ck, sh]) => {
          const parts = ck === "import" ? 1 : 2, table = ck === "import" ? "Table 4(A)(2)" : "Table 4(A)(3)";
          for (let i = 0; i < parts; i++) {
            const v = claimed * sh / parts * (i === 0 && parts > 1 ? 1.2 : parts > 1 ? 0.8 : 1);
            const late = i === parts - 1 && CATCH_UP[m] >= 0.06;
            rows.push({ gstin: g, month: m, kind: "claimed", cat: ck, value: v,
              reason: late ? `Claimed – earlier month RCM (${table})` : `Claimed in GSTR-3B ${table}`, status: statusFor(m) });
          }
        });
      });
    });
    return { rows, opening };
  }
  const SAMPLE = buildSample(), ALL = SAMPLE.rows;
  // per-GSTIN RCM paid but not yet claimed, for the Upcoming Dues list (₹ L)
  window.KPI = window.KPI || {};
  KPI.rcm = g => ALL.filter(x => x.gstin === g).reduce((s, x) => s + (x.kind === "paid" ? x.value : -x.value), SAMPLE.opening[g] || 0);

  const state = { view: "chart", month: null, kind: null, fCat: "All", fStatus: "All", animate: true };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sum = rows => rows.reduce((s, x) => s + x.value, 0);
  const lakh = l => Math.abs(l) >= 1 ? `₹ ${l.toFixed(2)} L` : `₹ ${Math.round(l * 1e5).toLocaleString("en-IN")}`;
  const fmtVar = v => Math.abs(v) < 0.005 ? "0.00" : (v > 0 ? "+" : "") + v.toFixed(2);
  const gsel = () => $("gstinFilter").value;
  const data = () => ALL.filter(x => gsel() === "all" || x.gstin === gsel());
  const openingFor = () => gsel() === "all" ? OPENING : SAMPLE.opening[gsel()] || 0;
  const catLabel = x => `Category ${x.no} (${CATS[x.cat].label})`;   // fixed number from the unfiltered table

  function monthly(rows) {
    let gap = openingFor();
    return MONTHS.map((label, m) => {
      const r = rows.filter(x => x.month === m);
      const paid = sum(r.filter(x => x.kind === "paid")), claimed = sum(r.filter(x => x.kind === "claimed"));
      const open = gap; gap += paid - claimed;
      return { m, label, paid, claimed, variance: paid - claimed, open, close: gap };
    });
  }
  const totals = t => {
    const paid = t.reduce((a, x) => a + x.paid, 0), claimed = t.reduce((a, x) => a + x.claimed, 0);
    return { paid, claimed, opening: openingFor(), closing: openingFor() + paid - claimed };
  };

  // ---------- chart ----------
  function renderChart(t) {
    const el = $("rcmChart");
    const W = 760, H = 310, L = 58, R = 54, B = 40, T = 18;
    const nice = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5];
    // left axis (bars): headroom so the bars fill ~70% of the height
    const hi = Math.max(...t.map(x => Math.max(x.paid, x.claimed))) * 1.35 || 1;
    const step = nice.find(s => hi / s <= 4) || 5, top = step * 4;
    // right axis (variance): tight to the largest variance, so the line runs high and crosses the bars
    const vHi = Math.max(...t.map(x => x.variance), 0.01);
    const vStep = nice.find(s => vHi / s <= 4) || 5, vTop = vStep * 4;
    const y = v => T + (H - T - B) * (1 - v / top);
    const yR = v => T + (H - T - B) * (1 - Math.max(v, 0) / vTop);
    const gw = (W - L - R) / t.length, bw = Math.min(30, gw * 0.34);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let i = 0; i <= 4; i++)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(step * i)}" y2="${y(step * i)}" class="grid"/>
        <text x="${L - 8}" y="${y(step * i) + 4}" class="ytick">${(step * i).toFixed(step < 1 ? 2 : 1)}</text>
        <text x="${W - R + 8}" y="${yR(vStep * i) + 4}" class="ytick right var-tick">${(vStep * i).toFixed(2)}</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">Value (₹ L)</text>
      <text transform="translate(${W - 10} ${(H - B) / 2}) rotate(90)" class="yaxis var-axis">Variance (₹ L)</text>`;
    const pts = t.map((x, i) => {
      const cx = L + gw * i + gw / 2;
      [["paid", x.paid, -1], ["claimed", x.claimed, 1]].forEach(([k, v, side]) => {
        const bx = side < 0 ? cx - bw - 2 : cx + 2;
        s += `<g class="rbar" data-month="${i}" data-kind="${k}"><title>${x.label} · ${KINDS[k].label}: ${lakh(v)}</title>
          <rect x="${bx}" y="${y(v)}" width="${bw}" height="${Math.max(y(0) - y(v), 0)}" fill="${KINDS[k].color}" rx="3"/>
          <text x="${bx + bw / 2}" y="${y(v) - 5}" class="bval util-bval">${v.toFixed(2)}</text></g>`;
      });
      s += `<text x="${cx}" y="${H - B + 18}" class="xtick">${x.label}</text>`;
      return [cx, yR(x.variance), x.variance];
    });
    s += `<polyline class="var-line" points="${pts.map(p => p[0] + "," + p[1]).join(" ")}"/>`;
    pts.forEach(([x, yy, v]) => s += `<circle class="var-dot" cx="${x}" cy="${yy}" r="4.5"><title>Variance ${lakh(v)}</title></circle>
      <text class="var-val" x="${x}" y="${yy - 10}">${fmtVar(v)}</text>`);
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  function renderTable(t) {
    const tot = totals(t);
    const cell = (x, k, v) => `<td class="cell-link" data-month="${x.m}" data-kind="${k}" title="See ${KINDS[k].label} entries">${v.toFixed(2)}</td>`;
    const sign = v => `<td class="${v > 0.005 ? "neg" : v < -0.005 ? "pos" : ""}">${fmtVar(v)}</td>`;
    $("rcmTable").innerHTML = `<thead><tr><th>Month</th><th>Opening difference (₹ L)</th><th>RCM paid (₹ L)</th><th>RCM ITC claimed (₹ L)</th><th>Variance (₹ L)</th><th>Closing difference (₹ L)</th></tr></thead><tbody>
      ${t.map(x => `<tr><td>${x.label}</td><td>${x.open.toFixed(2)}</td>${cell(x, "paid", x.paid)}${cell(x, "claimed", x.claimed)}${sign(x.variance)}<td>${x.close.toFixed(2)}</td></tr>`).join("")}
      </tbody><tfoot><tr><td>FY to date</td><td>${tot.opening.toFixed(2)}</td><td>${tot.paid.toFixed(2)}</td><td>${tot.claimed.toFixed(2)}</td>
        <td>${(tot.paid - tot.claimed >= 0 ? "+" : "") + (tot.paid - tot.claimed).toFixed(2)}</td><td>${tot.closing.toFixed(2)}</td></tr></tfoot>`;
  }

  function renderCards(t) {
    const tot = totals(t);
    const tone = tot.closing <= 0.05 ? "ok" : tot.closing <= 1 ? "warn" : "bad";
    $("rcmCards").innerHTML = [
      ["Cumulative RCM paid", lakh(tot.paid), `Apr – Nov 2026 · paid in cash under reverse charge`, ""],
      ["Cumulative RCM claimed", lakh(tot.claimed), `${(tot.claimed / tot.paid * 100).toFixed(1)}% of RCM paid claimed as ITC`, ""],
      ["Opening difference", lakh(tot.opening), "Paid in FY 2025-26, not yet claimed", ""],
      ["Closing difference", lakh(tot.closing), `${tot.closing >= tot.opening ? "Up" : "Down"} ${lakh(Math.abs(tot.closing - tot.opening))} since 1 Apr · paid but unclaimed`, tone],
    ].map(([l, v, s, c]) => `<div class="kpi${c ? " comp-" + c : ""}"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${s}</p></div>`).join("");

    if ($("rcmCardValue")) { // Overview page card
      const crv = l => `₹ ${(l / 100).toFixed(2)} Cr`;
      $("rcmCardValue").textContent = crv(tot.paid);
      $("rcmCardSub").textContent = `Claimed as ITC ${crv(tot.claimed)}`;
      $("rcmCardDelta").textContent = `Gap ${crv(tot.closing)} unclaimed`;
    }
  }

  // ---------- AI overview ----------
  function renderInsights(rows, t) {
    if (!rows.length) { $("rcmNarrative").textContent = "No data for this selection."; $("rcmGauge").innerHTML = ""; return; }
    const tot = totals(t), last = t[t.length - 1];
    const gapMonths = [...t].filter(x => x.variance > 0.05).sort((a, b) => b.variance - a.variance);
    const catchUp = t.filter(x => x.variance < -0.2);
    // unclaimed by category over the year (paid − claimed)
    const byCat = Object.keys(CATS).map(ck => ({ ck, gap: sum(rows.filter(x => x.cat === ck && x.kind === "paid")) - sum(rows.filter(x => x.cat === ck && x.kind === "claimed")) }))
      .sort((a, b) => b.gap - a.gap);
    const cofPct = parseFloat($("cofFilter")?.value) || 0, cost = tot.closing * cofPct / 100 / 12;
    const open = rows.filter(x => x.month === last.m && x.status === "Open");
    const parts = [
      `<b>${(tot.claimed / tot.paid * 100).toFixed(1)}%</b> of RCM paid this year (${lakh(tot.claimed)} of ${lakh(tot.paid)}) has been claimed back as ITC.`,
      `The unclaimed difference ${tot.closing >= tot.opening ? "grew" : "fell"} from ${lakh(tot.opening)} on 1 Apr to <b>${lakh(tot.closing)}</b> at the end of ${last.label}.`,
      gapMonths.length ? `The biggest gaps were in <b>${gapMonths.slice(0, 2).map(x => `${x.label} (+${x.variance.toFixed(2)} L)`).join(" and ")}</b>` +
        (catchUp.length ? `; ${catchUp.map(x => x.label).join(", ")} claimed more than was paid as earlier months caught up.` : ".") : "",
      byCat[0].gap > 0.05 ? `Most of the gap is in <b>${CATS[byCat[0].ck].label}</b> (${lakh(byCat[0].gap)}) – check that the self-invoices and RCM payment challans are in place, then claim it in the next GSTR-3B (${byCat[0].ck === "import" ? "Table 4(A)(2)" : "Table 4(A)(3)"}).` : "",
      cofPct ? `At ${cofPct}% cost of funds the unclaimed credit costs about <b>${lakh(cost)}</b> a month.` : "",
      open.length ? `${open.length} ${last.label} entries (${lakh(sum(open))}) are still open.` : "",
    ];
    $("rcmNarrative").innerHTML = parts.filter(Boolean).join(" ");
    const pct = tot.claimed / tot.paid * 100;
    const color = pct >= 98 ? "#2e9e5b" : pct >= 92 ? "#e9b300" : "#d64545";
    (window.KPI_STATUS = window.KPI_STATUS || {})["rcmCard"] = color === "#2e9e5b" ? "ok" : color === "#e9b300" ? "warn" : "bad";   // section status on the Overview
    $("rcmGauge").innerHTML = `
      <span class="rec-label">RCM paid claimed as ITC</span>
      <span class="rec-value" style="color:${color}">${pct.toFixed(1)}%</span>
      <span class="rec-bar"><i style="width:${Math.min(pct, 100)}%;background:${color}"></i></span>
      <span class="rec-sub">${lakh(tot.closing)} still to claim${cofPct ? ` · ~${lakh(cost)}/month at ${cofPct}% CoF` : ""}</span>`;
  }

  // ---------- popup ----------
  let modalRows = [];
  function renderModal() {
    const md = $("rcmModal");
    if (state.month === null) { md.hidden = true; document.body.classList.remove("modal-open"); return; }
    const k = KINDS[state.kind];
    const byOrder = (a, c) => STATUS_ORDER[a.status] - STATUS_ORDER[c.status] || c.value - a.value;
    // number every entry once in the unfiltered order, so filters keep the original category numbers
    const inSel = data().filter(x => x.month === state.month && x.kind === state.kind).sort(byOrder).map((x, i) => ({ ...x, no: i + 1 }));
    const base = inSel.filter(x => state.fCat === "All" || x.cat === state.fCat);
    const rows = base.filter(x => state.fStatus === "All" || x.status === state.fStatus);
    const total = sum(rows);
    modalRows = rows.map(x => ({ ...x, share: total ? x.value / total * 100 : 0 }));

    $("rcmTitle").innerHTML = `<span class="dot" style="background:${k.color}"></span>${k.label} · ${MONTHS[state.month]} <small>${rows.length} entries · ${lakh(total)}</small>`;
    $("rcmFCat").innerHTML = `<option value="All">All categories</option>` + Object.entries(CATS).map(([ck, c]) => `<option value="${ck}">${c.label}</option>`).join("");
    $("rcmFCat").value = state.fCat;
    const count = s => s === "All" ? base.length : base.filter(x => x.status === s).length;
    $("rcmFStatus").innerHTML = ["All", "Open", "Pending", "Reconciled"].map(s =>
      `<button class="status-filter f-${s.toLowerCase()}${state.fStatus === s ? " on" : ""}" data-status="${s}">${s} <b>${count(s)}</b></button>`).join("");

    $("rcmModalTable").innerHTML = `<thead><tr><th>RCM category (Import of services / Inward supply)</th><th>Value (₹ L)</th><th>Share</th><th>Reason</th><th>Status</th></tr></thead><tbody>
      ${modalRows.map(x => `<tr><td><b>${catLabel(x)}</b></td><td>${x.value.toFixed(2)}</td><td>${x.share.toFixed(1)}%</td>
        <td>${esc(x.reason)}</td><td><span class="status s-${x.status.toLowerCase()}">${x.status}</span></td></tr>`).join("")
        || `<tr><td colspan="5">No entries for these filters</td></tr>`}</tbody>`;
    md.hidden = false; document.body.classList.add("modal-open");
  }

  function downloadCsv() {
    if (!modalRows.length) return;
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [["Month", "Type", "RCM category", "Value (Rs L)", "Share %", "Reason", "Status"].map(q).join(","),
      ...modalRows.map(x => [MONTHS[x.month], KINDS[x.kind].label, catLabel(x), x.value.toFixed(2), x.share.toFixed(1), x.reason, x.status].map(q).join(","))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `rcm_${state.kind}_${MONTHS[state.month].replace(" ", "_")}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function render() {
    const rows = data(), t = monthly(rows);
    renderCards(t); renderChart(t); renderTable(t); renderInsights(rows, t);
    $("rcmChartView").hidden = state.view !== "chart";
    $("rcmTableView").hidden = state.view !== "table";
    renderModal();
    state.animate = false;
  }

  // ---------- events ----------
  $("rcmLegend").innerHTML = Object.values(KINDS).map(k => `<span><i style="background:${k.color}"></i>${k.label}</span>`).join("") +
    `<span class="cmp-key var-key"><i></i>Variance (paid − claimed)</span>`;
  $("rcmSection").addEventListener("click", e => {
    const el = e.target.closest("[data-month]"); if (!el) return;
    Object.assign(state, { month: +el.dataset.month, kind: el.dataset.kind, fCat: "All", fStatus: "All" }); renderModal();
  });
  $("rcmViewToggle").addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    [...e.currentTarget.children].forEach(c => c.classList.toggle("on", c === btn));
    state.view = btn.dataset.value; state.animate = true; render();
  });
  $("rcmFCat").addEventListener("change", e => { state.fCat = e.target.value; renderModal(); });
  $("rcmFStatus").addEventListener("click", e => { const b = e.target.closest("[data-status]"); if (b) { state.fStatus = b.dataset.status; renderModal(); } });
  const close = () => { state.month = null; renderModal(); };
  $("rcmClose").addEventListener("click", close);
  $("rcmDownload").addEventListener("click", downloadCsv);
  $("rcmModal").addEventListener("click", e => { if (e.target.id === "rcmModal") close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && state.month !== null) close(); });
  document.addEventListener("filterschange", () => { state.animate = true; render(); });
  render();

  // monthly trend for the KIGS dashboard card (Apr–Nov)
  (window.KIGS_TREND = window.KIGS_TREND || {}).rcmCard = () => {
    const g = $("gstinFilter").value, rows = ALL.filter(x => g === "all" || x.gstin === g);
    const of = k => MONTHS.map((_, m) => rows.filter(x => x.month === m && x.kind === k).reduce((s, x) => s + x.value, 0) / 100);
    return { unit: "cr", series: [{ name: "Paid", c: "#d64545", vals: of("paid") }, { name: "Claimed", c: "#2e9e5b", vals: of("claimed") }] };
  };
})();
