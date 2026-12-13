// =====================================================================
// Vendor Master – GSTIN Status Changes
// Each vendor has a GSTIN status history (dated events). "Track status" picks
// the comparison window:
//   Monthly – status now vs start of the month
//   Daily   – status now vs yesterday
// Baseline = status just before the window; current = status today.
// The chart, table, cards, changed-vendor list and popup all use the same rows.
// Sample data below is generated (seeded) – replace buildSample() with real data.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const STATUSES = [
    { key: "Active", color: "#2e9e5b", cls: "s-reconciled" },
    { key: "Suspended", color: "#e9a800", cls: "s-pending" },
    { key: "Cancelled", color: "#d64545", cls: "s-open" },
    { key: "GSTIN not found", color: "#7a1020", cls: "s-notfound" },
  ];
  const BASE_COLOR = "#9db8ee";
  const DAY = 86400000;
  const FY_START = new Date(2026, 3, 1), AS_OF = new Date(2026, 10, 30); // data as of 30 Nov 2026
  const MODES = {
    month: { label: "start of month", start: new Date(AS_OF.getFullYear(), AS_OF.getMonth(), 1) },
    day: { label: "yesterday", start: AS_OF },
  };
  const GSTINS = ["27AABCX1234F1Z5", "29AABCX1234F1Z1", "07AABCX1234F1Z9"];
  const N_VENDORS = 120;

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // next status after a change
  function nextStatus(cur, r) {
    const v = r();
    if (cur === "Active") return v < 0.55 ? "Suspended" : v < 0.85 ? "Cancelled" : "GSTIN not found";
    if (cur === "Suspended") return v < 0.6 ? "Active" : "Cancelled";
    if (cur === "Cancelled") return v < 0.7 ? "Active" : "GSTIN not found";
    return "Active";
  }

  function buildSample() {
    const r = rng(31), L = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const pick = a => a[Math.floor(r() * a.length)];
    const span = (AS_OF - FY_START) / DAY;
    const vendors = Array.from({ length: N_VENDORS }, (_, i) => {
      const st = pick(["27", "29", "07", "33", "24", "36", "09", "06"]);
      const gstin = `${st}${Array.from({ length: 5 }, () => pick(L)).join("")}${1000 + Math.floor(r() * 9000)}${pick(L)}1Z${pick(L)}`;
      const u = r();
      let status = u < 0.93 ? "Active" : u < 0.965 ? "Suspended" : u < 0.99 ? "Cancelled" : "GSTIN not found";
      const events = [{ date: FY_START, status }];
      // 0–2 changes during the year, more of them recently
      const n = r() < 0.16 ? (r() < 0.25 ? 2 : 1) : 0;
      const dates = Array.from({ length: n }, () => new Date(AS_OF.getTime() - Math.floor(Math.pow(r(), 1.6) * (span - 5)) * DAY)).sort((a, b) => a - b);
      dates.forEach(d => { status = nextStatus(status, r); events.push({ date: d, status }); });
      return { vendor: `Vendor ${i + 1}`, gstin, recipient: pick(GSTINS), events,
        monthlyItc: Math.exp(-0.035 * i) * (0.6 + r()) * 1.4 }; // ₹ L per month
    });
    // a few changes today so the daily view has something to show
    vendors.filter(v => v.events[v.events.length - 1].date < AS_OF && v.events[v.events.length - 1].status === "Active")
      .slice(5, 8).forEach(v => v.events.push({ date: AS_OF, status: nextStatus("Active", r) }));
    return vendors;
  }
  const VENDORS = buildSample();

  const statusAt = (v, before) => {           // status in force just before a date (exclusive)
    let s = v.events[0].status;
    v.events.forEach(e => { if (e.date < before) s = e.status; });
    return s;
  };
  // One row per vendor for the selected window – shared by every view
  function rowsFor(mode, g = $("gstinFilter").value) {
    const start = MODES[mode].start;
    return VENDORS.filter(v => g === "all" || v.recipient === g).map(v => {
      const inWindow = v.events.filter(e => e.date >= start && e.date > FY_START);
      const current = v.events[v.events.length - 1].status;
      // ITC at stake: ITC booked while not active (from the last time it stopped being active)
      let inactiveFrom = null;
      if (current !== "Active") { inactiveFrom = FY_START; v.events.forEach(e => { if (e.status !== "Active" && statusAt(v, e.date) === "Active") inactiveFrom = e.date; }); }
      const days = inactiveFrom ? (AS_OF - inactiveFrom) / DAY + 1 : 0;
      return { vendor: v.vendor, gstin: v.gstin, baseline: statusAt(v, start), current,
        changed: inWindow.length > 0, changedOn: inWindow.length ? inWindow[inWindow.length - 1].date : null,
        prItc: v.monthlyItc * ((AS_OF - FY_START) / DAY + 1) / 30.4, atStake: v.monthlyItc * days / 30.4 };
    });
  }

  // per-GSTIN vendors whose status changed this month, for the Upcoming Dues list (₹ L)
  window.KPI = window.KPI || {};
  KPI.vm = g => { const c = rowsFor("month", g).filter(x => x.changed);
    return { n: c.length, atStake: c.filter(x => x.current !== "Active").reduce((s, x) => s + x.atStake, 0) }; };

  const state = { view: "chart", mode: "month", listOpen: false, open: false, fBase: "All", fCur: "All", fVendor: "All", animate: true };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const amt = l => l >= 100 ? `₹ ${(l / 100).toFixed(2)} Cr` : `₹ ${l.toFixed(2)} L`;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtD = d => d ? `${String(d.getDate()).padStart(2, "0")} ${MON[d.getMonth()]} ${d.getFullYear()}` : "–";
  const baseDate = () => fmtD(new Date(MODES[state.mode].start.getTime() - DAY));   // status as at end of this day
  const baseText = () => state.mode === "month" ? `start of month (${fmtD(MODES.month.start)})` : `yesterday (${baseDate()})`;
  const badge = s => `<span class="status ${STATUSES.find(x => x.key === s).cls}">${s}</span>`;
  const sortRows = rows => rows.slice().sort((a, b) => b.changed - a.changed || (b.changedOn || 0) - (a.changedOn || 0) || b.atStake - a.atStake);
  const totals = rows => STATUSES.map(s => ({
    ...s, cur: rows.filter(x => x.current === s.key).length, base: rows.filter(x => x.baseline === s.key).length,
    stake: rows.filter(x => x.current === s.key).reduce((a, x) => a + x.atStake, 0),
  }));
  const rowHtml = x => `<tr><td>${esc(x.vendor)}</td><td class="mono">${x.gstin}</td><td>${badge(x.baseline)}</td><td>${badge(x.current)}</td>
    <td>${fmtD(x.changedOn)}</td><td>${x.atStake ? amt(x.atStake) : "–"}</td></tr>`;
  const head = () => `<thead><tr><th>Vendor</th><th>Vendor GSTIN</th><th>Baseline status</th><th>Current status</th><th>Changed on</th><th>PR ITC at stake</th></tr></thead>`;

  // ---------- chart ----------
  function renderChart(t) {
    const el = $("vmChart");
    const W = 760, H = 300, L = 54, B = 40, T = 18;
    const max = Math.max(...t.flatMap(s => [s.cur, s.base]), 1);
    const step = [1, 2, 5, 10, 20, 25, 50].find(s => max / s <= 6) || 50, top = Math.ceil(max / step) * step;
    const y = v => T + (H - T - B) * (1 - v / top);
    const gw = (W - L - 10) / t.length, bw = Math.min(50, gw * 0.3);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let v = 0; v <= top; v += step)
      s += `<line x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ytick">${v}</text>`;
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">Vendors</text>`;
    t.forEach((st, i) => {
      const cx = L + gw * i + gw / 2;
      [["cur", `Now (${fmtD(AS_OF)})`, st.color, "current"], ["base", `Baseline – ${baseText()}`, BASE_COLOR, "baseline"]].forEach(([k, name, color, side], j) => {
        const v = st[k], x = cx - bw - 3 + j * (bw + 6);
        s += `<g class="rbar" data-status="${st.key}" data-side="${side}"><title>${st.key} · ${name}: ${v} vendors</title>
          <rect x="${x}" y="${y(v)}" width="${bw}" height="${Math.max(y(0) - y(v), 0)}" fill="${color}" rx="2"/>
          <text x="${x + bw / 2}" y="${y(v) - 5}" class="bval">${v}</text></g>`;
      });
      s += `<text x="${cx}" y="${H - B + 18}" class="xtick" data-status="${st.key}" data-side="current" style="fill:${st.color}">${st.key}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", state.animate);
  }

  function renderTable(t) {
    $("vmTable").innerHTML = `<thead><tr><th>GSTIN status</th><th>Vendors now</th><th>Baseline</th><th>Change</th><th>PR ITC at stake</th></tr></thead><tbody>
      ${t.map(s => { const d = s.cur - s.base; return `<tr class="clickable" data-status="${s.key}" data-side="current">
        <td><span class="dot" style="background:${s.color}"></span>${s.key}</td><td>${s.cur}</td><td>${s.base}</td>
        <td class="${d === 0 ? "" : (s.key === "Active") === (d > 0) ? "pos" : "neg"}">${d > 0 ? "+" : ""}${d}</td><td>${s.stake ? amt(s.stake) : "–"}</td></tr>`; }).join("")}
      </tbody><tfoot><tr><td>Total</td><td>${t.reduce((a, s) => a + s.cur, 0)}</td><td>${t.reduce((a, s) => a + s.base, 0)}</td><td></td>
      <td>${amt(t.reduce((a, s) => a + s.stake, 0))}</td></tr></tfoot>`;
  }

  function renderCards(rows, t) {
    const changed = rows.filter(x => x.changed);
    const movedOut = changed.filter(x => x.baseline === "Active" && x.current !== "Active");
    const act = t.find(s => s.key === "Active");
    const itcChanged = changed.reduce((a, x) => a + x.prItc, 0), stakeChanged = changed.reduce((a, x) => a + x.atStake, 0);
    const vs = state.mode === "month" ? "since start of month" : "since yesterday";
    $("vmCards").innerHTML = [
      ["Vendors with status change", changed.length, `of ${rows.length} vendors ${vs}`],
      ["Moved out of Active", movedOut.length, STATUSES.slice(1).map(s => `${movedOut.filter(x => x.current === s.key).length} ${s.key.toLowerCase()}`).join(" · ")],
      ["Active now", `${act.cur} <span class="kpi-unit">baseline ${act.base}</span>`, `${act.cur - act.base >= 0 ? "+" : ""}${act.cur - act.base} vs ${baseText()}`],
      ["PR ITC on changed vendors", amt(itcChanged), `${amt(stakeChanged)} booked while not active`],
    ].map(([l, v, s]) => `<div class="kpi"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${s}</p></div>`).join("");
    $("vmPeriod").textContent = `Status on ${fmtD(AS_OF)} compared with ${baseText()}`;
  }

  function renderOverviewCard() { // Overview page card always shows the monthly view
    if (!$("vmCardValue")) return;
    const all = rowsFor("month"), changed = all.filter(x => x.changed);
    const n = k => changed.filter(x => x.current === k).length;
    $("vmCardValue").innerHTML = `${changed.length} <span class="kpi-unit">of ${all.length} vendors this month</span>`;
    $("vmCardBadges").innerHTML = `<span class="badge bad">${n("Cancelled") + n("GSTIN not found")} Cancelled / not found</span> <span class="badge warn">${n("Suspended")} Suspended</span> <span class="badge ok">${n("Active")} Re-activated</span>`;
  }

  // ---------- AI overview (rule-based, from the same rows) ----------
  function renderInsights(rows) {
    const changed = sortRows(rows.filter(x => x.changed));
    const when = state.mode === "month" ? "this month" : "since yesterday";
    const inactive = rows.filter(x => x.current !== "Active");
    const stakeAll = inactive.reduce((a, x) => a + x.atStake, 0);
    const parts = [];
    if (!changed.length) parts.push(`No vendor GSTIN status changed ${when} (vs ${baseText()}).`);
    else {
      const out = changed.filter(x => x.baseline === "Active" && x.current !== "Active");
      const back = changed.filter(x => x.current === "Active" && x.baseline !== "Active");
      const n = k => out.filter(x => x.current === k).length;
      parts.push(`<b>${changed.length}</b> vendor${changed.length > 1 ? "s" : ""} changed GSTIN status ${when}` +
        (out.length ? ` – <b>${out.length}</b> moved out of Active (${[["Suspended", n("Suspended")], ["Cancelled", n("Cancelled")], ["GSTIN not found", n("GSTIN not found")]].filter(([, c]) => c).map(([k, c]) => `${c} ${k.startsWith("GSTIN") ? k : k.toLowerCase()}`).join(", ")})` : "") +
        (back.length ? ` and ${back.length} returned to Active (${back.map(x => x.vendor).join(", ")})` : "") + ".");
      const top = changed.slice().sort((a, b) => b.prItc - a.prItc)[0];
      parts.push(`The largest is <b>${top.vendor}</b> (${top.baseline} → ${top.current} on ${fmtD(top.changedOn)}) with ${amt(top.prItc)} PR ITC this year` +
        (top.current === "Active" ? " – credit can be claimed again; release any held payments." :
         top.current === "Suspended" ? " – stop booking new ITC from this GSTIN and hold the GST portion of payments until the suspension is revoked." :
         " – ITC on invoices dated after the change is not available; check for any invoices booked after this date and reverse the credit."));
      const cancelled = out.filter(x => x.current !== "Suspended");
      if (cancelled.length) parts.push(`For the ${cancelled.length} cancelled / not-found GSTIN${cancelled.length > 1 ? "s" : ""}, block them in the vendor master so no new purchase orders are raised, and ask the vendor for a fresh registration.`);
    }
    // vendors that have been suspended for a long time are at risk of cancellation
    const longSusp = inactive.filter(x => x.current === "Suspended" && x.atStake > 0)
      .map(x => ({ ...x, days: Math.round(x.atStake / (x.prItc / ((AS_OF - FY_START) / DAY + 1))) }))
      .filter(x => x.days > 30).sort((a, b) => b.atStake - a.atStake);
    if (longSusp.length) parts.push(`${longSusp.length} vendor${longSusp.length > 1 ? "s have" : " has"} been suspended for over 30 days (e.g. ${longSusp.slice(0, 2).map(x => `${x.vendor}, ${x.days} days`).join("; ")}) and may be cancelled next – follow up now.`);
    parts.push(`In total, <b>${amt(stakeAll)}</b> of PR ITC was booked from ${inactive.length} vendors while not active and should be reviewed before filing GSTR-3B.`);
    $("vmNarrative").innerHTML = parts.join(" ");

    const activePct = rows.length ? (rows.length - inactive.length) / rows.length * 100 : 0;
    const color = activePct >= 95 ? "#2e9e5b" : activePct >= 90 ? "#e9b300" : "#d64545";
    (window.KPI_STATUS = window.KPI_STATUS || {})["vmCard"] = color === "#2e9e5b" ? "ok" : color === "#e9b300" ? "warn" : "bad";   // section status on the Overview
    $("vmGauge").innerHTML = `
      <span class="rec-label">Vendors with active GSTIN</span>
      <span class="rec-value" style="color:${color}">${activePct.toFixed(1)}%</span>
      <span class="rec-bar"><i style="width:${activePct}%;background:${color}"></i></span>
      <span class="rec-sub">${rows.length - inactive.length} of ${rows.length} vendors · ${amt(stakeAll)} ITC at stake</span>`;
  }

  // ---------- collapsible list of changed vendors ----------
  function renderList(rows) {
    const changed = sortRows(rows.filter(x => x.changed));
    $("vmListBtn").innerHTML = `${state.listOpen ? "&#9650; Hide" : "&#9660; Show"} changed vendors <b>${changed.length}</b>`;
    $("vmListBtn").setAttribute("aria-expanded", state.listOpen);
    $("vmList").hidden = !state.listOpen;
    $("vmListTable").innerHTML = head() + `<tbody>${changed.map(rowHtml).join("") || `<tr><td colspan="6">No status changes ${state.mode === "month" ? "this month" : "since yesterday"}</td></tr>`}</tbody>`;
  }

  // ---------- popup ----------
  let modalRows = [];
  function renderModal() {
    const m = $("vmModal");
    if (!state.open) { m.hidden = true; document.body.classList.remove("modal-open"); return; }
    const rows = rowsFor(state.mode);
    const opts = (id, list, val, all) => { $(id).innerHTML = `<option value="All">${all}</option>` + list.map(s => `<option>${s}</option>`).join(""); $(id).value = val; };
    opts("vmFBase", STATUSES.map(s => s.key), state.fBase, "All baseline statuses");
    opts("vmFCur", STATUSES.map(s => s.key), state.fCur, "All current statuses");
    const pool = rows.filter(x => (state.fBase === "All" || x.baseline === state.fBase) && (state.fCur === "All" || x.current === state.fCur));
    if (state.fVendor !== "All" && !pool.some(x => x.vendor === state.fVendor)) state.fVendor = "All";
    opts("vmFVendor", pool.map(x => x.vendor), state.fVendor, "All vendors");
    modalRows = sortRows(pool.filter(x => state.fVendor === "All" || x.vendor === state.fVendor));
    const stake = modalRows.reduce((a, x) => a + x.atStake, 0);
    const scope = [state.fBase !== "All" && `baseline ${state.fBase}`, state.fCur !== "All" && `now ${state.fCur}`].filter(Boolean).join(" → ") || "All vendors";
    $("vmTitle").innerHTML = `GSTIN status – ${esc(scope)} <small>vs ${baseText()} · ${modalRows.length} vendors · ${modalRows.filter(x => x.changed).length} changed · ${amt(stake)} PR ITC at stake</small>`;
    $("vmModalTable").innerHTML = head() + `<tbody>${modalRows.map(rowHtml).join("") || `<tr><td colspan="6">No vendors for these filters</td></tr>`}</tbody>`;
    m.hidden = false; document.body.classList.add("modal-open");
  }

  function downloadCsv() {
    if (!modalRows.length) return;
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [["Vendor", "Vendor GSTIN", `Baseline status (${baseText()})`, `Current status (${fmtD(AS_OF)})`, "Changed on", "PR ITC YTD (Rs L)", "PR ITC at stake (Rs L)"].map(q).join(","),
      ...modalRows.map(x => [x.vendor, x.gstin, x.baseline, x.current, fmtD(x.changedOn), x.prItc.toFixed(2), x.atStake.toFixed(2)].map(q).join(","))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `vendor_gstin_status_${state.mode === "month" ? "monthly" : "daily"}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function render() {
    const rows = rowsFor(state.mode), t = totals(rows);
    renderCards(rows, t); renderChart(t); renderTable(t); renderList(rows); renderInsights(rows); renderOverviewCard();
    $("vmChartView").hidden = state.view !== "chart";
    $("vmTableView").hidden = state.view !== "table";
    renderModal();
    state.animate = false;
  }

  // ---------- events ----------
  $("vmLegend").innerHTML = STATUSES.map(s => `<span><i style="background:${s.color}"></i>${s.key} (now)</span>`).join("") +
    `<span><i style="background:${BASE_COLOR}"></i>Baseline</span>`;
  const seg = (id, key) => $(id).addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    [...e.currentTarget.children].forEach(c => c.classList.toggle("on", c === btn));
    state[key] = btn.dataset.value; state.animate = true; render();
  });
  seg("vmViewToggle", "view");
  seg("vmModeToggle", "mode");
  $("vmListBtn").addEventListener("click", () => { state.listOpen = !state.listOpen; render(); });
  $("vmSection").addEventListener("click", e => {
    const el = e.target.closest("[data-status]"); if (!el) return;
    const base = el.dataset.side === "baseline";
    Object.assign(state, { open: true, fBase: base ? el.dataset.status : "All", fCur: base ? "All" : el.dataset.status, fVendor: "All" });
    renderModal();
  });
  $("vmFBase").addEventListener("change", e => { state.fBase = e.target.value; renderModal(); });
  $("vmFCur").addEventListener("change", e => { state.fCur = e.target.value; renderModal(); });
  $("vmFVendor").addEventListener("change", e => { state.fVendor = e.target.value; renderModal(); });
  const close = () => { state.open = false; renderModal(); };
  $("vmClose").addEventListener("click", close);
  $("vmDownload").addEventListener("click", downloadCsv);
  $("vmModal").addEventListener("click", e => { if (e.target.id === "vmModal") close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && state.open) close(); });
  document.addEventListener("filterschange", () => { state.animate = true; render(); });
  render();

  // monthly trend for the KIGS dashboard card (Apr–Nov)
  (window.KIGS_TREND = window.KIGS_TREND || {}).vmCard = () => {
    const g = $("gstinFilter").value, list = VENDORS.filter(v => g === "all" || v.recipient === g);
    const count = out => [0, 1, 2, 3, 4, 5, 6, 7].map(m => list.reduce((n, v) => n + v.events.filter((e, i) => i && e.date.getMonth() === m + 3 && (e.status !== "Active") === out).length, 0));
    return { unit: "n", series: [{ name: "Left Active", c: "#d64545", vals: count(true) }, { name: "Re-activated", c: "#2e9e5b", vals: count(false) }] };
  };
})();
