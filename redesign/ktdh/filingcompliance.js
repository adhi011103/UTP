// =====================================================================
// KTDH – shared "Filing Compliance % (CY vs PY)" KPI
// Used by ktdh/gstfiling.js and ktdh/tdsfiling.js. Each calls KTDH_FilingCompliance(config).
//   - Summary cards: CY %, PY %, variance, total returns, on-time, delayed
//   - Grouped column chart (PY vs CY) by month or quarter; click a group to filter
//   - Table: one row per entity (and form) and period, worst status first, top 10 + show more
//   - Status filter buttons, optional form filter; follows the topbar Entities filter
// Compliance % = returns filed by their due date ÷ returns due.
// =====================================================================
window.KTDH_FilingCompliance = function (cfg) {
  const $ = id => document.getElementById(id);
  const AS_OF = new Date(2026, 11, 4);                       // today: 04 Dec 2026
  const ENTITIES = [{ id: "E1", name: "Entity 1" }, { id: "E2", name: "Entity 2" }, { id: "E3", name: "Entity 3" }];
  const YEARS = { CY: { label: cfg.yearLabels?.CY || "CY FY 2026-27", start: 2026, color: "#005EB8" }, PY: { label: cfg.yearLabels?.PY || "PY FY 2025-26", start: 2025, color: "#9db8ee" } };
  // year-wise mode (annual returns): one column per year; YEAR_KEYS oldest → current
  const YEARLY = !!cfg.yearly;
  if (YEARLY) cfg.yearly.forEach(y => { if (!YEARS[y.key]) YEARS[y.key] = { label: y.label, start: y.start }; else YEARS[y.key].label = y.label; });
  // grouped-by-form mode (annual returns compared CY vs PY): one column group per return type
  const GROUP = cfg.groupBy === "form", FORMS = GROUP ? cfg.form.options.map(o => o.value) : [];
  const YEAR_KEYS = YEARLY ? cfg.yearly.map(y => y.key) : ["PY", "CY"];
  const yearLabel = k => YEARLY ? cfg.yearly.find(y => y.key === k).label : YEARS[k].label;
  const CY_TEXT = cfg.cyText || "FY 2026-27 to date", PY_TEXT = cfg.pyText || "FY 2025-26";
  const MON = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAY = 86400000, TOP = 10, STEP = 5;
  const STATUSES = [["All", "f-all"], ["Not filed", "f-open"], ["Filed late", "f-pending"], ["Partly due", "f-pending"], ["Not yet due", "f-notdue"], ["Filed on time", "f-reconciled"]];
  const COLS = {
    entity: ["Entity", x => x.entity], period: ["Period", x => x.period], form: [cfg.form?.column || "Form", x => x.form],
    due: ["Due date", x => fmt(x.due)], completed: ["Completion date", x => fmt(x.completed)],
    status: ["Status", x => `<span class="status ${badge(x.status)}">${x.status}</span>`],
    pct: ["Compliance %", x => x.pct == null ? "–" : x.pct.toFixed(0) + "%"],
    ay: ["Assessment year", x => YEARLY ? yearLabel(x.yk) : cfg.ay?.[x.yk] || ""],
  };
  // table columns, the same for the GST, TDS, Income Tax and TP filing KPIs (sample details below)
  const LAW = { complianceCard1: "GST", complianceCard2: "TDS", complianceCard3: "Income Tax", complianceCard4: "TP" }[cfg.card] || "–";
  const STATE = { E1: "Maharashtra", E2: "Karnataka", E3: "Delhi" };
  const OWNER = { E1: "Preparer 1", E2: "Preparer 2", E3: "Preparer 3" };
  const review = x => x.status === "Not yet due" ? ["Not started", "–"] : x.status === "Not filed" ? ["Pending review", "Filing overdue – follow up"]
    : x.status === "Filed late" ? ["Reviewed", "Filed after the due date – check late fee and interest"] : x.status === "Partly due" ? ["Pending review", "Remaining returns not yet due"] : ["Reviewed", "Filed and verified"];
  const TABLE = [
    ["Tax type", () => LAW === "GST" ? "Indirect Tax" : "Direct Tax"],
    ["Type of law", () => LAW],
    ["Period", x => x.period],
    ["Due date", x => fmt(x.due)],
    ["Description", x => x.form ? (cfg.form?.options.find(o => o.value === x.form)?.label || x.form) : ({ GST: "Monthly GST returns (GSTR-1 and GSTR-3B)", "Income Tax": "Annual income tax return (ITR)" }[LAW] || LAW + " filing")],
    ["State", x => STATE[x.entityId]],
    ["Completion date", x => fmt(x.completed)],
    ["Status", x => `<span class="status ${badge(x.status)}">${x.status}</span>`],
    ["Responsible person", x => OWNER[x.entityId]],
    ["Reviewed status", x => review(x)[0]],
    ["Reviewer remarks", x => review(x)[1]],
  ];

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const fmt = d => d ? `${String(d.getDate()).padStart(2, "0")} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` : "–";
  const calMonth = (fyStart, m) => ({ y: m < 9 ? fyStart : fyStart + 1, mo: (m + 3) % 12 });     // m: 0 = Apr

  // when a return due on `due` was filed, given the chance of filing on time
  function filingDate(r, yk, due, onTimeChance) {
    if (due > AS_OF) return null;
    const u = r(), recent = (AS_OF - due) / DAY < 45;
    let filed;
    if (yk === "CY" && recent && u > 0.93) filed = null;                                   // still not filed
    else if (u < onTimeChance) filed = new Date(due - Math.floor(r() * 4) * DAY);         // on or before the due date
    else filed = new Date(+due + (1 + Math.floor(r() * 18)) * DAY);                       // late
    return filed && filed > AS_OF ? null : filed;
  }
  // records: {year, entity, m (0 = Apr; bucket month), start (period start), due, filed, form?}
  const ALL = cfg.build({ rng: rng(cfg.seed), YEARS, ENTITIES, calMonth, filingDate });

  const state = { view: cfg.quarterOnly ? "quarter" : cfg.defaultView || "month", sel: null, status: "All", form: "All", limit: TOP, animate: true };
  const entityFilter = () => ($("entityFilter") || {}).value || "all";
  const data = () => ALL.filter(x => (entityFilter() === "all" || x.entity === entityFilter()) && (state.form === "All" || x.form === state.form));
  const isDue = x => x.due <= AS_OF;
  const onTime = x => x.filed && x.filed <= x.due;
  const pct = rows => { const due = rows.filter(isDue); return due.length ? due.filter(onTime).length / due.length * 100 : null; };
  const bucketOf = m => state.view === "month" ? m : Math.floor(m / 3);
  const bucketRec = x => YEARLY ? YEAR_KEYS.indexOf(x.year) : GROUP ? FORMS.indexOf(x.form) : bucketOf(x.m);       // column a record belongs to
  const bucketLabels = () => YEARLY ? YEAR_KEYS.map(yearLabel) : GROUP ? FORMS : state.view === "month" ? MON : ["Q1 (Apr–Jun)", "Q2 (Jul–Sep)", "Q3 (Oct–Dec)", "Q4 (Jan–Mar)"];
  const periodLabel = (yk, b) => {
    if (GROUP) return `${YEARS[yk].label} · ${FORMS[b]}`;
    if (state.view === "month") { const { y, mo } = calMonth(YEARS[yk].start, b); return `${MONTH_NAMES[mo]} ${y}`; }
    return `Q${b + 1} FY ${YEARS[yk].start}-${String(YEARS[yk].start + 1).slice(2)}`;
  };
  const badge = st => ({ "Filed on time": "s-reconciled", "Filed late": "s-pending", "Not filed": "s-open", "Partly due": "s-pending", "Not yet due": "s-notdue" })[st];

  // ---------- overview card: CY to date vs PY for the same periods ----------
  function renderCard() {
    const card = $(cfg.card); if (!card) return;
    const rows = ALL.filter(x => entityFilter() === "all" || x.entity === entityFilter());
    const cyDue = rows.filter(x => x.year === "CY" && isDue(x)), ms = new Set(cyDue.map(x => x.m));
    const cy = pct(cyDue), py = pct(rows.filter(x => x.year === "PY" && ms.has(x.m)));
    (window.KPI_STATUS = window.KPI_STATUS || {})[cfg.card] = cy == null ? "ok" : cy >= 85 ? "ok" : cy >= 75 ? "warn" : "bad";   // section status on the Overview
    const val = (v, tag) => `<span class="cypy-item">${v == null ? "–" : v.toFixed(1) + "%"} <span class="kpi-unit">${tag}</span></span>`;
    card.querySelector(".kpi-value").classList.add("cypy");              // CY and PY side by side, not bold
    card.querySelector(".kpi-value").innerHTML = val(cy, "CY") + val(py, "PY");
    const diff = cy != null && py != null ? cy - py : null;
    card.querySelector(".kpi-sub").innerHTML = py == null ? "No previous-year data" : diff == null ? "" :
      `<b class="${diff >= 0 ? "ktdh-up" : "ktdh-down"}">${diff >= 0 ? "▲" : "▼"} ${Math.abs(diff).toFixed(1)} pts</b> · same ${ms.size} ${cfg.periodWord}`;
    if (window.KTDH_MINI) {                                          // preview of the chart as trend lines: CY green, PY red (one line across the years for year-wise KPIs)
      const GREEN = "#2e9e5b", RED = "#d64545";
      if (YEARLY) {
        const vals = YEAR_KEYS.map(k => pct(rows.filter(x => x.year === k))), last = YEAR_KEYS.length - 1;
        KTDH_MINI.lines(card, [{ name: "", vals, c: "#9db8ee", dots: YEAR_KEYS.map((k, i) => i === last ? GREEN : i === last - 1 ? RED : "#9db8ee") }],
          { labels: YEAR_KEYS.map(k => yearLabel(k)), legend: [{ c: GREEN, l: "CY" }, { c: RED, l: "PY" }, { c: "#9db8ee", l: "Earlier" }] });
      } else {
        const labels = GROUP ? FORMS : ["Q1 (Apr–Jun)", "Q2 (Jul–Sep)", "Q3 (Oct–Dec)", "Q4 (Jan–Mar)"];
        const at = x => GROUP ? FORMS.indexOf(x.form) : Math.floor(x.m / 3);                  // by return type, otherwise by quarter
        const line = k => labels.map((_, b) => pct(rows.filter(x => x.year === k && at(x) === b)));
        const col = cfg.trend ? trendColors() : { CY: GREEN, PY: RED };                 // same colours as the main trend chart
        KTDH_MINI.lines(card, [{ name: "CY", vals: line("CY"), c: col.CY }, { name: "PY", vals: line("PY"), c: col.PY }],
          { labels, legend: [{ c: col.CY, l: "CY" }, { c: col.PY, l: "PY" }] });
      }
    }
  }

  // ---------- summary cards (follow the filters and the selected column group) ----------
  function renderCards(el) {
    if (YEARLY) return renderCardsYearly(el);
    const rows = data();
    const inSel = x => state.sel === null || bucketRec(x) === state.sel;
    const cyRows = rows.filter(x => x.year === "CY" && isDue(x) && inSel(x));
    const ms = new Set(cyRows.map(x => x.m));
    const pyRows = rows.filter(x => x.year === "PY" && isDue(x) && inSel(x) && (state.sel !== null || ms.has(x.m)));
    const cy = pct(cyRows), py = pct(pyRows), diff = cy != null && py != null ? cy - py : null;
    const onT = cyRows.filter(onTime).length, late = cyRows.filter(x => x.filed && !onTime(x)).length, nf = cyRows.filter(x => !x.filed).length;
    const scope = state.sel === null ? `${CY_TEXT} (${ms.size} ${cfg.periodWord})` : bucketLabels()[state.sel];
    const tone = v => v == null ? "" : v >= 95 ? "ok" : v >= 80 ? "warn" : "bad";
    el.innerHTML = [
      ["CY compliance %", cy == null ? "–" : `${cy.toFixed(1)}%`, scope, tone(cy)],
      ["PY compliance %", py == null ? "–" : `${py.toFixed(1)}%`, state.sel === null ? `${PY_TEXT} · same ${cfg.periodWord}` : `${PY_TEXT} · same period`, tone(py)],
      ["Variance", diff == null ? "–" : `${diff >= 0 ? "▲ +" : "▼ "}${diff.toFixed(1)} pts`, "CY vs PY compliance %", diff == null ? "" : diff >= 0 ? "ok" : "bad"],
      [cfg.totalLabel, cyRows.length, cfg.totalSub, ""],
      ["On-time filings", onT, `${cyRows.length ? (onT / cyRows.length * 100).toFixed(1) : 0}% of ${cfg.dueWord || "returns"} due`, "ok"],
      ["Delayed filings", late + nf, `${late} filed late · ${nf} not filed`, late + nf ? "bad" : "ok"],
    ].map(([l, v, sub, t]) => `<div class="kpi${t ? " comp-" + t : ""}"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${sub}</p></div>`).join("");
  }

  function renderCardsYearly(el) {
    const rows = data(), i = state.sel === null ? YEAR_KEYS.length - 1 : state.sel;
    const cur = YEAR_KEYS[i], prev = YEAR_KEYS[i - 1];
    const curRows = rows.filter(x => x.year === cur && isDue(x)), prevRows = prev ? rows.filter(x => x.year === prev && isDue(x)) : [];
    const a = pct(curRows), b = prevRows.length ? pct(prevRows) : null, diff = a != null && b != null ? a - b : null;
    const onT = curRows.filter(onTime).length, late = curRows.filter(x => x.filed && !onTime(x)).length, nf = curRows.filter(x => !x.filed).length;
    const tone = v => v == null ? "" : v >= 95 ? "ok" : v >= 80 ? "warn" : "bad";
    const isCY = cur === "CY";
    el.innerHTML = [
      [isCY ? "CY compliance %" : "Compliance %", a == null ? "–" : `${a.toFixed(1)}%`, yearLabel(cur), tone(a)],
      [isCY ? "PY compliance %" : "Previous year %", b == null ? "–" : `${b.toFixed(1)}%`, prev ? yearLabel(prev) : "No earlier year", tone(b)],
      ["Variance", diff == null ? "–" : `${diff >= 0 ? "▲ +" : "▼ "}${diff.toFixed(1)} pts`, `${yearLabel(cur)} vs ${prev ? yearLabel(prev) : "–"}`, diff == null ? "" : diff >= 0 ? "ok" : "bad"],
      [cfg.totalLabel, curRows.length, `${yearLabel(cur)} · ${cfg.totalSub}`, ""],
      ["On-time filings", onT, `${curRows.length ? (onT / curRows.length * 100).toFixed(1) : 0}% of returns due`, "ok"],
      ["Delayed filings", late + nf, `${late} filed late · ${nf} not filed`, late + nf ? "bad" : "ok"],
    ].map(([l, v, sub, t]) => `<div class="kpi${t ? " comp-" + t : ""}"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${sub}</p></div>`).join("");
  }

  // ---------- trend chart (cfg.trend): CY and PY lines; the year doing worse over the same periods is red, the other green ----------
  function trendColors() {
    const rows = data(), cy = rows.filter(x => x.year === "CY" && isDue(x)), ms = new Set(cy.map(x => x.m));
    const a = pct(cy), b = pct(rows.filter(x => x.year === "PY" && ms.has(x.m)));
    const cyWorse = a != null && b != null && a < b;
    return { CY: cyWorse ? "#d64545" : "#2e9e5b", PY: cyWorse ? "#2e9e5b" : "#d64545" };
  }
  // Business-graph style: PY and CY columns with an arrow riding over the CY columns.
  // A CY column is green when it matches or beats last year in that period, red when it is behind.
  function renderChartTrend(el) {
    const rows = data(), labels = bucketLabels(), col = trendColors();
    const val = (yk, b) => pct(rows.filter(x => x.year === yk && bucketRec(x) === b));
    const W = 760, H = 320, L = 50, R = 24, B = 40, T = 48;
    const y = v => T + (H - T - B) * (1 - v / 100), gw = (W - L - R) / labels.length, bw = Math.min(state.view === "month" ? 22 : 54, gw * 0.4);
    const cx = i => L + gw * i + gw / 2, GOOD = "#2e9e5b", BAD = "#d64545", PYC = "#c9d3e3";
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg gf-trend" role="img">`;
    for (let v = 0; v <= 100; v += 25)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ytick">${v}%</text>`;
    s += `<text transform="translate(14 ${T + (H - T - B) / 2}) rotate(-90)" class="yaxis">Compliance %</text>`;
    const path = [];
    labels.forEach((label, b) => {
      const py = val("PY", b), cy = val("CY", b), sel = state.sel === b, behind = cy != null && py != null && cy < py;
      const tip = `<em>${label}</em>` + (cy != null ? `<span><i style="background:${behind ? BAD : GOOD}"></i>${periodLabel("CY", b)} <b>${cy.toFixed(1)}%</b></span>` : "") +
        (py != null ? `<span><i style="background:${PYC}"></i>${periodLabel("PY", b)} <b>${py.toFixed(1)}%</b></span>` : "") +
        (cy != null && py != null ? `<span>Change <b>${cy >= py ? "▲ +" : "▼ "}${(cy - py).toFixed(1)} pts</b></span>` : "");
      s += `<g class="ktdh-grp${sel ? " sel" : ""}" data-b="${b}"><rect x="${cx(b) - gw / 2 + 1}" y="${T - 30}" width="${gw - 2}" height="${H - T - B + 30}" class="gf-band mini-hit" data-tip="${tip.replace(/"/g, "&quot;")}"/>`;
      [[py, cx(b) - bw - 1, PYC, "#3d4a66"], [cy, cx(b) + 1, behind ? BAD : GOOD, "#fff"]].forEach(([v, x, fill, ink]) => {
        if (v == null) return;
        s += `<rect class="gf-bar" x="${x}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" rx="3" fill="${fill}"/>
          <text x="${x + bw / 2}" y="${y(v) + 14}" class="gf-pt" fill="${ink}">${Math.round(v)}</text>`;
      });
      s += `</g><text x="${cx(b)}" y="${H - B + 18}" class="xtick${sel ? " sel" : ""}">${label}</text>`;
      if (cy != null) path.push([cx(b) + 1 + bw / 2, y(cy) - 16]);
    });
    if (path.length > 1) {                                           // the arrow: through the CY columns, head pointing the way it last moved
      const [px, py] = path[path.length - 2], [ex, ey] = path[path.length - 1], ang = Math.atan2(ey - py, ex - px);
      const tipX = ex + 20 * Math.cos(ang), tipY = ey + 20 * Math.sin(ang);
      const wing = d => `${tipX - 13 * Math.cos(ang + d)},${tipY - 13 * Math.sin(ang + d)}`;
      s += `<g class="gf-arrow"><polyline points="${path.map(p => p.join(",")).join(" ")} ${tipX - 8 * Math.cos(ang)},${tipY - 8 * Math.sin(ang)}" fill="none" stroke="#005EB8" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
        ${path.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.8" fill="#fff" stroke="#005EB8" stroke-width="2"/>`).join("")}
        <polygon points="${tipX},${tipY} ${wing(0.5)} ${wing(-0.5)}" fill="#005EB8"/></g>`;
    }
    el.innerHTML = s + `</svg>`;
    const leg = root && root.querySelector(".legend-buckets");
    if (leg) leg.innerHTML = [[PYC, YEARS.PY.label], [GOOD, `${YEARS.CY.label} – at or above PY`], [BAD, `${YEARS.CY.label} – behind PY`], ["#005EB8", "CY trend"]]
      .map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join("");
    el.classList.toggle("animate", state.animate);
  }

  // ---------- butterfly chart (cfg.butterfly): PY grows to the left, CY to the right, one row per period ----------
  function renderChartButterfly(el) {
    const rows = data(), labels = bucketLabels();
    const val = (yk, b) => pct(rows.filter(x => x.year === yk && bucketRec(x) === b));
    const due = (yk, b) => rows.filter(x => x.year === yk && bucketRec(x) === b && isDue(x));      // returns behind each %
    const count = (yk, b) => { const d = due(yk, b); return `${d.filter(onTime).length} of ${d.length} filed on time`; };
    const W = 760, T = 30, RH = labels.length > 6 ? 24 : 52, BH = RH * 0.64, MID = 380, HALF = 62, LEN = 270;
    const H = T + RH * labels.length + 22, GOOD = "#2e9e5b", BAD = "#d64545", PYC = "#9aa8c4";
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg gf-trend gf-fly" role="img">
      <text x="${MID - HALF - 6}" y="16" class="fly-head" text-anchor="end">&#9664; ${YEARS.PY.label}</text>
      <text x="${MID + HALF + 6}" y="16" class="fly-head" text-anchor="start">${YEARS.CY.label} &#9654;</text>`;
    [0, 25, 50, 75, 100].forEach(v => [-1, 1].forEach(side => {
      const x = MID + side * (HALF + LEN * v / 100);
      s += `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - 22}" class="grid"/><text x="${x}" y="${H - 6}" class="fly-tick">${v}%</text>`;
    }));
    labels.forEach((label, b) => {
      const py = val("PY", b), cy = val("CY", b), y = T + RH * b, by = y + (RH - BH) / 2, mid = y + RH / 2 + 4, behind = cy != null && py != null && cy < py;
      const tip = `<em>${label}</em>` + (cy != null ? `<span><i style="background:${behind ? BAD : GOOD}"></i>${periodLabel("CY", b)} <b>${cy.toFixed(1)}%</b> · ${count("CY", b)}</span>` : "") +
        (py != null ? `<span><i style="background:${PYC}"></i>${periodLabel("PY", b)} <b>${py.toFixed(1)}%</b> · ${count("PY", b)}</span>` : "") +
        (cy != null && py != null ? `<span>Change <b>${cy >= py ? "▲ +" : "▼ "}${(cy - py).toFixed(1)} pts</b></span>` : "");
      s += `<g class="ktdh-grp${state.sel === b ? " sel" : ""}" data-b="${b}"><rect x="4" y="${y + 1}" width="${W - 8}" height="${RH - 2}" class="gf-band mini-hit" data-tip="${tip.replace(/"/g, "&quot;")}"/>
        <text x="${MID}" y="${mid}" class="fly-label">${label}</text>`;
      [[py, -1, PYC, "PY"], [cy, 1, behind ? BAD : GOOD, "CY"]].forEach(([v, side, fill, yk]) => {
        const start = MID + side * HALF;
        if (v == null) { s += `<text x="${start + side * 8}" y="${mid}" class="fly-na" text-anchor="${side < 0 ? "end" : "start"}">${rows.some(x => x.year === yk && bucketRec(x) === b) ? "Not yet due" : "No return due"}</text>`; return; }
        const len = LEN * v / 100, total = due(yk, b).length, text = `${Math.round(v)}% of ${total} filing${total === 1 ? "" : "s"}`;
        const inside = len > 110, tx = inside ? start + side * (len - 7) : start + side * (len + 6);   // short bars carry the label outside
        const anchor = (side < 0) === inside ? "start" : "end";
        s += `<rect class="gf-bar" x="${side < 0 ? start - len : start}" y="${by}" width="${len}" height="${BH}" rx="3" fill="${fill}"/>
          <text x="${tx}" y="${mid}" class="${inside ? "fly-val" : "fly-na"}" text-anchor="${anchor}">${text}</text>`;
      });
      s += `</g>`;
    });
    el.innerHTML = s + `</svg>`;
    const leg = root && root.querySelector(".legend-buckets");
    if (leg) leg.innerHTML = [[PYC, YEARS.PY.label], [GOOD, "CY at or above PY"], [BAD, "CY behind PY"]].map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join("");
    el.classList.remove("animate");
  }

  // ---------- overlapping areas (cfg.areas): CY over PY by month or quarter (View by) ----------
  function renderChartAreas(el) {
    const rows = data(), labels = bucketLabels();
    const W = 760, H = 300, L = 50, R = 16, T = 28, B = 40;
    const y = v => T + (H - T - B) * (1 - v / 100), gw = (W - L - R) / labels.length, cx = i => L + gw * i + gw / 2;
    const val = (yk, b) => pct(rows.filter(x => x.year === yk && bucketRec(x) === b));
    const YR = [["PY", "#d64545"], ["CY", "#2e9e5b"]];               // last year red, this year green
    const series = YR.map(([yk, c]) => ({ yk, c, vals: labels.map((_, b) => val(yk, b)) }));
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg gf-trend" role="img">`;
    for (let v = 0; v <= 100; v += 25)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ytick">${v}%</text>`;
    s += `<text transform="translate(14 ${T + (H - T - B) / 2}) rotate(-90)" class="yaxis">Compliance %</text>`;
    series.forEach(x => {                                            // PY first, CY laid over it
      const pts = x.vals.map((v, i) => v == null ? null : [cx(i), y(v)]).filter(Boolean);
      if (pts.length < 2) return;
      const line = pts.map(p => p.join(",")).join(" ");
      s += `<polygon points="${pts[0][0]},${y(0)} ${line} ${pts[pts.length - 1][0]},${y(0)}" fill="${x.c}" fill-opacity=".24"/>
        <polyline points="${line}" fill="none" stroke="${x.c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    });
    labels.forEach((label, i) => {
      const [py, cy] = series.map(x => x.vals[i]);
      const none = yk => rows.some(x => x.year === yk && bucketRec(x) === i) ? "Not yet due" : "No filing due";
      const tip = `<em>${label}</em>` +
        `<span><i style="background:${YR[1][1]}"></i>${YEARS.CY.label} <b>${cy == null ? none("CY") : cy.toFixed(1) + "%"}</b></span>` +
        `<span><i style="background:${YR[0][1]}"></i>${YEARS.PY.label} <b>${py == null ? none("PY") : py.toFixed(1) + "%"}</b></span>`;
      s += `<g class="ktdh-grp${state.sel === i ? " sel" : ""}" data-b="${i}"><rect x="${cx(i) - gw / 2 + 1}" y="${T - 20}" width="${gw - 2}" height="${H - T - B + 20}" class="gf-band mini-hit" data-tip="${tip.replace(/"/g, "&quot;")}"/>`;
      series.forEach(x => {
        const v = x.vals[i], other = x.yk === "CY" ? py : cy; if (v == null) return;
        const above = other == null || v > other || (v === other && x.yk === "CY"), skip = x.yk === "PY" && v === other;
        s += `<circle cx="${cx(i)}" cy="${y(v)}" r="4.5" fill="${x.c}" stroke="#fff" stroke-width="1.5"/>` +
          (skip ? "" : `<text x="${cx(i)}" y="${y(v) + (above ? -10 : 18)}" class="gf-pt" fill="${x.c}">${Math.round(v)}%</text>`);
      });
      s += `</g><text x="${cx(i)}" y="${H - B + 18}" class="xtick${state.sel === i ? " sel" : ""}">${label}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    const leg = root && root.querySelector(".legend-buckets");
    if (leg) leg.innerHTML = YR.slice().reverse().map(([yk, c]) => `<span><i style="background:${c}"></i>${YEARS[yk].label}</span>`).join("");
    el.classList.remove("animate");
  }

  // ---------- grouped column chart ----------
  function renderChart(el) {
    if (YEARLY) return renderChartYearly(el);
    if (cfg.trend) return renderChartTrend(el);
    if (cfg.butterfly) return renderChartButterfly(el);
    if (cfg.areas) return renderChartAreas(el);
    const rows = data(), labels = bucketLabels();
    const groups = labels.map((label, b) => ({ label, b, CY: pct(rows.filter(x => x.year === "CY" && bucketRec(x) === b)), PY: pct(rows.filter(x => x.year === "PY" && bucketRec(x) === b)) }));
    const W = 760, H = 300, L = 50, R = 16, B = 40, T = 22;
    const y = v => T + (H - T - B) * (1 - v / 100);
    const gw = (W - L - R) / groups.length, bw = Math.min(GROUP ? 30 : state.view === "month" ? 20 : 46, gw * 0.36);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let v = 0; v <= 100; v += 25)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ytick">${v}%</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">Compliance %</text>`;
    groups.forEach((g, i) => {
      const cx = L + gw * i + gw / 2, sel = state.sel === g.b;
      s += `<g class="rbar ktdh-grp${sel ? " sel" : ""}" data-b="${g.b}"><rect x="${cx - gw / 2 + 2}" y="${T}" width="${gw - 4}" height="${H - T - B}" class="grp-hit"/>`;
      ["PY", "CY"].forEach((yk, k) => {
        const v = g[yk], bx = k === 0 ? cx - bw - 2 : cx + 2;
        s += v == null
          ? `<text x="${bx + bw / 2}" y="${y(0) - 6}" class="bval ktdh-na">–</text>`
          : `<rect x="${bx}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" fill="${YEARS[yk].color}" rx="3"><title>${periodLabel(yk, g.b)}: ${v.toFixed(1)}% filed on time</title></rect>
             <text x="${bx + bw / 2}" y="${y(v) - 5}" class="bval util-bval">${Math.round(v)}</text>`;
      });
      s += `</g><text x="${cx}" y="${H - B + 18}" class="xtick${sel ? " sel" : ""}">${g.label}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  // year-wise KPIs: a line with a filled area across the assessment years; the CY point is green, the PY point red
  function renderChartYearly(el) {
    const rows = data(), W = 760, H = 300, L = 50, R = 16, B = 40, T = 26;
    const y = v => T + (H - T - B) * (1 - v / 100), gw = (W - L - R) / YEAR_KEYS.length, cx = i => L + gw * i + gw / 2;
    const vals = YEAR_KEYS.map(k => pct(rows.filter(x => x.year === k)));
    const colorOf = k => k === "CY" ? "#2e9e5b" : k === "PY" ? "#d64545" : "#005EB8";
    const pts = vals.map((v, i) => v == null ? null : [cx(i), y(v)]).filter(Boolean);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg gf-trend" role="img">
      <defs><linearGradient id="itArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#005EB8" stop-opacity=".32"/><stop offset="1" stop-color="#8a2be2" stop-opacity=".03"/></linearGradient></defs>`;
    for (let v = 0; v <= 100; v += 25)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ytick">${v}%</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">Compliance %</text>`;
    if (pts.length > 1) {
      const line = pts.map(p => p.join(",")).join(" ");
      s += `<polygon points="${pts[0][0]},${y(0)} ${line} ${pts[pts.length - 1][0]},${y(0)}" fill="url(#itArea)"/>
        <polyline points="${line}" fill="none" stroke="#005EB8" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
    YEAR_KEYS.forEach((k, i) => {
      const v = vals[i], sel = state.sel === i, prev = i ? vals[i - 1] : null;
      const tip = `<em>${yearLabel(k)}</em>` + (v == null ? "" : `<span><i style="background:${colorOf(k)}"></i>Filed on time <b>${v.toFixed(1)}%</b></span>`) +
        (v != null && prev != null ? `<span>vs previous year <b>${v >= prev ? "▲ +" : "▼ "}${(v - prev).toFixed(1)} pts</b></span>` : "");
      s += `<g class="ktdh-grp${sel ? " sel" : ""}" data-b="${i}"><rect x="${cx(i) - gw / 2 + 1}" y="${T - 20}" width="${gw - 2}" height="${H - T - B + 20}" class="gf-band mini-hit" data-tip="${tip.replace(/"/g, "&quot;")}"/>` +
        (v == null ? `<text x="${cx(i)}" y="${y(0) - 6}" class="bval ktdh-na">–</text>`
          : `<circle cx="${cx(i)}" cy="${y(v)}" r="5.5" fill="${colorOf(k)}" stroke="#fff" stroke-width="2"/><text x="${cx(i)}" y="${y(v) - 11}" class="gf-pt" fill="${colorOf(k)}">${v.toFixed(1)}%</text>`) +
        `</g><text x="${cx(i)}" y="${H - B + 18}" class="xtick${sel ? " sel" : ""}">${yearLabel(k)}${k === "CY" ? " (CY)" : k === "PY" ? " (PY)" : ""}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    const leg = root && root.querySelector(".legend-buckets");
    if (leg) leg.innerHTML = [["#2e9e5b", "Current year (CY)"], ["#d64545", "Previous year (PY)"], ["#005EB8", "Earlier years"]].map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join("");
    el.classList.remove("animate");
  }

  // ---------- table: one row per entity (+ form) and period ----------
  function tableRows() {
    const groups = new Map();
    data().filter(x => x.start <= AS_OF && (state.sel === null || bucketRec(x) === state.sel)).forEach(x => {
      const b = bucketRec(x), key = [x.year, x.entity, cfg.form ? x.form : "", b].join("|");
      if (!groups.has(key)) groups.set(key, { yk: x.year, entityId: x.entity, form: x.form, b, recs: [] });
      groups.get(key).recs.push(x);
    });
    const out = [...groups.values()].map(g => {
      const r = g.recs, due = r.filter(isDue);
      let status, completed = null;
      if (!due.length) status = "Not yet due";
      else if (due.some(x => !x.filed)) status = "Not filed";
      else if (due.some(x => !onTime(x))) status = "Filed late";
      else status = due.length < r.length ? "Partly due" : "Filed on time";
      if (due.length && due.every(x => x.filed)) completed = new Date(Math.max(...due.map(x => +x.filed)));
      return { entity: ENTITIES.find(e => e.id === g.entityId).name, entityId: g.entityId, form: g.form, period: YEARLY ? yearLabel(g.yk) : periodLabel(g.yk, g.b), yk: g.yk, b: g.b,
        due: new Date(Math.max(...r.map(x => +x.due))), completed, status, pct: pct(r) };
    });
    // status first (not filed → filed late → filed on time), then CY before PY, latest period first
    const order = { "Not filed": 0, "Filed late": 1, "Partly due": 2, "Filed on time": 3, "Not yet due": 4 };
    return out.sort((a, c) => order[a.status] - order[c.status] || (YEARLY ? 0 : (a.yk === c.yk ? 0 : a.yk === "CY" ? -1 : 1)) || c.b - a.b ||
      a.entity.localeCompare(c.entity) || String(a.form).localeCompare(String(c.form)));
  }
  // Group Tax Head: the table is just Status | No. of filings | Value (no further drill-down).
  // Value is sample data (₹ L per filing, seeded from the filing's details) – replace valueOf() with the real amount.
  const VALUE_RANGE = { GST: [18, 70], TDS: [6, 32], "Income Tax": [90, 320], TP: [40, 180] }[LAW] || [10, 50];
  function valueOf(x) {
    let h = 2166136261; for (const c of `${x.year}|${x.entity}|${x.m}|${x.form || ""}|${+x.due}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return VALUE_RANGE[0] + (h >>> 0) % 1000 / 1000 * (VALUE_RANGE[1] - VALUE_RANGE[0]);
  }
  function renderStatusTable(el) {
    // the clicked chart column (period / return type / year); with nothing clicked, the current year
    const recs = data().filter(x => isDue(x) && (state.sel === null ? x.year === "CY" : bucketRec(x) === state.sel && (YEARLY || x.year === "CY")));
    const rows = [["Filed on time", recs.filter(onTime)], ["Filed late", recs.filter(x => x.filed && !onTime(x))], ["Not filed", recs.filter(x => !x.filed)]];
    const cr = r => `₹ ${(r.reduce((t, x) => t + valueOf(x), 0) / 100).toFixed(2)} Cr`;
    root.querySelector(".gf-status").innerHTML = ""; root.querySelector(".gf-more").innerHTML = "";
    el.classList.remove("lit-table"); el.classList.add("status-only");
    el.innerHTML = `<thead><tr><th>Status</th><th>No. of filings</th><th>Value</th></tr></thead>
      <tbody>${rows.map(([st, r]) => `<tr><td><span class="status ${badge(st)}">${st}</span></td><td>${r.length}</td><td>${cr(r)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td><b>Total</b></td><td><b>${recs.length}</b></td><td><b>${cr(recs)}</b></td></tr></tfoot>`;
  }
  function renderTable(el) {
    if (window.KTDH_STATUS_TABLE) return renderStatusTable(el);
    const all = tableRows();
    if (state.status !== "All" && !all.some(x => x.status === state.status)) state.status = "All";
    const matching = all.filter(x => state.status === "All" || x.status === state.status);
    const rows = matching.slice(0, state.limit);
    root.querySelector(".gf-status").innerHTML = STATUSES
      .filter(([st]) => st === "All" || all.some(x => x.status === st))
      .map(([st, cls]) => `<button class="status-filter ${cls}${state.status === st ? " on" : ""}" data-status="${st}">${st} <b>${st === "All" ? all.length : all.filter(x => x.status === st).length}</b></button>`).join("");
    el.classList.add("lit-table");
    el.innerHTML = `<thead><tr>${TABLE.map(([h]) => `<th>${h}</th>`).join("")}</tr></thead><tbody>
      ${rows.map(x => `<tr title="${x.entity}">${TABLE.map(([, f]) => `<td>${f(x)}</td>`).join("")}</tr>`).join("")
      || `<tr><td colspan="${TABLE.length}" class="ktdh-empty">No filings for this selection</td></tr>`}</tbody>`;
    const more = root.querySelector(".gf-more"), left = matching.length - rows.length;
    more.innerHTML = !matching.length ? "" : `<span class="hint">Showing ${rows.length} of ${matching.length}</span>` +
      (left > 0 ? `<button class="btn-outline" data-more="${STEP}">Show more (+${Math.min(STEP, left)})</button><button class="btn-outline" data-more="all">Show all</button>`
        : matching.length > TOP ? `<button class="btn-outline" data-more="top">Show top ${TOP}</button>` : "");
  }


  // ---------- AI overview ----------
  function renderAi() {
    const AI = window.KTDH_AI; if (!AI || !root) return;
    const rows = data(), noun = cfg.noun || "returns";
    const cyRows = rows.filter(x => x.year === "CY" && isDue(x)), ms = new Set(cyRows.map(x => x.m));
    const pyRows = rows.filter(x => x.year === "PY" && isDue(x) && (YEARLY || ms.has(x.m)));
    const cy = pct(cyRows), py = pct(pyRows);
    if (cy == null) { AI.fill(root, "No " + noun + " are due yet for this selection.", ""); return; }
    const late = cyRows.filter(x => x.filed && !onTime(x)).length, nf = cyRows.filter(x => !x.filed).length, diff = py == null ? null : cy - py;
    const ent = ENTITIES.map(e => ({ name: e.name, p: pct(cyRows.filter(x => x.entity === e.id)) })).filter(x => x.p != null).sort((a, b) => a.p - b.p);
    const forms = cfg.form ? [...new Set(cyRows.map(x => x.form))].map(f => ({ name: f, p: pct(cyRows.filter(x => x.form === f)) })).sort((a, b) => a.p - b.p) : [];
    const per = YEARLY ? [] : bucketLabels().map((l, b) => ({ l, p: pct(cyRows.filter(x => bucketRec(x) === b)) })).filter(x => x.p != null).sort((a, b) => a.p - b.p);
    const parts = [
      `<b>${cy.toFixed(1)}%</b> of ${noun} due this year were filed on time` + (diff == null ? "." : ` – ${diff >= 0 ? "up" : "down"} <b>${Math.abs(diff).toFixed(1)} pts</b> on ${py.toFixed(1)}% last year.`),
      nf || late ? `${nf ? `<b>${nf}</b> ${nf === 1 ? "is" : "are"} still not filed` : ""}${nf && late ? " and " : ""}${late ? `<b>${late}</b> ${late === 1 ? "was" : "were"} filed late` : ""} – ${cfg.risk || "late filing can attract fees and interest"}.` : "Nothing is outstanding and nothing was filed late.",
      ent.length > 1 && ent[0].p < 100 ? `<b>${ent[0].name}</b> is the weakest at ${ent[0].p.toFixed(0)}%` + (forms.length && forms[0].p < 100 ? `, and <b>${forms[0].name}</b> is the form most often late (${forms[0].p.toFixed(0)}% on time)` : "") + "." : "",
      per.length > 1 && per[0].p < 100 ? `Compliance was lowest in <b>${per[0].l}</b> (${per[0].p.toFixed(0)}%).` : "",
      nf || late ? (cfg.action || "File what is outstanding now and set reminders ahead of each due date.") : "Keep the filing calendar as it is.",
    ];
    AI.fill(root, parts.filter(Boolean).join(" "), AI.gauge("Filed on time (CY)", cy.toFixed(1) + "%", AI.tone(cy), cy, `${late} filed late · ${nf} not filed`));
  }

  // ---------- popup content ----------
  let root = null;

  // ---------- summary table (Table view): one row per chart column ----------
  function renderSum() {
    const t = root && root.querySelector(".gf-sum"); if (!t) return;
    const rows = data(), f = v => v == null ? "–" : v.toFixed(1) + "%", sgn = d => d == null ? "–" : `<b class="${d >= 0 ? "ktdh-up" : "ktdh-down"}">${d >= 0 ? "▲ +" : "▼ "}${d.toFixed(1)} pts</b>`;
    const cnt = r => [r.length, r.filter(onTime).length, r.filter(x => !onTime(x)).length];
    if (YEARLY) {
      t.innerHTML = `<thead><tr><th>Year</th><th>Compliance %</th><th>vs previous year</th><th>Returns due</th><th>On time</th><th>Delayed</th></tr></thead><tbody>${YEAR_KEYS.map((k, i) => {
        const r = rows.filter(x => x.year === k && isDue(x)), p = pct(r), pp = i ? pct(rows.filter(x => x.year === YEAR_KEYS[i - 1] && isDue(x))) : null, [n, o, d] = cnt(r);
        return `<tr class="ktdh-grp${state.sel === i ? " sel" : ""}" data-b="${i}"><td><b>${yearLabel(k)}${k === "CY" ? " (CY)" : k === "PY" ? " (PY)" : ""}</b></td><td>${f(p)}</td><td>${sgn(p != null && pp != null ? p - pp : null)}</td><td>${n}</td><td>${o}</td><td>${d}</td></tr>`;
      }).join("")}</tbody>`;
      return;
    }
    t.innerHTML = `<thead><tr><th>${GROUP ? "Return type" : state.view === "month" ? "Month" : "Quarter"}</th><th>PY %</th><th>CY %</th><th>Variance</th><th>CY returns due</th><th>On time</th><th>Delayed</th></tr></thead><tbody>${bucketLabels().map((l, b) => {
      const cy = rows.filter(x => x.year === "CY" && bucketRec(x) === b && isDue(x)), py = rows.filter(x => x.year === "PY" && bucketRec(x) === b && isDue(x));
      const a = pct(cy), p = pct(py), [n, o, d] = cnt(cy);
      return `<tr class="ktdh-grp${state.sel === b ? " sel" : ""}" data-b="${b}"><td><b>${l}</b></td><td>${f(p)}</td><td>${f(a)}</td><td>${sgn(a != null && p != null ? a - p : null)}</td><td>${n || "–"}</td><td>${n ? o : "–"}</td><td>${n ? d : "–"}</td></tr>`;
    }).join("")}</tbody>`;
  }

  function render() {
    if (!root || !root.isConnected) return;
    const labels = bucketLabels();
    root.querySelectorAll(".gf-seg button").forEach(b => b.classList.toggle("on", b.dataset.v === state.view));
    renderCards(root.querySelector(".gf-cards"));
    renderChart(root.querySelector(".gf-chart"));
    renderTable(root.querySelector(".gf-table"));
    const ent = entityFilter() === "all" ? "All entities" : ENTITIES.find(e => e.id === entityFilter()).name;
    const frm = cfg.form && state.form !== "All" ? ` · ${state.form}` : "";
    root.querySelector(".gf-scope").innerHTML = state.sel === null
      ? `${ent}${frm} · all ${YEARLY ? "years" : GROUP ? "return types" : state.view === "month" ? "months" : "quarters"} · click a ${YEARLY ? "year" : "column group"} to filter the table`
      : `${ent}${frm} · showing <b>${labels[state.sel]}</b> <button class="btn-outline gf-clear">Show all</button>`;
    if (window.KTDH_STATUS_TABLE && state.sel === null) root.querySelector(".gf-scope").textContent = `${ent}${frm} · ${YEARLY ? yearLabel("CY") : CY_TEXT}`;
    renderSum();
    if (window.KTDH_VIEW) KTDH_VIEW.apply(root);
    renderAi();
    state.animate = false;
  }
  function mount(el) {
    root = el; Object.assign(state, { sel: null, status: "All", form: "All", limit: TOP, animate: true });
    // topbar Period pre-selects a quarter or month (not for year-wise KPIs)
    const per = window.KTDH_PERIOD?.();
    if (per && !YEARLY && !GROUP) {
      if (per.view === "quarter") { state.view = "quarter"; state.sel = per.index; }
      else if (!cfg.quarterOnly) { state.view = "month"; state.sel = per.index; }
      else { state.view = "quarter"; state.sel = Math.floor(per.index / 3); }
    }
    const formCtl = cfg.form && cfg.form.filter !== false ? `<div class="control"><span class="control-label">${cfg.form.label}</span>
        <select class="ctl-select gf-form"><option value="All">${cfg.form.all || "All forms"}</option>${cfg.form.options.map(o => `<option value="${o.value}">${o.label}</option>`).join("")}</select></div>` : "";
    el.innerHTML = `
      <div class="controls">
        ${window.KTDH_VIEW ? KTDH_VIEW.control : ""}
        ${YEARLY || GROUP || cfg.quarterOnly ? "" : `<div class="control"><span class="control-label">View by</span>
          <div class="seg gf-seg"><button data-v="month">Monthly</button><button data-v="quarter">Quarterly</button></div></div>`}
        ${formCtl}
        <span class="hint">${cfg.hint} · as of ${fmt(AS_OF)}</span>
        <div class="legend-buckets">${YEARLY
          ? `<span><i style="background:#005EB8"></i>Current year (CY)</span><span><i style="background:#5b8def"></i>Previous year (PY)</span><span><i style="background:#9db8ee"></i>Earlier years</span>`
          : `<span><i style="background:${YEARS.CY.color}"></i>${YEARS.CY.label}</span><span><i style="background:${YEARS.PY.color}"></i>${YEARS.PY.label}</span>`}</div>
      </div>
      <div class="kpi-grid gf-cards"></div>
      <div class="panel"><div class="panel-head"><h2>${cfg.chartTitle}</h2><span class="hint">${cfg.areas ? "Hover a period for both years · click it to see its filings" : cfg.trend || cfg.butterfly ? "Hover a period to compare · click it to see its filings" : `Click a ${YEARLY ? "year" : "column group"} to see its filings`}</span></div>
        <div class="recon-chart gf-chart"></div>${window.KTDH_VIEW ? KTDH_VIEW.wrap : ""}</div>
      ${window.KTDH_AI ? KTDH_AI.html : ""}
      <div class="panel"><div class="panel-head"><h2>${window.KTDH_STATUS_TABLE ? "Filings by Status" : cfg.tableTitle}</h2><span class="hint gf-scope"></span></div>
        <div class="txn-status-summary gf-status"></div>
        <div class="table-scroll"><table class="table gf-table"></table></div>
        <div class="gf-more"></div></div>`;
    el.querySelector(".gf-seg")?.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || b.dataset.v === state.view) return;
      Object.assign(state, { view: b.dataset.v, sel: null, limit: TOP, animate: true }); render();
    });
    el.querySelector(".gf-form")?.addEventListener("change", e => { Object.assign(state, { form: e.target.value, limit: TOP, animate: true }); render(); });
    el.addEventListener("click", e => {
      const st = e.target.closest(".gf-status [data-status]"), mo = e.target.closest(".gf-more [data-more]");
      if (mo) { const v = mo.dataset.more; state.limit = v === "all" ? Infinity : v === "top" ? TOP : state.limit + STEP; renderTable(root.querySelector(".gf-table")); return; }
      if (st) { state.status = st.dataset.status; state.limit = TOP; renderTable(root.querySelector(".gf-table")); return; }
      if (e.target.closest(".gf-clear")) { state.sel = null; state.limit = TOP; render(); return; }
      const g = e.target.closest(".ktdh-grp"); if (!g) return;
      state.sel = state.sel === +g.dataset.b ? null : +g.dataset.b; state.limit = TOP; render();
    });
    render();
  }

  window.KTDH_DETAILS = window.KTDH_DETAILS || {};
  KTDH_DETAILS[cfg.card] = { render: mount };
  $("entityFilter")?.addEventListener("change", () => { renderCard(); state.animate = true; render(); });
  renderCard();
};
