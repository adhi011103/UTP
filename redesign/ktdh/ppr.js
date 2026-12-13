// =====================================================================
// KTDH – PPR Analysis (Probability of Prevailing)
// Each open litigation matter (from ktdh/litigation.js – window.KTDH_LIT) is assessed for the
// probability of a favourable outcome and put in a risk category:
//   High / Remote   – likely to prevail, loss is remote      (favourable outcome 70–90%)
//   Medium / Possible – outcome uncertain, loss possible     (40–65%)
//   Low / Probable  – unlikely to prevail, loss is probable   (10–35%)
//   To be decided   – not yet assessed (no probability)
// Donut: number of cases by category (click a slice to filter the table).
// Cards: exposure and case count per category, total open matters.
// Table: entity, matter ID, risk category, exposure, favourable outcome – category buttons,
// tax type filter, top 10 + show more. Follows the topbar Entities filter. Sample assessments are seeded.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const L = window.KTDH_LIT; if (!L) return;
  const CARD = "riskCard6", TOP = 10, STEP = 5;
  const CATS = [
    { key: "High / Remote", short: "High", color: "#2e9e5b", btn: "f-reconciled", badge: "s-reconciled", range: [70, 90], note: "Likely to prevail · loss remote" },
    { key: "Medium / Possible", short: "Medium", color: "#e9a800", btn: "f-pending", badge: "s-pending", range: [40, 65], note: "Uncertain · loss possible" },
    { key: "Low / Probable", short: "Low", color: "#d64545", btn: "f-open", badge: "s-open", range: [10, 35], note: "Unlikely to prevail · loss probable" },
    { key: "To be decided", short: "To be decided", color: "#8591a8", btn: "f-notdue", badge: "s-notdue", range: null, note: "Not yet assessed" },
  ];
  const TAXES = [...new Set(L.open.map(x => x.tax))];
  const cr = v => `₹ ${v.toFixed(2)} Cr`;

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // assessment per open matter: stronger cases are earlier in the cycle; weak ones have reached higher forums
  const ASSESS = (() => {
    const r = rng(61), m = new Map();
    L.open.forEach((x, i) => {
      const lean = { "Show cause notice": 0.15, "Order / Assessment": 0, "First appeal": -0.05, "Tribunal": -0.1, "High Court": -0.15 }[x.stage] || 0;
      const u = r() + lean, cat = u > 0.6 ? CATS[0] : u > 0.25 ? CATS[1] : CATS[2];
      const prob = Math.round(cat.range[0] + r() * (cat.range[1] - cat.range[0]));
      m.set(x, i % 5 === 2 ? { cat: CATS[3], prob: null } : { cat, prob });          // sample: some matters are still to be assessed
    });
    return m;
  })();

  const state = { cat: "All", tax: "All", limit: TOP, animate: true };
  const entityFilter = () => ($("entityFilter") || {}).value || "all";
  const rowsAll = () => L.open.filter(x => entityFilter() === "all" || x.entity === entityFilter())
    .map(x => ({ ...x, ...ASSESS.get(x), exposure: L.exposureOf(x), entityName: L.ENTITIES.find(e => e.id === x.entity).name }));
  const data = () => rowsAll().filter(x => state.tax === "All" || (state.tax === "Indirect tax") === (x.tax === "GST"));   // GST is indirect, the rest direct
  const sum = rows => rows.reduce((s, x) => s + x.exposure, 0);

  window.KPI = window.KPI || {};                                              // CXO overview card
  KPI.pprMatters = () => L.open.map(x => ({ entity: x.entity, opened: x.opened, exposure: L.exposureOf(x), cat: ASSESS.get(x).cat.short }));

  // ---------- overview card: exposure where loss is probable ----------
  function renderCard() {
    const card = $(CARD); if (!card) return;
    const rows = rowsAll(), low = rows.filter(x => x.cat === CATS[2]), lowShare = sum(rows) ? sum(low) / sum(rows) * 100 : 0;
    (window.KPI_STATUS = window.KPI_STATUS || {})[CARD] = lowShare > 25 ? "bad" : lowShare > 10 ? "warn" : "ok";   // section status on the Overview
    card.querySelector(".kpi-value").classList.add("ppr-four");
    card.querySelector(".kpi-value").innerHTML = CATS.map(c => `<span class="ppr-item"><b style="color:${c.color}">${rows.filter(x => x.cat === c).length}</b><span class="kpi-unit">${c.short}</span></span>`).join("");
    card.querySelector(".kpi-sub").innerHTML = `Total exposure <b class="ppr-amt">${cr(sum(rows))}</b> · ${rows.length} open matters`;
    if (window.KTDH_MINI) KTDH_MINI.stack(card, CATS.map(c => ({ v: sum(rows.filter(x => x.cat === c)), c: c.color, l: c.short })));
  }

  // ---------- cards ----------
  function renderCards(el) {
    const rows = data(), total = sum(rows);
    el.innerHTML = CATS.map(c => {
      const r = rows.filter(x => x.cat === c), v = sum(r);
      return `<div class="kpi" style="border-top-color:${c.color}"><p class="kpi-label">${c.key}</p><p class="kpi-value">${cr(v)}</p>
        <p class="kpi-sub">${r.length} case${r.length === 1 ? "" : "s"} · ${total ? (v / total * 100).toFixed(0) : 0}% of exposure</p></div>`;
    }).join("") + `<div class="kpi"><p class="kpi-label">Total open matters</p><p class="kpi-value">${rows.length}</p><p class="kpi-sub">Net exposure ${cr(total)}</p></div>`;
  }

  // ---------- donut ----------
  function renderChart(el) {
    const rows = data();
    const cx = 170, cy = 150, R = 120, r0 = 72;
    let a = -Math.PI / 2, s = `<svg viewBox="0 0 760 300" class="recon-svg ppr-svg" role="img">`;
    const arc = (a0, a1) => {
      const big = a1 - a0 > Math.PI ? 1 : 0, p = (rad, ang) => `${cx + rad * Math.cos(ang)},${cy + rad * Math.sin(ang)}`;
      return `M${p(R, a0)} A${R},${R} 0 ${big} 1 ${p(R, a1)} L${p(r0, a1)} A${r0},${r0} 0 ${big} 0 ${p(r0, a0)} Z`;
    };
    CATS.forEach(c => {
      const n = rows.filter(x => x.cat === c).length; if (!n) return;                   // slices are sized by number of cases
      const span = n / rows.length * Math.PI * 2, a1 = a + Math.min(span, Math.PI * 2 - 1e-4), mid = (a + a1) / 2, sel = state.cat === c.key;
      const off = sel ? 8 : 0, dx = off * Math.cos(mid), dy = off * Math.sin(mid);
      s += `<g class="ppr-slice${state.cat !== "All" && !sel ? " dim" : ""}" data-cat="${c.key}" transform="translate(${dx} ${dy})">
        <path d="${arc(a, a1)}" fill="${c.color}"><title>${c.key}: ${n} case${n === 1 ? "" : "s"}</title></path>
        ${span > 0.2 ? `<text class="ppr-in" x="${cx + (R + r0) / 2 * Math.cos(mid)}" y="${cy + (R + r0) / 2 * Math.sin(mid) + 4}">${n}</text>` : ""}</g>`;
      a = a1;
    });
    s += `<text class="ppr-total" x="${cx}" y="${cy - 4}">${rows.length || "–"}</text><text class="ppr-sub" x="${cx}" y="${cy + 16}">cases</text>`;
    // legend with exposure amounts (the donut itself shows case counts)
    CATS.forEach((c, i) => {
      const r = rows.filter(x => x.cat === c), y = 52 + i * 62, sel = state.cat === c.key;
      s += `<g class="ppr-slice${state.cat !== "All" && !sel ? " dim" : ""}" data-cat="${c.key}">
        <rect x="350" y="${y - 30}" width="380" height="54" rx="8" class="ppr-leg${sel ? " sel" : ""}"/>
        <rect x="364" y="${y - 14}" width="14" height="14" rx="3" fill="${c.color}"/>
        <text x="390" y="${y - 3}" class="ppr-lname">${c.key}</text><text x="390" y="${y + 14}" class="ppr-lnote">${c.note}</text>
        <text x="716" y="${y + 2}" class="ppr-lval">${cr(sum(r))}</text></g>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  // ---------- sample details for the table columns ----------
  const ISSUES = {
    "GST": ["ITC mismatch with GSTR-2B", "Classification and rate dispute", "Valuation of supplies"],
    "TDS": ["Short deduction of TDS", "Late deposit and interest", "Wrong section applied"],
    "Income Tax": ["Disallowance of expenses", "Depreciation claim", "Unexplained credits"],
    "TP": ["Arm's length price adjustment", "Management fee benchmarking", "Interest on intra-group loan"],
  };
  const AUTHORITY = {
    "Show cause notice": ["GST adjudicating authority", "Assessing Officer"], "Order / Assessment": ["GST adjudicating authority", "Assessing Officer"],
    "First appeal": ["GST Appellate Authority", "CIT (Appeals)"], "Tribunal": ["GST Appellate Tribunal", "Income Tax Appellate Tribunal"], "High Court": ["High Court", "High Court"],
  };
  const STATUS = { "Show cause notice": "Reply pending", "Order / Assessment": "Appeal to be filed" };
  function matterDetail(x) {
    const n = [...x.ref].reduce((t, ch) => t + ch.charCodeAt(0), 0);          // stable pick per matter
    return {
      state: { E1: "Maharashtra", E2: "Karnataka", E3: "Delhi" }[x.entity] || "–",
      authority: (AUTHORITY[x.stage] || ["–", "–"])[x.tax === "GST" ? 0 : 1],
      // TP cases marked "not a transfer pricing issue" in Net TP Exposure (same rule as ktdh/netexposure.js) get a non-TP issue
      issue: x.tax === "TP" && L.open.filter(c => c.tax === "TP").findIndex(c => c.ref === x.ref) % 3 === 2 ? "Disallowance of expenses" : (ISSUES[x.tax] || ["–"])[n % 3],
      status: STATUS[x.stage] || "Hearing awaited",
    };
  }

  // Overall Litigation Exposure shows the same assessment and details for each open case
  window.KPI = window.KPI || {};
  KPI.pprCase = ref => { const x = L.open.find(m => m.ref === ref); return x && { cat: ASSESS.get(x).cat, ...matterDetail(x) }; };

  // Group Tax Head, Risks & Exposures (Net exposure KPIs): Favourable outcome / risk assessment | No. of entries | Value (net exposure)
  KPI.riskTable = (el, cases) => {
    const list = cases.map(x => ({ cat: ASSESS.get(L.open.find(m => m.ref === x.ref)).cat, value: L.exposureOf(x) }));
    const table = el.querySelector(".gf-table");
    el.querySelector(".gf-status").innerHTML = ""; el.querySelector(".gf-more").innerHTML = "";
    table.classList.remove("lit-table"); table.classList.add("status-only");
    table.innerHTML = `<thead><tr><th>Favourable outcome / risk assessment</th><th>No. of entries</th><th>Value</th></tr></thead>
      <tbody>${CATS.map(c => { const r = list.filter(x => x.cat === c); return `<tr><td><span class="status ${c.badge}">${c.key}</span></td><td>${r.length}</td><td>${cr(sum2(r))}</td></tr>`; }).join("")}</tbody>
      <tfoot><tr><td><b>Total</b></td><td><b>${list.length}</b></td><td><b>${cr(sum2(list))}</b></td></tr></tfoot>`;
  };
  const sum2 = list => list.reduce((s, x) => s + x.value, 0);

  // ---------- table ----------
  let root = null;
  function renderTable() {
    if (state.grp) { renderDetail(); KTDH_GROUP.back(root); return; }
    const rows = data().filter(x => state.cat === "All" || x.cat.key === state.cat);          // a slice picked in the chart narrows it
    KTDH_GROUP.summary(root, ["Matters", "Existing liability"], KTDH_GROUP.NAMES.map(n => {
      const l = rows.filter(x => (n === "Indirect Tax") === (x.tax === "GST"));
      return [n, [l.length, cr(l.reduce((a, x) => a + x.liability, 0))]]; }));
  }
  function renderDetail() {
    const order = new Map([CATS[2], CATS[3], CATS[1], CATS[0]].map((c, i) => [c, i]));      // probable, to be decided, possible, remote
    const all = data().filter(x => KTDH_GROUP.inGroup(state.grp, x.tax === "GST")).sort((a, c) => order.get(a.cat) - order.get(c.cat) || c.liability - a.liability);   // probable loss first, then largest
    const matching = all.filter(x => state.cat === "All" || x.cat.key === state.cat), rows = matching.slice(0, state.limit);
    root.querySelector(".gf-status").innerHTML = [["All", "f-all"], ...CATS.map(c => [c.key, c.btn])]
      .map(([k, cls]) => `<button class="status-filter ${cls}${state.cat === k ? " on" : ""}" data-status="${k}">${k} <b>${k === "All" ? all.length : all.filter(x => x.cat.key === k).length}</b></button>`).join("");
    root.querySelector(".gf-table").innerHTML = `<thead><tr><th>Tax type</th><th>Type of law</th><th>Favourable outcome / risk assessment</th><th>Existing liability</th><th>State</th><th>Nature of proceedings</th><th>Authority</th><th>Issue</th><th>Status</th></tr></thead><tbody>
      ${rows.map(x => { const d = matterDetail(x); return `<tr title="${x.ref}"><td>${x.tax === "GST" ? "Indirect Tax" : "Direct Tax"}</td><td>${x.tax}</td>
        <td><span class="status ${x.cat.badge}">${x.cat.key}</span></td><td>${cr(x.liability)}</td><td>${d.state}</td><td>${x.stage}</td><td>${d.authority}</td><td>${d.issue}</td><td>${d.status}</td></tr>`; }).join("")
        || `<tr><td colspan="9" class="ktdh-empty">No open matters for this selection</td></tr>`}</tbody>`;
    const left = matching.length - rows.length;
    root.querySelector(".gf-more").innerHTML = !matching.length ? "" : `<span class="hint">Showing ${rows.length} of ${matching.length}</span>` +
      (left > 0 ? `<button class="btn-outline" data-more="${STEP}">Show more (+${Math.min(STEP, left)})</button><button class="btn-outline" data-more="all">Show all</button>`
        : matching.length > TOP ? `<button class="btn-outline" data-more="top">Show top ${TOP}</button>` : "");
    const ent = entityFilter() === "all" ? "All entities" : L.ENTITIES.find(e => e.id === entityFilter()).name;
    root.querySelector(".gf-scope").textContent = `${ent}${state.tax !== "All" ? " · " + state.tax : ""} · probable loss first, then largest liability`;
  }


  // ---------- AI overview ----------
  function renderAi() {
    const AI = window.KTDH_AI; if (!AI || !root) return;
    const rows = data(), total = sum(rows);
    if (!rows.length) { AI.fill(root, "No open matters for this selection.", ""); return; }
    const by = c => rows.filter(x => x.cat === c), v = c => sum(by(c));
    const high = v(CATS[0]), med = v(CATS[1]), low = v(CATS[2]), lowShare = total ? low / total * 100 : 0;
    const big = [...by(CATS[2])].sort((a, b) => b.exposure - a.exposure)[0];
    const rated = rows.filter(x => x.prob != null), avgProb = rated.reduce((s, x) => s + x.prob * x.exposure, 0) / (sum(rated) || 1), tbd = by(CATS[3]);
    const parts = [
      `<b>${(high / (total || 1) * 100).toFixed(0)}%</b> of the exposure (${cr(high)}, ${by(CATS[0]).length} matters) sits in matters we are likely to win; <b>${cr(med)}</b> is possible loss and <b>${cr(low)}</b> is probable loss.`,
      low > 0.005 ? `Probable-loss matters should be provided for in full – the largest is <b>${big.ref}</b> (${big.entityName}) at ${cr(big.exposure)} with only a ${big.prob}% chance of prevailing.` : "No matter is rated probable loss.",
      med > 0.005 ? `The ${by(CATS[1]).length} possible-loss matters (${cr(med)}) are disclosed as contingent liabilities – revisit their ratings after each hearing.` : "",
      tbd.length ? `<b>${tbd.length} matters</b> (${cr(v(CATS[3]))}) are still to be decided and need an assessment.` : "",
      `Weighted by exposure, the average probability of prevailing is <b>${avgProb.toFixed(0)}%</b>.`,
    ];
    AI.fill(root, parts.filter(Boolean).join(" "), AI.gauge("Exposure at probable loss", lowShare.toFixed(0) + "%", lowShare > 20 ? "#d64545" : lowShare > 10 ? "#e9b300" : "#2e9e5b", lowShare, `${cr(low)} of ${cr(total)} · ${by(CATS[2]).length} matters`));
  }


  // ---------- summary table (Table view): one row per risk category ----------
  function renderSum() {
    const t = root && root.querySelector(".gf-sum"); if (!t) return;
    const rows = data(), total = sum(rows);
    t.innerHTML = `<thead><tr><th>Risk category</th><th>Cases</th><th>Exposure</th><th>Share</th><th>Avg favourable outcome</th></tr></thead><tbody>${CATS.map(c => {
      const r = rows.filter(x => x.cat === c), v = sum(r), avg = v && c.range ? r.reduce((s, x) => s + x.prob * x.exposure, 0) / v : null;
      return `<tr class="ppr-slice${state.cat === c.key ? " sel" : ""}" data-cat="${c.key}"><td><span class="status ${c.badge}">${c.key}</span></td><td>${r.length}</td><td>${cr(v)}</td><td>${total ? (v / total * 100).toFixed(0) : 0}%</td><td>${avg == null ? "–" : avg.toFixed(0) + "%"}</td></tr>`;
    }).join("")}</tbody><tfoot><tr><td>Total</td><td>${rows.length}</td><td>${cr(total)}</td><td>100%</td><td></td></tr></tfoot>`;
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
    root = el; Object.assign(state, { cat: "All", tax: "All", grp: null, limit: TOP, animate: true });
    el.innerHTML = `
      <div class="controls">
        ${window.KTDH_VIEW ? KTDH_VIEW.control : ""}
        <div class="control"><span class="control-label">Tax type</span>
          <select class="ctl-select gf-form"><option value="All">All tax types</option><option>Direct tax</option><option>Indirect tax</option></select></div>
        <span class="hint">Probability of prevailing on each open matter · exposure = liability − provision − deposit</span>
        <div class="legend-buckets">${CATS.map(c => `<span><i style="background:${c.color}"></i>${c.key}</span>`).join("")}</div>
      </div>
      <div class="kpi-grid gf-cards ppr-cards"></div>
      <div class="panel"><div class="panel-head"><h2>Cases by Risk Category</h2><span class="hint">Click a slice to see its matters</span></div>
        <div class="recon-chart gf-chart ppr-chart"></div>${window.KTDH_VIEW ? KTDH_VIEW.wrap : ""}</div>
      ${window.KTDH_AI ? KTDH_AI.html : ""}
      <div class="panel"><div class="panel-head"><h2>Open Matters</h2><span class="hint gf-scope"></span></div>
        <div class="txn-status-summary gf-status"></div>
        <div class="table-scroll"><table class="table gf-table"></table></div>
        <div class="gf-more"></div></div>`;
    el.querySelector(".gf-form").addEventListener("change", e => { Object.assign(state, { tax: e.target.value, limit: TOP, animate: true }); render(); });
    el.addEventListener("click", e => {
      const mo = e.target.closest(".gf-more [data-more]");
      if (mo) { const v = mo.dataset.more; state.limit = v === "all" ? Infinity : v === "top" ? TOP : state.limit + STEP; renderTable(); return; }
      const st = e.target.closest(".gf-status [data-status]");
      if (st) { state.cat = st.dataset.status; state.limit = TOP; render(); return; }
      const sl = e.target.closest(".ppr-slice");
      if (sl) { state.cat = state.cat === sl.dataset.cat ? "All" : sl.dataset.cat; state.limit = TOP; render(); }
    });
    el.addEventListener("kgroup", e => { state.grp = e.detail; state.limit = TOP; state.cat = "All"; renderTable(); });
    render();
  }

  window.KTDH_DETAILS = window.KTDH_DETAILS || {};
  KTDH_DETAILS[CARD] = { render: mount };
  $("entityFilter")?.addEventListener("change", () => { renderCard(); state.animate = true; render(); });
  renderCard();
})();
