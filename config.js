// =====================================================================
// Unified Tax Platform – display switches (shared by every dashboard page)
//
//   asOf     : the date the dashboards treat as "today" (for the demo, so Upcoming Dues always shows the same
//              Due today / Next 7 days / 8–15 days entries). Set to null to use the real date.
//   showKigs : false → only the KTDH KPIs are shown.
//              true  → the 8 KIGS KPIs are back (nothing was deleted, only hidden).
//
// To bring the KIGS KPIs back, change showKigs to true. That is the only change needed.
//
// ROLES (below): which KPIs each dashboard shows. Edit the lists to change what a role sees.
// =====================================================================
window.UTP_CONFIG = { asOf: "2026-12-04", showKigs: false };

(() => {
  const show = window.UTP_CONFIG.showKigs;
  document.documentElement.classList.toggle("no-kigs", !show);        // CSS hides everything tagged data-src="kigs"
  if (show) return;

  // pages that only hold KIGS KPIs go back to the nearest page that is still shown
  const file = location.pathname.split("/").pop(), inKpi = /\/kpi\//.test(location.pathname), up = inKpi ? "../" : "";
  const GO = { "vendor.html": "index.html",
    "itc-blockage.html": "cash.html", "itc-utilisation.html": "cash.html", "itc-movement.html": "cash.html", "rcm-paid-vs-claimed.html": "cash.html",
    "credits-reconciliation.html": "index.html", "non-compliant-vendors.html": "index.html", "vendor-master-gstin.html": "index.html", "transaction-categories.html": "index.html" };
  const isKigsDashboard = /\/personas\/other-dashboards\//.test(location.pathname);
  if (GO[file] && !isKigsDashboard && (inKpi || file === "vendor.html")) { location.replace(up + GO[file]); return; }

  // text that changes when the KIGS KPIs are hidden, e.g. KPI counts: <span data-ktdh-text="1 KPI">5 KPIs</span>
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-ktdh-text]").forEach(el => { el.dataset.allText = el.textContent; el.textContent = el.dataset.ktdhText; });
  });
})();

// =====================================================================
// Role views: the KPIs each dashboard shows (the role is taken from the folder, personas/<role>/)
//   only    : the role sees just these KPI cards
//   exclude : the role sees every KPI except these
//   flat    : no sections for this role (no sidebar links, no section pages); the Overview lists the KPIs themselves
// Sections, sidebar links, Overview cards, heatmap and dues follow automatically.
// =====================================================================
(() => {
  const ROLES = {
    "cxo": { only: ["riskCard1", "riskCard6", "cashCard1"], calendar: false, flat: true },                       // Overall Litigation, PPR, Refunds Receivables
    "group-tax-head": { exclude: ["riskCard1", "riskCard6", "cashCard1"], calendar: true },          // everything except those three
    "financial-controller": { calendar: true },                                                       // everything
  };
  const showKigs = window.UTP_CONFIG.showKigs, role = (location.pathname.match(/\/personas\/([^\/]+)\//) || [])[1], cfg = ROLES[role] || { calendar: true };
  const KIGS = { cash: ["blkCard", "utilCard", "mvCard", "rcmCard"], vendor: ["reconCard", "compCard", "vmCard", "txnCard"] };
  const SECTION_KPIS = {
    compliance: ["complianceCard1", "complianceCard2", "complianceCard3", "complianceCard4", "complianceCard5"],
    risk: ["riskCard1", "riskCard2", "riskCard3", "riskCard4", "riskCard5", "riskCard6"],
    cash: ["cashCard1"].concat(showKigs ? KIGS.cash : []),
    vendor: showKigs ? KIGS.vendor : [],
  };
  const PAGE_KPI = {                                                  // kpi/<page>.html → KPI id
    "gst-filing-compliance": "complianceCard1", "tds-filing-compliance": "complianceCard2", "income-tax-filing-compliance": "complianceCard3",
    "tp-filing-compliance": "complianceCard4", "advance-tax-payments": "complianceCard5", "overall-litigation-exposure": "riskCard1",
    "net-gst-exposure": "riskCard2", "net-tds-exposure": "riskCard3", "net-income-tax-exposure": "riskCard4", "net-tp-exposure": "riskCard5",
    "ppr-analysis": "riskCard6", "overall-refunds-receivables": "cashCard1",
    "itc-blockage": "blkCard", "itc-utilisation": "utilCard", "itc-movement": "mvCard", "rcm-paid-vs-claimed": "rcmCard",
    "credits-reconciliation": "reconCard", "non-compliant-vendors": "compCard", "vendor-master-gstin": "vmCard", "transaction-categories": "txnCard",
  };
  const allows = id => cfg.only ? cfg.only.includes(id) : !(cfg.exclude || []).includes(id);
  const sectionKpis = key => (SECTION_KPIS[key] || []).filter(allows);
  window.UTP_ROLE = { name: role || "all", allows, sectionKpis, calendar: cfg.calendar !== false, pageKpi: PAGE_KPI };

  // a KPI page the role does not have → back to the Overview
  const slug = (location.pathname.match(/\/kpi\/([^\/]+)\.html$/) || [])[1];
  if (slug && PAGE_KPI[slug] && !allows(PAGE_KPI[slug])) { location.replace("../index.html"); return; }
  // a section page the role has no KPIs in → back to the Overview
  const file = location.pathname.split("/").pop().replace(".html", "");
  if (SECTION_KPIS[file] && role && (cfg.flat || !sectionKpis(file).length)) { location.replace("index.html"); return; }

  document.addEventListener("DOMContentLoaded", () => {
    // sidebar: sections without any KPI for this role disappear
    document.querySelectorAll(".nav-link[data-page]").forEach(a => { if (SECTION_KPIS[a.dataset.page] && (cfg.flat || !sectionKpis(a.dataset.page).length)) a.style.display = "none"; });
    // "flat" role (CXO): no sections, just KPI cards, so a KPI page starts at the KPI and goes back to the Overview
    if (cfg.flat) {
      const first = document.querySelector(".lineage .lin-step.first:not(.current)");
      if (first) { first.remove(); const k = document.querySelector(".lineage .lin-step"); if (k) { k.classList.add("first"); k.style.zIndex = 10; } }
      const back = document.querySelector(".lineage .lin-back"); if (back && /\.\.\/(risk|cash|compliance|vendor)\.html/.test(back.getAttribute("href"))) back.href = "../index.html";
    }
    // section pages: only this role's KPI cards
    document.querySelectorAll(".sec-kpis > a").forEach(a => {
      const id = a.id || PAGE_KPI[(a.getAttribute("href") || "").split("/").pop().replace(".html", "")];
      if (id && !allows(id)) a.style.display = "none";
    });
  });
})();

// =====================================================================
// Other Dashboards role (personas/other-dashboards/): the KIGS dashboard and its eight KPI pages.
// All KIGS code lives in that folder. It shows KIGS whatever showKigs says (that only affects other roles).
// =====================================================================
(() => {
  if (!/\/personas\/other-dashboards\//.test(location.pathname)) return;
  const inKpi = /\/kpi\//.test(location.pathname), up = inKpi ? "../" : "";
  document.documentElement.classList.add("in-kigs");
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector(".screen-switch")?.remove();
    document.querySelectorAll(".nav-link[data-page]").forEach(a => {
      if (a.dataset.page === "overview") { a.href = up + "index.html"; a.classList.add("active"); } else { a.style.display = "none"; }
    });
    if (!inKpi) { const back = document.querySelector(".lineage .lin-back"); if (back) back.style.display = "none"; }
  });
})();

// =====================================================================
// CXO and Group Tax Head: no "Go to KTDH" button and no FY / GSTIN filters in the top bar.
// The filters are only hidden (styles.css, html.plain-topbar): page scripts still read their default values.
// =====================================================================
(() => {
  if (!/\/personas\/(cxo|group-tax-head)\//.test(location.pathname)) return;
  document.documentElement.classList.add("plain-topbar");
  document.addEventListener("DOMContentLoaded", () => document.querySelector(".screen-switch")?.remove());
})();
