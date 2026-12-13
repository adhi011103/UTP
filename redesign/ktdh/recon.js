// =====================================================================
// Credits & Reconciliation – GSTR-2B vs Purchase Register (PR)
// Clustered bar chart (PR ITC vs 2B ITC per match bucket) + table view.
// Popup:
//   Exact match / Only in 2B / Only in PR → invoice table
//   Probable match / Mismatch → sub-category chart + table → invoice table
// Status always equals the bucket (x-axis) the invoice belongs to.
// Sample data below is generated (seeded) – replace buildSample() with real data.
// =====================================================================
(() => {
  const $ = id => document.getElementById(id);
  // sub-categories shown inside the popup for these buckets
  const PROBABLE_SUBS = [
    { key: "taxable", label: "Taxable value mismatch" },
    { key: "taxamt", label: "Tax amount mismatch" },
    { key: "rate", label: "Rate mismatch" },
    { key: "invno", label: "Invoice no. format" },
    { key: "date", label: "Date mismatch" },
  ];
  const MISMATCH_SUBS = [
    { key: "value", label: "Value mismatch" },
    { key: "taxrate", label: "Tax rate mismatch" },
    { key: "gstin", label: "GSTIN mismatch" },
    { key: "pos", label: "POS mismatch" },
  ];
  const BUCKETS = [
    { key: "exact", label: "Exact match", status: "Matched", reasons: ["Matched"] },
    { key: "probable", label: "Probable match", status: "Probable match", subs: PROBABLE_SUBS },
    { key: "mismatch", label: "Mismatch", status: "Mismatch", subs: MISMATCH_SUBS },
    { key: "only2b", label: "Only in 2B", status: "Only in 2B", reasons: ["Not booked in PR", "Booked in a later period", "Expense not eligible – not booked"] },
    { key: "onlypr", label: "Only in PR", status: "Only in PR", reasons: ["Vendor has not filed GSTR-1", "Vendor filed in a later period", "Wrong GSTIN in vendor GSTR-1"] },
  ];
  // target PR / 2B ITC per bucket, ₹ Cr (sample)
  const TARGET = { exact: [2.62, 2.62], probable: [0.34, 0.33], mismatch: [0.21, 0.18], only2b: [0, 0.12], onlypr: [0.15, 0] };
  const SERIES = [{ key: "pr", label: "PR ITC", color: "#005EB8" }, { key: "b2", label: "2B ITC", color: "#5b8def" }];
  const GSTINS = ["27AABCX1234F1Z5", "29AABCX1234F1Z1", "07AABCX1234F1Z9"];

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function buildSample() {
    const r = rng(7), rows = [];
    const pick = a => a[Math.floor(r() * a.length)];
    const L = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const vendors = Array.from({ length: 25 }, (_, i) => {
      const st = pick(["27", "29", "07", "33", "24", "36", "09"]);
      const pan = Array.from({ length: 5 }, () => pick(L)).join("") + String(1000 + Math.floor(r() * 9000)) + pick(L);
      return { name: `Vendor ${i + 1}`, gstin: `${st}${pan}1Z${pick(L)}`, w: Math.exp(-0.12 * i), seq: 0 };
    });
    const wSum = vendors.reduce((s, v) => s + v.w, 0);
    const RATES = [5, 12, 18, 18, 18, 28];
    const other = { 28: 18, 18: 12, 12: 18, 5: 12 };
    BUCKETS.forEach(b => {
      const n = b.key === "exact" ? 900 : b.key === "probable" ? 160 : 90;
      const raw = [];
      for (let i = 0; i < n; i++) {
        let u = r() * wSum, v = vendors[0];
        for (const x of vendors) { v = x; if ((u -= x.w) <= 0) break; }
        const rate = pick(RATES), taxable = 1 + r() * 9;
        const subObj = b.subs ? pick(b.subs) : null, sub = subObj && subObj.key;
        const reason = subObj ? subObj.label : pick(b.reasons);
        let prRate = rate, b2Rate = rate, pr = taxable * rate / 100, b2 = pr;
        const off = b.key === "probable" ? 0.97 + r() * 0.025 : 0.75 + r() * 0.2; // probable = small gap, mismatch = large
        if (sub === "taxable" || sub === "taxamt" || sub === "value") b2 = pr * off;      // amounts differ
        if (sub === "rate" || sub === "taxrate") { b2Rate = other[rate]; b2 = taxable * b2Rate / 100; } // rate differs
        // gstin / pos: amounts agree, but vendor GSTIN or place of supply in 2B differs from PR
        if (b.key === "only2b") { pr = 0; prRate = null; }
        if (b.key === "onlypr") { b2 = 0; b2Rate = null; }
        raw.push({ vendor: v.name, supplierGstin: v.gstin, invNo: `${v.name.replace("Vendor ", "V")}/26-27/${String(++v.seq).padStart(4, "0")}`,
          gstin: pick(GSTINS), bucket: b.key, sub, reason, status: b.status, taxable, pr, b2, prRate, b2Rate });
      }
      // scale amounts (₹ L) so the bucket's PR (or 2B) ITC matches its target; PR and 2B scale together
      const [tp, tb] = TARGET[b.key];
      const key = tp ? "pr" : "b2", f = (tp || tb) * 100 / raw.reduce((s, x) => s + x[key], 0);
      raw.forEach(x => { x.taxable *= f; x.pr *= f; x.b2 *= f; rows.push(x); });
    });
    return rows;
  }
  const ALL = buildSample();
  // per-GSTIN figures for the Upcoming Dues list (₹ L)
  window.KPI = window.KPI || {};
  KPI.recon = g => { const r = ALL.filter(x => x.gstin === g);
    return { unmatched: r.filter(x => x.bucket !== "exact").reduce((s, x) => s + x.pr, 0),
             onlyPr: r.filter(x => x.bucket === "onlypr").reduce((s, x) => s + x.pr, 0) }; };

  const state = { view: "chart", bucket: null, sub: null, animate: true };
  const fmtCr = l => (l / 100).toFixed(2);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const data = () => { const g = $("gstinFilter").value; return ALL.filter(x => g === "all" || x.gstin === g); };
  const sum = (rows, k) => rows.reduce((s, x) => s + x[k], 0);
  const groupTotals = (rows, groups, field) => groups.map(g => {
    const l = rows.filter(x => x[field] === g.key);
    return { ...g, pr: sum(l, "pr"), b2: sum(l, "b2"), n: l.length };
  });

  // Clustered bar chart. div = 100 → ₹ Cr, 1 → ₹ L. attr = data attribute put on bars.
  function clusterChart(el, t, { div, unit, attr, animate }) {
    const W = 760, H = 300, L = 54, B = 40, T = 16;
    const max = Math.max(...t.flatMap(b => [b.pr, b.b2])) / div || 1;
    const nice = [0.1, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100];
    const step = nice.find(s => max / s <= 6) || 100;
    const top = Math.ceil(max / step) * step;
    const dec = step < 1 ? 2 : 0;
    const y = v => T + (H - T - B) * (1 - v / top);
    const gw = (W - L - 10) / t.length, bw = Math.min(46, gw * 0.3);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="recon-svg" role="img">`;
    for (let v = 0; v <= top + 1e-9; v += step) {
      s += `<line x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ytick">${v.toFixed(dec)}</text>`;
    }
    s += `<text transform="translate(14 ${(H - B) / 2}) rotate(-90)" class="yaxis">${unit}</text>`;
    t.forEach((b, i) => {
      const cx = L + gw * i + gw / 2;
      SERIES.forEach((se, j) => {
        const v = b[se.key] / div, x = cx - bw - 3 + j * (bw + 6), h = y(0) - y(v);
        s += `<g class="rbar" ${attr}="${b.key}"><title>${b.label} · ${se.label}: ${unit} ${v.toFixed(2)}</title>
          <rect x="${x}" y="${y(v)}" width="${bw}" height="${Math.max(h, 0)}" fill="${se.color}" rx="2"/>
          <text x="${x + bw / 2}" y="${y(v) - 5}" class="bval">${v.toFixed(2)}</text></g>`;
      });
      s += `<text x="${cx}" y="${H - B + 18}" class="xtick" ${attr}="${b.key}">${b.label}</text>`;
    });
    el.innerHTML = s + `</svg>`;
    el.classList.toggle("animate", !!animate);
  }

  function renderTable(t) {
    $("reconTable").innerHTML = `<thead><tr><th>Bucket</th><th>PR ITC (₹ Cr)</th><th>2B ITC (₹ Cr)</th></tr></thead><tbody>
      ${t.map(b => `<tr class="clickable" data-bucket="${b.key}"><td>${b.label}</td><td>${fmtCr(b.pr)}</td><td>${fmtCr(b.b2)}</td></tr>`).join("")}
      </tbody><tfoot><tr><td>Total</td><td>${fmtCr(sum(t, "pr"))}</td><td>${fmtCr(sum(t, "b2"))}</td></tr></tfoot>`;
  }

  // Rolled up on ITC value (₹), not invoice count
  const cr = l => `₹ ${fmtCr(l)} Cr`;
  const lak = l => `₹ ${l.toFixed(2)} L`;
  const amt = l => l >= 100 ? cr(l) : lak(l);
  const pc = (a, b) => b ? a / b * 100 : 0;

  function figures(rows) {
    const t = groupTotals(rows, BUCKETS, "bucket"), g = k => t.find(b => b.key === k);
    const tp = sum(t, "pr"), tb = sum(t, "b2");
    const matchedPr = g("exact").pr + g("probable").pr, matchedB2 = g("exact").b2 + g("probable").b2;
    return { t, g, tp, tb, matchedPr, matchedB2 };
  }

  function renderSummary(rows) {
    const { g, tp, tb, matchedPr, matchedB2 } = figures(rows);
    $("reconSummary").innerHTML = [
      ["Match % (PR value)", `${pc(matchedPr, tp).toFixed(1)}%`, `${cr(matchedPr)} of ${cr(tp)} PR ITC (exact + probable)`],
      ["Match % (2B value)", `${pc(matchedB2, tb).toFixed(1)}%`, `${cr(matchedB2)} of ${cr(tb)} 2B ITC (exact + probable)`],
      ["Only in PR (at risk)", cr(g("onlypr").pr), `${pc(g("onlypr").pr, tp).toFixed(1)}% of PR ITC · hold from GSTR-3B`],
      ["Only in 2B (unclaimed)", cr(g("only2b").b2), `${pc(g("only2b").b2, tb).toFixed(1)}% of 2B ITC · book in PR to claim`],
    ].map(([l, v, s]) => `<div class="kpi"><p class="kpi-label">${l}</p><p class="kpi-value">${v}</p><p class="kpi-sub">${s}</p></div>`).join("");

    // Overview page card
    const unmatched = g("mismatch").pr + g("onlypr").pr;
    const m = pc(matchedPr, tp);
    if ($("reconCardValue")) {
      $("reconCardValue").textContent = `${m.toFixed(1)}%`;
      $("reconCardMeter").style.width = `${m}%`;
      $("reconCardSub").textContent = `Unmatched ITC ₹ ${(unmatched / 100).toFixed(2)} Cr · ${pc(unmatched, tp).toFixed(1)}% of PR ITC`;
    }
  }

  // Rule-based narrative built from the current (filtered) data
  function renderInsights(rows) {
    const { g, tp, tb, matchedPr } = figures(rows);
    if (!tp) { $("reconNarrative").textContent = "No reconciliation data for this selection."; $("reconClaim").innerHTML = ""; return; }
    const top = (list, by) => {
      const m = new Map(); list.forEach(x => m.set(x[by], (m.get(x[by]) || 0) + Math.max(x.pr, x.b2)));
      return [...m.entries()].sort((a, b) => b[1] - a[1])[0] || ["–", 0];
    };
    const onlyPr = rows.filter(x => x.bucket === "onlypr"), onlyB2 = rows.filter(x => x.bucket === "only2b");
    const mis = rows.filter(x => x.bucket === "mismatch");
    const misPr = sum(mis, "pr"), misGap = sum(mis, "pr") - sum(mis, "b2");
    const subLabel = k => (MISMATCH_SUBS.find(s => s.key === k) || {}).label || k;
    const [misSub, misSubAmt] = top(mis, "sub");
    const [prVendor, prVendorAmt] = top(onlyPr, "vendor");
    const [b2Reason, b2ReasonAmt] = top(onlyB2, "reason");
    const cof = parseFloat($("cofFilter").value) || 0;
    const idleCost = g("only2b").b2 * cof / 100 / 12; // one month's cost of funds on unclaimed 2B credit

    $("reconNarrative").innerHTML =
      `<b>${pc(matchedPr, tp).toFixed(1)}%</b> of PR ITC (<b>${cr(matchedPr)}</b> of ${cr(tp)}) is matched with GSTR-2B ` +
      `– ${cr(g("exact").pr)} exact and ${amt(g("probable").pr)} probable. ` +
      `<b>${amt(g("onlypr").pr)}</b> sits only in PR and should not be claimed in GSTR-3B yet; ` +
      `${prVendor} alone accounts for ${amt(prVendorAmt)} (${pc(prVendorAmt, g("onlypr").pr).toFixed(0)}%) – follow up for GSTR-1 filing. ` +
      `Mismatches hold <b>${amt(misPr)}</b> of PR ITC with a net gap of ${amt(Math.abs(misGap))}; ` +
      `<b>${subLabel(misSub)}</b> is the main driver at ${amt(misSubAmt)} (${pc(misSubAmt, misPr).toFixed(0)}%). ` +
      `<b>${amt(g("only2b").b2)}</b> is available in 2B but not booked in PR – mostly “${b2Reason}” (${pc(b2ReasonAmt, g("only2b").b2).toFixed(0)}%); ` +
      `leaving it unclaimed costs about ${lak(idleCost)} a month at ${cof}% cost of funds.`;

    const safe = pc(matchedPr, tp);
    const color = safe >= 90 ? "#2e9e5b" : safe >= 75 ? "#e9b300" : "#d64545";
    $("reconClaim").innerHTML = `
      <span class="rec-label">Safe to claim in GSTR-3B</span>
      <span class="rec-value" style="color:${color}">${safe.toFixed(1)}%</span>
      <span class="rec-bar"><i style="width:${safe}%;background:${color}"></i></span>
      <span class="rec-sub">${cr(matchedPr)} of ${cr(tp)} PR ITC · hold ${amt(g("onlypr").pr + g("mismatch").pr)} until resolved</span>`;
  }

  // ---------- popup ----------
  let modalRows = [];
  const rate = v => v == null ? "–" : `${v}%`;

  function renderInvoices(rows) {
    const itc = x => Math.max(x.pr, x.b2);
    const total = sum(rows.map(x => ({ v: itc(x) })), "v");
    modalRows = rows.map(x => ({ ...x, share: total ? itc(x) / total * 100 : 0, delta: x.pr - x.b2 }))
      .sort((a, c) => c.taxable - a.taxable);
    $("reconModalTable").innerHTML = `<thead><tr><th>Vendor GSTIN</th><th>Invoice</th><th>Value (₹ L)</th><th>Share</th>
      <th>PR ITC (₹ L)</th><th>2B ITC (₹ L)</th><th>PR rate</th><th>2B rate</th><th>Delta (₹ L)</th><th>Reason</th><th>Status</th></tr></thead><tbody>
      ${modalRows.map(x => `<tr><td class="mono" title="${esc(x.vendor)}">${x.supplierGstin}<br><small>${esc(x.vendor)}</small></td>
        <td class="mono">${esc(x.invNo)}</td><td>${x.taxable.toFixed(2)}</td><td>${x.share.toFixed(1)}%</td>
        <td>${x.pr.toFixed(2)}</td><td>${x.b2.toFixed(2)}</td><td>${rate(x.prRate)}</td><td>${rate(x.b2Rate)}</td>
        <td class="${Math.abs(x.delta) < 0.005 ? "" : x.delta > 0 ? "neg" : "pos"}">${x.delta.toFixed(2)}</td>
        <td>${esc(x.reason)}</td><td><span class="status s-${x.bucket}">${esc(x.status)}</span></td></tr>`).join("")
        || `<tr><td colspan="11">No entries</td></tr>`}</tbody>`;
    return total;
  }

  function renderModal(animate) {
    const m = $("reconModal");
    if (!state.bucket) { m.hidden = true; document.body.classList.remove("modal-open"); return; }
    const b = BUCKETS.find(x => x.key === state.bucket);
    const inB = data().filter(x => x.bucket === b.key);
    const subLevel = b.subs && !state.sub;
    $("reconSubView").hidden = !subLevel;
    $("reconInvView").hidden = subLevel;
    $("reconDownload").hidden = subLevel;

    if (subLevel) {
      // level 1: sub-category chart + table
      modalRows = [];
      const t = groupTotals(inB, b.subs, "sub");
      clusterChart($("reconSubChart"), t, { div: 1, unit: "₹ L", attr: "data-sub", animate });
      $("reconSubTable").innerHTML = `<thead><tr><th>${b.label} sub-category</th><th>Invoices</th><th>PR ITC (₹ L)</th><th>2B ITC (₹ L)</th></tr></thead><tbody>
        ${t.map(s => `<tr class="clickable" data-sub="${s.key}"><td>${s.label}</td><td>${s.n}</td><td>${s.pr.toFixed(2)}</td><td>${s.b2.toFixed(2)}</td></tr>`).join("")}
        </tbody><tfoot><tr><td>Total</td><td>${inB.length}</td><td>${sum(t, "pr").toFixed(2)}</td><td>${sum(t, "b2").toFixed(2)}</td></tr></tfoot>`;
      $("reconTitle").innerHTML = `${b.label} <small>${inB.length} invoices · PR ₹ ${sum(inB, "pr").toFixed(2)} L · 2B ₹ ${sum(inB, "b2").toFixed(2)} L</small>`;
      $("reconNav").innerHTML = `<span class="hint">Click a bar or row to see its invoices</span>`;
    } else {
      // invoice level (whole bucket, or one sub-category)
      const sub = state.sub && b.subs && b.subs.find(s => s.key === state.sub);
      const rows = sub ? inB.filter(x => x.sub === sub.key) : inB;
      const total = renderInvoices(rows);
      $("reconTitle").innerHTML = `${sub ? sub.label : b.label} <small>${rows.length} invoices · ₹ ${total.toFixed(2)} L ITC</small>`;
      $("reconNav").innerHTML = sub
        ? `<button class="btn-outline" id="reconBack">&larr; Back to ${b.label}</button> <span class="crumb">${b.label} / ${sub.label}</span>` : "";
    }
    m.hidden = false; document.body.classList.add("modal-open");
  }

  function downloadCsv() {
    if (!modalRows.length) return;
    const b = BUCKETS.find(x => x.key === state.bucket);
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [["Bucket", "Vendor", "Vendor GSTIN", "Invoice", "Value (Rs L)", "Share %", "PR ITC (Rs L)", "2B ITC (Rs L)", "PR rate %", "2B rate %", "Delta (Rs L)", "Reason", "Status"].map(q).join(","),
      ...modalRows.map(x => [b.label, x.vendor, x.supplierGstin, x.invNo, x.taxable.toFixed(2), x.share.toFixed(1), x.pr.toFixed(2), x.b2.toFixed(2),
        x.prRate ?? "", x.b2Rate ?? "", x.delta.toFixed(2), x.reason, x.status].map(q).join(","))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `recon_${b.key}${state.sub ? "_" + state.sub : ""}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function render() {
    const rows = data(), t = groupTotals(rows, BUCKETS, "bucket");
    renderSummary(rows);
    renderInsights(rows);
    clusterChart($("reconChart"), t, { div: 100, unit: "₹ Cr", attr: "data-bucket", animate: state.animate });
    renderTable(t);
    $("reconChartView").hidden = state.view !== "chart";
    $("reconTableView").hidden = state.view !== "table";
    renderModal(false);
    state.animate = false;
  }

  // ---------- events ----------
  $("reconLegend").innerHTML = SERIES.map(s => `<span><i style="background:${s.color}"></i>${s.label}</span>`).join("");
  $("reconSubLegend").innerHTML = $("reconLegend").innerHTML;
  $("reconViewToggle").addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    [...e.currentTarget.children].forEach(c => c.classList.toggle("on", c === btn));
    state.view = btn.dataset.value; state.animate = true; render();
  });
  $("reconSection").addEventListener("click", e => {
    const el = e.target.closest("[data-bucket]"); if (!el) return;
    state.bucket = el.dataset.bucket; state.sub = null; renderModal(true);
  });
  const close = () => { state.bucket = null; state.sub = null; renderModal(); };
  $("reconModal").addEventListener("click", e => {
    if (e.target.id === "reconModal") return close();
    if (e.target.id === "reconBack") { state.sub = null; return renderModal(true); }
    const s = e.target.closest("[data-sub]");
    if (s) { state.sub = s.dataset.sub; renderModal(); }
  });
  $("reconClose").addEventListener("click", close);
  $("reconDownload").addEventListener("click", downloadCsv);
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !state.bucket) return;
    if (state.sub) { state.sub = null; renderModal(); } else close(); // Esc steps back one level
  });
  document.addEventListener("filterschange", () => { state.animate = true; render(); });
  window.addEventListener("hashchange", () => { if (location.hash.startsWith("#itc")) { state.animate = true; render(); } });
  render();
})();
