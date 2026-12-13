// ---------- Navigation ----------
// Sections are pages (index, compliance, risk, cash, vendor). Each KPI has its own detail page in kpi/,
// reached from its card on the section page (not listed in the sidebar).
window.KPI_URL = {
  "itc-blockage": "../other-dashboards/kpi/itc-blockage.html", "util-ratio": "../other-dashboards/kpi/itc-utilisation.html",
  "util-movement": "../other-dashboards/kpi/itc-movement.html", "util-rcm": "../other-dashboards/kpi/rcm-paid-vs-claimed.html",
  "itc-recon": "../other-dashboards/kpi/credits-reconciliation.html", "itc-comp": "../other-dashboards/kpi/non-compliant-vendors.html",
  "itc-vm": "../other-dashboards/kpi/vendor-master-gstin.html", "itc-txn": "../other-dashboards/kpi/transaction-categories.html",
  // KTDH KPIs
  "k-gst": "kpi/gst-filing-compliance.html", "k-tds": "kpi/tds-filing-compliance.html", "k-it": "kpi/income-tax-filing-compliance.html",
  "k-tp": "kpi/tp-filing-compliance.html", "k-adv": "kpi/advance-tax-payments.html", "k-lit": "kpi/overall-litigation-exposure.html",
  "k-ppr": "kpi/ppr-analysis.html", "k-ref": "kpi/overall-refunds-receivables.html",
};
document.getElementById("menuBtn").addEventListener("click", () =>
  document.getElementById("sidebar").classList.toggle("open")
);

// ---------- Collapsible sidebar ----------
const collapseBtn = document.getElementById("collapseBtn");
function setCollapsed(on) {
  document.body.classList.toggle("collapsed", on);
  const text = on ? "Keep sidebar open" : "Collapse sidebar";
  collapseBtn.title = text;
  collapseBtn.setAttribute("aria-label", text);
  localStorage.setItem("sidebarPinned", on ? "0" : "1");
}
collapseBtn.addEventListener("click", () =>
  setCollapsed(!document.body.classList.contains("collapsed"))
);
// Collapsed by default; stays open only if pinned with the button
setCollapsed(localStorage.getItem("sidebarPinned") !== "1");

// ---------- GSTIN filter: full text in list, short text when closed ----------
const gstinSelect = document.getElementById("gstinFilter");
const fullLabel = o => o.dataset.state ? `${o.value} (${o.dataset.state})` : o.textContent;
const shortLabel = o => o.dataset.code ? `${o.value.slice(0, 5)}...${o.value.slice(-3)} (${o.dataset.code})` : o.textContent;

function showFullGstins() {
  [...gstinSelect.options].forEach(o => (o.textContent = fullLabel(o)));
}
function showShortGstin() {
  showFullGstins();
  const sel = gstinSelect.selectedOptions[0];
  if (sel) sel.textContent = shortLabel(sel);
}
gstinSelect.addEventListener("mousedown", showFullGstins);
gstinSelect.addEventListener("keydown", showFullGstins);
gstinSelect.addEventListener("change", showShortGstin);
gstinSelect.addEventListener("blur", showShortGstin);
showShortGstin();

// ---------- Filters (kept across pages for the session) ----------
(() => {
  try {
    const saved = JSON.parse(sessionStorage.getItem("utpFilters") || "{}");
    ["fyFilter", "gstinFilter", "cofFilter"].forEach(id => { if (saved[id] !== undefined) document.getElementById(id).value = saved[id]; });
  } catch (e) { /* ignore */ }
  showShortGstin();
  const fy = document.getElementById("fyFooter"); if (fy) fy.textContent = "FY " + document.getElementById("fyFilter").value;
})();
function getFilters() {
  return {
    fy: document.getElementById("fyFilter").value,
    gstin: document.getElementById("gstinFilter").value,
    costOfFunds: parseFloat(document.getElementById("cofFilter").value) || 0,
  };
}
["fyFilter", "gstinFilter", "cofFilter"].forEach(id =>
  document.getElementById(id).addEventListener("change", () => {
    const f = getFilters();
    document.getElementById("fyFooter").textContent = "FY " + f.fy;
    sessionStorage.setItem("utpFilters", JSON.stringify({ fyFilter: f.fy, gstinFilter: f.gstin, cofFilter: String(f.costOfFunds) }));
    document.dispatchEvent(new CustomEvent("filterschange", { detail: f }));
  })
);


// ---------- KPI info icons: show the description, don't open the card's link ----------
document.querySelectorAll(".kpi-info").forEach(i => i.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); i.focus(); }));
