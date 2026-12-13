// =====================================================================
// Delay in Availment of GST Input Tax Credit
// Bar chart: pending ITC (₹ Cr) by delay bucket – Same month, 1–2 months, 3–6 months, > 6 months, Beyond 16(4).
// Heatmap: PR booking month × the same delay buckets, values in ₹ L.
// "Beyond 16(4)" = ITC of FY 2025-26 not availed by the Section 16(4) cut-off (30 Nov 2026).
// Sample data below is generated (seeded) – replace buildSample() with real data.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  const BUCKETS = [
    { key: "b1", label: "Same month", color: "#2e9e5b" },
    { key: "b2", label: "1–2 months", color: "#8fbf3a" },
    { key: "b3", label: "3–6 months", color: "#e9b300" },
    { key: "b4", label: "> 6 months", color: "#ef7d22" },
    { key: "b5", label: "Beyond 16(4)", color: "#d64545" },
  ];
  const GSTINS = ["27AABCX1234F1Z5", "29AABCX1234F1Z1", "07AABCX1234F1Z9"], GSTIN_SHARE = [0.5, 0.3, 0.2];
  const MONTHS = ["Jan 2026", "Feb 2026", "Mar 2026", "Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026", "Nov 2026"];   // PR booking months
  const AGE = m => MONTHS.length - m;                         // months from the booking month to Dec 2026
  const FY25_LAST = 2;                                        // index of Mar 2026: booked up to here = FY 2025-26

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // rows: {gstin, m (booking month index), vals: ₹ L per bucket}
  function buildSample(seed) {
    const r = rng(seed), rows = [];
    GSTINS.forEach((g, gi) => MONTHS.forEach((_, m) => {
      const w = [0.46, 0.26, 0.16, 0.08, 0.06].map(x => x * (0.7 + r() * 0.6)), sw = w.reduce((s, x) => s + x, 0);      // every month has a value in every bucket
      const total = (16 + r() * 12) * GSTIN_SHARE[gi];
      rows.push({ gstin: g, m, vals: w.map(x => (x / sw) * total) });
    }));
    return rows;
  }
  const SAMPLE = { invoice: buildSample(2026), return: buildSample(2027) };            // by period basis: invoice date month / PR return period month
  const state = { basis: "invoice", view: "chart", drill: null, vgstin: "all" };
  const data = () => { const g = $("gstinFilter") ? $("gstinFilter").value : "all"; return SAMPLE[state.basis].filter(x => g === "all" || x.gstin === g); };
  const sumBuckets = rows => BUCKETS.map((_, i) => rows.reduce((s, x) => s + x.vals[i], 0));
  const cr = v => `₹ ${(v / 100).toFixed(2)} Cr`;

  // status for the cards: how much of the pending ITC is more than 6 months old or past the 16(4) cut-off
  function setStatus(sums) {
    const tot = sums.reduce((s, x) => s + x, 0), old = tot ? (sums[3] + sums[4]) / tot : 0;
    (window.KPI_STATUS = window.KPI_STATUS || {})["delayCard"] = old > 0.2 ? "bad" : old > 0.1 ? "warn" : "ok";
  }

  // ---------- section card ----------
  function renderCard() {
    if (!$("delayCardValue")) return;
    const sums = sumBuckets(data()), tot = sums.reduce((s, x) => s + x, 0);
    setStatus(sums);
    $("delayCardValue").textContent = cr(tot);
    $("delayCardStack").innerHTML = BUCKETS.map((b, i) => `<i style="width:${tot ? sums[i] / tot * 100 : 0}%;background:${b.color}" title="${b.label}: ${cr(sums[i])}"></i>`).join("");
    $("delayCardSub").innerHTML = `<table class="blk-legend">${[BUCKETS.slice(0, 3), BUCKETS.slice(3)].map(row => `<tr>${row.map(b => `<td><i style="background:${b.color}"></i>${b.label}</td>`).join("")}</tr>`).join("")}</table>`;
  }

  // ---------- bar chart ----------
  function renderChart(sums) {
    const W = 900, H = 330, L = 64, R = 16, T = 26, B = 46, iw = W - L - R, ih = H - T - B;
    const maxCr = Math.max(...sums) / 100, step = [0.1, 0.2, 0.25, 0.5, 1, 2, 5].find(s => maxCr / s <= 5) || 5, top = Math.ceil(maxCr / step) * step || step;
    const y = v => T + ih - (v / top) * ih, slot = iw / BUCKETS.length, bw = Math.min(110, slot * 0.6);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="delay-svg" role="img" aria-label="Pending ITC by delay bucket">`;
    for (let v = 0; v <= top + 1e-9; v += step) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e6eaf2"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#5b6477">${v.toFixed(2)}</text>`;
    s += `<text transform="translate(16 ${T + ih / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="#5b6477">Pending ITC (₹ Cr)</text>`;
    BUCKETS.forEach((b, i) => {
      const v = sums[i] / 100, x = L + slot * i + (slot - bw) / 2;
      s += `<g><title>${b.label}: ${cr(sums[i])}</title><rect x="${x}" y="${y(v)}" width="${bw}" height="${T + ih - y(v)}" rx="4" fill="${b.color}"/>
        <text x="${x + bw / 2}" y="${y(v) - 7}" text-anchor="middle" font-size="12" font-weight="500" fill="#1c2233">${v.toFixed(2)}</text>
        <text x="${x + bw / 2}" y="${H - 18}" text-anchor="middle" font-size="12" fill="#414a5e">${b.label}</text></g>`;
    });
    $("delayChart").innerHTML = s + "</svg>";
  }

  // ---------- heatmap: booking month × delay bucket, ₹ L ----------
  function renderHeatmap(rows) {
    const grid = MONTHS.map((_, m) => BUCKETS.map((_, i) => rows.filter(x => x.m === m).reduce((s, x) => s + x.vals[i], 0)));
    const max = Math.max(1e-9, ...grid.flat());
    const cell = (v, ok) => {
      if (!ok || v <= 0.005) return `<td class="hm-cell empty">–</td>`;
      const t = Math.sqrt(v / max), hue = 130 - t * 130, light = 50 + 6 * Math.sin(Math.PI * t), sat = 70 - Math.max(0, hue - 60) / 70 * 15, fg = hue < 25 ? "#fff" : "#1c2233";
      return `<td class="hm-cell" style="background:hsl(${hue} ${sat}% ${light}%);color:${fg}" title="${v.toFixed(2)} L">${v.toFixed(1)}</td>`;
    };
    const colTot = BUCKETS.map((_, i) => grid.reduce((s, r) => s + r[i], 0));
    $("delayHeatmap").innerHTML = `<thead><tr><th>${state.basis === "invoice" ? "Invoice month" : "PR return period month"}</th>${BUCKETS.map(b => `<th><i class="dot" style="background:${b.color}"></i>${b.label}</th>`).join("")}<th class="num">Total</th></tr></thead>
      <tbody>${MONTHS.map((mn, m) => `<tr><td class="vname"><b>${mn}</b></td>${grid[m].map((v, i) => cell(v, true)).join("")}<td class="num"><b>${grid[m].reduce((s, x) => s + x, 0).toFixed(1)}</b></td></tr>`).join("")}</tbody>
      <tfoot><tr><td class="vname"><b>Total</b></td>${colTot.map(v => `<td class="num"><b>${v.toFixed(1)}</b></td>`).join("")}<td class="num"><b>${colTot.reduce((s, x) => s + x, 0).toFixed(1)}</b></td></tr></tfoot>`;
  }

  function renderTable(sums) {
    const tot = sums.reduce((s, x) => s + x, 0);
    $("delayTable").innerHTML = `<thead><tr><th>Delay bucket</th><th>Pending ITC (₹ L)</th><th>Pending ITC (₹ Cr)</th><th>Share</th></tr></thead>
      <tbody>${BUCKETS.map((b, i) => `<tr class="clickable" data-key="${b.key}" title="Open the vendors in this bucket"><td><i class="dot" style="background:${b.color}"></i>${b.label}</td><td>${sums[i].toFixed(1)}</td><td>${(sums[i] / 100).toFixed(2)}</td><td>${tot ? (sums[i] / tot * 100).toFixed(1) : "0.0"}%</td></tr>`).join("")}</tbody>
      <tfoot><tr><td><b>Total</b></td><td><b>${tot.toFixed(1)}</b></td><td><b>${(tot / 100).toFixed(2)}</b></td><td><b>100%</b></td></tr></tfoot>`;
  }


  // ---------- deeper table: the vendors / invoices behind one delay bucket ----------
  const REASONS = [
    ["Invoice booked and claimed in the same return period", "Awaiting vendor e-invoice", "Quick approval pending"],
    ["Invoice not in GSTR-2B", "Vendor filed GSTR-1 late", "Approval pending with business"],
    ["Vendor GSTR-1 not filed", "Mismatch in GSTR-2B vs PR", "Disputed invoice"],
    ["Vendor not responding", "Goods / service receipt not confirmed", "Blocked pending reconciliation"],
    ["Time-barred under Section 16(4)", "ITC lapsed – claim not filed in time", "Vendor GSTR-1 filed after cut-off"],
  ];
  const VENDORS = (() => {
    const r = rng(404), L = "ABCDEFGHJKLMNPQRSTUVWXYZ", D = "0123456789", st = ["27", "29", "07", "33", "24", "06"], pick = a => a[Math.floor(r() * a.length)];
    return Array.from({ length: 14 }, (_, i) => {
      const pan = Array.from({ length: 5 }, () => pick(L)).join("") + Array.from({ length: 4 }, () => pick(D)).join("") + pick(L);
      return { name: `Vendor ${i + 1}`, pan, gstin: `${pick(st)}${pan}1Z${pick(L + D)}` };
    });
  })();
  function drillRows(idx) {                               // every row of the bucket, all vendor GSTINs (value ₹ L)
    const out = [];
    data().forEach(row => {
      const r = rng(1000 + row.m * 31 + GSTINS.indexOf(row.gstin) * 7 + idx * 101 + (state.basis === "invoice" ? 0 : 5000)), n = 1 + Math.floor(r() * 3);
      const w = Array.from({ length: n }, () => 0.3 + r()), sw = w.reduce((s, x) => s + x, 0);
      w.forEach(x => {
        const v = VENDORS[Math.floor(r() * VENDORS.length)];
        out.push({ vendor: v.name, pan: v.pan, vgstin: v.gstin, inv: `${v.name.replace("Vendor ", "V")}/${MONTHS[row.m].slice(-2)}-${String(Math.floor(r() * 9000) + 1000)}`, value: row.vals[idx] * x / sw, reason: pick(REASONS[idx], r) });
      });
    });
    return out;
  }
  function pick(a, r) { return a[Math.floor(r() * a.length)]; }
  const esc = v => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;");

  function renderDrill() {
    const idx = BUCKETS.findIndex(b => b.key === state.drill); if (idx < 0) return;
    const all = drillRows(idx), tot = all.reduce((s, x) => s + x.value, 0), opts = [...new Set(all.map(x => x.vgstin))].sort();
    if (state.vgstin !== "all" && !opts.includes(state.vgstin)) state.vgstin = "all";
    $("delayVgstin").innerHTML = `<option value="all">All</option>` + opts.map(g => `<option${g === state.vgstin ? " selected" : ""}>${g}</option>`).join("");
    const rows = all.filter(x => state.vgstin === "all" || x.vgstin === state.vgstin).sort((a, b) => b.value - a.value), shown = rows.reduce((s, x) => s + x.value, 0);
    $("delayDrillTitle").innerHTML = `<i class="dot" style="background:${BUCKETS[idx].color}"></i>${BUCKETS[idx].label} – Vendors (₹ L)`;
    $("delayDrillTable").innerHTML = `<thead><tr><th>Vendor</th><th>Vendor PAN</th><th>Vendor GSTIN</th><th>Invoice</th><th>Value (₹ L)</th><th>Share</th><th>Reason</th></tr></thead>
      <tbody>${rows.map(x => `<tr><td>${esc(x.vendor)}</td><td class="mono">${x.pan}</td><td class="mono">${x.vgstin}</td><td class="mono">${esc(x.inv)}</td><td><b>${x.value.toFixed(2)}</b></td><td>${tot ? (x.value / tot * 100).toFixed(1) : "0.0"}%</td><td>${esc(x.reason)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td colspan="4"><b>Total (${rows.length} invoices)</b></td><td><b>${shown.toFixed(2)}</b></td><td><b>${tot ? (shown / tot * 100).toFixed(1) : "0.0"}%</b></td><td></td></tr></tfoot>`;
  }

  // the lineage bar goes one step deeper while a bucket is open: … › Detail › Same month
  function crumb(on) {
    const lin = document.querySelector(".lineage"); if (!lin) return;
    let sub = lin.querySelector(".lin-delay-bucket"), prev = lin.querySelector(".lin-delay-prev");
    if (on) {
      if (!sub) {
        const cur = lin.querySelector(".lin-step.current"); if (!cur) return;
        prev = document.createElement("a"); prev.className = cur.className.replace(" current", "") + " lin-delay-prev"; prev.href = "#"; prev.style.zIndex = cur.style.zIndex; prev.innerHTML = cur.innerHTML; prev.removeAttribute("aria-current"); cur.replaceWith(prev);
        sub = document.createElement("span"); sub.className = "lin-step current lin-delay-bucket"; sub.setAttribute("aria-current", "page"); sub.style.zIndex = Math.max(1, (+prev.style.zIndex || 5) - 1);
        sub.innerHTML = "<small>Delay bucket</small><b></b>"; lin.appendChild(sub);
      }
      sub.querySelector("b").textContent = BUCKETS.find(b => b.key === state.drill).label;
    } else if (sub && prev) {
      const cur = document.createElement("span"); cur.className = prev.className.replace(" lin-delay-prev", "") + " current"; cur.setAttribute("aria-current", "page"); cur.style.zIndex = prev.style.zIndex; cur.innerHTML = prev.innerHTML;
      prev.replaceWith(cur); sub.remove();
    }
  }
  function setDrill(key) { state.drill = key; state.vgstin = "all"; render(); crumb(!!key); }
  document.addEventListener("click", e => {
    const row = e.target.closest("#delayTable tbody tr[data-key]"); if (row) return setDrill(row.dataset.key);
    if (e.target.closest("#delayDrillBack, .lin-delay-prev")) { e.preventDefault(); setDrill(null); return; }
    const back = e.target.closest(".lineage .lin-back"); if (back && state.drill) { e.preventDefault(); setDrill(null); }
  });
  if ($("delayVgstin")) $("delayVgstin").addEventListener("change", e => { state.vgstin = e.target.value; render(); });

  function render() {
    const rows = data(), sums = sumBuckets(rows);
    renderCard();
    if ($("delayChart")) {
      renderChart(sums); renderHeatmap(rows); renderTable(sums);
      const drilling = state.view === "table" && state.drill;
      $("delayChartView").hidden = state.view !== "chart"; $("delayTableView").hidden = state.view !== "table" || !!drilling; $("delayDrillTableView").hidden = !drilling;
      if (drilling) renderDrill();
      $("delayHeatTitle").textContent = `${state.basis === "invoice" ? "Invoice" : "PR return period"} Month × Delay (₹ L)`;
    }
  }
  [["delayBasisToggle", "basis"], ["delayViewToggle", "view"]].forEach(([id, key]) => {
    const seg = $(id); if (!seg) return;
    seg.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
      state[key] = b.dataset.value; if (key === "view" && state.view === "chart" && state.drill) { state.drill = null; crumb(false); } render();
    });
  });
  document.addEventListener("filterschange", render);
  render();
})();
