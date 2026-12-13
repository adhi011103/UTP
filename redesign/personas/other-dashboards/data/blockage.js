// =====================================================================
// ITC Blockage – Top 20 Vendors
// Pareto (stacked by ageing), vendor ageing heatmap, table view,
// and GSTIN–invoice drill-down with reason codes.
// All data below is SAMPLE data – replace buildSampleInvoices() with
// your real invoice-level feed (same fields) and everything else follows.
// =====================================================================
(() => {
  // ---------- Config ----------
  const AS_OF = new Date(2026, 10, 30); // 30 Nov 2026 – ageing reference date
  const FY_MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"]; // FY months to date
  const FY_START_YEAR = 2026;
  const TOP_N = 20;
  const CARD_TOTAL_L = 184; // sample data is scaled to this total (₹ L)

  const BUCKETS = [
    { key: "b1", label: "0–30d", max: 30, color: "#2e9e5b" },
    { key: "b2", label: "31–60d", max: 60, color: "#8fbf3a" },
    { key: "b3", label: "61–90d", max: 90, color: "#e9b300" },
    { key: "b4", label: "91–180d", max: 180, color: "#ef7d22" },
    { key: "b5", label: "180d+", max: Infinity, color: "#d64545" },
  ];
  const REASONS = ["Not in 2B", "Value mismatch", "GSTIN mismatch", "Rate mismatch", "POS mismatch"];
  const COMPANY_GSTINS = ["27AABCX1234F1Z5", "29AABCX1234F1Z1", "07AABCX1234F1Z9"];

  // ---------- Sample data ----------
  function rng(seed) { // deterministic so the numbers don't change on refresh
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildSampleInvoices() {
    const r = rng(42);
    const names = [
      "Apex Steel Pvt Ltd", "Nova Logistics Ltd", "Sunrise Packaging Pvt Ltd", "Bharat Electricals Ltd",
      "Kiran Traders", "Orbit Chemicals Pvt Ltd", "Meridian Infra Ltd", "Shakti Polymers Pvt Ltd",
      "Vertex IT Services", "Ganga Textiles Ltd", "Pioneer Auto Parts", "Lotus Pharma Distributors",
      "Crest Engineering Works", "Indus Freight Carriers", "Silverline Plastics", "Zenith Facility Services",
      "Coastal Cement Co", "Prime Office Supplies", "Everest Machinery Pvt Ltd", "Harbor Marine Services",
      "Delta Cables Pvt Ltd", "Royal Hospitality Services",
    ];
    const states = ["27", "29", "07", "24", "33", "36", "09", "19"];
    const L = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const pick = arr => arr[Math.floor(r() * arr.length)];
    const invoices = [];

    names.forEach((name, i) => {
      const pan = Array.from({ length: 3 }, () => pick(L)).join("") + "C" + name[0] +
        String(1000 + Math.floor(r() * 9000)) + pick(L);
      const gstins = Array.from({ length: 1 + (r() < 0.35 ? 1 : 0) + (r() < 0.15 ? 1 : 0) },
        (_, k) => pick(states) + pan + (k + 1) + "Z" + pick(L + "0123456789"));
      // Invoices in every month Apr–Nov, so every vendor has ITC in every ageing
      // bucket on both period bases. Apr–May (= 180d+ on both bases) gets a fixed
      // share, so the 180d+ amount falls steadily from Vendor 1 to Vendor 20.
      const MONTH_SHARE = [0.16, 0.14, 0.12, 0.12, 0.11, 0.12, 0.12, 0.11]; // Apr..Nov
      MONTH_SHARE.forEach((share, m) => {
        const monthAmt = share * (m < 2 ? 1 : 0.75 + r() * 0.5);
        const parts = 1 + Math.floor(r() * 3);
        const splits = Array.from({ length: parts }, () => 0.5 + r());
        const splitSum = splits.reduce((a, b) => a + b, 0);
        splits.forEach(sp => {
          const lastDay = m === 7 ? 27 : new Date(FY_START_YEAR, m + 4, 0).getDate();
          const firstDay = m === 2 ? 5 : 1; // keep June invoices out of 180d+
          const invDate = new Date(FY_START_YEAR, m + 3, firstDay + Math.floor(r() * (lastDay - firstDay + 1)));
          const rate = pick([5, 12, 18, 18, 18, 28]);
          invoices.push({
            pan, vendor: name,
            supplierGstin: pick(gstins),
            recipientGstin: pick(COMPANY_GSTINS),
            invNo: `${name.replace(/[^A-Z]/g, "").slice(0, 3)}/26-27/${String(100 + Math.floor(r() * 9000)).padStart(4, "0")}`,
            invDate, returnPeriod: new Date(invDate.getFullYear(), invDate.getMonth(), 1),
            rate, raw: monthAmt * (sp / splitSum),
            reason: r() < 0.45 ? "Not in 2B" : pick(REASONS.slice(1)),
          });
        });
      });
    });
    // Give vendors a smooth, steadily falling total (a clean Pareto curve),
    // then scale so the top-20 total matches the Overview card.
    const byPan = {};
    invoices.forEach(x => (byPan[x.pan] = (byPan[x.pan] || 0) + x.raw));
    const ranked = [...new Set(invoices.map(x => x.pan))]; // generation order = rank order
    const target = ranked.map((_, i) => Math.exp(-0.14 * i));
    const topSum = target.slice(0, TOP_N).reduce((a, b) => a + b, 0);
    invoices.forEach(x => {
      // placeholder names: Vendor 1 = largest blocked ITC
      const idx = ranked.indexOf(x.pan), rank = idx + 1;
      x.vendor = `Vendor ${rank}`;
      x.invNo = x.invNo.replace(/^[^/]*/, "V" + String(rank).padStart(2, "0"));
      x.itc = (x.raw / byPan[x.pan]) * (target[idx] / topSum) * CARD_TOTAL_L; // ₹ lakh
      x.taxable = (x.itc * 100) / x.rate;              // ₹ lakh
      delete x.raw;
    });
    return invoices;
  }

  const ALL_INVOICES = buildSampleInvoices();

  // ---------- State ----------
  const state = { basis: "invoice", view: "chart", sortKey: "rank", sortDir: 1, vgstin: "all", drillPan: null, drillBucket: null, drillMonth: null, reason: "All" };

  // ---------- Helpers ----------
  const $ = id => document.getElementById(id);
  const fmtL = v => v.toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtAmt = v => (v >= 100 ? `₹ ${(v / 100).toFixed(2)} Cr` : `₹ ${fmtL(v)} L`);
  const fmtDate = d => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const fmtMonth = d => d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const basisDate = inv => state.basis === "invoice"
    ? inv.invDate
    : new Date(inv.returnPeriod.getFullYear(), inv.returnPeriod.getMonth() + 1, 11); // GSTR-1 due date (11th of next month)
  const ageDays = inv => Math.max(0, Math.round((AS_OF - basisDate(inv)) / 86400000));
  const bucketOf = days => BUCKETS.find(b => days <= b.max);
  const monthIdx = inv => {
    const d = state.basis === "invoice" ? inv.invDate : inv.returnPeriod;
    return (d.getFullYear() - FY_START_YEAR) * 12 + d.getMonth() - 3; // Apr = 0
  };

  function filteredInvoices() {
    const gstin = $("gstinFilter").value;
    return ALL_INVOICES.filter(x => gstin === "all" || x.recipientGstin === gstin);
  }

  function aggregate() {
    const map = new Map();
    filteredInvoices().forEach(inv => {
      let v = map.get(inv.pan);
      if (!v) {
        v = { pan: inv.pan, vendor: inv.vendor, gstins: new Set(), invoices: 0, total: 0,
              months: new Array(FY_MONTHS.length).fill(0) };
        BUCKETS.forEach(b => (v[b.key] = 0));
        map.set(inv.pan, v);
      }
      const b = bucketOf(ageDays(inv));
      v[b.key] += inv.itc; v.total += inv.itc; v.invoices++; v.gstins.add(inv.supplierGstin);
      const m = monthIdx(inv);
      if (m >= 0 && m < FY_MONTHS.length) v.months[m] += inv.itc;
    });
    // ranked by the oldest bucket (180d+) first, then by total
    const top = [...map.values()].sort((a, b) => b.b5 - a.b5 || b.total - a.total).slice(0, TOP_N);
    const grand = top.reduce((s, v) => s + v.total, 0);
    let cum = 0;
    top.forEach((v, i) => { v.rank = i + 1; cum += v.total; v.cumPct = grand ? (cum / grand) * 100 : 0; });
    return { top, grand };
  }

  // ---------- Renderers ----------
  function renderLegend() {
    $("bucketLegend").innerHTML = BUCKETS.map(b => `<span><i style="background:${b.color}"></i>${b.label}</span>`).join("");
  }

  function renderCard({ top, grand }) {
    if (!$("blkCardValue")) return;                       // Overview card only exists on the Overview page
    $("blkCardValue").textContent = `₹ ${(grand / 100).toFixed(2)} Cr`;
    const sums = BUCKETS.map(b => top.reduce((s, v) => s + v[b.key], 0));
    $("blkCardStack").innerHTML = BUCKETS.map((b, i) =>
      `<i style="width:${grand ? (sums[i] / grand) * 100 : 0}%;background:${b.color}" title="${b.label}: ₹ ${(sums[i] / 100).toFixed(2)} Cr"></i>`).join("");
    // legend only (amounts stay in the bar tooltips)
    $("blkCardSub").innerHTML = `<table class="blk-legend">${[BUCKETS.slice(0, 3), BUCKETS.slice(3)].map(row =>
      `<tr>${row.map(b => `<td><i style="background:${b.color}"></i>${b.label}</td>`).join("")}</tr>`).join("")}</table>`;
  }

  function renderSummary({ top, grand }) {
    const invs = filteredInvoices().filter(x => top.some(v => v.pan === x.pan));
    const over90 = top.reduce((s, v) => s + v.b4 + v.b5, 0);
    const n80 = (top.findIndex(v => v.cumPct >= 80) + 1) || top.length;
    const topReason = REASONS.map(r => [r, invs.filter(x => x.reason === r).reduce((s, x) => s + x.itc, 0)])
      .sort((a, b) => b[1] - a[1])[0];
    $("blkSummary").innerHTML = [
      ["Total Blocked ITC – Top 20", fmtAmt(grand), `${invs.length} invoices · ${top.length} vendors`],
      ["Vendors driving 80%", `${n80} of ${top.length}`, "Pareto concentration"],
      ["Aged over 90 days", fmtAmt(over90), `${grand ? ((over90 / grand) * 100).toFixed(1) : 0}% of blocked ITC`],
      ["Top reason", topReason[0], `₹ ${fmtL(topReason[1])} L blocked`],
    ].map(([l, v, s]) => `<div class="kpi"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${s}</p></div>`).join("");
  }

  let animateNext = true; // play the bar animation on first load and data changes, not on clicks
  function renderPareto({ top }) {
    const el = $("pareto");
    el.classList.remove("animate");
    if (animateNext) { void el.offsetWidth; el.classList.add("animate"); }
    animateNext = false;
    const max = top[0] ? top[0].total : 1;
    let crossed = false;
    $("pareto").innerHTML = `
      <div class="pareto-row pareto-head"><span>#</span><span>Vendor (PAN)</span><span></span><span class="num">₹ L</span><span class="num">Cum %</span></div>` +
      top.map(v => {
        const segs = BUCKETS.map((b, bi) => v[b.key] > 0
          ? `<i data-bucket="${b.key}" style="--b:${bi};width:${(v[b.key] / max) * 100}%;background:${b.color}" title="${b.label}: ₹${fmtL(v[b.key])} L"></i>` : "").join("");
        const line = !crossed && v.cumPct >= 80 ? ((crossed = true), " cutoff") : "";
        return `<div class="pareto-row clickable${line}${state.drillPan === v.pan ? " selected" : ""}" data-pan="${v.pan}" style="--i:${v.rank - 1}">
          <span class="rank">${v.rank}</span>
          <span class="vname"><b>${esc(v.vendor)}</b><small>${v.pan}</small></span>
          <span class="pbar">${segs}</span>
          <span class="num">${fmtL(v.total)}</span>
          <span class="num cum"><i style="width:${v.cumPct}%"></i><em>${v.cumPct.toFixed(0)}%</em></span>
        </div>`;
      }).join("") +
      (crossed ? `<p class="pareto-note">Dashed line: vendors above it make up 80% of blocked ITC.</p>` : "");
  }

  function renderHeatmap({ top }) {
    $("heatTitle").textContent = `Vendor Ageing Heatmap – by ${state.basis === "invoice" ? "invoice date" : "PR return period"} month`;
    const max = Math.max(1e-9, ...top.flatMap(v => v.months));
    const cell = (val, m) => {
      if (val <= 0) return `<td class="hm-cell empty">–</td>`;
      // RAG scale: green (low) → amber (middle) → red (high)
      const t = Math.sqrt(val / max);          // sqrt spreads out the many small values
      const hue = 130 - t * 130;               // 130 green → 45 amber → 0 red
      const light = 50 + 6 * Math.sin(Math.PI * t); // amber slightly lighter
      const sat = 70 - Math.max(0, hue - 60) / 70 * 15; // greens slightly softer, no sudden jump
      const fg = hue < 25 ? "#fff" : "#1c2233";     // white text only on the reds
      return `<td class="hm-cell" data-month="${m}" style="background:hsl(${hue} ${sat}% ${light}%);color:${fg}" title="₹${fmtL(val)} L · click for invoices">${fmtL(val)}</td>`;
    };
    $("heatmap").innerHTML =
      `<thead><tr><th>Vendor (PAN)</th>${FY_MONTHS.map(m => `<th>${m}</th>`).join("")}<th class="num">Total</th></tr></thead>
       <tbody>${top.map(v => `<tr class="clickable${state.drillPan === v.pan ? " selected" : ""}" data-pan="${v.pan}">
         <td class="vname"><b>${esc(v.vendor)}</b><small>${v.pan}</small></td>
         ${v.months.map((val, m) => cell(val, m)).join("")}<td class="num"><b>${fmtL(v.total)}</b></td></tr>`).join("")}</tbody>`;
  }

  // Table view: the blocked invoices of the top 20 vendors – vendor GSTIN and PAN, invoice no., blocked ITC, age bucket, reason code
  function renderTable({ top }) {
    const rank = new Map(top.map(v => [v.pan, v.rank]));
    let rows = filteredInvoices().filter(x => rank.has(x.pan)).map(x => ({ ...x, vgstin: x.supplierGstin, age: ageDays(x), bucket: bucketOf(ageDays(x)), rank: rank.get(x.pan) }));
    // vendor GSTIN filter (default: all)
    const sel = $("blkVgstin"), opts = [...new Set(rows.map(x => x.vgstin))].sort();
    if (state.vgstin !== "all" && !opts.includes(state.vgstin)) state.vgstin = "all";
    if (sel) sel.innerHTML = `<option value="all">All</option>` + opts.map(g => `<option${g === state.vgstin ? " selected" : ""}>${g}</option>`).join("");
    rows = rows.filter(x => state.vgstin === "all" || x.vgstin === state.vgstin);
    const cols = [
      { key: "vgstin", label: "Vendor GSTIN" }, { key: "pan", label: "Vendor PAN" }, { key: "invNo", label: "Invoice No." },
      { key: "itc", label: "Blocked ITC (₹ L)", num: true }, { key: "age", label: "Age Bucket" }, { key: "reason", label: "Reason Code" },
    ];
    rows.sort((a, b) => {
      if (state.sortKey === "rank") return a.rank - b.rank || b.age - a.age;               // default: vendor rank, oldest first
      const x = a[state.sortKey], y = b[state.sortKey];
      return (typeof x === "string" ? x.localeCompare(y) : x - y) * state.sortDir;
    });
    const arrow = k => (state.sortKey === k ? (state.sortDir > 0 ? " ▲" : " ▼") : "");
    $("blkTable").innerHTML =
      `<thead><tr>${cols.map(c => `<th data-key="${c.key}" class="${c.num ? "num" : ""}">${c.label}${arrow(c.key)}</th>`).join("")}</tr></thead>
       <tbody>${rows.map(x => `<tr><td class="mono">${esc(x.vgstin)}</td><td class="mono">${esc(x.pan)}</td><td class="mono">${esc(x.invNo)}</td><td class="num"><b>${fmtL(x.itc)}</b></td>
         <td><i class="dot" style="background:${x.bucket.color}"></i>${x.bucket.label}</td><td>${x.reason}</td></tr>`).join("")}</tbody>
       <tfoot><tr><td colspan="3"><b>Total (${rows.length} invoices)</b></td><td class="num"><b>${fmtL(rows.reduce((s, x) => s + x.itc, 0))}</b></td><td colspan="2"></td></tr></tfoot>`;
  }

  let drillRows = []; // invoices currently shown in the popup (used by the CSV download)

  function downloadDrillCsv() {
    if (!drillRows.length) return;
    const reasonPart = state.reason === "All" ? "" : "_" + state.reason.replace(/\s+/g, "-");
    downloadFile(`${fileBase(drillRows)}${reasonPart}_invoices.csv`, buildCsv(drillRows), "text/csv;charset=utf-8");
  }

  function renderDrill() {
    const modal = $("drillModal");
    const close = () => { modal.hidden = true; document.body.classList.remove("modal-open"); };
    if (!state.drillPan) return close();
    const vendorInvs = filteredInvoices().filter(x => x.pan === state.drillPan);
    if (!vendorInvs.length) { state.drillPan = null; return close(); }
    // narrow to the clicked bar segment (ageing bucket) or heatmap cell (month)
    const invs = vendorInvs.filter(x =>
      (!state.drillBucket || bucketOf(ageDays(x)).key === state.drillBucket) &&
      (state.drillMonth === null || monthIdx(x) === state.drillMonth));
    modal.hidden = false;
    document.body.classList.add("modal-open");
    const total = invs.reduce((s, x) => s + x.itc, 0);
    $("drillTitle").innerHTML = `${esc(vendorInvs[0].vendor)} <small>PAN ${vendorInvs[0].pan} · ${invs.length} invoices · ₹ ${fmtL(total)} L blocked</small>`;
    const scope = [];
    $("drillAge").value = state.drillBucket || "";
    if (state.drillMonth !== null) scope.push(`${FY_MONTHS[state.drillMonth]} (${state.basis === "invoice" ? "invoice date" : "return period"})`);
    $("drillScope").innerHTML = scope.length
      ? `Showing: <b>${scope.join(" · ")}</b> <button class="link-btn" id="drillAll">Show all ${vendorInvs.length} invoices</button>` : "";

    const counts = Object.fromEntries(REASONS.map(r => [r, invs.filter(x => x.reason === r)]));
    $("reasonChips").innerHTML = ["All", ...REASONS].map(r => {
      const list = r === "All" ? invs : counts[r];
      if (r !== "All" && !list.length) return "";
      return `<button class="chip${state.reason === r ? " on" : ""}" data-reason="${r}">${r}
        <span>${list.length} · ₹${fmtL(list.reduce((s, x) => s + x.itc, 0))} L</span></button>`;
    }).join("");

    const rows = invs.filter(x => state.reason === "All" || x.reason === state.reason).sort((a, b) => ageDays(b) - ageDays(a) || b.itc - a.itc); // oldest (most critical) first
    drillRows = rows;
    $("drillTable").innerHTML =
      `<thead><tr><th>Invoice No.</th><th class="num">Blocked ITC (₹ L)</th><th>Age Bucket</th><th>Reason Code</th></tr></thead>
       <tbody>${rows.map(x => {
         const b = bucketOf(ageDays(x));
         return `<tr><td class="mono">${esc(x.invNo)}</td><td class="num"><b>${fmtL(x.itc)}</b></td>
           <td><i class="dot" style="background:${b.color}"></i>${b.label}</td><td>${x.reason}</td></tr>`;
       }).join("")}</tbody>`;
  }


  // ---------- AI Overview: narrative + recovery outlook ----------
  // The narrative is generated from the data on screen and follows the filters.
  // RECOVERY_RATE / REASON_FACTOR are SAMPLE "past trend" assumptions –
  // replace them with your historical recovery rates per ageing bucket / reason.
  const RECOVERY_RATE = { b1: 0.92, b2: 0.85, b3: 0.74, b4: 0.58, b5: 0.35 };
  const REASON_FACTOR = { "Not in 2B": 0.9, "Value mismatch": 1, "GSTIN mismatch": 0.95, "Rate mismatch": 1, "POS mismatch": 0.85 };
  const LAPSE_WINDOW = 40;   // days – "crosses 180 days within the next N days"
  const SEC16_DEADLINE = new Date(FY_START_YEAR + 1, 10, 30); // 30 Nov after FY end (Sec 16(4))
  const recoveryProb = x => Math.min(0.98, RECOVERY_RATE[bucketOf(ageDays(x)).key] * REASON_FACTOR[x.reason]);

  function renderInsights({ top, grand }, reveal) {
    const panel = $("aiPanel");
    if (!top.length) { panel.hidden = true; return; }
    panel.hidden = false;
    const invs = filteredInvoices().filter(x => top.some(v => v.pan === x.pan));
    const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0) + "%";
    const sum = list => list.reduce((s, x) => s + x.itc, 0);
    const link = v => `<a data-pan="${v.pan}">${esc(v.vendor)}</a>`;

    // concentration: top 20% of vendors
    const nTop = Math.max(1, Math.ceil(top.length * 0.2));
    const topShare = top.slice(0, nTop).reduce((s, v) => s + v.total, 0);
    // lapse risk: invoices about to cross 180 days, and those already past it
    const soon = invs.filter(x => { const d = ageDays(x); return d > 180 - LAPSE_WINDOW && d <= 180; });
    const past = invs.filter(x => ageDays(x) > 180);
    // recovery outlook from past trend rates
    const expected = invs.reduce((s, x) => s + x.itc * recoveryProb(x), 0);
    const prob = grand ? expected / grand : 0;
    const pastProb = past.length ? past.reduce((s, x) => s + x.itc * recoveryProb(x), 0) / sum(past) : 0;
    const daysToDeadline = Math.round((SEC16_DEADLINE - AS_OF) / 86400000);
    const byReason = REASONS.map(r => [r, sum(invs.filter(x => x.reason === r))]).sort((a, b) => b[1] - a[1]);

    $("aiNarrative").innerHTML = [
      `The top <b>${pct(nTop, top.length)}</b> of vendors (${nTop} of ${top.length}) hold <b>${pct(topShare, grand)}</b> of total blocked ITC of <b>${fmtAmt(grand)}</b>, led by ${link(top[0])} at ₹ ${fmtL(top[0].total)} L.`,
      soon.length
        ? `<b>${fmtAmt(sum(soon))}</b> across ${soon.length} invoices will cross 180 days in the next ${LAPSE_WINDOW} days, adding to the <b>${fmtAmt(sum(past))}</b> already past 180 days.`
        : `No invoices cross 180 days in the next ${LAPSE_WINDOW} days; <b>${fmtAmt(sum(past))}</b> is already past 180 days.`,
      `Based on past recovery trends, about <b>${pct(prob, 1)}</b> (<b>${fmtAmt(expected)}</b>) is likely to be recovered; the chance falls to ${pct(pastProb, 1)} for invoices over 180 days old.`,
      `“${byReason[0][0]}” is the main blocker at ${pct(byReason[0][1], grand)} of the amount. The last date to claim FY ${FY_START_YEAR}-${String(FY_START_YEAR + 1).slice(2)} ITC under Section 16(4) is ${fmtDate(SEC16_DEADLINE)} (${daysToDeadline} days away).`,
    ].join(" ");

    const color = prob >= 0.7 ? "#2e9e5b" : prob >= 0.5 ? "#e9b300" : "#d64545";
    (window.KPI_STATUS = window.KPI_STATUS || {})["blkCard"] = color === "#2e9e5b" ? "ok" : color === "#e9b300" ? "warn" : "bad";   // section status on the Overview
    $("aiRecovery").innerHTML = `
      <span class="rec-label">Estimated recovery</span>
      <span class="rec-value" style="color:${color}">${pct(prob, 1)}</span>
      <span class="rec-bar"><i style="width:${prob * 100}%;background:${color}"></i></span>
      <span class="rec-sub">${fmtAmt(expected)} of ${fmtAmt(grand)} · based on past trends</span>`;

    if (reveal) { panel.classList.remove("reveal"); void panel.offsetWidth; panel.classList.add("reveal"); }
    fillComposerOptions(top);
  }

  // ---------- Vendor email composer ----------
  const ASK = { // what we ask the vendor to do, per reason code
    "Not in 2B": "report these invoices in your GSTR-1 (or amend them if they were reported under an incorrect GSTIN), so that they appear in our GSTR-2B",
    "Value mismatch": "check the invoice values against our records and issue a credit or debit note, or amend your GSTR-1, for any difference",
    "GSTIN mismatch": "amend these invoices in your GSTR-1 so that they show our correct GSTIN",
    "Rate mismatch": "confirm the applicable tax rate and amend the invoices in your GSTR-1 accordingly",
    "POS mismatch": "correct the place of supply for these invoices in your GSTR-1",
  };
  const mail = { pan: null };

  function fillComposerOptions(top) {
    const sel = $("mailVendor");
    const current = mail.pan && top.some(v => v.pan === mail.pan) ? mail.pan : top[0].pan;
    sel.innerHTML = top.map(v => `<option value="${v.pan}">${esc(v.vendor)} (${v.pan}) · ₹ ${fmtL(v.total)} L</option>`).join("");
    sel.value = current;
    if (!$("mailReason").options.length) {
      $("mailReason").innerHTML = `<option value="All">All reasons</option>` + REASONS.map(r => `<option>${r}</option>`).join("");
      $("mailAge").innerHTML = `<option value="All">All ages</option>` + BUCKETS.map(b => `<option value="${b.key}">${b.label}</option>`).join("");
    }
    if (!$("composer").hidden) buildDraft();
  }

  function mailRows() {
    const pan = $("mailVendor").value, reason = $("mailReason").value, age = $("mailAge").value;
    return filteredInvoices()
      .filter(x => x.pan === pan && (reason === "All" || x.reason === reason) && (age === "All" || bucketOf(ageDays(x)).key === age))
      .sort((a, b) => ageDays(b) - ageDays(a) || b.itc - a.itc);
  }

  function buildDraft() {
    mail.pan = $("mailVendor").value;
    const rows = mailRows();
    const vendorInvs = filteredInvoices().filter(x => x.pan === mail.pan);
    const vendor = vendorInvs[0];
    const total = rows.reduce((s, x) => s + x.itc, 0);
    const due = new Date(AS_OF); due.setDate(due.getDate() + 15);
    const disabled = !rows.length;
    ["mailEml", "mailTxt", "mailCsv", "mailCopy"].forEach(id => ($(id).disabled = disabled));
    $("mailMsg").textContent = "";

    if (!rows.length) {
      $("mailSubject").value = "";
      $("mailBody").value = "";
      $("mailAnnex").innerHTML = "No invoices match this vendor, reason and ageing. Choose a different combination.";
      return;
    }
    const reasons = REASONS.map(r => [r, rows.filter(x => x.reason === r)]).filter(([, l]) => l.length);
    const old = rows.filter(x => ageDays(x) > 180);
    const L = v => `INR ${fmtL(v)} lakh`;

    $("mailSubject").value = `Action required: ITC blocked on ${rows.length} invoice${rows.length > 1 ? "s" : ""} (${L(total)}) – ${vendor.vendor} (PAN ${vendor.pan})`;
    $("mailBody").value = [
      `Dear ${vendor.vendor} team,`,
      ``,
      `During our GST input tax credit reconciliation for FY ${FY_START_YEAR}-${String(FY_START_YEAR + 1).slice(2)}, we found ${rows.length} invoice${rows.length > 1 ? "s" : ""} from you (PAN ${vendor.pan}) on which we are currently unable to claim ITC of ${L(total)}.`,
      ``,
      `Issues found:`,
      ...reasons.map(([r, l]) => `- ${r}: ${l.length} invoice${l.length > 1 ? "s" : ""}, ${L(l.reduce((s, x) => s + x.itc, 0))}. Please ${ASK[r]}.`),
      ``,
      old.length
        ? `${old.length} of these invoices are more than 180 days old (${L(old.reduce((s, x) => s + x.itc, 0))}), so we would request you to treat them as a priority.`
        : `All of these invoices are under 180 days old, and resolving them now will avoid any further delay.`,
      ``,
      `The invoice-wise details (supplier GSTIN, invoice number, date, return period, taxable value, ITC and reason) are attached as an annexure.`,
      ``,
      `We request you to complete the corrections and confirm by ${fmtDate(due)}. Please let us know if you need any further information.`,
      ``,
      `Regards,`,
      `[Your name]`,
      `[Designation]`,
      `[Company name] | GSTIN [your GSTIN]`,
      `[Phone]`,
    ].join("\n");
    $("mailAnnex").innerHTML = `<b>Annexure:</b> ${rows.length} invoice${rows.length > 1 ? "s" : ""} · ₹ ${fmtL(total)} L · <span class="hint">attached automatically in the .eml download</span>`;
  }

  // ---------- Download helpers ----------
  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function buildCsv(rows) {
    const cell = x => { const t = String(x); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const header = ["Vendor", "PAN", "Supplier GSTIN", "Invoice No.", "Invoice Date", "Return Period",
      "Taxable Value (INR Lakh)", "Rate (%)", "ITC (INR Lakh)", "Age (days)", "Ageing Bucket", "Reason Code"];
    const lines = rows.map(x => [
      x.vendor, x.pan, x.supplierGstin, x.invNo, iso(x.invDate), fmtMonth(x.returnPeriod),
      x.taxable.toFixed(2), x.rate, x.itc.toFixed(2), ageDays(x), bucketOf(ageDays(x)).label, x.reason,
    ].map(cell).join(","));
    return "﻿" + [header.join(","), ...lines].join("\r\n"); // BOM so Excel reads UTF-8
  }
  const b64 = str => { // UTF-8 safe base64, wrapped at 76 chars for email
    const bytes = new TextEncoder().encode(str);
    let bin = ""; bytes.forEach(b => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/.{76}/g, "$&\r\n");
  };
  const fileBase = rows => `${rows[0].vendor.replace(/\s+/g, "_")}_${rows[0].pan}`;

  function downloadEml() {
    const rows = mailRows(); if (!rows.length) return;
    const boundary = "----=_UTP_" + Date.now();
    const annexName = `${fileBase(rows)}_annexure.csv`;
    const subject = $("mailSubject").value;
    const eml = [
      `To: ${$("mailTo").value.trim()}`,
      `Subject: =?UTF-8?B?${b64(subject).replace(/\r\n/g, "")}?=`,
      `X-Unsent: 1`, // tells Outlook to open it as an editable draft
      `MIME-Version: 1.0`,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset="utf-8"`,
      `Content-Transfer-Encoding: base64`,
      ``,
      b64($("mailBody").value.replace(/\n/g, "\r\n")),
      ``,
      `--${boundary}`,
      `Content-Type: text/csv; charset="utf-8"; name="${annexName}"`,
      `Content-Disposition: attachment; filename="${annexName}"`,
      `Content-Transfer-Encoding: base64`,
      ``,
      b64(buildCsv(rows)),
      ``,
      `--${boundary}--`,
      ``,
    ].join("\r\n");
    downloadFile(`${fileBase(rows)}_email.eml`, eml, "message/rfc822");
    $("mailMsg").textContent = "Downloaded – open the .eml file to send it from Outlook or your mail app.";
  }
  function downloadTxt() {
    const rows = mailRows(); if (!rows.length) return;
    const txt = `To: ${$("mailTo").value.trim()}\r\nSubject: ${$("mailSubject").value}\r\n\r\n${$("mailBody").value.replace(/\n/g, "\r\n")}\r\n\r\n[Attach annexure: ${fileBase(rows)}_annexure.csv]\r\n`;
    downloadFile(`${fileBase(rows)}_email_draft.txt`, "﻿" + txt, "text/plain;charset=utf-8");
  }
  function downloadAnnex() {
    const rows = mailRows(); if (!rows.length) return;
    downloadFile(`${fileBase(rows)}_annexure.csv`, buildCsv(rows), "text/csv;charset=utf-8");
  }
  async function copyDraft() {
    const text = `Subject: ${$("mailSubject").value}\n\n${$("mailBody").value}`;
    try { await navigator.clipboard.writeText(text); $("mailMsg").textContent = "Copied to clipboard."; }
    catch { $("mailBody").select(); document.execCommand("copy"); $("mailMsg").textContent = "Copied to clipboard."; }
  }

  function openComposer(pan) {
    const c = $("composer");
    c.hidden = false;
    $("mailToggle").innerHTML = "&times; Close email draft";
    if (pan) { mail.pan = pan; $("mailVendor").value = pan; $("mailReason").value = "All"; $("mailAge").value = "All"; }
    buildDraft();
    c.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function closeComposer() {
    $("composer").hidden = true;
    $("mailToggle").innerHTML = "&#9993; Draft vendor email";
  }

  function render() {
    const data = aggregate();
    const reveal = animateNext;
    renderCard(data);
    renderSummary(data);
    renderPareto(data);
    renderHeatmap(data);
    renderTable(data);
    renderInsights(data, reveal);
    renderDrill();
    $("blkChartView").hidden = state.view !== "chart";
    $("blkTableView").hidden = state.view !== "table";
  }

  // ---------- Events ----------
  function bindSeg(id, key) {
    $(id).addEventListener("click", e => {
      const btn = e.target.closest("button"); if (!btn) return;
      state[key] = btn.dataset.value;
      animateNext = true;
      $(id).querySelectorAll("button").forEach(b => b.classList.toggle("on", b === btn));
      render();
    });
  }
  bindSeg("basisToggle", "basis");
  bindSeg("viewToggle", "view");

  // click a vendor name, bar segment or heatmap cell → invoice popup
  $("blockageSection").addEventListener("click", e => {
    const row = e.target.closest("[data-pan]");
    if (!row) return;
    state.drillPan = row.dataset.pan;
    // always open the vendor's full invoice list, whichever bar section or cell was clicked
    state.drillBucket = null;
    state.drillMonth = null;
    state.reason = "All";
    animateNext = false;
    render();
  });

  if ($("blkVgstin")) $("blkVgstin").addEventListener("change", e => { state.vgstin = e.target.value; animateNext = false; render(); });
  $("blkTable").addEventListener("click", e => {
    const th = e.target.closest("th[data-key]"); if (!th) return;
    const k = th.dataset.key;
    state.sortDir = state.sortKey === k ? -state.sortDir : (["vgstin", "pan", "invNo", "reason"].includes(k) ? 1 : -1);
    state.sortKey = k;
    render();
  });

  $("reasonChips").addEventListener("click", e => {
    const c = e.target.closest("[data-reason]"); if (!c) return;
    state.reason = c.dataset.reason; renderDrill();
  });
  $("drillAge").addEventListener("change", e => {
    state.drillBucket = e.target.value || null; state.reason = "All"; renderDrill();
  });
  const closeDrill = () => { state.drillPan = null; animateNext = false; render(); };
  $("drillClose").addEventListener("click", closeDrill);
  $("drillDownload").addEventListener("click", downloadDrillCsv);
  $("drillMail").addEventListener("click", () => { const pan = state.drillPan; closeDrill(); openComposer(pan); });
  $("mailToggle").addEventListener("click", () => ($("composer").hidden ? openComposer() : closeComposer()));
  ["mailVendor", "mailReason", "mailAge"].forEach(id => $(id).addEventListener("change", buildDraft));
  $("mailEml").addEventListener("click", downloadEml);
  $("mailTxt").addEventListener("click", downloadTxt);
  $("mailCsv").addEventListener("click", downloadAnnex);
  $("mailCopy").addEventListener("click", copyDraft);
  $("drillModal").addEventListener("click", e => {
    if (e.target.id === "drillModal") closeDrill();               // click outside the box
    if (e.target.id === "drillAll") { state.drillBucket = null; state.drillMonth = null; state.reason = "All"; renderDrill(); }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && state.drillPan) closeDrill(); });

  document.addEventListener("filterschange", () => { animateNext = true; render(); });
  // replay when the page is opened

  renderLegend();
  render();

  // Shared with other modules (e.g. Upcoming Dues on the Overview page)
  window.UTP = Object.assign(window.UTP || {}, {
    invoices: ALL_INVOICES,
    fmtAmt,
    openVendor(pan) { state.drillPan = pan; state.reason = "All"; animateNext = false; render(); },
  });
  // a vendor chosen from Upcoming Dues on the Overview page opens here
  const pending = sessionStorage.getItem("utpOpenVendor");
  if (pending) { sessionStorage.removeItem("utpOpenVendor"); window.UTP.openVendor(pending); }

  // monthly trend for the KIGS dashboard card (Apr–Nov)
  (window.KIGS_TREND = window.KIGS_TREND || {}).blkCard = () => {
    const rows = filteredInvoices(), ends = [0, 1, 2, 3, 4, 5, 6, 7].map(m => new Date(FY_START_YEAR, m + 4, 0));
    const upto = (d, old) => rows.filter(x => x.invDate <= d && (!old || d - x.invDate > 90 * 86400000)).reduce((s, x) => s + x.itc, 0) / 100;
    return { unit: "cr", series: [{ name: "Blocked ITC", c: "#00338D", vals: ends.map(d => upto(d)) }, { name: "Over 90 days", c: "#d64545", vals: ends.map(d => upto(d, true)) }] };
  };
})();
