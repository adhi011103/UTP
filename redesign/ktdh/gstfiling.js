// =====================================================================
// KTDH – GST Filing Compliance % (CY vs PY)  (layout and behaviour: ktdh/filingcompliance.js)
// Each entity has 3 GST registrations; each files GSTR-1 (due 11th) and GSTR-3B (due 20th)
// every month. Table: one row per entity and period. Sample data is generated (seeded).
// =====================================================================
KTDH_FilingCompliance({
  card: "complianceCard1",
  trend: true,                                       // main chart as CY and PY columns with a CY trend arrow
  seed: 91,
  noun: "GST returns",
  risk: "late fee and interest on the tax apply for every day of delay",
  action: "Clear the outstanding GSTR-1 / 3B first – an unfiled GSTR-1 also blocks customers from claiming ITC.",
  periodWord: "months",
  hint: "Returns filed by due date ÷ returns due (GSTR-1 and GSTR-3B)",
  chartTitle: "GST Filing Compliance % – CY vs PY",
  tableTitle: "Filings by Entity and Period",
  totalLabel: "Total GST filings",
  totalSub: "CY returns due (GSTR-1 + GSTR-3B)",
  columns: ["entity", "period", "due", "completed", "status", "pct"],
  build({ rng: r, YEARS, ENTITIES, calMonth, filingDate }) {
    const RETURNS = [{ name: "GSTR-1", day: 11 }, { name: "GSTR-3B", day: 20 }], REGS = 3, out = [];
    Object.entries(YEARS).forEach(([yk, y]) => ENTITIES.forEach((e, ei) => {
      const habit = yk === "CY" ? [0.93, 0.85, 0.9][ei] : [0.84, 0.72, 0.8][ei];       // chance of filing on time
      for (let m = 0; m < 12; m++) {
        const { y: cy, mo } = calMonth(y.start, m);
        const dip = (yk === "PY" && (m === 3 || m === 4)) || (yk === "CY" && m === 5) ? 0.25 : 0;   // weak patches
        for (let g = 0; g < REGS; g++) RETURNS.forEach(rt => {
          const due = new Date(cy, mo + 1, rt.day);
          out.push({ year: yk, entity: e.id, m, start: new Date(cy, mo, 1), ret: rt.name, due, filed: filingDate(r, yk, due, habit - dip) });
        });
      }
    }));
    return out;
  },
});
