// =====================================================================
// KTDH – Overall Refunds Receivables (INR)
// Four figures per claim (₹ Cr), which are also the funnel tiers and the table columns:
//   Refund granted · Refund credited to bank account · Refund yet to be processed · Amount under appeal
// Claimed = granted + yet to be processed + under appeal. Credited is the part of granted that has reached the bank.
// Receivable = (granted − credited) + yet to be processed + under appeal.
// Table: oldest first, top 10 + show more. Follows the topbar Entities filter. Sample data is seeded.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const CARD = "cashCard1";
  const AS_OF = new Date(2026, 11, 4);                       // today: 04 Dec 2026
  const DAY = 86400000, TOP = 10, STEP = 5;
  const ENTITIES = [{ id: "E1", name: "Entity 1" }, { id: "E2", name: "Entity 2" }, { id: "E3", name: "Entity 3" }];
  const STAGES = [
    { key: "Refund granted", f: "granted", color: "#e9760f", btn: "f-reconciled", note: "Refund order issued" },
    { key: "Refund credited to bank account", f: "credited", color: "#e9a800", btn: "f-pending", note: "Money received" },
    { key: "Refund yet to be processed", f: "pending", color: "#2f55cc", btn: "f-open", note: "Claim filed, no order yet" },
    { key: "Amount for which appeal is filed", f: "appeal", color: "#7d2bd0", btn: "f-appeal", note: "Refund rejected or reduced" },
  ];
  const TYPES = [
    { key: "Income tax refund", color: "#00338D" },
    { key: "GST refund – Exports (LUT)", color: "#3d6fd1" },
    { key: "GST refund – Inverted duty", color: "#7fa6e8" },
    { key: "TDS refund", color: "#b9cdf2" },
  ];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmt = d => `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const cr = v => `₹ ${v.toFixed(2)} Cr`;

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // claims: {entity, type, filed (Date), granted, credited, pending, appeal} (₹ Cr)
  function buildSample() {
    const r = rng(29), out = [];
    ENTITIES.forEach((e, ei) => TYPES.forEach((t, ti) => {
      const n = [3, 4, 3, 2][ti] + (ei === 0 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const u = r(), kind = u < 0.4 ? "credited" : u < 0.55 ? "awaiting" : u < 0.8 ? "pending" : "appeal";
        const age = kind === "appeal" ? 300 + r() * 500 : kind === "pending" ? 30 + r() * 260 : 40 + r() * 180;
        const size = ti === 0 ? 1.4 : ti === 3 ? 0.25 : 0.7;
        out.push({ entity: e.id, type: t.key, kind, amount: size * (0.3 + r() * 1.4) * [1, 0.6, 0.4][ei], filed: new Date(+AS_OF - Math.round(age) * DAY) });
      }
    }));
    const TARGET = { credited: 9.8, awaiting: 3.4, pending: 6.2, appeal: 2.8 };       // sample group totals, ₹ Cr
    Object.entries(TARGET).forEach(([k, total]) => {
      const list = out.filter(x => x.kind === k), now = list.reduce((s, x) => s + x.amount, 0);
      list.forEach(x => { x.amount *= total / now; });
    });
    return out.map(({ kind, amount, ...x }) => ({ ...x,
      granted: kind === "credited" || kind === "awaiting" ? amount : 0, credited: kind === "credited" ? amount : 0,
      pending: kind === "pending" ? amount : 0, appeal: kind === "appeal" ? amount : 0 }));
  }
  const ALL = buildSample();
  const ageOf = x => Math.round((AS_OF - x.filed) / DAY);

  const state = { sel: null, type: "All", limit: TOP, animate: true };     // sel = status filter (from bar or button)
  const entityFilter = () => ($("entityFilter") || {}).value || "all";
  const base = () => ALL.filter(x => entityFilter() === "all" || x.entity === entityFilter());
  const data = () => base().filter(x => state.type === "All" || x.type === state.type);
  const sum = (rows, f) => rows.reduce((s, x) => s + x[f], 0);
  const due = x => x.granted - x.credited + x.pending + x.appeal;           // still to be received
  const claimed = rows => sum(rows, "granted") + sum(rows, "pending") + sum(rows, "appeal");
  const receivable = rows => rows.reduce((s, x) => s + due(x), 0);
  const avgDueAge = rows => { const v = receivable(rows); return v ? rows.reduce((s, x) => s + ageOf(x) * due(x), 0) / v : 0; };

  // ---------- overview card ----------
  function renderCard() {
    const card = $(CARD); if (!card) return;
    const rows = base(), avg = avgDueAge(rows);
    (window.KPI_STATUS = window.KPI_STATUS || {})[CARD] = avg > 270 ? "bad" : avg > 90 ? "warn" : "ok";   // section status on the Overview
    card.querySelector(".kpi-value").textContent = cr(receivable(rows));
    card.querySelector(".kpi-sub").textContent = `Claimed ${cr(claimed(rows))} · ${cr(sum(rows, "credited"))} credited`;
    if (window.KTDH_MINI) KTDH_MINI.bars(card, STAGES.map(st => [{ v: sum(rows, st.f), c: st.color }]));
  }

  // ---------- cards (hidden on the KPI page) ----------
  function renderCards(el) {
    const rows = data();
    el.innerHTML = STAGES.map(st => `<div class="kpi" style="border-top-color:${st.color}"><p class="kpi-label">${st.key}</p><p class="kpi-value">${cr(sum(rows, st.f))}</p></div>`).join("");
  }

  // ---------- funnel: one tier per stage, in a fixed order ----------
  // Names and amounts are the same as the table columns and the Table view. Clicking a tier filters the table to that stage.
  function renderChart(el) {
    const rows = data(), total = claimed(rows) || 1;
    // top tier is the total receivable, then what it is made of: granted but not credited, yet to be processed, appeal filed
    const tiers3d = [
      { key: "Total value", sel: "All", list: rows.filter(x => due(x) > 0), v: receivable(rows), val: x => due(x) },
      { key: "Granted but not credited", sel: "Refund granted", list: rows.filter(x => x.granted - x.credited > 0), v: rows.reduce((a, x) => a + x.granted - x.credited, 0), val: x => x.granted - x.credited },
      ...STAGES.slice(2).map(st => ({ key: st.key, sel: st.key, list: rows.filter(x => x[st.f] > 0), v: sum(rows, st.f), val: x => x[st.f] })),
    ];
    // 3-D tiers: straight sides, rounded (elliptical) rim and base
    const TIER = [["#0a2a73", "#2f55b8", "#061c52"], ["#d96a0b", "#ff9d2e", "#b85404"], ["#2749b8", "#4a74ee", "#1c3694"], ["#6a1fb5", "#9b3fe8", "#531791"]];
    const CX = 470, H = 70, STEP_Y = 92, T = 20, RY = 12, max = Math.max(...tiers3d.map(t => t.v)) || 1, wOf = v => 170 + 250 * v / max;
    const EDGE = [430, 358, 292, 236, 200];                              // one continuous funnel: each tier starts as wide as the one above ends
    let defs = "", tiers = "";
    tiers3d.forEach((t, i) => {
      const [edge, mid, rim] = TIER[i], y = T + i * STEP_Y, last = i === tiers3d.length - 1;
      const top = EDGE[i], bot = EDGE[i + 1], sel = state.sel === t.sel;
      const tip = `<em>${t.key}</em><span><b>${cr(t.v)}</b> · ${(t.v / total * 100).toFixed(0)}% of the amount claimed · ${t.list.length} claims</span>` +
        TYPES.map(ty => [ty, t.list.filter(x => x.type === ty.key).reduce((a, x) => a + t.val(x), 0)]).filter(([, v]) => v)
          .map(([ty, v]) => `<span><i style="background:${ty.color}"></i>${ty.key} <b>${cr(v)}</b></span>`).join("");
      defs += `<linearGradient id="rfT${i}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${edge}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${edge}"/></linearGradient>
        <linearGradient id="rfB${i}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${mid}" stop-opacity="0"/><stop offset="1" stop-color="${mid}" stop-opacity=".22"/></linearGradient>`;
      const body = `M${CX - top / 2},${y} A${top / 2},${RY} 0 0 0 ${CX + top / 2},${y} L${CX + bot / 2},${y + H} A${bot / 2},${RY} 0 0 1 ${CX - bot / 2},${y + H} Z`;
      tiers += `<g class="rbar ktdh-grp${sel ? " sel" : ""}" data-status="${t.sel}">
        <rect x="0" y="${y + 4}" width="${CX - top / 2 - 6}" height="${H - 10}" fill="url(#rfB${i})"/>
        <text x="8" y="${y + H / 2 + 4}" class="rf-stage">${t.key}</text>
        <g class="rf-tier mini-hit" data-tip="${tip.replace(/"/g, "&quot;")}">
          <ellipse cx="${CX}" cy="${y}" rx="${top / 2}" ry="${RY}" fill="${rim}"/>
          <path d="${body}" fill="url(#rfT${i})"/>
          <text x="${CX}" y="${y + 40}" class="rf-val" fill="#fff">${cr(t.v)}</text>
          <text x="${CX}" y="${y + 58}" class="rf-in" fill="#fff">${t.key}</text>
        </g></g>`;
    });
    el.innerHTML = `<svg viewBox="0 0 760 ${T + STEP_Y * tiers3d.length}" class="recon-svg rf-funnel${state.sel ? " has-sel" : ""}" role="img"><defs>${defs}</defs>${tiers}</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  // ---------- table columns (sample details derived from each claim) ----------
  const applied = x => x.granted + x.pending + x.appeal;
  const AMOUNTS = [
    ["Refund granted", x => x.granted],
    ["Refund rejected", x => x.appeal],                                  // the rejected amount is what has been appealed
    ["Refund amount credited to bank account", x => x.credited],
    ["Refund yet to be processed", x => x.pending],
    ["Amount for which appeal is filed", x => x.appeal],
    ["Refund adjusted against any order or unpaid", x => x.granted - x.credited],
  ];
  const STATE = { E1: "Maharashtra", E2: "Karnataka", E3: "Delhi" };
  function claimDetail(x) {
    const p = new Date(x.filed.getFullYear(), x.filed.getMonth() - 3, 1), fy = p.getMonth() >= 3 ? p.getFullYear() : p.getFullYear() - 1;   // quarter before filing
    const gst = x.type.startsWith("GST"), tds = x.type === "TDS refund";
    const status = x.appeal ? "Under appeal" : x.pending ? "Yet to be processed" : x.credited ? "Credited" : "Granted, not credited";
    return {
      period: `Q${Math.floor((p.getMonth() + 9) % 12 / 3) + 1} FY ${fy}-${String(fy + 1).slice(2)}`,
      law: gst ? "GST" : tds ? "TDS" : "Income Tax",
      state: STATE[x.entity],
      nature: (x.type.includes("Exports") ? "Exports under LUT" : x.type.includes("Inverted") ? "Inverted duty structure" : tds ? "Excess TDS deposited" : "Excess income tax paid") + (x.appeal ? " – appeal against rejection" : ""),
      authority: x.appeal ? (gst ? "GST Appellate Authority" : "CIT (Appeals)") : gst ? "Jurisdictional GST officer" : tds ? "TDS CPC (TRACES)" : "CPC / Assessing Officer",
      status, badge: x.appeal ? "s-open" : x.credited ? "s-reconciled" : "s-pending",
      next: x.appeal ? "Pursue the appeal and attend the hearing" : x.pending ? (ageOf(x) > 90 ? "Escalate with the officer" : "Await processing")
        : x.credited ? "Closed – reconcile with books" : "Follow up for bank credit",
    };
  }

  // ---------- table ----------
  let root = null;
  function renderTable() {
    if (state.grp) { renderDetail(); KTDH_GROUP.back(root); return; }
    const pk = STAGES.find(st => st.key === state.sel), rows = data().filter(x => !pk || x[pk.f] > 0);   // a tier picked in the chart narrows it
    KTDH_GROUP.summary(root, ["Claims", "Refund amount applied for", "Refund still to be received"], KTDH_GROUP.NAMES.map(n => {
      const l = rows.filter(x => (n === "Indirect Tax") === /^GST/.test(x.type));
      return [n, [l.length, cr(l.reduce((a, x) => a + applied(x), 0)), cr(l.reduce((a, x) => a + due(x), 0))]]; }));
  }
  function renderDetail() {
    const all = data().filter(x => KTDH_GROUP.inGroup(state.grp, /^GST/.test(x.type))).map(x => ({ ...x, age: ageOf(x), entityName: ENTITIES.find(e => e.id === x.entity).name }))
      .sort((a, c) => c.age - a.age);                                         // oldest first
    const pick = STAGES.find(st => st.key === state.sel);
    const matching = all.filter(x => !pick || x[pick.f] > 0), rows = matching.slice(0, state.limit);
    root.querySelector(".gf-status").innerHTML = [["All", "f-all", all.length], ...STAGES.map(st => [st.key, st.btn, all.filter(x => x[st.f] > 0).length])]
      .map(([k, cls, n]) => `<button class="status-filter ${cls}${(state.sel || "All") === k ? " on" : ""}" data-status="${k}">${k} <b>${n}</b></button>`).join("");
    const detail = x => claimDetail(x);
    const money = v => v > 0.0001 ? cr(v) : "–", tot = f => cr(matching.reduce((t, x) => t + f(x), 0));
    root.querySelector(".gf-table").innerHTML = `<thead><tr><th>Period</th><th>Type of law</th><th>State</th><th>Nature of refund / proceedings</th><th>Authority</th><th>Refund amount applied for</th><th>Status</th>
        ${AMOUNTS.map(([h]) => `<th>${h}</th>`).join("")}<th>Way forward / view</th></tr></thead><tbody>
      ${rows.map(x => { const d = detail(x); return `<tr><td>${d.period}</td><td>${d.law}</td><td>${d.state}</td><td>${d.nature}</td><td>${d.authority}</td><td>${cr(applied(x))}</td>
        <td><span class="status ${d.badge}">${d.status}</span></td>${AMOUNTS.map(([, f]) => `<td>${money(f(x))}</td>`).join("")}<td>${d.next}</td></tr>`; }).join("")
        || `<tr><td colspan="14" class="ktdh-empty">No refund claims for this selection</td></tr>`}</tbody>
      ${matching.length ? `<tfoot><tr><td colspan="5">Total (${matching.length} claims)</td><td>${tot(applied)}</td><td></td>${AMOUNTS.map(([, f]) => `<td>${tot(f)}</td>`).join("")}<td></td></tr></tfoot>` : ""}`;
    root.querySelector(".gf-table").classList.add("rf-table");
    const left = matching.length - rows.length;
    root.querySelector(".gf-more").innerHTML = !matching.length ? "" : `<span class="hint">Showing ${rows.length} of ${matching.length}</span>` +
      (left > 0 ? `<button class="btn-outline" data-more="${STEP}">Show more (+${Math.min(STEP, left)})</button><button class="btn-outline" data-more="all">Show all</button>`
        : matching.length > TOP ? `<button class="btn-outline" data-more="top">Show top ${TOP}</button>` : "");
    const ent = entityFilter() === "all" ? "All entities" : ENTITIES.find(e => e.id === entityFilter()).name;
    root.querySelector(".gf-scope").innerHTML = `${ent}${state.type !== "All" ? " · " + state.type : ""} · oldest first` +
      (state.sel ? ` · showing <b>${state.sel}</b> <button class="btn-outline gf-clear">Show all</button>` : " · click a bar to filter");
  }


  // ---------- AI overview ----------
  function renderAi() {
    const AI = window.KTDH_AI; if (!AI || !root) return;
    const rows = data();
    if (!rows.length) { AI.fill(root, "No refund claims for this selection.", ""); return; }
    const total = receivable(rows), avg = avgDueAge(rows);
    AI.fill(root, `<b>${cr(total)}</b> of refunds is still to be received.`, AI.gauge("Refund cash locked", cr(total), avg > 180 ? "#d64545" : avg > 90 ? "#e9b300" : "#2e9e5b", Math.min(avg / 4, 100), `Avg ${Math.round(avg)} days`));
  }


  // ---------- summary table (Table view): one row per stage ----------
  function renderSum() {
    const t = root && root.querySelector(".gf-sum"); if (!t) return;
    const rows = data(), total = claimed(rows);
    t.innerHTML = `<thead><tr><th>Stage</th><th>Claims</th><th>Amount</th><th>Share of claimed</th></tr></thead><tbody>${STAGES.map(st => {
      const v = sum(rows, st.f);
      return `<tr class="ktdh-grp${state.sel === st.key ? " sel" : ""}" data-status="${st.key}"><td>${st.key}</td><td>${rows.filter(x => x[st.f] > 0).length}</td><td>${cr(v)}</td><td>${total ? (v / total * 100).toFixed(0) : 0}%</td></tr>`;
    }).join("")}</tbody><tfoot><tr><td>Still to be received</td><td></td><td>${cr(receivable(rows))}</td><td>${total ? (receivable(rows) / total * 100).toFixed(0) : 0}%</td></tr></tfoot>`;
  }

  function render() {
    if (!root || !root.isConnected) return;
    renderCards(root.querySelector(".gf-cards"));
    renderChart(root.querySelector(".gf-chart"));
    renderTable();
    renderSum();
    if (window.KTDH_VIEW) KTDH_VIEW.apply(root);
    renderAi();
    state.animate = false;
  }
  function mount(el) {
    root = el; Object.assign(state, { sel: null, type: "All", grp: null, limit: TOP, animate: true });
    el.innerHTML = `
      <div class="controls">
        ${window.KTDH_VIEW ? KTDH_VIEW.control : ""}
        <div class="control"><span class="control-label">Refund type</span>
          <select class="ctl-select gf-form"><option value="All">All refund types</option>${TYPES.map(t => `<option>${t.key}</option>`).join("")}</select></div>
        <span class="hint">Refunds claimed and not yet received · ageing from the date the claim was filed · as of ${fmt(AS_OF)}</span>
        
      </div>
      <div class="kpi-grid gf-cards"></div>
      <div class="panel"><div class="panel-head"><h2>Refunds by Stage (₹ Cr)</h2><span class="hint">Hover a stage for the refund types · click it to see its claims</span></div>
        <div class="recon-chart gf-chart"></div>${window.KTDH_VIEW ? KTDH_VIEW.wrap : ""}</div>
      ${window.KTDH_AI ? KTDH_AI.html : ""}
      <div class="panel"><div class="panel-head"><h2>Refund Claims</h2><span class="hint gf-scope"></span></div>
        <div class="txn-status-summary gf-status"></div>
        <div class="table-scroll"><table class="table gf-table"></table></div>
        <div class="gf-more"></div></div>`;
    el.querySelector(".gf-form").addEventListener("change", e => { Object.assign(state, { type: e.target.value, limit: TOP, animate: true }); render(); });
    el.addEventListener("click", e => {
      const mo = e.target.closest(".gf-more [data-more]");
      if (mo) { const v = mo.dataset.more; state.limit = v === "all" ? Infinity : v === "top" ? TOP : state.limit + STEP; renderTable(); return; }
      if (e.target.closest(".gf-clear")) { state.sel = null; state.limit = TOP; render(); return; }
      const st = e.target.closest("[data-status]"); if (!st) return;
      const k = st.dataset.status;
      state.sel = k === "All" || (st.closest(".ktdh-grp") && state.sel === k) ? null : k; state.limit = TOP; render();
    });
    el.addEventListener("kgroup", e => { state.grp = e.detail; state.limit = TOP; state.sel = null; renderTable(); });
    render();
  }

  // for Upcoming Dues: refunds still unprocessed after 90 days (₹ L), per GSTIN or "all"
  window.KPI = window.KPI || {};
  const GST_ENTITY = { "27AABCX1234F1Z5": "E1", "29AABCX1234F1Z1": "E2", "07AABCX1234F1Z9": "E3" };
  KPI.refunds = g => ALL.filter(x => ageOf(x) > 90 && (g === "all" || x.entity === GST_ENTITY[g]))
    .reduce((s, x) => s + x.pending, 0) * 100;

  KPI.refundClaims = () => ALL.map(x => ({ ...x, amount: due(x) })).filter(x => x.amount > 0);   // CXO overview: still to be received
  KPI.refundTotals = pick => { const r = ALL.filter(pick); return { received: sum(r, "credited"), claimed: claimed(r), receivedCount: r.filter(x => x.credited > 0).length, count: r.length }; };
  window.KTDH_DETAILS = window.KTDH_DETAILS || {};
  KTDH_DETAILS[CARD] = { render: mount };
  $("entityFilter")?.addEventListener("change", () => { renderCard(); state.animate = true; render(); });
  renderCard();
})();
