// =====================================================================
// KTDH KPI pages: cards + chart + AI Overview on the KPI page; the table goes one level deeper.
//  - Clicking the chart (a bar, column group, slice…) or "View table →" opens the deeper page
//    (same file, ?d=… in the address) which shows only the table, with one more step in the
//    lineage bar. A click on a bar carries its selection (e.g. the quarter) to the table.
//  - The deeper page rebuilds the KPI, repeats the click, then shows just the table panel.
// =====================================================================
(() => {
  const body = document.body, mount = document.getElementById("ktdhMount"), lineage = document.querySelector(".lineage");
  if (!body.classList.contains("ktdh-kpi") || !mount) return;
  const table = [...mount.querySelectorAll(".panel")].find(p => p.querySelector(".gf-table")); if (!table) return;
  table.classList.add("ktdh-table-panel");
  const kpiPage = location.pathname, raw = new URLSearchParams(location.search).get("d");
  const go = d => { location.href = kpiPage + "?d=" + encodeURIComponent(JSON.stringify(d)); };
  const state = () => ({
    view: (mount.querySelector(".gf-seg button.on") || {}).dataset?.v,
    vw: mount.dataset.vw,
    form: (mount.querySelector(".gf-form") || {}).value,
  });

  // ---------- KPI page ----------
  if (!raw) {
    // "View table" sits in the controls row at the top, after the View / View by controls
    const bar = document.createElement("div"); bar.className = "control ktdh-view-table";
    bar.innerHTML = '<a class="btn-outline" role="button" tabindex="0" title="Or click a bar, or a row of the summary table, to open the table for it">View details &rarr;</a>';
    const ctls = mount.querySelector(".controls"), all = ctls ? ctls.querySelectorAll(".control") : [];
    if (all.length) all[all.length - 1].after(bar); else table.before(bar);
    bar.querySelector("a").addEventListener("click", () => go(state()));
    bar.querySelector("a").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(state()); } });
    let pending = null;
    document.addEventListener("click", e => {                       // before the module redraws the chart
      pending = null;
      if (!e.target.closest(".gf-chart, .at-chart, .gf-sum") || !mount.contains(e.target)) return;
      const path = []; let n = e.target;
      while (n && n !== mount) { path.unshift([...n.parentNode.children].indexOf(n)); n = n.parentNode; }
      pending = { ...state(), path };
    }, true);
    document.addEventListener("click", () => { if (pending) go(pending); });
    return;
  }

  // ---------- deeper page: the table ----------
  let d; try { d = JSON.parse(raw); } catch (e) { location.replace(kpiPage); return; }
  if (d.vw) { const b = mount.querySelector(`.gf-view [data-vw="${d.vw}"]`); if (b) b.click(); }       // same Chart / Table view as the KPI page
  if (d.view) { const b = mount.querySelector(`.gf-seg [data-v="${d.view}"]`); if (b && !b.classList.contains("on")) b.click(); }
  if (d.form) { const f = mount.querySelector(".gf-form"); if (f) { f.value = d.form; f.dispatchEvent(new Event("change")); } }
  if (d.path) { let n = mount; d.path.forEach(i => { n = n && n.children[i]; }); if (n) n.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); }
  body.classList.add("ktdh-detail-mode");

  // lineage: Section › KPI (link) › Table (current)
  const steps = [...lineage.querySelectorAll(".lin-step")], cur = steps[steps.length - 1];
  const link = document.createElement("a"); link.className = "lin-step"; link.href = kpiPage; link.style.zIndex = cur.style.zIndex; link.innerHTML = cur.innerHTML; cur.replaceWith(link);
  const det = document.createElement("span"); det.className = "lin-step current"; det.setAttribute("aria-current", "page");
  det.style.zIndex = Math.max(1, (+cur.style.zIndex || 5) - 1); det.innerHTML = "<small>Detail</small><b></b>"; lineage.appendChild(det);
  lineage.querySelector(".lin-back").href = kpiPage;
  const sync = () => { const sel = mount.querySelector(".gf-scope b"); det.querySelector("b").textContent = window.kpiRecordName(link.querySelector("b").textContent) + (sel ? " · " + sel.textContent.trim() : ""); };
  sync(); new MutationObserver(sync).observe(mount.querySelector(".gf-scope"), { childList: true, subtree: true });
})();
