// =====================================================================
// KTDH – TP Filing Compliance % (CY vs PY)  (layout and behaviour: ktdh/filingcompliance.js)
// Transfer pricing filings for the previous financial year fall due during the current one:
//   Form 3CEB (accountant's report)          31 Oct
//   Form 3CEAA Part A / Part B (master file) 30 Nov
//   Form 3CEAC (CbCR intimation)             31 Jan  – Entities 2 and 3
//   Form 3CEAD (CbC report)                  31 Mar  – Entity 1 (parent)
// CY = filings due in FY 2026-27, PY = due in FY 2025-26. View by month or quarter of the due date.
// Sample data is generated (seeded).
// =====================================================================
KTDH_FilingCompliance({
  card: "complianceCard4",
  areas: true,                                       // main chart: overlapping CY / PY areas by month or quarter
  seed: 73,
  noun: "TP filings",
  risk: "a penalty of ₹1 lakh per default (u/s 271BA) can apply",
  action: "Get the accountant's report and master file filed – these are the filings the department checks first.",
  periodWord: "months",
  defaultView: "month",
  dueWord: "filings",
  hint: "TP filings made by due date ÷ TP filings due · by the month or quarter the due date falls in",
  chartTitle: "TP Filing Compliance % – CY vs PY",
  tableTitle: "TP Filings by Entity and Filing Type",
  totalLabel: "TP filings due",
  totalSub: "CY TP filings due (monthly statement, 3CEB, 3CEAA, 3CEAC, 3CEAD)",
  form: { label: "TP filing type", column: "TP filing type", all: "All filing types", options: [
    { value: "Intercompany transaction statement – monthly", label: "Intercompany transaction statement – monthly" },
    { value: "Form 3CEB – Accountant's report", label: "Form 3CEB – Accountant's report" },
    { value: "Form 3CEAA Part A – Master file", label: "Form 3CEAA Part A – Master file" },
    { value: "Form 3CEAA Part B – Master file", label: "Form 3CEAA Part B – Master file" },
    { value: "Form 3CEAC – CbCR intimation", label: "Form 3CEAC – CbCR intimation" },
    { value: "Form 3CEAD – CbC report", label: "Form 3CEAD – CbC report" }] },
  columns: ["entity", "form", "due", "completed", "status"],
  build({ rng: r, YEARS, ENTITIES, filingDate }) {
    // [filing type, due month (0 = Jan), day, year offset from FY start, entities that file it]
    const FILINGS = [
      ["Form 3CEB – Accountant's report", 9, 31, 0, [0, 1, 2]],
      ["Form 3CEAA Part A – Master file", 10, 30, 0, [0, 1, 2]],
      ["Form 3CEAA Part B – Master file", 10, 30, 0, [0]],
      ["Form 3CEAC – CbCR intimation", 0, 31, 1, [1, 2]],
      ["Form 3CEAD – CbC report", 2, 31, 1, [0]],
    ];
    const out = [];
    Object.entries(YEARS).forEach(([yk, y]) => ENTITIES.forEach((e, ei) => {
      const habit = yk === "CY" ? [0.95, 0.85, 0.9][ei] : [0.82, 0.7, 0.78][ei];
      FILINGS.forEach(([type, mo, day, off, who]) => {
        if (!who.includes(ei)) return;
        const due = new Date(y.start + off, mo, day), m = (mo + 9) % 12;            // m: 0 = Apr
        out.push({ year: yk, entity: e.id, m, start: new Date(y.start + off, mo - ((mo + 9) % 3), 1), form: type, due, filed: filingDate(r, yk, due, habit) });
      });
    }));
    // monthly intercompany transaction statement (internal TP filing), due on the 15th, so every month has data
    Object.entries(YEARS).forEach(([yk, y]) => ENTITIES.forEach((e, ei) => {
      const habit = yk === "CY" ? [0.92, 0.82, 0.88][ei] : [0.78, 0.66, 0.74][ei];
      for (let m = 0; m < 12; m++) {
        const mo = (m + 3) % 12, yr = m < 9 ? y.start : y.start + 1, due = new Date(yr, mo, 15);
        out.push({ year: yk, entity: e.id, m, start: new Date(yr, mo, 1), form: "Intercompany transaction statement – monthly", due, filed: filingDate(r, yk, due, habit) });
      }
    }));
    return out;
  },
});
