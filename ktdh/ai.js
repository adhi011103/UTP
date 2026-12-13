// KTDH – shared pieces of the AI Overview panel (rule-based narrative + one figure box),
// the same look as the AI Overview on the KIGS KPIs. Each KPI module writes its own text.
window.KTDH_AI = {
  html: `<div class="panel ai-panel gf-ai"><div class="panel-head"><h2><span class="ai-spark">&#10022;</span> AI Overview</h2></div>
    <div class="ai-body"><p class="ai-narrative"></p><div class="ai-recovery"></div></div></div>`,
  fill(root, narrative, gauge) {
    const p = root && root.querySelector(".gf-ai"); if (!p) return;
    p.querySelector(".ai-narrative").innerHTML = narrative; p.querySelector(".ai-recovery").innerHTML = gauge || "";
  },
  gauge(label, value, color, pct, sub) {
    return `<span class="rec-label">${label}</span><span class="rec-value" style="color:${color}">${value}</span>
      <span class="rec-bar"><i style="width:${Math.max(0, Math.min(pct, 100))}%;background:${color}"></i></span><span class="rec-sub">${sub}</span>`;
  },
  tone: (p, good = 95, ok = 80) => p >= good ? "#2e9e5b" : p >= ok ? "#e9b300" : "#d64545",
  cof: () => parseFloat((document.getElementById("cofFilter") || {}).value) || 9,
};
