// Validates app/deals.js before screenshots. Run: node validate.mjs
// Checks: field completeness, sale < usual, % math, duplicate product+store,
// totals (48-55 deals, 8-10 stores, 6-8 categories), INFLATED count 2-4,
// cross-store products >= 8, NEW LOW deals carry "low" evidence.
import { DEALS, CATEGORIES, STORES } from './app/deals.js';

const errors = [];
const warnings = [];
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

if (DEALS.length < 48 || DEALS.length > 55) errors.push(`deal count ${DEALS.length} outside 48-55`);
const stores = new Set(DEALS.map((d) => d.store));
if (stores.size < 8 || stores.size > 10) errors.push(`store count ${stores.size} outside 8-10: ${[...stores].join(', ')}`);
const cats = new Set(DEALS.map((d) => d.category));
if (cats.size < 6 || cats.size > 8) errors.push(`category count ${cats.size} outside 6-8: ${[...cats].join(', ')}`);

const seen = new Set();
const byProduct = new Map();
let inflated = 0;
let newLow = 0;
for (const [i, d] of DEALS.entries()) {
  const tag = `deal ${i} (${d.product ?? '?'})`;
  for (const f of ['product', 'store', 'url', 'category', 'verdict', 'evidence', 'checked', 'source']) {
    if (!d[f] || String(d[f]).trim() === '') errors.push(`${tag}: missing ${f}`);
  }
  if (d.category && !CATEGORIES.includes(d.category)) errors.push(`${tag}: bad category ${d.category}`);
  if (d.store && !STORES.includes(d.store)) errors.push(`${tag}: bad store ${d.store}`);
  if (typeof d.sale !== 'number' || typeof d.usual !== 'number') errors.push(`${tag}: sale/usual not numbers`);
  else if (d.sale >= d.usual) errors.push(`${tag}: sale ${d.sale} >= usual ${d.usual}`);
  if (d.url && !/^https:\/\//.test(d.url)) errors.push(`${tag}: bad url ${d.url}`);
  if (d.checked && !d.checked.includes('28 Nov 2026')) warnings.push(`${tag}: checked line lacks "28 Nov 2026"`);
  if (d.verdict === 'inflated') inflated++;
  if (d.verdict === 'newlow') {
    newLow++;
    if (!/low|lowest|record/i.test(d.evidence)) warnings.push(`${tag}: newlow without "low" evidence`);
  }
  const key = `${norm(d.product)}|${norm(d.store)}`;
  if (seen.has(key)) errors.push(`${tag}: duplicate product+store`);
  seen.add(key);
  const pk = norm(d.product);
  if (!byProduct.has(pk)) byProduct.set(pk, new Set());
  byProduct.get(pk).add(d.store);
  // alsoAt lists the same product at other stores — those count too.
  for (const a of d.alsoAt || []) byProduct.get(pk).add(a.store);
}
if (inflated < 2 || inflated > 4) errors.push(`INFLATED count ${inflated} outside 2-4`);
const cross = [...byProduct.entries()].filter(([, s]) => s.size >= 2);
if (cross.length < 8) errors.push(`cross-store products ${cross.length} < 8: ${cross.map(([p]) => p).join(' | ')}`);

console.log(`deals: ${DEALS.length} | stores: ${stores.size} | categories: ${cats.size}`);
console.log(`verdicts: newlow ${newLow}, inflated ${inflated}`);
console.log(`cross-store products: ${cross.length}`);
for (const [p, s] of cross) console.log(`  x-store: ${p} — ${[...s].join(', ')}`);
for (const w of warnings) console.log('WARN:', w);
if (errors.length) {
  for (const e of errors) console.log('ERROR:', e);
  process.exit(1);
}
console.log('VALIDATE OK');
