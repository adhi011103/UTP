// =====================================================================
// KPI pages: go deeper to a page instead of opening a popup.
//  - On a KPI page, clicking a bar / row that would open a popup now opens a deeper page
//    (same file, ?d=… in the address) that shows that popup's content – filters, table, CSV –
//    as a page, with one more step in the lineage bar.
//  - The deeper page rebuilds the KPI page, repeats the click, and shows the popup the module
//    opens as page content. Closing it (× / Esc) or the back button returns to the KPI page.
// The click is recorded as: nearest ancestor with an id + the child-index path from it, plus the
// state of the KPI page's toggles, so the same data is shown.
// =====================================================================
(() => {
  if (!document.body.classList.contains("kpi-page")) return;
  const main = document.querySelector(".main"), lineage = document.querySelector(".lineage");
  const section = () => main.querySelector(".page > .section-block");
  const openModal = () => [...document.querySelectorAll(".modal")].find(m => !m.hidden);
  const raw = new URLSearchParams(location.search).get("d");

  // ---------- KPI page: record the click and go deeper ----------
  if (!raw) {
    // KIGS pages: "View table" beside the Chart / Table toggle opens the full table as one more lineage step
    const toggle = section()?.querySelector('.controls .seg[id$="iewToggle"]');
    if (toggle && document.documentElement.classList.contains("in-kigs")) {
      if (new URLSearchParams(location.search).has("table")) {
        toggle.querySelector('[data-value="table"]').click();
        document.body.classList.add("kigs-table-mode");
        const cur = lineage.querySelector(".lin-step.current"), link = document.createElement("a");
        link.className = cur.className.replace(" current", ""); link.href = location.pathname; link.style.zIndex = cur.style.zIndex; link.innerHTML = cur.innerHTML; cur.replaceWith(link);
        const det = document.createElement("span"); det.className = "lin-step current"; det.style.zIndex = Math.max(1, (+cur.style.zIndex || 5) - 1);
        det.innerHTML = "<small>Detail</small><b>Table</b>"; lineage.appendChild(det);
        lineage.querySelector(".lin-back").href = location.pathname;
      } else {
        const bar = document.createElement("div"); bar.className = "control ktdh-view-table";
        bar.innerHTML = '<a class="btn-outline" href="?table=1">View table &rarr;</a>';
        toggle.closest(".control").after(bar);
      }
    }
    // record where the click happened *before* the module handles it (some modules redraw the section on click)
    let pending = null;
    document.addEventListener("click", e => {
      pending = null;
      const sec = section(); if (!sec || !sec.contains(e.target)) return;
      let node = e.target; const path = [];
      while (node && !node.id) { path.unshift([...node.parentNode.children].indexOf(node)); node = node.parentNode; }
      if (!node) return;
      pending = {
        id: node.id, path,
        segs: [...sec.querySelectorAll(".seg[id]")].map(s => ({ id: s.id, value: (s.querySelector("button.on") || {}).dataset?.value })).filter(s => s.value !== undefined),
        expanded: [...sec.querySelectorAll('button[id][aria-expanded="true"]')].map(b => b.id),
      };
    }, true);
    // after the module's own handler: if it opened a popup, go deeper instead
    document.addEventListener("click", () => {
      if (pending && openModal()) location.href = location.pathname + "?d=" + encodeURIComponent(JSON.stringify(pending));
    });
    return;
  }

  // ---------- deeper page ----------
  let d; try { d = JSON.parse(raw); } catch (e) { location.replace(location.pathname); return; }
  const kpiPage = location.pathname;
  (d.segs || []).forEach(s => { const b = document.querySelector(`#${s.id} [data-value="${s.value}"]`); if (b && !b.classList.contains("on")) b.click(); });
  (d.expanded || []).forEach(id => { const b = document.getElementById(id); if (b && b.getAttribute("aria-expanded") !== "true") b.click(); });
  let target = document.getElementById(d.id); (d.path || []).forEach(i => { target = target && target.children[i]; });
  if (target) target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const modal = openModal();
  if (!modal) { location.replace(kpiPage); return; }

  document.body.classList.add("detail-mode");
  main.appendChild(modal);                                          // the popup becomes the page content

  // lineage: Section › KPI (link) › Detail (current)
  const steps = [...lineage.querySelectorAll(".lin-step")], cur = steps[steps.length - 1];
  const link = document.createElement("a"); link.className = "lin-step"; link.href = kpiPage; link.style.zIndex = cur.style.zIndex; link.innerHTML = cur.innerHTML;
  cur.replaceWith(link);
  const det = document.createElement("span"); det.className = "lin-step current"; det.setAttribute("aria-current", "page");
  det.style.zIndex = Math.max(1, (+cur.style.zIndex || 5) - 1); det.innerHTML = "<small>Detail</small><b></b>"; lineage.appendChild(det);
  lineage.querySelector(".lin-back").href = kpiPage;

  const heading = modal.querySelector(".panel-head h2");
  const label = () => { const c = heading.cloneNode(true); c.querySelectorAll("small, .dot").forEach(x => x.remove()); return c.textContent.trim().replace(/\s+/g, " "); };
  const sync = () => { const t = label(); det.querySelector("b").textContent = t; document.title = t + " – GST KPI Dashboard"; };
  sync(); new MutationObserver(sync).observe(heading, { childList: true, subtree: true, characterData: true });

  // closing the popup (× / Esc / backdrop) returns to the KPI page
  new MutationObserver(() => { if (modal.hidden) location.href = kpiPage; }).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
})();
