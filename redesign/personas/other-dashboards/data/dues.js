// =====================================================================
// Upcoming Dues (GST KPI Dashboard overview) – GST calendar + GST KPI actions only
// Tasks are built from today's date and the figures shown in every KPI section:
//   - GST calendar  – statutory returns per registration (GSTR-7, GSTR-1, GSTR-3B, GSTR-9)
//   - KPI actions   – reconciliation, Sec 17(5) review, vendor GSTR-1 follow-up, vendor master
//                     review, RCM claim, idle ITC set-off (exposure from window.KPI.*)
//   - ITC Blockage  – vendors whose blocked ITC crosses 180 days soon
//   - KTDH actions  – litigation replies and hearings, advance tax, refunds, filings (dated relative to today so
//                     every group always has entries)
// Grouped into: Due today · Next 7 days · 8–15 days. Exposure is shown in ₹ Cr.
// =====================================================================
(() => {
  const REGISTRATIONS = [
    { gstin: "27AABCX1234F1Z5", state: "MH" },
    { gstin: "29AABCX1234F1Z1", state: "KA" },
    { gstin: "07AABCX1234F1Z9", state: "DL", tdsDeductor: true },
  ];

  const K = () => window.KPI || {};
  const GSTIN_OF = { E1: "27AABCX1234F1Z5", E2: "29AABCX1234F1Z1", E3: "07AABCX1234F1Z9" };
  // KPI section each task opens (KTDH KPIs are keyed k-…)
  const KPI_LINK = {
    "k-gst": ["#k-gst", "GST Filing Compliance"], "k-tds": ["#k-tds", "TDS Filing Compliance"], "k-it": ["#k-it", "Income Tax Filing Compliance"],
    "k-tp": ["#k-tp", "TP Filing Compliance"], "k-adv": ["#k-adv", "Advance Tax Payments"], "k-lit": ["#k-lit", "Overall Litigation Exposure"],
    "k-ppr": ["#k-ppr", "PPR Analysis"], "k-ref": ["#k-ref", "Refunds Receivables"],
    blockage: ["#itc-blockage", "ITC Blockage – Top 20 Vendors"], recon: ["#itc-recon", "Credits & Reconciliation"],
    txn: ["#itc-txn", "Transaction Categories in PR"], comp: ["#itc-comp", "% ITC on Non-compliant Vendors"],
    vm: ["#itc-vm", "Vendor Master – GSTIN Status Changes"], util: ["#util-ratio", "ITC Utilisation Ratio"],
    mv: ["#util-movement", "ITC Movement"], rcm: ["#util-rcm", "RCM Paid vs Claimed"],
  };
  // Monthly items (period = previous month). exposure(gstin) returns ₹ L at stake (null = none);
  // task may be a function of the gstin so it can quote KPI figures.
  const CALENDAR = [
    { task: "GSTR-7 – TDS return", day: 10, only: r => r.tdsDeductor, exposure: null, kpi: null },
    { task: "GSTR-1 – Outward supplies", day: 11, exposure: null, kpi: null },
    { task: gs => plural(gs.reduce((n, g) => n + (K().comp?.(g).vendors || 0), 0), "Follow up", "who have not filed GSTR-1"),
      day: 12, source: "Vendor compliance", exposure: g => K().comp?.(g).itc, kpi: "comp" },
    { task: "GSTR-2B vs PR reconciliation – resolve unmatched ITC", day: 14, source: "Reconciliation", exposure: g => K().recon?.(g).unmatched, kpi: "recon" },
    { task: "Review Sec 17(5) non-eligible credits before GSTR-3B", day: 15, source: "Transaction categories", exposure: g => K().txn?.(g), kpi: "txn" },
    { task: "Claim pending RCM ITC in GSTR-3B", day: 18, source: "RCM", exposure: g => K().rcm?.(g), kpi: "rcm" },
    { task: "Set off idle ITC balance before paying tax in cash", day: 19, source: "ITC movement", exposure: g => K().util?.(g), kpi: "mv" },
    { task: "GSTR-3B – Claim ITC & pay tax (hold Only-in-PR ITC)", day: 20, exposure: g => K().recon?.(g).onlyPr, kpi: "recon" },
  ];
  // Yearly items (period = previous FY).
  const ANNUAL = [
    { task: "GSTR-9 / 9C – Annual return", month: 11, day: 31, exposure: g => blocked(g), kpi: "blockage" },
  ];
  // Weekly: vendor master review every Monday
  const WEEKLY = { task: gs => plural(gs.reduce((n, g) => n + (K().vm?.(g).n || 0), 0), "Review", "whose GSTIN status changed"),
    weekday: 1, source: "Vendor master", exposure: g => K().vm?.(g).atStake, kpi: "vm" };
  const AGE_LIMIT = 180; // vendor tasks: ITC crossing this many days

  const DAY = 86400000;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const $ = id => document.getElementById(id);
  const today = (() => { const a = (window.UTP_CONFIG || {}).asOf, d = a ? new Date(a + "T00:00:00") : new Date(); d.setHours(0, 0, 0, 0); return d; })();
  const fmt = d => `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const mon = d => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const U = () => window.UTP || { invoices: [], fmtAmt: v => `₹ ${v.toFixed(1)} L` };
  const blocked = (gstin, reason) => U().invoices
    .filter(x => x.recipientGstin === gstin && (!reason || x.reason === reason))
    .reduce((s, x) => s + x.itc, 0);
  const plural = (n, verb, rest) => `${verb} ${n} vendor${n === 1 ? "" : "s"} ${rest}`;
  // GSTINs in scope (top-bar filter); one task row covers all of them, with exposure summed
  const scope = (only) => { const g = $("gstinFilter").value; return REGISTRATIONS.filter(r => (g === "all" || r.gstin === g) && (!only || only(r))).map(r => r.gstin); };
  const total = (fn, gs) => fn ? gs.reduce((s, g) => s + (fn(g) || 0), 0) : null;
  const short = g => `${g.slice(0, 2)}…${g.slice(-3)}`;

  function calendarTasks() {
    const items = [];
    for (let k = 0; k < 3; k++) { // this month + next two cover any 30-day window
      const y = today.getFullYear(), m = today.getMonth() + k;
      CALENDAR.forEach(c => { const gs = scope(c.only); if (!gs.length) return; items.push({
        task: typeof c.task === "function" ? c.task(gs) : c.task, source: c.source || "GST calendar", gstins: gs,
        period: mon(new Date(y, m - 1, 1)), due: new Date(y, m, c.day), exposure: total(c.exposure, gs), kpi: c.kpi }); });
    }
    for (let y = today.getFullYear(); y <= today.getFullYear() + 1; y++) {
      ANNUAL.forEach(a => { const gs = scope(); if (!gs.length) return;
        const fy = (a.month >= 3 ? y : y - 1) - 1;
        items.push({ task: a.task, source: "GST calendar", gstins: gs, period: `FY ${fy}-${String(fy + 1).slice(2)}`,
          due: new Date(y, a.month, a.day), exposure: total(a.exposure, gs), kpi: a.kpi }); });
    }
    const due = new Date(today); due.setDate(today.getDate() + ((WEEKLY.weekday - today.getDay() + 7) % 7));   // next Monday
    const gs = scope();
    if (gs.length) items.push({ task: WEEKLY.task(gs), source: WEEKLY.source, gstins: gs, period: mon(due), due, exposure: total(WEEKLY.exposure, gs), kpi: WEEKLY.kpi });
    return items;
  }

  // One task per vendor: ITC on its invoices that crosses 180 days within the window
  function vendorTasks() {
    const by = new Map();
    U().invoices.forEach(x => {
      const cross = new Date(x.invDate); cross.setHours(0, 0, 0, 0); cross.setDate(cross.getDate() + AGE_LIMIT);
      const d = Math.round((cross - today) / DAY);
      if (d < 0 || d > 15) return;
      let t = by.get(x.pan);
      if (!t) by.set(x.pan, t = { pan: x.pan, vendor: x.vendor, due: cross, gstins: new Set(), months: new Set(), exposure: 0 });
      if (cross < t.due) t.due = cross;
      t.gstins.add(x.recipientGstin); t.months.add(mon(x.invDate)); t.exposure += x.itc;
    });
    return [...by.values()].map(t => ({
      task: `Resolve blocked ITC – ${t.vendor} (crosses ${AGE_LIMIT} days)`,
      source: "ITC Blockage", gstins: [...t.gstins], period: [...t.months].join(", "),
      due: t.due, exposure: t.exposure, kpi: "blockage", pan: t.pan,
    }));
  }

  // ---------- KTDH actions: dated from today, so Today / Next 7 days / 8–15 days are never empty ----------
  function ktdhTasks() {
    const out = [], day = n => { const d = new Date(today); d.setDate(d.getDate() + n); return d; };
    const L = window.KTDH_LIT, g = $("gstinFilter").value;
    const scopeOf = e => GSTIN_OF[e];
    // 1. litigation: replies and hearings for the biggest open cases, spread over the next two weeks
    if (L) {
      const OFFSETS = [0, 1, 3, 4, 6, 8, 10, 11, 13, 15];
      const ACTION = { "Show cause notice": "Reply to show cause notice", "Order / Assessment": "File appeal against order", "First appeal": "Appeal hearing", "Tribunal": "Tribunal hearing", "High Court": "High Court hearing" };
      L.open.filter(x => g === "all" || GSTIN_OF[x.entity] === g).sort((a, b) => L.exposureOf(b) - L.exposureOf(a)).slice(0, OFFSETS.length)
        .forEach((x, i) => out.push({ task: `${ACTION[x.stage]} – ${x.ref}`, source: "Litigation", gstins: [GSTIN_OF[x.entity]], period: `${x.tax} · open since ${x.opened.getFullYear()}`,
          due: day(OFFSETS[i]), exposure: L.exposureOf(x) * 100, kpi: "k-lit", ktdh: true }));
    }
    // 2. payments, refunds and filings across the other KTDH KPIs
    const regs = REGISTRATIONS.filter(r => g === "all" || r.gstin === g).map(r => r.gstin); if (!regs.length) return out;
    const sum = fn => regs.reduce((s, x) => s + (fn(x) || 0), 0);
    const adv = K().advance ? sum(K().advance) : null, ref = K().refunds ? sum(K().refunds) : null;
    [
      ["Pay advance tax shortfall – instalments due so far", "Advance tax", 0, adv, "k-adv", "FY 2026-27"],
      ["Follow up refund claims unprocessed for over 90 days", "Refunds", 2, ref, "k-ref", "All refund types"],
      ["File pending TDS return – Q2 (26Q / 27Q)", "Filing compliance", 4, null, "k-tds", "Q2 FY 2026-27"],
      ["Chase GSTR-1 not yet filed", "Filing compliance", 5, null, "k-gst", "Current month"],
      ["Pay advance tax instalment – Q3 (75%)", "Advance tax", 9, adv, "k-adv", "Q3 FY 2026-27"],
      ["Review PPR ratings of probable-loss matters", "Litigation", 7, null, "k-ppr", "Open matters"],
      ["Submit intercompany transaction statement – transfer pricing", "Filing compliance", 11, null, "k-tp", "Dec 2026"],
      ["File pending Form 3CEB / master file – transfer pricing", "Filing compliance", 12, null, "k-tp", "FY 2025-26"],
      ["File belated income tax returns", "Filing compliance", 14, null, "k-it", "AY 2026-27"],
    ].forEach(([task, source, off, exposure, kpi, period]) => out.push({ task, source, gstins: regs, period, due: day(off), exposure, kpi, ktdh: true }));
    return out;
  }

  // each role only sees the dues of its own KPIs (tasks without a KPI are the statutory calendar)
  const KEY_CARD = { "k-gst": "complianceCard1", "k-tds": "complianceCard2", "k-it": "complianceCard3", "k-tp": "complianceCard4", "k-adv": "complianceCard5",
    "k-lit": "riskCard1", "k-ppr": "riskCard6", "k-ref": "cashCard1", blockage: "blkCard", recon: "reconCard", txn: "txnCard", comp: "compCard",
    vm: "vmCard", util: "utilCard", mv: "mvCard", rcm: "rcmCard" };
  const roleHasTask = t => { const R = window.UTP_ROLE; return !R || (t.kpi ? (KEY_CARD[t.kpi] ? R.allows(KEY_CARD[t.kpi]) : true) : R.calendar); };

  function openKpi(i) {
    const t = current[i]; if (!t || !t.kpi) return;
    if (t.pan) sessionStorage.setItem("utpOpenVendor", t.pan);       // the ITC Blockage page opens this vendor
    location.href = KPI_URL[KPI_LINK[t.kpi][0].slice(1)];
  }

  let current = [];
  // CXO layout: each due is a list row – severity bar, title, source · period · due date, amount and due-in on the right
  function rowHtml(t) {
    const i = current.push(t) - 1;
    const when = t.days === 0 ? "Today" : t.days === 1 ? "in 1 day" : `in ${t.days} days`;
    return `<div class="due-item${t.kpi ? " has-kpi" : ""}"${t.kpi ? ` data-i="${i}" role="button" tabindex="0" title="Open ${KPI_LINK[t.kpi][1]}"` : ""}>
      <div class="due-main"><b class="due-title">${t.task}</b><span class="due-meta">${t.source} · ${t.period} · due ${fmt(t.due)}</span></div>
      <div class="due-side"><b>${t.exposure > 0.0005 ? `₹ ${(t.exposure / 100).toFixed(3)} Cr` : "–"}</b><span>${when}</span></div>
      <span class="due-go">${t.kpi ? "&rsaquo;" : ""}</span>
    </div>`;
  }

  function render() {
    current = [];
    const g = $("gstinFilter").value;
    const inWindow = [...calendarTasks(), ...vendorTasks(), ...ktdhTasks()]
      .map(t => ({ ...t, days: Math.round((t.due - today) / DAY) }))
      .filter(t => t.days >= 0 && t.days <= 15)
      .filter(t => g === "all" || t.gstins.includes(g))
      .filter(roleHasTask)    // KIGS KPI tasks are hidden with the KIGS KPIs
      .filter(t => !t.ktdh)     // GST KPI Dashboard: only the GST calendar and the GST KPI actions
      .filter(t => t.ktdh || !t.kpi || !KPI_LINK[t.kpi] || t.kpi === "blockage" || t.exposure > 0.0005 || t.source === "GST calendar");  // skip KPI actions with nothing to act on
    // source filter options come from the tasks themselves
    const sel = $("duesSource"), keep = sel.value, sources = [...new Set(inWindow.map(t => t.source))].sort();
    sel.innerHTML = `<option value="All">All sources</option>` + sources.map(s => `<option>${s}</option>`).join("");
    sel.value = sources.includes(keep) ? keep : "All";
    const all = inWindow
      .filter(t => $("duesSource").value === "All" || t.source === $("duesSource").value)
      .sort((a, b) => a.days - b.days || (b.exposure || 0) - (a.exposure || 0));
    [["Today", 0, 0, "Nothing due today"], ["Week", 1, 7, "Nothing due in the next 7 days"], ["Later", 8, 15, "Nothing due in 8–15 days"]]
      .forEach(([key, lo, hi, empty]) => {
        const list = all.filter(t => t.days >= lo && t.days <= hi);
        $("duesCount" + key).textContent = list.length;
        $("dues" + key).innerHTML = list.length
          ? list.map(rowHtml).join("")
          : `<div class="due-empty">${empty}${$("duesSource").value === "All" ? "" : ` for “${$("duesSource").value}”`}</div>`;
      });
    $("duesAsOf").textContent = `As of ${fmt(today)}`;
  }

  document.querySelector(".dues-panel").addEventListener("click", e => {
    const b = e.target.closest("[data-i]"); if (b) openKpi(+b.dataset.i);
  });
  document.querySelector(".dues-panel").addEventListener("keydown", e => {
    const b = e.target.closest("[data-i]"); if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openKpi(+b.dataset.i); }
  });
  document.addEventListener("filterschange", render);
  $("duesSource").addEventListener("change", render);
  render();
})();
