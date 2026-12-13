// KIGS dashboard cards: a monthly trend line with legend; hover a point for the values.
// Each KPI module in data/ supplies its own series through window.KIGS_TREND.
(() => {
  const MONTHS = ["Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026", "Nov 2026"];
  const PAGE = { blkCard: "itc-blockage", utilCard: "itc-utilisation", mvCard: "itc-movement", rcmCard: "rcm-paid-vs-claimed",
    reconCard: "credits-reconciliation", compCard: "non-compliant-vendors", vmCard: "vendor-master-gstin", txnCard: "transaction-categories" };
  const FMT = { cr: v => `₹ ${v.toFixed(2)} Cr`, pct: v => v.toFixed(1) + "%", n: v => `${v} vendor${v === 1 ? "" : "s"}` };
  function draw() {
    Object.entries(PAGE).forEach(([key, page]) => {
      const card = document.querySelector(`.sec-kpis > a[href="kpi/${page}.html"]`), make = (window.KIGS_TREND || {})[key];
      if (!card || !make) return;
      const t = make();
      KTDH_MINI.lines(card, t.series, { labels: MONTHS, fmt: FMT[t.unit], auto: true, legend: t.legend || t.series.map(x => ({ c: x.c, l: x.name })) });
    });
  }
  draw(); document.addEventListener("filterschange", () => setTimeout(draw));
})();
