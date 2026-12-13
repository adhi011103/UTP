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
    // sidebar: Overview and the two sections (links and the active item are set in each page)
    const overview = !inKpi && /\/(index\.html)?$/.test(location.pathname);
    if (overview) { const back = document.querySelector(".lineage .lin-back"); if (back) back.style.display = "none"; }
  });
})();

// =====================================================================
// CXO and Group Tax Head: no "Go to KTDH" button and no FY / GSTIN filters in the top bar.
// The filters are only hidden (styles.css, html.plain-topbar): page scripts still read their default values.
// =====================================================================
(() => {
  if (!/\/personas\/(cxo|group-tax-head)\//.test(location.pathname)) return;
  document.documentElement.classList.add("plain-topbar");
  // the old "Go to KTDH" link is replaced by a CXO | Group Tax Head toggle in the second navbar, right of Filters
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector(".screen-switch")?.remove();
    const cxo = /\/personas\/cxo\//.test(location.pathname), up = /\/kpi\//.test(location.pathname) ? "../../" : "../";
    const OPTS = [{ dir: "cxo", role: "cxo", name: "CXO", label: "CXO", href: "cxo/index.html" },
                  { dir: "group-tax-head", role: "taxhead", name: "Group Tax Head", label: "Group Tax Head", href: "group-tax-head/" + (window.TAXHEAD_NO_OVERVIEW ? "compliance.html" : "index.html") }];
    const t = document.createElement("div"); t.className = "persona-toggle"; t.setAttribute("role", "group"); t.setAttribute("aria-label", "Switch dashboard");
    t.innerHTML = OPTS.map(o => `<a href="${up}${o.href}" data-role="${o.role}" data-name="${o.name}"${(o.dir === "cxo") === cxo ? ' class="on" aria-current="page"' : ""}>${o.label}</a>`).join("");
    t.addEventListener("click", e => { const a = e.target.closest("a"); if (!a) return; sessionStorage.setItem("utpRole", a.dataset.role); sessionStorage.setItem("utpRoleName", a.dataset.name); });
    window.utpSubNav().append(t);
  });
})();

// =====================================================================
// Lineage: every page's arrows start at the Overview  (Overview › Section › KPI › … › last table)
// =====================================================================
document.addEventListener("DOMContentLoaded", () => {
  const lin = document.querySelector(".lineage"); if (!lin || lin.querySelector(".lin-overview")) return;
  const file = location.pathname.split("/").pop();
  if (file === "index.html" || file === "") return;                      // this is the Overview itself
  if (window.TAXHEAD_NO_OVERVIEW && /\/personas\/group-tax-head\//.test(location.pathname)) return;   // Group Tax Head: Overview is switched off for now
  if (window.KIGS_NO_OVERVIEW && /\/personas\/other-dashboards\//.test(location.pathname)) return;   // KIGS: same
  const first = lin.querySelector(".lin-step"); if (!first) return;
  const a = document.createElement("a"); a.className = "lin-step first lin-overview"; a.href = (/\/kpi\//.test(location.pathname) ? "../" : "") + "index.html";
  a.style.zIndex = (+first.style.zIndex || 10) + 1; a.innerHTML = "<small>Dashboard</small><b>Overview</b>";
  first.classList.remove("first"); first.before(a);
});

// Lineage step name for a KPI's table page: named after what the rows are, not just "Table"
window.kpiRecordName = function (title) {
  const t = String(title || "");
  const map = [[/delay|availment/i, "Delay Records"], [/rebalanc|state-wise|accumulat/i, "State Records"], [/vendor|vmaster/i, "Vendor Records"], [/litigation|net.*exposure|exposure/i, "Litigation Records"], [/probab|PPR/i, "Matter Records"],
    [/refund/i, "Refund Records"], [/advance/i, "Instalment Records"], [/tds|filing|complian/i, "Filing Records"], [/reconc|GSTR/i, "Reconciliation Records"],
    [/utilis/i, "Utilisation Records"], [/movement/i, "ITC Movement Records"], [/rcm/i, "RCM Records"], [/transaction|booked/i, "Transaction Records"]];
  for (const [re, n] of map) if (re.test(t)) return n;
  return (t.replace(/\s*\(.*$/, "").trim() || "KPI") + " Records";
};

// =====================================================================
// Account menu: "Status colours" switch. On = badges and red/amber/green as they are; off = badges hidden, edges navbar blue.
// =====================================================================
(() => {
  const KEY = "utpStatusColours", get = () => { try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; } };
  const apply = on => document.documentElement.classList.toggle("status-off", !on);
  apply(get());
  document.addEventListener("DOMContentLoaded", () => {
    const inSub = /\/personas\/(cxo|group-tax-head)\//.test(location.pathname);      // CXO / Group Tax Head: the switch lives in the second navbar
    const menu = document.getElementById("accountMenu"), out = document.getElementById("signOutBtn"); if (!inSub && (!menu || !out)) return;
    const b = document.createElement("button"); b.type = "button"; b.className = (inSub ? "sub-switch " : "am-item ") + "am-switch"; b.setAttribute("role", "switch");
    b.innerHTML = "<span>Status colours</span><i></i>";
    const show = () => b.setAttribute("aria-checked", String(get())); show();
    b.addEventListener("click", e => { e.stopPropagation(); try { localStorage.setItem(KEY, get() ? "off" : "on"); } catch (x) {} apply(get()); show(); });
    if (inSub) window.utpSubNav().append(b); else out.before(b);
  });
})();

// =====================================================================
// Group Tax Head: top-bar tabs (Compliance Health | Risks & Exposures) instead of the Overview.
// The Overview page is only switched off, not removed: set TAXHEAD_NO_OVERVIEW to false to bring it back.
// =====================================================================
window.TAXHEAD_NO_OVERVIEW = true;
(() => {
  if (!window.TAXHEAD_NO_OVERVIEW || !/\/personas\/group-tax-head\//.test(location.pathname)) return;
  const inKpi = /\/kpi\//.test(location.pathname), up = inKpi ? "../" : "", file = location.pathname.split("/").pop();
  if (file === "index.html" || file === "") { location.replace("compliance.html"); return; }       // landing page = Compliance Health
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll('.nav-link[data-page="overview"]').forEach(a => a.remove());
    const lin = document.querySelector(".lineage");
    if (lin) {
      const sec = lin.querySelector(".lin-step.first"), target = (sec && sec.getAttribute("href")) || file;
      const back = lin.querySelector(".lin-back"); if (back && !inKpi && back.getAttribute("href") === "index.html") back.remove();   // section pages are the top level now
      if (back && inKpi) back.setAttribute("href", target);
    }
    const here = inKpi ? ((lin && lin.querySelector(".lin-step.first")?.getAttribute("href")) || "").split("/").pop() : file;
    const bar = document.createElement("nav"); bar.className = "top-tabs"; bar.setAttribute("aria-label", "Dashboards");
    bar.innerHTML = [["compliance.html", "Compliance Health"], ["risk.html", "Risks & Exposures"]]
      .map(([h, t]) => `<a href="${up}${h}"${h === here ? ' class="on" aria-current="page"' : ""}>${t.replace("&", "&amp;")}</a>`).join("");
    window.utpSubNav().prepend(bar);
  });
})();

// =====================================================================
// KIGS: the sections are tabs in a second navbar (like Group Tax Head), which also holds the FY and GSTIN filters.
// Landing page = Input Tax Credit & Vendors. The Overview page is only switched off: set KIGS_NO_OVERVIEW to false to bring it back.
// =====================================================================
window.KIGS_NO_OVERVIEW = true;
(() => {
  if (!window.KIGS_NO_OVERVIEW || !/\/personas\/other-dashboards\//.test(location.pathname)) return;
  const inKpi = /\/kpi\//.test(location.pathname), up = inKpi ? "../" : "", file = location.pathname.split("/").pop();
  if (file === "index.html" || file === "") { location.replace("itc-vendors.html"); return; }
  const TABS = [["itc-vendors.html", "Input Tax Credit & Vendors"], ["utilisation-cash-rcm.html", "Utilisation, Cash & RCM"],
                ["gst-compliance.html", "Compliance"], ["output-reporting.html", "Output & Reporting"]];
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll('.nav-link[data-page="overview"]').forEach(a => a.remove());
    const lin = document.querySelector(".lineage"), first = lin && lin.querySelector(".lin-step.first");
    const here = inKpi ? ((first && first.getAttribute("href")) || "").split("/").pop() : file;
    const back = lin && lin.querySelector(".lin-back");
    if (back && !inKpi && back.getAttribute("href") === "index.html") back.remove();          // section pages are the top level now
    if (back && inKpi && first) back.setAttribute("href", first.getAttribute("href"));
    const bar = document.createElement("nav"); bar.className = "top-tabs"; bar.setAttribute("aria-label", "Sections");
    bar.innerHTML = TABS.map(([h, t]) => `<a href="${up}${h}"${h === here ? ' class="on" aria-current="page"' : ""}>${t.replace("&", "&amp;")}</a>`).join("");
    const filters = document.createElement("div"); filters.className = "sub-filters";
    filters.append(...document.querySelectorAll(".topbar-right .filter"));                   // same controls, so they keep working
    window.utpSubNav().append(bar, filters);
  });
})();

// =====================================================================
// CXO: top-bar tabs (one per KPI: Overall Litigation Exposure | PPR Analysis | Overall Refunds Receivables). Money at stake shows on the litigation and refunds tabs.
// Upcoming Dues is switched off for now (CXO_NO_DUES): set it to false to bring the list back.
// =====================================================================
window.CXO_NO_DUES = true;
window.CXO_TABS = false;                                        // true = one tab per KPI (Litigation | PPR | Refunds); false = all KPIs on one page
(() => {
  if (!/\/personas\/cxo\//.test(location.pathname)) return;
  const inKpi = /\/kpi\//.test(location.pathname), up = inKpi ? "../" : "", file = location.pathname.split("/").pop();
  const TABS = [["lit", "Litigation Exposure", "Overall Litigation Exposure"], ["ppr", "PPR Analysis", "PPR Analysis"], ["ref", "Refunds Receivables", "Overall Refunds Receivables"]];
  const slug = file.replace(".html", "");
  const BY_PAGE = { "overall-litigation-exposure": "lit", "ppr-analysis": "ppr", "overall-refunds-receivables": "ref" };
  const q = new URLSearchParams(location.search).get("tab");
  const tab = inKpi ? (BY_PAGE[slug] || "lit") : (TABS.some(x => x[0] === q) ? q : "lit");
  if (window.CXO_NO_DUES) document.documentElement.classList.add("cxo-no-dues");
  if (!window.CXO_TABS) return;                                  // tabs switched off: all three KPIs sit on the one page
  document.addEventListener("DOMContentLoaded", () => {
    const bar = document.createElement("nav"); bar.className = "top-tabs"; bar.setAttribute("aria-label", "Dashboards");
    bar.innerHTML = TABS.map(([k, t]) => `<a href="${up}index.html?tab=${k}"${k === tab ? ' class="on" aria-current="page"' : ""}>${t.replace("&", "&amp;")}</a>`).join("");
    window.utpSubNav().prepend(bar);
    if (inKpi) { const back = document.querySelector(".lineage .lin-back"); if (back) back.setAttribute("href", `../index.html?tab=${tab}`); return; }
    if (file !== "index.html" && file !== "") return;
    document.querySelectorAll(".sec-card[data-section]").forEach(c => { if (c.dataset.section !== tab) c.style.display = "none"; });
    if (tab === "ppr") document.getElementById("heatPanel")?.closest(".cxo-split")?.style.setProperty("display", "none");   // Money at stake is about litigation vs refunds
    const h = document.getElementById("pageTitle"); if (h) h.textContent = TABS.find(t => t[0] === tab)[2];
    document.querySelectorAll(".sec-grid").forEach(g => g.classList.add("cxo-tab-" + tab));
  });
})();

// =====================================================================
// Global filters (CXO and Group Tax Head): a "Filters" button in the top bar on every page opens a modal.
// Each filter is a checkbox list with its own Select all / Clear all; Apply and Clear all (every filter) sit at the top of the modal.
// The choice is remembered for the session (sessionStorage "utpGlobalFilters"); it is not wired into the KPI data yet.
// =====================================================================
(() => {
  if (!/\/personas\/(cxo|group-tax-head)\//.test(location.pathname)) return;
  const FILTERS = [
    { key: "jurisdiction", name: "Jurisdiction", options: ["India"] },
    { key: "entities", name: "Entities", options: ["ABC Limited", "ABC Services", "Test Corporation Pvt Ltd"] },
    { key: "taxType", name: "Tax Type", options: ["Direct", "Indirect"] },
    { key: "fy", name: "FY", options: ["2026-27", "2025-26", "2024-25"] },
  ];
  const KEY = "utpGlobalFilters", esc = v => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const saved = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  document.addEventListener("DOMContentLoaded", () => {
    const topbar = document.querySelector(".topbar"); if (!topbar) return;
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "screen-switch global-filters-btn"; btn.id = "globalFiltersBtn";
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg> Filters';
    window.utpSubNav().append(btn);
    const m = document.createElement("div"); m.className = "modal"; m.id = "globalFiltersModal"; m.hidden = true;
    m.innerHTML = `<div class="modal-box gf-modal" role="dialog" aria-modal="true" aria-labelledby="gfTitle">
      <div class="panel-head"><h2 id="gfTitle">Filters</h2>
        <div class="modal-actions"><button class="btn-outline" type="button" id="gfClearAll">Clear all</button><button class="btn-download" type="button" id="gfApply">Apply</button><button class="btn-close" type="button" id="gfClose" aria-label="Close">&times;</button></div></div>
      <div class="gf-grid">${FILTERS.map(f => `<fieldset class="gf-field" data-key="${f.key}">
        <legend class="control-label">${f.name}</legend>
        <div class="gf-bulk"><button type="button" data-act="all">Select all</button><span>|</span><button type="button" data-act="none">Clear all</button></div>
        <div class="gf-opts">${f.options.map(o => `<label class="gf-opt"><input type="checkbox" value="${esc(o)}" checked /> <span>${o}</span></label>`).join("")}</div>
      </fieldset>`).join("")}</div>
    </div>`;
    document.body.appendChild(m);
    const boxes = f => [...m.querySelectorAll(`.gf-field[data-key="${f}"] input`)];
    const restore = () => { const sv = saved(); FILTERS.forEach(f => boxes(f.key).forEach(b => { b.checked = sv[f.key] ? sv[f.key].includes(b.value) : true; })); };
    const open = () => { restore(); m.hidden = false; }, close = () => { m.hidden = true; };
    btn.addEventListener("click", open);
    m.addEventListener("click", e => {
      if (e.target === m) return close();
      const b = e.target.closest(".gf-bulk button"); if (!b) return;
      boxes(b.closest(".gf-field").dataset.key).forEach(x => { x.checked = b.dataset.act === "all"; });
    });
    m.querySelector("#gfClose").addEventListener("click", close);
    m.querySelector("#gfClearAll").addEventListener("click", () => m.querySelectorAll(".gf-opt input").forEach(x => { x.checked = false; }));
    m.querySelector("#gfApply").addEventListener("click", () => {
      const out = {}; FILTERS.forEach(f => { out[f.key] = boxes(f.key).filter(b => b.checked).map(b => b.value); });
      try { sessionStorage.setItem(KEY, JSON.stringify(out)); } catch (e) {}
      document.dispatchEvent(new CustomEvent("globalfilters", { detail: out })); close();
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !m.hidden) close(); });
  });
})();

// CXO: the KPI traversal stops at the Direct Tax / Indirect Tax table (rows are not clickable).
// Temporary: set to false to bring back the drill into a tax type's entries (the drill logic is still in ktdh/view.js).
window.KTDH_STOP_AT_TAX_TYPE = /\/personas\/cxo\//.test(location.pathname);

// Second, smaller navbar under the main top bar (CXO / Group Tax Head): the section tabs on the left, the Filters button on the right.
window.utpSubNav = function () {
  let n = document.querySelector(".sub-nav"); if (n) return n;
  n = document.createElement("div"); n.className = "sub-nav";
  const main = document.querySelector(".main"); if (main) main.prepend(n); else document.body.append(n);
  return n;
};

// No flash of the old Overview while a tab page is being set up (CXO / Group Tax Head):
// the page body stays invisible until the tab set-up has run, then fades in.
(() => {
  if (!/\/personas\/(cxo|group-tax-head|other-dashboards)\//.test(location.pathname)) return;
  const de = document.documentElement; de.classList.add("tabs-boot");
  const show = () => requestAnimationFrame(() => requestAnimationFrame(() => de.classList.remove("tabs-boot")));
  if (document.readyState === "complete") show(); else window.addEventListener("load", show);
  setTimeout(() => de.classList.remove("tabs-boot"), 2500);        // safety: never leave the page hidden
})();

// =====================================================================
// Top navbar (CXO / Group Tax Head / GST dashboard): KTDH and KIGS tab links beside the title.
// The role-selection page is no longer used: its "Switch role" menu item is removed.
// =====================================================================
(() => {
  const m = location.pathname.match(/\/personas\/(cxo|group-tax-head|other-dashboards)\//); if (!m) return;
  const inKigs = m[1] === "other-dashboards", up = /\/kpi\//.test(location.pathname) ? "../../../" : "../../";
  try { if (!inKigs) sessionStorage.setItem("utpKtdhHome", m[1] === "cxo" ? "cxo/index.html" : "group-tax-head/" + (window.TAXHEAD_NO_OVERVIEW ? "compliance.html" : "index.html")); } catch (e) {}
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll('.am-item[href*="roles.html"]').forEach(a => a.remove());
    const brand = document.querySelector(".topbar .brand"); if (!brand) return;
    const home = (() => { try { return sessionStorage.getItem("utpKtdhHome"); } catch (e) { return null; } })() || "cxo/index.html";
    const nav = document.createElement("nav"); nav.className = "top-links"; nav.setAttribute("aria-label", "Dashboards");
    nav.innerHTML = `<a href="${up}personas/${home}" data-role="${home.startsWith("cxo") ? "cxo" : "taxhead"}" data-name="${home.startsWith("cxo") ? "CXO" : "Group Tax Head"}"${inKigs ? "" : ' class="on" aria-current="page"'}>KTDH</a>` +
      `<a href="${up}personas/other-dashboards/index.html" data-role="other" data-name="GST KPI Dashboard"${inKigs ? ' class="on" aria-current="page"' : ""}>KIGS</a>`;
    nav.addEventListener("click", e => { const a = e.target.closest("a"); if (!a) return; sessionStorage.setItem("utpRole", a.dataset.role); sessionStorage.setItem("utpRoleName", a.dataset.name); });
    brand.after(nav);
  });
})();

// Group Tax Head: the filing-compliance tables (GST, TDS, Income Tax, TP) show only Status | No. of filings | Value.
// Set to false to bring back the detailed filing list.
window.KTDH_STATUS_TABLE = /\/personas\/group-tax-head\//.test(location.pathname);
