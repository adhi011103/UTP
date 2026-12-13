// =====================================================================
// KTDH – Net exposure by tax type (shared by Net GST / TDS / Income Tax / TP Exposure)
// Uses the litigation cases from ktdh/litigation.js (window.KTDH_LIT), so the figures match
// Overall Litigation Exposure filtered to the same tax type.
//   - Line chart: net exposure at the end of each quarter or financial year
//     (cases open at that date: liability − provision − deposit)
//   - Cards: total exposure, open cases, average exposure per case
//   - Table: entity, case reference, liability, provision, exposure; stage buttons, top 10 + show more
// Usage: KTDH_NetExposure({ card: "riskCard2", tax: "GST" })
//   add taxType and law (Net GST: "Indirect Tax" / "GST") for the law-wise table
// =====================================================================
window.KTDH_NetExposure = function (cfg) {
  const $ = id => document.getElementById(id);
  const L = window.KTDH_LIT; if (!L) return;
  const TOP = 10, STEP = 5, TAX = cfg.tax;
  const cr = v => `₹ ${v.toFixed(2)} Cr`;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmt = d => `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

  const state = { view: "quarter", stage: "All", limit: TOP, animate: true };
  const entityFilter = () => ($("entityFilter") || {}).value || "all";
  const mine = list => list.filter(x => x.tax === TAX && (entityFilter() === "all" || x.entity === entityFilter()));
  const openCases = () => mine(L.open);
  const net = rows => rows.reduce((s, x) => s + L.exposureOf(x), 0);

  // points: quarter ends for the last 8 quarters, or FY ends for the last 6 years (latest = today)
  function points(view = state.view) {
    const out = [], A = L.AS_OF;
    if (view === "month") {                                          // month ends for the last 12 months
      for (let i = 11; i >= 0; i--) {
        const d = new Date(A.getFullYear(), A.getMonth() - i + 1, 0);
        out.push({ d: d > A ? A : d, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, partial: d > A });
      }
    } else if (view === "quarter") {
      // current FY quarter end on or after today, then step back
      let y = A.getFullYear(), m = A.getMonth();
      let qEnd = new Date(y, m - ((m + 9) % 3) + 3, 0);                       // end of the current FY quarter
      for (let i = 0; i < 8; i++) {
        const d = new Date(qEnd.getFullYear(), qEnd.getMonth() - 3 * i + 1, 0);
        const fyStart = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1, q = Math.floor(((d.getMonth() + 9) % 12) / 3) + 1;
        out.unshift({ d: d > A ? A : d, label: `Q${q} FY${String(fyStart).slice(2)}-${String(fyStart + 1).slice(2)}`, partial: d > A });
      }
    } else {
      const fy = A.getMonth() >= 3 ? A.getFullYear() : A.getFullYear() - 1;
      for (let i = 5; i >= 0; i--) {
        const d = new Date(fy - i + 1, 2, 31);
        out.push({ d: d > A ? A : d, label: `FY ${fy - i}-${String(fy - i + 1).slice(2)}`, partial: d > A });
      }
    }
    const all = mine(L.all);
    return out.map(p => {
      const open = all.filter(x => x.opened <= p.d && (!x.closed || x.closed > p.d));
      return { ...p, value: net(open), n: open.length };
    });
  }

  // ---------- overview card ----------
  function renderCard() {
    const card = $(cfg.card); if (!card) return;
    const rows = openCases(), pts = points("quarter"), liab = rows.reduce((s, x) => s + x.liability, 0), prov = rows.reduce((s, x) => s + x.provision + x.deposit, 0), cover = liab ? prov / liab * 100 : 100;
    (window.KPI_STATUS = window.KPI_STATUS || {})[cfg.card] = cover >= 50 ? "ok" : cover >= 25 ? "warn" : "bad";   // section status on the Overview
    const prev = pts[pts.length - 2], now = net(rows), d = prev ? now - prev.value : 0;
    card.querySelector(".kpi-value").innerHTML = cr(now);
    card.querySelector(".kpi-sub").innerHTML = `${rows.length} open cases · <b class="${d > 0 ? "ktdh-down" : "ktdh-up"}">${d > 0 ? "▲" : "▼"} ${cr(Math.abs(d))}</b> vs last quarter`;
    if (window.KTDH_MINI) {                                                   // quarterly trend: liability and net exposure
      const all = mine(L.all), liabAt = d => all.filter(x => x.opened <= d && (!x.closed || x.closed > d)).reduce((s, x) => s + x.liability, 0);
      KTDH_MINI.lines(card, [{ name: "Liability", c: "#005EB8", vals: pts.map(p => liabAt(p.d)) }, { name: "Net exposure", c: "#d64545", vals: pts.map(p => p.value) }],
        { labels: pts.map(p => p.label + (p.partial ? " (to date)" : "")), fmt: cr, legend: [{ c: "#005EB8", l: "Liability" }, { c: "#d64545", l: "Net exposure" }] });
    }
  }

  // ---------- cards ----------
  function renderCards(el) {
    const rows = openCases(), total = net(rows);
    el.innerHTML = [
      [`Total ${TAX} exposure`, cr(total), `Liability ${cr(rows.reduce((s, x) => s + x.liability, 0))} − provision − deposit`, "bad"],
      [`Open ${TAX} cases`, rows.length, L.STAGES.map(s => [s.key, rows.filter(x => x.stage === s.key).length]).filter(([, n]) => n).map(([k, n]) => `${n} ${k.toLowerCase()}`).join(" · ") || "No open cases", ""],
      ["Avg exposure per case", rows.length ? cr(total / rows.length) : "–", rows.length ? `Largest ${cr(Math.max(...rows.map(L.exposureOf)))}` : "", "warn"],
    ].map(([l, v, sub, c]) => `<div class="kpi${c ? " comp-" + c : ""}"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${sub}</p></div>`).join("");
  }

  // ---------- horizontal bar chart (cfg.hbar): net exposure at each month or quarter end, periods down the side ----------
  const MOVE = { up: ["#d64545", "Up on previous period"], same: ["#e9a800", "No change"], down: ["#2e9e5b", "Down on previous period"] };
  function renderHBar(el) {
    const all = mine(L.all);
    const pts = points().map(p => {                                    // net exposure + pre-deposit + provision of the cases open at each period end
      const open = all.filter(x => x.opened <= p.d && (!x.closed || x.closed > p.d));
      return { ...p, v: [p.value, open.reduce((a, x) => a + x.deposit, 0), open.reduce((a, x) => a + x.provision, 0)] };
    });
    const tot = p => p.v[0] + p.v[1] + p.v[2], max = Math.max(...pts.map(tot), 0.1);
    const W = 760, Lm = 100, R = 80, RH = 30, H = RH * pts.length + 8, len = v => (W - Lm - R) * v / max;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg ne-hbar" role="img"><line x1="${Lm}" x2="${Lm}" y1="2" y2="${H - 6}" class="grid"/>`;
    pts.forEach((p, i) => {
      const y = RH * i + 2;
      const tip = `<em>${p.label}${p.partial ? " (to date)" : ""}</em>` + PARTS.map(([l, c], k) => `<span><i style="background:${c}"></i>${l} <b>${cr(p.v[k])}</b></span>`).join("") + `<span>Liability <b>${cr(tot(p))}</b> · ${p.n} cases</span>`;
      let acc = 0, bars = "";
      p.v.forEach((v, k) => { bars += `<rect x="${Lm + len(acc)}" y="${y + 6}" width="${len(v)}" height="${RH - 12}" fill="${PARTS[k][1]}" class="hbar-bar"/>`; acc += v; });
      s += `<g class="hbar-row"><rect x="0" y="${y}" width="${W}" height="${RH}" class="hbar-band mini-hit" data-tip="${tip.replace(/"/g, "&quot;")}"/>
        <text x="6" y="${y + RH / 2 + 4}" class="hbar-ref">${p.label}${p.partial ? "*" : ""}</text>${bars}
        <text x="${Lm + len(acc) + 8}" y="${y + RH / 2 + 4}" class="hbar-val">${cr(tot(p))}</text></g>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.remove("animate");
  }

  // ---------- stacked area (cfg.area): liability of the open cases at each period end = net exposure + pre-deposit + provision ----------
  const PARTS = [["Net exposure", "#d64545"], ["Pre-deposit", "#e9a800"], ["Provision created", "#2e9e5b"]];
  function renderArea(el) {
    const all = mine(L.all);
    const pts = points().map(p => {
      const open = all.filter(x => x.opened <= p.d && (!x.closed || x.closed > p.d));
      return { ...p, v: [p.value, open.reduce((a, x) => a + x.deposit, 0), open.reduce((a, x) => a + x.provision, 0)] };
    });
    const W = 760, H = 300, Lm = 58, R = 24, B = 40, T = 26;
    const max = Math.max(...pts.map(p => p.v[0] + p.v[1] + p.v[2]), 0.1) * 1.15, nice = [0.25, 0.5, 1, 2, 2.5, 5, 10, 20];
    const step = nice.find(n => max / n <= 5) || 20, top = Math.ceil(max / step) * step;
    const y = v => T + (H - T - B) * (1 - v / top), x = i => Lm + (W - Lm - R) * (i + 0.5) / pts.length, gw = (W - Lm - R) / pts.length;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg ne-stack" role="img">`;
    for (let v = 0; v <= top + 1e-9; v += step)
      s += `<line x1="${Lm}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${Lm - 8}" y="${y(v) + 4}" class="ytick">${v.toFixed(step < 1 ? 2 : 0)}</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">Amount (₹ Cr)</text>`;
    if (cfg.stacked) {
      const bw = Math.min(46, gw * 0.55);
      pts.forEach((p, i) => {
        let acc = 0;
        p.v.forEach((v, k) => { s += `<rect x="${x(i) - bw / 2}" y="${y(acc + v)}" width="${bw}" height="${y(acc) - y(acc + v)}" fill="${PARTS[k][1]}"/>`; acc += v; });
      });
    } else {
    let base = pts.map(() => 0);
    PARTS.forEach(([, color], k) => {
      const next = pts.map((p, i) => base[i] + p.v[k]);
      const upper = next.map((v, i) => `${x(i)},${y(v)}`), lower = base.map((v, i) => `${x(i)},${y(v)}`).reverse();
      s += `<polygon points="${upper.concat(lower).join(" ")}" fill="${color}" fill-opacity=".32"/><polyline points="${upper.join(" ")}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
      base = next;
    });
    }
    pts.forEach((p, i) => {
      const total = p.v[0] + p.v[1] + p.v[2];
      const tip = `<em>${p.label}${p.partial ? " (to date)" : ""}</em>` + PARTS.map(([l, c], k) => `<span><i style="background:${c}"></i>${l} <b>${cr(p.v[k])}</b></span>`).join("") + `<span>Liability <b>${cr(total)}</b> · ${p.n} cases</span>`;
      s += `<rect x="${x(i) - gw / 2}" y="${T}" width="${gw}" height="${H - T - B}" class="ne-band mini-hit" data-tip="${tip.replace(/"/g, "&quot;")}"/>
        ${cfg.stacked ? "" : `<circle cx="${x(i)}" cy="${y(p.v[0])}" r="4" fill="#d64545" stroke="#fff" stroke-width="1.5"/>`}<text class="ne-val" x="${x(i)}" y="${y(total) - 8}">${total.toFixed(2)}</text>
        <text x="${x(i)}" y="${H - B + 18}" class="xtick">${state.view === "month" ? p.label.replace(" 20", " ") : p.label}${p.partial ? "*" : ""}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.remove("animate");
  }

  // ---------- line chart ----------
  function renderChart(el) {
    if (cfg.hbar) return renderHBar(el);
    if (cfg.area || cfg.stacked) return renderArea(el);
    const pts = points();
    const W = 760, H = 300, Lm = 58, R = 24, B = 40, T = 26;
    const max = Math.max(...pts.map(p => p.value), 0.1) * 1.15, nice = [0.25, 0.5, 1, 2, 2.5, 5, 10, 20];
    const step = nice.find(n => max / n <= 5) || 20, top = Math.ceil(max / step) * step;
    const y = v => T + (H - T - B) * (1 - v / top), x = i => Lm + (W - Lm - R) * (i + 0.5) / pts.length;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let v = 0; v <= top + 1e-9; v += step)
      s += `<line x1="${Lm}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${Lm - 8}" y="${y(v) + 4}" class="ytick">${v.toFixed(step < 1 ? 2 : 0)}</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">Net exposure (₹ Cr)</text>`;
    s += `<path class="ne-area" d="M${x(0)},${y(0)} ${pts.map((p, i) => `L${x(i)},${y(p.value)}`).join(" ")} L${x(pts.length - 1)},${y(0)} Z"/>`;
    s += `<polyline class="ne-line" points="${pts.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")}"/>`;
    pts.forEach((p, i) => {
      s += `<circle class="ne-dot" cx="${x(i)}" cy="${y(p.value)}" r="4.5"><title>${p.label}${p.partial ? " (to date)" : ""}: ${cr(p.value)} · ${p.n} open cases at ${fmt(p.d)}</title></circle>
        <text class="ne-val" x="${x(i)}" y="${y(p.value) - 10}">${p.value.toFixed(2)}</text>
        <text x="${x(i)}" y="${H - B + 18}" class="xtick">${p.label}${p.partial ? "*" : ""}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  // ---------- table ----------
  let root = null;
  // cfg.tpIssue (Net TP): an extra "Is it a transfer pricing issue?" Yes / No column; each case keeps its value whatever the entity filter
  const issueOf = x => L.open.filter(c => c.tax === TAX).indexOf(x) % 3 === 2 ? "No" : "Yes";
  // Net GST / TDS / Income Tax / TP: same columns as the Overall Litigation Exposure table (assessment and details: ktdh/ppr.js)
  function renderCaseTable() {
    const matching = openCases().sort((a, c) => c.liability - a.liability), rows = matching.slice(0, state.limit);
    const total = key => cr(matching.reduce((s, x) => s + x[key], 0));
    root.querySelector(".gf-status").innerHTML = "";
    const table = root.querySelector(".gf-table");
    table.classList.add("lit-table");
    table.innerHTML = `<thead><tr><th>Tax type</th><th>Type of law</th><th>Favourable outcome / risk assessment</th><th>Existing liability</th><th>State</th><th>Nature of proceedings</th><th>Authority</th><th>Issue</th>${cfg.tpIssue ? "<th>Is it a transfer pricing issue?</th>" : ""}<th>Status</th><th>Provision created</th><th>Pre-deposit</th></tr></thead><tbody>
      ${rows.map(x => { const d = (window.KPI && KPI.pprCase && KPI.pprCase(x.ref)) || {};
        return `<tr title="${x.ref}"><td>${cfg.taxType}</td><td>${cfg.law}</td><td>${d.cat ? `<span class="status ${d.cat.badge}">${d.cat.key}</span>` : "–"}</td><td>${cr(x.liability)}</td>
        <td>${d.state || "–"}</td><td>${x.stage}</td><td>${d.authority || "–"}</td><td>${d.issue || "–"}</td>${cfg.tpIssue ? `<td>${issueOf(x)}</td>` : ""}<td>${d.status || "–"}</td><td>${cr(x.provision)}</td><td>${cr(x.deposit)}</td></tr>`; }).join("")
        || `<tr><td colspan="${cfg.tpIssue ? 12 : 11}" class="ktdh-empty">No open ${TAX} cases for this selection</td></tr>`}</tbody>
      ${matching.length ? `<tfoot><tr><td colspan="3">Total (${matching.length} cases)</td><td>${total("liability")}</td><td colspan="${cfg.tpIssue ? 6 : 5}"></td><td>${total("provision")}</td><td>${total("deposit")}</td></tr></tfoot>` : ""}`;
    moreAndScope(matching, rows);
  }
  function moreAndScope(matching, rows) {
    const left = matching.length - rows.length;
    root.querySelector(".gf-more").innerHTML = !matching.length ? "" : `<span class="hint">Showing ${rows.length} of ${matching.length}</span>` +
      (left > 0 ? `<button class="btn-outline" data-more="${STEP}">Show more (+${Math.min(STEP, left)})</button><button class="btn-outline" data-more="all">Show all</button>`
        : matching.length > TOP ? `<button class="btn-outline" data-more="top">Show top ${TOP}</button>` : "");
    const ent = entityFilter() === "all" ? "All entities" : L.ENTITIES.find(e => e.id === entityFilter()).name;
    root.querySelector(".gf-scope").textContent = `${ent} · open ${TAX} cases · largest ${cfg.law ? "liability" : "exposure"} first`;
  }
  function renderTable() {
    if (window.KTDH_STATUS_TABLE && window.KPI && KPI.riskTable) return KPI.riskTable(root, openCases());
    if (cfg.law) return renderCaseTable();
    const all = openCases().map(x => ({ ...x, exposure: L.exposureOf(x), entityName: L.ENTITIES.find(e => e.id === x.entity).name }))
      .sort((a, c) => c.exposure - a.exposure);
    if (state.stage !== "All" && !all.some(x => x.stage === state.stage)) state.stage = "All";
    const matching = all.filter(x => state.stage === "All" || x.stage === state.stage), rows = matching.slice(0, state.limit);
    root.querySelector(".gf-status").innerHTML = [["All", "f-all"], ...L.STAGES.map(s => [s.key, s.btn])]
      .filter(([k]) => k === "All" || all.some(x => x.stage === k))
      .map(([k, cls]) => `<button class="status-filter ${cls}${state.stage === k ? " on" : ""}" data-status="${k}">${k} <b>${k === "All" ? all.length : all.filter(x => x.stage === k).length}</b></button>`).join("");
    root.querySelector(".gf-table").innerHTML = `<thead><tr><th>Entity</th><th>Case reference</th><th>Stage</th><th>${TAX} liability</th><th>Provision</th><th>Exposure</th></tr></thead><tbody>
      ${rows.map(x => `<tr><td>${x.entityName}</td><td class="mono" title="Opened ${fmt(x.opened)}">${x.ref}</td><td><span class="status ${L.STAGES.find(s => s.key === x.stage).badge}">${x.stage}</span></td><td>${cr(x.liability)}</td><td>${cr(x.provision)}</td>
        <td class="${x.exposure >= 2 ? "neg" : x.exposure >= 0.75 ? "mid" : ""}" title="Liability − provision − deposit (${cr(x.deposit)})">${cr(x.exposure)}</td></tr>`).join("")
        || `<tr><td colspan="6" class="ktdh-empty">No open ${TAX} cases for this selection</td></tr>`}</tbody>`;
    moreAndScope(matching, rows);
  }


  // ---------- AI overview ----------
  function renderAi() {
    const AI = window.KTDH_AI; if (!AI || !root) return;
    const rows = openCases(), total = net(rows);
    if (!rows.length) { AI.fill(root, `No open ${TAX} cases for this selection.`, ""); return; }
    const pts = points("quarter"), prev = pts[pts.length - 2], d = prev ? total - prev.value : 0, peak = [...pts].sort((a, b) => b.value - a.value)[0];
    const sorted = [...rows].sort((a, b) => L.exposureOf(b) - L.exposureOf(a)), big = sorted[0];
    const bare = rows.filter(x => x.provision === 0 && L.exposureOf(x) >= 0.5), upper = rows.filter(x => x.stage === "Tribunal" || x.stage === "High Court");
    const liab = rows.reduce((s, x) => s + x.liability, 0);
    const parts = [
      `Net ${TAX} exposure is <b>${cr(total)}</b> across ${rows.length} open cases` + (prev ? ` – ${d > 0.005 ? "up" : d < -0.005 ? "down" : "flat"}${Math.abs(d) > 0.005 ? " <b>" + cr(Math.abs(d)) + "</b>" : ""} on last quarter, against a peak of ${cr(peak.value)} (${peak.label}).` : "."),
      `The largest case is <b>${big.ref}</b> (${L.ENTITIES.find(e => e.id === big.entity).name}) at ${cr(L.exposureOf(big))}, now at ${big.stage.toLowerCase()}; it makes up ${(L.exposureOf(big) / (total || 1) * 100).toFixed(0)}% of the total.`,
      bare.length ? `<b>${bare.length}</b> ${bare.length === 1 ? "case" : "cases"} (${cr(bare.reduce((s, x) => s + L.exposureOf(x), 0))}) ${bare.length === 1 ? "has" : "have"} no provision – confirm whether one is needed.` : "Every material case has a provision.",
      upper.length ? `${upper.length} ${upper.length === 1 ? "case is" : "cases are"} at the Tribunal or High Court (${cr(upper.reduce((s, x) => s + L.exposureOf(x), 0))}).` : "",
    ];
    AI.fill(root, parts.filter(Boolean).join(" "), AI.gauge(`Net ${TAX} exposure`, cr(total), d > 0.005 ? "#d64545" : "#2e9e5b", liab ? total / liab * 100 : 0, `${d > 0.005 ? "▲" : "▼"} ${cr(Math.abs(d))} vs last quarter · liability ${cr(liab)}`));
  }


  // ---------- summary table (Table view): one row per period ----------
  function renderSum() {
    const t = root && root.querySelector(".gf-sum"); if (!t) return;
    const pts = points();
    t.innerHTML = `<thead><tr><th>${state.view === "month" ? "Month end" : state.view === "quarter" ? "Quarter end" : "Financial year"}</th><th>Net ${TAX} exposure</th><th>Change</th><th>Open cases</th></tr></thead><tbody>${pts.map((p, i) => {
      const d = i ? p.value - pts[i - 1].value : null;
      return `<tr><td><b>${p.label}${p.partial ? "*" : ""}</b></td><td>${cr(p.value)}</td><td>${d == null ? "–" : `<b class="${d > 0.005 ? "ktdh-down" : "ktdh-up"}">${d > 0.005 ? "▲" : d < -0.005 ? "▼" : "•"} ${cr(Math.abs(d))}</b>`}</td><td>${p.n}</td></tr>`;
    }).join("")}</tbody>`;
  }

  function render() {
    if (!root || !root.isConnected) return;
    root.querySelectorAll(".gf-seg button").forEach(b => b.classList.toggle("on", b.dataset.v === state.view));
    renderCards(root.querySelector(".gf-cards"));
    renderChart(root.querySelector(".gf-chart"));
    renderTable();
    renderSum();
    if (window.KTDH_VIEW) KTDH_VIEW.apply(root);
    renderAi();
    state.animate = false;
  }
  function mount(el) {
    root = el; Object.assign(state, { view: "quarter", stage: "All", limit: TOP, animate: true });
    el.innerHTML = `
      <div class="controls">
        ${window.KTDH_VIEW ? KTDH_VIEW.control : ""}
        ${cfg.area ? `<div class="control"><span class="control-label">View by</span>
          <div class="seg gf-seg"><button data-v="month">Monthly</button><button data-v="quarter">Quarterly</button></div></div>
        <div class="legend-buckets">${PARTS.map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join("")}</div>
      </div>` : cfg.stacked ? `<div class="control"><span class="control-label">View by</span>
          <div class="seg gf-seg"><button data-v="quarter">Quarter</button><button data-v="fy">FY</button></div></div>
        <div class="legend-buckets">${PARTS.map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join("")}</div>
      </div>` : cfg.hbar ? `<div class="control"><span class="control-label">View by</span>
          <div class="seg gf-seg"><button data-v="month">Monthly</button><button data-v="quarter">Quarterly</button></div></div>
        <div class="legend-buckets">${PARTS.map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join("")}</div>
      </div>` : `        <div class="control"><span class="control-label">View by</span>
          <div class="seg gf-seg"><button data-v="quarter">Quarter</button><button data-v="fy">FY</button></div></div>
        <span class="hint">Net exposure of ${TAX} cases open at each period end · * = to date (${fmt(L.AS_OF)})</span>
        <div class="legend-buckets"><span class="cmp-key ne-key"><i></i>Net ${TAX} exposure</span></div>
      </div>`}
      <div class="kpi-grid gf-cards lit-cards"></div>
      <div class="panel"><div class="panel-head"><h2>${cfg.area || cfg.stacked ? `Net ${TAX} Exposure and Cover (₹ Cr)` : `Net ${TAX} Exposure Trend (₹ Cr)`}</h2><span class="hint">${cfg.area ? "Top line = existing liability at each period end · hover for the split" : cfg.stacked ? "Bar height = existing liability at each period end · hover for the split" : cfg.hbar ? "Bar length = existing liability at each period end · * = to date · hover a bar for the split" : "Liability − provision − deposit of open cases"}</span></div>
        <div class="recon-chart gf-chart ne-chart"></div>${window.KTDH_VIEW ? KTDH_VIEW.wrap : ""}</div>
      ${window.KTDH_AI ? KTDH_AI.html : ""}
      <div class="panel"><div class="panel-head"><h2>${window.KTDH_STATUS_TABLE ? `Open ${TAX} Cases by Risk Assessment` : `Open ${TAX} Cases`}</h2><span class="hint gf-scope"></span></div>
        <div class="txn-status-summary gf-status"></div>
        <div class="table-scroll"><table class="table gf-table"></table></div>
        <div class="gf-more"></div></div>`;
    el.querySelector(".gf-seg")?.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || b.dataset.v === state.view) return;
      Object.assign(state, { view: b.dataset.v, animate: true }); render();
    });
    el.addEventListener("click", e => {
      const mo = e.target.closest(".gf-more [data-more]");
      if (mo) { const v = mo.dataset.more; state.limit = v === "all" ? Infinity : v === "top" ? TOP : state.limit + STEP; renderTable(); return; }
      const st = e.target.closest(".gf-status [data-status]");
      if (st) { state.stage = st.dataset.status; state.limit = TOP; renderTable(); }
    });
    render();
  }

  window.KTDH_DETAILS = window.KTDH_DETAILS || {};
  KTDH_DETAILS[cfg.card] = { render: mount };
  $("entityFilter")?.addEventListener("change", () => { renderCard(); state.animate = true; render(); });
  renderCard();
};
