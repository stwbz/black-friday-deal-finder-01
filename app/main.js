// main.js — wires the page together: state, filters, views, quiz.
// Deal data lives in deals.js; filtering rules in filters.js; DOM in render.js.

import { CATEGORIES, DEALS, STORES } from "./deals.js";
import { applyFilters, sortDeals } from "./filters.js";
import { dealCard, renderCompare, renderGrid, renderLegend, renderStats, renderTop } from "./render.js";

const state = { q: "", category: "All", store: "All", minPct: 0, sort: "best", newlows: false, verdict: "" };
let compareQ = "";

const $ = (id) => document.getElementById(id);

function refresh() {
  const list = sortDeals(applyFilters(DEALS, state), state.sort);
  renderGrid(list, DEALS.length);
  const filtering =
    state.q.trim() !== "" || state.category !== "All" || state.store !== "All" ||
    state.minPct > 0 || state.sort !== "best" || state.newlows || state.verdict !== "";
  // F2: the top picks duplicate the grid once a filter is on — hide them so
  // the results get the room.
  document.querySelector(".top-picks").classList.toggle("hidden", filtering);
  // F1: reset only makes sense while something is filtered.
  document.getElementById("resetFilters").hidden = !filtering;
  // F1: the control that is actually filtering gets the amber accent.
  $("q").parentElement.classList.toggle("active", state.q.trim() !== "");
  $("store").classList.toggle("active", state.store !== "All");
  $("discount").classList.toggle("active", state.minPct > 0);
  $("sort").classList.toggle("active", state.sort !== "best");
  // M2: badge on the Filter & Sort button counts the drawer controls in use.
  const advCount =
    (state.store !== "All" ? 1 : 0) + (state.minPct > 0 ? 1 : 0) +
    (state.sort !== "best" ? 1 : 0) + (state.newlows ? 1 : 0);
  const fc = $("filterCount");
  fc.hidden = advCount === 0;
  fc.textContent = advCount ? ` \u00b7 ${advCount}` : "";
  document.querySelectorAll("#legend .chip").forEach((c) => {
    const on = c.dataset.verdict === state.verdict;
    c.classList.toggle("on", on);
    c.setAttribute("aria-pressed", on ? "true" : "false");
  });
  document.querySelectorAll("#catPills .pill").forEach((p) => {
    p.classList.toggle("on", p.dataset.cat === state.category);
  });
}

function resetFilters() {
  state.q = "";
  state.category = "All";
  state.store = "All";
  state.minPct = 0;
  state.sort = "best";
  state.newlows = false;
  state.verdict = "";
  $("q").value = "";
  $("store").value = "All";
  $("discount").value = "0";
  $("sort").value = "best";
  $("newlows").checked = false;
  $("filters").classList.remove("drawer-open");
  refresh();
}

function showView(name) {
  for (const v of ["deals", "compare", "quiz", "how"]) {
    document.getElementById("view-" + v).classList.toggle("on", v === name);
  }
  document.querySelectorAll("[data-view]").forEach((b) => {
    b.classList.toggle("on", b.dataset.view === name);
  });
  window.scrollTo({ top: 0 });
}

function buildControls() {
  const store = $("store");
  store.append(new Option("All stores", "All"));
  for (const s of STORES) store.append(new Option(s, s));

  const pills = $("catPills");
  for (const c of ["All", ...CATEGORIES]) {
    const p = document.createElement("button");
    p.className = "pill" + (c === "All" ? " on" : "");
    p.dataset.cat = c;
    p.textContent = c;
    p.addEventListener("click", () => {
      state.category = c;
      refresh();
    });
    pills.append(p);
  }

  $("q").addEventListener("input", (e) => {
    state.q = e.target.value;
    refresh();
  });
  $("store").addEventListener("change", (e) => {
    state.store = e.target.value;
    refresh();
  });
  $("discount").addEventListener("change", (e) => {
    state.minPct = Number(e.target.value);
    refresh();
  });
  $("sort").addEventListener("change", (e) => {
    state.sort = e.target.value;
    refresh();
  });
  $("newlows").addEventListener("change", (e) => {
    state.newlows = e.target.checked;
    refresh();
  });
  $("filterBtn").addEventListener("click", () => {
    $("filters").classList.toggle("drawer-open");
  });
  $("resetFilters").addEventListener("click", resetFilters);
  $("compareQ").addEventListener("input", (e) => {
    compareQ = e.target.value;
    renderCompare(DEALS, compareQ);
  });

  document.querySelectorAll("[data-view]").forEach((b) => {
    b.addEventListener("click", () => showView(b.dataset.view));
  });
}

function initFromUrl() {
  const params = new URLSearchParams(location.search);
  if (params.get("category")) state.category = params.get("category");
  if (params.get("store")) state.store = params.get("store");
  if (params.get("discount")) state.minPct = Number(params.get("discount"));
  if (params.get("sort")) state.sort = params.get("sort");
  if (params.get("q")) state.q = params.get("q");
  if (params.get("newlows") === "1") state.newlows = true;
  // Always mirror the URL state into the controls, so a shared/filtered
  // link shows the same filter the grid is actually using.
  $("q").value = state.q;
  $("store").value = state.store;
  $("discount").value = String(state.minPct);
  $("sort").value = state.sort;
  $("newlows").checked = state.newlows;
  const view = (location.hash || "").replace("#", "");
  if (["compare", "quiz", "how"].includes(view)) showView(view);
}

function runQuiz() {
  const pick = (name) => document.querySelector(`.opts[data-q="${name}"] .opt.on`)?.dataset.v ?? "any";
  const who = pick("who");
  const budget = pick("budget");
  const want = pick("want");
  const byCat = { gamer: "Gaming", home: "Home & Kitchen", kids: "Toys", tech: "TVs & Tech" };
  let pool = DEALS.filter((d) => d.verdict === "newlow" || d.verdict === "strong");
  if (who !== "any" && byCat[who]) pool = pool.filter((d) => d.category === byCat[who]);
  if (budget !== "any") pool = pool.filter((d) => d.sale <= Number(budget));
  if (want === "low") pool = pool.filter((d) => d.verdict === "newlow");
  if (want === "deal") pool = [...pool].sort((a, b) => (1 - b.sale / b.usual) - (1 - a.sale / a.usual));
  const box = $("quizResult");
  box.replaceChildren();
  const picks = pool.slice(0, 3);
  if (!picks.length) {
    const p = document.createElement("p");
    p.textContent = "Nothing fits that exact mix — try a bigger budget or 'Anyone'.";
    box.append(p);
    return;
  }
  for (const d of picks) box.append(dealCard(d));
}

function scrollToParam() {
  // Deep-link scroll (?scroll=grid) runs after the grid is rendered, so the
  // layout is final when we measure — unlike a native #anchor jump, which
  // fires while the grid is still empty and lands in the wrong place.
  // The timeout lets the first paint happen first: scrolling before paint
  // leaves headless screenshots blank.
  const target = new URLSearchParams(location.search).get("scroll");
  if (!target) return;
  const el = document.getElementById(target);
  if (!el) return;
  setTimeout(() => {
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: "instant" });
  }, 350);
}

document.querySelectorAll(".opts").forEach((group) => {
  group.addEventListener("click", (e) => {
    const btn = e.target.closest(".opt");
    if (!btn) return;
    group.querySelectorAll(".opt").forEach((o) => o.classList.remove("on"));
    btn.classList.add("on");
  });
});
document.getElementById("quizGo").addEventListener("click", runQuiz);

const toTop = document.getElementById("toTop");
window.addEventListener("scroll", () => {
  toTop.classList.toggle("show", window.scrollY > 600);
}, { passive: true });
toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

buildControls();
renderStats(DEALS, STORES);
renderLegend(DEALS, (v) => {
  state.verdict = state.verdict === v ? "" : v;
  refresh();
});
renderTop(DEALS);
renderCompare(DEALS);
initFromUrl();
refresh();
scrollToParam();
