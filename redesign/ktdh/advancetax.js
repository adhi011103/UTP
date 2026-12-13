// =====================================================================
// KTDH – Advance Tax Payments (Installments)
// Four instalments a year per entity, under Sec 211 (cumulative share of estimated tax):
//   15 Jun – 15% · 15 Sep – 45% · 15 Dec – 75% · 15 Mar – 100%
// Cards: completed, due and pending instalments, compliance CY and PY.
// Chart: area chart for the current year (View by: Monthly / Quarterly): cumulative tax paid, then the upcoming requirement.
// Table: one row per entity and instalment, worst status first, top 10 + show more, status filter.
// Compliance % = instalments paid in full by the due date ÷ instalments due.
// Follows the topbar Entities filter. Sample data is generated (seeded).
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const CARD = "complianceCard5";
  const AS_OF = new Date(2026, 11, 4);                       // today: 04 Dec 2026
  const ENTITIES = [{ id: "E1", name: "Entity 1", tax: 12 }, { id: "E2", name: "Entity 2", tax: 6 }, { id: "E3", name: "Entity 3", tax: 3 }];  // estimated tax, ₹ Cr
  const INST = [{ q: "Q1", mo: 5, share: 0.15 }, { q: "Q2", mo: 8, share: 0.30 }, { q: "Q3", mo: 11, share: 0.30 }, { q: "Q4", mo: 2, share: 0.25 }];
  const YEARS = { CY: { label: "CY FY 2026-27", start: 2026, color: "#005EB8" }, PY: { label: "PY FY 2025-26", start: 2025, color: "#9db8ee" } };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const CUM = ["15%", "45%", "75%", "100%"];
  const DAY = 86400000, TOP = 10, STEP = 5;
  const STATUSES = [["All", "f-all"], ["Not paid", "f-open"], ["Short paid", "f-open"], ["Paid late", "f-pending"], ["Not yet due", "f-notdue"], ["Paid on time", "f-reconciled"]];
  const fmt = d => d ? `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "–";
  const cr = v => `₹ ${v.toFixed(2)} Cr`;

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // rows: {year, entity, qi, due, amount (₹ Cr due), paid (₹ Cr), paidOn (Date|null)}
  function buildSample() {
    const r = rng(19), out = [];
    Object.entries(YEARS).forEach(([yk, y]) => ENTITIES.forEach((e, ei) => {
      const habit = yk === "CY" ? [0.9, 0.75, 0.85][ei] : [0.75, 0.6, 0.7][ei];
      const tax = e.tax * (yk === "PY" ? 0.88 : 1);
      INST.forEach((it, qi) => {
        const due = new Date(qi === 3 ? y.start + 1 : y.start, it.mo, 15), amount = tax * it.share;
        if (due > AS_OF) { out.push({ year: yk, entity: e.id, qi, due, amount, paid: 0, paidOn: null }); return; }
        const u = r();
        let paid = amount, paidOn = new Date(due - Math.floor(r() * 5) * DAY);
        if (u >= habit) {
          const v = r();
          if (v < 0.5) paidOn = new Date(+due + (2 + Math.floor(r() * 25)) * DAY);                 // late
          else if (v < 0.85) paid = amount * (0.7 + r() * 0.25);                                     // short
          else if (yk === "CY") { paid = 0; paidOn = null; }                                         // not paid yet
          else paidOn = new Date(+due + 40 * DAY);
        }
        out.push({ year: yk, entity: e.id, qi, due, amount, paid, paidOn });
      });
    }));
    return out;
  }
  const ALL = buildSample();

  const state = { view: "quarter", sel: null, status: "All", limit: TOP, animate: true };
  const entityFilter = () => ($("entityFilter") || {}).value || "all";
  const data = () => ALL.filter(x => entityFilter() === "all" || x.entity === entityFilter());
  const isDue = x => x.due <= AS_OF;
  const full = x => x.paid >= x.amount - 1e-9;
  const statusOf = x => !isDue(x) ? "Not yet due" : !x.paidOn ? "Not paid" : !full(x) ? "Short paid" : x.paidOn > x.due ? "Paid late" : "Paid on time";
  const compliance = rows => { const d = rows.filter(isDue); return d.length ? d.filter(x => statusOf(x) === "Paid on time").length / d.length * 100 : null; };
  const completion = rows => { const d = rows.filter(isDue), a = d.reduce((s, x) => s + x.amount, 0); return a ? d.reduce((s, x) => s + Math.min(x.paid, x.amount), 0) / a * 100 : null; };
  const tone = v => v == null ? "" : v >= 95 ? "ok" : v >= 80 ? "warn" : "bad";

  // ---------- overview card: completed of total instalments (CY) ----------
  function renderCard() {
    const card = $(CARD); if (!card) return;
    const cy = data().filter(x => x.year === "CY"), done = cy.filter(x => isDue(x) && x.paidOn && full(x)).length;
    card.querySelector(".kpi-value").innerHTML = `${done}/${cy.length} <span class="kpi-unit">instalments completed</span>`;
    const c = compliance(cy);
    (window.KPI_STATUS = window.KPI_STATUS || {})[CARD] = c == null ? "ok" : c >= 85 ? "ok" : c >= 75 ? "warn" : "bad";   // section status on the Overview
    card.querySelector(".kpi-sub").textContent = `FY 2026-27 · ${cy.filter(isDue).length} due so far · ${c == null ? "–" : c.toFixed(0) + "%"} on time`;
    if (window.KTDH_MINI) {                                                   // cumulative by instalment: required and paid
      const upto = qi => cy.filter(x => x.qi <= qi);
      const required = INST.map((it, qi) => upto(qi).reduce((s, x) => s + x.amount, 0));
      const paid = INST.map((it, qi) => cy.some(x => x.qi === qi && isDue(x)) ? upto(qi).reduce((s, x) => s + (x.paidOn ? x.paid : 0), 0) : null);
      // paid is red while it is short of the requirement, green when paid in full
      const short = qi => paid[qi] != null && required[qi] - paid[qi] > 0.005, now = paid.reduce((last, v, qi) => v == null ? last : qi, -1);
      const paidColor = now >= 0 && short(now) ? "#d64545" : "#2e9e5b", paidLabel = paidColor === "#d64545" ? "Paid (short)" : "Paid in full";
      KTDH_MINI.lines(card, [{ name: "Required", c: "#005EB8", vals: required }, { name: paidLabel, c: paidColor, vals: paid, dots: paid.map((_, qi) => short(qi) ? "#d64545" : "#2e9e5b") }],
        { labels: INST.map((it, qi) => `${it.q} · 15 ${MONTHS[it.mo]}${paid[qi] == null ? " (not yet due)" : ""}`), fmt: cr, legend: [{ c: "#005EB8", l: "Required" }, { c: paidColor, l: paidLabel }] });
    }
  }

  // ---------- summary cards (follow the entity filter and the selected quarter) ----------
  function renderCards(el) {
    const rows = data().filter(x => state.sel === null || x.qi === state.sel);
    const cy = rows.filter(x => x.year === "CY"), cyDue = cy.filter(isDue);
    const qs = new Set(cyDue.map(x => x.qi)), py = rows.filter(x => x.year === "PY" && (state.sel !== null || qs.has(x.qi)));
    const done = cyDue.filter(x => x.paidOn && full(x)).length, pending = cyDue.length - done;
    const c = compliance(cy), p = compliance(py);
    const scope = state.sel === null ? "FY 2026-27 to date" : `${INST[state.sel].q} instalment (${CUM[state.sel]})`;
    el.innerHTML = [
      ["CY compliance %", c == null ? "–" : `${c.toFixed(1)}%`, "Paid in full by the due date", tone(c)],
      ["PY compliance %", p == null ? "–" : `${p.toFixed(1)}%`, `FY 2025-26 · same ${state.sel === null ? "instalments" : "instalment"}`, tone(p)],
      ["Completed instalments", done, `Paid in full · ${scope}`, done === cyDue.length ? "ok" : ""],
      ["Due instalments", cyDue.length, `Of ${cy.length} for the year · ${cr(cyDue.reduce((s, x) => s + x.amount, 0))} due`, ""],
      ["Pending instalments", pending, pending ? `${cyDue.filter(x => !x.paidOn).length} not paid · ${cyDue.filter(x => x.paidOn && !full(x)).length} short paid` : "Nothing pending", pending ? "bad" : "ok"],
    ].map(([l, v, sub, t]) => `<div class="kpi${t ? " comp-" + t : ""}"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${sub}</p></div>`).join("");
  }

  // ---------- milestone chart: one track per year, April to March ----------
  // Quarterly view: the four instalments. Monthly view: all twelve months (late payments show in the month they were made).
  const esc = t => t.replace(/"/g, "&quot;");
  const line = (c, l, v) => `<span><i style="background:${c}"></i>${l} <b>${v}</b></span>`;
  function milestone(rows, yk, qi) {
    const r = rows.filter(x => x.year === yk && x.qi === qi), due = r[0] && isDue(r[0]);
    const amount = r.reduce((s, x) => s + x.amount, 0), paid = r.reduce((s, x) => s + (x.paidOn ? x.paid : 0), 0);
    const done = due && r.every(x => x.paidOn && full(x)), late = done && r.some(x => x.paidOn > x.due);
    const kind = !due ? "wait" : done ? "done" : "miss", text = !due ? "Not yet due" : done ? "Completed" : "Not completed";
    const tip = `<em>${INST[qi].q} instalment · ${fmt(r[0].due)} · ${YEARS[yk].label}</em>` + (due
      ? line("#2e9e5b", "Amount paid", cr(paid)) + line("#9db8ee", "Amount due", cr(amount)) + (amount - paid > 0.005 ? line("#d64545", "Shortfall", cr(amount - paid)) : "") + (late ? line("#e9a800", "", "Part paid after the due date") : "")
      : line("#9db8ee", "Amount due", cr(amount)));
    return { kind, text, tip, qi };
  }
  // area chart (same look as Income Tax filing): cumulative tax paid at each period end; upcoming periods show the required amount, dashed
  function renderChart(el) {
    const cy = data().filter(x => x.year === "CY"), monthly = state.view === "month";
    const sum = (list, f) => list.reduce((s, x) => s + f(x), 0), start = YEARS.CY.start;
    const pts = Array.from({ length: monthly ? 12 : 4 }, (_, i) => {
      const len = monthly ? 1 : 3, from = new Date(start, 3 + i * len, 1), end = new Date(start, 3 + (i + 1) * len, 0);
      const cut = end < AS_OF ? end : AS_OF, open = end > AS_OF;                 // open = period not finished yet
      const required = sum(cy.filter(x => x.due <= end), x => x.amount);
      const due = sum(cy.filter(x => x.due <= cut), x => x.amount);
      const paid = from > AS_OF ? null : sum(cy.filter(x => x.paidOn && x.paidOn <= cut), x => x.paid);
      const short = paid == null ? 0 : Math.max(sum(cy.filter(x => x.due <= cut), x => x.amount - Math.min(x.paidOn && x.paidOn <= cut ? x.paid : 0, x.amount)), 0);
      const qi = monthly ? INST.findIndex(it => it.mo === from.getMonth()) : i;
      return { label: monthly ? MONTHS[from.getMonth()] : `${INST[i].q} · 15 ${MONTHS[INST[i].mo]}`, required, due, paid, short, open, qi };
    });
    const W = 760, H = 300, Lm = 52, R = 16, T = 26, B = 40, gw = (W - Lm - R) / pts.length;
    const max = Math.max(...pts.map(p => p.required), 0.1) * 1.08, step = [0.5, 1, 2, 5, 10].find(n => max / n <= 5) || 20, top = Math.ceil(max / step) * step;
    const y = v => T + (H - T - B) * (1 - v / top), cx = i => Lm + gw * i + gw / 2;
    const val = p => p.open ? p.required : p.paid, colorOf = p => p.open ? "#8a97ad" : p.short > 0.005 ? "#d64545" : "#2e9e5b";
    const at = pts.map((p, i) => [cx(i), y(val(p))]), done = pts.filter(p => !p.open).length;
    const join = list => list.map(p => p.join(",")).join(" ");
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg gf-trend" role="img">
      <defs><linearGradient id="atArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#005EB8" stop-opacity=".32"/><stop offset="1" stop-color="#8a2be2" stop-opacity=".03"/></linearGradient></defs>`;
    for (let v = 0; v <= top + 1e-9; v += step) s += `<line x1="${Lm}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${Lm - 8}" y="${y(v) + 4}" class="ytick">${v}</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">Cumulative (₹ Cr)</text>`;
    if (done > 1) {
      const solid = at.slice(0, done);
      s += `<polygon points="${solid[0][0]},${y(0)} ${join(solid)} ${solid[done - 1][0]},${y(0)}" fill="url(#atArea)"/>
        <polyline points="${join(solid)}" fill="none" stroke="#005EB8" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
    if (done < pts.length) s += `<polyline points="${join(at.slice(Math.max(done - 1, 0)))}" fill="none" stroke="#8a97ad" stroke-width="2" stroke-dasharray="6 5"/>`;
    pts.forEach((p, i) => {
      const v = val(p), c = colorOf(p), sel = p.qi >= 0 && state.sel === p.qi;
      const group = p.qi < 0 ? "" : ` class="at-q ktdh-grp${sel ? " sel" : ""}" data-b="${p.qi}"`;
      const tip = `<em>${p.label}${p.open ? " · upcoming" : ""}</em>` + line("#005EB8", "Required by period end", cr(p.required))
        + (p.paid == null ? "" : line("#2e9e5b", "Paid so far", cr(p.paid))) + (p.short > 0.005 ? line("#d64545", "Shortfall", cr(p.short)) : "");
      s += `<g${group}><rect x="${cx(i) - gw / 2 + 1}" y="${T - 20}" width="${gw - 2}" height="${H - T - B + 20}" class="gf-band mini-hit" data-tip="${esc(tip)}"/>
        <circle cx="${cx(i)}" cy="${y(v)}" r="5.5" fill="${p.open ? "#fff" : c}" stroke="${p.open ? c : "#fff"}" stroke-width="2"/>
        <text x="${cx(i)}" y="${y(v) - 11}" class="gf-pt" fill="${c}">${v.toFixed(2)}</text></g>
        <text x="${cx(i)}" y="${H - B + 18}" class="xtick${sel ? " sel" : ""}">${p.label}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.remove("animate");
  }

  // ---------- table ----------
  function tableRows() {
    const order = { "Not paid": 0, "Short paid": 1, "Paid late": 2, "Paid on time": 3, "Not yet due": 4 };
    return data().filter(x => state.sel === null || x.qi === state.sel)
      .filter(x => x.year === "CY")
      .map(x => ({ ...x, status: statusOf(x), entityName: ENTITIES.find(e => e.id === x.entity).name }))
      .sort((a, c) => order[a.status] - order[c.status] || (a.year === c.year ? 0 : a.year === "CY" ? -1 : 1) || c.qi - a.qi || a.entityName.localeCompare(c.entityName));
  }
  const badge = st => ({ "Paid on time": "s-reconciled", "Paid late": "s-pending", "Short paid": "s-open", "Not paid": "s-open", "Not yet due": "s-notdue" })[st];
  let root = null;
  // Group Tax Head: same structure as the filing compliance tables – Status | No. of filings | Value (instalment amounts due)
  function renderStatusTable(all) {
    const order = ["Not paid", "Short paid", "Paid late", "Not yet due", "Paid on time"];
    const rows = order.map(st => [st, all.filter(x => x.status === st)]).filter(([, r]) => r.length);
    const value = r => cr(r.reduce((t, x) => t + x.amount, 0)), table = root.querySelector(".gf-table");
    root.querySelector(".gf-status").innerHTML = ""; root.querySelector(".gf-more").innerHTML = "";
    table.classList.remove("lit-table"); table.classList.add("status-only");
    table.innerHTML = `<thead><tr><th>Status</th><th>No. of filings</th><th>Value</th></tr></thead>
      <tbody>${rows.map(([st, r]) => `<tr><td><span class="status ${badge(st)}">${st}</span></td><td>${r.length}</td><td>${value(r)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td><b>Total</b></td><td><b>${all.length}</b></td><td><b>${value(all)}</b></td></tr></tfoot>`;
  }
  function renderTable() {
    const all = tableRows();
    if (window.KTDH_STATUS_TABLE) return renderStatusTable(all);
    if (state.status !== "All" && !all.some(x => x.status === state.status)) state.status = "All";
    const matching = all.filter(x => state.status === "All" || x.status === state.status), rows = matching.slice(0, state.limit);
    root.querySelector(".gf-status").innerHTML = STATUSES.filter(([st]) => st === "All" || all.some(x => x.status === st))
      .map(([st, cls]) => `<button class="status-filter ${cls}${state.status === st ? " on" : ""}" data-status="${st}">${st} <b>${st === "All" ? all.length : all.filter(x => x.status === st).length}</b></button>`).join("");
    // same columns as the filing compliance tables, plus the amounts due and paid (sample owner, review and remarks)
    const PLACE = { E1: ["Maharashtra", "Preparer 1"], E2: ["Karnataka", "Preparer 2"], E3: ["Delhi", "Preparer 3"] };
    const review = { "Not yet due": ["Not started", "–"], "Not paid": ["Pending review", "Payment overdue – pay with interest"], "Short paid": ["Pending review", "Pay the shortfall – interest u/s 234C applies"],
      "Paid late": ["Reviewed", "Paid after the due date – check interest"], "Paid on time": ["Reviewed", "Paid and verified"] };
    const table = root.querySelector(".gf-table");
    table.classList.add("lit-table");
    table.innerHTML = `<thead><tr><th>Tax type</th><th>Type of law</th><th>Period</th><th>Due date</th><th>Description</th><th>State</th><th>Completion date</th><th>Status</th><th>Responsible person</th><th>Reviewed status</th><th>Reviewer remarks</th><th>Amount due</th><th>Amount paid</th></tr></thead><tbody>
      ${rows.map(x => `<tr title="${x.entityName}"><td>Direct Tax</td><td>Income Tax</td><td>${INST[x.qi].q} FY ${YEARS[x.year].start}-${String(YEARS[x.year].start + 1).slice(2)}</td>
        <td>${fmt(x.due)}</td><td>Advance tax payment</td><td>${PLACE[x.entity][0]}</td><td>${fmt(x.paidOn)}</td>
        <td><span class="status ${badge(x.status)}">${x.status}</span></td><td>${PLACE[x.entity][1]}</td><td>${review[x.status][0]}</td><td>${review[x.status][1]}</td>
        <td>${cr(x.amount)}</td><td>${x.paidOn ? cr(x.paid) : "–"}</td></tr>`).join("")
        || `<tr><td colspan="13" class="ktdh-empty">No instalments for this selection</td></tr>`}</tbody>`;
    const left = matching.length - rows.length;
    root.querySelector(".gf-more").innerHTML = !matching.length ? "" : `<span class="hint">Showing ${rows.length} of ${matching.length}</span>` +
      (left > 0 ? `<button class="btn-outline" data-more="${STEP}">Show more (+${Math.min(STEP, left)})</button><button class="btn-outline" data-more="all">Show all</button>`
        : matching.length > TOP ? `<button class="btn-outline" data-more="top">Show top ${TOP}</button>` : "");
  }


  // ---------- AI overview ----------
  function renderAi() {
    const AI = window.KTDH_AI; if (!AI || !root) return;
    const rows = data(), cy = rows.filter(x => x.year === "CY"), due = cy.filter(isDue);
    if (!due.length) { AI.fill(root, "No instalments are due yet.", ""); return; }
    const done = due.filter(x => x.paidOn && full(x)).length, c = compliance(cy);
    const py = compliance(rows.filter(x => x.year === "PY" && due.some(d => d.qi === x.qi)));
    const gap = x => Math.max(x.amount - (x.paidOn ? x.paid : 0), 0);
    const shortfall = due.reduce((s, x) => s + gap(x), 0), interest = due.reduce((s, x) => s + gap(x) * 0.01 * (x.qi === 3 ? 1 : 3), 0);
    const nextRow = cy.filter(x => !isDue(x)).sort((a, b) => a.due - b.due)[0];
    const nextAmt = nextRow ? cy.filter(x => +x.due === +nextRow.due).reduce((s, x) => s + x.amount, 0) : 0;
    const worst = ENTITIES.map(e => ({ n: e.name, g: due.filter(x => x.entity === e.id).reduce((s, x) => s + gap(x), 0) })).sort((a, b) => b.g - a.g)[0];
    const parts = [
      `<b>${done} of ${due.length}</b> instalments due so far are paid in full; <b>${c.toFixed(0)}%</b> were paid on time` + (py == null ? "." : ` against ${py.toFixed(0)}% last year.`),
      shortfall > 0.005 ? `Unpaid or short-paid tax stands at <b>${cr(shortfall)}</b>, so interest under Sec 234C is about <b>${cr(interest)}</b> and grows 1% a month until it is paid.` : "No shortfall is outstanding.",
      shortfall > 0.005 && worst.g > 0.005 && ENTITIES.length > 1 && entityFilter() === "all" ? `${worst.n} accounts for most of it (${cr(worst.g)}).` : "",
      nextRow ? `The next instalment falls on <b>${fmt(nextRow.due)}</b> – ${cr(nextAmt)} is due (${CUM[nextRow.qi]} of the year's tax)${shortfall > 0.005 ? `; paying the ${cr(shortfall)} shortfall with it stops further interest` : ""}.` : "All four instalments have fallen due.",
    ];
    AI.fill(root, parts.filter(Boolean).join(" "), AI.gauge("Interest exposure (234C)", cr(interest), interest > 0.005 ? "#d64545" : "#2e9e5b", c, `${c.toFixed(0)}% paid on time · ${cr(shortfall)} short`));
  }


  // ---------- summary table (Table view): one row per instalment ----------
  function renderSum() {
    const t = root && root.querySelector(".gf-sum"); if (!t) return;
    const rows = data();
    t.innerHTML = `<thead><tr><th>Instalment</th><th>Due date</th><th>Amount due</th><th>Amount paid</th><th>Completion</th><th>Paid on time</th></tr></thead><tbody>${INST.map((it, qi) => {
      const cy = rows.filter(x => x.year === "CY" && x.qi === qi), py = rows.filter(x => x.year === "PY" && x.qi === qi), due = cy.filter(isDue);
      const a = completion(cy), p = completion(py), c = compliance(cy), fmtP = v => v == null ? "–" : v.toFixed(0) + "%";
      return `<tr class="at-sum ktdh-grp${state.sel === qi ? " sel" : ""}" data-b="${qi}"><td><b>${it.q}</b> (${CUM[qi]})</td><td>${cy[0] ? fmt(cy[0].due) : "–"}</td>
        <td>${cr(cy.reduce((s, x) => s + x.amount, 0))}</td><td>${due.length ? cr(due.reduce((s, x) => s + x.paid, 0)) : "–"}</td><td>${due.length ? fmtP(a) : "Not yet due"}</td><td>${due.length ? fmtP(c) : "–"}</td></tr>`;
    }).join("")}</tbody>`;
  }

  function render() {
    if (!root || !root.isConnected) return;
    renderCards(root.querySelector(".gf-cards"));
    root.querySelectorAll(".gf-seg button").forEach(b => b.classList.toggle("on", b.dataset.v === state.view));
    renderChart(root.querySelector(".at-chart"));
    renderTable();
    const ent = entityFilter() === "all" ? "All entities" : ENTITIES.find(e => e.id === entityFilter()).name;
    root.querySelector(".gf-scope").innerHTML = state.sel === null
      ? `${ent} · all instalments · click a quarter to filter the table`
      : `${ent} · showing <b>${INST[state.sel].q}</b> <button class="btn-outline gf-clear">Show all</button>`;
    renderSum();
    if (window.KTDH_VIEW) KTDH_VIEW.apply(root);
    renderAi();
    state.animate = false;
  }
  function mount(el) {
    root = el; Object.assign(state, { sel: null, status: "All", limit: TOP, animate: true });
    const per = window.KTDH_PERIOD?.();                                       // topbar Period → that quarter
    if (per) state.sel = per.view === "quarter" ? per.index : Math.floor(per.index / 3);
    el.innerHTML = `
      <div class="controls">
        ${window.KTDH_VIEW ? KTDH_VIEW.control : ""}
        <div class="control"><span class="control-label">View by</span><div class="seg gf-seg"><button data-v="month">Monthly</button><button data-v="quarter">Quarterly</button></div></div>
        <div class="legend-buckets"><span><i style="background:#2e9e5b"></i>Paid in full</span><span><i style="background:#d64545"></i>Paid short</span><span><i style="background:#8a97ad"></i>Upcoming (required)</span></div>
      </div>
      <div class="kpi-grid gf-cards at-cards"></div>
      <div class="panel"><div class="panel-head"><h2>Cumulative Advance Tax Paid – FY 2026-27 (₹ Cr)</h2><span class="hint">Hover a period for required, paid and shortfall</span></div>
        <div class="at-chart"></div>${window.KTDH_VIEW ? KTDH_VIEW.wrap : ""}</div>
      ${window.KTDH_AI ? KTDH_AI.html : ""}
      <div class="panel"><div class="panel-head"><h2>${window.KTDH_STATUS_TABLE ? "Instalments by Status" : "Instalments by Entity"}</h2><span class="hint gf-scope"></span></div>
        <div class="txn-status-summary gf-status"></div>
        <div class="table-scroll"><table class="table gf-table"></table></div>
        <div class="gf-more"></div></div>`;
    el.addEventListener("click", e => {
      const st = e.target.closest(".gf-status [data-status]"), mo = e.target.closest(".gf-more [data-more]");
      if (mo) { const v = mo.dataset.more; state.limit = v === "all" ? Infinity : v === "top" ? TOP : state.limit + STEP; renderTable(); return; }
      if (st) { state.status = st.dataset.status; state.limit = TOP; renderTable(); return; }
      const vb = e.target.closest(".gf-seg button");
      if (vb) { state.view = vb.dataset.v; state.animate = true; render(); return; }
      if (e.target.closest(".gf-clear")) { state.sel = null; state.limit = TOP; render(); return; }
      const g = e.target.closest(".at-q, .at-sum"); if (!g) return;
      state.sel = state.sel === +g.dataset.b ? null : +g.dataset.b; state.limit = TOP; render();
    });
    render();
  }

  // for Upcoming Dues: unpaid or short-paid advance tax so far this year (₹ L), per GSTIN or "all"
  window.KPI = window.KPI || {};
  const GST_ENTITY = { "27AABCX1234F1Z5": "E1", "29AABCX1234F1Z1": "E2", "07AABCX1234F1Z9": "E3" };
  KPI.advance = g => ALL.filter(x => x.year === "CY" && isDue(x) && (g === "all" || x.entity === GST_ENTITY[g]))
    .reduce((s, x) => s + Math.max(x.amount - (x.paidOn ? x.paid : 0), 0), 0) * 100;

  window.KTDH_DETAILS = window.KTDH_DETAILS || {};
  KTDH_DETAILS[CARD] = { render: mount };
  $("entityFilter")?.addEventListener("change", () => { renderCard(); state.animate = true; render(); });
  renderCard();
})();
