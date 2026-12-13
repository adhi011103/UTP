// =====================================================================
// KTDH – Income Tax Filing Compliance % (CY vs PY)  (layout and behaviour: ktdh/filingcompliance.js)
// Income tax returns are annual. CY = AY 2026-27 (FY 2025-26), PY = AY 2025-26 (FY 2024-25).
// Due dates: ITR-1/2/4 (no audit) 31 Jul · ITR-3/5/6/7 (audit) 31 Oct · ITR-6 with transfer
// pricing 30 Nov. Each entity has filers across ITR types (company, LLP/firm, trust, individuals).
// Chart: one column group per return type (ITR-1 to ITR-7), CY next to PY; click a group to filter the table.
// Sample data is generated (seeded).
// =====================================================================
KTDH_FilingCompliance({
  card: "complianceCard3",
  seed: 33,
  noun: "income tax returns",
  risk: "late fee u/s 234F and loss of carry-forward of losses can apply",
  action: "File the pending returns as belated returns before 31 Dec to limit the late fee.",
  periodWord: "due months",
  yearly: [
    { key: "Y22", label: "AY 2022-23", start: 2022 }, { key: "Y23", label: "AY 2023-24", start: 2023 },
    { key: "Y24", label: "AY 2024-25", start: 2024 }, { key: "PY", label: "AY 2025-26", start: 2025 },
    { key: "CY", label: "AY 2026-27", start: 2026 }],
  yearLabels: { CY: "CY AY 2026-27", PY: "PY AY 2025-26" },
  cyText: "AY 2026-27", pyText: "AY 2025-26",
  ay: { CY: "AY 2026-27", PY: "AY 2025-26" },
  hint: "Returns filed by due date ÷ returns due · one column per assessment year",
  chartTitle: "Income Tax Filing Compliance % – CY vs PY",
  tableTitle: "Income Tax Returns by Entity and Assessment Year",
  totalLabel: "Total returns due",
  totalSub: "income tax returns due",
  columns: ["entity", "ay", "due", "status"],
  build({ rng: r, YEARS, ENTITIES, filingDate }) {
    // every entity files one type of return (ITR-6, company) – four returns a year (the entity and its group companies);
    // due 31 Oct, or 30 Nov for Entity 1 (transfer pricing). Due: [month (0 = Jan), day]
    const N = 4, DUE = [9, 31];
    const out = [];
    Object.entries(YEARS).forEach(([yk, y]) => ENTITIES.forEach((e, ei) => {
      // compliance has improved year on year
      const lift = { Y22: -0.12, Y23: -0.08, Y24: -0.04, PY: 0, CY: 0.1 }[yk];
      const habit = [0.85, 0.74, 0.82][ei] + lift;
      const [mo, day] = ei === 0 ? [10, 30] : DUE;                                   // the assessment year starts on 1 Apr
      const due = new Date(y.start, mo, day), m = (mo + 9) % 12;                      // m: 0 = Apr
      for (let k = 0; k < N; k++)
        out.push({ year: yk, entity: e.id, m, start: new Date(y.start, 3, 1), due, filed: filingDate(r, yk, due, habit - 0.06) });   // audit cases slip a little
    }));
    return out;
  },
});
