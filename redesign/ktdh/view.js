// KTDH – Chart | Table switch for a KPI. The chart and a summary table (same numbers, one row per bar)
// share the chart panel; each module draws its own summary table into  table.gf-sum  and calls apply().
window.KTDH_VIEW = {
  control: `<div class="control"><span class="control-label">View</span><div class="seg gf-view"><button data-vw="chart" class="on">Chart</button><button data-vw="table">Table</button></div></div>`,
  wrap: `<div class="table-scroll gf-sum-wrap" hidden><table class="table gf-sum"></table></div>`,
  apply(root) {
    const vw = root.dataset.vw || "chart", chart = root.querySelector(".gf-chart, .at-chart"), wrap = root.querySelector(".gf-sum-wrap");
    root.querySelectorAll(".gf-view button").forEach(b => b.classList.toggle("on", b.dataset.vw === vw));
    if (chart) chart.style.display = vw === "table" ? "none" : "";
    if (wrap) wrap.hidden = vw !== "table";
  },
};
// First level of a KPI's table: Direct Tax and Indirect Tax rows. Click one to open its entries, "← All tax types" to go back.
window.KTDH_GROUP = {
  NAMES: ["Direct Tax", "Indirect Tax"],
  inGroup: (grp, indirect) => !grp || (grp === "Indirect Tax") === indirect,
  summary(root, head, groups) {                                   // groups = [[name, [cells…]], …]
    root.querySelector(".gf-status").innerHTML = "";
    const stop = !!window.KTDH_STOP_AT_TAX_TYPE;                     // CXO: the Direct / Indirect table is the last step for now
    const t = root.querySelector(".gf-table"); t.classList.remove("lit-table", "rf-table");
    t.innerHTML = `<thead><tr><th>Tax type</th>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${groups.map(([n, cells]) =>
      `<tr${stop ? "" : ` class="grp-row" data-grp="${n}" tabindex="0" title="Open ${n} entries"`}><td><b>${n}</b>${stop ? "" : " &rsaquo;"}</td>${cells.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody>`;
    root.querySelector(".gf-more").innerHTML = stop ? "" : `<span class="hint">Click a tax type to open its entries</span>`;
    root.querySelector(".gf-scope").textContent = stop ? "Direct and indirect tax" : "Direct and indirect tax · click a row to open its entries";
  },
  back(root) { root.querySelector(".gf-status").insertAdjacentHTML("afterbegin", `<button class="btn-outline gf-grp-back" type="button">&larr; All tax types</button>`); },
};
// the lineage bar goes one step deeper while a tax type is open: … › Table › Direct Tax
KTDH_GROUP.crumb = name => {
  const lin = document.querySelector(".lineage"); if (!lin) return;
  let grp = lin.querySelector(".lin-group"), tbl = lin.querySelector(".lin-table");
  if (name) {
    if (!grp) {
      const cur = lin.querySelector(".lin-step.current"); if (!cur) return;
      tbl = document.createElement("a"); tbl.className = "lin-step lin-table"; tbl.href = "#"; tbl.style.zIndex = cur.style.zIndex; tbl.innerHTML = cur.innerHTML; cur.replaceWith(tbl);
      grp = document.createElement("span"); grp.className = "lin-step current lin-group"; grp.setAttribute("aria-current", "page");
      grp.style.zIndex = Math.max(1, (+tbl.style.zIndex || 5) - 1); grp.innerHTML = "<small>Tax type</small><b></b>"; lin.appendChild(grp);
    }
    grp.querySelector("b").textContent = name;
  } else if (grp && tbl) {
    const cur = document.createElement("span"); cur.className = "lin-step current"; cur.setAttribute("aria-current", "page"); cur.style.zIndex = tbl.style.zIndex; cur.innerHTML = tbl.innerHTML;
    tbl.replaceWith(cur); grp.remove();
  }
};
document.addEventListener("click", e => {                         // open or close a tax-type group
  const r = e.target.closest(".grp-row"), b = e.target.closest(".gf-grp-back, .lin-table"), root = (r || b) && ((r || b).closest(".ktdh-detail") || document.querySelector(".ktdh-detail"));
  if (!root) return;
  if (b && b.classList.contains("lin-table")) e.preventDefault();
  const name = r ? r.dataset.grp : null;
  root.dispatchEvent(new CustomEvent("kgroup", { detail: name })); KTDH_GROUP.crumb(name);
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.classList && e.target.classList.contains("grp-row")) e.target.click(); });
document.addEventListener("click", e => {            // one listener serves every KPI on the page
  const b = e.target.closest(".gf-view button"); if (!b) return;
  const root = b.closest(".ktdh-detail"); if (!root) return;
  root.dataset.vw = b.dataset.vw; KTDH_VIEW.apply(root);
});

// Small preview of a KPI's chart, drawn inside its section-page card (above "View details").
//   bars(card, groups, {max})  groups = [[{v,c}, …], …]  one cluster per group (v null = no bar)
//   range(card, steps)         steps  = [{lo,hi,c}, …]   floating bars (waterfall)
//   line(card, values, color)  a trend line with dots
//   stack(card, parts)         parts  = [{v,c,l}, …]     one stacked bar with a legend
window.KTDH_MINI = (() => {
  const W = 400, H = 52, P = 4;
  const slot = card => {
    let el = card.querySelector(".kpi-mini");
    if (!el) { el = document.createElement("div"); el.className = "kpi-mini"; const more = card.querySelector(".kpi-more"); more ? more.before(el) : card.appendChild(el); }
    return el;
  };
  const svg = inner => `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${inner}<line x1="0" x2="${W}" y1="${H - P}" y2="${H - P}" stroke="#dfe5f0"/></svg>`;
  return {
    bars(card, groups, o = {}) {
      const max = o.max || Math.max(0.0001, ...groups.flat().map(b => b.v || 0)), n = groups.length, gw = W / n;
      let s = "";
      groups.forEach((g, i) => { const k = g.length, bw = Math.min(24, gw * 0.7 / k);
        g.forEach((b, j) => { if (b.v == null) return; const h = Math.max(2, (H - 2 * P) * b.v / max);
          s += `<rect x="${gw * i + gw / 2 - bw * k / 2 + bw * j + 0.5}" y="${H - P - h}" width="${bw - 1}" height="${h}" rx="1.5" fill="${b.c}"/>`; }); });
      slot(card).innerHTML = svg(s);
    },
    range(card, steps) {
      const max = Math.max(...steps.map(x => x.hi), 0.0001), n = steps.length, gw = W / n, bw = Math.min(48, gw * 0.62);
      slot(card).innerHTML = svg(steps.map((x, i) => { const y1 = H - P - (H - 2 * P) * x.hi / max, y0 = H - P - (H - 2 * P) * x.lo / max;
        return `<rect x="${gw * i + (gw - bw) / 2}" y="${y1}" width="${bw}" height="${Math.max(2, y0 - y1)}" rx="2" fill="${x.c}"/>`; }).join(""));
    },
    line(card, vals, color = "#005EB8") {
      const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1, n = vals.length;
      const pt = (v, i) => [P + (W - 2 * P) * i / Math.max(1, n - 1), P + 4 + (H - 2 * P - 12) * (1 - (v - lo) / span)];
      const pts = vals.map(pt);
      slot(card).innerHTML = svg(`<polyline points="${pts.map(p => p.join(",")).join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>` + pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="2.6" fill="${color}"/>`).join(""));
    },
    // lines(card, series, o): series = [{name, vals:[…|null], c, dots?:[colour per point]}], one shared scale; null breaks the line.
    //   o.labels = a label per point (hover title), o.fmt = value formatter, o.legend = [{c, l}] shown at the right of the preview
    lines(card, series, o = {}) {
      const all = series.flatMap(x => x.vals).filter(v => v != null); if (!all.length) { slot(card).innerHTML = ""; return; }
      const min = Math.min(...all), max = Math.max(...all), pad = (max - min) * 0.12 || 1;      // o.auto: scale to the data (amounts, counts)
      const lo = o.auto ? min - pad : Math.max(0, min - 6), hi = o.auto ? max + pad : Math.min(100, max + 6), span = hi - lo || 1, n = Math.max(...series.map(x => x.vals.length));
      const fmt = o.fmt || (v => v.toFixed(1) + "%"), step = (W - 2 * P - 4) / Math.max(1, n - 1);
      const pt = (v, i) => [P + 2 + step * i, P + 3 + (H - 2 * P - 8) * (1 - (v - lo) / span)];
      let out = "", dots = "", hits = "";            // all lines are drawn first, then the nodes on top of them
      series.forEach(x => {
        let seg = [];
        const flush = () => { if (seg.length > 1) out += `<polyline points="${seg.map(p => p.join(",")).join(" ")}" fill="none" stroke="${x.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`; seg = []; };
        x.vals.forEach((v, i) => { if (v == null) { flush(); return; } const p = pt(v, i); seg.push(p); dots += `<circle cx="${p[0]}" cy="${p[1]}" r="3.4" fill="${x.dots ? x.dots[i] : x.c}" stroke="#fff" stroke-width="1"/>`; });
        flush();
      });
      for (let i = 0; i < n; i++) {                                  // one hover band per point: shows every series' value for that period
        const rows = series.filter(x => x.vals[i] != null).map(x => `<span><i style="background:${x.dots ? x.dots[i] : x.c}"></i>${x.name ? x.name + " " : ""}<b>${fmt(x.vals[i])}</b></span>`).join("");
        if (!rows) continue;
        const cx = P + 2 + step * i;
        hits += `<rect class="mini-hit" x="${cx - step / 2}" y="0" width="${step}" height="${H}" fill="transparent" data-tip="${(((o.labels || [])[i] ? `<em>${o.labels[i]}</em>` : "") + rows).replace(/"/g, "&quot;")}"/>`;
      }
      const el = slot(card);
      el.innerHTML = `<div class="kpi-mini-plot">${svg(out + dots + hits)}</div>` + (o.legend ? `<div class="kpi-mini-key">${o.legend.map(l => `<span><i style="background:${l.c}"></i>${l.l}</span>`).join("")}</div>` : "");
      el.classList.toggle("has-key", !!o.legend);
    },
    stack(card, parts) {
      const tot = parts.reduce((a, p) => a + p.v, 0) || 1; let x = 0;
      slot(card).innerHTML = `<svg viewBox="0 0 ${W} 22" preserveAspectRatio="none" aria-hidden="true">${parts.map(p => { const w = W * p.v / tot, r = `<rect x="${x}" y="2" width="${Math.max(0, w - 1.5)}" height="18" rx="3" fill="${p.c}"/>`; x += w; return r; }).join("")}</svg>
        <div class="kpi-mini-leg">${parts.map(p => `<span><i style="background:${p.c}"></i>${p.l}</span>`).join("")}</div>`;
    },
  };
})();

// hover tooltip for the preview lines (one element shared by every card)
(() => {
  let tip;
  const show = (e, t) => { if (!tip) { tip = document.createElement("div"); tip.className = "kpi-mini-tip"; document.body.appendChild(tip); }
    tip.innerHTML = t; tip.style.display = "block"; const r = tip.getBoundingClientRect();
    tip.style.left = Math.min(innerWidth - r.width - 8, e.clientX + 12) + "px"; tip.style.top = Math.max(8, e.clientY - r.height - 12) + "px"; };
  document.addEventListener("mousemove", e => { const h = e.target.closest && e.target.closest(".mini-hit"); if (h) show(e, h.dataset.tip); else if (tip) tip.style.display = "none"; });
})();
