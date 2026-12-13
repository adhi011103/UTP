// Section pages: every KPI card gets the same status badge and coloured top edge as the Overview
// section cards, so it is clear which KPIs need attention. The status of each KPI is registered by its
// module in window.KPI_STATUS ("ok" | "warn" | "bad"); the rules are in the KPI modules.
(() => {
  const LABEL = { ok: "On track", warn: "Needs attention", bad: "At risk" };
  const KEY = { "itc-blockage": "blkCard", "itc-utilisation": "utilCard", "itc-movement": "mvCard", "rcm-paid-vs-claimed": "rcmCard",
    "credits-reconciliation": "reconCard", "non-compliant-vendors": "compCard", "vendor-master-gstin": "vmCard", "transaction-categories": "txnCard", "itc-availment-delay": "delayCard", "state-wise-itc-rebalancing": "rebalCard", "gst-filings-on-time": "gstfCard" };
  function sync() {
    const reg = window.KPI_STATUS || {};
    document.querySelectorAll(".sec-kpis > a").forEach(card => {
      const page = (card.getAttribute("href") || "").split("/").pop().replace(".html", "");
      const tone = reg[card.id] || reg[KEY[page]]; if (!tone) return;
      card.classList.remove("sec-ok", "sec-warn", "sec-bad"); card.classList.add("sec-" + tone);
      let row = card.querySelector(".kpi-status");
      if (!row) { row = document.createElement("p"); row.className = "kpi-status"; row.innerHTML = '<span class="sec-status"></span>'; card.prepend(row); }
      const b = row.firstChild; b.textContent = LABEL[tone]; b.className = "sec-status st-" + tone;
    });
  }
  sync(); document.addEventListener("filterschange", () => setTimeout(sync)); document.getElementById("entityFilter")?.addEventListener("change", () => setTimeout(sync));
})();
