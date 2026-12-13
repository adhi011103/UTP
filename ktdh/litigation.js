// =====================================================================
// KTDH – Overall Litigation Exposure
// Waterfall (₹ Cr): Existing liability − Provision − Deposit = Net exposure
//   liability = tax + interest + penalty demanded in open cases
//   provision = amount already provided for in the books
//   deposit   = pre-deposit / amount paid under protest
// Cards: total exposure, open cases, average exposure per case (labels follow the Tax type
// filter, e.g. "Total GST exposure" when GST is picked).
// Table: entity, case reference, liability, provision, exposure – largest exposure first,
// stage filter buttons, tax type filter, top 10 + show more. Follows the topbar Entities filter.
// Sample data is generated (seeded).
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const CARD = "riskCard1";
  const TOP = 10, STEP = 5;
  const ENTITIES = [{ id: "E1", name: "Entity 1", code: "MH" }, { id: "E2", name: "Entity 2", code: "KA" }, { id: "E3", name: "Entity 3", code: "DL" }];
  const TAXES = [
    { key: "GST", prefix: "GST/SCN", cases: [4, 3, 2], size: 1.1 },
    { key: "Income Tax", prefix: "IT/ASMT", cases: [3, 2, 1], size: 2.2 },
    { key: "TDS", prefix: "TDS/DMD", cases: [2, 2, 1], size: 0.35 },
    { key: "TP", prefix: "TP/ADJ", cases: [2, 1, 0], size: 3.0 },
  ];
  const STAGES = [
    { key: "Show cause notice", btn: "f-pending", badge: "s-pending" },
    { key: "Order / Assessment", btn: "f-open", badge: "s-open" },
    { key: "First appeal", btn: "f-open", badge: "s-open" },
    { key: "Tribunal", btn: "f-appeal", badge: "s-notfound" },
    { key: "High Court", btn: "f-appeal", badge: "s-notfound" },
  ];
  const STEPS = [
    { key: "liability", label: "Existing liability", color: "#00338D" },
    { key: "provision", label: "Provision", color: "#2e9e5b" },
    { key: "deposit", label: "Deposit", color: "#2e9e5b" },
    { key: "net", label: "Net exposure", color: "#d64545" },
  ];
  const cr = v => `₹ ${v.toFixed(2)} Cr`;

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // cases: {entity, tax, ref, stage, liability, provision, deposit} (₹ Cr)
  function buildSample() {
    const r = rng(47), out = [];
    TAXES.forEach(t => ENTITIES.forEach((e, ei) => {
      for (let k = 0; k < t.cases[ei]; k++) {
        const year = 2019 + Math.floor(r() * 6), stage = STAGES[Math.min(4, Math.floor(r() * 5 * (0.6 + (2025 - year) / 10)))].key;
        const liability = t.size * (0.3 + r() * 1.6);
        // provisions are higher where the case is weaker; deposits depend on the forum (pre-deposit for appeals)
        const provision = liability * (r() < 0.4 ? 0 : 0.2 + r() * 0.4);
        const deposit = stage === "Show cause notice" ? 0 : liability * (stage === "First appeal" ? 0.1 : stage === "Tribunal" ? 0.2 : 0.1 + r() * 0.1);
        out.push({ entity: e.id, tax: t.key, stage, liability, provision, deposit,
          ref: `${t.prefix}/${e.code}/${year}/${String(100 + Math.floor(r() * 900))}` });
      }
    }));
    return out;
  }
  const ALL = buildSample();
  const exposureOf = x => Math.max(x.liability - x.provision - x.deposit, 0);

  // history for trend charts (Net GST / TDS / IT / TP exposure): when each open case was opened,
  // plus cases that have since closed. Uses its own seed so the open cases above stay unchanged.
  const AS_OF = new Date(2026, 11, 4);
  (() => {
    const r = rng(83);
    ALL.forEach(x => { const yr = +x.ref.split("/")[3]; x.opened = new Date(yr, Math.floor(r() * 12), 1 + Math.floor(r() * 27)); x.closed = null; });
    const closed = [];
    TAXES.forEach(t => ENTITIES.forEach((e, ei) => {
      for (let k = 0; k < t.cases[ei] + 1; k++) {
        const opened = new Date(2020 + Math.floor(r() * 5), Math.floor(r() * 12), 1 + Math.floor(r() * 27));
        const closedOn = new Date(Math.min(+opened + (200 + r() * 900) * 86400000, +AS_OF - 20 * 86400000));
        const liability = t.size * (0.3 + r() * 1.4), provision = liability * (r() < 0.4 ? 0 : 0.2 + r() * 0.4), deposit = liability * 0.1 * r();
        closed.push({ entity: e.id, tax: t.key, stage: "Closed", liability, provision, deposit, opened, closed: closedOn,
          ref: `${t.prefix}/${e.code}/${opened.getFullYear()}/${String(100 + Math.floor(r() * 900))}` });
      }
    }));
    // sample TDS and Income Tax cover: larger provisions and pre-deposits, so all three layers of the area chart are readable (Income Tax uses a stacked bar)
    [...ALL, ...closed].filter(x => x.tax === "TDS" || x.tax === "Income Tax").forEach((x, i) => {
      x.provision = x.liability * (0.24 + (i % 3) * 0.04);
      x.deposit = x.liability * (0.22 + (i % 2) * 0.05);
    });
    window.KTDH_LIT ={ open: ALL, closed, all: [...ALL, ...closed], exposureOf, STAGES, ENTITIES, AS_OF };
  })();

  const state = { tax: "All", stage: "All", limit: TOP, animate: true };
  const entityFilter = () => ($("entityFilter") || {}).value || "all";
  const base = () => ALL.filter(x => entityFilter() === "all" || x.entity === entityFilter());
  const data = () => base().filter(x => state.tax === "All" || (state.tax === "Indirect tax") === (x.tax === "GST"));   // GST is indirect, the rest direct
  const totals = rows => {
    const t = { liability: 0, provision: 0, deposit: 0 };
    rows.forEach(x => { t.liability += x.liability; t.provision += x.provision; t.deposit += x.deposit; });
    return { ...t, net: Math.max(t.liability - t.provision - t.deposit, 0) };
  };
  const word = () => state.tax === "All" ? "" : state.tax + " ";

  // ---------- overview card ----------
  function renderCard() {
    const card = $(CARD); if (!card) return;
    const rows = base(), t = totals(rows), cover = t.liability ? (t.provision + t.deposit) / t.liability * 100 : 100;
    (window.KPI_STATUS = window.KPI_STATUS || {})[CARD] = cover >= 50 ? "ok" : cover >= 25 ? "warn" : "bad";   // section status on the Overview
    card.querySelector(".kpi-value").innerHTML = `${cr(t.net)} <span class="kpi-unit">net</span>`;
    card.querySelector(".kpi-sub").textContent = `${rows.length} open cases · liability ${cr(t.liability)}`;
    if (window.KTDH_MINI) KTDH_MINI.range(card, [{ lo: 0, hi: t.liability, c: "#00338D" }, { lo: t.liability - t.provision, hi: t.liability, c: "#2e9e5b" }, { lo: t.net, hi: t.liability - t.provision, c: "#2e9e5b" }, { lo: 0, hi: t.net, c: "#d64545" }]);
  }

  // ---------- cards ----------
  function renderCards(el) {
    const rows = data(), t = totals(rows);
    el.innerHTML = [
      [`Total ${word()}exposure`, cr(t.net), `Liability ${cr(t.liability)} − provision ${cr(t.provision)} − deposit ${cr(t.deposit)}`, "bad"],
      [`Open ${word()}cases`, rows.length, STAGES.map(s => [s.key, rows.filter(x => x.stage === s.key).length]).filter(([, n]) => n).map(([k, n]) => `${n} ${k.toLowerCase()}`).join(" · "), ""],
      ["Avg exposure per case", rows.length ? cr(t.net / rows.length) : "–", rows.length ? `Largest ${cr(Math.max(...rows.map(exposureOf)))}` : "", "warn"],
    ].map(([l, v, sub, c]) => `<div class="kpi${c ? " comp-" + c : ""}"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${sub}</p></div>`).join("");
  }

  // ---------- waterfall ----------
  function renderChart(el) {
    const t = totals(data());
    const pd = t.provision + t.deposit;                                                  // first column is the whole; the other three add up to it
    const steps = [
      { ...STEPS[3], label: "Overall litigation exposure", lo: 0, hi: t.liability, v: t.liability },
      { ...STEPS[0], label: "Total litigation amount", lo: pd, hi: t.liability, v: t.net },
      { ...STEPS[1], label: "Provisions created", lo: t.deposit, hi: pd, v: t.provision },
      { ...STEPS[2], label: "Pre-deposits", lo: 0, hi: t.deposit, v: t.deposit },
    ];
    const W = 760, H = 300, L = 58, R = 16, B = 40, T = 22;
    const max = t.liability * 1.12 || 1, nice = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50];
    const step = nice.find(n => max / n <= 5) || 50, top = Math.ceil(max / step) * step;
    const y = v => T + (H - T - B) * (1 - v / top), gw = (W - L - R) / 4, bw = Math.min(110, gw * 0.5);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let v = 0; v <= top + 1e-9; v += step)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ytick">${v}</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">Amount (₹ Cr)</text>`;
    steps.forEach((st, i) => {
      const cx = L + gw * i + gw / 2;
      if (i < 3) { const lvl = i === 0 ? st.hi : st.lo;                                       // link to the next column
        s += `<line class="wf-link" x1="${cx + bw / 2}" x2="${cx + gw - bw / 2}" y1="${y(lvl)}" y2="${y(lvl)}"/>`; }
      s += `<g class="rbar"><title>${st.label}: ${cr(Math.abs(st.v))}</title>
        <rect x="${cx - bw / 2}" y="${y(st.hi)}" width="${bw}" height="${Math.max(y(st.lo) - y(st.hi), 1)}" fill="${st.color}" rx="3"/>
        <text x="${cx}" y="${y(st.hi) - 6}" class="bval">${st.v < 0 ? "−" : ""}${Math.abs(st.v).toFixed(2)}</text></g>
        <text x="${cx}" y="${H - B + 18}" class="xtick" style="fill:${st.color}">${st.label}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  // ---------- table ----------
  let root = null;
  function renderTable() {
    if (state.grp) { renderDetail(); KTDH_GROUP.back(root); return; }
    const rows = data(), tot = (list, f) => cr(list.reduce((a, x) => a + f(x), 0));
    KTDH_GROUP.summary(root, ["Cases", "Existing liability", "Provision created", "Pre-deposit"], KTDH_GROUP.NAMES.map(n => {
      const l = rows.filter(x => (n === "Indirect Tax") === (x.tax === "GST"));
      return [n, [l.length, tot(l, x => x.liability), tot(l, x => x.provision), tot(l, x => x.deposit)]]; }));
  }
  function renderDetail() {
    const all = data().filter(x => KTDH_GROUP.inGroup(state.grp, x.tax === "GST")).map(x => ({ ...x, exposure: exposureOf(x), entityName: ENTITIES.find(e => e.id === x.entity).name }))
      .sort((a, c) => c.liability - a.liability);                                 // largest liability first
    if (state.stage !== "All" && !all.some(x => x.stage === state.stage)) state.stage = "All";
    const matching = all.filter(x => state.stage === "All" || x.stage === state.stage), rows = matching.slice(0, state.limit);
    root.querySelector(".gf-status").innerHTML = [["All", "f-all"], ...STAGES.map(s => [s.key, s.btn])]
      .filter(([k]) => k === "All" || all.some(x => x.stage === k))
      .map(([k, cls]) => `<button class="status-filter ${cls}${state.stage === k ? " on" : ""}" data-status="${k}">${k} <b>${k === "All" ? all.length : all.filter(x => x.stage === k).length}</b></button>`).join("");
    root.querySelector(".gf-table").innerHTML = `<thead><tr><th>Tax type</th><th>Type of law</th><th>Favourable outcome / risk assessment</th><th>Existing liability</th><th>State</th><th>Nature of proceedings</th><th>Authority</th><th>Issue</th><th>Status</th><th>Provision created</th><th>Pre-deposit</th></tr></thead><tbody>
      ${rows.map(x => { const d = (window.KPI && KPI.pprCase && KPI.pprCase(x.ref)) || {};          // assessment and details: ktdh/ppr.js
        return `<tr title="${x.ref}"><td>${x.tax === "GST" ? "Indirect Tax" : "Direct Tax"}</td><td>${x.tax}</td><td>${d.cat ? `<span class="status ${d.cat.badge}">${d.cat.key}</span>` : "–"}</td><td>${cr(x.liability)}</td>
        <td>${d.state || "–"}</td><td>${x.stage}</td><td>${d.authority || "–"}</td><td>${d.issue || "–"}</td><td>${d.status || "–"}</td><td>${cr(x.provision)}</td><td>${cr(x.deposit)}</td></tr>`; }).join("")
        || `<tr><td colspan="11" class="ktdh-empty">No open cases for this selection</td></tr>`}</tbody>`;
    root.querySelector(".gf-table").classList.add("lit-table");
    const left = matching.length - rows.length;
    root.querySelector(".gf-more").innerHTML = !matching.length ? "" : `<span class="hint">Showing ${rows.length} of ${matching.length}</span>` +
      (left > 0 ? `<button class="btn-outline" data-more="${STEP}">Show more (+${Math.min(STEP, left)})</button><button class="btn-outline" data-more="all">Show all</button>`
        : matching.length > TOP ? `<button class="btn-outline" data-more="top">Show top ${TOP}</button>` : "");
    const ent = entityFilter() === "all" ? "All entities" : ENTITIES.find(e => e.id === entityFilter()).name;
    root.querySelector(".gf-scope").textContent = `${ent}${state.tax !== "All" ? " · " + state.tax : ""} · largest liability first · filter by stage`;
  }


  // ---------- AI overview ----------
  function renderAi() {
    const AI = window.KTDH_AI; if (!AI || !root) return;
    const rows = data(), t = totals(rows);
    if (!rows.length) { AI.fill(root, "No open cases for this selection.", ""); return; }
    const cover = t.liability ? (t.provision + t.deposit) / t.liability * 100 : 0;
    const byTax = TAXES.map(x => ({ k: x.key, n: totals(rows.filter(r => r.tax === x.key)).net })).sort((a, b) => b.n - a.n);
    const big = [...rows].sort((a, b) => exposureOf(b) - exposureOf(a))[0];
    const bare = rows.filter(x => x.provision === 0 && exposureOf(x) >= 1), upper = rows.filter(x => x.stage === "Tribunal" || x.stage === "High Court");
    const parts = [
      `<b>${rows.length}</b> open ${word()}cases carry a liability of ${cr(t.liability)}; after ${cr(t.provision)} of provisions and ${cr(t.deposit)} of deposits the net exposure is <b>${cr(t.net)}</b> (${cover.toFixed(0)}% is already covered).`,
      state.tax === "All" && byTax[0].n > 0 ? `<b>${byTax[0].k}</b> is the largest at ${cr(byTax[0].n)} (${(byTax[0].n / (t.net || 1) * 100).toFixed(0)}% of the net exposure).` : "",
      `The single biggest case is <b>${big.ref}</b> (${ENTITIES.find(e => e.id === big.entity).name}) at ${cr(exposureOf(big))}, now at ${big.stage.toLowerCase()}.`,
      bare.length ? `<b>${bare.length}</b> ${bare.length === 1 ? "case" : "cases"} above ₹ 1 Cr (${cr(sum2(bare))}) carry no provision – review them with the auditors.` : "",
      upper.length ? `${upper.length} cases (${cr(sum2(upper))} net) are at the Tribunal or High Court, where outcomes take longest.` : "",
    ];
    AI.fill(root, parts.filter(Boolean).join(" "), AI.gauge("Provision + deposit cover", cover.toFixed(0) + "%", AI.tone(cover, 70, 40), cover, `Net exposure ${cr(t.net)} on ${cr(t.liability)}`));
  }
  const sum2 = list => list.reduce((s, x) => s + exposureOf(x), 0);


  // ---------- summary table (Table view): the waterfall steps ----------
  function renderSum() {
    const tb = root && root.querySelector(".gf-sum"); if (!tb) return;
    const rows = data(), t = totals(rows), pc = v => t.liability ? (v / t.liability * 100).toFixed(0) + "%" : "–";
    const line = (name, v, sign, extra) => `<tr><td><b>${name}</b></td><td>${sign}${cr(v)}</td><td>${pc(v)}</td><td>${extra}</td></tr>`;
    tb.innerHTML = `<thead><tr><th>Step</th><th>Amount</th><th>% of liability</th><th>Note</th></tr></thead><tbody>
      ${line("Existing liability", t.liability, "", `${rows.length} open ${word()}cases`)}
      ${line("Provision", t.provision, "− ", `${rows.filter(x => x.provision > 0).length} cases provided for`)}
      ${line("Deposit", t.deposit, "− ", `${rows.filter(x => x.deposit > 0).length} cases with a deposit`)}
      ${line("Net exposure", t.net, "", `${rows.filter(x => exposureOf(x) > 0).length} cases with exposure left`)}</tbody>`;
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
    root = el; Object.assign(state, { tax: "All", stage: "All", grp: null, limit: TOP, animate: true });
    el.innerHTML = `
      <div class="controls">
        ${window.KTDH_VIEW ? KTDH_VIEW.control : ""}
        <div class="control"><span class="control-label">Tax type</span>
          <select class="ctl-select gf-form"><option value="All">All tax types</option><option>Direct tax</option><option>Indirect tax</option></select></div>
        <span class="hint">Open litigation · net exposure = liability (tax + interest + penalty) − provision − deposit</span>
        <div class="legend-buckets"><span><i style="background:#d64545"></i>Overall litigation exposure</span><span><i style="background:#00338D"></i>Total litigation amount</span><span><i style="background:#2e9e5b"></i>Provisions created and pre-deposits</span></div>
      </div>
      <div class="kpi-grid gf-cards lit-cards"></div>
      <div class="panel"><div class="panel-head"><h2>Litigation Exposure Waterfall (₹ Cr)</h2><span class="hint">Total litigation amount + provisions created + pre-deposits = overall litigation exposure</span></div>
        <div class="recon-chart gf-chart"></div>${window.KTDH_VIEW ? KTDH_VIEW.wrap : ""}</div>
      ${window.KTDH_AI ? KTDH_AI.html : ""}
      <div class="panel"><div class="panel-head"><h2>Open Cases</h2><span class="hint gf-scope"></span></div>
        <div class="txn-status-summary gf-status"></div>
        <div class="table-scroll"><table class="table gf-table"></table></div>
        <div class="gf-more"></div></div>`;
    el.querySelector(".gf-form").addEventListener("change", e => { Object.assign(state, { tax: e.target.value, stage: "All", limit: TOP, animate: true }); render(); });
    el.addEventListener("click", e => {
      const mo = e.target.closest(".gf-more [data-more]");
      if (mo) { const v = mo.dataset.more; state.limit = v === "all" ? Infinity : v === "top" ? TOP : state.limit + STEP; renderTable(); return; }
      const st = e.target.closest(".gf-status [data-status]");
      if (st) { state.stage = st.dataset.status; state.limit = TOP; renderTable(); }
    });
    el.addEventListener("kgroup", e => { state.grp = e.detail; state.limit = TOP; state.stage = "All"; renderTable(); });
    render();
  }

  window.KTDH_DETAILS = window.KTDH_DETAILS || {};
  KTDH_DETAILS[CARD] = { render: mount };
  $("entityFilter")?.addEventListener("change", () => { renderCard(); state.animate = true; render(); });
  renderCard();
})();
