// filters.js — pure deal filtering and sorting. No DOM here, so the rules
// can be read (and checked) on their own.

export const VERDICTS = {
  newlow: { label: "New low", rank: 0 },
  strong: { label: "Strong", rank: 1 },
  routine: { label: "Routine", rank: 2 },
  inflated: { label: "Inflated", rank: 3 },
};

export function pctOff(deal) {
  return Math.round((1 - deal.sale / deal.usual) * 100);
}

export function saved(deal) {
  return +(deal.usual - deal.sale).toFixed(2);
}

export function applyFilters(deals, state) {
  const q = state.q.trim().toLowerCase();
  return deals.filter((d) => {
    if (state.verdict && d.verdict !== state.verdict) return false;
    if (state.newlows && d.verdict !== "newlow") return false;
    if (state.category !== "All" && d.category !== state.category) return false;
    if (state.store !== "All" && d.store !== state.store) return false;
    if (pctOff(d) < state.minPct) return false;
    if (q && !(d.product + " " + d.store + " " + d.category).toLowerCase().includes(q)) return false;
    return true;
  });
}

export function sortDeals(deals, key) {
  const list = [...deals];
  if (key === "pct") return list.sort((a, b) => pctOff(b) - pctOff(a));
  if (key === "saved") return list.sort((a, b) => saved(b) - saved(a));
  if (key === "price") return list.sort((a, b) => a.sale - b.sale);
  // "best": verdict first, then biggest % off.
  return list.sort(
    (a, b) => VERDICTS[a.verdict].rank - VERDICTS[b.verdict].rank || pctOff(b) - pctOff(a),
  );
}

export function money(n) {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
}
