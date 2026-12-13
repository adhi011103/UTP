// =====================================================================
// KTDH – TDS Filing Compliance % (CY vs PY)  (layout and behaviour: ktdh/filingcompliance.js)
// TDS returns are quarterly: 24Q (salary), 26Q (non-salary residents), 27Q (non-residents).
// Due dates: Q1 31 Jul, Q2 31 Oct, Q3 31 Jan, Q4 31 May. Each entity has 2 TANs.
// In the Monthly view a quarter's returns sit in the quarter-end month (Jun, Sep, Dec, Mar).
// Sample data is generated (seeded).
// =====================================================================
KTDH_FilingCompliance({
  card: "complianceCard2",
  butterfly: true,                                   // main chart: PY to the left, CY to the right
  seed: 57,
  noun: "TDS returns",
  risk: "a late fee of ₹200 a day (u/s 234E) and penalty u/s 271H can apply",
  action: "File the pending quarterly statements now – deductees cannot claim credit until they are filed.",
  periodWord: "quarters",
  defaultView: "quarter",
  hint: "Returns filed by due date ÷ returns due (24Q, 26Q, 27Q) · monthly view shows each quarter in its last month",
  chartTitle: "TDS Filing Compliance % – CY vs PY",
  tableTitle: "TDS Returns by Entity and Form",
  totalLabel: "Total TDS returns",
  totalSub: "CY returns due (24Q + 26Q + 27Q)",
  form: { label: "Form type", column: "Form type", options: [
    { value: "24Q", label: "24Q – Salary" }, { value: "26Q", label: "26Q – Non-salary" }, { value: "27Q", label: "27Q – Non-residents" }] },
  columns: ["entity", "form", "due", "completed", "status"],
  build({ rng: r, YEARS, ENTITIES, filingDate }) {
    const FORMS = ["24Q", "26Q", "27Q"], TANS = 2, out = [];
    // due date of quarter q (0 = Q1) for the FY starting in year Y
    const dueOf = (Y, q) => [new Date(Y, 6, 31), new Date(Y, 9, 31), new Date(Y + 1, 0, 31), new Date(Y + 1, 4, 31)][q];
    Object.entries(YEARS).forEach(([yk, y]) => ENTITIES.forEach((e, ei) => {
      const habit = yk === "CY" ? [0.97, 0.9, 0.95][ei] : [0.88, 0.8, 0.86][ei];
      for (let q = 0; q < 4; q++) {
        const dip = (yk === "PY" && q === 1) || (yk === "CY" && q === 0) ? 0.2 : 0;     // weak quarters
        const start = new Date(q < 3 ? y.start : y.start + 1, (q * 3 + 3) % 12, 1);
        for (let t = 0; t < TANS; t++) FORMS.forEach(f => {
          if (f === "27Q" && ei === 2 && t === 1) return;                               // not every TAN pays non-residents
          const due = dueOf(y.start, q), extra = f === "27Q" ? 0.08 : 0;               // 27Q is late more often
          out.push({ year: yk, entity: e.id, m: q * 3 + 2, start, form: f, due, filed: filingDate(r, yk, due, habit - dip - extra) });
        });
      }
    }));
    return out;
  },
});
