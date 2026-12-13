// KTDH modules filter by entity (Entity 1/2/3); this dashboard's top bar filters by GSTIN.
// Each entity is the registration in one state, so the GSTIN selection drives a hidden "entityFilter".
(() => {
  const MAP = { "27AABCX1234F1Z5": "E1", "29AABCX1234F1Z1": "E2", "07AABCX1234F1Z9": "E3" };
  let ent = document.getElementById("entityFilter");
  if (!ent) {
    ent = document.createElement("select"); ent.id = "entityFilter"; ent.hidden = true;
    ent.innerHTML = '<option value="all">All entities</option><option value="E1">Entity 1</option><option value="E2">Entity 2</option><option value="E3">Entity 3</option>';
    document.body.appendChild(ent);
  }
  const gstin = document.getElementById("gstinFilter");
  const sync = () => { const v = MAP[gstin.value] || "all"; if (ent.value !== v) { ent.value = v; ent.dispatchEvent(new Event("change")); } };
  sync();                                       // before the KTDH modules start, so they begin with the right entity
  gstin.addEventListener("change", sync);
})();
