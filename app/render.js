// render.js — turns deal data into DOM. No filtering logic here; it only
// draws what filters.js hands it, so the numbers on screen always come from
// the same sale/usual pair as the data file.

import { VERDICTS, money, pctOff, saved } from "./filters.js";

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

export function renderStats(deals, stores) {
  const box = document.getElementById("stats");
  const newlows = deals.filter((d) => d.verdict === "newlow").length;
  const biggest = Math.max(...deals.map(pctOff));
  const total = deals.reduce((s, d) => s + saved(d), 0);
  const items = [
    ["Deals", String(deals.length), ""],
    ["Stores", String(stores.length), ""],
    ["New lows", String(newlows), "green"],
    ["Biggest cut", "−" + biggest + "%", "amber"],
    ["Total savings", money(Math.round(total)), "green"],
  ];
  box.replaceChildren();
  for (const [label, value, tone] of items) {
    const s = el("div", "stat");
    s.append(el("span", "", label));
    s.append(el("b", tone, value));
    box.append(s);
  }
}

export function renderLegend(deals, onPick) {
  const box = document.getElementById("legend");
  box.replaceChildren();
  box.append(el("span", "lbl", "Verdicts:"));
  for (const [key, v] of Object.entries(VERDICTS)) {
    const n = deals.filter((d) => d.verdict === key).length;
    const chip = el("button", "chip");
    chip.dataset.verdict = key;
    chip.title = `Filter by ${v.label}`;
    chip.setAttribute("aria-pressed", "false");
    const dot = el("span", "dot " + key);
    chip.append(dot, document.createTextNode(`${v.label} · ${n}`));
    chip.addEventListener("click", () => onPick(key));
    box.append(chip);
  }
}

export function renderTop(deals) {
  const box = document.getElementById("topPicks");
  const best = [...deals]
    .filter((d) => d.verdict === "newlow" || d.verdict === "strong")
    .sort((a, b) => pctOff(b) - pctOff(a))
    .slice(0, 3);
  box.replaceChildren();
  best.forEach((d, i) => {
    const c = el("div", "top-card");
    c.append(el("div", "rank", `#${i + 1} · ${VERDICTS[d.verdict].label}`));
    c.append(el("div", "p", d.product));
    const pr = el("div", "pr");
    pr.append(el("b", "", money(d.sale)));
    pr.append(el("span", "was", money(d.usual)));
    pr.append(document.createTextNode(`  −${pctOff(d)}% · save ${money(saved(d))} at ${d.store}`));
    c.append(pr);
    box.append(c);
  });
}

export function dealCard(d) {
  const c = el("article", "card");
  const meta = el("div", "meta");
  meta.append(el("span", "", d.store), el("span", "", d.category));
  c.append(meta);
  c.append(el("h3", "", d.product));
  const pr = el("div", "price-row");
  pr.append(el("span", "price", money(d.sale)));
  pr.append(el("span", "was", money(d.usual)));
  pr.append(el("span", "pct", "−" + pctOff(d) + "%"));
  c.append(pr);
  c.append(el("div", "save", "You save " + money(saved(d))));
  c.append(el("span", "badge " + d.verdict, VERDICTS[d.verdict].label));
  c.append(el("p", "evidence", d.evidence));
  const foot = el("div", "card-foot");
  if (d.alsoAt && d.alsoAt.length) {
    const row = el("div", "compare-row");
    const cheapest = [...d.alsoAt, { store: d.store, price: d.sale }].sort((a, b) => a.price - b.price)[0];
    const parts = [`Also at ${d.alsoAt.map((a) => `${a.store} ${money(a.price)}`).join(" · ")}`];
    row.innerHTML = "";
    row.append(document.createTextNode(parts[0] + " — "));
    const b = el("b", "", `cheapest: ${cheapest.store} ${money(cheapest.price)}`);
    row.append(b);
    foot.append(row);
  }
  foot.append(el("p", "checked", `Checked ${d.checked} · ${d.store}, via ${d.source}`));
  const go = el("a", "go", `View at ${d.store} →`);
  go.href = d.url;
  go.target = "_blank";
  go.rel = "noopener";
  foot.append(go);
  c.append(foot);
  return c;
}

export function renderGrid(deals, total) {
  const grid = document.getElementById("grid");
  const line = document.getElementById("resultLine");
  line.replaceChildren();
  line.append(
    document.createTextNode("Showing "),
    el("b", "", String(deals.length)),
    document.createTextNode(` of ${total} deals`),
    document.createTextNode(" · Checked 28 Nov"),
  );
  grid.replaceChildren();
  if (!deals.length) {
    grid.append(el("p", "empty", "No deals match — clear a filter or try another search."));
    return;
  }
  for (const d of deals) grid.append(dealCard(d));
}

export function renderCompare(deals, q = "") {
  const table = document.getElementById("compareTable");
  const query = q.trim().toLowerCase();
  const rows = deals
    .filter((d) => d.alsoAt && d.alsoAt.length)
    .filter((d) => !query || d.product.toLowerCase().includes(query));
  const head = document.createElement("tr");
  for (const h of ["Product", "Store", "Verdict", "Price", "Usual", "Off", "Buy"]) head.append(el("th", "", h));
  const thead = document.createElement("thead");
  thead.append(head);
  const tbody = document.createElement("tbody");
  rows.forEach((d, gi) => {
    const options = [{ store: d.store, price: d.sale, url: d.url }, ...d.alsoAt].sort(
      (a, b) => a.price - b.price,
    );
    const best = options[0].price;
    options.forEach((o, oi) => {
      const tr = document.createElement("tr");
      if (oi === 0) tr.classList.add("grp-first");
      if (gi % 2 === 1) tr.classList.add("grp-alt");
      tr.append(el("td", "", d.product));
      tr.append(el("td", "", o.store));
      const vtd = el("td", "");
      vtd.append(el("span", "badge " + d.verdict, VERDICTS[d.verdict].label));
      tr.append(vtd);
      tr.append(el("td", o.price === best ? "best" : "", money(o.price)));
      tr.append(el("td", "", money(d.usual)));
      const off = pctOff({ sale: o.price, usual: d.usual });
      tr.append(el("td", "", off > 0 ? "−" + off + "%" : "—"));
      const buy = el("td", "");
      if (o.url) {
        const a = el("a", "buy", "Buy →");
        a.href = o.url;
        a.target = "_blank";
        a.rel = "noopener";
        buy.append(a);
      } else {
        buy.textContent = "—";
      }
      tr.append(buy);
      tbody.append(tr);
    });
  });
  if (!rows.length) {
    const tr = document.createElement("tr");
    const td = el("td", "", "No product matches — try another search.");
    td.colSpan = 7;
    tr.append(td);
    tbody.append(tr);
  }
  table.replaceChildren(thead, tbody);
}
