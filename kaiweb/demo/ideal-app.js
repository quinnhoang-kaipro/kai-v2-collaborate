/* Shop with Kai — ideal shopping concept: the app.
   Four screens over one set of data: Shop (list · shelf · references),
   Review & order, Pickup (the crew's phone), and Design notes (static).
   Everything re-renders from state S; clicks go through [data-act]. */
(function(){
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const money = n => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const money0 = n => '$' + Math.round(n).toLocaleString('en-US');
const md = d => d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
const wmd = d => d.toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric'});
const TOMORROW = new Date(2026, 10, 19);
const same = (a, b) => a.toDateString() === b.toDateString();
const rel = d => same(d, TODAY) ? 'today' : same(d, TOMORROW) ? 'tomorrow' : wmd(d);
const plural = (w, n) => n === 1 || /^[A-Z]+$/.test(w) ? w : /x$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's';
const IC = {
  handoff: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h12.5M11.5 6l4 4-4 4"/><path d="M3 4.5v11"/></svg>',
  cart: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2.5 3.5h2.2l2 9.5h8.6l1.7-6.6H5.6"/><circle cx="8" cy="16.2" r="1.1" fill="currentColor"/><circle cx="14.3" cy="16.2" r="1.1" fill="currentColor"/></svg>',
  search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="7" cy="7" r="4.8"/><path d="M10.6 10.6 14 14"/></svg>',
  stack: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="14" height="4"/><rect x="3" y="9" width="14" height="4"/><rect x="3" y="15" width="14" height="2.5"/></svg>',
  swap: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h9l-2.5-2.5M13 11H4l2.5 2.5"/></svg>'
};

/* ── Substitution ────────────────────────────────────────────────────
   What happens when a product is out of stock is a team setting, set once
   for the organization (here: only products within the template), so nobody is
   asked every time. Anyone can change it for one item: from the shelf, the
   product sheet or Review & order, in the "If this item is out of stock"
   dialog. "Choose a replacement now" keeps up to two chosen substitutes. */
const SUB_TEAM = 'template';
const SUB_IC = {
  choose: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.5"/><path d="m6.6 10.2 2.3 2.3 4.6-4.9"/></svg>',
  template: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2.5" width="12" height="15"/><path d="M7 6.5h6M7 10h6M7 13.5h3.5"/></svg>',
  similar: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 8A6 6 0 0 0 5 5.6L3.5 7.2"/><path d="M3.5 3.5v3.7h3.7"/><path d="M4.5 12A6 6 0 0 0 15 14.4l1.5-1.6"/><path d="M16.5 16.5v-3.7h-3.7"/></svg>',
  approval: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.5 1.5H4z"/><path d="M8.5 17.5h3"/></svg>',
  none: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4.5 4 8l3.5 3.5"/><path d="M4 8h7.5a4.5 4.5 0 0 1 0 9H8"/></svg>'
};
const SUB_OPTS = {
  choose: {t: 'Choose a replacement now', s: 'Approve it in advance. The crew swaps to it on the spot as a pre-approved substitution.', short: 'Chosen substitute'},
  template: {t: 'Only products within the template', s: 'Swap only to a product the job’s template already uses for this kind of item. No change order; you’ll see what was swapped. Anything else asks you first.', short: 'Within the template'},
  approval: {t: 'Require my approval to replace', s: 'The crew asks you from the store. Approved swaps go into the next change order; if you don’t reply, it’s left off.', short: 'Ask me first'},
  none: {t: 'Don’t replace', s: 'If it’s out, it’s left off this pickup and stays on your list.', short: 'Don’t replace'}
};
NEEDS.forEach(n => { n.sub = n.backups.length ? 'choose' : null; n.subNote = ''; n.planQty = n.qty; });
// The product the job's template put on each item. It keeps its "Template pick" tag after a swap.
const TEMPLATE_PICK = Object.fromEntries(NEEDS.filter(n => n.pick).map(n => [n.id, n.pick]));
const isTpl = (sku, ns) => ns.some(n => TEMPLATE_PICK[n.id] === sku);
const subMode = n => n.sub || SUB_TEAM;
/* One line saying what happens if it's out, for one item or a combined line. */
function subLabel(ns, sku){
  const m = subMode(ns[0]), mixed = ns.some(n => subMode(n) !== m);
  if(mixed) return {m, html: 'Different for each room', team: false};
  // A product never substitutes for itself: the sheet for X leaves X out.
  const subs = m === 'choose' ? [...new Set(ns.flatMap(n => n.backups))].filter(s => s !== sku).map(s => CATALOG[s]).filter(Boolean) : [];
  const html = m === 'choose' ? (subs.length ? `Replace with ${subs.map(c => esc(c.name.split(/,|\(/)[0].trim())).join(', then ')}` : 'Choose a replacement') : SUB_OPTS[m].short;
  return {m, html, team: !ns.some(n => n.sub)};
}
function subLineHtml(ns, lead, sku){
  const L = subLabel(ns, sku);
  return `<button type="button" class="sub-ln" data-act="sub-open" data-ids="${ns.map(n => n.id).join(',')}"${sku ? ` data-sku="${sku}"` : ''} title="Change what happens if it's out of stock">
    <span class="sub-ic">${SUB_IC[L.m]}</span><span>${lead || ''}${L.html}</span><u>Change</u></button>`;
}
function subOpen(ids, sku){
  const ns = ids.map(need).filter(Boolean); if(!ns.length) return;
  const n0 = ns[0];
  S.subDraft = {ids, sku: sku || null, mode: subMode(n0), note: n0.subNote || '', picks: [...new Set(ns.flatMap(n => n.backups))].filter(s => s !== sku).slice(0, 2)};
  renderSub();
}
function subCands(ns){
  const n0 = ns[0], sk = S.subDraft.sku || n0.pick, p = sk && CATALOG[sk]; if(!p) return [];
  const chosen = S.subDraft.picks.map(s => CATALOG[s]).filter(Boolean);
  const rest = BY_CAT[n0.cat].filter(c => c.sku !== p.sku && !S.subDraft.picks.includes(c.sku) && c.mood && ns.every(n => fitsNeed(c, n)))
    .sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price));
  return chosen.concat(rest).slice(0, Math.max(4, chosen.length));
}
function renderSub(){
  let host = document.getElementById('subhost');
  if(!host){ host = document.createElement('div'); host.id = 'subhost'; document.body.appendChild(host); }
  const dr = S.subDraft; if(!dr){ host.innerHTML = ''; return; }
  const ns = dr.ids.map(need), n0 = ns[0], sk = dr.sku || n0.pick, p = sk && CATALOG[sk];
  const q = ns.reduce((a, n) => a + n.qty, 0), b = p ? buy(p, q, offerOf(n0, p)) : null;
  const opt = k => {
    const on = dr.mode === k, o = SUB_OPTS[k];
    const picks = k === 'choose' && on ? `<div class="sm-picks">${subCands(ns).map(c => {
        const sel = dr.picks.indexOf(c.sku), dl = b ? buy(c, q, c.offers[0]).total - b.total : 0;
        return `<button type="button" class="sm-pick${sel >= 0 ? ' on' : ''}" data-act="sub-pick" data-sku="${c.sku}"><img src="${ART.product(c)}" alt="">
          <span><b>${esc(c.name)}</b><span>${esc(c.brand)} · ${Math.abs(dl) < 1 ? 'same price' : dl > 0 ? money0(dl) + ' more' : money0(-dl) + ' less'}</span></span><span class="sm-chk">${sel >= 0 ? sel + 1 : ''}</span></button>`;
      }).join('')}<p class="sm-hint">Pick up to 2. The crew tries 1 first, then 2.</p></div>` : '';
    return `<button type="button" class="sm-opt${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="sub-mode" data-v="${k}">
      <span class="sm-ic">${SUB_IC[k]}</span><span class="sm-t"><b>${o.t}</b><span>${o.s}</span></span><span class="sm-radio" aria-hidden="true"></span></button>${picks}`;
  };
  host.innerHTML = `<div class="sm-wrap" data-act="sub-close"><div class="sm" role="dialog" aria-modal="true" aria-label="If this item is out of stock" data-stop="1">
    <button type="button" class="sm-back" data-act="sub-close" aria-label="Back">←</button>
    <h3>If this item is out of stock</h3>
    ${p ? `<div class="sm-item"><img src="${ART.product(p)}" alt=""><div><b>${esc(p.name)}</b><span>${b.label} · ${money(b.total)} · ${ns.length > 1 ? `${ns.length} tasks` : esc(ROOM[n0.room].name)}</span></div></div>` : ''}
    <div class="sm-opts" role="radiogroup">${['choose', 'template', 'approval', 'none'].map(opt).join('')}</div>
    <label class="sm-note"><b>Add note</b><input id="subNote" type="text" value="${esc(dr.note)}" placeholder="e.g. Same color family, nothing darker" autocomplete="off"></label>
    <div class="sm-ft"><button type="button" class="btn ink block" data-act="sub-save">Save</button>
      <p>Your team's setting is “${SUB_OPTS[SUB_TEAM].t.toLowerCase()}”. This changes it for this ${ns.length > 1 ? 'line' : 'item'} only.</p></div>
  </div></div>`;
}
function subSave(){
  const dr = S.subDraft; if(!dr) return;
  if(dr.mode === 'choose' && !dr.picks.length){ toast('Pick at least one replacement, or choose another option.'); return; }
  dr.ids.map(need).forEach(n => { n.sub = dr.mode === SUB_TEAM ? null : dr.mode; n.backups = dr.mode === 'choose' ? dr.picks.slice() : []; n.subNote = dr.note.trim(); });
  S.subDraft = null; renderSub();
  toast(`Saved. If it's out of stock: ${SUB_OPTS[dr.mode].short.toLowerCase()}.`);
  render();
}

// Combined pickup stock for the job's standard floor, so four rooms fit in one pickup.
CATALOG['SH-PAR'].offers[0].stock = 64;
CATALOG['SW-7029'].offers[0].stock = 40;

/* ── Where the job buys from (KaiWeb's Delivery & pickup, set once for the whole job) ──
   Which stores' products show, delivery and/or pickup, the delivery address,
   where to pick up near, and the store per retailer. Top right of Shop. */
const PROP = {addr: `${JOB.street}, ${JOB.city}`, zip: (JOB.city.match(/\d{5}/) || [''])[0]};
const STORE_OPTS = {hd: [['Wilmington #1863', 3.2], ['Leland #6574', 9.4]], low: [['Wilmington · Oleander Dr', 4.1], ['Porters Neck #2659', 8.8]],
  fd: [['Wilmington', 6.8]], fer: [['Wilmington Showroom', 5.5]]};
const FUL0 = {hd: 'pickup', low: 'pickup', fd: 'delivery', fer: 'delivery'};   // each store's way when both are on

/* ── State ── */
const S = {
  screen: 'shop', group: 'room', filter: 'all', youSet: null, justSet: '',   // justSet: the task just settled, for its ✓
  pv: 'labor', pvPrev: 'labor', pvAuto: false, wasShop: true, pvOpen: new Set(), pvShut: new Set(), pvFind: false, pvQ: '',   // the left panel: all | labor | materials; demo: opens on Labor and keeps whatever you pick
  sel: {kind: 'room', room: 'all'},   // Shop opens on All materials · every product type. need | type | room ('all' = every room) | dept (a department's items stacked, like a room)
  q: '', chips: new Set(), sort: 'rec',
  detail: null, detailImg: 0, detailFor: null, detailSh: null,   // detailSh: the shared item it was opened from · detailFor: the need a room-view sheet is for
  ref: {open: ['plan'], full: false, w: 420, ph: null, prod: null, flash: null, page: null, side: 'right'},   // the side panel: one reference or one page, on the left or the right
  pair: null,               // two pages side by side without the shelf, in pane order
  ack: new Set(), excl: {},
  ful: {...FUL0},
  ordFul: {},               // 'sup|buyer' → an order's own pickup / delivery
  rvOpen: null,            // Merged: purchase rows opened to show their items (null = the first one)
  rvDone: new Set(),
  po: null, poList: [],     // the purchase order open after Order (and the ones you can page through)
  poDraft: new Set(),       // orders shown as a draft PO, waiting for Place order
  planRoom: null, todoOpen: false, tkOpen: new Set(), tkShut: new Set(), tkRank: new Map(),
  g: {on: false, cur: null, more: '', done: new Set(), sureOpen: false, list: null, out: new Set()},   // out: tasks unticked from their type's decision; each becomes its own decision   // list: the decisions on the page, fixed while you work through them   // Guided Shop (Option C): decisions, one at a time
  picks: {st: 'none', p: 0, t0: 0, at: '', changed: new Map(), refresh: new Set(), rt0: 0, doneT: new Set(), front: [], ms: 0},   // product picks: made on request from the finished scope   // tkOpen/tkShut: which shelves are open on a room or department page   // todoOpen: Shop's bar, the Still to pick list
            // the floor plan, filtered to Needs product: the room whose list shows
  track: false, trackDay: 0,  // Track orders: the grid for what's been ordered or bought; trackDay moves 'today' for the demo
  tlCon: new Set(),         // Merged Timeline: contractors picked in the filter (none = all)
  tlMeth: new Set(),        // Merged Timeline: ways of getting it picked in the filter (store | pickup | delivery)          // Merged Timeline: weeks opened inside a big purchase
  fixKeep: new Set(),       // Merged: fixes you chose to keep as is        // Merged: purchases marked bought / ordered
  rvMore: new Set(),        // Review lines showing all their tasks
  lineFul: {},              // 'sup|sku' → a line's own pickup / delivery, where it differs from its order's
  src: {ret: 'all', mode: 'both', addr: PROP.addr, near: PROP.zip, store: {}, open: false},   // ret: 'all' or the stores ticked
  offer: {},                // need id → supplier, when the order uses another store
  placed: false,
  notes: {},                // notes added in the demo
  pk: {got: new Set(), sheet: null, toast: '', swaps: {}, skip: new Set()},
  subDraft: null,           // the substitution dialog while it's open
  dQty: null,               // the product sheet's count before Add
  dSup: null,               // the product sheet's store before Add (a pick changes store at once)
  car: {},                  // need id → how far its room-view carousel is scrolled
  shOpen: new Set(), shShut: new Set(), shAll: new Set(), shSel: null, shQ: {}, shBig: false   // shared products: items opened / folded, full task lists, the product picked and waiting for its tasks {k, sku, sup, off: unticked task ids}, searches, the bigger demo job
};

/* ── Helpers: needs, quantities, stock ── */
const need = id => NEEDS.find(n => n.id === id) || NEEDS.flatMap(n => n.more || []).find(x => x.id === id);
/* A task can hold several products ("adding adds"): the first is n.pick; the rest sit on n.more as
   need-like entries with their own product, amount, store, pickup/delivery and out-of-stock rule.
   They count in the task's total and allowance and each becomes its own line in Review & order. */
const withMore = n => [n, ...(n.more || [])];
const hostOf = n => n && n.xof ? need(n.xof) : n;
function mkMore(n, sku, qty){ return {id: `${n.id}~${sku}`, xof: n.id, of: n.of || n.id, cat: n.cat, room: n.room, task: n.task, opt: n.opt, desc: n.desc, fit: n.fit, src: n.src,
  pick: sku, qty, planQty: n.planQty, backups: [], sub: null, subNote: ''}; }
const selNeeds = () => S.sel.kind === 'need' ? [need(S.sel.id)] : S.sel.kind === 'room' ? NEEDS.filter(n => S.sel.room === 'all' || n.room === S.sel.room) : S.sel.kind === 'dept' ? NEEDS.filter(n => DEPT[n.cat] === S.sel.dept) : S.sel.kind === 'crew' ? NEEDS.filter(n => crew(n) === S.sel.crew) : NEEDS.filter(n => n.cat === S.sel.cat);
const stackSel = () => S.sel.kind === 'room' || S.sel.kind === 'dept' || S.sel.kind === 'crew';   // a room or a department: every item stacked
const exclSet = cat => S.excl[cat] || (S.excl[cat] = new Set());
const inclNeeds = () => S.sel.kind === 'need' ? selNeeds() : selNeeds().filter(n => !exclSet(n.cat).has(n.id));
const unitWord = (cat, n) => { const i = CAT_INFO[cat]; const w = i.unit === 'ea' ? i.packName : i.unit === 'gal' ? 'gallon' : i.unit; return plural(w, n); };
const qtyText = (cat, q) => `${q.toLocaleString()} ${unitWord(cat, q)}`;
const perUnit = p => p.unit === 'ea' || p.unit === 'suite' || p.unit === 'kit' ? 'each' : p.unit === 'gal' ? 'gallon' : p.unit;
const fitsNeed = (p, n) => !(p.size && n.fit && p.size !== n.fit);
const SUP_KEYS = Object.keys(SUPPLIERS);
const supOk = sup => S.src.ret === 'all' || S.src.ret.includes(sup);
const firstOffer = p => p.offers.find(o => supOk(o.sup)) || p.offers[0];   // the first of the job's stores that sells it
const sold = p => p.offers.some(o => supOk(o.sup));
const shipOn = () => S.src.mode !== 'pickup', pickOn = () => S.src.mode !== 'ship';
const shortAddr = v => String(v).split(',')[0];
const nearOff = () => S.src.near === PROP.zip ? 0 : (_h(S.src.near) % 40) / 10;
const miFor = (k, i) => Math.round((STORE_OPTS[k][i][1] + nearOff()) * 10) / 10;
// Every line that says where (cards, the product sheet, orders) reads the chosen store from SUPPLIERS.
function applyStores(){ SUP_KEYS.forEach(k => { const i = Math.min(S.src.store[k] || 0, STORE_OPTS[k].length - 1); SUPPLIERS[k].store = STORE_OPTS[k][i][0]; SUPPLIERS[k].mi = miFor(k, i); }); }
// An order's way covers all its lines: setting it clears the lines' own.
function setFul(sup, v){ S.ful[sup] = v; [S.lineFul, S.ordFul].forEach(m => Object.keys(m).forEach(k => { if(k.startsWith(sup + '|')) delete m[k]; })); }
const offerOf = (n, p) => (S.offer[n.id] && p.offers.find(o => o.sup === S.offer[n.id])) || firstOffer(p);
function buy(p, qty, o){
  o = o || firstOffer(p);
  if(p.pack > 1){
    const n = Math.ceil(qty / p.pack - 1e-9), cover = Math.round(n * p.pack * 10) / 10;
    return {n, cover, total: Math.round(cover * o.price * 100) / 100, label: `${n} ${plural(p.packName, n)}`, sub: `${cover.toLocaleString()} ${p.unit}`, o};
  }
  return {n: qty, cover: qty, total: Math.round(qty * o.price * 100) / 100, label: qtyText(p.cat, qty), sub: '', o};
}
/* ── Add, then a quantity stepper ──
   One action per product. Add puts it on the list; the button turns into a
   stepper counting what you'll buy (boxes, gallons, each). At one, − becomes
   a bin and takes it off. The plan's quantity is the starting point. */
const TRASH = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5h11M6 4.5V2.8h4v1.7M4 4.5l.7 9h6.6l.7-9"/></svg>';
const qtyForCount = (p, k) => p.pack > 1 ? Math.round(k * p.pack * 10) / 10 : k;
function setCount(n, p, k){ n.qty = qtyForCount(p, k); }
function stepperHtml(n, cls){
  const p = CATALOG[n.pick], b = buy(p, n.qty, offerOf(n, p)), last = b.n <= 1;
  // The number sits in the stepper; its unit (detectors, boxes, LF) sits beside it
  const unit = b.label.replace(/^[\d,.]+\s*/, '');
  return `<span class="stp-w${cls ? ' ' + cls : ''}"><div class="stp${cls ? ' ' + cls : ''}" role="group" aria-label="Quantity of ${esc(p.name)}, in ${esc(unit)}">
    <button type="button" data-act="qty" data-id="${n.id}" data-d="-1" aria-label="${last ? 'Remove' : 'One less'}" title="${last ? 'Remove from the list' : 'One less'}">${last ? TRASH : '−'}</button>
    <span class="stp-n"><b>${b.n.toLocaleString()}</b></span>
    <button type="button" data-act="qty" data-id="${n.id}" data-d="1" aria-label="One more" title="One more">+</button></div><span class="stp-u">${esc(unit)}</span></span>`;
}
function removePick(ns){
  ns = ns.filter(n => n.pick); if(!ns.length) return;
  const nm = CATALOG[ns[0].pick].name.split(/,|\(/)[0].trim();
  const snap = [...new Set(ns.map(hostOf))].map(h => [h, h.pick, h.qty, (h.more || []).slice(), S.offer[h.id]]);
  ns.forEach(n => {
    if(n.xof){ const h = need(n.xof); h.more = (h.more || []).filter(x => x !== n); return; }
    if(n.more && n.more.length){ const x = n.more.shift(); n.pick = x.pick; n.qty = x.qty; if(S.offer[x.id]) S.offer[n.id] = S.offer[x.id]; else delete S.offer[n.id]; return; }
    n.pick = null; n.qty = n.planQty;
  });
  toast(`Removed ${esc(nm)}${ns.length > 1 ? ` from ${ns.length} tasks` : ''}.`, () => { snap.forEach(([h, pk, q, more, of]) => { h.pick = pk; h.qty = q; h.more = more; if(of) S.offer[h.id] = of; else delete S.offer[h.id]; }); render(); });
  render();
}
const stockWord = (p, n) => p.pack > 1 ? plural(p.packName, n) : unitWord(p.cat, n);
function avail(p, qty, o){
  o = o || firstOffer(p);
  const b = buy(p, qty, o), sup = SUPPLIERS[o.sup], at = `${sup.name} ${sup.store.split(' · ')[0].replace('Wilmington ', '')}`;
  if(!supOk(o.sup)) return {cls: 'warn', ok: true, html: `<b>${esc(sup.name)} is off for this job</b> · turn it on in Delivery &amp; in store`, short: `${esc(sup.name)} is off`};
  if(!pickOn()) return {cls: 'ok', ok: true, html: `<b>Delivery</b> · arrives ${wmd(o.ship)} to ${esc(shortAddr(S.src.addr))}`, short: `Arrives ${wmd(o.ship)}`};
  const other = p.offers.find(x => x !== o && supOk(x.sup) && x.stock >= b.n);
  if(o.stock >= b.n && o.stock < b.n * 2 + 4) return {cls: 'warn', ok: true, html: `<b>Only ${o.stock} left</b> at ${esc(at)} · enough for this job`, short: `Only ${o.stock} left`};
  if(o.stock >= b.n) return {cls: 'ok', ok: true, html: `<b>In stock</b> · ${o.stock} ${stockWord(p, o.stock)} at ${esc(at)} · buy in store today`, short: 'In stock'};
  const why = o.stock ? `Only ${o.stock} of ${b.n} at ${esc(at)}` : `Out at ${esc(at)}`;
  return {cls: 'err', ok: false, html: `<b>${why}</b> · ${shipOn() ? 'delivery' : 'deliver to store'} ${wmd(o.ship)}${other ? ` · in stock at ${esc(SUPPLIERS[other.sup].name)}` : ''}`, short: o.stock ? 'Not enough in stock' : 'Out of stock'};
}
function score(p, needs){
  let s = 0;
  if(p.std) s += 50;
  s += p.mood ? 30 : -45;
  if(needs.some(n => !fitsNeed(p, n)) && !needs.some(n => fitsNeed(p, n))) s -= 120;
  if(needs.length === 1 && !fitsNeed(p, needs[0])) s -= 120;
  const q = needs.reduce((a, n) => a + n.qty, 0);
  if(p.offers.some(o => o.stock >= buy(p, q, o).n)) s += 12;
  s += Math.min(p.used, 40) / 4 + (p.up ? 3 : 0);
  return s;
}
const majorityPick = needs => {
  const c = {}; needs.forEach(n => { if(n.pick) c[n.pick] = (c[n.pick] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
};
const notesFor = needs => needs.flatMap(n => (NOTES[n.id] || []).concat(S.notes[n.id] || []).map(x => ({n, who: x[0], text: x[1], when: x[2]})));

/* ── Toast ── */
let toastT = null;
function toast(msg, undo, label){
  const el = $('#toast');
  el.innerHTML = `<div class="toast"><span>${msg}</span>${undo ? `<button type="button" data-act="undo">${label || 'Undo'}</button>` : ''}</div>`;
  toast.undo = undo || null;
  clearTimeout(toastT); toastT = setTimeout(() => { el.innerHTML = ''; toast.undo = null; }, undo ? 6000 : 3800);
}

/* ── Bar ── */
function renderBar(){
  $('#demoNav').querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === S.screen));
  /* The tabs: click one for that page on its own. Tick up to two to see them side
     by side, always in the same order (PANE_ORDER). A third waits until one is
     unticked. A tab open on its own shows no box: the ticks are only for side by side. */
  const panes = curPanes();
  document.querySelectorAll('.bar .tabs .tw').forEach(w => {
    const p = w.dataset.tab, on = panes.includes(p), c = w.querySelector('.tck');
    w.classList.toggle('on', on);
    if(!c) return;
    const full = !on && panes.length >= 2, last = on && panes.length === 1, nm = p === 'shop' ? 'Shop' : besName(p);
    c.setAttribute('aria-checked', String(on));
    c.setAttribute('aria-disabled', String(full));
    c.classList.toggle('is-last', last);
    c.title = full ? 'Two are showing. Untick one first.' : last ? `${nm} is showing. Tick another tab to see it beside.` : on ? `Untick to close ${nm}` : `Tick to show ${nm} side by side`;
  });
  // Track orders sits beside Review order once anything is ordered or bought, on every tab
  const tb = $('#trkBtn'), tn = groupsOf(orderLines()).flatMap(g => g.rows).filter(r => isDone(r.k, r.kind === 'store')).length;
  tb.hidden = !tn; tb.textContent = `Track orders · ${tn}`;
  const cb = $('#cartBtn');
  cb.innerHTML = `${IC.cart}<span>${S.placed ? 'Orders' : 'Review order'}</span>`;
  cb.title = S.placed ? 'Orders' : 'Review order';
  fitTabs();
}
/* The tabs sit over the page's text and mustn't run into the buttons on the
   right. Short of room, the bar tightens one step at a time: closer tabs and
   icons, then Review & order as just its icon, and, only on a very narrow
   window, the icons of tabs that aren't open. */
function fitTabs(){
  const bar = document.querySelector('.bar'), tabs = bar && bar.querySelector('.tabs'); if(!tabs) return;
  const room = () => { const t = tabs.getBoundingClientRect();
    const xs = [...bar.children].filter(e => e !== tabs).map(e => e.getBoundingClientRect()).filter(r => r.width && r.left > t.left).map(r => r.left);
    return xs.length ? Math.min(...xs) - 12 - t.right : 1; };
  for(let n = 0; n <= 3; n++){
    ['tf-1', 'tf-2', 'tf-3'].forEach((c, i) => bar.classList.toggle(c, n > i));
    if(room() >= 0) return;
  }
}
window.addEventListener('resize', fitTabs);
if(window.ResizeObserver){ const _bar = document.querySelector('.bar'); if(_bar) new ResizeObserver(() => fitTabs()).observe(_bar); }   // zoom, or a resize the event misses

/* ── Allowances (the KaiWeb concept) ──────────────────────────────────
   A task allowance covers labor and materials; a room's is its own, or the
   sum of its tasks' when each has one. They're a reference, not a cap: an
   amount with a dotted underline shows the breakdown on hover, a red dot
   marks over, and an item over its task allowance needs review — it's
   never steered toward something cheaper. Clicking opens the Cost Book. */
/* Demo: tasks that are labor only, with no product to buy. They sit in the panel (All and Labor),
   the scope of work and the labor totals, but never in Shop, picks or orders. */
const LABOR_ONLY = [
  {id: 'lo1', room: 'kitchen', crew: 'Apex Carpentry', task: 'Demo and haul away', labor: 650, desc: 'Remove the existing cabinets, laminate tops and backsplash. Haul everything to the dumpster and sweep the room broom-clean.'},
  {id: 'lo2', room: 'living', crew: 'FloorWorks', task: 'Patch and prep walls', labor: 420, desc: 'Patch nail holes and dings, skim the old fan-box repair, then sand and spot-prime before paint.'}
];
/* Demo: tasks whose product the contractor brings, so there's nothing to pick in Kai. */
const BY_GC = new Set(['k8', 'p2']);   // Interior doors (Apex Carpentry) · Shower wall and floor tile (Stone Bros)
const isGC = n => BY_GC.has(tkOf(n));
const HAT_P = '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>';   // a person: the contractor brings it
const HAT = `<svg class="hat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${HAT_P}</svg>`;
const gcInit = n => installerOf(n.of ? need(n.of) : n).split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const LO_SUM = (xs = LABOR_ONLY) => xs.reduce((a, t) => a + t.labor, 0);
const LO_IC = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.6 2.4a3.2 3.2 0 0 0-3.9 4.1L2.2 10a1.4 1.4 0 0 0 2 2l3.5-3.5a3.2 3.2 0 0 0 4.1-3.9L9.9 6.5 8.4 6 7.9 4.5z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const LABOR = {k1: 1200, k2: 1450, k3: 680, k4: 350, k7: 920, l1: 1100, p1: 450, p2: 2400};   // labor priced so far
const ROOM_ALLOW = {kitchen: 18000, pbath: 6000, pbed: 3500};
/* Department (materials) allowances, from the Default Flow template. Two departments have none yet. */
const DEPT_ALLOW = {Appliances: 4500, Bathroom: 4000, Electrical: 150, Flooring: 9000, 'Doors & Windows': 1200, Hardware: 150, 'Heating & Cooling': 400, Kitchen: 9500, 'Lighting & Ceiling Fans': 900, Paint: 1200};
/* Tasks and their options. Most tasks have one option; a second option names its
   task with of: (Kitchen Paint: walls, then trim and doors). */
const tkOf = n => n.of || n.id;
const optsOf = n => NEEDS.filter(x => tkOf(x) === tkOf(n));
const multiOpt = n => optsOf(n).length > 1;
const taskCount = ns => new Set(ns.map(tkOf)).size;
/* Stores show as their logo where we have one, else their name */
const supLogo = (k, cls) => { const s = SUPPLIERS[k]; return s.logo ? `<img class="sup-logo sup-${k}${cls ? ' ' + cls : ''}" src="${s.logo}" alt="${esc(s.name)}" title="${esc(s.name)}">` : esc(s.name); };   // sup-<store>: per-store sizing
const monoHtml = s => s.logo ? `<span class="mono has-logo"><img src="${s.logo}" alt="${esc(s.name)}" title="${esc(s.name)}"></span>` : `<span class="mono" style="background:${s.tone}">${s.mono}</span>`;
const firstPerTask = ns => ns.filter((n, i) => ns.findIndex(x => tkOf(x) === tkOf(n)) === i);
const optShort = n => (n.opt || n.task).split(' : ').pop();
// Where a line goes: the room, plus the option when its task has more than one.
const whereOf = n => ROOM[n.room].name + (multiOpt(n) ? ` · ${optShort(n)}` : '');
/* Any row in the left panel that opens and closes does so on a click: a row that also selects (a room, a product type) opens on the first click and folds on the next. */
// Opening a department opens its product types too, so its tasks show in one click (folding one still sticks)
const nvKids = k => { if(!k.startsWith('d:')) return; const d = k.slice(2); Object.keys(DEPT).filter(c => DEPT[c] === d).forEach(c => { S.pvShut.delete('c:' + c); S.pvOpen.add('c:' + c); }); };
const nvFlip = k => { if(S.pvShut.has(k)){ S.pvShut.delete(k); S.pvOpen.add(k); nvKids(k); } else { S.pvOpen.delete(k); S.pvShut.add(k); } renderList(); };
const whereTask = n => `${ROOM[n.room].name} › ${n.task}` + (multiOpt(n) ? ` · ${optShort(n)}` : '');   // a product type is shopped task by task
// A task's name, plus the option when it has more than one ("Paint · Trim and doors").
const taskLabel = n => n.task + (multiOpt(n) ? ` · ${optShort(n)}` : '');
const taskCost = n => needTotal(n) + (LABOR[n.id] || 0);
const overBy = n => (n.pick && n.allow) ? Math.max(0, taskCost(n) - n.allow) : 0;
const isOver = n => overBy(n) > .5;
function tipHtml(rows){
  return `<span class="tip" role="tooltip">${rows.map(([k, v, cls]) => `<span class="tip-k${cls ? ' ' + cls : ''}">${k}</span><span class="tip-v${cls ? ' ' + cls : ''}">${v}</span>`).join('')}<span class="tip-go">Click to open in Cost Book</span></span>`;
}
function allowRows(mat, lab, a, aLabel){
  const rows = [['Materials', money(mat)], ['Labor', lab ? money(lab) : 'not priced yet'], [aLabel, a ? money0(a) : 'not set', 'b']];
  if(a && mat + lab > a) rows.push(['Over by', money(mat + lab - a), 'over']);
  return rows;
}
/* One item: its amount, with the task breakdown on hover. */
function needAmtHtml(n, text){
  const mat = needTotal(n), lab = LABOR[n.id] || 0;
  return `<span class="alw has-tip${isOver(n) ? ' is-over' : ''}" tabindex="0" role="link" data-act="cost-book">${text}${tipHtml(allowRows(mat, lab, n.allow, 'Task allowance'))}</span>`;
}
/* A room: what's spent against its allowance. */
function roomCost(rid){
  const ns = NEEDS.filter(n => n.room === rid), mat = ns.reduce((a, n) => a + needTotal(n), 0), lab = ns.reduce((a, n) => a + (LABOR[n.id] || 0), 0);
  const ts = ns.filter(n => !n.of);   // a task's second option shares its allowance
  const own = ROOM_ALLOW[rid], a = own != null ? own : (ts.every(n => n.allow) ? ts.reduce((x, n) => x + n.allow, 0) : 0);
  return {mat, lab, own, a, over: a && mat + lab - a > .5 ? mat + lab - a : 0};
}
function roomAmtHtml(rid){
  const {mat, lab, own, a} = roomCost(rid), over = a && mat + lab > a;
  return `<span class="alw has-tip${over ? ' is-over' : ''}" tabindex="0" role="link" data-act="cost-book">${money0(mat + lab)}${a ? ` / ${money0(a)}` : ''}${tipHtml(allowRows(mat, lab, a, own != null ? 'Room allowance' : 'Task allowances, total'))}</span>`;
}

/* ═════════════ SHOP: the list ═════════════ */
function rowStatus(n){
  if(n.swap) return `<span class="tag ok">Swapped</span>`;
  if(!n.pick) return isGC(n) ? `<span class="tag">By ${esc(installerOf(n))}</span>` : `<span class="tag warn">Needs product</span>`;
  const p = CATALOG[n.pick], b = buy(p, n.qty, offerOf(n, p));
  return `<span class="amt num">${needAmtHtml(n, money(b.total))}</span>`;
}
function needRow(n){
  const on = S.sel.kind === 'need' && S.sel.id === n.id;
  const p = n.pick && CATALOG[n.pick];
  const sub = n.swap ? `<span style="color:var(--success)">Swapped at pickup · ${n.swap.pre ? 'pre-approved substitution' : n.swap.co ? 'in the next change order' : 'no change order'}</span>`
    : !p ? `<span class="todo">Choose a product · ${qtyText(n.cat, n.qty)}</span>`
    : `<span>${qtyText(n.cat, n.qty)} · ${esc(p.brand)} ${esc(p.name)}</span>`;
  const flags = isOver(n) ? '<span class="tag warn">Needs review</span>' : '';
  return `<button type="button" class="row${on ? ' on' : ''}" data-act="sel-need" data-id="${n.id}">
    <span class="th${p ? '' : ' empty'}">${p ? `<img src="${ART.product(p)}" alt="">` : '+'}</span>
    <span class="tx"><b>${esc(n.task)}</b>${sub}</span>
    <span class="rt">${rowStatus(n)}${flags ? `<span class="flags">${flags}</span>` : ''}</span>
  </button>`;
}
function typeRow(cat){
  const ns = NEEDS.filter(n => n.cat === cat), on = S.sel.kind === 'type' && S.sel.cat === cat;
  const picks = [...new Set(ns.filter(n => n.pick).map(n => n.pick))], todo = ns.filter(n => !n.pick).length;
  const p = picks.length ? CATALOG[majorityPick(ns)] : null;
  const total = ns.filter(n => n.pick).reduce((a, n) => a + buy(CATALOG[n.pick], n.qty, offerOf(n, CATALOG[n.pick])).total, 0);
  const qty = ns.reduce((a, n) => a + n.qty, 0);
  const rooms = [...new Set(ns.map(n => ROOM[n.room].name))];
  return `<button type="button" class="row${on ? ' on' : ''}" data-act="sel-type" data-cat="${cat}">
    <span class="th${p ? '' : ' empty'}">${p ? `<img src="${ART.product(p)}" alt="">` : '+'}</span>
    <span class="tx"><b>${esc(CAT_INFO[cat].label)}</b><span>${rooms.length > 1 ? `${rooms.length} rooms · ` : esc(rooms[0]) + ' · '}${qtyText(cat, qty)}</span></span>
    <span class="rt">${todo ? `<span class="tag warn">${todo} ${todo === 1 ? 'needs' : 'need'} product</span>` : `<span class="amt num">${money(total)}</span>`}${picks.length > 1 ? `<span class="tag warn">${picks.length} products</span>` : ''}</span>
  </button>`;
}
function listFilter(n){
  if(S.filter === 'todo') return !n.pick && !isGC(n);
  if(S.filter === 'changed') return isOver(n);
  if(S.filter === 'nobackup') return n.pick && !n.backups.length && !n.swap;
  return true;
}
/* Option C: Shop MVP's left panel, copied as is, plus a photo slot left of each task:
   "+" until the task has a product, then the product's photo. Before Kai has shopped,
   amounts are labor only (no materials chosen yet). In the guided page the rows still
   work: a task or product type scrolls to its decision, a room opens in Models. */
function renderList(){
  SPY_K = ''; setTimeout(() => { if(typeof shopSpy === 'function') shopSpy(); });
  document.body.classList.remove('pk-none');
  const el = $('#list'), keep = el.querySelector('.list-body')?.scrollTop || 0;
  const total = NEEDS.length, chosen = NEEDS.filter(n => n.pick).length, todo = total - chosen;
  const changed = NEEDS.filter(isOver).length;
  const ordered = S.placed ? chosen : 0;
  /* KaiWeb's filter button: funnel + caret; the label names the applied
     filter; the red corner badge means something needs review. */
  const FL = {todo: ['Needs product', todo, 'todo'], changed: ['Needs review', changed, 'err']};
  const opt = v => `<button type="button" class="af-opt${S.filter === v ? ' on' : ''}${FL[v][1] ? '' : ' is-empty'}" data-act="filter" data-v="${S.filter === v ? 'all' : v}" role="menuitemcheckbox" aria-checked="${S.filter === v}"><span class="af-mk ${FL[v][2]}"></span><span class="lbl">${FL[v][0]}</span><span class="n">${FL[v][1]}</span><svg class="ck" viewBox="0 0 14 14" fill="none"><path d="M2.5 7.5l3 3 6-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  const applied = FL[S.filter];
  const filterBtn = `<div class="af${S.fltOpen ? ' open' : ''}${applied ? ' active' : ''}">
      <button type="button" class="af-btn" data-act="flt-menu" title="Filters${applied ? `: ${applied[0]}` : ''}" aria-label="Filters${applied ? `: ${applied[0]}` : ''}" aria-haspopup="menu" aria-expanded="${!!S.fltOpen}">
        <svg class="af-funnel" viewBox="0 0 20 25" fill="none" aria-hidden="true"><path d="M19.5 3.5L11.5 13V23.5L8.5 21.5V13L0.5 3.5V1.5H19.5V3.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/></svg>
        <svg class="af-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>
        ${changed ? '<span class="af-attn" title="Items need review"></span>' : ''}
      </button>
      ${S.fltOpen ? `<div class="af-menu" role="menu">${opt('todo')}${opt('changed')}${applied ? '<div class="af-foot"><button type="button" class="link" data-act="filter" data-v="all">Clear filter</button></div>' : ''}</div>` : ''}
    </div>`;
  /* KaiWeb's scope navigator, as in Shop with Kai · Layout, on every tab:
     All (rooms → tasks, total cost) · Labor (crew → tasks, labor cost) ·
     Materials (department → product type → tasks, materials cost). */
  const pv = S.pv, q = (S.pvQ || '').trim().toLowerCase();
  const pass = n => listFilter(n) && (!q || `${n.task} ${ROOM[n.room].name}`.toLowerCase().includes(q));
  const cnt = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
  const matOf = n => picksReady() ? needTotal(n) : 0, costOf = n => matOf(n) + (LABOR[n.id] || 0);   // no materials until Kai has shopped
  const amtOf = n => pv === 'labor' ? (LABOR[n.id] || 0) : pv === 'materials' ? matOf(n) : costOf(n);
  const gq = S.screen === 'shop' && picksReady() && S.g && S.g.on && !tabPageOn() && !S.pair, gCat = gq ? String(S.g.cur || '').split('|')[0] : '';   // guided: the decision you're on
  const amt = v => v ? money(v) : '—';
  const selId = S.sel.kind === 'need' ? S.sel.id : null;
  /* While a product is dragged from the main panel, the list is where it can go
     (as in the Shopping List wireframe): every task it fits is outlined and
     opened, the rest dim. Drop on one task to fill it; a box then asks which of
     the other tasks it fits should get it too. A task takes it on its first
     option the product fits; a task with two that fit shows both, to drop on one. */
  const dp = S.drag && CATALOG[S.drag];
  const dFit = n => !!dp && n.cat === dp.cat && fitsNeed(dp, n);
  const dIds = ns => firstPerTask(ns.filter(dFit)).map(n => n.id);
  const dAttr = ids => dp && ids.length ? ` data-drop="${ids.join(',')}"` : '';
  const isOpen = (k, ns, dflt) => (dp && ns.some(dFit)) || S.pvOpen.has(k) || (!S.pvShut.has(k) && (dflt || ns.some(n => n.id === selId)));
  const car = (k, o) => `<span class="nv-car${o ? ' o' : ''}" data-act="nv-tog" data-k="${esc(k)}" data-o="${o ? 1 : 0}" role="button" aria-label="${o ? 'Collapse' : 'Expand'}" title="Expand / collapse"><svg viewBox="0 0 12 12" fill="none"><path d="M4.5 3L7.5 6l-3 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  /* One row per task. Under a product type (Materials) the row covers only that
     type's options: a Cabinets task's knobs sit under Door hardware, not Cabinets. */
  // Under a product type, a task row reads like All and Labor (room › task) with its option, "Replace : Prehung doors",
  // as a grey line under it. Two options of one task under the same type share a verb: "Paint : Walls + Trim and doors".
  const optOf = os => !os.every(x => x.opt) ? '' : os.length === 1 ? os[0].opt : `${os[0].opt.split(' : ')[0]} : ${os.map(optShort).join(' + ')}`;
  const task = (n, withRoom, cat) => {
    const st = TASK_ST[tkOf(n)] || 'Not started', tg = TASK_TAG[tkOf(n)], os = optsOf(n).filter(x => !cat || x.cat === cat);
    const dos = os.filter(dFit);
    // the photo slot: "+" until a product is chosen, then its photo (+N when the task takes more than one)
    const ps = picksReady() ? [...new Set(os.flatMap(withMore).map(x => x.pick).filter(Boolean))] : [];
    const gc = !ps.length && os.length && os.every(isGC) && picksReady();
    const th = gc ? `<span class="nv-ph gc" title="Supplied by ${esc(installerOf(n))} · not bought through Kai">${HAT}</span>` : ps.length ? `<span class="nv-ph" title="${esc(ps.map(k => CATALOG[k].name).join(' · '))}"><img src="${ART.product(CATALOG[ps[0]])}" alt="">${ps.length > 1 ? `<b>+${ps.length - 1}</b>` : ''}</span>` : picksReady() && os.some(x => !x.pick && !isGC(x)) ? '<span class="nv-ph empty need" title="Needs a product" aria-hidden="true">+</span>' : '<span class="nv-ph empty" title="No product yet" aria-hidden="true">+</span>';   // after Kai shops, a task still missing a product calls for attention
    return `<button type="button" class="nv-task${th ? ' has-ph' : ''}${os.some(x => x.id === selId) ? ' on' : ''}${S.justSet && S.justSet === tkOf(n) ? ' just-set' : ''}" data-act="sel-need" data-id="${n.id}"${dAttr(dIds(os))}>${th}${dos.length > 1 ? `<span class="nv-dz">${dos.map(o => `<span class="nv-dzo" data-drop="${o.id}">${esc(optShort(o))}</span>`).join('')}</span>` : ''}
      ${cat && optOf(os) ? `<span class="nv-tn nv-tn2"><span class="nv-ln">${os.some(isOver) ? `<span class="nv-flag" title="Over its allowance · needs review">${FLAG}</span>` : ''}${withRoom ? `<span class="nv-rm">${esc(ROOM[n.room].name)} ›</span> ` : ''}<b>${esc(n.task)}</b></span><span class="nv-sub">${esc(optOf(os))}</span></span>`
        : `<span class="nv-tn">${os.some(isOver) ? `<span class="nv-flag" title="Over its allowance · needs review">${FLAG}</span>` : ''}${withRoom ? `<span class="nv-rm">${esc(ROOM[n.room].name)} ›</span> ` : ''}<b>${esc(cat && os.length < optsOf(n).length ? taskLabel(n) : n.task)}</b></span>`}
      <span class="nv-amt num">${amt(os.reduce((a, x) => a + amtOf(x), 0))}</span>
      <span class="nv-pills"><span class="nv-st${st === 'In progress' ? ' ip' : ''}">${st === 'In progress' ? '◆' : '◇'} ${st}</span>${tg ? `<span class="nv-tag">${tg}</span>` : ''}${picksReady() && os.some(x => !x.pick && !isGC(x)) ? '<span class="nv-tag warn">Needs product</span>' : gc ? `<span class="nv-tag">By ${esc(installerOf(n))}</span>` : ''}</span></button>`;
  };
  const loPass = t => S.filter === 'all' && (!q || `${t.task} ${ROOM[t.room].name}`.toLowerCase().includes(q));
  const loRow = (t, withRoom) => `<div class="nv-task has-ph nv-lo" title="Labor only · no product needed"><span class="nv-ph lo" aria-label="Labor only, no product">${LO_IC}</span><span class="nv-tn">${withRoom ? `<span class="nv-rm">${esc(ROOM[t.room].name)} ›</span> ` : ''}<b>${esc(t.task)}</b></span><span class="nv-amt num">${money(t.labor)}</span><span class="nv-pills"><span class="nv-st">◇ Not started</span><span class="nv-tag">Labor only</span></span></div>`;
  const head = (k, o, name, n, sum, act, extra) => `<div class="nv-gh${extra || ''}"><button type="button" class="nv-gn" ${act}><b>${name}</b><i>${cnt(n, 'task')}</i></button><span class="nv-gamt num">${amt(sum)}</span>${car(k, o)}</div>`;
  // The first group in each view starts open all the way down (Kitchen's tasks; Appliances › Appliance suite's
  // tasks), so the panel never opens as a wall of folded headers. It's only opened, not selected; folding it sticks.
  let body = '', sum, lead = true;
  if(pv === 'all'){
    ROOMS.forEach((r, ri) => {
      const all = NEEDS.filter(n => n.room === r.id), ns = all.filter(pass), lo = LABOR_ONLY.filter(t => t.room === r.id), los = lo.filter(loPass); if(!ns.length && !los.length) return;
      const fst = lead; lead = false;
      const roomOn = S.sel.kind === 'room' && S.sel.room === r.id, o = isOpen('r:' + r.id, ns, fst || roomOn || (q && true));
      body += `<section class="nv-grp${o ? '' : ' shut'}">${head('r:' + r.id, o, esc(r.name), taskCount(all) + lo.length, all.reduce((a, n) => a + costOf(n), 0) + LO_SUM(lo), `data-act="sel-room" data-room="${r.id}" title="Every ${esc(r.name)} task together"`, roomOn ? ' on' : '')}
        ${o ? `<button type="button" class="nv-new" data-act="inert">+ New task</button>${firstPerTask(ns).map(n => task(n)).join('')}${los.map(t => loRow(t)).join('')}` : ''}</section>`;
    });
    sum = ['Job', 'Total cost', NEEDS.reduce((a, n) => a + costOf(n), 0) + LO_SUM()];
  } else if(pv === 'labor'){
    const crews = [...new Set(NEEDS.map(crew))].sort((a, b) => (a === 'Unassigned') - (b === 'Unassigned'));
    crews.forEach(c => {
      const all = NEEDS.filter(n => crew(n) === c), ns = all.filter(pass), lo = LABOR_ONLY.filter(t => t.crew === c), los = lo.filter(loPass); if(!ns.length && !los.length) return;
      const fst = lead; lead = false;
      const crewOn = S.sel.kind === 'crew' && S.sel.crew === c, o = isOpen('l:' + c, ns, fst || crewOn || !!q);
      body += `<section class="nv-grp${o ? '' : ' shut'}">${head('l:' + c, o, esc(c), taskCount(all) + lo.length, all.reduce((a, n) => a + (LABOR[n.id] || 0), 0) + LO_SUM(lo), `data-act="sel-crew" data-crew="${esc(c)}" title="Every ${esc(c)} task together"`, crewOn ? ' on' : '')}
        ${o ? firstPerTask(ns).map(n => task(n, true)).join('') + los.map(t => loRow(t, true)).join('') : ''}</section>`;
    });
    sum = ['All labor', 'Labor cost', NEEDS.reduce((a, n) => a + (LABOR[n.id] || 0), 0) + LO_SUM()];
  } else {
    const depts = [...new Set(NEEDS.map(n => DEPT[n.cat]))].sort();
    depts.forEach(d => {
      const all = NEEDS.filter(n => DEPT[n.cat] === d), ns = all.filter(pass); if(!ns.length) return;
      const fst = lead; lead = false;
      const typeOn = gq ? DEPT[gCat] === d : S.sel.kind === 'type' && DEPT[S.sel.cat] === d, deptOn = S.sel.kind === 'dept' && S.sel.dept === d, o = isOpen('d:' + d, ns, fst || typeOn || deptOn || !!q);
      let inner = '';
      if(o) CAT_ORDER.filter(c => DEPT[c] === d && ns.some(n => n.cat === c)).forEach((c, ci) => {
        const cn = ns.filter(n => n.cat === c), cAll = all.filter(n => n.cat === c), on = gq ? gCat === c : S.sel.kind === 'type' && S.sel.cat === c, co = isOpen('c:' + c, cn, (fst && ci === 0) || on || !!q);
        inner += `<div class="nv-set${co ? '' : ' shut'}"><div class="nv-sh${on ? ' on' : ''}" data-act="sel-type" data-cat="${c}" data-type-row><button type="button" class="nv-gn" data-act="sel-type" data-cat="${c}" title="${taskCount(cAll) > 1 ? `Shop ${esc(CAT_INFO[c].label.toLowerCase())} for these ${taskCount(cAll)} tasks at once` : `Shop ${esc(CAT_INFO[c].label.toLowerCase())}`}"><b>${esc(CAT_INFO[c].label)}</b><i>${cnt(taskCount(cAll), 'task')}</i></button><span class="nv-gamt num">${amt(cAll.reduce((a, n) => a + matOf(n), 0))}</span>${car('c:' + c, co)}</div>
          ${co ? firstPerTask(cn).map(n => task(n, true, c)).join('') : ''}</div>`;
      });
      body += `<section class="nv-grp${o ? '' : ' shut'}">${head('d:' + d, o, esc(d), taskCount(all), all.reduce((a, n) => a + matOf(n), 0), `data-act="sel-dept" data-dept="${esc(d)}" title="Every ${esc(d)} task together"`, deptOn ? ' on' : '')}${inner}</section>`;
    });
    sum = ['All materials', 'Materials cost', NEEDS.reduce((a, n) => a + matOf(n), 0)];
  }
  const allOn = S.sel.kind === 'room' && S.sel.room === 'all';
  const band = `<button type="button" class="nv-all${allOn ? ' on' : ''}" data-act="sel-room" data-room="all"><span class="nv-all-n"><b>${sum[0]}</b><i>${cnt(taskCount(NEEDS) + (pv === 'materials' ? 0 : LABOR_ONLY.length), 'task')}</i></span><span class="nv-all-r"><i>${sum[1]}</i><b class="num">${money(sum[2])}</b></span></button>`;
  if(!body) body = `<div class="nv-none">Nothing here. ${q ? '<button class="link" data-act="nv-clear">Clear the search</button>' : '<button class="link" data-act="filter" data-v="all">Show everything</button>'}</div>`;
  const vb = (v, t) => `<button type="button" class="${pv === v ? 'on' : ''}" data-act="pv" data-v="${v}" aria-pressed="${pv === v}">${t}</button>`;
  el.innerHTML = `<div class="list-hd nv-bar">
      <div class="seg pv-seg" role="group" aria-label="Show the scope as">${vb('all', 'All')}${vb('labor', 'Labor')}${vb('materials', 'Materials')}</div>
      ${filterBtn}
      <button type="button" class="nv-ib${S.pvFind ? ' on' : ''}" data-act="nv-find" aria-label="Search tasks" title="Search">${IC.search}</button>
    </div>
    ${S.pvFind ? `<div class="nv-find">${IC.search}<input id="nvQ" type="text" value="${esc(S.pvQ || '')}" placeholder="Search tasks or rooms" autocomplete="off"></div>` : ''}
    <div class="list-body">${band}${body}</div>`;
  el.querySelector('.list-body').scrollTop = keep;
}
/* Departments for Materials (the store's aisles), the crew for Labor, and each
   task's work status. The job is in progress: most haven't started. */
const DEPT = {appliance: 'Appliances', vanity: 'Bathroom', toilet: 'Bathroom', detector: 'Electrical', floor: 'Flooring', tile: 'Flooring', shower: 'Flooring',
  hardware: 'Hardware', exhaust: 'Heating & Cooling', cabinet: 'Kitchen', counter: 'Kitchen', lighting: 'Lighting & Ceiling Fans', ceilingfan: 'Lighting & Ceiling Fans',
  door: 'Doors & Windows', blinds: 'Window Treatments', paint: 'Paint', storage: 'Storage & Organization'};
const crew = n => installerOf(n);   // the same installers as Review & order
const TASK_ST = {k7: 'In progress', l1: 'In progress'};
const TASK_TAG = {k8: 'Deferred'};
const FLAG = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1.5v9" stroke="currentColor" stroke-width="1.3"/><path d="M3 2h6.5L8 4.5 9.5 7H3z" fill="currentColor"/></svg>';

/* ═════════════ SHOP: the workspace ═════════════ */
function crumbsHtml(needs){
  const n0 = needs[0];
  return `<div class="crumbs"><button data-act="sel-room" data-room="all" title="Every item, room by room">All</button><span>›</span>${S.sel.kind === 'need'
    ? `<button data-act="sel-room" data-room="${n0.room}" title="See every ${esc(ROOM[n0.room].name)} shelf together">${esc(ROOM[n0.room].name)}</button><span>›</span><span class="cur">${esc(n0.task)}</span>`
    : `<span>By product</span><span>›</span><span class="cur">${esc(CAT_INFO[n0.cat].label)}</span>`}</div>`;
}
/* Shop's titles say what you're shopping for: a room, a product type, or one
   option's product ("Replace : Quartz" → Quartz). Paint options name a surface,
   not a product, so paint reads "Interior paint". */
const shopFor = s => `<span class="h2-for">Shopping for</span> ${s}`;
const shopObj = n => n.cat === 'paint' || !n.opt ? CAT_INFO[n.cat].label : optShort(n);
function headHtml(needs){
  const n0 = needs[0], cat = n0.cat, single = S.sel.kind === 'need';
  let sub;
  if(single){
    const r = ROOM[n0.room], p = n0.pick && CATALOG[n0.pick];
    const tot = p ? buy(p, n0.qty, offerOf(n0, p)).total : 0;
    sub = `<span>Task: ${esc(r.name)} › ${esc(taskLabel(n0))}</span>${n0.allow ? `<span class="sep">|</span><span>Allowance ${needAmtHtml(n0, `${money0(taskCost(n0))} / ${money0(n0.allow)}`)}</span>${isOver(n0) ? ` <span class="tag warn">Needs review</span>` : ''}` : '<span class="sep">|</span><span class="na">Allowance N/A</span>'}`;
  } else {
    const q = needs.reduce((a, n) => a + n.qty, 0);
    sub = `<b>${qtyText(cat, q)}</b><span class="sep">|</span><span>${(rs => `${needs.length} ${needs.length === 1 ? 'task' : 'tasks'} in ${rs.map(esc).join(', ')}`)([...new Set(needs.map(n => ROOM[n.room].name))])}</span>`;
  }
  return `${crumbsHtml(needs)}<div class="shelf-hd"><div><h2>${shopFor(esc(single ? shopObj(n0) : CAT_INFO[cat].label))}</h2><div class="shelf-sub">${sub}</div>${single && multiOpt(n0) ? `<div class="sh-opts"><span class="k">${esc(n0.task)} · ${optsOf(n0).length} options</span>${optsOf(n0).map(o => `<button type="button" class="sh-opt${o.id === n0.id ? ' on' : ''}" data-act="sel-need" data-id="${o.id}" aria-pressed="${o.id === n0.id}">${esc(o.opt)}</button>`).join('')}</div>` : ''}</div>
</div>`;
}
/* Banners: a short headline and one line of facts, never a paragraph. */
function bannerHtml(cls, icon, title, facts, act){
  return `<div class="banner ${cls}"><span class="bn-ic">${icon}</span><span class="bn-tx"><b>${title}</b>${facts ? `<span class="bn-f">${facts}</span>` : ''}</span>${act ? `<span class="acts">${act}</span>` : ''}</div>`;
}
function bannersHtml(needs){
  const out = [], n0 = needs[0];
  const names = ms => ms.map(m => esc(whereTask(m))).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const short = sku => esc(CATALOG[sku].name.split(/,|\(/)[0]);
  if(S.sel.kind === 'need'){
    if(n0.swap) out.push(bannerHtml('info', IC.swap, 'Swapped at pickup',
      `${short(n0.swap.from)} was out → ${esc(n0.swap.how)} · by ${TEAM.JR.name} · ${n0.swap.co ? 'approved, in the next change order' : n0.swap.pre ? 'pre-approved substitution' : 'no change order'}`));
    /* The same product type in other rooms. A task's own other options are a separate
       choice (trim paint isn't meant to match the walls), so they're left out, and a
       task's second option isn't compared with other rooms at all. */
    const others = NEEDS.filter(m => m.cat === n0.cat && tkOf(m) !== tkOf(n0));
    if(others.length && !n0.of && ['floor', 'paint', 'ceilingfan', 'toilet', 'exhaust', 'blinds', 'vanity'].includes(n0.cat) && !S.ack.has('rep' + n0.cat)){
      const diff = others.filter(m => m.pick && n0.pick && m.pick !== n0.pick);
      const maj = diff.length ? majorityPick(others) : null;
      const dPicks = [...new Set(diff.map(m => m.pick))];
      const facts = `${names(others)}${!diff.length ? ' · same product' : diff.length === others.length ? ` · they use ${short(maj)}` : ` · ${names(diff)} ${diff.length === 1 ? 'uses' : 'use'} ${dPicks.length === 1 ? short(dPicks[0]) : 'other products'}`}`;
      out.push(bannerHtml(diff.length ? 'warn' : 'info', IC.swap, `${others.length} other ${others.length === 1 ? 'task needs' : 'tasks need'} ${esc(CAT_INFO[n0.cat].label.toLowerCase())}`, facts,
        `<button class="btn" data-act="sel-type" data-cat="${n0.cat}">Shop all ${others.length + 1} together</button>`));
    }
    if(isOver(n0)) out.push(bannerHtml('warn', '!', `Needs review · ${money0(overBy(n0))} over allowance`,
      `Task ${money0(taskCost(n0))} (materials ${money0(needTotal(n0))}${LABOR[n0.id] ? ` + labor ${money0(LABOR[n0.id])}` : ''}) · allowance ${money0(n0.allow)} · a manager can change it in Scope`));
  } else {
    /* Different products only matter where one product could serve them all: a 48″
       vanity and a 30″ one aren't a mismatch, they're two sizes. So the check counts
       only the tasks the most-used product fits, and offers it only to those. */
    const maj = majorityPick(needs), fitT = maj ? needs.filter(n => fitsNeed(CATALOG[maj], n)) : [];
    const picks = [...new Set(fitT.filter(n => n.pick).map(n => n.pick))], odd = fitT.filter(n => n.pick && n.pick !== maj);
    if(picks.length > 1 && odd.length){
      out.push(bannerHtml('warn', '!', `${picks.length} different products across ${fitT.length} tasks`,
        [...new Set(odd.map(n => n.pick))].map(p => { const ms = odd.filter(n => n.pick === p); return `${names(ms)} ${ms.length === 1 ? 'uses' : 'use'} ${short(p)}`; }).join(' · '),
        `<button class="btn" data-act="match-all" data-sku="${maj}">Use ${short(maj)} for all ${fitT.length}</button>`));
    }
  }
  return out.join('');
}
/* The task's context, in the same strip a room opens with: its site photos
   (‹ › through them), the mood board, then what the task is, its measurement
   (opens the floor plan beside the shelf), and the latest note, where the room shows its
   picks. A product across rooms shows every room's photos and where it goes. */
/* Measurements are the room's real sizes and what the task covers; the quantity to buy
   (with its coats or waste) is its own thing the shopper can change. */
function measOf(n){
  let s = (n.src || '').replace(/^Floor plan:\s*/, '');
  let calc = '';
  const m = s.match(/,\s*(\d+ coats?.*|\+\d+% waste.*)$/);
  if(m){ calc = m[1].replace(/^\+/, 'Plus '); s = s.slice(0, m.index); }
  return {meas: s.trim(), calc: calc ? calc.charAt(0).toUpperCase() + calc.slice(1) : ''};
}
const roomDims = (rid, short) => { const r = ROOM[rid]; if(!r) return ''; const a = r.w * r.h;
  return short ? `${r.w}′ × ${r.h}′` : `${esc(r.name)} · ${r.w}′ × ${r.h}′ · ${a.toLocaleString()} SF floor`; };
const cqStep = cat => CAT_INFO[cat].unit === 'SF' ? 10 : 1;
function cqSet(n, v){ if(!n) return; v = Math.max(0, Math.round(+v || 0)); if(v === n.qty) return; n.qty = v; render(); }
function ctxHtml(needs){
  const n0 = needs[0], single = S.sel.kind === 'need';
  const rooms = [...new Set(needs.map(n => n.room))];
  const notes = notesFor(needs), last = notes[notes.length - 1];
  const q = needs.reduce((a, n) => a + n.planQty, 0);
  // Shop MVP: Media sits beside the shelf, so a task's or a product's strip is just the facts.
  const facts = true, ph = '';
  return `<div class="look ctx-look${ph ? ' has-ph' : ''}${facts ? ' look-only' : ''}">${ph}${facts ? '' : lookMoodHtml()}
    <div class="ctx-facts">
      <div class="cf"><span class="k">${single ? 'The task' : 'Where it goes'}<em>${single ? esc(installerOf(n0)) : ''}</em></span>
        ${single ? `<p>${esc(n0.desc)}</p>` : `<p>${needs.map(n => `${esc(whereTask(n))} — ${qtyText(n.cat, n.qty)}`).join('<br>')}</p>`}</div>
      <button type="button" class="cf" data-act="ref-add" data-tab="plan" title="Open the floor plan beside the shelf"><span class="k">Measurements${curPanes().includes('floorplan') ? '' : '<em class="cf-go">Open floorplan</em>'}</span>
        ${single ? `${measOf(n0).meas ? `<b class="cm-m">${esc(measOf(n0).meas)}</b>` : ''}<span class="cm-r">${roomDims(n0.room)}</span>`
          : `<span class="cm-r">${rooms.map(r => `${esc(ROOM[r].name)} ${roomDims(r, true)}`).join('<br>')}</span>`}</button>
      <div class="cf cq"><span class="k">Quantity${single && n0.qty !== n0.planQty ? `<em><button type="button" class="cq-reset" data-act="cq-reset" data-id="${n0.id}">Reset to ${qtyText(n0.cat, n0.planQty)}</button></em>` : ''}</span>
        ${single ? `<span class="cq-step"><button type="button" data-act="cq" data-id="${n0.id}" data-d="-1" aria-label="Less">−</button><input class="cq-in" type="number" min="0" step="${cqStep(n0.cat)}" value="${n0.qty}" data-id="${n0.id}" aria-label="Quantity"><span class="cq-u">${unitWord(n0.cat, n0.qty)}</span><button type="button" data-act="cq" data-id="${n0.id}" data-d="1" aria-label="More">+</button></span>
          <span class="cm-r">${measOf(n0).calc ? esc(measOf(n0).calc) : 'Change it if you need more or less'}</span>`
          : `<span class="ctx-qty">${q.toLocaleString()}<small>${unitWord(n0.cat, q)}</small></span><span class="cm-r">Across ${needs.length} ${needs.length === 1 ? 'task' : 'tasks'}</span>`}</div>
      <button type="button" class="cf" data-act="ref-add" data-tab="notes" title="Open the notes"><span class="k">Notes<em>${notes.length}</em></span>
        ${last ? `<span class="ctx-note"><span class="av sm" style="background:${TEAM[last.who].tone}">${last.who}</span><p>${esc(last.text)}</p></span>` : '<p class="cf-none">No notes yet. Add one for the team.</p>'}</button>
    </div>
  </div>`;
}
/* The shelf's pick band is gone: on the shelf your pick is the first card,
   with its amount; what happens if it's out lives in the product detail.
   A product across rooms keeps its one-choice table. */
function pickHtml(needs){
  if(S.sel.kind === 'need') return '';
  /* Product first: you pick a product below, then the tasks it goes to. This is
     the summary of where each task stands: its product, its amount, its cost. */
  const maj = majorityPick(needs), prods = new Set(needs.filter(n => n.pick).map(n => n.pick)).size, open = needs.filter(n => !n.pick).length;
  const rows = needs.map(n => {
    const p = n.pick && CATALOG[n.pick], tot = p ? buy(p, n.qty, offerOf(n, p)).total : 0;
    return `<div class="split-row wig"><b>${esc(whereTask(n))}</b>${p ? stepperHtml(n, 'mini line') : `<span>${qtyText(n.cat, n.qty)}${n.fit ? ` · ${n.fit}″` : ''}</span>`}
      <span class="pr${p && maj && p.sku !== maj ? ' diff' : ''}">${p ? `<img src="${ART.product(p)}" alt=""><span>${esc(p.name)}</span>` : '<span style="color:var(--warn)">Needs product</span>'}</span>
      <span class="a num">${p ? money(tot) : '—'}</span></div>`;
  }).join('');
  const sum = [`${needs.length} ${needs.length === 1 ? 'task' : 'tasks'}`, prods ? `${prods} ${prods === 1 ? 'product' : 'products'}` : '', open ? `${open} ${open === 1 ? 'needs' : 'need'} a product` : ''].filter(Boolean).join(' · ');
  return `<div class="split"><div class="split-hd"><b>Tasks</b><span>${sum}${needs.length > 1 ? ' · pick a product below, then choose its tasks' : ''}</span></div>${rows}</div>`;
}
/* ═════════════ SHOP: shared products ═════════════
   The same scope item in more than one room (Replace : LVP in four rooms) is one product
   decision. Every ticked room gets that product, and choosing it in any one of them changes
   them all. Untick a room to choose its own product there. KaiWeb calls these "Common
   products" and labels them Trade → Task → Option; here the title is the product and the
   rooms are listed by name, each with its own task and amount. */
const LINK = '<svg class="ic-link" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.6 9.4a2.6 2.6 0 0 0 3.7 0l2.3-2.3a2.6 2.6 0 0 0-3.7-3.7l-.9.9M9.4 6.6a2.6 2.6 0 0 0-3.7 0L3.4 8.9a2.6 2.6 0 0 0 3.7 3.7l.9-.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const shKey = n => `${n.cat}|${optShort(n).toLowerCase().replace(/s$/, '')}`;
let SH_G = null, SH_ALL = false;   // SH_ALL: drawing the every-room page, where shared items are chosen in their own section
/* Demo, "Bigger job": copies each room of a shared item into Units 2–4, so an item covers 12–16 rooms.
   Only this section grows; the left panel and totals stay the six-room job. */
const SH_UNITS = ['Unit 2', 'Unit 3', 'Unit 4'], SH_SYN = {};
function shSyn(n, u, ui){
  const rid = `u${ui}-${n.room}`;
  if(!ROOM[rid]) ROOM[rid] = {...ROOM[n.room], id: rid, name: `${u} · ${ROOM[n.room].name}`, base: n.room, u: ui, syn: true};
  const id = `${rid}~${n.id}`;
  return SH_SYN[id] || (SH_SYN[id] = {...n, id, room: rid, of: undefined, more: [], backups: [], syn: true});
}
function shGroups(){
  if(SH_G) return SH_G;
  const m = new Map(), rix = n => (ROOM[n.room].u || 0) * 100 + ROOMS.findIndex(r => r.id === (ROOM[n.room].base || n.room));
  NEEDS.forEach(n => { const k = shKey(n); if(!m.has(k)) m.set(k, []); m.get(k).push(n); });
  SH_G = [...m.entries()].filter(([, ns]) => new Set(ns.map(n => n.room)).size > 1)
    .map(([k, ns]) => ({k, cat: ns[0].cat, ns: (S.shBig ? ns.concat(SH_UNITS.flatMap((u, i) => ns.map(n => shSyn(n, u, i + 2)))) : ns).sort((a, b) => rix(a) - rix(b))}))
    .sort((a, b) => leftIx(a.ns[0]) - leftIx(b.ns[0]));
  return SH_G;
}
const shOf = n => n && shGroups().find(g => g.ns.includes(n));
// Rooms are "together" simply when they have the same product. No sets, no codes: each room shows its product.
const shMates = n => { const g = shOf(n); return g && n.pick ? g.ns.filter(m => m.pick === n.pick) : [n]; };
const shLinked = n => { const g = shOf(n); return g && shMates(n).length > 1 ? g : null; };
const shUsed = g => { const c = new Map(); g.ns.forEach(n => { if(n.pick) c.set(n.pick, (c.get(n.pick) || 0) + 1); });
  return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([sku]) => ({sku, ns: g.ns.filter(n => n.pick === sku)})); };
const roomsTxt = ns => andList(ns.map(n => esc(ROOM[n.room].name)));
const shRoomsTxt = ns => ns.length > 3 ? `${ns.slice(0, 2).map(n => esc(ROOM[n.room].name)).join(', ')} and ${ns.length - 2} more rooms` : roomsTxt(ns);
const shRm = n => esc(ROOM[n.room].name);
const shTk = n => `${esc(ROOM[n.room].name)} › ${esc(n.task)}`;   // a shared row is a task, named the way the left panel names it
const shTasksTxt = ns => ns.length > 3 ? `${ns.slice(0, 2).map(shTk).join(', ')} and ${ns.length - 2} more tasks` : andList(ns.map(shTk));
// "Paragon Mix Plus LVP · Bedroom 2 uses Sterling Oak LVP": the usual product, then who differs and how
const shOddTxt = used => { const odd = used.slice(1).flatMap(u => u.ns);
  return `${esc(shortName(CATALOG[used[0].sku]))} · <em>${odd.length === 1 ? `${shRm(odd[0])} uses ${esc(shortName(CATALOG[odd[0].pick]))}` : odd.length === 2 ? `${roomsTxt(odd)} use something else` : `${odd.length} tasks use something else`}</em>`; };
function shareHtml(){
  const G = shGroups(); if(!G.length) return '';
  const done = G.filter(g => pkSecReady(g.ns.filter(n => !n.syn)) && g.ns.every(n => n.pick)).length;
  return `<div class="rm shp" data-sh="1"><div class="rm-hd"><h3>Shared products</h3><span>One pick for several tasks · ${done} of ${G.length} chosen</span></div>
    ${G.map(shGroupHtml).join('')}</div>`;
}
const SH_CAR = open => `<span class="nb-car${open ? ' o' : ''}" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none"><path d="M4.5 3L7.5 6l-3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
/* A shared item whose recommendations are still loading: everything the scope already knows (name, tasks,
   rooms) is there; only the product, the price and the shelf are placeholders. The first item shows its shelf. */
const SK = (w, h) => `<i class="sk" style="width:${w};height:${h || 10}px"></i>`;
function shLoadHtml(g){
  const N = g.ns.length, k = esc(g.k), q0 = pkQueue()[0], cur = !!q0 && g.ns.includes(q0);
  const chips = g.ns.slice(0, 2).map(n => `<span class="shg-rm">${shRm(n)}</span>`).join('') + (N > 2 ? `<span class="shg-more">+${N - 2}</span>` : '');
  const open = (shGroups()[0] || {}).k === g.k && !S.shShut.has(g.k), LIM = 6;
  const hd = `<header class="shg-hd"><span class="shg-th sk-b"></span><span class="shg-t"><b>${esc(CAT_INFO[g.cat].label)}</b><span class="shg-opt">${cur ? '<i class="pk-spin" aria-hidden="true"></i>Loading recommendations' : SK('190px')}</span></span>
      <span class="shg-where">${LINK}<b>${N} tasks</b>${chips}</span><span class="shg-amt">${SK('74px', 14)}</span><span class="nb-car" aria-hidden="true"></span></header>`;
  if(!open) return `<section class="shg shut pkw-g${cur ? ' cur' : ''}" data-shk="${k}">${hd}</section>`;
  const card = `<div class="skc"><span class="skc-im sk-b"></span><span class="skc-tx">${SK('42%', 8)}${SK('88%')}${SK('60%')}${SK('46%', 14)}</span></div>`;
  const rows = g.ns.slice(0, N <= LIM + 1 ? N : LIM).map(n => `<div class="shk-r"><span class="shk-th sk-b"></span><span class="shk-t"><b>${shTk(n)}</b><span>${qtyText(n.cat, n.qty)}</span></span><span class="shk-p">${SK('54px', 12)}</span></div>`).join('');
  return `<section class="shg pkw-g${cur ? ' cur' : ''}" data-shk="${k}">${hd}<div class="shg-bd3">
      <div class="shg-ak"><b>Choose a product</b></div>
      <div class="sk-shelf" aria-hidden="true">${card.repeat(5)}</div>
      <div class="shk"><div class="shk-hd"><span class="shk-ti"><b>${N} tasks</b><span>Kai is finding products for these</span></span></div><div class="shk-l">${rows}</div></div></div></section>`;
}
function shGroupHtml(g){
  if(!pkSecReady(g.ns.filter(n => !n.syn))) return shLoadHtml(g);
  const used = shUsed(g), top = used[0], p = top && CATALOG[top.sku], miss = g.ns.filter(n => !n.pick), k = esc(g.k), N = g.ns.length;
  const first = (shGroups()[0] || {}).k === g.k;   // the first item starts open, so the shelf is visible without a click
  const open = S.shOpen.has(g.k) || (!S.shShut.has(g.k) && (first || miss.length > 0));
  const tot = g.ns.reduce((a, n) => a + needTotal(n), 0);
  const status = miss.length ? `<span class="tag warn">${miss.length === N ? 'Needs product' : `${miss.length} ${miss.length === 1 ? 'task needs' : 'tasks need'} it`}</span>` : '';
  const chips = g.ns.slice(0, 2).map(n => `<span class="shg-rm">${shRm(n)}</span>`).join('') + (N > 2 ? `<span class="shg-more">+${N - 2}</span>` : '');
  const hd = `<header class="shg-hd" data-act="sh-tog" data-k="${k}">
      <span class="shg-th${p ? '' : ' empty'}">${p ? `<img src="${ART.product(p)}" alt="">` : '+'}</span>
      <span class="shg-t"><b>${esc(CAT_INFO[g.cat].label)}</b><span class="shg-opt">${used.length > 1 ? shOddTxt(used) : p ? esc(shortName(p)) : 'No product yet'}</span></span>
      <span class="shg-where">${LINK}<b>${N} tasks</b>${chips}</span>
      ${status}<span class="shg-amt"><b class="num">${tot ? money(tot) : '—'}</b></span>${SH_CAR(open)}</header>`;
  if(!open) return `<section class="shg shut" data-shk="${k}">${hd}</section>`;
  /* Product first, then its tasks. The shelf is always here; selecting a product opens a small pop-up beside
     its card that asks which tasks get it: all of them (the default, one more click) or any you tick. Nothing
     on the page moves. Under the shelf, the tasks and what each one has now. */
  const sel = shSelOf(g), ref = (g.ns.find(n => !n.syn) || g.ns[0]).id, q = (S.shQ[g.k] || '').trim();
  const fitN = c => g.ns.filter(n => fitsNeed(c, n)).length, usedN = c => (used.find(u => u.sku === c.sku) || {ns: []}).ns.length;
  // what's in use comes first, then the best matches; a search looks through every product of this type
  const list = BY_CAT[g.cat].filter(c => (usedN(c) || (sold(c) && fitN(c))) && srchHit(c, q))
    .sort((a, b) => usedN(b) - usedN(a) || fitN(b) - fitN(a) || score(b, g.ns) - score(a, g.ns)).slice(0, q ? 99 : 16);
  const card = c => { const u = usedN(c), on = !!sel && sel.sku === c.sku, f = fitN(c), full = u === N;
    return `<article class="nb-alt shc${on ? ' sel' : u ? ' use' : ''}" data-act="detail" data-sku="${c.sku}" data-id="${ref}"><div class="im" data-act="detail" data-sku="${c.sku}" data-id="${ref}"><img src="${ART.product(c)}" alt="" loading="lazy"><span class="nb-alt-tags">${u ? `<span class="tag ink">${full ? `On ${allTk(N)}` : `On ${u} of ${N} tasks`}</span>` : ''}${isTpl(c.sku, g.ns) ? '<span class="tag acc">Template pick</span>' : c.std && !u ? '<span class="tag ink">Team standard</span>' : ''}</span></div>
        <span class="brand">${esc(c.brand)}</span><span class="nm" title="${esc(c.name)}">${esc(c.name)}</span><span class="ln"><b class="num">${money(prefOffer(c, g.ns[0]).price)}</b> <span>${perUnit(c) === 'each' ? 'each' : `/ ${perUnit(c)}`}</span></span>
        ${f < N ? `<span class="nb-alt-more td-part">Fits ${f} of ${N} tasks</span>` : ''}
        <span class="acts">${full ? '<span class="shc-in">✓ In use</span>' : `<button type="button" class="btn ${on ? 'ink' : p ? 'ghost' : 'pri'} sm" data-act="sh-sel" data-k="${k}" data-sku="${c.sku}" aria-pressed="${on}">${on ? '✓ Selected' : 'Select'}</button>`}</span></article>`; };
  return `<section class="shg" data-shk="${k}">${hd}
    <div class="shg-bd3"><div class="shg-ak"><b>Choose a product</b>${srchBox(g.k, g.cat)}
        <button type="button" class="link" data-act="sel-type" data-cat="${g.cat}">View all ${BY_CAT[g.cat].filter(sold).length} →</button>
        <span class="rcar-n" aria-live="polite"></span><button type="button" class="rcar-b" data-act="car" data-d="-1" aria-label="Previous products">‹</button><button type="button" class="rcar-b" data-act="car" data-d="1" aria-label="Next products">›</button></div>
      <div class="rcar" data-car="sh-${k}"><div class="rcar-track" role="list">${list.length ? list.map(card).join('') : srchNone(g.k, g.cat)}</div></div>
      ${shTasksHtml(g)}</div>${sel ? `<div class="shk-pop" role="dialog" aria-label="Which tasks get it?" tabindex="-1">${shPopHtml(g, sel)}</div>` : ''}</section>`;
}
const allTk = n => n === 2 ? 'both tasks' : `all ${n} tasks`;
const shSelOf = g => S.shSel && S.shSel.k === g.k ? S.shSel : null;
const shWhy = (p, n) => hasSku(n, p.sku) ? 'Already has it' : !fitsNeed(p, n) ? `Doesn’t fit the ${n.fit}″ opening` : '';   // why a task can't be ticked
const shOffer = (p, n, sup) => (sup && p.offers.find(o => o.sup === sup)) || prefOffer(p, n);
const shTicked = (g, x) => g.ns.filter(n => !shWhy(CATALOG[x.sku], n) && !x.off.has(n.id));
// Under the shelf: the item's tasks and what each has now.
function shTasksHtml(g){
  const N = g.ns.length, k = esc(g.k), LIM = 6, all = N <= LIM + 1 || S.shAll.has(g.k);
  const row = n => { const c = n.pick && CATALOG[n.pick];
    return `<div class="shk-r"><span class="shk-th${c ? '' : ' none'}">${c ? `<img src="${ART.product(c)}" alt="">` : ''}</span>
      <span class="shk-t">${n.syn ? `<b>${shTk(n)}</b>` : `<button type="button" class="link" data-act="task-open" data-id="${n.id}" title="Open this task">${shTk(n)}</button>`}<span>${qtyText(n.cat, n.qty)} · ${c ? shortName(c) : '<em>No product yet</em>'}</span></span><b class="num shk-p">${c ? money(needTotal(n)) : '—'}</b></div>`; };
  return `<div class="shk"><div class="shk-hd"><span class="shk-ti"><b>${N} tasks</b><span>Select a product above, then choose which tasks get it</span></span></div>
    <div class="shk-l">${(all ? g.ns : g.ns.slice(0, LIM)).map(row).join('')}</div>
    ${N > LIM + 1 ? `<button type="button" class="link shk-more" data-act="sh-all" data-k="${k}">${all ? 'Show fewer' : `Show all ${N} tasks`}</button>` : ''}</div>`;
}
// The pop-up beside a selected product's card: one line per task, and one button.
function shPopHtml(g, x){
  const N = g.ns.length, p = CATALOG[x.sku], can = g.ns.filter(n => !shWhy(p, n)), on = shTicked(g, x), m = on.length, had = can.length < N;
  const cost = n => buy(p, n.qty, shOffer(p, n, x.sup)).total, was = n => n.pick ? buy(CATALOG[n.pick], n.qty, offerOf(n, CATALOG[n.pick])).total : 0;
  const tot = on.reduce((a, n) => a + cost(n), 0), d = tot - on.reduce((a, n) => a + was(n), 0), over = on.filter(n => overFor(p, n)).length;
  const row = n => { const why = shWhy(p, n), t = !why && !x.off.has(n.id);
    return `<label class="shp-r${why ? ' no' : t ? ' on' : ''}">${hasSku(n, p.sku) ? '<span class="shp-ck" aria-hidden="true">✓</span>' : `<input type="checkbox" data-act="sh-tk" data-id="${n.id}"${t ? ' checked' : ''}${why ? ' disabled' : ''}>`}<span class="shp-t">${shTk(n)}${why ? `<i>${why}</i>` : ''}</span>${why ? '' : `<b class="num">${money(cost(n))}</b>`}</label>`; };
  const go = !m ? 'Tick a task first' : `${m === N ? `Use for ${allTk(N)}` : had && m === can.length ? `Use for the other ${m === 1 ? 'task' : `${m} tasks`}` : `Use for ${m} ${m === 1 ? 'task' : 'tasks'}`} · ${money(tot)}`;
  return `<div class="shp-hd"><span class="shk-th"><img src="${ART.product(p)}" alt=""></span><span class="shp-ti"><b>Which tasks get it?</b><span>${shortName(p)}</span></span><button type="button" class="shp-x" data-act="sh-no" aria-label="Close">×</button></div>
    ${can.length > 1 ? `<label class="shp-r shp-all"><input type="checkbox" data-act="sh-tka"${m === can.length ? ' checked' : ''}${m && m < can.length ? ' data-some="1"' : ''}><span class="shp-t"><b>Select all</b></span><span class="shp-n">${m} of ${can.length}</span></label>` : ''}
    <div class="shp-l">${g.ns.map(row).join('')}</div>
    <div class="shp-ft"><p>${[on.some(n => n.pick) && Math.abs(d) >= 1 ? `${money0(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than now` : '', over ? `<em>Over allowance on ${over} ${over === 1 ? 'task' : 'tasks'}</em>` : ''].filter(Boolean).join(' · ') || '&nbsp;'}</p>
      <button type="button" class="btn pri" data-act="sh-ok"${m ? '' : ' disabled'}>${go}</button></div>`;
}
/* Puts the pop-up beside its card, its foot level with the card's, so its button is next to Select. Right of
   the card when there's room, else left; on a narrow page, over the card and just above Select. */
function shPopPlace(){
  const pop = document.querySelector('.shk-pop'), x = S.shSel; if(!pop || !x) return;
  pop.querySelectorAll('input[data-some]').forEach(i => { i.indeterminate = true; });
  const sec = pop.closest('.shg'), w = sec.closest('.work-main'), btn = sec.querySelector('[data-act="sh-sel"][aria-pressed="true"]'); if(!btn || !w) return shPopClose();
  const R = e => e.getBoundingClientRect(), s = R(sec), tr = R(sec.querySelector('.rcar-track')), c = R(btn.closest('.shc')), b = R(btn), wr = R(w);
  if(c.left + c.width / 2 < tr.left || c.left + c.width / 2 > tr.right) return shPopClose();   // paged out of sight
  const bar = w.querySelector('.shop-bar'), hd = w.querySelector('.rm-stick') || w.querySelector('.shp > .rm-hd');
  const top = Math.max(wr.top, hd ? R(hd).bottom : 0) + 8, low = (bar ? R(bar).top : wr.bottom) - 8, G = 12, lo = s.left + 8, hi = s.right - 8;
  const right = hi - c.right - G, left = c.left - G - lo, W0 = 372, side = right >= W0 ? 'r' : left >= W0 ? 'l' : Math.max(right, left) >= 300 ? (right >= left ? 'r' : 'l') : 'o';
  const W = side === 'o' ? Math.min(W0, hi - lo) : Math.min(W0, side === 'r' ? right : left);
  pop.style.width = W + 'px'; pop.style.maxHeight = Math.max(240, Math.min(520, (side === 'o' ? b.top - G : low) - top)) + 'px';
  const h = pop.offsetHeight, end = side === 'o' ? b.top - G : Math.min(Math.max(c.bottom, top + h), Math.max(low, c.bottom));
  const x0 = side === 'r' ? c.right + G : side === 'l' ? c.left - G - W : Math.max(lo, Math.min(c.left, hi - W));
  pop.style.left = x0 - s.left - sec.clientLeft + 'px'; pop.style.top = end - h - s.top - sec.clientTop + 'px';
  pop.dataset.side = side; pop.style.setProperty('--ay', b.top + b.height / 2 - (end - h) + 'px'); pop.style.setProperty('--ax', b.left + b.width / 2 - x0 + 'px');
  pop.classList.add('in');
}
// Ticking redraws only the pop-up: its list keeps its place, and the page isn't touched.
function shPopDraw(focus){
  const pop = document.querySelector('.shk-pop'), x = S.shSel, g = x && shGroups().find(y => y.k === x.k); if(!pop || !g) return;
  const at = pop.querySelector('.shp-l').scrollTop; pop.innerHTML = shPopHtml(g, x); pop.querySelector('.shp-l').scrollTop = at; shPopPlace();
  const el = focus && [...pop.querySelectorAll('input')].find(focus); if(el) el.focus({preventScroll: true});
}
// Closes in place, without redrawing the page (a click into a search box keeps its cursor).
function shPopClose(back){
  S.shSel = null; document.querySelectorAll('.shk-pop').forEach(e => e.remove());
  document.querySelectorAll('[data-act="sh-sel"][aria-pressed="true"]').forEach(b => { const c = b.closest('.shc'); if(!c) return;
    const g = shGroups().find(y => y.k === b.dataset.k), any = g && g.ns.some(n => n.pick);
    b.setAttribute('aria-pressed', 'false'); b.textContent = 'Select'; b.classList.remove('ink'); b.classList.add(any ? 'ghost' : 'pri');
    c.classList.remove('sel'); if(g && g.ns.some(n => n.pick === b.dataset.sku)) c.classList.add('use'); if(back) b.focus({preventScroll: true}); });
}
function shSelect(k, sku, sup){
  S.shSel = S.shSel && S.shSel.k === k && S.shSel.sku === sku && !sup ? null : {k, sku, sup: sup || null, off: new Set()};
  S.shShut.delete(k); S.shOpen.add(k); S.detail = null; S.detailFor = null; S.detailSh = null; S.dSup = null; S.dQty = null;
  const card = () => [...document.querySelectorAll('.shc')].find(c => c.dataset.sku === sku && c.closest('.shg').dataset.shk === k);
  const x = S.shSel; renderWork(); if(!x) return;
  toast.undo = null; $('#toast').innerHTML = '';   // the last pick's message would sit over the pop-up
  S.shSel = x; if(!card() && S.shQ[k]){ S.shQ[k] = ''; renderWork(); S.shSel = x; }   // selected from its details, but the search hides it
  const c = card(), tr = c && c.closest('.rcar-track');
  if(tr){ const a = tr.getBoundingClientRect(), b = c.getBoundingClientRect(), mid = b.left + b.width / 2;   // out of the row's view: bring it in
    if(mid < a.left || mid > a.right) S.car['sh-' + k] = tr.scrollLeft + b.left - a.left; }
  if(!document.querySelector('.shk-pop')) renderWork();
  const pop = document.querySelector('.shk-pop'); if(pop) pop.focus({preventScroll: true});
}
function shApply(){
  const x = S.shSel, g = x && shGroups().find(y => y.k === x.k); if(!g) return;
  const p = CATALOG[x.sku], ns = shTicked(g, x); if(!ns.length) return;
  const undo = setAllTo(x.sku, ns); if(x.sup) ns.forEach(n => { S.offer[n.id] = x.sup; });
  S.shSel = null; S.shQ[g.k] = ''; S.car['sh-' + g.k] = 0; S.tkRank.clear(); S.youSet = null; render();
  toast(`${shortName(p)} for ${ns.length === g.ns.length ? allTk(ns.length) : shTasksTxt(ns)}.`, () => { undo(); render(); });
}
/* ═════════════ SHOP: the room view ═════════════
   Every shelf in a room, stacked: the room's look at the top, then one row per
   item with your pick, what happens if it's out, and the next best options. "See all" opens
   the full shelf. "All" stacks the whole list, like a long scroll. */
// Every other product that fits a room row, best matches first: its carousel, and the modal's pager.
/* Decide once per type. A "style" is one product line in one finish, across its sizes
   (Everdean vanity, White: 48″ and 30″). Choosing a style fills every task of that type,
   each with the size its opening takes. */
const styleKey = p => p.name.replace(/\b\d+(\.\d+)?\s*(in\.|″|")\s*/g, '').replace(/\bDouble\s+/g, '').replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim();
function stylesFor(cat, tsIn){
  const ts = tsIn || firstPerTask(NEEDS.filter(m => m.cat === cat)), g = new Map();
  BY_CAT[cat].filter(sold).forEach(p => { const k = styleKey(p); if(!g.has(k)) g.set(k, []); g.get(k).push(p); });
  return [...g.entries()].map(([key, ps]) => {
    const per = ts.map(m => [m, ps.filter(q => fitsNeed(q, m)).sort((a, b) => (b.size === m.fit) - (a.size === m.fit))[0]]).filter(([, q]) => q);
    const total = per.reduce((a, [m, q]) => a + buy(q, m.qty, prefOffer(q, m)).total, 0), over = per.filter(([m, q]) => overFor(q, m)).length;
    return {key, ps, per, total, over, all: ts.length, on: per.length === ts.length && per.every(([m, q]) => hasSku(m, q.sku)), mood: ps.some(q => q.mood), sc: score(ps[0], ts)};
  }).filter(x => x.per.length).sort((a, b) => (b.per.length - a.per.length) || (a.over - b.over) || (b.mood - a.mood) || (b.sc - a.sc));
}
// Show the decision when a type has 2+ tasks and they aren't already settled on one style
function typeNeedsDecision(cat){
  const ts = firstPerTask(NEEDS.filter(m => m.cat === cat)); if(ts.length < 2) return false;
  return ts.some(m => !m.pick) || new Set(ts.map(m => m.pick && styleKey(CATALOG[m.pick]))).size > 1;
}
function typeDecisionHtml(cat, always){
  if(!always && !typeNeedsDecision(cat)) return '';
  const st = stylesFor(cat).slice(0, 8); if(!st.length) return '';
  const ts = firstPerTask(NEEDS.filter(m => m.cat === cat)), miss = ts.filter(m => !m.pick).length, sizes = [...new Set(ts.map(m => m.fit).filter(Boolean))];
  const card = x => { const lead = x.per[0][1], sz = [...new Set(x.per.map(([, q]) => q.size).filter(Boolean))];
    return `<article class="nb-alt td-card${x.on ? ' on' : ''}" data-act="detail" data-sku="${lead.sku}" data-id="${x.per[0][0].id}">
      <div class="im"><img src="${ART.product(lead)}" alt="" loading="lazy"><span class="nb-alt-tags">${x.on ? '<span class="tag ink">On all</span>' : ''}${x.over ? `<span class="tag warn">Over allowance on ${x.over}</span>` : ''}</span></div>
      <span class="nm" title="${esc(x.key)}">${esc(x.key)}</span>
      <span class="ln"><b class="num">${money0(x.total)}</b> for ${x.per.length === x.all ? `all ${x.all}` : `${x.per.length} of ${x.all}`}</span>
      ${sz.length > 1 ? `<span class="nb-alt-more">${sz.map(z => `${z}″`).join(' + ')} · sized per opening</span>` : x.per.length < x.all ? `<span class="nb-alt-more td-part">Fits ${x.per.length} of ${x.all}</span>` : ''}
      <span class="acts">${x.on ? '<span class="td-on">✓ On all tasks</span>' : `<button type="button" class="btn ${miss ? 'pri' : 'ghost'} sm qa" data-act="style-all" data-cat="${cat}" data-key="${esc(x.key)}"><span class="qa-d">Use for ${x.per.length === x.all ? `all ${x.all}` : x.per.length}</span><span class="qa-h">Use for ${x.per.length === x.all ? `all ${x.all}` : x.per.length}</span></button>`}</span></article>`; };
  return `<div class="td" data-cat="${cat}"><div class="td-hd"><b>${esc(CAT_INFO[cat].label)} · one style for all ${ts.length}</b><span>${miss ? `${miss} still ${miss === 1 ? 'needs' : 'need'} a product · ` : ''}${sizes.length > 1 ? `Kai fits each opening (${sizes.map(z => `${z}″`).join(', ')})` : 'or pick per task below'}</span></div>
    <div class="rcar td-car" data-car="td-${cat}"><div class="rcar-track" role="list">${st.map(card).join('')}</div></div></div>`;
}
function styleAll(cat, key){
  const x = stylesFor(cat).find(y => y.key === key); if(!x) return;
  const undos = x.per.map(([m, q]) => setAllTo(q.sku, [m]));
  S.tkRank.clear(), S.youSet = null; render();
  toast(`${x.per.length === x.all ? `All ${x.all}` : x.per.length} ${esc(CAT_INFO[cat].label.toLowerCase())} set.`, () => { undos.reverse().forEach(u => u()); render(); });   // short: they're moving fast
}
/* For someone shopping a big scope who wants it over with: products that can go on the most
   tasks come first (one decision covers more), and ones over the task's materials allowance
   or that don't fit go last. Then the usual match score. */
// how many other tasks it could still go on: the same number the card shows as "Fits N more tasks"
const fitCount = (c, ns) => firstPerTask(NEEDS.filter(m => m.cat === c.cat && !ns.some(n => tkOf(n) === tkOf(m)))).filter(m => fitsNeed(c, m) && !hasSku(m, c.sku)).length;
function overFor(c, n){
  const tA = n.of ? need(n.of) : n, aw = (optsOf(tA).find(o => !o.of) || tA).allow;
  return !!aw && tkMat(tA) - needTotal(n) + buy(c, n.qty, prefOffer(c, n)).total - aw > .5;
}
const rankKey = (c, ns) => (ns.some(n => fitsNeed(c, n)) ? (ns.some(n => fitsNeed(c, n) && overFor(c, n)) ? 1 : 0) : 2);   // 0 fine · 1 over allowance · 2 doesn't fit
// Every product row has its own search. k: a shared item's key, or 'n:' + a task's id. All typed words must match.
const srchHit = (c, v) => { const t = (c.brand + ' ' + c.name).toLowerCase(); return (v || '').toLowerCase().split(/\s+/).every(w => t.includes(w)); };
const srchBox = (k, cat) => { const l = `Search ${esc(CAT_INFO[cat].label.toLowerCase())}`; return `<label class="sh-srch">${IC.search}<input type="search" class="sh-q" data-k="${esc(k)}" value="${esc(S.shQ[k] || '')}" placeholder="${l}" aria-label="${l}"></label>`; };
const srchNone = (k, cat, p) => `<div class="sh-none">${p && srchHit(p, S.shQ[k]) ? `Only the one you have, ${shortName(p)}, matches` : `No ${esc(CAT_INFO[cat].label.toLowerCase())} match`} “${esc(S.shQ[k].trim())}”. <button type="button" class="link" data-act="sh-qx" data-k="${esc(k)}">Clear search</button></div>`;
function roomAlts(n){
  return BY_CAT[n.cat].filter(c => c.sku !== n.pick && !(n.more || []).some(x => x.pick === c.sku) && fitsNeed(c, n) && sold(c))
    .sort((a, b) => (rankKey(a, [n]) - rankKey(b, [n])) || (fitCount(b, [n]) - fitCount(a, [n])) || ((b.mood ? 1 : 0) - (a.mood ? 1 : 0)) || (score(b, [n]) - score(a, [n])));
}
function needTotal(n){ const p = n.pick && CATALOG[n.pick]; return (p ? buy(p, n.qty, offerOf(n, p)).total : 0) + (n.more || []).reduce((a, x) => a + needTotal(x), 0); }
/* The room's own site photos, one at a time, in the slot left of the mood
   board: what's there now beside the look it's going to. ‹ › step through them
   (round and round); the photo opens in Media. Remembered per room. */
const LOOK_PH = {};   // room id (or ids joined with '+') → photo shown
const phList = key => key.split('+').flatMap(r => (PHOTOS[r] || []).map((p, i) => ({r, i, p})));
function lookPhHtml(key){
  const L = phList(key); if(!L.length) return '';
  const i = ((LOOK_PH[key] || 0) % L.length + L.length) % L.length, x = L[i], many = L.length > 1, multi = key.includes('+');
  return `<div class="look-ph" data-room="${key}">
    <button type="button" class="look-ph-im" data-act="ref-photo" data-k="${x.r}:${x.i}" title="Open this photo in Media"><img src="${ART.photo(ROOM[x.r].scene, x.i)}" alt="${esc(x.p[0])}"></button>
    ${many ? `<span class="look-ph-n">${i + 1} / ${L.length}</span>
    <button type="button" class="look-ph-b prev" data-act="look-ph" data-room="${key}" data-d="-1" aria-label="Previous photo">‹</button>
    <button type="button" class="look-ph-b next" data-act="look-ph" data-room="${key}" data-d="1" aria-label="Next photo">›</button>` : ''}
    <span class="look-ph-cap"><b>${esc(x.p[0])}</b><span>${multi ? esc(ROOM[x.r].name) : 'Site photo'} · ${esc(x.p[1])}</span></span>
  </div>`;
}
const lookMoodHtml = () => `<button type="button" class="look-mood" data-act="ref-photo" data-k="mood" title="Open the mood board in Media"><img src="${ART.mood()}" alt="Mood board"><span class="tag">Mood board</span></button>`;
function lookHtml(ns){
  // Shop MVP: Media sits beside the shelf, so the room's strip is just its picks.
  return `<div class="look look-only">
    <div class="look-items"><span class="k">All selected products</span><div class="look-row">${ns.flatMap(n => n.pick ? withMore(n) : [n]).map(n => {
      const p = n.pick && CATALOG[n.pick];
      return `<button type="button" class="lk${p ? '' : ' empty'}" data-act="room-jump" data-id="${n.xof || n.id}" title="${esc(taskLabel(n))}${p ? ' — ' + esc(p.name) : ''}">
        <span class="im">${p ? `<img src="${ART.product(p)}" alt="">` : '+'}</span><span class="c">${esc(CAT_INFO[n.cat].label)}</span>
        <span class="nm">${p ? esc(p.name.split(/,|\(/)[0]) : 'Needs product'}</span></button>`;
    }).join('')}</div></div></div>`;
}
/* Task first, the way the list on the left reads: the task is the heading
   ("Appliances"), and the option it's set to ("Replace : Stainless suite") sits
   under it with the amount, as Scope names it. A task with several options
   (Paint) shows the task once, then each option as a sub-heading over its shelf. */
const taskKickHtml = (n, amt, extra) => `<div class="nb-kick"><span class="nb-tk">${esc(n.task)}${extra || ''}</span>${amt || ''}</div>`;
// The task's cost against its allowance, which sits on the task's first option.
function taskAmtHtml(os){
  const t = os.find(n => !n.of) || os[0];
  if(!t.allow) return '<span class="nb-amt na">Allowance N/A</span>';
  if(os.length === 1) return `<span class="nb-amt">Task ${needAmtHtml(t, `${money0(taskCost(t))} / ${money0(t.allow)}`)}</span>`;
  const mat = os.reduce((a, n) => a + needTotal(n), 0), lab = LABOR[t.id] || 0;
  return `<span class="nb-amt">Task <span class="alw has-tip${mat + lab - t.allow > .5 ? ' is-over' : ''}" tabindex="0" role="link" data-act="cost-book">${money0(mat + lab)} / ${money0(t.allow)}${tipHtml(allowRows(mat, lab, t.allow, 'Task allowance'))}</span></span>`;
}
/* Shelves on a room or department page, after Shane's wireframe: each task is a
   card. Its header says what it is (CABINETS · SHAKER CABINETS, then Kitchen ·
   Replace · Shaker cabinets · 14 LF), who selects, buys and does the work, and its
   materials against the allowance. Tasks that need a product or a review open on
   their own; the rest stay shut to one line, and open with a click. */
const TEMPLATE_NAME = 'Default Flow';   // the job's template, as Overview names it
const verbObj = n => { const [v, o] = (n.opt || '').split(' : '); return o ? `${esc(v)} ${esc(o)}` : esc(n.opt || n.task); };   // demo: "Replace Quartz", no dot
// On a room's page the room is in the header, so the task titles leave it out
const rmPre = n => S.sel.kind === 'room' && !(S.sel.room === 'all' && S.pv !== 'all') ? '' : `${esc(ROOM[n.room].name)} · `;
const tkMat = t => optsOf(t).reduce((a, o) => a + needTotal(o), 0);
// days a task's product gets there after the task needs it (0 when on time)
const lateOf = n => { const L = orderLines().find(L => L.needs.includes(n)); return L && L.arrive > neededBy(n) ? Math.round((+L.arrive - +neededBy(n)) / 864e5) : 0; };
const tkNeeds = t => pkChanged(t) || optsOf(t).some(o => !o.pick || lateOf(o) > 0) || isOver(optsOf(t).find(o => !o.of) || t);   // needs a product, a review, or arrives late
function tkIsOpen(t){
  const k = tkOf(t);
  if(S.tkShut.has(k)) return false;
  if(S.tkOpen.has(k)) return true;
  if(tkNeeds(t)){ S.tkOpen.add(k); return true; }   // remembered, so it stays open after you pick
  return false;
}
function tkAllowHtml(t){
  const a = (optsOf(t).find(o => !o.of) || t).allow, m = tkMat(t);
  return a ? `<span class="nb-mat${m - a > .5 ? ' over' : ''}">Material allowance: ${m > 0 ? `<b class="num">${money0(m)}</b> of ` : ''}${money0(a)}</span>` : '<span class="nb-mat na">Material allowance: N/A</span>';
}
const tkWho = t => { const b = buyerOf(t), i = installerOf(t);
  return `<div class="nb-who">${b === ORG ? `<b>${esc(ORG)}</b> selects &amp; buys` : `<b>${esc(ORG)}</b> selects · <b>${esc(b)}</b> buys`} · ${i === 'Unassigned' ? '<b>Unassigned</b> contractor' : `<b>${esc(i)}</b> installs`}</div>`; };
const tkCar = (t, open) => `<button type="button" class="nb-car${open ? ' o' : ''}" data-act="tk-tog" data-id="${t.id}" aria-label="${open ? 'Close' : 'Open'} this task" aria-expanded="${open}"><svg viewBox="0 0 12 12" fill="none"><path d="M4.5 3L7.5 6l-3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
function tkShutHtml(t){
  const os = optsOf(t), ps = [...new Set(os.flatMap(withMore).map(x => x.pick).filter(Boolean))].map(k => CATALOG[k]);
  // the chosen product's photo leads the row, a little larger; its name sits with the money on the right
  return `<section class="nb nb-shut${S.justSet === tkOf(t) ? ' just-set' : ''}" data-need="${t.id}"><header class="nb-hd2 nb-shut-hd" data-act="tk-tog" data-id="${t.id}">
    <span class="nb-sth">${ps.length ? `<img src="${ART.product(ps[0])}" alt="">${ps.length > 1 ? `<b>+${ps.length - 1}</b>` : ''}` : ''}</span>
    <span class="nb-stx"><span class="nb-k">${esc(t.task)}${os.length > 1 ? ` · ${os.length} options` : ''}</span>
      <h3>${rmPre(t)}${os.length > 1 ? esc(t.task) : verbObj(t)}<span class="q"> · ${os.length > 1 ? os.map(o => qtyText(o.cat, o.qty)).join(' + ') : qtyText(t.cat, t.qty)}</span></h3></span>
    <span class="nb-hd-r">${os.every(o => shLinked(o)) ? `<span class="tag sh">${LINK}Shared</span>` : ''}${ps.length ? `<span class="nb-chosen">${esc(shortName(ps[0]))}${ps.length > 1 ? ` +${ps.length - 1}` : ''}</span>` : ''}${tkAllowHtml(t)}</span>${tkCar(t, false)}</header></section>`;
}
/* Order on the page: tasks that need a product, then those that need a review (or arrive
   late), then the ones that are fine. Within each, the left panel's order (department,
   product type, task). The tiers are fixed when the page opens, so a task you just
   picked for doesn't jump away; they refresh on the next page. */
// tasks that still need something: no product, over allowance, late or changed since picks
const youLive = () => firstPerTask(NEEDS).filter(tkNeeds);
const tkTier = t => optsOf(t).some(o => !o.pick) ? 0 : tkNeeds(t) ? 1 : 2;
let LEFT_IX = null;
const leftIx = n => { if(!LEFT_IX){ LEFT_IX = new Map(); let i = 0;
  [...new Set(NEEDS.map(m => DEPT[m.cat]))].sort().forEach(d => CAT_ORDER.filter(c => DEPT[c] === d).forEach(c => NEEDS.filter(m => m.cat === c).forEach(m => LEFT_IX.set(m.id, i++)))); }
  return LEFT_IX.has(n.id) ? LEFT_IX.get(n.id) : 1e6; };
function tkRank(t){ const k = tkOf(t); if(!S.tkRank.has(k)) S.tkRank.set(k, tkTier(t)); return S.tkRank.get(k); }
function taskBlocks(ns){
  return firstPerTask(ns).sort((a, b) => tkRank(a) - tkRank(b) || leftIx(a) - leftIx(b)).map(t => {
    if(!tkIsOpen(t) || (SH_ALL && optsOf(t).every(o => shLinked(o)))) return tkShutHtml(t);   // on the every-room page a shared task is chosen up top
    if(!multiOpt(t)) return needBlock(t);
    const os = optsOf(t), shown = ns.filter(n => tkOf(n) === tkOf(t));
    return `<div class="nb-grp" data-task="${tkOf(t)}"><header class="nb-hd2" data-act="tk-tog" data-id="${t.id}">
      <span class="nb-k">${esc(t.task)} · ${os.length} options</span>
      <div class="nb-row"><h3><button type="button" data-act="task-open" data-id="${t.id}" title="See this task">${rmPre(t)}${esc(t.task)}</button></h3>
        <span class="nb-hd-r">${os.some(o => !o.pick && !isGC(o)) ? '<span class="tag warn">Needs product</span>' : os.some(o => !o.pick) ? `<span class="tag">By ${esc(installerOf(t))}</span>` : isOver(t) ? '<span class="tag warn">Needs review</span>' : ''}${tkAllowHtml(t)}</span>${tkCar(t, true)}</div>
      ${tkWho(t)}</header>
      ${shown.map(n => needBlock(n, true)).join('')}</div>`;
  }).join('');
}
const taskFactsHtml = n => `<dl class="nb-task">
  <dt class="k">Contractor</dt><dd>${esc(installerOf(n))}</dd>
  ${n.desc ? `<dt class="k">Description</dt><dd>${esc(n.desc)}</dd>` : ''}</dl>`;
/* Room view, the products beside a pick: one Quick add button, which names the amount Kai worked out
   when you hover it. The product's modal (click its photo or name) is the full add. ALT_Q holds a draft amount. */
const ALT_Q = {};
let NB_EDIT = null;
/* Quick add picks what makes sense: the store the task's first product comes from, when it sells this
   one too (else the job's first store that does), and the same pickup or delivery as that product. */
function prefOffer(p, n){ const h = n && n.pick && CATALOG[n.pick], hs = h && offerOf(n, h).sup; return (hs && p.offers.find(o => o.sup === hs && supOk(o.sup))) || firstOffer(p); }
const howOf = (sup, sku, n) => (S.lineFul[`${sup}|${sku}`] || S.ordFul[`${sup}|${buyerOf(n)}`] || S.ful[sup]) === 'pickup' ? 'pickup' : 'delivery';   // the pick card row whose choices are open: {id, k: 'sup' | 'how'}
const altLnHtml = (b, d, has) => `<b class="num">${money(b.total)}</b>${has && Math.abs(d) >= 1 ? ` <span>${d > 0 ? `${money0(d)} more` : `${money0(-d)} less`}</span>` : ''}`;
// After Add, the pick card it landed in lights up (and comes into view), so the add reads as done.
function flashPick(id){
  const el = document.querySelector(`.nb-pick[data-pk="${id}"]`); if(!el) return;
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  const r = el.getBoundingClientRect(); if(r.top < 90 || r.bottom > innerHeight) el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
}
function needBlock(n, inTask){
  if(!SH_ALL && shLinked(n)) return shLineHtml(n);
  if(SH_ALL && shLinked(n)) return `<div class="nb-shref">${LINK}<span><b>${verbObj(n)}</b> · same product as ${shTasksTxt(shMates(n).filter(m => m !== n))} · chosen in Shared products above</span><button type="button" class="link" data-act="sh-go" data-k="${esc(shOf(n).k)}">See it ↑</button></div>`;
  const p = n.pick && CATALOG[n.pick], all = BY_CAT[n.cat].filter(sold).length, pt = needTotal(n);
  // Every other product that fits, best matches first, in a carousel: no leaving the room.
  const fits = roomAlts(n), sk = 'n:' + n.id, sq = (S.shQ[sk] || '').trim(), alts = fits.filter(c => srchHit(c, sq));
  const st = (pkChanged(n) ? '<span class="tag chg">Scope changed</span>' : '') + (!p ? '<span class="tag warn">Needs product</span>'
    : n.swap ? '<span class="tag ok">Swapped at pickup</span>' : isOver(n) ? '<span class="tag warn">Needs review</span>' : lateOf(n) ? `<span class="tag err">Arrives ${daysTxt(lateOf(n))} late</span>` : '');
  /* The task's cost against its allowance takes the header's right end, where
     a "Chosen" tag used to sit: a pick is already plain from the card below. */
  const amt = n.allow ? `<span class="nb-amt">Task ${needAmtHtml(n, `${money0(taskCost(n))} / ${money0(n.allow)}`)}</span>` : '<span class="nb-amt na">Allowance N/A</span>';
  const notes = [];
  if(n.swap) notes.push(`<div class="nb-note ok">${IC.swap}<span><b>Swapped at pickup</b> · ${esc(CATALOG[n.swap.from].name.split(/,|\(/)[0])} was out → ${esc(n.swap.how)} · ${n.swap.co ? 'in the next change order' : n.swap.pre ? 'pre-approved substitution' : 'no change order'}</span></div>`);
  if(pkChanged(n)){ const k = tkOf(n), rf = S.picks.refresh.has(k);
    notes.push(`<div class="nb-note chg"><span>↻</span><span><b>Scope changed after selections</b> · ${S.picks.changed.get(k)} · these selections are from before the change</span>${rf ? '<span class="pk-ref"><i class="pk-spin"></i>Refreshing…</span>' : `<button type="button" class="btn sm" data-act="pk-refresh" data-k="${esc(k)}">Refresh selections · ~${PK_REF_MIN} min</button>`}</div>`); }
  if(isOver(n)) notes.push(`<div class="nb-note warn"><span>!</span><span>Materials ${money0(tkMat(n))}${LABOR[n.id] ? ` + labor ${money0(LABOR[n.id])}` : ''} is ${money0(overBy(n))} over the ${money0(n.allow)} allowance</span></div>`);
  // One card per product on the task: the first, then any added beside it.
  const pickOf = x => {
    const p = CATALOG[x.pick];
    const o = offerOf(x, p), b = buy(p, x.qty, o), av = avail(p, x.qty, o), bks = x.backups.map(sk => CATALOG[sk]);
    // Once it's added: which store, pickup or delivery, and what happens if it's out, each changeable here.
    const offs = p.offers.filter(x => supOk(x.sup)), lk = `${o.sup}|${p.sku}`, base = S.ordFul[`${o.sup}|${buyerOf(x)}`] || S.ful[o.sup];
    const how = (S.lineFul[lk] || base) === 'pickup' ? 'pickup' : 'delivery', sp = SUPPLIERS[o.sup];
    // Plain text of what's chosen; clicking it opens the choices in place, and choosing closes them.
    const ed = k => NB_EDIT && NB_EDIT.id === x.id && NB_EDIT.k === k;
    const val = (k, t) => `<button type="button" class="nb-val" data-act="nb-edit" data-id="${x.id}" data-k="${k}" title="Change">${t}</button>`;
    const supTxt = `${supLogo(o.sup)}`, inSt = o.stock >= b.n, stTxt = inSt ? 'In store' : 'Deliver to store',
      howTxt = how === 'pickup' ? stTxt : 'Delivery';   // where exactly sits in the menu
    /* Clicking what's chosen drops a small menu under it; choosing (or clicking away) closes it. */
    const CARET = '<svg class="nb-dd-car" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M3 4.5l3 3 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const dd = (k, cur, label, items) => `<span class="nb-dd-w${ed(k) ? ' open' : ''}">${val(k, cur + CARET)}${ed(k) ? `<span class="nb-dd" role="menu" aria-label="${label}">${items}</span>` : ''}</span>`;
    const ddItem = (on, act, data, body) => `<button type="button" role="menuitemradio" aria-checked="${on}" class="${on ? 'on' : ''}" data-act="${act}" data-id="${x.id}" ${data}><span class="nb-dd-ck">${on ? '✓' : ''}</span>${body}</button>`;
    const supRow = offs.length < 2 ? `<span class="nb-val">${supTxt}</span>` : dd('sup', supTxt, 'Buy from', offs.map(of => { const s = SUPPLIERS[of.sup];
      return ddItem(of.sup === o.sup, 'nb-sup', `data-sup="${of.sup}"`, `${s.logo ? supLogo(of.sup) : ''}<span class="nb-dd-t">${esc(s.name)}</span><i>${money(of.price)} / ${perUnit(p)}</i>`); }).join(''));
    const howRow = S.src.mode === 'both' ? dd('how', howTxt, 'How it gets there',
        ddItem(how === 'pickup', 'nb-ful', 'data-v="pickup"', `<span class="nb-dd-t">${stTxt}</span><i>${esc(sp.store)}</i>`)
      + ddItem(how === 'delivery', 'nb-ful', 'data-v="delivery"', `<span class="nb-dd-t">Delivery</span><i>to ${esc(shortAddr(S.src.addr))}</i>`))
      : `<span>${S.src.mode === 'pickup' ? `${stTxt} · ${esc(sp.store)}` : `Delivery to ${esc(shortAddr(S.src.addr))}`}</span>`;
    return `<div class="nb-pick${x.xof ? ' more' : ''}" data-pk="${x.id}" draggable="true" data-drag="${p.sku}"><div class="im" data-act="detail" data-sku="${p.sku}" data-id="${x.xof || x.id}"><img src="${ART.product(p)}" alt="${esc(p.name)}"><span class="nb-tags"><span class="tag ink">Selected</span>${isTpl(p.sku, [x]) ? '<span class="tag acc">Template pick</span>' : ''}</span></div>
      <div class="tx"><span class="brand">${esc(p.brand)}</span>
        <b class="nm" data-act="detail" data-sku="${p.sku}" data-id="${x.xof || x.id}">${esc(p.name)}</b>
        <span class="ln"><b class="num">${money(b.total)}</b>${b.n > 1 ? ` · ${money(o.price)} / ${perUnit(p)}` : ''}</span>
        ${(() => { const OL = orderLines(), L = OL.find(L => L.needs.includes(x)), late = L ? Math.round((+L.arrive - +neededBy(x)) / 864e5) : 0;
          const r = L && groupsOf(OL).flatMap(g => g.rows).find(r => r.lines.includes(L));
          if(r && isDone(r.k, r.kind === 'store')){ const st = r.kind === 'store', when = st ? 'Bought in store' : `Ordered · ${r.kind === 'delivery' ? 'delivers' : 'at the store'} ${md(L.arrive)}`;
            return `<button type="button" class="avail ordered${late > 0 && !st ? ' late' : ''}" data-act="trk-open" title="Track this order"><span class="dot ${late > 0 && !st ? 'err' : 'ok'}"></span><span><b>${when}</b>${late > 0 && !st ? ` · ${daysTxt(late)} late` : ''} · <u>Track</u></span></button>`; }
          return late > 0 ? `<span class="avail late" title="${esc(av.short)} · arrives ${wmd(L.arrive)}, needed by ${wmd(neededBy(x))}"><span class="dot err"></span><span><b>Arrives ${md(L.arrive)}</b> · needed ${md(neededBy(x))}</span></span>`
            : av.ok && pickOn() ? '' : `<span class="avail"><span class="dot ${av.cls}"></span><span>${av.short}</span></span>`; })()}
        <div class="nb-pick-acts">${stepperHtml(x, 'mini')}<button type="button" class="nb-rm" data-act="remove" data-sku="${p.sku}" data-ids="${x.id}" title="Take ${esc(p.name.split(/,|\(/)[0].trim())} off the list">${TRASH}<span>Remove</span></button></div>
        <dl class="nb-opts"><div><dt>Get it</dt><dd class="nb-gi">${supRow}<span class="nb-gi-s">·</span>${howRow}</dd></div><div><dt>If it's out</dt><dd><button type="button" class="nb-val" data-act="sub-open" data-ids="${x.id}" title="Change">${subLabel([x]).html}</button></dd></div></dl></div></div>`;
  };
  const pick = p ? `<div class="nb-picks">${withMore(n).filter(x => x.pick).map(pickOf).join('')}</div>` : '';
  const sibs = firstPerTask(NEEDS.filter(m => m.cat === n.cat && tkOf(m) !== tkOf(n)));
  const alt = c => {
    const fm = shLinked(n) ? 0 : sibs.filter(m => fitsNeed(c, m) && !hasSku(m, c.sku)).length;   // shown before you pick: where else it would go (a shared item goes to its rooms anyway)
    const o = prefOffer(c, n), kD = ALT_Q[n.id + '|' + c.sku], b = kD ? buy(c, qtyForCount(c, kD), o) : buy(c, n.qty, o), av = avail(c, n.qty, o), bk = n.backups.includes(c.sku);
    /* no praise for staying under: only a flag when this pick would take the task's materials over its allowance */
    const tA = (n.of ? need(n.of) : n), aw = (optsOf(tA).find(o => !o.of) || tA).allow, overA = aw ? tkMat(tA) - needTotal(n) + b.total - aw : 0;
    const tag = `<span class="nb-alt-tags">${isTpl(c.sku, [n]) ? '<span class="tag acc">Template pick</span>' : c.std ? '<span class="tag ink">Team standard</span>' : ''}${overA > .5 ? `<span class="tag warn" title="Materials would be ${money0(overA)} over the ${money0(aw)} allowance">Over allowance</span>` : ''}</span>`;
    const d = b.total - (p ? buy(p, n.qty, offerOf(n, p)).total : 0);   // against the first product, not the task's sum
    return `<article class="nb-alt" draggable="true" data-drag="${c.sku}" data-act="detail" data-sku="${c.sku}" data-id="${n.id}"><div class="im" data-act="detail" data-sku="${c.sku}" data-id="${n.id}"><img src="${ART.product(c)}" alt="" loading="lazy">${tag}</div>
      <span class="nm" data-act="detail" data-sku="${c.sku}" data-id="${n.id}" title="${esc(c.name)}">${esc(c.name)}</span>
      <span class="ln">${altLnHtml(b, d, !!p)}</span>
      ${fm ? `<span class="nb-alt-more">Fits ${fm} more ${fm === 1 ? 'task' : 'tasks'}</span>` : ''}
      ${av.ok && pickOn() ? '' : `<span class="avail"><span class="dot ${av.cls}"></span><span>${av.short}</span></span>`}
      <span class="acts"><button type="button" class="btn ${p ? 'ghost' : 'pri'} sm qa" data-act="choose" data-sku="${c.sku}" data-id="${n.id}"${kD ? ` data-k="${kD}"` : ''}${p ? ' data-rep="1"' : ''} title="${p ? `Use it instead of ${esc(p.name)}` : 'Add to the list'} · ${b.label}. Click the product for every option."><span class="qa-d">${p ? 'Select' : 'Quick add'}</span><span class="qa-h">${p ? 'Select' : 'Quick add'} – ${b.label}</span></button>${p ? `<button type="button" class="btn ghost sm qa-add" data-act="detail" data-sku="${c.sku}" data-id="${n.id}" title="Add it to this task, beside ${esc(p.name)}. Opens the product.">Add</button>` : ''}</span></article>`;
  };
  /* the carousel's paging sits up in the header, under the allowance, to save a row */
  const pager = `<div class="rcar-ft" data-act="none">${srchBox(sk, n.cat)}<button type="button" class="link" data-act="sel-need" data-id="${n.id}">View all →</button>
    <span class="rcar-n" aria-live="polite"></span>
    <button type="button" class="rcar-b" data-act="car" data-d="-1" aria-label="Previous products">‹</button><button type="button" class="rcar-b" data-act="car" data-d="1" aria-label="Next products">›</button></div>`;
  /* When the chosen product can't go on the other tasks of this type (a 48″ vanity, a 30″
     opening), the carousel also offers products sized for those tasks, tagged, with a button
     that adds them there. */
  const xSibs = p ? sibs.filter(m => !fitsNeed(p, m)) : [];
  const xAlts = p && xSibs.length && !sibs.some(m => fitsNeed(p, m) && !hasSku(m, p.sku))
    ? BY_CAT[n.cat].filter(c => sold(c) && !fitsNeed(c, n) && xSibs.some(m => fitsNeed(c, m) && !hasSku(m, c.sku))).sort((a, b) => score(b, xSibs) - score(a, xSibs)).slice(0, 4) : [];
  const xHit = xAlts.filter(c => srchHit(c, sq));
  // the same collection in this task's size (Everdean 30″ ↔ Everdean 48″), so one click sets both
  const line = q => q.name.split(/\s\d/)[0], hue = q => (q.name.split(',')[1] || '').trim();
  const pairOf = c => BY_CAT[n.cat].find(q => sold(q) && fitsNeed(q, n) && line(q) === line(c) && hue(q) === hue(c));
  const altX = c => {
    const ms = xSibs.filter(m => fitsNeed(c, m) && !hasSku(m, c.sku)), m0 = ms[0], o = prefOffer(c, m0), b = buy(c, m0.qty, o), av = avail(c, m0.qty, o);
    const to = ms.length === 1 ? esc(ROOM[m0.room].name) : `${ms.length} tasks`, pr = pairOf(c), all = ms.length + 1;
    return `<article class="nb-alt nb-alt-x" draggable="true" data-drag="${c.sku}" data-act="detail" data-sku="${c.sku}" data-id="${m0.id}">
      <div class="im"><img src="${ART.product(c)}" alt="" loading="lazy"><span class="nb-alt-tags"><span class="tag box">Fits other ${ms.length === 1 ? 'task' : 'tasks'}</span></span></div>
      <span class="nm" title="${esc(c.name)}">${esc(c.name)}</span>
      <span class="ln">${altLnHtml(b, 0, false)}</span>
      <span class="nb-alt-more">${pr ? `${pr.sku === n.pick ? 'Matches' : 'With'} ${esc(shortNm(pr))} here` : `For ${ms.map(m => `${esc(ROOM[m.room].name)}${m.fit ? ` · ${m.fit}″ opening` : ''}`).join(', ')}`}</span>
      ${av.ok && pickOn() ? '' : `<span class="avail"><span class="dot ${av.cls}"></span><span>${av.short}</span></span>`}
      <span class="acts">${pr ? `<button type="button" class="btn ghost sm qa" data-act="set-pair" data-sku="${c.sku}" data-ids="${ms.map(m => m.id).join(',')}" data-sku2="${pr.sku}" data-id="${n.id}" title="${esc(shortNm(pr))} here and ${esc(shortNm(c))} in ${ms.map(m => esc(ROOM[m.room].name)).join(', ')}"><span class="qa-d">Select for all ${all} tasks</span><span class="qa-h">Select for all ${all} tasks</span></button>`
        : `<button type="button" class="btn ghost sm qa" data-act="choose" data-sku="${c.sku}" data-id="${m0.id}"${m0.pick ? ' data-rep="1"' : ''}><span class="qa-d">${m0.pick ? 'Select for' : 'Add to'} ${to}</span><span class="qa-h">${m0.pick ? 'Select for' : 'Add to'} ${to}</span></button>`}</span></article>`;
  };
  return `<section class="nb" data-need="${n.id}">
    ${inTask ? `<header class="nb-hd nb-hd-o"><h3><button type="button" data-act="task-open" data-id="${n.id}" title="See this task">${verbObj(n)}</button></h3><span class="sub">${qtyText(n.cat, n.qty)}${n.fit ? ` · ${n.fit}″ opening` : ''}</span>${st ? `<span class="nb-hd-r">${st}</span>` : ''}</header><div class="nb-row2">${pager}</div>`
      : `<header class="nb-hd2" data-act="tk-tog" data-id="${n.id}"><span class="nb-k">${esc(n.task)}</span>
      <div class="nb-row"><h3><button type="button" data-act="task-open" data-id="${n.id}" title="See this task">${rmPre(n)}${verbObj(n)}</button><span class="q"> · ${qtyText(n.cat, n.qty)}${n.fit ? ` · ${n.fit}″ opening` : ''}</span></h3>
        <span class="nb-hd-r">${st}${tkAllowHtml(n)}</span>${tkCar(n, true)}</div><div class="nb-row2">${tkWho(n)}${pager}</div></header>`}
    ${notes.length ? `<div class="nb-notes">${notes.join('')}</div>` : ''}${shBandHtml(n)}
    <div class="nb-bd${p ? '' : ' none'}${withMore(n).filter(x => x.pick).length > 1 ? ` np${Math.min(3, withMore(n).filter(x => x.pick).length)}` : ''}">${pick}
      <div class="rcar" data-car="${n.id}" data-all="${xAlts.length + fits.length}"><div class="rcar-track" role="list">${xHit.map(altX).join('')}${alts.map(alt).join('')}${sq && !xHit.length && !alts.length ? srchNone(sk, n.cat, p) : ''}</div></div></div>
    ${(() => { /* other tasks of this type, always: before picking, so you can shop once for all of them;
         after, whether the chosen product fits them and can be applied */
      const others = firstPerTask(NEEDS.filter(m => m.cat === n.cat && tkOf(m) !== tkOf(n))); if(!others.length || shOf(n)) return '';   // shared items say so in their band instead
      const where = ms => ms.map(m => `<button type="button" class="link" data-act="task-open" data-id="${m.id}" title="Open ${esc(ROOM[m.room].name)} · ${esc(taskLabel(m))}">${esc(ROOM[m.room].name)}</button>`).join(', ');   // each opens that task's details
      if(!p) return `<div class="nb-ft"><b>${esc(CAT_INFO[n.cat].label)} in ${others.length} more ${others.length === 1 ? 'task' : 'tasks'}</b>
        <span class="nb-ft-w">${where(others)}</span><button type="button" class="btn ink sm" data-act="sel-type" data-cat="${n.cat}">One style for all ${others.length + 1}</button></div>`;
      const fit = others.filter(m => fitsNeed(p, m) && !hasSku(m, p.sku)), has = others.filter(m => hasSku(m, p.sku)), no = others.filter(m => !fitsNeed(p, m));
      return `<div class="nb-ft"><b>${fit.length ? `Same product, ${fit.length} more ${fit.length === 1 ? 'task fits' : 'tasks fit'}` : has.length && !no.length ? `Same product is on ${has.length === 1 ? 'the other task' : `all ${has.length + 1} tasks`}` : `Same product doesn’t fit the other ${no.length === 1 ? 'task' : `${no.length} tasks`}`}</b>
        ${fit.length ? `<span class="nb-ft-w">${where(fit)}</span><button type="button" class="btn ink sm" data-act="apply-more" data-sku="${p.sku}" data-id="${n.id}">Apply to ${fit.length}</button>` : ''}
        ${no.length ? `<span class="nb-nofit">Won’t fit ${no.map(m => `<button type="button" class="link" data-act="task-open" data-id="${m.id}">${esc(ROOM[m.room].name)} · ${esc(optShort(m) || m.task)}</button>${m.fit ? ` (${m.fit}″ opening)` : ''}`).join(', ')}${xAlts.length ? ' · matching sets for both are first in the row above' : ''}</span>` : ''}</div>`; })()}
  </section>`;
}
// In a room: a shared item says which rooms it's shared with, and that a choice here changes them all
/* A shared task outside Shared products: what it gets, who it shares with, and one way to change it.
   Choosing happens only in Shared products, so nobody splits a share by accident from a room page. */
function shLineHtml(n){
  const g = shOf(n), p = CATALOG[n.pick], mates = shMates(n).filter(m => m !== n);
  return `<div class="nb nb-shline" data-need="${n.id}">
    <div class="shl-hd"><span class="nb-k">${esc(n.task)}</span><h3><button type="button" data-act="task-open" data-id="${n.id}" title="See this task">${verbObj(n)}</button> <span>· ${qtyText(n.cat, n.qty)}</span></h3></div>
    <div class="shl-row"><img src="${ART.product(p)}" alt="" data-act="detail" data-sku="${p.sku}" data-id="${n.id}"><span class="shl-p"><b data-act="detail" data-sku="${p.sku}" data-id="${n.id}">${esc(p.name)}</b><span>${LINK}Same product as ${shTasksTxt(mates)}</span></span>
      <b class="num shl-amt">${money(needTotal(n))}</b><button type="button" class="btn ghost sm" data-act="sh-go" data-k="${esc(g.k)}">Change in Shared products →</button></div></div>`;
}
function shBandHtml(n){
  return ''; const g = shOf(n); if(!g) return '';
  const mates = shMates(n).filter(m => m !== n); if(!mates.length) return '';
  return `<div class="nb-share">${LINK}<span><b>Same product as ${shTasksTxt(mates)}</b> · a change here is for this task only</span><button type="button" class="link" data-act="sh-go" data-k="${esc(g.k)}">Change all ${mates.length + 1} tasks →</button></div>`;
}
function deptHtml(){
  const d = S.sel.dept, scope = NEEDS.filter(n => DEPT[n.cat] === d), shown = scope.filter(listFilter);
  const cats = CAT_ORDER.filter(c => scope.some(n => n.cat === c));
  const chosen = scope.filter(n => n.pick).length, total = scope.reduce((a, n) => a + needTotal(n), 0);
  const fl = {todo: 'Needs product', changed: 'Needs review'}[S.filter];
  const sub = pkGen() ? `<span class="pk-live"><i class="pk-spin" aria-hidden="true"></i>Kai is shopping · rows fill in as they're ready</span>` : `<span>${chosen} of ${scope.length} chosen</span>${pkAt()}`;
  const head = `<div class="shelf-hd cmp rm-stick"><div><h2>${shopFor(esc(d))}</h2><div class="shelf-sub">${sub}</div>${pkGen() ? '' : pgTot(total)}</div>${hdSrc()}</div>
    ${fl ? bannerHtml('info', IC.search, `Showing ${fl} only`, `${shown.length} of ${scope.length} items`, '<button class="btn" data-act="filter" data-v="all">Show everything</button>') : ''}`;
  // one section per product type, in the list's order; each can open on its own shelf
  const sec = c => { const all = scope.filter(n => n.cat === c), ns = all.filter(listFilter); if(!ns.length) return '';
    return `<div class="rm" data-cat="${c}"><div class="rm-hd"><h3>${esc(CAT_INFO[c].label)}</h3><span>${all.filter(n => n.pick).length} of ${all.length} chosen</span>${all.length > 1 ? `<button type="button" class="link" data-act="sel-type" data-cat="${c}">Choose once for all ${all.length}</button>` : ''}${secTot(all)}</div>${taskBlocks(ns)}</div>`; };
  const depts = [...new Set(NEEDS.map(n => DEPT[n.cat]))].sort(), nx = depts[depts.indexOf(d) + 1];
  const foot = `<div class="rm-foot">${nx ? `<button type="button" class="btn" data-act="sel-dept" data-dept="${esc(nx)}">Next: ${esc(nx)} →</button>` : `<button type="button" class="btn pri" data-act="screen" data-v="review">Review order →</button>`}</div>`;
  return `${head}<div class="roomv">${cats.map(sec).join('') || `<div class="nb-empty">Nothing in ${esc(d)} matches “${fl}”. <button class="link" data-act="filter" data-v="all">Show everything</button></div>`}${foot}</div>`;
}
function crewHtml(){   // demo: every task one contractor installs, room by room
  const c = S.sel.crew, scope = NEEDS.filter(n => crew(n) === c), shown = scope.filter(listFilter);
  const chosen = scope.filter(n => n.pick).length, total = scope.reduce((a, n) => a + needTotal(n), 0);
  const fl = {todo: 'Needs product', changed: 'Needs review'}[S.filter];
  const head = `<div class="shelf-hd cmp rm-stick"><div><h2>${shopFor(esc(c))}</h2><div class="shelf-sub"><span>${chosen} of ${scope.length} chosen</span>${pkAt()}</div>${pgTot(total)}</div>${hdSrc()}</div>
    ${fl ? bannerHtml('info', IC.search, `Showing ${fl} only`, `${shown.length} of ${scope.length} items`, '<button class="btn" data-act="filter" data-v="all">Show everything</button>') : ''}`;
  const sec = r => { const all = scope.filter(n => n.room === r.id), ns = all.filter(listFilter); if(!ns.length) return '';
    return `<div class="rm" data-room="${r.id}"><div class="rm-hd"><h3>${esc(r.name)}</h3><span>${all.filter(n => n.pick).length} of ${all.length} chosen</span>${secTot(all)}</div>${taskBlocks(ns)}</div>`; };
  const crews = [...new Set(NEEDS.map(crew))], nx = crews[crews.indexOf(c) + 1];
  const foot = `<div class="rm-foot">${nx ? `<button type="button" class="btn" data-act="sel-crew" data-crew="${esc(nx)}">Next: ${esc(nx)} →</button>` : `<button type="button" class="btn pri" data-act="screen" data-v="review">Review order →</button>`}</div>`;
  return `${head}<div class="roomv">${ROOMS.map(sec).join('') || `<div class="nb-empty">Nothing for ${esc(c)} matches “${fl}”. <button class="link" data-act="filter" data-v="all">Show everything</button></div>`}${foot}</div>`;
}
function roomHtml(){
  if(S.sel.kind === 'dept') return deptHtml();
  if(S.sel.kind === 'crew') return crewHtml();
  if(S.sel.room === 'all' && S.pv !== 'all') return allTypesHtml();   // Labor: by contractor · Materials: by department
  const rid = S.sel.room, isAll = rid === 'all', rooms = isAll ? ROOMS : [ROOM[rid]];
  const scope = NEEDS.filter(n => isAll || n.room === rid), shown = scope.filter(listFilter);
  const chosen = scope.filter(n => n.pick).length, total = scope.reduce((a, n) => a + needTotal(n), 0);
  const fl = {todo: 'Needs product', changed: 'Needs review'}[S.filter];
  const sub = pkGen() ? `<span class="pk-live"><i class="pk-spin" aria-hidden="true"></i>Kai is shopping · rows fill in as they're ready</span>` : `<span>${chosen} of ${scope.length} chosen</span>${pkAt()}`;
  const head = `<div class="shelf-hd cmp${isAll ? '' : ' rm-stick'}"><div><h2>${shopFor(isAll ? 'every room' : esc(ROOM[rid].name))}</h2><div class="shelf-sub">${sub}</div>${pkGen() ? '' : pgTot(total)}</div>${hdSrc()}</div>
    ${fl ? bannerHtml('info', IC.search, `Showing ${fl} only`, `${shown.length} of ${scope.length} items`, '<button class="btn" data-act="filter" data-v="all">Show everything</button>') : ''}`;
  const roomSec = r => {
    const all = NEEDS.filter(n => n.room === r.id), ns = all.filter(listFilter);
    if(all.length && !pkSecReady(all)) return pkRowWait('r:' + r.id, esc(r.name), all);
    if(!ns.length) return isAll ? '' : `<div class="nb-empty">Nothing in ${esc(r.name)} matches “${fl}”. <button class="link" data-act="filter" data-v="all">Show everything</button></div>`;
    return `<div class="rm" data-room="${r.id}">${isAll ? `<div class="rm-hd"><h3>${esc(r.name)}</h3><span>${all.filter(n => n.pick).length} of ${all.length} chosen</span>${secTot(all)}</div>` : ''}
      ${taskBlocks(ns)}</div>`;   /* no "All selected products" strip: the shelves below already show each pick */
  };
  let foot = '';
  if(!isAll){
    const i = ROOMS.findIndex(r => r.id === rid), nx = ROOMS[i + 1];
    foot = `<div class="rm-foot">${nx ? `<button type="button" class="btn" data-act="sel-room" data-room="${nx.id}">Next room: ${esc(nx.name)} →</button>` : `<button type="button" class="btn pri" data-act="screen" data-v="review">Review &amp; order →</button>`}</div>`;
  }
  SH_ALL = isAll; const secs = rooms.map(roomSec).join(''); SH_ALL = false;
  return `${head}<div class="roomv">${isAll && S.filter === 'all' ? shareHtml() : ''}${secs}${foot}</div>`;
}
/* The whole job, sorted the way the left panel is: Labor → one section per contractor, Materials →
   one per department (All is room by room, in roomHtml). Shared products stay on top in every mode. */
function allTypesHtml(){
  const labor = S.pv === 'labor', scope = NEEDS, shown = scope.filter(listFilter);
  const keys = labor ? [...new Set(NEEDS.map(crew))].sort((a, b) => (a === 'Unassigned') - (b === 'Unassigned')) : [...new Set(NEEDS.map(n => DEPT[n.cat]))].sort();
  const keyOf = n => labor ? crew(n) : DEPT[n.cat];
  const chosen = scope.filter(n => n.pick).length, total = scope.reduce((a, n) => a + needTotal(n), 0);
  const fl = {todo: 'Needs product', changed: 'Needs review'}[S.filter];
  const head = `<div class="shelf-hd cmp"><div><h2>${shopFor(labor ? 'every contractor' : 'every department')}</h2><div class="shelf-sub">${pkGen() ? `<span class="pk-live"><i class="pk-spin" aria-hidden="true"></i>Kai is shopping · rows fill in as they're ready</span>` : `<span>${chosen} of ${scope.length} chosen</span>`}</div>${pkGen() ? '' : pgTot(total)}</div>${hdSrc()}</div>
    ${fl ? bannerHtml('info', IC.search, `Showing ${fl} only`, `${shown.length} of ${scope.length} items`, '<button class="btn" data-act="filter" data-v="all">Show everything</button>') : ''}`;
  const sec = d => {
    const all = scope.filter(n => keyOf(n) === d), ns = all.filter(listFilter); if(!ns.length) return '';
    if(!pkSecReady(all)) return pkRowWait((labor ? 'c:' : 'd:') + d, esc(d), all);
    return `<div class="rm" data-${labor ? 'crew' : 'dept'}="${esc(d)}"><div class="rm-hd"><h3>${esc(d)}</h3><span>${all.filter(n => n.pick).length} of ${all.length} chosen</span>${secTot(all)}</div>${taskBlocks(ns)}</div>`;
  };
  SH_ALL = true; const secs = keys.map(sec).join(''); SH_ALL = false;
  return `${head}<div class="roomv">${S.filter === 'all' ? shareHtml() : ''}${secs || `<div class="nb-empty">Nothing matches “${fl}”. <button class="link" data-act="filter" data-v="all">Show everything</button></div>`}</div>`;
}
function shelfProducts(needs){
  const cat = needs[0].cat, q = needs.reduce((a, n) => a + n.qty, 0);
  let ps = BY_CAT[cat].filter(sold);
  if(S.q){ const t = S.q.toLowerCase(); ps = ps.filter(p => (p.brand + ' ' + p.name).toLowerCase().includes(t)); }
  if(S.chips.has('mood')) ps = ps.filter(p => p.mood);
  if(S.chips.has('stock')) ps = ps.filter(p => p.offers.some(o => o.stock >= buy(p, q, o).n));
  if(S.chips.has('std')) ps = ps.filter(p => p.std);
  if(S.chips.has('up')) ps = ps.filter(p => p.up);
  const sc = new Map(ps.map(p => [p.sku, score(p, needs)]));
  if(S.sort === 'rec') ps.sort((a, b) => (rankKey(a, needs) - rankKey(b, needs)) || (fitCount(b, needs) - fitCount(a, needs)) || (sc.get(b.sku) - sc.get(a.sku)));
  if(S.sort === 'used') ps.sort((a, b) => b.used - a.used);
  if(S.sort === 'plh') ps.sort((a, b) => a.price - b.price);
  if(S.sort === 'phl') ps.sort((a, b) => b.price - a.price);
  return ps;
}
function cardHtml(p, needs, i){
  const q = needs.reduce((a, n) => a + n.qty, 0), single = S.sel.kind === 'need', n0 = needs[0];
  const tgt = single ? needs : inclNeeds();
  const fitT = tgt.filter(n => fitsNeed(p, n));          // a 30″ vanity is only ever for the 30″ room
  const isPick = fitT.length > 0 && fitT.every(n => n.pick === p.sku);
  const bkI = single ? n0.backups.indexOf(p.sku) : (fitT.length && fitT.every(n => n.backups.includes(p.sku)) ? fitT[0].backups.indexOf(p.sku) : -1);
  const o = isPick ? offerOf(single ? n0 : fitT[0], p) : firstOffer(p), b = buy(p, q, o), av = avail(p, q, o);   // your pick shows the store you buy it from
  const fitBad = needs.length === 1 && !fitsNeed(p, n0), fitGood = p.size && needs.some(n => n.fit === p.size);
  const tpl = isTpl(p.sku, tgt);
  const badges = [tpl ? '<span class="tag acc">Template pick</span>' : '', bkI >= 0 ? `<span class="tag ink">Substitute ${bkI + 1}</span>` : '',
    p.std && !tpl ? '<span class="tag ink">Team standard</span>' : '', i === 0 && S.sort === 'rec' && !isPick && !S.chips.size && !S.q ? '<span class="tag acc">Best match</span>' : '',
  ].join('');
  const hi = p.mood && (single ? fitsNeed(p, n0) : needs.some(n => fitsNeed(p, n)));   // same rule as the High match group
  const fit = [hi ? '<span class="tag ok">High match</span>' : '<span class="tag warn">Lower match</span>', fitGood && !fitBad ? `<span class="tag ok">Fits ${single ? n0.fit : p.size}″ opening</span>` : '',
    fitBad ? `<span class="tag err">${p.size}″ — opening is ${n0.fit}″</span>` : ''].join('');
  const k = tgt.filter(n => fitsNeed(p, n)).length;
  const many = !single && needs.length > 1, rp = !many && !single && needs[0].pick && needs[0].pick !== p.sku;
  const addLabel = single ? 'Add' : !k ? 'Doesn’t fit' : many ? 'Add to tasks' : rp ? 'Select' : 'Add';   // several tasks: the next step is choosing them
  const cta = !isPick ? `<button type="button" class="btn pri" data-act="choose" data-sku="${p.sku}"${many ? ' title="Choose which tasks get it"' : ''} ${k ? '' : 'disabled'}>${addLabel}</button>`
    : single ? stepperHtml(n0)
    : `<div class="stp in"><span class="stp-n"><b>✓ In ${fitT.length} ${fitT.length === 1 ? 'task' : 'tasks'}</b><small>set amounts above</small></span><button type="button" data-act="remove" data-sku="${p.sku}" data-ids="${fitT.map(n => n.id).join(',')}" aria-label="Remove from these tasks" title="Remove from these tasks">${TRASH}</button></div>`;
  return `<article class="card${isPick ? ' is-pick' : ''}${bkI >= 0 ? ' is-backup' : ''}${!av.ok ? ' is-out' : ''}" draggable="true" data-drag="${p.sku}">
    <div class="img" data-act="detail" data-sku="${p.sku}"><img src="${ART.product(p)}" alt="${esc(p.name)}" loading="lazy"><span class="badges">${badges}${fit}</span></div>
    <div class="bd">
      <span class="brand">${esc(p.brand)} · ${supLogo(o.sup)}</span>
      <span class="nm" data-act="detail" data-sku="${p.sku}">${esc(p.name)}</span>
      <span class="price"><b class="num">${money(o.price)}</b><span>/ ${perUnit(p)}</span></span>
      <span class="forjob">Buy <strong>${b.label}</strong>${b.sub ? ` (${b.sub})` : ''} · <strong class="num">${money(b.total)}</strong>${single ? '' : ' for all'}</span>
      <span class="avail"><span class="dot ${av.cls}"></span><span>${av.html}</span></span>
      ${p.why ? `<span class="why">${esc(p.why)}</span>` : ''}
      <span class="acts">${cta}</span>
    </div></article>`;
}
function gridHtml(needs){
  const ps = shelfProducts(needs);
  if(!ps.length){ const st = S.src.ret !== 'all';
    return `<div class="empty-grid">No products ${st ? `from ${esc(retName())} ` : ''}match. ${S.q || S.chips.size ? '<button class="link" data-act="clear-chips">Clear the search</button>' : ''}${st ? ' <button class="link" data-act="src-all">Show all stores</button>' : ''}</div>`; }
  if(S.chips.size || S.q || S.sort !== 'rec') return ps.map((p, i) => cardHtml(p, needs, i)).join('');
  const good = ps.filter(p => p.mood && needs.some(n => fitsNeed(p, n))), rest = ps.filter(p => !good.includes(p));
  return `<div class="grid-sec"><b>High match</b><span>${good.length} products · in the ${esc(MOOD.name)} look${needs.some(n => n.fit) ? ' and the right size' : ''} · best matches first</span></div>${good.map((p, i) => cardHtml(p, needs, i)).join('')}
    ${rest.length ? `<div class="grid-sec" style="margin-top:14px"><b>Lower match</b></div>${rest.map((p, i) => cardHtml(p, needs, i + 1)).join('')}` : ''}`;
}
// The shelf's only tool is search; the High / Lower match groups carry the counts.
function toolsHtml(needs){
  const cat = needs[0].cat;
  return `<div class="tools"><label class="search">${IC.search}<input id="q" type="search" placeholder="Search ${esc(CAT_INFO[cat].label.toLowerCase())}" value="${esc(S.q)}"></label></div>`;
}

/* Product detail: a modal over the page, like KaiWeb's own product view. The
   pictures take the left half (‹ › and the dots step through them); the right
   half is everything about the product, scrolling, with the add pinned at its
   foot. The pager under it steps through the other products on the same shelf,
   in the order the shelf shows them, without closing. */
function pdList(needs){
  if(S.detailFor){ const n = need(S.detailFor); if(n) return [n.pick, ...roomAlts(n).map(c => c.sku)].filter(Boolean); }
  const ps = shelfProducts(needs);
  if(S.chips.size || S.q || S.sort !== 'rec') return ps.map(p => p.sku);
  const good = ps.filter(p => p.mood && needs.some(n => fitsNeed(p, n)));
  return [...good, ...ps.filter(p => !good.includes(p))].map(p => p.sku);
}
/* The measurements the task was planned from: the room's size, the task's
   amount and where that number came from (and an opening's width), as facts. */
function measHtml(ns, p){
  if(ns.length === 1){
    const n = ns[0], r = ROOM[n.room];
    return `<dl class="specs pd-ms"><dt>Needed</dt><dd><b>${qtyText(n.cat, n.planQty)}</b>${n.src ? ` · <span>${esc(n.src)}</span>` : ''}</dd>
      ${n.fit ? `<dt>Opening</dt><dd>${n.fit}″ wide</dd>` : ''}</dl>`;
  }
  return `<dl class="specs pd-ms">${ns.map(n => { const r = ROOM[n.room];
    return `<dt>${esc(r.name)}</dt><dd><b>${qtyText(n.cat, n.planQty)}</b> · ${r.w}′ × ${r.h}′${n.fit ? ` · ${n.fit}″ opening` : ''}</dd>`; }).join('')}</dl>`;
}
function detailHtml(needs){
  const p = CATALOG[S.detail]; if(!p) return '';
  const sh = S.detailSh && shGroups().find(g => g.k === S.detailSh); if(sh) needs = sh.ns;   // from Shared products: about all its tasks
  const single = !sh && (S.sel.kind === 'need' || !!S.detailFor), n0 = needs[0], tgt = single || sh ? needs : inclNeeds();
  const q = needs.reduce((a, n) => a + n.qty, 0), b = buy(p, q), fid = S.detailFor ? ` data-id="${S.detailFor}"` : '';
  const fitT = tgt.filter(n => fitsNeed(p, n));
  const isPick = fitT.length > 0 && fitT.every(n => n.pick === p.sku), bk = n0.backups.includes(p.sku);
  const room = single ? ROOM[n0.room].name : `${tgt.length} tasks`;
  // What you'd buy: the live count once it's added, the sheet's own count before.
  const offs = p.offers.some(o => supOk(o.sup)) ? p.offers.filter(o => supOk(o.sup)) : p.offers;   // the job's stores that sell it
  const base = isPick ? offerOf(single ? n0 : fitT[0], p) : single ? offerOf(n0, p) : firstOffer(p);
  const plan = single ? n0.planQty : tgt.reduce((a, n) => a + n.planQty, 0), o0 = (!isPick && S.dSup && offs.find(o => o.sup === S.dSup)) || base;
  const live = single && isPick ? buy(p, n0.qty, o0).n : 0;
  const cnt = single ? (S.dQty || buy(p, n0.qty, o0).n) : 0;
  const bb = single ? buy(p, qtyForCount(p, cnt), o0) : buy(p, tgt.reduce((a, n) => a + n.qty, 0), o0);
  /* The foot always ends in plain buttons. Not added: a count and Add. Your
     pick: the count is a draft that Update saves, beside Remove. Several rooms:
     where it is, and Remove from them (amounts are set per room on the shelf). */
  const draft = `<div class="stp draft" role="group" aria-label="Quantity"><button type="button" data-act="dqty" data-d="-1" ${cnt <= 1 ? 'disabled' : ''} aria-label="One less">−</button><span class="stp-n"><b>${bb.label}</b></span><button type="button" data-act="dqty" data-d="1" aria-label="One more">+</button></div>`;
  const rmBtn = (ids, lbl) => `<button type="button" class="btn ghost pdm-rm" data-act="remove" data-sku="${p.sku}" data-ids="${ids}">${TRASH}${lbl}</button>`;
  const ft = sh ? (isPick ? `<span class="pdm-ft-note"><b>✓ In use for ${allTk(sh.ns.length)}</b></span>` : `<button class="btn pri pdm-go" data-act="sh-sel" data-k="${esc(sh.k)}" data-sku="${p.sku}" data-sup="${o0.sup}">Select, then choose tasks</button>`)
    : !single
    ? (isPick ? `<span class="pdm-ft-note"><b>✓ In ${fitT.length} ${fitT.length === 1 ? 'task' : 'tasks'}</b>Amounts are set per room on the shelf</span>${rmBtn(fitT.map(n => n.id).join(','), `Remove from ${fitT.length} ${fitT.length === 1 ? 'room' : 'rooms'}`)}`
      : `<button class="btn pri pdm-go" data-act="choose" data-sku="${p.sku}" ${fitT.length ? '' : 'disabled'}>${!fitT.length ? 'Doesn’t fit' : selNeeds().length > 1 ? 'Add to tasks' : `${fitT[0].pick && fitT[0].pick !== p.sku ? 'Select' : 'Add'} · ${money(bb.total)}`}</button>`)   /* same words as the cards: several tasks choose them next */
    : isPick ? `${draft}${rmBtn(n0.id, 'Remove')}<button class="btn pri pdm-go" data-act="pd-update" data-k="${cnt}" ${cnt === live ? 'disabled title="Change the amount to update it"' : ''}>Update · ${money(bb.total)}</button>`
    : `${draft}${n0.pick && n0.pick !== p.sku ? `<button class="btn ghost pdm-add" data-act="choose" data-sku="${p.sku}" data-k="${cnt}" data-sup="${o0.sup}" data-id="${n0.id}" title="Keep ${esc(CATALOG[n0.pick].name)} and add this beside it">Add</button>` : ''}<button class="btn pri pdm-go" data-act="choose" data-sku="${p.sku}" data-k="${cnt}" data-sup="${o0.sup}"${fid}${n0.pick && n0.pick !== p.sku ? ' data-rep="1"' : ''}>${n0.pick && n0.pick !== p.sku ? 'Select' : 'Add'} · ${money(bb.total)}</button>`;
  const whys = [], tpl = isTpl(p.sku, single ? [n0] : tgt);
  if(tpl) whys.push(`The job template's pick for this item`);
  if(p.mood) whys.push(`Matches the ${esc(MOOD.name)} look`); else whys.push(['no', esc(p.why || `Outside the ${MOOD.name} look`)]);
  if(p.std) whys.push(`Your team's standard`);
  if(single && n0.fit) whys.push(fitsNeed(p, n0) ? `Fits the ${n0.fit}″ opening` : ['no', `${p.size}″ wide — the opening is ${n0.fit}″`]);
  const av = avail(p, q, o0); whys.push(av.ok ? `${av.short} for this job` : ['no', av.short]);
  if(single && n0.allow){ const t = buy(p, n0.qty).total; if(t <= n0.allow) whys.push(`Within the ${money0(n0.allow)} task allowance`); }
  const imgs = [0, 1, 2].map(v => ART.product(p, v)), im = S.detailImg % imgs.length;
  const label = CAT_INFO[p.cat].label;
  // The same tag the product's card wears, with the reason beside it.
  const tag = tpl ? ['acc', 'Template pick', 'The job template’s product for this item']
    : p.std ? ['ink', 'Team standard', `Your team's default for this item`]
    : !p.mood ? ['warn', 'Lower match', esc(p.why || `Outside the ${MOOD.name} look`)]
    : ['ok', 'High match', `Matches the ${esc(MOOD.name)} look`];
  // Delivery or pickup is the store's, for everything bought there on this order.
  const s0 = SUPPLIERS[o0.sup], need0 = buy(p, single ? n0.qty : q, o0).n, pickup = S.ful[o0.sup] === 'pickup';
  const both = S.src.mode === 'both';
  const ful = (v, on, t) => both ? `<label class="pdm-ful${on ? ' on' : ''}" data-act="pd-ful" data-sup="${o0.sup}" data-v="${v}"><input type="radio" name="pdm-ful" ${on ? 'checked' : ''}><span>${t}</span></label>`
    : (v === 'pickup') === pickOn() ? `<p class="pdm-ful one">${t}</p>` : '';
  const L = pdList(needs), at = L.indexOf(p.sku);
  return `<div class="pdm-wrap" data-act="close-detail"><div class="pdm" role="dialog" aria-modal="true" aria-label="${esc(p.name)}" tabindex="-1" data-stop>
    <div class="pdm-media">
      <div class="pdm-hero" style="--bg:url('${imgs[im]}')"><img src="${imgs[im]}" alt="${esc(p.name)}, picture ${im + 1}">
        <button type="button" class="pdm-arr prev" data-act="img-step" data-d="-1" aria-label="Previous picture">‹</button>
        <button type="button" class="pdm-arr next" data-act="img-step" data-d="1" aria-label="Next picture">›</button>
        <span class="pdm-n">${im + 1} / ${imgs.length}</span></div>
      <div class="pdm-dots">${imgs.map((u, i) => `<button type="button" class="${i === im ? 'on' : ''}" data-act="img" data-i="${i}" aria-label="Picture ${i + 1}"></button>`).join('')}</div>
    </div>
    <div class="pdm-info">
      <div class="pdm-hd">
        <div class="pdm-eye"><span class="k">${esc(label)} · for ${esc(room)}</span>${S.detailFor ? `<button class="link" data-act="sel-need" data-id="${S.detailFor}">See all ${esc(label.toLowerCase())}</button>` : ''}</div>
        <span class="brand">${esc(p.brand)}</span>
        <h3>${esc(p.name)}</h3>
        <div class="pdm-match"><span class="tag ${tag[0]}" title="${tag[2]}">${tag[1]}</span></div>
        <button type="button" class="pdm-x" data-act="close-detail" aria-label="Close">×</button>
      </div>
      <div class="pdm-bd">
        <div class="pdm-sec pdm-buy">
          <div class="pd-price"><b class="num">${money(o0.price)}</b><span>/ ${perUnit(p)}</span>${!single && isPick ? `<span class="pd-tot"><b class="num">${money(bb.total)}</b> for ${fitT.length} ${fitT.length === 1 ? 'room' : 'rooms'}</span>` : ''}</div>
          <div class="pd-meas">${measHtml(single ? [n0] : tgt, p)}</div>
        </div>
        <div class="pdm-sec"><span class="k">Why it ${p.mood ? 'fits' : 'may not fit'} this job</span><ul class="whys">${whys.map(w => Array.isArray(w) ? `<li class="no">${w[1]}</li>` : `<li>${w}</li>`).join('')}</ul></div>
        <div class="pdm-sec"><span class="k">Buy from</span>
          <div class="pdm-sups" role="radiogroup" aria-label="Store">${offs.map(o => {
            const sp = SUPPLIERS[o.sup], on = o.sup === o0.sup, ok = o.stock >= buy(p, single ? n0.qty : q, o).n;
            const st = pickOn() ? (ok ? `${o.stock} in stock` : `${o.stock ? `Only ${o.stock}` : 'None'} in store`) : `Arrives ${wmd(o.ship)}`;
            const cells = `<b>${esc(sp.name)}</b><span class="num"><b>${money(o.price)}</b> / ${perUnit(p)}</span><span class="st">${st}</span>`;
            return offs.length > 1 ? `<button type="button" class="pdm-sup${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="pd-sup" data-sup="${o.sup}"><span class="rd"></span>${cells}</button>`
              : `<div class="pdm-sup one">${cells}</div>`;
          }).join('')}</div>
          <div class="pdm-how"><span class="k">${both ? `How it gets there · for everything from ${esc(s0.name)}` : shipOn() ? `Delivery from ${esc(s0.name)}` : `${o0.stock >= need0 ? 'In store at' : 'Deliver to store:'} ${esc(s0.name)}`}</span>
            ${ful('delivery', !pickup, `<b>Delivery</b> · arrives ${wmd(o0.ship)} to ${esc(shortAddr(S.src.addr))}`)}
            ${ful('pickup', pickup, o0.stock >= need0 ? `<b>In store</b> at ${esc(s0.name)} ${esc(s0.store)} · today · ${o0.stock} in stock · ${s0.mi} mi` : `<b>Deliver to store</b> · ${esc(s0.name)} ${esc(s0.store)} · arrives ${wmd(o0.ship)} · ${o0.stock ? `only ${o0.stock}` : 'none'} in stock now · ${s0.mi} mi`)}</div></div>
        <div class="pdm-sec"><span class="k">If this item is out of stock</span>${subLineHtml(single ? [n0] : tgt, '', p.sku)}</div>
        <div class="pdm-sec"><span class="k">Details</span><dl class="specs">
          <dt>SKU</dt><dd>${esc(p.sku)}</dd><dt>Sold by</dt><dd>${esc(p.unit === 'SF' && p.pack > 1 ? `${p.packName} of ${p.pack} SF` : perUnit(p))}</dd>${p.size ? `<dt>Width</dt><dd>${p.size}″</dd>` : ''}
          ${/,|\(/.test(p.name) ? `<dt>Finish</dt><dd><span class="dot" style="background:${p.color};border:1px solid var(--stroke);width:12px;height:12px;vertical-align:-2px"></span> ${esc(p.name.split(/,|\(/).pop().replace(/\)\s*$/, '').trim())}</dd>` : ''}</dl></div>
      </div>
      <div class="pdm-ft">${ft}</div>
    </div>
    ${at >= 0 && L.length > 1 ? `<div class="pdm-pager"><button type="button" data-act="pd-step" data-d="-1" ${at === 0 ? 'disabled' : ''} aria-label="Previous product">‹</button><span>${at + 1} of ${L.length} ${esc(label.toLowerCase())}</span><button type="button" data-act="pd-step" data-d="1" ${at === L.length - 1 ? 'disabled' : ''} aria-label="Next product">›</button></div>` : ''}
  </div></div>`;
}
/* The modal lives on the page's body, over everything, and is redrawn with the
   work area. Its right column keeps its scroll while the same product is open. */
function renderDetail(needs){
  let root = document.getElementById('pdmRoot');
  if(!root){ root = document.createElement('div'); root.id = 'pdmRoot'; document.body.appendChild(root); }
  const was = root.dataset.sku || '', bd = root.querySelector('.pdm-bd'), keep = bd ? bd.scrollTop : 0;
  const on = S.screen === 'shop' && S.detail && CATALOG[S.detail];
  root.innerHTML = on ? detailHtml(needs || (S.detailFor ? [need(S.detailFor)] : selNeeds())) : '';
  root.dataset.sku = on ? S.detail : '';
  if(!on) return;
  if(was){ const wr = root.querySelector('.pdm-wrap'); if(wr) wr.classList.add('still'); }   // already open: no fade-in again
  if(was === S.detail){ const b2 = root.querySelector('.pdm-bd'); if(b2) b2.scrollTop = keep; }
  else { const d = root.querySelector('.pdm'); if(d) d.focus({preventScroll: true}); }
}

/* floor plan drawing, used on the reference board */
// placed: room id → SKUs chosen there (small photos along the room's bottom edge)
function planSvg(highlight, placed, need){   // need: {room: count of tasks without a product}, when the list is filtered to Needs product
  const k = 9, pad = 6, W = 33 * k + pad * 2, H = 34 * k + pad * 2;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Floor plan">${ROOMS.map(r => {
    const on = highlight.includes(r.id), x = pad + r.x * k, y = pad + r.y * k, w = r.w * k, h = r.h * k;
    const ps = (placed && placed[r.id]) || [], t = 16, ty = y + h - t - 3;   // along the bottom, clear of the name
    const k0 = need ? need[r.id] || 0 : 0, pick = need && S.planRoom === r.id;
    return `<g class="pl-rm${need ? ' pl-todo' : ''}${need && !k0 ? ' pl-none' : ''}${k0 ? ' pl-miss' : ''}" data-room="${r.id}"${need ? ` data-act="plan-room" data-room="${r.id}" role="button" aria-label="${esc(r.name)}: ${k0} ${k0 === 1 ? 'task needs' : 'tasks need'} a product"` : ''}><rect class="pl-bg" x="${x}" y="${y}" width="${w}" height="${h}" fill="${need ? (pick ? '#FDFF86' : k0 ? '#FDF1EE' : '#FFFFFF') : on ? '#FDFF86' : '#FFFFFF'}" stroke="#1A1A1A" stroke-width="${(need ? pick : on) ? 2.2 : 1.2}"/>
      ${k0 ? `<g class="pl-x" aria-hidden="true"><rect x="${x + 1.5}" y="${y + 1.5}" width="${w - 3}" height="${h - 3}" fill="none" stroke="#E84E2F" stroke-width="1.4"/><path d="M${x + 1.5} ${y + 1.5}L${x + w - 1.5} ${y + h - 1.5}M${x + w - 1.5} ${y + 1.5}L${x + 1.5} ${y + h - 1.5}" stroke="#E84E2F" stroke-width="1.2" stroke-opacity=".45"/></g>` : ''}
      ${k0 ? `<g class="pl-need"><rect x="${x + w - 25}" y="${y + 4}" width="21" height="16" fill="#E84E2F"/><text x="${x + w - 14.5}" y="${y + 15.5}" text-anchor="middle" font-family="Space Mono, monospace" font-size="9.5" font-weight="700" fill="#FFFFFF">${k0}</text></g>` : ''}
      ${ps.slice(0, 3).map((sku, i) => `<g class="pl-pk"><rect x="${x + 3 + i * (t + 2)}" y="${ty}" width="${t}" height="${t}" fill="#fff" stroke="#CFC6B0"/><image href="${ART.product(CATALOG[sku])}" x="${x + 4 + i * (t + 2)}" y="${ty + 1}" width="${t - 2}" height="${t - 2}" preserveAspectRatio="xMidYMid slice"><title>${esc(CATALOG[sku].name)}</title></image></g>`).join('')}
      <text x="${x + w / 2}" y="${y + h / 2 - 3}" text-anchor="middle" font-family="Hanken Grotesk, sans-serif" font-size="10.5" font-weight="${on ? 700 : 500}" fill="#1A1A1A">${esc(r.name)}</text>
      <text x="${x + w / 2}" y="${y + h / 2 + 11}" text-anchor="middle" font-family="Space Mono, monospace" font-size="8.5" fill="#5C5750">${r.w}′ × ${r.h}′</text></g>`;
  }).join('')}</svg>`;
}
/* The reference board: photos, floor plan, mood board and notes, any mix open at
   once. Stacked beside the shelf, dragged wider so they sit side by side, or full
   view with the product you're judging held up next to them. */
const REF_ORDER = ['media', 'plan', 'notes'];   // Demo: no Mood board pane
const REF_LABEL = {media: 'Media', mood: 'Mood board', plan: 'Models', notes: 'Notes', product: 'Holding up'};
/* Media and Floorplan are full tabs in the top bar (as in KaiWeb). Beside the
   shelf they open as references, so several can sit together. */
const TAB_REF = {media: 'media', floorplan: 'plan'};
const besName = p => PAGES[p] || REF_LABEL[TAB_REF[p]] || p;
// The Media / Floorplan tab is showing: that one reference, full page.
const tabRefOn = () => S.screen === 'shop' && !!S.tabRef && S.ref.full && !S.ref.page && S.ref.open.length === 1 && S.ref.open[0] === TAB_REF[S.tabRef];
const tabPageOn = () => S.screen === 'shop' && S.tabRef === 'scope' && S.ref.full && S.ref.page === 'scope' && !S.pair;   // the Scope tab on its own
/* Pages side by side always sit in this order, left to right: the scope you're
   editing, the shelf, then the documents, the facts and the references. */
const PANE_ORDER = ['scope', 'shop', 'documents', 'overview', 'media', 'floorplan'];
const REF_TAB = {media: 'media', plan: 'floorplan'};
const sortPanes = a => [...new Set(a)].sort((x, y) => PANE_ORDER.indexOf(x) - PANE_ORDER.indexOf(y));
// What's showing, as tabs: one page, or two side by side.
function curPanes(){
  if(S.pair && S.screen === 'shop') return S.pair.slice();
  const main = barMain(); if(!main) return [];
  if(main !== 'shop') return [main];
  const b = S.ref.page || REF_TAB[S.ref.open[0]];
  return b ? sortPanes(['shop', b]) : ['shop'];
}
// Show one page, or two side by side in pane order.
function setPanes(list){
  const ps = sortPanes(list).slice(0, 2), here = S.screen === 'shop';
  S.pair = null; S.tabRef = null; S.ref.full = false; S.ref.open = []; S.ref.page = null; S.detail = null;
  const toShop = () => here ? render() : go('shop');
  if(ps.length === 1){
    const p = ps[0];
    if(p === 'shop') return toShop();
    if(TAB_REF[p]){ S.ref.open = [TAB_REF[p]]; S.ref.full = true; S.tabRef = p; return toShop(); }
    if(p === 'scope'){ S.ref.page = 'scope'; S.ref.full = true; S.tabRef = 'scope'; return toShop(); }   // Shop MVP's own scope, on the same tasks as the panel
    S.kwPage = p; return go('kw');
  }
  if(ps.includes('shop')){
    const o = ps.find(x => x !== 'shop');
    S.ref.side = PANE_ORDER.indexOf(o) < PANE_ORDER.indexOf('shop') ? 'left' : 'right';
    if(TAB_REF[o]) S.ref.open = [TAB_REF[o]]; else S.ref.page = o;
    return toShop();
  }
  S.pair = ps; S.ref.full = true; toShop();
}
// The page in the main (left) pane: the shelf, a full-page Media / Floorplan, or a KaiWeb page.
const barMain = () => S.screen === 'kw' ? S.kwPage : tabRefOn() || tabPageOn() ? S.tabRef : S.screen === 'shop' ? 'shop' : null;
function besideTab(p){ setPanes(['shop', p]); }   // ⌘-click or drag a tab onto the shelf
// One side panel at a time: opening a reference replaces whatever was there.
function refAdd(tab){
  S.ref.page = null; S.ref.open = [tab]; S.ref.flash = tab; S.ref.side = 'right';   // references sit right of the shelf
}
function photoList(needs){
  return [...new Set(needs.map(n => n.room))].flatMap(r => PHOTOS[r].map((p, i) => ({k: r + ':' + i, r, i, p})));
}
/* Media: the site photos in one viewer. (Demo: no mood board.) */
function secMedia(needs){ return secMediaPhotos(needs); }
function secMediaPhotos(){ return mvGallery(); }   // demo: the gallery from the KaiWeb prototype (built below, with Models)
/* Mood board: the job's look as inspiration cards, each tied to the tasks it guides.
   Chips say where things stand, never "off mood" (too advanced for now):
     ■ has a product   ▨ still needs one   — and, when one product is in focus,
     ■ uses it   ▨ it fits, not added   ☒ it won't fit there. */
const MOOD_CATS = {Walls: ['paint'], 'Trim & doors': ['door'], Floors: ['floor'], Cabinets: ['cabinet', 'vanity'], Counters: ['counter'], Tile: ['tile', 'shower'], Metals: ['hardware', 'lighting', 'ceilingfan']};
function secMoodBoard(){
  const one = S.sel.kind === 'need' ? need(S.sel.id) : null, fp = one && one.pick && CATALOG[one.pick];
  const fk = one ? MOOD.swatches.find(sw => (MOOD_CATS[sw.k] || []).includes(one.cat)) : null;
  const ic = st => `<i class="mb-ic ${st}" aria-hidden="true"></i>`;
  const cards = MOOD.swatches.slice().sort((a, b) => (b === fk) - (a === fk)).map(sw => {   // the look for the task in focus leads
    const cats = MOOD_CATS[sw.k] || [], ts = firstPerTask(NEEDS.filter(n => cats.includes(n.cat))); if(!ts.length) return '';
    const focus = fk === sw, dim = fk && !focus;
    const chips = ts.map(t => {
      const rel = focus && fp && t.cat === fp.cat;   // judged against the product in focus only within its own type
      const st = rel ? (hasSku(t, fp.sku) ? 'on' : fitsNeed(fp, t) ? 'can' : 'no') : (optsOf(t).every(o => o.pick) ? 'on' : 'can');
      const tip = rel ? (st === 'on' ? `Uses ${shortName(fp)}` : st === 'can' ? `${shortName(fp)} fits here` : `${shortName(fp)} won’t fit here`) : (st === 'on' ? 'Has a product' : 'Still needs a product');
      return `<button type="button" class="mb-chip ${st}" data-act="sel-need" data-id="${t.id}" title="${esc(taskLabel(t))} · ${esc(tip)}">${esc(ROOM[t.room].name)}${ic(st)}</button>`; }).join('');
    const rooms = new Set(ts.map(t => t.room)).size, ps = [...new Set(ts.map(t => t.pick).filter(Boolean))].map(k => CATALOG[k]), match = ps.filter(p => p.mood);
    const tag = focus && fp ? (fp.mood ? `<span class="mb-match">${shortName(fp)} matches</span>` : '')
      : match.length ? `<span class="mb-sub">${match.length} ${match.length === 1 ? 'pick matches' : 'picks match'}</span>` : '';
    return `<article class="mb-card${focus ? ' focus' : ''}${dim ? ' dim' : ''}" data-cats="${cats.join(' ')}">
      <div class="mb-im"><img src="${ART.swatch(sw)}" alt=""><span class="mb-k">${esc(sw.k)}</span></div>
      <div class="mb-tx"><b>${esc(sw.v)}</b>
        ${dim ? `<span class="mb-sum">${esc(cats.map(c => CAT_INFO[c].label).join(' · '))} · ${rooms} ${rooms === 1 ? 'room' : 'rooms'}</span>` : `<div class="mb-chips">${chips}</div>`}
        ${dim ? '' : tag}</div></article>`;
  }).join('');
  return `<div class="mb"><p class="mb-hd"><b>Mood board · ${esc(MOOD.name)}</b> from ${esc(MOOD.source)}</p>
    <div class="mb-grid">${cards}</div>
    <ul class="mb-rules">${MOOD.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>`;
}
function secPhotos(needs){
  const L = photoList(needs), cur = L.find(x => x.k === S.ref.ph) || L[0], multi = new Set(L.map(x => x.r)).size > 1;
  return `<div class="bp-view"><img src="${ART.photo(ROOM[cur.r].scene, cur.i)}" alt="${esc(cur.p[0])}"></div>
    <div class="bp-cap"><b>${multi ? `${esc(ROOM[cur.r].name)} · ` : ''}${esc(cur.p[0])}</b><span>${esc(cur.p[1])} · ${TEAM[cur.p[2]].name}</span></div>
    <div class="bp-ths">${L.map(x => `<button type="button" class="${x === cur ? 'on' : ''}" data-act="ref-photo" data-k="${x.k}" title="${esc(x.p[0])}"><img src="${ART.photo(ROOM[x.r].scene, x.i)}" alt="">${multi ? `<span>${esc(ROOM[x.r].name)}</span>` : ''}</button>`).join('')}</div>`;
}
function secPlan(needs){
  const n0 = needs[0], rooms = [...new Set(needs.map(n => n.room))];
  const rows = needs.map(n => {
    const p = n.pick && CATALOG[n.pick], b = p && buy(p, n.qty);
    return `<div><span>${esc(whereOf(n))} — ${esc(n.src)}</span><b>${qtyText(n.cat, n.qty)}</b></div>${p && b.sub ? `<div><span>${esc(p.name.split(',')[0])}: ${p.pack} ${p.unit} per ${p.packName}</span><b>${b.label} · ${b.sub}</b></div>` : ''}`;
  }).join('');
  const placed = {};
  needs.forEach(n => [n.pick, ...(n.more || []).map(x => x.pick)].filter(sku => sku && CATALOG[sku]).forEach(sku => { (placed[n.room] = placed[n.room] || []).includes(sku) || placed[n.room].push(sku); }));
  /* Beside the shelf (or filtered to Needs product): each room shows how many tasks still
     need one; click a room for its list (click again for every room). Each task opens its
     shelf. The full Floorplan tab keeps the placed products. */
  if(S.filter === 'todo' || !tabRefOn()){
    const todo = firstPerTask(NEEDS.filter(n => !n.pick && !isGC(n))), cnt = {}; todo.forEach(n => { cnt[n.room] = (cnt[n.room] || 0) + 1; });
    const rs = S.planRoom ? ROOMS.filter(r => r.id === S.planRoom) : ROOMS.filter(r => cnt[r.id]);
    const list = rs.map(r => { const ts = todo.filter(n => n.room === r.id);
      return `<div class="pt-room"><div class="pt-rh"><b>${esc(r.name)}</b><span>${ts.length ? `${ts.length} ${ts.length === 1 ? 'task needs' : 'tasks need'} a product` : 'Every task has a product'}</span></div>
        ${ts.map(n => `<button type="button" class="pt-t" data-act="sel-need" data-id="${n.id}"><span><b>${esc(taskLabel(n))}</b><span>${esc(n.opt || CAT_INFO[n.cat].label)} · ${qtyText(n.cat, n.qty)}</span></span><span class="pt-go">Shop →</span></button>`).join('')}</div>`; }).join('');
    return `<div class="plan">${planSvg(S.planRoom ? [S.planRoom] : [], null, cnt)}<span class="plan-hint">${S.planRoom ? '<button type="button" class="link" data-act="plan-room" data-room="">Show every room</button>' : 'Click a room to see what it still needs'}</span></div>
      <div class="pt-list"><div class="pt-hd"><b>Needs product</b><span>${todo.length} ${todo.length === 1 ? 'task' : 'tasks'} · ${Object.keys(cnt).length} rooms</span></div>${list || '<p class="sub">Every task has a product.</p>'}</div>`;
  }
  return `<div class="plan">${planSvg(rooms, placed)}<span class="plan-hint">Drag a product onto a room to add it there</span></div>
    <div class="math">${rows}<div><span>To cover, waste included</span><b>${qtyText(n0.cat, needs.reduce((a, n) => a + n.qty, 0))}</b></div></div>
    <p class="sub">Measured by ${TEAM.TO.name} on the scope walk · Mar 2. Plan quantities, plus waste, turned into what you actually buy.</p>`;
}
function secMood(){
  return `<div class="bm-photo"><img src="${ART.mood()}" alt="Mood board"></div><p class="sub">${esc(MOOD.name)} · ${esc(MOOD.source)}</p>`;
}
function secNotes(needs){
  const ns = notesFor(needs);
  return `<div class="thread">${ns.length ? ns.map(x => `<div class="msg"><span class="av sm" style="background:${TEAM[x.who].tone}">${x.who}</span><div class="b"><small><b>${TEAM[x.who].name}</b> · ${esc(x.when)}${S.sel.kind === 'type' ? ` · ${esc(ROOM[x.n.room].name)}` : S.sel.kind === 'room' ? ` · ${esc(x.n.task)}` : ''}</small>${esc(x.text)}</div></div>`).join('') : '<p class="sub">No notes yet. Everyone on the job sees what you write here.</p>'}</div>
    ${stackSel() ? '<p class="sub">To add a note, open the item it’s about.</p>' : `<form class="compose" data-form="note"><input name="t" placeholder="Write a note — @ to mention someone" autocomplete="off"><button class="btn ink sm" type="submit">Post</button></form>`}`;
}
// The products worth holding up against the room: your pick, its substitutes, the best matches.
function boardProducts(needs){
  const out = [], n0 = needs[0], single = S.sel.kind === 'need';
  const add = (sku, tag) => { if(sku && CATALOG[sku] && !out.some(x => x.sku === sku)) out.push({sku, tag}); };
  needs.forEach(n => add(n.pick, single ? 'Picked' : `Picked · ${whereOf(n)}`));
  needs.forEach(n => n.backups.forEach((s, i) => add(s, `Substitute ${i + 1}`)));
  if(out.length < 3) shelfProducts(needs).filter(p => p.mood && needs.some(n => fitsNeed(p, n))).forEach(p => { if(out.length < 4) add(p.sku, 'Best match'); });
  return out;
}
function secProduct(needs){
  const L = boardProducts(needs), cur = L.find(x => x.sku === S.ref.prod) || L[0];
  if(!cur) return '<p class="sub">Nothing to hold up yet. Add a product or choose a substitute, and it shows up here.</p>';
  const p = CATALOG[cur.sku], single = S.sel.kind === 'need', n0 = needs[0];
  const q = needs.reduce((a, n) => a + n.qty, 0), o = single ? offerOf(n0, p) : p.offers[0], b = buy(p, q, o), av = avail(p, q, o);
  const tgt = single ? needs : inclNeeds(), k = tgt.filter(n => fitsNeed(p, n)).length;
  const isPick = k > 0 && tgt.filter(n => fitsNeed(p, n)).every(n => n.pick === p.sku);
  return `<div class="bq-ths">${L.map(x => `<button type="button" class="${x === cur ? 'on' : ''}" data-act="ref-prod" data-sku="${x.sku}" title="${esc(CATALOG[x.sku].name)}"><img src="${ART.product(CATALOG[x.sku])}" alt=""><span>${esc(x.tag)}</span></button>`).join('')}</div>
    <div class="bq-view"><img src="${ART.product(p)}" alt="${esc(p.name)}"></div>
    <div class="bq-tx"><span class="brand">${esc(p.brand)} · ${supLogo(o.sup)}</span><b>${esc(p.name)}</b>
      <span class="price"><b class="num">${money(o.price)}</b> / ${perUnit(p)} · buy <strong>${b.label}</strong> · <strong class="num">${money(b.total)}</strong></span>
      <span class="fit">${p.mood && (single ? fitsNeed(p, n0) : needs.some(n => fitsNeed(p, n))) ? '<span class="tag ok">High match</span>' : '<span class="tag warn">Lower match</span>'}${single && n0.fit ? (fitsNeed(p, n0) ? `<span class="tag ok">Fits ${n0.fit}″ opening</span>` : `<span class="tag err">${p.size}″ — opening is ${n0.fit}″</span>`) : ''}</span>
      <span class="avail"><span class="dot ${av.cls}"></span><span>${av.html}</span></span>
      <span class="acts">${isPick ? '<span class="tag ok">✓ On the list</span>' : `<button type="button" class="btn pri sm" data-act="choose" data-sku="${p.sku}" ${k ? '' : 'disabled'}>${single ? 'Choose' : `Choose for ${k} ${k === 1 ? 'room' : 'rooms'}`}</button>`}<button type="button" class="btn ghost sm" data-act="detail" data-sku="${p.sku}">Details</button></span></div>`;
}
function boardHtml(needs){
  if(S.pair) return pairHtml(needs);
  if(S.ref.page) return pageBoardHtml(needs);
  const open = S.ref.open; if(!open.length) return '';
  const n0 = needs[0], single = S.sel.kind === 'need', rooms = [...new Set(needs.map(n => n.room))];
  const meta = {media: `${photoList(needs).length} photos`, plan: rooms.length > 1 ? `${rooms.length} rooms` : esc(ROOM[n0.room].name), mood: esc(MOOD.name), notes: notesFor(needs).length, product: single ? esc(n0.task) : esc(CAT_INFO[n0.cat].label)};
  const body = {media: secMedia, mood: secMoodBoard, plan: () => secModels(), notes: secNotes, product: secProduct};   // Option C: Floorplan is now Models
  const sec = (t, span) => `<section class="bsec bsec-${t}${S.ref.flash === t ? ' flash' : ''}" data-sec="${t}"${span ? ` style="grid-column:span ${span}"` : ''}><header><b>${REF_LABEL[t]}</b><em>${meta[t]}</em></header><div class="bsec-bd">${body[t](needs)}</div></section>`;
  /* A pane is titled with its tab's name, as plain text; the checkboxes in the
     bar open and close it, and so does the × beside Full view. */
  const r0 = open[0], solo = tabRefOn(), nNotes = notesFor(needs).length;
  const sub = r0 === 'notes' ? `${nNotes} ${nNotes === 1 ? 'note' : 'notes'}` : meta[r0];
  /* beside the shelf, the title switches what the pane shows: Media, Floorplan or Notes */
  const ttl = paneTitle(solo || S.ref.full);   // demo: one title menu (see paneTitle)
  const mh = r0 === 'media' ? mvHead() : null;   // demo: Media's bar lives in this header
  const hd = `${ttl}${mh ? mh[0] : sub ? `<span class="pane-m">${sub}</span>` : ''}<span class="sp"></span>${mh ? mh[1] : ''}${S.ref.full ? (solo ? '' : '<button type="button" class="btn" data-act="ref-full">← Back to products</button>') : (mh ? '<button type="button" class="lnk lnk-ico" data-act="ref-full" title="Full view" aria-label="Full view">⤢</button>' : '<button type="button" class="lnk" data-act="ref-full">⤢ Full view</button>')}${solo ? '' : '<button type="button" class="x" data-act="ref-close" aria-label="Close" title="Close">×</button>'}`;
  const plain = t => `<section class="bsec bsec-solo bsec-${t}${S.ref.flash === t ? ' flash' : ''}" data-sec="${t}"><div class="bsec-bd">${body[t](needs)}</div></section>`;
  return `<aside class="board${S.ref.full ? ' full' : ''}" aria-label="${REF_LABEL[r0]}">${S.ref.full ? '' : '<div class="board-grip" data-grip title="Drag to make it wider or narrower"></div>'}
    <div class="board-hd">${hd}</div>
    <div class="board-bd">${S.ref.full ? fullBody() : open.map(plain).join('')}</div></aside>`;
  // Full view: the product you're judging gets a full-height column on the right; the
  // references fill the rest in as many columns as fit, the last one widening to close any gap.
  function fullBody(){
    const prod = S.sel.kind !== 'room';   // a room view has no single product to hold up
    const W = ($('#work').clientWidth || 1100) - 56, P = prod ? Math.round(Math.max(300, Math.min(420, W * .3))) : 0, R = W - P - (prod ? 14 : 0);
    const cols = Math.max(1, Math.min(open.length, Math.floor((R + 14) / (270 + 14)))), rows = Math.ceil(open.length / cols), span = cols * rows - open.length + 1;
    return `<div class="board-refs" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${open.map((t, i) => sec(t, i === open.length - 1 && span > 1 ? span : 0)).join('')}</div>
      ${prod ? `<div class="board-prod" style="width:${P}px">${sec('product')}</div>` : ''}`;
  }
}
/* ── Overview, Scope, Media, Floorplan, Documents: the real KaiWeb pages ─
   Framed once (KaiWeb in its embedded mode, without its own bars) and kept
   loaded, so switching tabs is instant after the first time. */
function showKw(page){
  const f = $('#kwFrame'), ld = $('#kwLoading');
  if(!f.getAttribute('src')){
    // KaiWeb keeps its demo in this browser. With none saved yet, start it on this job in progress rather than an empty draft.
    try { if(!localStorage.getItem('kai_comp_state')) localStorage.setItem('kai_comp_state', JSON.stringify({role: 'manager', projectStage: 'published', viewStage: 'published', scopeSeed: 'full', workTrack: 'labor'})); } catch(e){}
    f.src = '../index.html?embed=1&nopanel=1&tab=' + encodeURIComponent(page);   // nopanel: KaiWeb hides its own task list; Merged has one
    f.addEventListener('load', () => { kwNoPanel(); setTimeout(() => { if(ld) ld.hidden = true; }, 900); }, {once: true});
  } else {
    try { f.contentWindow.postMessage({type: 'kw-embed-tab', page}, '*'); } catch(e){}
  }
  kwNoPanel();
}
setInterval(() => { if(S.screen === 'kw') kwNoPanel(); }, 400);
// Same site, so Shop MVP can reach into the frame (and the page frame inside it) and hide KaiWeb's own scope panel.
function kwNoPanel(){
  try {
    const od = $('#kwFrame').contentDocument, inner = od && od.querySelector('#iframe');
    if(inner && !inner.dataset.mvp){ inner.dataset.mvp = '1'; inner.addEventListener('load', kwNoPanel); }
    const d = inner && inner.contentDocument;
    if(d && d.head && !d.getElementById('mvp-no-panel')){
      const st = d.createElement('style'); st.id = 'mvp-no-panel';
      st.textContent = '.body > .sidebar, .body > #handle, #pgEdge { display: none !important; }';   // the panel, its drag handle and its open/close edge
      d.head.appendChild(st);
    }
  } catch(e){}
}

/* Two pages side by side without the shelf, each as it shows beside the shelf. */
function pairHtml(needs){
  const n0 = needs[0], rooms = [...new Set(needs.map(n => n.room))];
  const meta = {media: `${photoList(needs).length} photos`, plan: rooms.length > 1 ? `${rooms.length} rooms` : esc(ROOM[n0.room].name)};
  const pane = id => {
    if(TAB_REF[id]){ const r = TAB_REF[id], body = r === 'media' ? secMedia(needs) : secModels();
      return `<section class="bsec bsec-${r}" data-sec="${r}"><div class="pane-hd"><h2 class="pane-t">${REF_LABEL[r]}</h2>${r === 'media' ? (h => `${h[0]}<span class="sp"></span>${h[1]}`)(mvHead()) : `<span class="pane-m">${meta[r]}</span>`}</div><div class="bsec-bd">${body}</div></section>`; }
    const body = id === 'scope' ? pgScope(needs) : id === 'documents' ? pgDocs() : pgOverview();
    return `<section class="bsec bsec-pg"><div class="pane-hd"><h2 class="pane-t">${PAGES[id]}</h2></div><div class="board-pg pg-${id}">${body}</div></section>`;
  };
  return `<aside class="board full pair" aria-label="${S.pair.map(besName).join(' and ')}, side by side">
    <div class="pair-bd">${S.pair.map(pane).join('')}</div></aside>`;
}
/* ── A page beside the shelf ──────────────────────────────────────────
   The board on the right can hold references (photos, plan, mood board,
   notes — several at once) or one page from the top bar. Pages come in
   two familiar ways: "Side by side ▾" after the reference buttons, or
   dragging a top-bar tab onto the page, where the right half shades to
   say "drop here". Each page here is a light version: enough to work
   from while shopping. */
const PAGES = {scope: 'Scope', documents: 'Documents', overview: 'Overview'};
function besideOpen(p){ S.ref.page = p; S.ref.open = []; S.detail = null; S.ref.side = PANE_ORDER.indexOf(p) < PANE_ORDER.indexOf('shop') ? 'left' : 'right'; renderWork(); }   // a page replaces the references
function besideClose(){ S.ref.page = null; S.ref.full = false; renderWork(); }
/* Demo: the pane title is a menu. Media's views sit under it (Property, Mood board);
   Models, Scope and Notes switch the pane. In full view only Media's views are listed. */
const paneCur = () => S.ref.page === 'scope' || S.ref.page === 'documents' ? S.ref.page : S.ref.open[0] === 'media' ? (MV.src === 'mood' ? 'mood' : 'photos') : S.ref.open[0] === 'plan' ? (MD.view === 'rooms' ? 'rooms' : 'floorplan') : S.ref.open[0];
const PANE_NAME = {photos: 'Property', mood: 'Mood board', floorplan: 'Floorplan', rooms: 'Rooms', scope: 'Scope', documents: 'Documents', notes: 'Notes'};
const PANE_KIDS = {media: ['photos', 'mood'], plan: ['floorplan', 'rooms']};   // demo: each tab's views
function paneTitle(full){
  const cur = paneCur(), grp = Object.keys(PANE_KIDS).find(g => PANE_KIDS[g].includes(cur));
  const it = k => `<button type="button" role="menuitemradio" aria-checked="${k === cur}" class="${k === cur ? 'on' : ''} sub" data-act="ref-go" data-to="${k}"><span class="ck">${k === cur ? '✓' : ''}</span>${PANE_NAME[k]}</button>`;
  const top = (g, label) => { const kids = PANE_KIDS[g], on = kids ? grp === g : cur === g;
    return `<button type="button" role="menuitemradio" aria-checked="${on}" class="${on ? 'on' : ''}" data-act="ref-go" data-to="${kids ? (on ? cur : kids[0]) : g}"><span class="ck">${!kids && on ? '✓' : ''}</span>${label}</button>${kids ? kids.map(it).join('') : ''}`; };
  if(full && !grp) return `<h2 class="pane-t">${PANE_NAME[cur] || REF_LABEL[cur] || ''}</h2>`;
  const items = full ? PANE_KIDS[grp].map(it).join('') : top('scope', 'Scope') + top('media', 'Media') + top('plan', 'Models') + top('documents', 'Documents');   // the top bar's order; Notes isn't a tab
  return `<div class="pane-sw${REF_SW ? ' open' : ''}"><button type="button" class="pane-t pane-sw-b" data-act="ref-sw" aria-haspopup="menu" aria-expanded="${REF_SW}">${PANE_NAME[cur] || REF_LABEL[cur]}<svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M3 4.5l3 3 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    ${REF_SW ? `<div class="pane-sw-m" role="menu">${items}</div>` : ''}</div>`;
}
function pageBoardHtml(needs){
  const p = S.ref.page, nm = PAGES[p];
  const solo = tabPageOn();
  const body = solo || p === 'scope' ? scopePageHtml(needs) :   // demo: Scope looks the same as a tab or beside Shop
    p === 'documents' ? pgDocs() : pgOverview();
  const hd = `${solo || (p !== 'scope' && p !== 'documents') ? `<h2 class="pane-t">${nm}</h2>` : paneTitle(S.ref.full)}${solo ? `<span class="pane-m">Scope V3 · approved · ${esc(JOB.stage)}</span>` : ''}
    <span class="sp"></span>${solo ? '' : (S.ref.full ? '<button type="button" class="btn" data-act="ref-full">← Back to products</button>' : '<button type="button" class="lnk" data-act="ref-full">⤢ Full view</button>') + '<button type="button" class="x" data-act="pg-close" aria-label="Close" title="Close">×</button>'}`;
  return `<aside class="board is-page${S.ref.full ? ' full' : ''}" aria-label="${nm}, beside the shelf">${S.ref.full ? '' : '<div class="board-grip" data-grip title="Drag to make it wider or narrower"></div>'}
    <div class="board-hd">${hd}</div><div class="board-pg pg-${p}">${body}</div></aside>`;
}
/* Demo: the whole job on the Scope tab, laid out like the KaiWeb prototype's Scope tab: title and total,
   scope notes, then each room as a table: task rows, their product and labor lines, and their notes. */
const KJ_FLAG = '<svg viewBox="-1.6 -1.6 25.2 29.2" aria-hidden="true"><path d="M0.5 0V26"></path><path d="M20.5 9.63135L0.5 17V1L20.5 9.63135Z"></path></svg>';
const KJ_TIE = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 1.5v5.2a1.3 1.3 0 0 0 1.3 1.3H9"></path><path d="M7.2 6.2 9 8l-1.8 1.8"></path></svg>';
const KJ_LGD = '<span class="files-lgd"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.5h2.4l1-1.6h5.2l1 1.6H14v8H2z"></path><circle cx="8" cy="8.4" r="2.2"></circle></svg><i>/</i><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5h7.5L13 5v8.5H3z"></path><path d="M5.2 6.6h5.6M5.2 9.2h5.6M5.2 11.8h3.4"></path></svg></span>';
const KJ_NOTES = () => [['SP', 'Owner wants every room photographed before and after, not just the ones with work. Added to the capture list.', 'Mar 9'], ...Object.values(ROOM_NOTES).flat()];
let KJ_NI = 0;
function kjJob(){
  /* demo: a contractor, department or product type picked in the left panel narrows this same page.
     A department or type shows only its products; a contractor shows its tasks whole, labor included. */
  const sl = S.sel, F = sl.kind === 'crew' ? {name: sl.crew, k: 'Contractor', keep: t => crew(t) === sl.crew, lo: t => t.crew === sl.crew}
    : sl.kind === 'dept' ? {name: sl.dept, k: 'Department', opts: t => optsOf(t).filter(o => DEPT[o.cat] === sl.dept)}
    : sl.kind === 'type' && CAT_INFO[sl.cat] ? {name: CAT_INFO[sl.cat].label, k: 'Product type', opts: t => optsOf(t).filter(o => o.cat === sl.cat)} : null;
  const pk = picksReady(), tAmt0 = t => (pk ? optsOf(t).reduce((a, o) => a + needTotal(o), 0) : 0) + (LABOR[t.id] || 0);   // products only once Kai has shopped
  const tAmt = t => F && F.opts ? (pk ? F.opts(t).reduce((a, o) => a + needTotal(o), 0) : 0) : tAmt0(t);
  const tasksOf = rid => firstPerTask(NEEDS.filter(n => n.room === rid && !n.of)).filter(t => !F || (F.keep ? F.keep(t) : F.opts(t).length));
  const loOf = rid => LABOR_ONLY.filter(t => t.room === rid && (!F || (F.lo && F.lo(t))));
  const total = ROOMS.reduce((a, r) => a + tasksOf(r.id).reduce((x, t) => x + tAmt(t), 0) + LO_SUM(loOf(r.id)), 0);
  const notes = KJ_NOTES(), ni = ((KJ_NI % notes.length) + notes.length) % notes.length, nt = notes[ni];
  const who = k => TEAM[k] ? TEAM[k].name : k;
  const line = (logo, mod, qty, rate, cost) => `<div class="pgd-tk-line"><span class="pgd-ln-nm">${logo}</span><span class="pgd-tk-mod">${mod || ''}</span><span></span><span></span><span class="pgd-tk-qty">${qty}</span><span class="pgd-tk-rate">${rate}</span><span class="pgd-tk-cost">${cost}</span></div>`;
  const lab = (qty, rate, cost) => line(`<span class="pgd-ln-flat"><span class="pgd-ty is-lab"><span class="pgd-lab-tie">${KJ_TIE}</span>Labor</span></span>`, '', qty, rate, cost);
  const prod = (o, withMatch) => { const p = CATALOG[o.pick], of = offerOf(o, p), b = buy(p, o.qty, of), sp = SUPPLIERS[of.sup];
    return line(`<span class="pgd-ln-nav" data-act="detail" data-sku="${p.sku}" data-id="${o.id}" title="See this product"><span class="pgd-ty"><span class="sup-sq">${sp.logo ? `<img src="${sp.logo}" alt="${esc(sp.name)}">` : esc(sp.mono || '')}</span></span>${esc(p.name)}</span>`, '', b.n, money(of.price), money(b.total)); };
  const row = (t, opts, pre) => { const gc = installerOf(t), over = isOver(t), os = opts || optsOf(t), lb = opts ? 0 : (LABOR[t.id] || 0), ph = mvItems().filter(x => x.n && tkOf(x.n) === tkOf(t)).length, ns = notesFor([t]);
    const st = TASK_ST[tkOf(t)] === 'In progress' ? 's-inprogress' : 's-ready', stt = TASK_ST[tkOf(t)] || 'Not started';
    const amt = opts ? os.reduce((a, o) => a + (pk ? needTotal(o) : 0), 0) : tAmt(t);
    const hasLines = (pk && os.flatMap(withMore).some(o => o.pick)) || lb || (ns.length && !opts);
    return `<div class="pgd-tk-rowwrap${hasLines ? '' : ' kj-nol'}"><div class="pgd-tk-row${over ? ' is-flagbar' : ''} is-open" data-act="sel-need" data-id="${t.id}">
      <span class="pgd-tk-name">${over ? `<span class="pgd-tk-flag" title="Over its allowance">${KJ_FLAG}</span>` : '<span class="pgd-tk-flagpad"></span>'}<span class="pgd-tk-status task-status is-iconly ${st}" title="${esc(stt)}"></span><span class="pgd-tk-nav">${pre ? `<span class="kj-pre">${esc(pre)} ›</span> ` : ''}${esc(t.task)}</span></span>
      <span class="pgd-tk-mod">${isGC(t) ? `<span class="pgd-modtag">Contractor supplied</span>` : ''}</span><span class="pgd-tk-gc${gc === 'Unassigned' ? ' is-none is-flagged' : ''}">${esc(gc)}</span>
      <span class="pgd-tk-files"><button type="button" class="pgd-tk-ct${ph ? '' : ' is-none'}" data-act="ed-media">${ph}</button><i>/</i><button type="button" class="pgd-tk-ct${ns.length ? '' : ' is-none'}">${ns.length}</button></span>
      <span class="pgd-tk-qty">—</span><span class="pgd-tk-rate">—</span><span class="pgd-tk-cost">${money(amt)}</span></div>
      <div class="pgd-tk-lines">${pk ? os.flatMap(withMore).filter(o => o.pick).map(o => prod(o, !opts)).join('') : ''}${lb ? lab(1, money(lb), money(lb)) : ''}
        ${ns.length && !opts ? `<div class="pgd-tk-notes">${ns.map(x => `<div class="pgd-tk-note is-internal"><span class="pgd-tk-note-by">${esc(who(x.who))}</span><span class="pgd-tk-note-when">${esc(x.when || '')}</span><span class="dw-note-vis-tag is-internal">Internal</span><span class="pgd-tk-note-txt">${esc(x.text)}</span></div>`).join('')}</div>` : ''}</div></div>`; };
  const loRow = t => `<div class="pgd-tk-rowwrap"><div class="pgd-tk-row is-open"><span class="pgd-tk-name"><span class="pgd-tk-flagpad"></span><span class="pgd-tk-status task-status is-iconly s-ready"></span><span class="pgd-tk-nav">${esc(t.task)}</span></span>
      <span class="pgd-tk-mod"><span class="pgd-modtag">Labor only</span></span><span class="pgd-tk-gc">${esc(t.crew)}</span><span class="pgd-tk-files"><button type="button" class="pgd-tk-ct is-none">0</button><i>/</i><button type="button" class="pgd-tk-ct is-none">0</button></span>
      <span class="pgd-tk-qty">—</span><span class="pgd-tk-rate">—</span><span class="pgd-tk-cost">${money(t.labor)}</span></div><div class="pgd-tk-lines">${lab(1, money(t.labor), money(t.labor))}</div></div>`;
  const head = `<div class="pgd-tk-head"><span>Task</span><span>Modifier</span><span>Contractor</span><span class="num">${KJ_LGD}</span><span class="num">Qty</span><span class="num">Unit price</span><span class="num">Amount</span></div>`;
  const grp = r => { const ts = tasksOf(r.id), lo = loOf(r.id); if(!ts.length && !lo.length) return '';
    const amt = ts.reduce((a, t) => a + tAmt(t), 0) + LO_SUM(lo), ph = mvItems().filter(x => x.r === r.id).length, nn = ts.reduce((a, t) => a + notesFor([t]).length, 0) + (ROOM_NOTES[r.id] || []).length;
    return `<div class="pgd-details-sec"><div class="pgd-sec-hd"><button type="button" class="pgd-scope-grp" data-act="sel-room" data-room="${r.id}"><span class="pgd-scope-grp-name">${esc(r.name)}</span><span class="pgd-scope-grp-go">›</span></button>
      <span class="pgd-scope-grp-meta">${ts.length + lo.length} tasks<span class="pgd-scope-dot">·</span><button type="button" class="pgd-scope-grp-notes" data-act="ed-media">${ph} photos</button><span class="pgd-scope-dot">·</span><button type="button" class="pgd-scope-grp-notes">${nn} notes</button><span class="pgd-scope-dot">·</span><b class="pgd-scope-grp-amt">${money(amt)}</b></span></div>
      <div class="pgd-tk-list">${head}${ts.map(t => row(t, F && F.opts ? F.opts(t) : undefined)).join('')}${lo.map(loRow).join('')}</div></div>`; };
  return `<div class="kj"><div class="pgd">
    <div class="pgd-hdr-box kj-hd">${F ? `<span class="kj-ttl"><span class="kj-k">${F.k} · ${esc(JOB.name)}</span><span class="pgd-title">${esc(F.name)}</span></span>` : `<span class="pgd-title">${esc(JOB.name)} Scope</span>`}<b class="kj-tot num">${money(total)}</b></div>
    ${F ? '' : `<div class="pgd-hdr-box sec-tasknotes pgd-groupnotes"><div class="pgd-sec-hd"><div class="pgd-details-title">Scope notes <span class="sec-mod-count is-static">${notes.length}</span></div>
      <div class="pgd-sec-hd-r"><div class="note-step"><button type="button" data-act="kj-note" data-d="-1" aria-label="Previous note"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M6.5 1.5 3 5l3.5 3.5"></path></svg></button><span>${ni + 1}<i>/</i>${notes.length}</span><button type="button" data-act="kj-note" data-d="1" aria-label="Next note"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3.5 1.5 7 5l-3.5 3.5"></path></svg></button></div></div></div>
      <div class="dw-note is-internal is-open"><div class="dw-note-meta"><span class="dw-note-who">${esc(who(nt[0]))}</span><span class="dw-note-when">${esc(nt[2])}</span></div><div class="dw-note-body">${esc(nt[1])}</div><div class="dw-note-src is-group"><span class="dw-note-vis-tag is-internal">Internal</span></div></div></div>`}
    ${ROOMS.map(grp).join('')}</div></div>`;
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-act="kj-note"]'); if(!t) return; e.stopPropagation(); KJ_NI += +t.dataset.d; renderWork(); });
/* The Scope tab: the task picked in the panel, or every task (a room's lit). */
function scopePageHtml(needs){
  if(S.sel.kind === 'room' && S.sel.room && S.sel.room !== 'all' && ROOM[S.sel.room]) return edGroupHtml(S.sel.room);   // demo: a room → its group page
  if(S.sel.kind !== 'need') return kjJob();   // demo: the whole job, like the KaiWeb prototype's Scope tab
  return edHtml(needs[0]);   // demo: KaiWeb's Editor layout
  const n = needs[0], r = ROOM[n.room], p = n.pick && CATALOG[n.pick], lab = LABOR[n.id], notes = notesFor([n]);
  const o = p && offerOf(n, p), b = p && buy(p, n.qty, o);
  return `<div class="scp">
    <div class="crumbs"><button data-act="sel-room" data-room="all">All</button><span>›</span><button data-act="sel-room" data-room="${n.room}">${esc(r.name)}</button><span>›</span><span class="cur">${esc(n.task)}</span></div>
    <h2 class="scp-t">${esc(taskLabel(n))}</h2>
    <div class="shelf-sub"><b>${qtyText(n.cat, n.qty)}</b><span class="sep">|</span><span>${esc(r.name)}</span><span class="sep">|</span>${n.allow ? `<span>Task ${needAmtHtml(n, `${money0(taskCost(n))} / ${money0(n.allow)}`)}</span>` : '<span class="na">Allowance N/A</span>'}${isOver(n) ? ' <span class="tag warn">Needs review</span>' : ''}</div>
    <div class="scp-grid">
      <section class="scp-c scp-wide"><span class="k">The task<em>${esc(installerOf(n))}</em></span><p>${esc(n.desc || '')}</p></section>
      <section class="scp-c"><span class="k">Measurements</span><p><b>${qtyText(n.cat, n.planQty)}</b>${n.src ? ` · ${esc(n.src)}` : ''}</p>${n.fit ? `<p>Opening ${n.fit}″ wide</p>` : ''}</section>
      <section class="scp-c"><span class="k">Labor<em>${esc(installerOf(n))}</em></span><b class="scp-amt num">${lab ? money(lab) : 'Not priced yet'}</b></section>
      <section class="scp-c"><span class="k">Materials</span>${p ? `<div class="scp-pick"><img src="${ART.product(p)}" alt=""><span class="tx"><span class="brand">${esc(p.brand)} · ${supLogo(o.sup)}</span><b>${esc(p.name)}</b><span>${b.label} · <b class="num">${money(b.total)}</b></span></span></div>` : '<p class="todo">No product chosen yet</p>'}
        <button type="button" class="btn ${p ? '' : 'pri '}sm" data-act="shop-task" data-id="${n.id}">${p ? 'Change in Shop →' : 'Choose in Shop →'}</button></section>
      <section class="scp-c"><span class="k">Notes<em>${notes.length}</em></span>${notes.length ? notes.slice(-2).map(x => `<span class="ctx-note"><span class="av sm" style="background:${TEAM[x.who].tone}">${x.who}</span><p>${esc(x.text)}</p></span>`).join('') : '<p class="cf-none">No notes yet.</p>'}</section>
    </div></div>`;
}
/* ── Demo: the Scope tab's task page, laid out like KaiWeb's Editor ──
   Breadcrumb bar (sticky) · the task's photos · Change Order notice · the task card
   (status, code, contractor, amount) · notes · options, each a list of products with
   the chosen one highlighted · Last / Next task. */
let ED_BAN = true;
const edDate = d => { const x = new Date(`${d} 2026`); return isNaN(x) ? d : `${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}-26`; };
const ED_LOG = [];   // product changes made on this page, newest first: {tk, who, what, when}
const ROOM_DESC = {kitchen: 'Galley kitchen with a window over the sink and a pantry closet', living: 'Front room with three street-facing windows and a ceiling fan box',
  bed2: 'Second bedroom at the front, two windows', bath: 'Hall bath off the center hall', pbath: 'Primary bath with a 60″ shower', pbed: 'Primary bedroom at the back, with the bath and a 6′ closet'};
const ROOM_NOTES = {kitchen: [['TO', 'Owner wants the kitchen done first so the unit can be shown.', 'Mar 9']], pbath: [['SP', 'Shower valve is original; plumber to confirm before tile.', 'Mar 9']]};
const edCode = id => (_h('g' + id) >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 8);
const edCard = (title, amt, chips, rows, extra) => `<section class="ed-card ed-head"><div class="ed-ch"><div><h3>${title}</h3><span class="ed-chips"><span class="ed-ok">◆ Approved</span><span class="ed-code">${chips}</span></span></div>
  <div class="ed-camt"><b class="num">${money(amt)}</b>${extra || ''}</div></div>${rows}</section>`;
const edMediaHd = (label, k) => `<div class="ed-sh"><span class="k">${label} <i>· ${k} ${k === 1 ? 'photo' : 'photos'}</i></span><span class="sp"></span><button type="button" class="ed-btn" data-act="ed-media">View all &amp; manage</button></div>`;
const edNotes = (label, unit, notes) => `<section class="ed-card ed-notes"><div class="ed-nh"><span class="k">${label}</span><span>${notes.length ? `${notes.length} ${notes.length === 1 ? 'note' : 'notes'} on this ${unit}` : ''}</span></div>
  ${notes.length ? notes.map(x => `<div class="ed-note"><b>${esc(TEAM[x.who] ? TEAM[x.who].name : x.who)}</b><span class="ed-when">${esc(x.when || '')}</span><p>${esc(x.text)}</p></div>`).join('') : `<p class="ed-none"><i>No notes in this ${unit}.</i></p>`}</section>`;
/* KaiWeb's Editor markup (from newKai.html), filled from the demo's data. Styles are KaiWeb's, scoped to .kx. */
const KX_ST = t => { const st = TASK_ST[tkOf(t)] || 'Not started'; return `<span class="task-status ${st === 'In progress' ? 's-inprogress' : 's-notstarted'}">${esc(st)}</span>`; };
const KX_CAR = '<svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M3 4.5l3 3 3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const kxSecHd = (title, count, unit, act) => `<div class="pgd-sec-hd"><div class="pgd-details-title">${title}${count != null ? ` <span class="sec-mod-count is-static">• ${count} total ${unit}${count === 1 ? '' : 's'}</span>` : ''}</div>${act ? `<div class="pgd-sec-hd-r">${act}</div>` : ''}</div>`;
const kxPhotos = (xs, grp) => `<div class="pgd-photos">${xs.map(x => `<figure class="pgd-photo-fig"><button type="button" class="pgd-photo${grp ? ' pgd-photo-group' : ''}" data-act="ed-media" aria-label="${esc(x.p[0])}" title="${esc(x.p[0])}"><img src="${ART.photo(ROOM[x.r].scene, x.i)}" alt="">${grp ? `<span class="pgd-photo-groupbadge">${esc(x.n ? x.n.task : ROOM[x.r].name)}</span>` : ''}<span class="pgd-photo-meta"><span class="pgd-photo-meta-walk">Scope walk</span><span class="pgd-photo-meta-row"><span class="pgd-photo-meta-by">Captured · ${esc(TEAM[x.p[2]].name)}</span></span></span></button><span class="pgd-photo-date">${esc(x.p[1])}, 2026</span></figure>`).join('')}</div>`;
const kxNotes = (notes, grp) => `<div class="pgd-hdr-box sec-tasknotes${grp ? ' pgd-groupnotes' : ''}">${kxSecHd('Notes', notes.length, 'note', '<button type="button" class="sec-mod-add" data-act="none">View all &amp; add</button>')}
  ${notes.length ? notes.map(x => `<div class="shop-notes-card"><div class="shop-notes-head"><span class="shop-notes-who"><b>${esc(TEAM[x.who] ? TEAM[x.who].name : x.who)}</b>${TEAM[x.who] ? ` · ${esc(TEAM[x.who].role)}` : ''}</span><span class="shop-notes-time">${esc(x.when || '')}</span></div><div class="shop-notes-body">${esc(x.text)}</div></div>`).join('') : '<div class="shop-notes-card"><div class="shop-notes-body">No notes yet.</div></div>'}</div>`;
const kxAct = (title, acts) => `<div class="pgd-details-sec sec-taskact">${kxSecHd(title)}<ol class="sec-taskact-list">${acts.map((x, i) => `<li class="sec-taskact-row${x.decision ? ' is-decision' : ''}"><span class="sec-taskact-mark"></span><div class="sec-taskact-card"><div class="sec-taskact-main"><div class="sec-taskact-kind">${esc(x.kind)}</div><div class="sec-taskact-label">${x.what}</div>${x.tasks ? `<div class="sec-taskact-tasks">${x.tasks}</div>` : ''}</div><div class="sec-taskact-meta"><div class="sec-taskact-when">${esc(x.when)}</div><div class="sec-taskact-who">${esc(x.who)}</div></div></div></li>`).join('')}</ol></div>`;
const kxNav = (act, prev, next, unit) => `<div class="shop-nav-float"><button type="button" class="shop-nav-btn" data-act="${act}" ${prev.attr}${prev.ok ? '' : ' disabled'}>‹ Previous ${unit}</button><button type="button" class="shop-nav-btn" data-act="${act}" ${next.attr}${next.ok ? '' : ' disabled'}>Next ${unit} ›</button></div>`;
function edHtml(n){
  const t = n.of ? need(n.of) : n, r = ROOM[t.room], opts = optsOf(t), who = installerOf(t), lab = LABOR[t.id] || 0;
  const mat = opts.reduce((a, o) => a + needTotal(o), 0), amt = mat + lab;
  const ph = mvItems().filter(x => x.r === t.room && x.n && tkOf(x.n) === tkOf(t)), photos = ph.length ? ph : mvItems().filter(x => x.r === t.room).slice(0, 2);
  const notes = notesFor([t]), crews = ['Unassigned', ...new Set(Object.values(INSTALLER))];
  const prow = (o, p) => { const on = o.pick === p.sku, of = offerOf(o, p), b = buy(p, o.qty, of);
    return `<div class="sec-taskcard-product-row is-catalog${on ? ' is-picked' : ''}"${on ? '' : ` data-act="ed-pick" data-id="${o.id}" data-sku="${p.sku}" title="Use this product"`}>
      <div class="sec-taskcard-product-thumb"><img src="${ART.product(p)}" alt=""></div>
      <div class="sec-taskcard-product-name-block"><span class="sec-taskcard-product-brand">${esc(p.brand)}</span><span class="sec-taskcard-product-name">${esc(p.name)}</span><span class="sec-taskcard-product-sku">SKU ${esc(p.sku)}</span></div>
      <div class="sec-taskcard-product-cell"><span class="sec-taskcard-lbl">Qty</span><div class="opt-card-qty-stepper"><button type="button" class="opt-card-qty-btn" data-act="none" aria-label="Decrease" tabindex="-1">−</button><input class="opt-card-qty-input" value="${on ? b.n : 0}" readonly aria-label="Quantity"><button type="button" class="opt-card-qty-btn" data-act="none" aria-label="Increase" tabindex="-1">+</button></div></div>
      <div class="sec-taskcard-product-cell"><span class="sec-taskcard-lbl">Parts</span><input class="sec-taskcard-field" value="${money(of.price)}" readonly aria-label="Unit price"></div>
      <div class="sec-taskcard-product-total"><span class="sec-taskcard-product-amt">${on ? money(b.total) : '$0'}</span></div></div>`; };
  const cards = opts.map(o => { const cands = BY_CAT[o.cat].filter(p => fitsNeed(p, o)), pick = o.pick && CATALOG[o.pick];
    const list = (pick ? [pick] : []).concat(cands.filter(p => p !== pick)).slice(0, 4);
    return `<div class="opt-card"><div class="opt-card-body"><div class="opt-card-name-row"><div class="opt-card-name">${esc(o.opt || CAT_INFO[o.cat].label)}</div><div class="opt-card-total is-baseline">${money(needTotal(o))}</div></div>
      ${isGC(o) ? `<div class="sec-taskcard-desc">Supplied by ${esc(who)} · not bought through Kai</div>` : ''}<div class="sec-taskcard-products">${list.map(p => prow(o, p)).join('')}</div></div></div>`; }).join('');
  const acts = ED_LOG.filter(x => x.tk === tkOf(t)).map(x => ({kind: 'Change', what: x.what, when: x.when, who: x.who}))
    .concat(picksReady() ? opts.filter(o => TEMPLATE_PICK[o.id] || o.pick).map(o => ({kind: 'Kai selection', what: `${esc(shortNm(CATALOG[TEMPLATE_PICK[o.id] || o.pick]))}${o.opt ? ` for ${esc(optShort(o))}` : ''}`, when: S.picks.at ? S.picks.at.split(',')[0] + ', 2026' : 'Nov 18, 2026', who: 'Kai'})) : [])
    .concat([{kind: 'Event', what: 'Approved in Scope V3', when: 'Dec 1, 2026', who: 'M. Abbott'}, {kind: 'Event', what: 'Task created', when: 'Mar 2, 2026', who: TEAM.TO.name, decision: true}]);
  const seq = firstPerTask(NEEDS.filter(x => !x.of)), i = seq.findIndex(x => tkOf(x) === tkOf(t));
  return `<div class="kx"><div class="pgd kx-task">
    <div class="pgd-hdr-box sec-taskhdr"><div class="sec-taskcard-hdr"><div class="sec-taskcard-hdr-l">
      <span class="sec-taskcard-eyebrow"><button type="button" class="kx-crumb" data-act="sel-room" data-room="${t.room}">${esc(r.name)}</button> <span class="sec-taskcard-sep">·</span> ${sowCode(t)}</span>
      <div class="sec-taskhdr-title-row"><div class="sec-taskcard-title">${esc(t.task)}</div><div class="sec-taskcard-hdr-chips">${KX_ST(t)}</div><span class="sec-taskcard-amt-line"><span class="sec-taskcard-amt">${money0(amt)}</span></span></div></div></div>
      <div class="sec-taskcard-section sec-taskdesc is-open"><button class="sec-taskdesc-hd" type="button" data-act="none"><span class="sec-taskcard-lbl sec-taskdesc-title">Task details</span></button>
        <div class="sec-taskdesc-body"><div class="sec-taskdesc-gc"><span class="sec-taskcard-lbl">Contractor</span>
          <span class="pgd-filter sec-hdr-dd" id="kxGc"><button type="button" class="pgd-filter-btn" data-act="kx-dd" aria-haspopup="listbox"><span>${esc(who)}</span>${KX_CAR}</button>
            <div class="pgd-filter-menu" role="listbox">${crews.map(c => `<button type="button" class="pgd-filter-item${c === who ? ' on' : ''}" role="option" aria-selected="${c === who}" data-act="kx-gc" data-v="${esc(c)}"><span class="pgd-filter-tick">✓</span><span>${esc(c)}</span></button>`).join('')}</div></span></div>
          ${t.desc ? `<div class="sec-taskdesc-copy"><span class="sec-taskcard-lbl">Description</span><div class="sec-taskcard-desc">${esc(t.desc)}</div></div>` : ''}</div></div></div>
    ${kxNotes(notes, false)}
    <div class="sec-taskcard"><div class="sec-taskcard-section"><div class="sec-taskcard-options-hdr"><span class="sec-taskcard-lbl">Options</span><span class="sec-taskcard-lbl">Materials ${money0(mat)} · Labor ${money0(lab)}</span></div><div class="sec-taskcard-options">${cards}</div></div></div>
    ${kxAct('Task activity', acts)}
    ${kxNav('ed-nav', {ok: i > 0, attr: `data-i="${i - 1}"`}, {ok: i < seq.length - 1, attr: `data-i="${i + 1}"`}, 'task')}</div></div>`;
}
function edGroupHtml(rid){
  const r = ROOM[rid], ts = firstPerTask(NEEDS.filter(n => n.room === rid && !n.of)), lo = LABOR_ONLY.filter(t => t.room === rid);
  const amtOf = t => optsOf(t).reduce((a, o) => a + needTotal(o), 0) + (LABOR[t.id] || 0);
  const amt = ts.reduce((a, t) => a + amtOf(t), 0) + LO_SUM(lo), photos = mvItems().filter(x => x.r === rid);
  const notes = (ROOM_NOTES[rid] || []).map(x => ({who: x[0], text: x[1], when: x[2]}));
  const phN = t => mvItems().filter(x => x.n && tkOf(x.n) === tkOf(t)).length, ntN = t => notesFor([t]).length;
  const row = t => { const os = optsOf(t), o = os[0], p = o.pick && CATALOG[o.pick], of = p && offerOf(o, p), b = p && buy(p, o.qty, of), who = installerOf(t);
    return `<div class="pgd-tk-rowwrap"><div class="pgd-tk-row" data-act="sel-need" data-id="${t.id}" role="button" tabindex="0" title="${esc(t.task)}">
      <span class="pgd-tk-name"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;flex:1">${esc(t.task)}</span></span>${KX_ST(t).replace('task-status', 'pgd-tk-status task-status')}
      <span class="pgd-tk-gc${who === 'Unassigned' ? ' is-none' : ''}">${esc(who)}</span><span class="pgd-tk-mod${o.opt ? '' : ' is-none'}">${o.opt ? esc(o.opt.split(' : ')[0]) : '—'}</span>
      <span class="pgd-tk-prod${p ? '' : ' is-none'}">${p ? esc(shortNm(p)) : isGC(t) ? `By ${esc(who)}` : '—'}</span><span class="pgd-tk-qty">${p ? b.n : '—'}</span><span class="pgd-tk-rate">${p ? money0(of.price) : '—'}</span>
      <span class="pgd-tk-files" title="${phN(t)} photos · ${ntN(t)} notes"><span class="${phN(t) ? '' : 'is-none'}">${phN(t)}</span><span class="sep">/</span><span class="${ntN(t) ? '' : 'is-none'}">${ntN(t)}</span></span><span class="pgd-tk-cost">${money0(amtOf(t))}</span></div></div>`; };
  const lrow = t => `<div class="pgd-tk-rowwrap"><div class="pgd-tk-row" title="${esc(t.task)} · labor only"><span class="pgd-tk-name"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;flex:1">${esc(t.task)}</span></span><span class="pgd-tk-status task-status s-notstarted">Not started</span>
    <span class="pgd-tk-gc">${esc(t.crew)}</span><span class="pgd-tk-mod is-none">—</span><span class="pgd-tk-prod is-none">Labor only</span><span class="pgd-tk-qty">—</span><span class="pgd-tk-rate">—</span><span class="pgd-tk-files"><span class="is-none">0</span><span class="sep">/</span><span class="is-none">0</span></span><span class="pgd-tk-cost">${money0(t.labor)}</span></div></div>`;
  const ri = ROOMS.findIndex(x => x.id === rid), all = ts.map(t => t.task).concat(lo.map(t => t.task));
  const acts = notes.map(x => ({kind: 'Group note', what: esc(x.text.slice(0, 90)), when: x.when + ', 2026', who: TEAM[x.who] ? TEAM[x.who].name : x.who}))
    .concat([{kind: 'Event', what: 'Approved in Scope V3', when: 'Dec 1, 2026', who: 'M. Abbott'}, {kind: 'Event', what: 'Tasks created', tasks: `<span class="sec-taskact-n">${all.length} tasks</span>${esc(all.join(', '))}`, when: 'Mar 2, 2026', who: TEAM.TO.name, decision: true}]);
  return `<div class="kx"><div class="pgd">
    <div class="pgd-hdr-box"><div class="sec-taskcard-hdr"><div class="sec-taskcard-hdr-l"><div class="pgd-title-l"><div class="pgd-title">${esc(r.name)}</div></div>
      <div class="pgd-grp-meta">Group ${ri + 1} of ${ROOMS.length}<span class="sep">·</span>${all.length} tasks<span class="sep">·</span>${r.w * r.h} SF</div></div>
      <div class="sec-taskcard-hdr-r"><span class="sec-taskcard-amt-line"><span class="sec-taskcard-amt">${money0(amt)}</span></span></div></div>
      ${ROOM_DESC[rid] ? `<div class="sec-taskcard-desc">${esc(ROOM_DESC[rid])}</div>` : ''}</div>
    <div class="pgd-details-sec">${kxSecHd('Group and Task Photos', photos.length, 'photo', '<button type="button" class="sec-mod-add" data-act="ed-media">View all &amp; add</button>')}${kxPhotos(photos, true)}</div>
    ${kxNotes(notes, true)}
    <div class="pgd-details-sec"><div class="pgd-details-title">Tasks in this group</div><div class="pgd-tk-list">
      <div class="pgd-tk-head"><span>Task</span><span>Status</span><span>Contractor</span><span>Modifier</span><span>Product</span><span class="num">Qty</span><span class="num">Rate</span><span class="num" title="Photos / notes">▣ / ☰</span><span class="num">Amount</span></div>
      ${ts.map(row).join('')}${lo.map(lrow).join('')}</div></div>
    ${kxAct('Group activity', acts)}
    ${kxNav('ed-gnav', {ok: ri > 0, attr: `data-r="${ri > 0 ? ROOMS[ri - 1].id : ''}"`}, {ok: ri < ROOMS.length - 1, attr: `data-r="${ri < ROOMS.length - 1 ? ROOMS[ri + 1].id : ''}"`}, 'group')}</div></div>`;
}
document.addEventListener('click', e => {   // the contractor dropdown on the task page
  const dd = document.getElementById('kxGc'), t = e.target.closest && e.target.closest('[data-act="kx-dd"],[data-act="kx-gc"]');
  if(!t){ if(dd) dd.classList.remove('open'); return; }
  if(t.dataset.act === 'kx-dd'){ dd.classList.toggle('open'); return; }
  dd.classList.remove('open'); dd.querySelector('.pgd-filter-btn span').textContent = t.dataset.v;
  dd.querySelectorAll('.pgd-filter-item').forEach(b => b.classList.toggle('on', b === t));
  toast(`Contractor set to ${esc(t.dataset.v)}. This goes on a change order.`);
});
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-act^="ed-"]'); if(!t) return;
  const a = t.dataset.act;
  if(a === 'ed-ban'){ ED_BAN = false; render(); }
  else if(a === 'ed-pick'){ const o = need(t.dataset.id); if(!o) return; const was = o.pick && CATALOG[o.pick]; o.pick = t.dataset.sku;
    ED_LOG.unshift({tk: tkOf(o), when: 'Today', who: 'You', what: `${esc(shortNm(CATALOG[o.pick]))} selected${was ? `, replacing ${esc(shortNm(was))}` : ''} · goes on a change order`}); toast(`Product changed. This goes on a change order since the scope is approved.`); render(); }
  else if(a === 'ed-nav'){ const seq = firstPerTask(NEEDS.filter(x => !x.of)), n = seq[+t.dataset.i]; if(n){ select({kind: 'need', id: n.id}); const m = document.querySelector('.board-pg, #shop .work-main'); if(m) m.scrollTop = 0; } }
  else if(a === 'ed-media'){ MV.src = 'photos'; setPanes(['media']); }
  else if(a === 'ed-gnav'){ if(t.dataset.r){ select({kind: 'room', room: t.dataset.r}); const m = document.querySelector('.board-pg, #shop .work-main'); if(m) m.scrollTop = 0; } }
});
document.addEventListener('change', e => { if(e.target.matches && e.target.matches('[data-edcrew]')) toast(`Contractor set to ${esc(e.target.value)}. This goes on a change order.`); });

function pgScope(needs, full){
  const pk = picksReady();   // before picks, the scope has quantities but no products or prices yet
  const on = new Set(full && S.sel.kind === 'room' && S.sel.room === 'all' ? [] : needs.map(n => n.id));
  const tot = NEEDS.reduce((a, n) => a + needTotal(n), 0);
  return `<div class="pg-hd"><b>${esc(JOB.name)}</b><span>Scope V3 · approved · ${esc(JOB.stage)}</span>${pk ? `<span class="pg-amt">${money(tot)} <i>materials chosen</i></span>` : ''}</div>
    ${ROOMS.map(r => {
      const ns = NEEDS.filter(n => n.room === r.id); if(!ns.length) return '';
      return `<div class="pg-grp"><b>${esc(r.name)}</b><span>${taskCount(ns)} ${taskCount(ns) === 1 ? 'task' : 'tasks'}</span>${pk ? `<span class="pg-amt">${money(ns.reduce((a, n) => a + needTotal(n), 0))}</span>` : ''}</div>
        ${ns.map(n => { const hit = on.has(n.id), pp = pk && n.pick && CATALOG[n.pick];
          return `<button type="button" class="pg-task${hit ? ' on' : ''}" data-act="sel-need" data-id="${n.id}" title="${full ? 'Open this task' : 'Shop for this task'}">
            <span class="pg-t"><b>${esc(n.task)}${multiOpt(n) ? ` · ${esc(optShort(n))}` : ''}</b><span>${qtyText(n.cat, n.qty)}${pp ? ` · ${esc(pp.brand)} ${esc(pp.name.split(/,|\(/)[0])}` : ''}</span>
              ${hit && n.desc && !full ? `<p>${esc(n.desc)}</p>` : ''}</span>
            <span class="pg-r">${hit && !full ? '<span class="tag acc">Shopping now</span>' : pk && !pp ? '<span class="tag warn">Needs product</span>' : pk && pkChanged(n) ? '<span class="tag chg">Changed since selections</span>' : ''}${pk ? `<span class="pg-amt">${pp ? money(needTotal(n)) : '—'}</span>` : ''}</span></button>`;
        }).join('')}`;
    }).join('')}`;
}
function pgDocs(){
  const ph = Object.values(PHOTOS).reduce((a, l) => a + l.length, 0);
  const dl = nm => `<span class="pg-dl"><button type="button" class="pg-dl-b">Download<svg class="car" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></button>
      <span class="pg-dl-m" role="menu">${[['pdf', 'PDF'], ['csv', 'Excel'], ['photos', `${ph} photos (ZIP)`]].map(([k, l]) => `<button type="button" role="menuitem" data-act="doc-dl" data-n="${esc(nm)}" data-k="${k}">${l}</button>`).join('')}</span></span>`;
  const row = (nm, sub, date, st) => `<div class="pg-doc"><span class="pg-t"><b>${esc(nm)}</b><span>${esc(sub)}</span></span><span class="pg-date">${esc(date)}</span><span class="tag ${st === 'Approved' ? '' : 'ok'}">${esc(st)}</span>${dl(nm)}</div>`;
  const sups = [...new Set(orderLines().map(L => L.sup))];
  const pos = S.placed ? sups.map(sup => { const ls = orderLines().filter(L => L.sup === sup); return row(`${SUPPLIERS[sup].name} order`, `${ls.length} ${ls.length === 1 ? 'line' : 'lines'} · ${money(ls.reduce((a, L) => a + L.b.total, 0))}`, wmd(TODAY), 'Placed'); }).join('')
    : '<p class="pg-none">None yet. Placing orders in Review &amp; order adds one per supplier here.</p>';
  return `<div class="pg-sec"><h4>Current scope</h4>${row('Scope V3', 'SOW-00000E7D', 'Nov 2, 2026', 'Approved')}</div>
    <div class="pg-sec"><h4>Purchase orders</h4>${pos}</div>
    <div class="pg-sec"><h4>Change orders</h4>${row('Change Order 2', '→ Scope V3', 'Nov 2, 2026', 'Approved')}${row('Change Order 1', '→ Scope V2', 'Oct 21, 2026', 'Approved')}</div>
    <div class="pg-sec"><h4>Outdated scopes</h4>${row('Scope V2', 'SOW-00000E7C', 'Oct 21, 2026', 'Approved')}${row('Scope V1', 'SOW-00000E7B', 'Oct 9, 2026', 'Approved')}</div>`;
}
function pgOverview(){
  const chosen = NEEDS.filter(n => n.pick).length, tot = NEEDS.reduce((a, n) => a + needTotal(n), 0);
  return `<div class="pg-hd"><b>${esc(JOB.street)}</b><span>${esc(JOB.city)} · ${esc(JOB.name)} · ${esc(JOB.id)}</span></div>
    <div class="pg-facts"><div><span class="k">Stage</span><b>${esc(JOB.stage)}</b></div><div><span class="k">Whose turn</span><b>${TEAM[ME].name} · yours</b></div>
      <div><span class="k">Shopping</span><b>${chosen} of ${NEEDS.length} chosen</b></div><div><span class="k">Materials chosen</span><b>${money(tot)}</b></div>
      <div><span class="k">Materials estimate</span><b>${money(JOB.materialsEstimate)}</b></div><div><span class="k">Contractor</span><b>${esc(JOB.contractor.split(' · ')[0])}</b></div></div>
    <div class="pg-sec"><h4>Team</h4>${Object.values(TEAM).map(m => `<div class="pg-line"><span>${esc(m.name)}</span><b>${esc(m.role)}</b></div>`).join('')}</div>`;
}
/* Drag a top-bar tab onto the page: the right half shades to say where. */
let PG_DRAG = null;
document.addEventListener('dragstart', e => {
  const t = e.target.closest && e.target.closest('.bar .tabs [data-page]'); if(!t || S.screen !== 'shop') return;
  PG_DRAG = t.dataset.page;
  try { e.dataTransfer.setData('text/plain', PG_DRAG); e.dataTransfer.effectAllowed = 'move'; } catch(err){}
  const id = PG_DRAG;
  setTimeout(() => {
    if(PG_DRAG !== id) return;
    const w = $('#work'); if(!w) return;
    const o = document.createElement('div'); o.className = 'bes-overlay';
    const b = w.querySelector('.board'); if(b && !b.classList.contains('full')) o.style.left = b.offsetLeft + 'px';
    o.innerHTML = `<span class="bes-overlay-l"><svg class="bes-ic" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="1"/><path d="M8 2.5v11"/><rect x="8" y="2.5" width="6.5" height="11" class="f"/></svg>Drop to show ${besName(id)} beside${S.ref.page && S.ref.page !== id && !TAB_REF[id] ? ' instead' : ''}</span>`;
    w.appendChild(o);
  }, 0);
});
const _pgDragEnd = () => { PG_DRAG = null; document.querySelectorAll('.bes-overlay').forEach(x => x.remove()); };
document.addEventListener('dragend', _pgDragEnd);
document.addEventListener('dragover', e => {
  if(!PG_DRAG) return; const o = e.target.closest && e.target.closest('.bes-overlay'); if(!o) return;
  e.preventDefault(); o.classList.add('is-over');
});
document.addEventListener('dragleave', e => { const o = e.target.closest && e.target.closest('.bes-overlay'); if(o && !o.contains(e.relatedTarget)) o.classList.remove('is-over'); });
document.addEventListener('drop', e => {
  if(!PG_DRAG) return; const o = e.target.closest && e.target.closest('.bes-overlay'); if(!o) return;
  e.preventDefault(); const p = PG_DRAG; _pgDragEnd(); besideTab(p);
});
/* ── Drag a product from the main panel onto the list ──
   From the Shopping List wireframe. Any product card can be dragged; the list
   redraws around it (renderList reads S.drag): the tasks it fits are outlined
   and opened, the rest dim. Holding near the list's top or bottom edge scrolls
   it; if none of the tasks it fits are in view, the list jumps to the first. */
/* The whole left panel takes the drop. One task is the target at a time: the
   task the product was dragged from when it fits there, else the first it fits;
   moving over another task it fits makes that one the target. The target says
   "Drop the product to this task"; everything else dims. */
let DRAG_T = null;   // the target row's data-drop value
const dragRow = v => v && [...document.querySelectorAll('#list [data-drop]')].find(x => x.dataset.drop === v);
function dragAim(v){
  DRAG_T = v || null;
  document.querySelectorAll('#list [data-drop]').forEach(x => x.classList.toggle('is-over', !!v && x.dataset.drop === v));
  // the label sits on the panel, not the task, so the whole panel reads as the place to drop
  const L = $('#list'); let h = document.getElementById('dropHint');
  if(!v || !L){ if(h) h.remove(); return; }
  if(!h){ h = document.createElement('div'); h.id = 'dropHint'; h.setAttribute('aria-hidden', 'true'); L.appendChild(h); }
  const n = need(v.split(',')[0]);
  h.innerHTML = `<b>Drop the product to this task</b>${n ? `<span>${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))}</span>` : ''}`;
}
document.addEventListener('dragstart', e => {
  const c = e.target.closest && e.target.closest('[data-drag]'); if(!c) return;
  const sku = c.dataset.drag, from = (c.closest('[data-pk]') || c.closest('[data-need]'))?.dataset;
  const fromId = from && (from.pk || from.need);
  try { e.dataTransfer.setData('text/plain', sku); e.dataTransfer.effectAllowed = 'copy'; } catch(err){}
  document.body.classList.add('is-dragging');
  // after the drag image is taken, so redrawing the list doesn't disturb it
  setTimeout(() => { if(!document.body.classList.contains('is-dragging')) return; S.drag = sku; renderList();
    const rows = [...document.querySelectorAll('#list [data-drop]')], home = fromId && rows.find(x => x.dataset.drop.split(',').includes(hostOf(need(fromId))?.id || fromId));
    dragAim((home || rows[0])?.dataset.drop); dragJump(); }, 0);
});
function dragJump(){
  const lb = $('#list .list-body'), t = dragRow(DRAG_T); if(!lb || !t) return;
  const r = lb.getBoundingClientRect(), b = t.getBoundingClientRect();
  if(b.top > r.top + 20 && b.bottom < r.bottom - 20) return;
  lb.scrollTo({top: Math.max(0, lb.scrollTop + b.top - r.top - 90), behavior: 'smooth'});
}
function dragStop(){
  document.body.classList.remove('is-dragging'); dragAim(null);
  if(!S.drag) return;
  S.drag = null; renderList();
}
document.addEventListener('dragend', dragStop);
document.addEventListener('dragover', e => {
  if(!S.drag) return;
  const lb = $('#list .list-body');
  if(lb){ const r = lb.getBoundingClientRect(); if(e.clientX >= r.left && e.clientX <= r.right){ if(e.clientY < r.top + 48) lb.scrollTop -= 14; else if(e.clientY > r.bottom - 48) lb.scrollTop += 14; } }
  const inList = e.target.closest && e.target.closest('#list'); if(!inList || !DRAG_T) return;
  const z = e.target.closest('#list [data-drop]');
  if(z && z.dataset.drop !== DRAG_T) dragAim(z.dataset.drop);   // over another task it fits: that one
  e.preventDefault(); e.dataTransfer.dropEffect = 'copy';        // anywhere else in the panel: the target stays
});
document.addEventListener('drop', e => {
  if(!S.drag) return;
  const inList = e.target.closest && e.target.closest('#list'), t = inList && DRAG_T, sku = S.drag;
  if(t) e.preventDefault();
  dragStop();
  if(t) dropOn(sku, t.split(','));
});
// The product goes on the task dropped on, like any add: a task with nothing gets it, a task with
// another product gets it beside that one. If other tasks use the same kind of product, a light
// banner offers it to them ("Add to all", or "Review" for the box), and fades if it's left alone.
function giveAll(sku, ns){
  const p = CATALOG[sku], snap = ns.map(n => [n, n.pick, n.backups.slice(), (n.more || []).slice(), n.qty]);
  ns.forEach(n => {
    if(!n.pick){ n.pick = sku; n.backups = n.backups.filter(s => s !== sku); return; }
    if(n.pick === sku || (n.more || []).some(x => x.pick === sku)) return;
    const x = mkMore(n, sku, n.qty); S.offer[x.id] = prefOffer(p, n).sup; n.more = (n.more || []).concat(x);
  });
  return () => snap.forEach(([n, pk, bk, more, q]) => { n.pick = pk; n.backups = bk; n.more = more; n.qty = q; });
}
/* ── …or onto a room in the Floorplan beside the shelf ──
   While a product is dragged, rooms with a task it fits are outlined; the rest dim.
   Dropping adds it to that room's task, the same as dropping on the task in the list. */
const planFits = (sku, room) => { const p = CATALOG[sku]; return p ? NEEDS.filter(n => n.room === room && n.cat === p.cat && fitsNeed(p, n)).map(n => n.id) : []; };
function planMark(sku){
  document.querySelectorAll('.board .plan .pl-rm').forEach(g => {
    g.classList.remove('pl-ok', 'pl-no', 'is-over');
    if(sku) g.classList.add(planFits(sku, g.dataset.room).length ? 'pl-ok' : 'pl-no');
  });
  document.querySelectorAll('.board .plan').forEach(pl => pl.classList.toggle('is-drag', !!sku));
}
document.addEventListener('dragstart', e => {
  const c = e.target.closest && e.target.closest('[data-drag]'); if(!c) return;
  const sku = c.dataset.drag; setTimeout(() => { if(document.body.classList.contains('is-dragging')) planMark(sku); }, 0);
});
document.addEventListener('dragend', () => planMark(null));
document.addEventListener('dragover', e => {
  if(!S.drag) return;
  const g = e.target.closest && e.target.closest('.board .plan .pl-rm.pl-ok');
  document.querySelectorAll('.board .plan .pl-rm.is-over').forEach(x => { if(x !== g) x.classList.remove('is-over'); });
  if(!g) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; g.classList.add('is-over');
});
document.addEventListener('drop', e => {
  if(!S.drag) return;
  const g = e.target.closest && e.target.closest('.board .plan .pl-rm.pl-ok'); if(!g) return;
  e.preventDefault();
  const sku = S.drag, ids = planFits(sku, g.dataset.room);
  dragStop(); planMark(null);
  dropOn(sku, ids);
}, true);
const hasSku = (n, sku) => n.pick === sku || (n.more || []).some(x => x.pick === sku);
function dropOn(sku, ids){
  const p = CATALOG[sku], n = ids.map(need).find(n => n && n.cat === p.cat && fitsNeed(p, n));
  if(!n) return;
  const undo = giveAll(sku, [n]);
  /* No pop-up offering it to other tasks: the task opens in the main panel, where its
     footer always says "Same product, N more tasks fit · Apply to N". If the task isn't
     on the page you're on, its room opens. */
  S.tkShut.delete(tkOf(n)); S.tkOpen.add(tkOf(n));
  if(S.screen === 'shop' && !selNeeds().some(m => tkOf(m) === tkOf(n))){ select({kind: 'room', room: n.room}); S.tkOpen.add(tkOf(n)); render(); }
  else render();
  toast(`Added ${shortName(p)} to ${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))}.`, () => { undo(); render(); });
  const sec = document.querySelector(`.nb[data-need="${n.id}"], .nb-grp[data-task="${tkOf(n)}"]`);
  if(sec) sec.scrollIntoView({block: 'start', behavior: 'smooth'});
  flashPick(n.id);
}
let DB = null, DB_T = null;
const dbName = p => esc(p.name.split(/,|\(/)[0].trim());
function dropBanner(o){
  DB = o;
  let host = document.getElementById('dropBn');
  if(!o){ if(host) host.remove(); clearTimeout(DB_T); return; }
  if(!host){
    host = document.createElement('div'); host.id = 'dropBn'; document.body.appendChild(host);
    host.addEventListener('click', dbClick);
    host.addEventListener('mouseenter', () => { clearTimeout(DB_T); host.classList.remove('out'); });
    host.addEventListener('mouseleave', () => dbFade(4000));
  }
  const p = CATALOG[o.sku], n = o.first, k = o.ids.length, nm = dbName(p);
  host.innerHTML = `<div class="dbn" role="status"><span class="dbn-ic" aria-hidden="true">✓</span>
    <div class="dbn-tx"><span class="dbn-done">Added <b>${nm}</b> to ${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))}<button type="button" data-db="undo">Undo</button></span>
      ${k ? `<span class="dbn-more">${esc(CAT_INFO[p.cat].label)} is also used in ${k} other ${k === 1 ? 'task' : 'tasks'}</span>` : ''}</div>
    ${k ? `<div class="dbn-acts"><button type="button" class="dbn-all" data-db="all">Add to ${k === 1 ? 'it too' : `all ${k}`}</button><button type="button" class="dbn-rv" data-db="review">Review</button></div>` : ''}
    <button type="button" class="dbn-x" data-db="x" aria-label="Dismiss">×</button></div>`;
  host.classList.remove('out');
  dbFade(k ? 9000 : 5000);
}
function dbFade(ms){ clearTimeout(DB_T); DB_T = setTimeout(() => { const h = document.getElementById('dropBn'); if(!h) return; h.classList.add('out'); DB_T = setTimeout(() => dropBanner(null), 450); }, ms); }
function dbClick(e){
  const t = e.target.closest('[data-db]'); if(!t || !DB) return;
  const o = DB, a = t.dataset.db, p = CATALOG[o.sku];
  dropBanner(null);
  if(a === 'undo'){ o.undo(); render(); return; }
  if(a === 'review'){ dropAsk(o.sku, o.first); return; }
  if(a === 'all'){ const ns = o.ids.map(need).filter(Boolean), u = giveAll(o.sku, ns); render();
    toast(`Added ${dbName(p)} to ${ns.length} more ${ns.length === 1 ? 'task' : 'tasks'}.`, () => { u(); render(); }); }
}
const line0 = q => q.name.split(/\s\d/)[0];   // a product's collection: "Everdean"
const shortName = x => esc(x.name.split('(')[0].trim());   // keeps the colour: Paragon Mix Plus LVP, Stonewash 9×59
function dropToast(p, tgt, before, was){
  const where = n => `${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))}`;
  toast(tgt.length === 1 ? `Added ${shortName(p)} to ${where(tgt[0])}${was ? ` in place of ${shortName(was)}` : ''}.`
    : `Added ${shortName(p)} to ${where(tgt[0])} and ${tgt.length - 1} more ${tgt.length === 2 ? 'task' : 'tasks'}.`,
    () => { before.forEach(([n, pk, bk]) => { n.pick = pk; n.backups = bk; }); render(); });
}
/* "3 other tasks also need this": every other task the product fits that
   doesn't have it yet. Two columns: the list to tick on the left, and on the
   right the task in focus as its own page would show it (room photos, what the
   work is, measurements, notes, what it has now against this product), so each
   one can be judged before it gets the same product. Nothing is ticked to begin
   with; the drop filled one task, the rest is yours to choose. */
let DQ = null;   // {sku, first, ids, sel, focus, ph, mode, off}
/* The same window, product first: from a product type's shelf, every task that
   needs this type, all ticked. Tasks that already have it, or that it doesn't
   fit, stay in the list, greyed, with the reason. */
function pickAsk(sku, scope){
  const p = CATALOG[sku], ns = (scope || selNeeds()).filter(n => n.cat === p.cat), off = {};
  ns.forEach(n => { if(hasSku(n, sku)) off[n.id] = 'Already has it'; else if(!fitsNeed(p, n)) off[n.id] = `Doesn’t fit the ${n.fit}″ opening`; });
  const ids = ns.map(n => n.id), ok = ids.filter(id => !off[id]);
  DQ = {sku, first: null, ids, sel: new Set(ok), focus: ok[0] || ids[0], ph: {}, mode: 'pick', off};
  drawDropAsk();
}
const dqOk = () => DQ.ids.filter(id => !(DQ.off && DQ.off[id]));
// Product first: each ticked task gets it as its product, in place of what it had.
function setAllTo(sku, ns){
  const p = CATALOG[sku], snap = ns.map(n => [n, n.pick, n.backups.slice(), S.offer[n.id]]);
  ns.forEach(n => { n.backups = n.backups.filter(x => x !== sku); n.pick = sku; S.offer[n.id] = prefOffer(p, n).sup; });
  return () => snap.forEach(([n, pk, bk, of]) => { n.pick = pk; n.backups = bk; if(of) S.offer[n.id] = of; else delete S.offer[n.id]; });
}
function dropAsk(sku, first){
  const p = CATALOG[sku];
  const ids = NEEDS.filter(n => n.id !== first.id && n.cat === p.cat && fitsNeed(p, n) && !hasSku(n, sku)).map(n => n.id);
  if(!ids.length) return false;
  DQ = {sku, first, ids, sel: new Set(), focus: ids[0], ph: {}};
  drawDropAsk();
  return true;
}
// The room's photos, the ones that show this kind of work first.
const DQ_PH = {floor: /floor|carpet/i, paint: /wall|room/i, cabinet: /cabinet/i, counter: /counter|sink/i, tile: /backsplash|tile|vanity/i, shower: /shower/i,
  appliance: /appliance/i, lighting: /light|ceiling/i, ceilingfan: /fan|ceiling/i, blinds: /window/i, vanity: /vanity/i, toilet: /toilet/i,
  exhaust: /exhaust/i, door: /door|closet/i, hardware: /door/i, storage: /closet/i, detector: /ceiling/i};
function dqPhotos(n){
  const re = DQ_PH[n.cat], L = (PHOTOS[n.room] || []).map((p, i) => ({p, i}));
  return re ? L.filter(x => re.test(x.p[0])).concat(L.filter(x => !re.test(x.p[0]))) : L;
}
const dqDiff = d => Math.abs(d) >= 1 ? (d > 0 ? `${money0(d)} more` : `${money0(-d)} less`) : '';
/* What ticking a task does to it, in words: what this product costs for that
   task (and how much you'd buy), against what it has now, and whether that
   takes the task over its allowance. */
const dqTaskNow = n => optsOf(n).reduce((a, o) => a + needTotal(o), 0) + (LABOR[tkOf(n)] || 0);
function dqWith(n){
  const p = CATALOG[DQ.sku], cur = n.pick && CATALOG[n.pick], b = buy(p, n.qty, offerOf(n, p)), was = cur ? buy(cur, n.qty, offerOf(n, cur)).total : 0;
  const now = dqTaskNow(n), next = now - was + b.total, a = dqAllow(n);
  return {p, cur, b, was, d: b.total - was, now, next, a, over: a && next - a > .5 ? next - a : 0};
}
function dqRowHtml(n){
  const why = DQ.off && DQ.off[n.id], w = dqWith(n), d = w.d;
  const vs = w.cur ? (Math.abs(d) < 1 ? `Same as now (${money0(w.was)})` : `${d > 0 ? '+' : '−'}${money0(Math.abs(d))} vs now (${money0(w.was)})`) : 'Has no product yet';
  return `<div class="dq-row${why ? ' off' : ''}" data-dq="focus" data-id="${n.id}" tabindex="0" role="button" aria-label="See ${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))}">
    <input type="checkbox" data-dq="tog" data-id="${n.id}" aria-label="Add to ${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))}"${why ? ' disabled' : ''}>
    <span class="dq-t"><b>${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))}</b><span>${qtyText(n.cat, n.qty)} · ${esc(installerOf(n))}</span>
      <span class="dq-now">${w.cur ? `<i>Now</i>${shortName(w.cur)}` : '<em class="dq-none">Needs product</em>'}</span></span>
    ${why ? `<span class="dq-amt dq-why">${esc(why)}</span>` : `<span class="dq-amt"><b class="num">${w.b.label} · ${money(w.b.total)}</b><span>${vs}</span></span>
    ${w.over ? `<span class="dq-over">Puts the task ${money0(w.over)} over its ${money0(w.a)} allowance</span>` : ''}`}</div>`;
}
// The task's allowance (an option shares its task's).
const dqAllow = n => (n.of ? need(n.of) : n).allow || 0;
// The task in focus, as its own page would show it; the whole side scrolls.
function dqSideHtml(n, op = {}){
  const cur = n.pick && CATALOG[n.pick], now = needTotal(n), a = dqAllow(n), tc = optsOf(n).reduce((x, o) => x + needTotal(o), 0) + (LABOR[tkOf(n)] || 0);
  const PH = op.ph || DQ.ph, act = op.act || 'data-dq="ph"';
  const phs = dqPhotos(n), pi = Math.min(PH[n.id] || 0, Math.max(0, phs.length - 1)), ph = phs[pi];
  const notes = notesFor([n]).slice(-2);
  const img = i => ART.photo(ROOM[n.room].scene, i);
  return `${op.hd === false ? '' : `<div class="dq-side-hd"><span class="k">${esc(ROOM[n.room].name)} · ${esc(installerOf(n))}</span><h3>${esc(n.task)}</h3>${n.opt ? `<span class="dq-opt">${esc(n.opt)}</span>` : ''}</div>`}
    ${ph ? `<div class="dq-ph"><img src="${img(ph.i)}" alt="${esc(ph.p[0])}"><span class="dq-ph-cap"><b>${esc(ph.p[0])}</b>${esc(ph.p[1])}</span>${phs.length > 1 ? `<span class="dq-ph-n">${pi + 1} / ${phs.length}</span>` : ''}</div>
      ${phs.length > 1 ? `<div class="dq-ths">${phs.map((x, k) => `<button type="button" class="${k === pi ? 'on' : ''}" ${act} data-i="${k}" title="${esc(x.p[0])}" aria-label="${esc(x.p[0])}"><img src="${img(x.i)}" alt=""></button>`).join('')}</div>` : ''}` : ''}
    <dl class="dq-facts">
      ${n.desc ? `<dt class="k">Description</dt><dd>${esc(n.desc)}</dd>` : ''}
      <dt class="k">Measurements</dt><dd><b>${qtyText(n.cat, n.qty)}</b>${n.src ? ` · ${esc(n.src)}` : ''}${n.fit ? ` · ${n.fit}″ opening` : ''}</dd>
      ${op.alw === false ? '' : `<dt class="k">Allowance</dt><dd>${a ? `<b class="num">${money0(a)}</b>${tc ? ` · now ${money0(tc)}` : ''}${(() => { if(op.ph || !DQ) return tc - a > .5 ? ' <span class="tag warn">Needs review</span>' : '';
        const w = dqWith(n); return ` · with ${dbName(w.p)} <b class="num">${money0(w.next)}</b>${w.over ? ` <span class="dq-over-i">(${money0(w.over)} over)</span>` : ''}`; })()}` : '<span class="dq-nonote">Not set</span>'}</dd>`}
      ${op.sel === false ? '' : `<dt class="k">Selected product</dt><dd>${cur ? `<span class="dq-selp"><img src="${ART.product(cur)}" alt=""><span><b>${shortName(cur)}</b><span>${esc(cur.brand)} · <span class="num">${money(now)}</span></span></span></span>` : '<span class="dq-none">Needs product</span>'}</dd>`}
      <dt class="k">Notes</dt><dd class="dq-notes">${notes.length ? notes.map(x => `<span class="ctx-note"><span class="av sm" style="background:${TEAM[x.who] ? TEAM[x.who].tone : 'var(--sunken)'}">${esc(x.who)}</span><p>${esc(x.text)}</p></span>`).join('') : '<span class="dq-nonote">No notes yet.</span>'}</dd>
    </dl>`;
}
/* One task, in the same window as "Which tasks get it?": what it is and what it
   has on the left (its products, how each gets there, the task against its
   allowance), the room on the right (photos, description, measurements, notes).
   Shop this task opens its shelf; Open in Scope opens the task there. */
let TK = null;   // {id, ph}
function taskAsk(id){ const n = need(id); if(!n) return; TK = {id: tkOf(n), ph: {}}; drawTask(); }
function drawTask(){
  let host = document.getElementById('taskAsk');
  if(!TK){ if(host) host.remove(); return; }
  if(!host){ host = document.createElement('div'); host.id = 'taskAsk'; document.body.appendChild(host); host.addEventListener('click', tkClick); }
  const t = need(TK.id), os = optsOf(t), multi = os.length > 1;
  const how = (x, p, o, b) => howOf(o.sup, p.sku, x) === 'pickup' ? (o.stock >= b.n ? 'In store' : 'Deliver to store') : 'Delivery';
  const prow = x => { const p = CATALOG[x.pick], o = offerOf(x, p), b = buy(p, x.qty, o);
    return `<div class="tk-p"><img src="${ART.product(p)}" alt=""><span><b>${shortName(p)}</b><span>${b.label} · ${esc(SUPPLIERS[o.sup].name)} · ${how(x, p, o, b)}</span></span><b class="num">${money(b.total)}</b></div>`; };
  const optHtml = o => { const xs = withMore(o).filter(x => x.pick);
    return `<div class="tk-opt">${multi ? `<span class="tk-on">${esc(o.opt || o.task)} · ${qtyText(o.cat, o.qty)}</span>` : ''}${xs.length ? xs.map(prow).join('') : '<div class="tk-p none"><span class="dq-none">Needs product</span></div>'}</div>`; };
  const mat = os.reduce((a, o) => a + needTotal(o), 0), lab = LABOR[t.id] || 0, al = t.allow || 0, over = al && mat + lab - al > .5;
  host.innerHTML = `<div class="dq-wrap" data-tk="close"><div class="dq tk" role="dialog" aria-modal="true" aria-labelledby="tkT" tabindex="-1">
    <div class="dq-main">
      <div class="dq-hd"><span class="tk-k">${esc(ROOM[t.room].name)} · ${esc(installerOf(t))}</span>
        <h2 id="tkT">${esc(t.task)}</h2>${!multi && t.opt ? `<p class="dq-sub">${esc(t.opt)} · ${qtyText(t.cat, t.qty)}${t.fit ? ` · ${t.fit}″ opening` : ''}</p>` : multi ? `<p class="dq-sub">${os.length} options</p>` : ''}</div>
      <div class="dq-list tk-body"><span class="tk-sk">Products</span>${os.map(optHtml).join('')}
        <dl class="tk-sum"><div><dt>Materials</dt><dd class="num">${money(mat)}</dd></div>${lab ? `<div><dt>Labor</dt><dd class="num">${money(lab)}</dd></div>` : ''}
          <div class="tot"><dt>Task</dt><dd class="num">${money(mat + lab)}${al ? ` <span>/ ${money0(al)} allowance</span>` : ''}</dd></div>
          ${over ? `<div class="flag"><dt><span class="tag warn">Needs review</span></dt><dd>${money0(mat + lab - al)} over</dd></div>` : ''}</dl></div>
      <div class="dq-ft"><button type="button" class="btn" data-tk="scope">Open in Scope</button><button type="button" class="btn pri" data-tk="shop">Shop this task</button></div>
    </div>
    <aside class="dq-side">${dqSideHtml(t, {hd: false, sel: false, alw: false, ph: TK.ph, act: 'data-tk="ph"'})}</aside>
  </div></div>`;
  host.querySelector('.dq').focus();
}
function tkClick(e){
  const b = e.target.closest('[data-tk]'); if(!b || !TK) return;
  const a = b.dataset.tk, id = TK.id;
  if(a === 'close' && e.target !== b) return;   // a click inside the box
  if(a === 'ph'){ TK.ph[id] = +b.dataset.i; drawTask(); return; }
  TK = null; drawTask();
  if(a === 'shop') select({kind: 'need', id});
  if(a === 'scope'){ setPanes(['scope']); select({kind: 'need', id}); }
}
document.addEventListener('keydown', e => { if(e.key === 'Escape' && TK){ TK = null; drawTask(); } });
function drawDropAsk(){
  let host = document.getElementById('dropAsk');
  if(!DQ){ if(host) host.remove(); return; }
  if(!host){ host = document.createElement('div'); host.id = 'dropAsk'; document.body.appendChild(host); host.addEventListener('click', dqClick); host.addEventListener('keydown', dqKey); }
  const p = CATALOG[DQ.sku], ns = DQ.ids.map(need), k = ns.length, n0 = DQ.first, pick = DQ.mode === 'pick';
  host.innerHTML = `<div class="dq-wrap" data-dq="close"><div class="dq" role="dialog" aria-modal="true" aria-labelledby="dqT" tabindex="-1" data-dq="stop">
    <div class="dq-main">
      <div class="dq-hd">${pick ? `<div class="dq-prod"><img src="${ART.product(p)}" alt=""><span><b>${shortName(p)}</b><span>${esc(p.brand)} · ${money(firstOffer(p).price)} / ${perUnit(p)}</span></span></div>
        <h2 id="dqT">Which tasks get it?</h2><p class="dq-sub">${k} tasks need ${esc(CAT_INFO[p.cat].label.toLowerCase())}. It replaces what a task has now.</p>`
        : `<span class="dq-done">✓ Added <b>${shortName(p)}</b> to ${esc(ROOM[n0.room].name)} › ${esc(taskLabel(n0))}${DQ.was ? ` in place of ${shortName(DQ.was)}` : ''}</span>
        <h2 id="dqT">${k} other ${k === 1 ? 'task also needs' : 'tasks also need'} ${esc(CAT_INFO[p.cat].label.toLowerCase())}</h2>`}</div>
      <div class="dq-lh"><button type="button" class="link" data-dq="all"></button><span class="dq-n"></span></div>
      <div class="dq-list">${ns.map(dqRowHtml).join('')}</div>
      <div class="dq-ft">${pick ? '<button type="button" class="btn" data-dq="close">Cancel</button>' : ''}<button type="button" class="btn pri" data-dq="add"></button></div>
    </div>
    <aside class="dq-side" aria-live="polite"></aside>
  </div></div>`;
  dqSide();
  host.querySelector('.dq').focus();
}
// The task in focus, on the right.
function dqSide(){
  const host = document.getElementById('dropAsk'); if(!host || !DQ) return;
  host.querySelector('.dq-side').innerHTML = dqSideHtml(need(DQ.focus));
  host.querySelector('.dq-side').scrollTop = 0;
  dqSync();
}
// Ticks and focus change only what they touch, so the list keeps its place.
function dqSync(){
  const host = document.getElementById('dropAsk'); if(!host || !DQ) return;
  const k = dqOk().length, m = DQ.sel.size;
  host.querySelectorAll('[data-dq="tog"]').forEach(i => { i.checked = DQ.sel.has(i.dataset.id); i.closest('.dq-row').classList.toggle('on', i.checked); });
  host.querySelectorAll('.dq-row').forEach(r => { const f = r.dataset.id === DQ.focus; r.classList.toggle('is-focus', f); r.setAttribute('aria-current', f ? 'true' : 'false'); });
  host.querySelector('[data-dq="all"]').textContent = m === k ? 'Clear all' : 'Select all';
  host.querySelector('.dq-n').textContent = `${m} of ${k} selected`;
  const b = host.querySelector('[data-dq="add"]');
  // One button: Done with nothing ticked (the dropped task keeps it alone), else Add.
  if(DQ.mode === 'pick'){ b.textContent = m ? `Add to ${m} ${m === 1 ? 'task' : 'tasks'}` : 'Choose at least one task'; b.disabled = !m; }
  else b.textContent = m ? `Add to ${m} more ${m === 1 ? 'task' : 'tasks'}` : 'Done';
}
function dqClick(e){
  const t = e.target.closest('[data-dq]'); if(!t || !DQ) return;
  const a = t.dataset.dq;
  if(a === 'tog'){
    if(t.disabled) return;
    if(t.checked) DQ.sel.add(t.dataset.id); else DQ.sel.delete(t.dataset.id);
    if(DQ.focus !== t.dataset.id){ DQ.focus = t.dataset.id; dqSide(); } else dqSync();
    return;
  }
  if(a === 'focus'){ if(DQ.focus !== t.dataset.id){ DQ.focus = t.dataset.id; dqSide(); } return; }
  if(a === 'ph'){ DQ.ph[DQ.focus] = +t.dataset.i; dqSide(); return; }
  if(a === 'all'){ const ok = dqOk(); DQ.sel = DQ.sel.size === ok.length ? new Set() : new Set(ok); dqSync(); return; }
  if(a === 'close' && t.classList.contains('dq-wrap') && e.target !== t) return;   // a click inside the box
  if(a === 'add' && t.disabled) return;
  if(a === 'add' || a === 'close') dropAskDone(a === 'add');
}
// Up and down move through the list; Enter or Space on a task shows it.
function dqKey(e){
  if(!DQ) return;
  const r = e.target.closest && e.target.closest('.dq-row');
  if(r && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); DQ.focus = r.dataset.id; dqSide(); return; }
  if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
    const i = DQ.ids.indexOf(DQ.focus) + (e.key === 'ArrowDown' ? 1 : -1);
    if(i < 0 || i >= DQ.ids.length) return;
    e.preventDefault(); DQ.focus = DQ.ids[i]; dqSide();
    const el = document.querySelector(`#dropAsk .dq-row[data-id="${DQ.focus}"]`); if(el) el.focus();
  }
}
function dropAskDone(add){
  if(!DQ) return;
  const {sku, ids, sel, mode} = DQ, more = add ? ids.filter(id => sel.has(id)).map(need) : [];
  DQ = null; drawDropAsk();
  if(!more.length) return;
  if(mode === 'pick'){ const u = setAllTo(sku, more); render();
    toast(`Added ${dbName(CATALOG[sku])} to ${more.length === 1 ? `${esc(ROOM[more[0].room].name)} › ${esc(taskLabel(more[0]))}` : `${more.length} tasks`}.`, () => { u(); render(); }); return; }
  const u = setAllTo(sku, more); render();   // it replaces what each task had, which is what the row's numbers compare
  toast(`Added ${dbName(CATALOG[sku])} to ${more.length} more ${more.length === 1 ? 'task' : 'tasks'}.`, () => { u(); render(); });
}
document.addEventListener('keydown', e => { if(e.key === 'Escape' && DQ) dropAskDone(false); });
document.addEventListener('click', e => { if(S.fltOpen && !e.target.closest('.list-hd .af')){ S.fltOpen = false; renderList(); } });
document.addEventListener('click', e => { if(S.src.open && !e.target.closest('.src')){ S.src.open = false; renderWork(); } });
document.addEventListener('keydown', e => { if(e.key === 'Escape' && S.fltOpen){ S.fltOpen = false; renderList(); } });
/* Shop's sticky bar, like Review order's: how far along the picking is (a
   progress bar for the job, and for the room you're in), a shortcut to what still
   needs a product, and the way on to Review order. */
/* The bottom bar moves instead of jumping: the bar eases from its last width, the count bumps */
let SB_LAST = null;
function sbAnimate(){
  const tr = $('#shop .shop-bar .sb-track span'), cnt = $('#shop .shop-bar .sb-cnt'); if(!tr) return;
  const v = +tr.parentElement.getAttribute('aria-valuenow'), n = cnt ? +cnt.textContent : 0;
  if(SB_LAST && SB_LAST.v !== v){ tr.style.transition = 'none'; tr.style.width = SB_LAST.v + '%'; requestAnimationFrame(() => requestAnimationFrame(() => { tr.style.transition = ''; tr.style.width = v + '%'; })); }
  if(SB_LAST && cnt && n < SB_LAST.n){ cnt.classList.remove('bump'); void cnt.offsetWidth; cnt.classList.add('bump'); }
  SB_LAST = {v, n};
}
/* Next task that needs you: the first one below what you're looking at, else from the top */
function youNextTask(after){
  const live = new Set(youLive().map(tkOf)); if(!live.size) return null;
  const main = $('#shop .work-main'), secs = main ? [...main.querySelectorAll('.roomv .rm > .nb, .roomv .rm > .nb-grp')] : [];
  const key = el => { const id = el.dataset.need || el.querySelector('[data-need]')?.dataset.need; return id ? need(id) : null; };
  const line = main ? main.getBoundingClientRect().top + 150 : 0;
  let pos = after ? secs.findIndex(el => { const n = key(el); return n && tkOf(n) === after; }) : -1;
  const cand = secs.map((el, i) => [el, i, key(el)]).filter(([el, i, n]) => n && live.has(tkOf(n)) && tkOf(n) !== after);
  const hit = (pos >= 0 ? cand.find(([, i]) => i > pos) : cand.find(([el]) => el.getBoundingClientRect().top > line)) || cand[0];
  return hit ? hit[2] : youLive().sort((a, b) => leftIx(a) - leftIx(b))[0];
}
function youGo(n){
  if(!n) return;
  const k = tkOf(n), main = $('#shop .work-main');
  if(!main || !main.querySelector(`.roomv [data-need="${n.id}"]`)){ select({kind: 'room', room: 'all'}); }
  S.tkShut.delete(k); S.tkOpen.add(k); renderWork();
  const el = $(`#shop .roomv [data-need="${n.id}"]`); if(!el) return;
  const m = $('#shop .work-main'), hd = m.querySelector('.shelf-hd.rm-stick, .roomv .rm-hd');
  m.scrollTo({top: m.scrollTop + el.getBoundingClientRect().top - m.getBoundingClientRect().top - (hd ? hd.offsetHeight : 0) - 70, behavior: 'smooth'});
  flashPick(n.id);
}
/* After a pick settles a task: fold it with a quick ✓, and bring up the next one that needs you */
function youSettled(n){
  if(!n || S.screen !== 'shop' || tabPageOn() || tkNeeds(n)) return false;
  const k = tkOf(n); S.tkOpen.delete(k); S.tkShut.add(k); S.justSet = k;
  setTimeout(() => { if(S.justSet === k) S.justSet = ''; }, 1600);
  const nx = youNextTask(k); renderList(); renderWork();
  if(nx) setTimeout(() => youGo(nx), 380); else toast('✓ That’s everything that needed you.');
  return true;
}
/* ── Guided Shop (Option C: for new customers) ──
   300 tasks become one decision per product type. Kai's suggestion is already chosen;
   the default is "Looks good". Decisions are sorted by how much they need you:
   Needs you (missing, over allowance, late, changed) · Worth a look (mixed styles) · Kai's sure. */
const Q_MARKET = {floor: 'Hard-wearing and easy to clean', door: 'Simple painted doors are easy to touch up',   // practical reasons only; no market claims we can't back
  hardware: 'Satin nickel hides fingerprints', lighting: 'Bright, simple fixtures that are easy to replace',
  vanity: 'Light finishes go with most bathrooms', tile: 'White subway tile is easy to match later',
  paint: 'A light neutral that is easy to touch up', cabinet: 'White shaker goes with most counters'};
/* Decisions are about TASKS that share a product pick (they may or may not be in the same room).
   A type's tasks share one decision; untick a task and it becomes its own decision (the list grows),
   tick it back and it rejoins (the list shrinks). id = cat, or `cat|taskKey` for a split-off task. */
const tkN = k => `${k} ${k === 1 ? 'task' : 'tasks'}`;
function qMk(id, cat, ts, split){
  const keys = new Set(ts.map(tkOf)), opts = NEEDS.filter(m => m.cat === cat && keys.has(tkOf(m)));
  const miss = opts.filter(o => !o.pick).length, over = ts.filter(t => isOver(optsOf(t).find(o => !o.of) || t)).length, late = opts.filter(o => lateOf(o) > 0).length, chg = ts.filter(pkChanged).length;
  const styles = new Set(opts.filter(o => o.pick).map(o => styleKey(CATALOG[o.pick])));
  const done = S.g.done.has(id), need = miss || over || late || chg;
  const level = done && !miss ? 'done' : need ? 'need' : split || styles.size > 1 ? 'look' : 'sure';
  const why = miss ? '' : over ? 'Over allowance' : late ? `${tkN(late)} would arrive late` : chg ? 'Scope changed since picks'
    : split ? 'Choosing this one separately' : styles.size > 1 ? `${styles.size} different styles across tasks` : done ? 'You chose this' : `Same style in ${ts.length === 1 ? 'the task' : `all ${ts.length} tasks`}`;
  return {id, cat, ts, opts, level, why, split: !!split};
}
function qDecisions(){
  const cats = [...new Set(NEEDS.map(n => n.cat))].sort((a, b) => CAT_ORDER.indexOf(a) - CAT_ORDER.indexOf(b)), out = S.g.out;
  return cats.flatMap(cat => {
    const all = firstPerTask(NEEDS.filter(m => m.cat === cat)), main = all.filter(t => !out.has(tkOf(t))), res = [];
    if(main.length) res.push(qMk(cat, cat, main, false));
    all.filter(t => out.has(tkOf(t))).forEach(t => res.push(qMk(`${cat}|${tkOf(t)}`, cat, [t], true)));
    return res;
  });
}
// one pass down the left panel: departments A–Z, then product types in the panel's order (split-off tasks right after their type)
const qRank = id => { const [cat, tk] = String(id).split('|'), ds = [...new Set(NEEDS.map(n => DEPT[n.cat]))].sort(); return ds.indexOf(DEPT[cat]) * 1000 + CAT_ORDER.indexOf(cat) + (tk ? .5 : 0); };
const qOrder = ds => ds.slice().sort((a, b) => qRank(a.id) - qRank(b.id));
const qLeft = ds => qOrder(ds).filter(d => d.level === 'need' || d.level === 'look');
const qStyles = d => stylesFor(d.cat, d.ts);
function qSuggest(d){
  const st = qStyles(d); if(!st.length) return null;
  const used = new Map(); d.ts.forEach(t => { if(t.pick){ const k = styleKey(CATALOG[t.pick]); used.set(k, (used.get(k) || 0) + 1); } });
  const top = st[0].per.length;
  return st.filter(x => x.per.length === top).sort((a, b) => ((used.get(b.key) || 0) - (used.get(a.key) || 0)) || (a.over - b.over))[0];
}
function qReasons(d, x){
  const ov = x.on ? d.ts.filter(t => isOver(optsOf(t).find(o => !o.of) || t)).length : x.over;
  const sizes = [...new Set(x.per.map(([, q]) => q.size).filter(Boolean))], lead = x.per[0][1], o = prefOffer(lead, x.per[0][0]);
  const ok = x.per.every(([m, q]) => avail(q, m.qty, prefOffer(q, m)).ok);
  return [
    x.per.length === d.ts.length ? `Fits ${d.ts.length === 1 ? 'the task' : 'every task'}${sizes.length > 1 ? `, sized per opening (${sizes.map(z => `${z}″`).join(' + ')})` : ''}` : `Fits ${x.per.length} of ${tkN(d.ts.length)}`,
    ov ? '' : 'Within every task’s allowance',
    ok ? `In stock at ${esc(SUPPLIERS[o.sup].name)} nearby` : 'Some items ship to the store',
    x.mood ? `Matches the ${esc(MOOD.name)} look` : '',
    x.per.some(([m, q]) => isTpl(q.sku, [m])) ? `From the ${esc(TEMPLATE_NAME)} template` : x.ps.some(p => p.std) ? 'Your team’s standard pick' : '',
    Q_MARKET[d.cat] || ''
  ].filter(Boolean).map(r => `<li><i>✓</i>${r}</li>`).join('');
}
function qApply(id, key){
  const d = qDecisions().find(y => y.id === id); if(!d) return;
  const x = qStyles(d).find(y => y.key === key); if(!x) return;
  x.per.forEach(([m, q]) => setAllTo(q.sku, [m]));
  S.g.done.add(id); S.tkRank.clear(), S.youSet = null;
  const L = (S.g.list || []).filter(c => !S.g.done.has(c)), nx = L.find(c => qRank(c) > qRank(id)) || L[0]; S.g.cur = nx || '__done';
  renderList(); renderWork();
  if(nx) setTimeout(() => qScrollTo(nx), 60); else setTimeout(() => { const m = $('#shop .work-main'); if(m) m.scrollTo({top: m.scrollHeight, behavior: 'smooth'}); }, 60);
}
// tick / untick a task on a decision: unticked tasks become their own decision, right below
function qToggleTask(cat, tk){
  const id = `${cat}|${tk}`, list = S.g.list || (S.g.list = []);
  if(S.g.out.has(tk)){ S.g.out.delete(tk); S.g.list = list.filter(x => x !== id); S.g.done.delete(id); S.g.done.delete(cat); }
  else { S.g.out.add(tk); if(!list.includes(id)) list.push(id); if(!list.includes(cat)) list.push(cat); S.g.done.delete(cat); }
  S.g.list.sort((a, b) => qRank(a) - qRank(b));
  renderList(); renderWork();
}
/* One continuous page: every decision that needs you, top to bottom in left-panel order.
   A decided one folds to a single line in place (so nothing jumps); "Change" opens it again. */
function guidedHtml(){
  const ds = qDecisions(), T = taskCount(NEEDS);
  if(!S.g.list) S.g.list = qLeft(ds).map(d => d.id);
  const list = S.g.list.map(c => ds.find(d => d.id === c)).filter(Boolean), open = list.filter(d => !S.g.done.has(d.id)), n = list.length, k = n - open.length;
  const mins = Math.max(1, Math.round(open.length * .7));
  const head = `<div class="q-head"><div><h1>${open.length ? `${open.length} ${open.length === 1 ? 'decision needs' : 'decisions need'} you` : 'Everything’s chosen.'}</h1>
      <p>${open.length ? `Kai shopped your ${T} tasks.` : `Materials ${money(NEEDS.reduce((a, x) => a + needTotal(x), 0))} across ${T} tasks.`}</p>
      ${n ? `<div class="q-prog"><span style="width:${Math.round(k / n * 100)}%"></span></div><span class="q-prog-n">${k} of ${n} decided</span>` : ''}</div>
    <div class="q-hr">${mdMoney()}<button type="button" class="link q-classic" data-act="g-off" title="Every task, room by room, including the ones Kai already set">See all tasks →</button></div></div>`;
  const card = (d, i) => S.g.done.has(d.id) ? qDoneRow(d)
    : `<section class="q-stage q-card${d.id === S.g.cur ? ' cur' : ''}${d.split ? ' split' : ''}" data-cat="${d.id}">${qStage(d, ds, i + 1, n)}</section>`;
  const set = ds.filter(d => !S.g.list.includes(d.id) && !d.split);
  return `<div class="q">${head}<div class="q-body q-flow">${list.map(card).join('')}
    ${set.length ? `<p class="q-set">Kai set ${set.length} more: ${set.map(d => esc(CAT_INFO[d.cat].label)).join(', ')}. <button type="button" class="link" data-act="g-off">Look through them</button></p>` : ''}
    ${!open.length ? `<section class="q-stage q-card">${qFinish(ds)}</section>` : ''}</div></div>`;
}
/* The suggested product's photos: each size it comes in, a close-up, and it in the room */
function qPhotoList(d, x){
  const ps = [...new Set(x.per.map(([, q]) => q))], L = ps.map(q => ({src: ART.product(q), cap: `${q.size ? `${q.size}″ · ` : ''}${shortNm(q)}`}));
  L.push({src: ART.product(ps[0]), cap: 'Close-up', zoom: true});
  const r = ROOM[d.ts[0].room]; if(r && r.scene) L.push({src: ART.photo(r.scene, 0), cap: `${r.name}, today`});
  return L;
}
function qPhotos(d, x){
  const L = qPhotoList(d, x), i = Math.min((S.g.ph && S.g.ph[d.id]) || 0, L.length - 1), c = L[i];
  return `<div class="q-img q-car" data-car="${d.id}"><img class="${c.zoom ? 'zoom' : ''}" src="${c.src}" alt="${esc(c.cap)}">
    ${L.length > 1 ? `<button type="button" class="q-car-b prev" data-act="q-ph" data-id="${d.id}" data-d="-1" aria-label="Previous photo">‹</button><button type="button" class="q-car-b next" data-act="q-ph" data-id="${d.id}" data-d="1" aria-label="Next photo">›</button>
    <div class="q-car-ft"><span class="q-car-cap">${esc(c.cap)}</span><span class="q-car-n">${i + 1} / ${L.length}</span></div>
    <div class="q-car-bars">${L.map((_, j) => `<button type="button" class="${j === i ? 'on' : ''}" data-act="q-ph" data-id="${d.id}" data-i="${j}" aria-label="Photo ${j + 1}"></button>`).join('')}</div>` : ''}</div>`;
}
const qTitle = d => d.split ? `${CAT_INFO[d.cat].label} · ${ROOM[d.ts[0].room].name}` : CAT_INFO[d.cat].label;
function qDoneRow(d){
  const p = d.ts.map(t => t.pick).filter(Boolean)[0], tot = d.opts.reduce((a, o) => a + needTotal(o), 0);
  return `<div class="q-done" data-cat="${d.id}">${p ? `<img src="${ART.product(CATALOG[p])}" alt="">` : ''}<span class="q-done-ck">✓</span>
    <span class="q-done-t"><b>${esc(qTitle(d))}</b><span>${p ? esc(styleKey(CATALOG[p])) : '—'} · ${tkN(d.ts.length)}</span></span>
    <b class="num">${money0(tot)}</b><button type="button" class="link" data-act="q-edit" data-cat="${d.id}">Change</button></div>`;
}
let QSPY = 0;
document.addEventListener('scroll', e => {
  if(!(e.target && e.target.classList && e.target.classList.contains('work-main') && e.target.closest('#shop.q-mode'))) return;
  cancelAnimationFrame(QSPY); QSPY = requestAnimationFrame(() => {
    const m = e.target, line = m.getBoundingClientRect().top + 160; let cur = null;
    m.querySelectorAll('.q-flow > [data-cat]').forEach(el => { if(el.getBoundingClientRect().top <= line) cur = el.dataset.cat; });
    cur = cur || m.querySelector('.q-flow > [data-cat]')?.dataset.cat; if(!cur || cur === S.g.cur) return; S.g.cur = cur;
    const cat = cur.split('|')[0];
    document.querySelectorAll('#list .nv-sh[data-type-row]').forEach(r => r.classList.toggle('on', r.dataset.cat === cat));
    m.querySelectorAll('.q-card').forEach(c => c.classList.toggle('cur', c.dataset.cat === cur));
    const r = document.querySelector('#list .nv-sh[data-type-row].on'); if(r) r.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  });
}, true);
/* Scroll to a decision on the page */
function qScrollTo(id){
  const el = document.querySelector(`#shop .q-flow > [data-cat="${id}"]`), m = $('#shop .work-main'); if(!el || !m) return;
  const hd = m.querySelector('.q-head');   // land below the sticky header, whatever its height
  m.scrollTo({top: m.scrollTop + el.getBoundingClientRect().top - m.getBoundingClientRect().top - (hd ? hd.offsetHeight : 0) - 8, behavior: 'smooth'});
}
function qStage(d, ds, no, of){
  if(!d) return '';
  const x = qSuggest(d); if(!x) return `<p class="q-none">No products to suggest for ${esc(qTitle(d))}.</p>`;
  // the tasks this pick goes to: ticked = included; unticked ones (split off) stay listed so you can tick them back
  const outTs = d.split ? [] : firstPerTask(NEEDS.filter(m => m.cat === d.cat && S.g.out.has(tkOf(m))));
  const chip = (t, inc) => {
    /* tick box (in or out) · task name (opens its details) · editable quantity · this task's price */
    const q = (x.per.find(([m]) => m === t) || [])[1] || (inc ? null : (stylesFor(d.cat, [t]).find(y => y.key === x.key) || {per: [[t, null]]}).per[0][1]);
    const on = q && hasSku(t, q.sku), ov = inc && isOver(optsOf(t).find(o => !o.of) || t) ? '<span class="q-tr-ov">Over allowance</span>' : '';
    const unit = qtyText(t.cat, t.qty).replace(/^[\d,.]+\s*/, ''), price = q ? money0(buy(q, t.qty, prefOffer(q, t)).total) : '—';
    const box = d.split ? '<i class="q-ck">✓</i>' : `<button type="button" class="q-ckb" data-act="q-tk" data-cat="${d.cat}" data-tk="${esc(tkOf(t))}" aria-pressed="${inc}" title="${inc ? (on ? 'Already has it · untick to choose separately' : 'Kai fills this one · untick to choose separately') : 'Tick to give it this pick too'}"><i class="q-ck">${inc ? '✓' : ''}</i></button>`;
    return `<div class="q-tr ${inc ? 'in' : 'off'}">${box}
      <button type="button" class="q-tr-nm" data-act="task-open" data-id="${t.id}" title="Open this task’s details">${esc(ROOM[t.room].name)} · ${esc(t.task)}${q && q.size ? ` · ${q.size}″` : t.fit ? ` · ${t.fit}″` : ''}</button>${ov}
      <label class="q-tr-q" title="Quantity for this task"><input type="number" class="cq-in" data-id="${t.id}" value="${t.qty}" min="0" step="1"><span class="u">${esc(unit)}</span></label>
      <b class="q-tr-p num">${price}</b></div>`; };
  const chips = (d.split ? d.ts : firstPerTask(NEEDS.filter(m => m.cat === d.cat))).map(t => chip(t, d.split || !S.g.out.has(tkOf(t)))).join('');   // fixed order
  const alts = qStyles(d).filter(y => y.key !== x.key);   // every other style, always there, scroll sideways for more
  const alt = y => { const l = y.per[0][1];
    return `<article class="q-alt"><img src="${ART.product(l)}" alt=""><div><b>${esc(y.key)}</b><span>${money0(y.total)} for ${y.per.length === d.ts.length ? (d.ts.length === 1 ? 'the task' : `all ${d.ts.length}`) : `${y.per.length} of ${d.ts.length}`}${y.over ? ` · <em>over allowance in ${y.over}</em>` : ''}</span>
      <button type="button" class="btn sm" data-act="q-ok" data-cat="${d.id}" data-key="${esc(y.key)}">Select</button></div></article>`; };
  return `<div class="q-k">${no ? `Decision ${no} of ${of}` : 'Settled'} · <b>${esc(qTitle(d))}</b> · ${tkN(d.ts.length)}</div>
    <div class="q-main">${qPhotos(d, x)}
      <div class="q-info"><span class="q-kai">Kai suggests</span>
        <div class="q-ttl"><h2>${esc(x.key)}</h2>${(() => { const [m0, q0] = x.per[0], o0 = prefOffer(q0, m0); return `<span class="q-unit"><b class="num">${money(o0.price)}</b> / ${perUnit(q0)}</span>`; })()}</div>
        <ul class="q-reasons">${qReasons(d, x)}</ul>
        <p class="q-for q-trh"><span class="q-trh-l">for ${x.per.length === d.ts.length ? (d.ts.length === 1 ? 'this task' : `all ${tkN(d.ts.length)}`) : `${x.per.length} of ${tkN(d.ts.length)}`}</span><span class="q-trh-q">Qty</span><b class="num q-trh-p">${money0(x.total)}</b></p>
        <div class="q-trs">${chips}</div>
        ${d.split ? `<button type="button" class="link q-rejoin" data-act="q-tk" data-cat="${d.cat}" data-tk="${esc(tkOf(d.ts[0]))}">Put it back with the other ${esc(CAT_INFO[d.cat].label.toLowerCase())}</button>` : ''}
        <div class="q-acts"><button type="button" class="btn pri lg" data-act="q-ok" data-cat="${d.id}" data-key="${esc(x.key)}">Select for ${tkN(x.per.length)} →</button></div></div></div>
    ${alts.length ? `<div class="q-alts-w"><span class="q-alts-k">Other options · ${alts.length}</span><div class="q-alts">${alts.map(alt).join('')}</div></div>` : ''}`;
}
function qFinish(ds){
  const tot = NEEDS.reduce((a, n) => a + needTotal(n), 0);
  return `<div class="q-fin"><span class="q-kai">All set</span><h2>Everything’s chosen.</h2><p>${ds.length} decisions covered ${taskCount(NEEDS)} tasks. Materials come to <b class="num">${money(tot)}</b>.</p>
    <ul class="q-sum">${ds.map(d => { const p = d.ts.map(t => t.pick).filter(Boolean)[0]; return `<li><span>${esc(qTitle(d))}</span><b>${p ? esc(styleKey(CATALOG[p])) : '—'}</b></li>`; }).join('')}</ul>
    <div class="q-acts"><button type="button" class="btn pri lg" data-act="screen" data-v="review">Review order →</button><button type="button" class="link" data-act="g-off">Look through everything</button></div></div>`;
}
/* ── Product picks ──
   Kai's picks take about 15 minutes to make, so they're made once, on request, when
   the scope is done, never live while it's being built. Shop and Review wait for
   them. A scope change afterwards flags just those tasks; the user refreshes them
   when ready (a few minutes), so nothing reshuffles under someone mid-shop.
   The demo runs 15 minutes in 12 seconds. */
const PK_MIN = 15, PK_MS = 30000, PK_REF_MIN = 3, PK_REF_MS = 3500;
let PK_T = null;
const picksReady = () => S.picks.st === 'ready';
const pkChanged = n => S.picks.changed.has(tkOf(n));
const pkNow = () => `${md(TODAY)}, ${new Date().toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'})}`;
function pkStart(keys){
  const P = S.picks;
  if(!keys){ P.st = 'gen'; P.p = 0; P.t0 = Date.now(); P.doneT = new Set(); P.front = []; P.ms = 0; P.last = Date.now();
    if(S.screen !== 'shop'){ MD.pop = 'run'; } else { S.sel = {kind: 'room', room: 'all'}; S.filter = 'all'; } }   // in Shop the rows fill in on the page; elsewhere the run window opens
  else { keys.forEach(k => P.refresh.add(k)); P.rt0 = Date.now(); }
  pkLoop(); render();
}
/* Picks arrive row by row, in the order the page shows them (Shared products first, then each room,
   contractor or department, whichever mode the left panel is in). A waiting row can be moved to the front. */
const pkSecOf = n => S.pv === 'labor' ? 'c:' + crew(n) : S.pv === 'materials' ? 'd:' + DEPT[n.cat] : 'r:' + n.room;
const pkGen = () => S.picks.st === 'gen';
const pkDone = n => !pkGen() || S.picks.doneT.has(tkOf(n));
const pkSecReady = ns => ns.every(pkDone);
function pkQueue(){   // every task not done yet, in the order Kai will get to it
  const P = S.picks, ts = firstPerTask(NEEDS).filter(n => !P.doneT.has(tkOf(n)));
  const shared = new Map(); shGroups().forEach((g, gi) => g.ns.forEach(n => { if(!n.syn) shared.set(tkOf(n), gi); }));   // shared items one at a time, top to bottom
  const secs = S.pv === 'labor' ? [...new Set(NEEDS.map(crew))].sort((a, b) => (a === 'Unassigned') - (b === 'Unassigned')).map(c => 'c:' + c) : S.pv === 'materials' ? [...new Set(NEEDS.map(n => 'd:' + DEPT[n.cat]))].sort() : ROOMS.map(r => 'r:' + r.id);
  const rank = n => { const f = P.front.indexOf(pkSecOf(n)); return f >= 0 ? f : shared.has(tkOf(n)) ? 50 + shared.get(tkOf(n)) / 100 : 100 + secs.indexOf(pkSecOf(n)); };
  return ts.map((n, i) => [n, rank(n), i]).sort((a, b) => a[1] - b[1] || leftIx(a[0]) - leftIx(b[0]) || a[2] - b[2]).map(x => x[0]);
}
function pkStep(){   // mark the tasks Kai has finished since the last tick; true when any did
  const P = S.picks, T = firstPerTask(NEEDS).length, step = (P.ms || PK_MS) / T, now = Date.now();
  let n = Math.floor((now - P.last) / step); if(n <= 0) return false; P.last += n * step;
  while(n-- > 0){ const q = pkQueue(); if(!q.length) break; P.doneT.add(tkOf(q[0])); }
  P.p = P.doneT.size / T;
  return true;
}
// a row that isn't ready yet: its name, what's in it, and where it is in line
function pkRowWait(key, title, ns){
  const shT = new Set(shGroups().flatMap(g => g.ns.map(tkOf))), q = pkQueue(), own = q.filter(n => !shT.has(tkOf(n)) || S.picks.front.includes(pkSecOf(n)));
  const secs = [...new Set(own.map(pkSecOf))], pos = secs.indexOf(key), cur = q[0] && own[0] === q[0] && pkSecOf(q[0]) === key;
  const nth = i => i + (['st', 'nd', 'rd'][i - 1] || 'th');
  const ts = firstPerTask(ns).sort((a, b) => leftIx(a) - leftIx(b)), done = ts.filter(pkDone).length;
  const w = pos - (q[0] && own[0] === q[0] ? 1 : 0);
  const st = cur ? `<i class="pk-spin" aria-hidden="true"></i>Loading recommendations · ${done} of ${ts.length} tasks` : `${ts.length} ${ts.length === 1 ? 'task' : 'tasks'} · ${pos < 0 || w <= 0 ? 'next up' : `${nth(w + 1)} in line`}`;
  return `<div class="rm pkw${cur ? ' cur' : ''}"><div class="rm-hd"><h3>${title}</h3><span>${st}</span>
      ${cur ? '' : `<button type="button" class="btn sm" data-act="pk-bump" data-k="${esc(key)}">Do this next</button>`}</div>
    ${ts.map(pkTaskRow).join('')}</div>`;
}
function pkTaskRow(t){   // the folded task row, with placeholders until its product is in
  const os = optsOf(t), ok = pkDone(t), ps = ok ? [...new Set(os.flatMap(withMore).map(x => x.pick).filter(Boolean))].map(k => CATALOG[k]) : [];
  return `<section class="nb nb-shut pkr${ok ? ' ok' : ''}" data-pkt="${esc(tkOf(t))}"><header class="nb-hd2 nb-shut-hd">
    <span class="nb-sth${ok ? '' : ' sk-b'}">${ps.length ? `<img src="${ART.product(ps[0])}" alt="">` : ''}</span>
    <span class="nb-stx"><span class="nb-k">${esc(t.task)}</span><h3>${rmPre(t)}${os.length > 1 ? esc(t.task) : verbObj(t)}<span class="q"> · ${os.map(o => qtyText(o.cat, o.qty)).join(' + ')}</span></h3></span>
    <span class="nb-hd-r">${ok && os.every(o => shLinked(o)) ? `<span class="tag sh">${LINK}Shared</span>` : ''}${ok ? `<span class="nb-chosen">${ps.length ? `${esc(shortName(ps[0]))}${ps.length > 1 ? ` +${ps.length - 1}` : ''}` : 'No product yet'}</span>` : SK('170px')}</span></header></section>`;
}
/* Update only what's still loading, so a shelf someone opened, scrolled or is searching stays put. */
function pkPatch(){
  const rv = $('#work .roomv'); if(!rv) return renderWork();
  const tmp = document.createElement('div'); tmp.innerHTML = roomHtml(); const nv = $('.roomv', tmp);
  if(!nv || nv.children.length !== rv.children.length) return renderWork();
  const swap = (o, n) => { o.replaceWith(n); n.querySelectorAll('.rcar').forEach(c => { $('.rcar-track', c).scrollLeft = S.car[c.dataset.car] || 0; carSync(c); }); };
  const pair = (o, n) => { if(o.outerHTML === n.outerHTML) return;
    const or = [...o.querySelectorAll(':scope > .pkr')], nr = [...n.querySelectorAll(':scope > .pkr')];
    if(or.length && or.length === nr.length){   // same row, further along: just its header and the tasks that changed
      o.className = n.className; or.forEach((r, i) => { if(r.outerHTML !== nr[i].outerHTML) r.replaceWith(nr[i]); });
      const oh = $('.rm-hd', o), nh = $('.rm-hd', n); if(oh.outerHTML !== nh.outerHTML) oh.replaceWith(nh); return; }
    swap(o, n); };
  const kids = [...nv.children];   // a copy: swapping a row in takes it out of nv
  [...rv.children].forEach((o, i) => { const n = kids[i];
    if(o.classList.contains('shp')){ const og = [...o.querySelectorAll('.shg')], ng = [...n.querySelectorAll('.shg')];
      og.forEach((x, j) => { if(x.classList.contains('pkw-g') && ng[j]) pair(x, ng[j]); });
      const oh = $('.rm-hd', o), nh = $('.rm-hd', n); if(oh && nh && oh.outerHTML !== nh.outerHTML) oh.replaceWith(nh); }
    else if(o.classList.contains('pkw')) pair(o, n); });
}
function pkFirstView(){ S.shopFresh = true; if(!tabPageOn()){ S.sel = {kind: 'room', room: 'all'}; S.tkOpen.clear(); S.tkShut.clear(); S.tkRank.clear(), S.youSet = null; } }   // Shop opens on All materials
function pkLoop(){
  clearInterval(PK_T);
  PK_T = setInterval(() => {
    const P = S.picks, now = Date.now(); let msg = '';
    if(P.st === 'gen'){ const ch = pkStep(); if(P.p >= 1){ P.st = 'ready'; P.at = pkNow(); if(S.screen !== 'shop') pkFirstView(); msg = `Product selections are ready for ${taskCount(NEEDS)} tasks.`; }
      else if(ch && S.screen === 'shop' && S.sel.kind === 'room' && !tabPageOn()) pkPatch(); }
    if(P.refresh.size && now - P.rt0 >= PK_REF_MS){ const k = P.refresh.size; P.refresh.forEach(t => P.changed.delete(t)); P.refresh.clear(); msg = msg || `New selections for ${k} changed ${k === 1 ? 'task' : 'tasks'} are ready.`; }
    if(msg){ if(P.st !== 'gen' && !P.refresh.size) clearInterval(PK_T);
      P.unseen = !(S.screen === 'shop' && !tabPageOn()); /* the Shop tab keeps a yellow dot until it's opened */ S.tkRank.clear(), S.youSet = null; render(); if(MD.pop !== 'done') toast(msg, S.screen === 'shop' && !tabPageOn() ? null : () => go('shop'), 'Open Shop'); return; }   // the done window says it already
    pkPaint();
  }, 250);
}
function pkBarPaint(){   // the sticky bar along the bottom while Kai shops the scope
  let el = $('#pkBar'); if(!el){ el = document.createElement('div'); el.id = 'pkBar'; document.body.appendChild(el); }
  const P = S.picks, on = P.st === 'gen' && ['shop', 'review', 'kw'].includes(S.screen) && !(MD.pop === 'run' && S.screen === 'shop' && curPanes().includes('shop'));   // the run window shows it instead
  el.hidden = !on; if(!on){ el.innerHTML = ''; return; }
  const ls = $('#list'), r = ls && ls.offsetParent ? ls.getBoundingClientRect().right : 0; el.style.left = r + 'px';
  if(!el.firstChild) el.innerHTML = `<div class="pkb-in" data-pk-prog><i class="pk-spin" aria-hidden="true"></i><b>Kai is shopping your scope</b>
    <div class="pk-bar"><span class="pk-fill"></span></div><span class="pk-n"></span><button type="button" class="link pkb-skip" data-act="md-watch" title="Open the run window">Watch</button><button type="button" class="link pkb-skip2" data-act="pk-demo-ready" title="Demo only: skip the wait">Skip →</button></div>`;
  pkPaint();
}
function pkPaint(){   // just the moving parts, so nothing else re-renders under the user
  const P = S.picks, T = taskCount(NEEDS), done = Math.floor(P.p * T), left = Math.max(1, Math.ceil(PK_MIN * (1 - P.p)));
  const tiles = document.querySelectorAll('.pkg-t'), td = Math.floor(P.p * tiles.length);
  tiles.forEach((t, i) => { t.classList.toggle('done', i < td); t.classList.toggle('now', i === td); });
  document.querySelectorAll('[data-pk-prog]').forEach(el => {
    const f = el.querySelector('.pk-fill'); if(f) f.style.width = `${Math.round(P.p * 100)}%`;
    const t = el.querySelector('.pk-n'); if(t) t.textContent = `${done} of ${T} tasks`;   // demo: no time estimate
  });
  mdPaintRun();   // the run window's clock, and icons filling in on Models
}
function pkChangeDemo(){   // demo: someone edits the scope after picks were made
  const P = S.picks, pool = firstPerTask(NEEDS.filter(n => n.pick && !n.of && !multiOpt(n) && n.qty >= 10 && !P.changed.has(tkOf(n))));
  const seen = new Set(), ts = pool.filter(n => !seen.has(n.room) && seen.add(n.room)).slice(0, 3);
  if(!ts.length){ toast('Every task already shows a scope change.'); return; }
  ts.forEach(n => { const old = n.qty; n.qty = Math.round(old * 1.15); P.changed.set(tkOf(n), `${qtyText(n.cat, old)} → ${qtyText(n.cat, n.qty)}`); });
  S.tkRank.clear(), S.youSet = null; render();
  toast(`Scope changed on ${ts.length} ${ts.length === 1 ? 'task' : 'tasks'} (demo): ${ts.map(n => `${esc(ROOM[n.room].name)} ${esc(n.task.toLowerCase())}`).join(', ')}.`);
}
/* While Kai shops: every task as a tile, in the left panel's order, its product
   appearing as the run reaches it. Just to watch; nothing to click. */
const pkRoomIx = n => ROOMS.findIndex(r => r.id === (n.room || (n.of && need(n.of).room)));
const pkOrder = () => firstPerTask(NEEDS).slice().sort((a, b) => (pkRoomIx(a) - pkRoomIx(b)) || (leftIx(a) - leftIx(b)));   // Option C: room by room, as the run window fills in
function pkGenGrid(){
  const ts = pkOrder(), done = Math.floor(S.picks.p * ts.length);
  return `<div class="pkg" aria-hidden="true">${ts.map((n, i) => { const p = n.pick && CATALOG[n.pick];
    return `<div class="pkg-t${i < done ? ' done' : i === done ? ' now' : ''}${p ? '' : ' none'}">
      <div class="pkg-im">${p ? `<img src="${ART.product(p)}" alt="" loading="lazy">` : '<span class="pkg-x">No match yet</span>'}<i class="pk-spin"></i></div>
      <span class="pkg-k">${esc(ROOM[n.room].name)} · ${esc(n.task)}</span>
      <span class="pkg-nm">${p ? esc(shortName(p)) : '&nbsp;'}</span><span class="pkg-sk"></span></div>`; }).join('')}</div>`;
}
const pkGenCard = T => `<section class="pk-card pk-gen pk-slim"><span class="pk-k"><i class="pk-spin" aria-hidden="true"></i>Picking products</span>
  <button type="button" class="link pk-skip" data-act="pk-demo-ready" title="Demo only: skip the wait">Skip →</button><h2>Your selections are on the way</h2><p>Matching ${T} tasks against the ${esc(TEMPLATE_NAME)} template and your information. Leave anytime; we’ll ping you when it’s done.</p></section>`;
/* The card that asks for picks, shows them being made, or says they're ready.
   where: 'shop' | 'review' | 'scope' */
function pkCardHtml(where){
  const P = S.picks, T = taskCount(NEEDS), rooms = new Set(NEEDS.map(n => n.room)).size;
  const rms = ROOMS.filter(r => NEEDS.some(n => n.room === r.id)), measured = rms.filter(r => r.w && r.h && NEEDS.filter(n => n.room === r.id).every(n => n.qty && n.src)).length;
  const depts = [...new Set(NEEDS.map(n => DEPT[n.cat]))], allowed = depts.filter(d => DEPT_ALLOW[d]).length;
  const chk = (ok, txt) => `<li class="${ok ? 'ok' : 'warn'}"><span>${ok ? '✓' : '!'}</span>${txt}</li>`;
  if(P.st === 'none' && where === 'shop') return mdStartHtml();   // Option C: Let Kai handle the shopping
  if(P.st === 'none') return `<section class="pk-card${where === 'scope' ? ' pk-scope' : ''}">
      <span class="pk-k">Product selections</span>
      <h2>${where === 'scope' ? 'Done building the scope?' : where === 'review' ? 'Orders start with Kai’s selections' : 'Let Kai shop the whole scope'}</h2>
      <p>${where === 'scope' ? 'Kai shops it for you: a' : 'A'} product for every task, matched from your scope, the ${esc(TEMPLATE_NAME)} template and your information.${where === 'review' ? ' Your orders build from those.' : ''}</p>
      <ul class="pk-chk">${chk(true, `<b>${T} tasks</b> across ${rooms} rooms`)}${chk(measured === rms.length, `<b>${measured} of ${rms.length} rooms</b> have measurements`)}${chk(allowed === depts.length, `<b>${allowed} of ${depts.length} departments</b> have allowances`)}</ul>
      ${pkSrcForm()}
      <div class="pk-acts"><button type="button" class="btn pri lg" data-act="pk-start">Run Kai shopping on this scope</button></div></section>`;
  if(P.st === 'gen' && where === 'shop') return pkGenCard(T) + pkGenGrid();
  if(P.st === 'gen'){
    return `<section class="pk-card pk-gen${where === 'scope' ? ' pk-scope' : ''}">
      <span class="pk-k"><i class="pk-spin" aria-hidden="true"></i>Picking products</span>
      <h2>Your selections are on the way</h2>
      <p>Matching ${T} tasks against the ${esc(TEMPLATE_NAME)} template and your information. Follow along below, or leave anytime; we’ll ping you when it’s done.${P.changed.size ? ` <b>${P.changed.size} scope ${P.changed.size === 1 ? 'change' : 'changes'}</b> since you started can be refreshed after.` : ''}</p></section>`; }
  // ready: only Scope shows a card, to say so and to offer a refresh
  if(where !== 'scope') return '';
  const ch = P.changed.size, rf = P.refresh.size;
  return `<section class="pk-card pk-scope pk-ready">
      <span class="pk-k ok">✓ Product selections ready</span>
      <p>Made from this scope on ${esc(P.at)}.${ch ? ` <b>${ch} ${ch === 1 ? 'task has' : 'tasks have'} changed since</b>.` : ''}</p>
      <div class="pk-acts">${ch ? (rf ? `<span class="pk-ref"><i class="pk-spin"></i>Refreshing ${rf} ${rf === 1 ? 'task' : 'tasks'}…</span>` : `<button type="button" class="btn pri" data-act="pk-refresh">Refresh ${ch} changed ${ch === 1 ? 'task' : 'tasks'} · about ${PK_REF_MIN} min</button>`) : ''}<button type="button" class="btn" data-act="screen" data-v="shop">Open Shop →</button></div></section>`;
}
const pkAt = () => '';   // demo: the "Selections from <time>" stamp is gone from the page headers
/* Before the run, the stores and shopping method are laid out in full: they shape every pick */
/* Demo: where Kai shops and how you get things, picked from lists (Lowe's-style), never typed in free.
   Delivery: the job site or another saved address. In store: a ZIP from a search. Each store: a branch from its list. */
const SRC_ADDRS = () => [{t: 'Job site', a: PROP.addr}, {t: 'Kai warehouse', a: '1210 Castle St, Wilmington, NC 28401'}, {t: 'FloorWorks shop', a: '402 N 23rd St, Wilmington, NC 28405'}, {t: 'Office', a: '201 N Front St, Wilmington, NC 28401'}];
const SRC_ZIPS = [['28401', 'Wilmington, NC'], ['28403', 'Wilmington, NC'], ['28405', 'Wilmington, NC'], ['28409', 'Wilmington, NC'], ['28411', 'Porters Neck, NC'], ['28451', 'Leland, NC'], ['28480', 'Wrightsville Beach, NC']];
const STORE_ADDR = {hd: ['3501 Oleander Dr, Wilmington, NC 28403', '1110 New Pointe Blvd, Leland, NC 28451'], low: ['3500 Oleander Dr, Wilmington, NC 28403', '8111 Market St, Wilmington, NC 28411'],
  fd: ['352 S College Rd, Wilmington, NC 28403'], fer: ['2701 Market St, Wilmington, NC 28403']};
let SRC_ED = null, SRC_Q = '';   // which picker is open: 'addr' | 'near' | 'st:<store>'
const zipName = z => (SRC_ZIPS.find(x => x[0] === z) || [z, ''])[1];
function srcList(){
  const c = S.src, q = SRC_Q.trim().toLowerCase();
  const radio = (on, act, val, title, sub, meta) => `<button type="button" class="pkx-o${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="${act}" data-v="${esc(val)}"><i aria-hidden="true"></i><span><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}${meta ? `<em>${meta}</em>` : ''}</span></button>`;
  if(SRC_ED === 'addr'){ const xs = SRC_ADDRS().filter(x => !q || (x.t + ' ' + x.a).toLowerCase().includes(q));
    return xs.length ? xs.map(x => radio(x.a === c.addr, 'srcx-addr', x.a, esc(x.t), esc(x.a))).join('') : '<p class="pkx-none">No saved address matches. Addresses are added in the job’s Overview.</p>'; }
  if(SRC_ED === 'near'){ const xs = SRC_ZIPS.filter(([z, nm]) => !q || z.startsWith(q) || nm.toLowerCase().includes(q));
    return xs.length ? xs.map(([z, nm]) => radio(z === c.near, 'srcx-near', z, z, esc(nm))).join('') : '<p class="pkx-none">No stores near that ZIP. Try another.</p>'; }
  if(SRC_ED && SRC_ED.startsWith('st:')){ const k = SRC_ED.slice(3);
    return STORE_OPTS[k].map(([nm], j) => radio((c.store[k] || 0) === j, 'srcx-store', k + ':' + j, esc(nm), esc(STORE_ADDR[k][j] || ''), `${miFor(k, j)} mi · Open until 9 PM`)).join(''); }
  return '';
}
function srcPicker(title, ph, alt){   // the open picker: back, a search, the list
  return `<div class="pkx"><div class="pkx-hd"><button type="button" class="pkx-back" data-act="srcx-close">‹ ${title}</button>${alt || ''}</div>
    ${ph ? `<label class="pkx-q">${IC.search}<input type="text" data-srcq value="${esc(SRC_Q)}" placeholder="${ph}" aria-label="${ph}" autocomplete="off"></label>` : ''}
    <div class="pkx-l" role="radiogroup" data-srcl>${srcList()}</div></div>`;
}
function pkSrcForm(){
  const c = S.src, dOn = shipOn(), pOn = pickOn(), onSup = k => c.ret === 'all' || c.ret.includes(k);
  const stores = SUP_KEYS.map(k => { const sp = SUPPLIERS[k], on = onSup(k);
    return `<label class="pks-st${on ? ' on' : ''}" title="${esc(sp.name)}"><input type="checkbox" data-src="retx" value="${k}"${on ? ' checked' : ''}><span class="pks-ck" aria-hidden="true">${on ? '✓' : ''}</span>${sp.logo ? supLogo(k) : `<b>${esc(sp.name)}</b>`}</label>`; }).join('');
  const addrT = (SRC_ADDRS().find(x => x.a === c.addr) || {t: ''}).t;
  const way = (v, on, name, sum, ed) => `<div class="pks-way${on ? ' on' : ''}"><label><input type="checkbox" data-src="mode" value="${v}"${on ? ' checked' : ''}><span class="pks-ck" aria-hidden="true">${on ? '✓' : ''}</span><i>${TL_IC[v === 'ship' ? 'truck' : 'store']}</i><b>${name}</b></label>
    ${on ? `<span class="pks-sum">${sum}</span>${SRC_ED === ed ? '' : `<button type="button" class="link pks-chg" data-act="srcx-open" data-ed="${ed}">Change</button>`}` : ''}</div>
    ${on && SRC_ED === ed ? (ed === 'addr' ? srcPicker('Change address', 'Search saved addresses', '') : srcPicker('Change location', 'ZIP code', `<button type="button" class="link" data-act="srcx-near" data-v="${PROP.zip}">Use job site</button>`)) : ''}`;
  const brs = pOn ? SUP_KEYS.filter(k => onSup(k) && supOk(k)).map(k => { const sp = SUPPLIERS[k], os = STORE_OPTS[k], i = c.store[k] || 0, ed = 'st:' + k;
    return `<div class="pks-br2"><span class="pks-lg">${sp.logo ? supLogo(k) : `<b>${esc(sp.name)}</b>`}</span><span class="pks-sum"><b>${esc(os[i][0])}</b> · ${miFor(k, i)} mi</span>${os.length > 1 && SRC_ED !== ed ? `<button type="button" class="link pks-chg" data-act="srcx-open" data-ed="${ed}">Change</button>` : ''}</div>
      ${SRC_ED === ed ? srcPicker(`Change ${esc(sp.name)} store`, '', '') : ''}`; }).join('') : '';
  return `<div class="pk-src">
    <div class="pks-row"><span class="pks-k">Shop from</span><div class="pks-stores">${stores}</div></div>
    <div class="pks-row"><span class="pks-k">Get it by</span><div class="pks-ways">${way('ship', dOn, 'Delivery', `to <b>${esc(addrT || 'Address')}</b> · ${esc(c.addr)}`, 'addr')}${way('pickup', pOn, 'In store', `near <b>${esc(c.near)}</b> · ${esc(zipName(c.near))}`, 'near')}</div></div>
    ${brs ? `<div class="pks-row"><span class="pks-k">Stores</span><div class="pks-brs2">${brs}</div></div>` : ''}</div>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-act^="srcx-"]'); if(!t) return;
  const c = S.src, a = t.dataset.act;
  if(a === 'srcx-open'){ SRC_ED = t.dataset.ed; SRC_Q = ''; }
  else if(a === 'srcx-close') SRC_ED = null;
  else if(a === 'srcx-addr'){ c.addr = t.dataset.v; SRC_ED = null; }
  else if(a === 'srcx-near'){ c.near = t.dataset.v; SRC_ED = null; }
  else if(a === 'srcx-store'){ const [k, j] = t.dataset.v.split(':'); c.store[k] = +j; SRC_ED = null; }
  render();
  if(a === 'srcx-open'){ const q = document.querySelector('[data-srcq]'); if(q) q.focus(); }
});
document.addEventListener('input', e => {   // searching a picker redraws just its list
  if(!e.target.matches || !e.target.matches('[data-srcq]')) return;
  SRC_Q = e.target.value; const l = document.querySelector('[data-srcl]'); if(l) l.innerHTML = srcList();
});
// Shop's sticky bar: the scope changes waiting for a refresh
function pkBarHtml(){
  const P = S.picks, ch = P.changed.size, rf = P.refresh.size; if(!ch) return '';
  return rf ? `<span class="sb-pk"><i class="pk-spin"></i>Refreshing ${rf} ${rf === 1 ? 'task' : 'tasks'}…</span>`
    : `<button type="button" class="sb-pk" data-act="pk-refresh" title="New selections for just the tasks whose scope changed · about ${PK_REF_MIN} min"><b>${ch} ${ch === 1 ? 'task' : 'tasks'} changed</b> since selections · Refresh</button>`;
}
function shopBarHtml(){
  if(!picksReady() || $('#shop').classList.contains('q-mode')) return '';
  const all = NEEDS, got = all.filter(n => n.pick).length, pct = Math.round(got / all.length * 100);
  const todo = firstPerTask(all.filter(n => !n.pick && !isGC(n))), rid = S.sel.kind === 'room' && S.sel.room !== 'all' ? S.sel.room : null;
  const rs = rid && all.filter(n => n.room === rid), rGot = rs ? rs.filter(n => n.pick).length : 0;
  const total = all.reduce((a, n) => a + needTotal(n), 0);
  const list = !S.todoOpen ? '' : `<div class="sb-pop" role="dialog" aria-label="Still to pick">
      <div class="sb-pop-hd"><b>Still to pick</b><span>${todo.length} ${todo.length === 1 ? 'task' : 'tasks'}</span></div>
      <div class="sb-pop-list">${ROOMS.filter(r => todo.some(n => n.room === r.id)).map(r => `<div class="sb-pr"><span class="sb-prn">${esc(r.name)}</span>${todo.filter(n => n.room === r.id).map(n => `<button type="button" class="sb-pt" data-act="sb-go" data-id="${n.id}"><span><b>${esc(taskLabel(n))}</b><span>${esc(n.opt || CAT_INFO[n.cat].label)} · ${qtyText(n.cat, n.qty)}</span></span><i>Shop →</i></button>`).join('')}</div>`).join('')}</div>
      <div class="sb-pop-ft"><button type="button" class="link" data-act="sb-filter">${S.filter === 'todo' ? 'Show everything in the list' : 'Show only these in the list'}</button></div></div>`;
  /* One row, left to right: how far along (status), what's missing (the next thing to act on), then Review order (the main action) */
  const miss = (() => {
    if(!todo.length) return '<span class="sb-done">✓ Every task has a product</span>';
    const n = todo.length, f = todo.slice().sort((a, b) => leftIx(a) - leftIx(b))[0];
    const cnt = `<b class="sb-miss-n"><i class="sb-x" aria-hidden="true"></i><span><span class="sb-cnt">${n}</span> missing</span></b>`;
    return S.filter === 'todo'
      ? `<div class="sb-miss on">${cnt}<span class="sb-miss-s">Showing only these</span><button type="button" class="link sb-miss-x" data-act="sb-filter">Show all</button></div>`
      : `<button type="button" class="sb-miss" data-act="sb-missing" data-id="${f.id}" title="See every task still missing a product">${cnt}<span class="sb-miss-s">${esc(ROOM[f.room].name)} · ${esc(taskLabel(f))}</span><span class="sb-miss-go" aria-hidden="true">→</span></button>`;
  })();
  return `<div class="shop-bar">${list}<div class="sb-in sb2">
    <div class="sb-prog"><span class="sb-pt1"><b>${got} of ${all.length}</b> have a product</span>
      <div class="sb-track" role="progressbar" aria-label="Items with a product" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>${rs ? `<span class="sb-room">${esc(ROOM[rid].name)} ${rGot}/${rs.length}</span>` : ''}</div>
    ${miss}
    ${pkBarHtml()}<span class="sb-sp"></span>
    <button type="button" class="btn pri sb-rv" data-act="screen" data-v="review">Review order<span class="sb-rv-tot"> · <span class="num">${money(total)}</span></span> →</button>
  </div></div>`;
}
document.addEventListener('click', e => { if(S.todoOpen && !e.target.closest('.shop-bar')){ S.todoOpen = false; if(S.screen === 'shop') renderWork(); } });
/* Money in page and section heads sits at the right edge, lined up with each task's allowance */
const pgTot = v => `<span class="pg-tot"><span class="k">Materials</span><b class="num">${money(v)}</b></span>`;
const secTot = ns => `<b class="rm-tot num">${money(ns.reduce((a, n) => a + needTotal(n), 0))}</b>`;
let SRC_HD = false, REF_SW = false;   // REF_SW: the side pane's title menu is open
const hdSrc = () => SRC_HD && picksReady() ? srcHtml() : '';   // demo: hidden until products are picked
function renderWork(resetScroll){
  const el = $('#work'), main = el.querySelector('.work-main'), keep = resetScroll ? 0 : (main ? main.scrollTop : 0);
  const needs = selNeeds();
  const hadBoard = el.classList.contains('has-board');   // only slide the board in when it first opens
  const anyBoard = S.ref.open.length > 0 || !!S.ref.page || !!S.pair;
  el.classList.toggle('has-board', anyBoard);
  el.classList.toggle('full', anyBoard && S.ref.full);
  el.classList.toggle('board-left', anyBoard && S.ref.side === 'left');
  el.style.setProperty('--bw', S.ref.w + 'px');
  { const ps0 = curPanes(); SRC_HD = picksReady() && stackSel() && !(ps0.length === 2 && ps0.includes('shop')) && !(S.ref.full || S.pair); }   // the page header carries Delivery & stores
  const guided = picksReady() && S.g.on && !tabPageOn() && !S.pair;
  $('#shop').classList.toggle('q-mode', guided);
  const body = !picksReady() && !tabPageOn() && !(pkGen() && S.sel.kind === 'room') ? `<div class="pk-wrap">${pkCardHtml('shop')}</div>` : guided ? guidedHtml() : stackSel() ? roomHtml(needs)
    : `${headHtml(needs)}${S.sel.kind === 'type' && firstPerTask(selNeeds()).length > 1 ? `<div class="td-wrap">${typeDecisionHtml(S.sel.cat, true)}</div>` : ''}${bannersHtml(needs)}${ctxHtml(needs)}${pickHtml(needs)}${toolsHtml(needs)}<div class="grid" id="grid">${gridHtml(needs)}</div>`;
  const ps = curPanes(), shopT = ps.length === 2 && ps.includes('shop') ? `<div class="pane-hd shelf-t"><h2 class="pane-t">Shop</h2>${picksReady() ? srcHtml() : ''}</div>` : S.ref.full || S.pair || SRC_HD || !picksReady() ? '' : `<div class="src-pin">${srcHtml()}</div>`;
  el.innerHTML = `<div class="work-main">${shopT}${body}${shopBarHtml()}</div>
    ${boardHtml(tabRefOn() ? NEEDS : needs)}`;
  renderDetail(S.detailFor ? [need(S.detailFor)] : needs);
  el.querySelector('.work-main').scrollTop = keep;
  if(hadBoard){ const bd = el.querySelector('.board'); if(bd) bd.classList.add('still'); }
  if(S.ref.flash){ const sec = el.querySelector(`[data-sec="${S.ref.flash}"]`); if(sec) sec.scrollIntoView({block: 'nearest'}); S.ref.flash = null; }
  if(S.ref.page === 'scope'){ const t = el.querySelector('.pg-task.on'); if(t) t.scrollIntoView({block: 'nearest'}); }
  renderBar();   // a Media / Floorplan tab stays lit only while it fills the page
  sbAnimate();
  el.querySelectorAll('.rcar').forEach(c => { const tr = c.querySelector('.rcar-track'); tr.style.scrollBehavior = 'auto'; tr.scrollLeft = S.car[c.dataset.car] || 0; tr.style.scrollBehavior = ''; carSync(c); });
  shPopPlace();
  mdAfter();   // Models: light the current decision; keep the run window placed
}
/* Delivery & pickup, for the whole job: KaiWeb's control, top right of Shop. */
const PIN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="6.5" r="1.8" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
function retName(){ const r = S.src.ret; return r === 'all' ? 'All stores' : r.length === 1 ? SUPPLIERS[r[0]].name : `${r.length} stores`; }
function srcHtml(){
  const c = S.src, dOn = shipOn(), pOn = pickOn();
  const ck = (attr, on, txt, cls) => `<label class="src-opt${cls ? ' ' + cls : ''}"><input type="checkbox" ${attr}${on ? ' checked' : ''}><span>${txt}</span></label>`;
  const inp = (k, ph, lbl) => `<span class="src-in">${IC.search}<input type="text" data-src="${k}" value="${esc(c[k])}" placeholder="${ph}" aria-label="${lbl}" autocomplete="off"></span>`;
  return `<div class="src${c.open ? ' open' : ''}">
    <button type="button" class="src-chip src-sum" data-act="src-open" aria-expanded="${c.open}" aria-haspopup="dialog" title="Change delivery and stores · set once for the job">${(() => {
      /* what's actually chosen, readable at a glance: where deliveries go, and which stores */
      const rets = (c.ret === 'all' ? SUP_KEYS : c.ret).filter(supOk);
      const br = k => { const t = STORE_OPTS[k][c.store[k] || 0][0].replace(/^Wilmington( · )?\s*/, ''); return t || 'Wilmington'; };
      // the logo is enough; branches are in the menu. Stores without a logo file get a plain name tile for now.
      const st = k => `<span class="src-st" title="${esc(SUPPLIERS[k].name)} · ${esc(STORE_OPTS[k][c.store[k] || 0][0])}">${SUPPLIERS[k].logo ? supLogo(k) : `<span class="sup-mark">${esc(SUPPLIERS[k].name)}</span>`}</span>`;
      /* Option C, short: Pick up · Deliver to 3484 South Main Street · the stores' logos */
      const dot = '<i class="src-dot" aria-hidden="true">·</i>';
      /* Shop as a side panel (another page on its left): just Pick up · Delivery · All stores */
      const side = curPanes().length > 1 && curPanes()[0] !== 'shop';
      const stTxt = rets.length === SUP_KEYS.filter(supOk).length ? 'All stores' : rets.length === 1 ? esc(SUPPLIERS[rets[0]].name) : `${rets.length} stores`;
      if(side) return `<span class="src-s">${[pOn ? '<span>Pick up</span>' : '', dOn ? '<span>Delivery</span>' : '', `<span>${stTxt}</span>`].filter(Boolean).join(dot)}</span>
        <svg class="af-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="${c.open ? 'M2.5 7.5L6 4l3.5 3.5' : 'M2.5 4.5L6 8l3.5-3.5'}"/></svg>`;
      return `<span class="src-s">${[pOn ? '<span>Pick up</span>' : '', dOn ? `<span>Deliver to <b>${esc(shortAddr(c.addr))}</b></span>` : '', `<span class="src-sts">${rets.map(st).join('')}</span>`].filter(Boolean).join(dot)}</span>
        <svg class="af-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="${c.open ? 'M2.5 7.5L6 4l3.5 3.5' : 'M2.5 4.5L6 8l3.5-3.5'}"/></svg>`; })()}</button>
    ${c.open ? `<div class="src-pop" role="dialog" aria-label="Delivery and pickup for this job">
      <section><span class="k">Show products from</span>
        ${ck('data-src="ret" value="all"', c.ret === 'all', 'All stores')}
        ${SUP_KEYS.map(k => ck(`data-src="ret" value="${k}"`, c.ret !== 'all' && c.ret.includes(k), esc(SUPPLIERS[k].name))).join('')}</section>
      <section class="${dOn ? '' : 'off'}">${ck('data-src="mode" value="ship"', dOn, '<b>Delivery</b>', 'big')}
        ${dOn ? `<span class="k">Deliver to</span>${inp('addr', 'Search by address', 'Delivery address')}` : ''}</section>
      <section class="${pOn ? '' : 'off'}">${ck('data-src="mode" value="pickup"', pOn, '<b>In store</b>', 'big')}
        ${pOn ? `<span class="k">Stores near</span>${inp('near', 'City, address or ZIP', 'Stores near')}
          <span class="k">Stores</span>${SUP_KEYS.filter(supOk).map(k => `<div class="src-ret"><b>${esc(SUPPLIERS[k].name)}</b>${STORE_OPTS[k].map(([nm], i) => `<label class="src-opt"><input type="radio" name="src-${k}" data-src="store" data-sup="${k}" value="${i}"${(c.store[k] || 0) === i ? ' checked' : ''}><span>${esc(nm)}</span><small>${miFor(k, i)} mi</small></label>`).join('')}</div>`).join('')}` : ''}</section>
      <p class="src-ft">Applies to the whole job: every shelf, product and order.</p>
    </div>` : ''}
  </div>`;
}
function srcSet(t){
  const c = S.src, k = t.dataset.src;
  if(k === 'ret'){
    const v = t.value; let r = c.ret === 'all' ? [] : c.ret.slice();
    r = v === 'all' ? [] : r.includes(v) ? r.filter(x => x !== v) : r.concat(v);
    c.ret = !r.length || r.length === SUP_KEYS.length ? 'all' : SUP_KEYS.filter(x => r.includes(x));   // none, or every one, is all
  }
  if(k === 'mode'){   // unticking the only way left switches to the other, so one is always on
    const has = {ship: shipOn(), pickup: pickOn()}; has[t.value] = t.checked;
    if(!has.ship && !has.pickup) has[t.value === 'ship' ? 'pickup' : 'ship'] = true;
    c.mode = has.ship && has.pickup ? 'both' : has.ship ? 'ship' : 'pickup';
    SUP_KEYS.forEach(x => { S.ful[x] = c.mode === 'ship' ? 'delivery' : c.mode === 'pickup' ? 'pickup' : FUL0[x]; }); S.lineFul = {}; S.ordFul = {};
  }
  if(k === 'retx'){   // a store chip: on or off, keeping at least one
    const cur = c.ret === 'all' ? SUP_KEYS.slice() : c.ret.slice(), r = t.checked ? [...new Set(cur.concat(t.value))] : cur.filter(x => x !== t.value);
    if(!r.length){ t.checked = true; toast('Kai needs at least one store to shop from.'); return; }
    c.ret = r.length === SUP_KEYS.length ? 'all' : SUP_KEYS.filter(x => r.includes(x));
  }
  if(k === 'store') c.store[t.dataset.sup] = +t.value;
  if(k === 'addr' || k === 'near') c[k] = t.value.trim() || (k === 'addr' ? PROP.addr : PROP.zip);
  applyStores(); render();
}
/* Carousel: arrows page by what fits; the count and arrows follow the scroll. */
function carGeo(c){
  const tr = c.querySelector('.rcar-track'), it = tr.firstElementChild;
  const step = it ? it.getBoundingClientRect().width + parseFloat(getComputedStyle(tr).columnGap || 12) : 1;
  const per = it ? Math.max(1, Math.floor((tr.clientWidth + 12) / step + .02)) : (+getComputedStyle(c).getPropertyValue('--per') || 3);   // as many as fit, whatever the card width
  return {tr, per, step, total: tr.querySelectorAll(':scope > :not(.sh-none)').length};
}
function carSync(c){
  const {tr, per, step, total} = carGeo(c);
  const first = Math.min(total, Math.round(tr.scrollLeft / step) + 1), last = Math.min(total, first + per - 1);
  const pg = c.closest('.nb') ? c.closest('.nb').querySelector('.rcar-ft') : c.closest('.shg')?.querySelector('.shg-ak'); if(!pg) return;
  pg.querySelector('.rcar-n').textContent = total ? `${total} ${total === 1 ? 'product' : 'products'}` : +c.dataset.all ? '0 products' : 'Nothing else fits';   // demo: a plain count; the arrows show there's more
  const [prev, next] = pg.querySelectorAll('.rcar-b');
  prev.disabled = first <= 1; next.disabled = last >= total || (tr.scrollLeft > 0 && tr.scrollLeft >= tr.scrollWidth - tr.clientWidth - 2);
  pg.classList.toggle('no-pager', Math.max(total, +c.dataset.all || 0) <= per);   // judged on the whole row, so the search box doesn't move as results narrow
}
document.addEventListener('scroll', e => {
  const tr = e.target.closest && e.target.closest('.rcar-track'); if(!tr) return;
  const c = tr.closest('.rcar'); S.car[c.dataset.car] = tr.scrollLeft; carSync(c); if(S.shSel && c.closest('.shg')) shPopPlace();
}, true);
// the shared products pop-up: a click anywhere else, or Esc, closes it
document.addEventListener('click', e => { if(S.shSel && !e.composedPath().some(x => x.matches && x.matches('.shk-pop, [data-act="sh-sel"]'))) shPopClose(); });
document.addEventListener('keydown', e => { if(e.key === 'Escape' && S.shSel) shPopClose(true); });
addEventListener('resize', () => { if(S.shSel) shPopPlace(); });
function renderGridOnly(){
  const needs = selNeeds();
  $('#grid').innerHTML = gridHtml(needs);
}

/* ═════════════ REVIEW & ORDER ═════════════ */
/* ── Review & order: who buys it, who installs it, where the order came from,
   when it's needed. Mock data; the amounts are the same math as everywhere. */
const ORG_ACCT = JOB.name;                                   // your org's orders bill the job's Kai Pro account
const ORG = 'Your Org';                                      // the buyer name for your own team's orders
const BUYER = {paint: 'FloorWorks'};                         // the painters buy their own paint; your org buys the rest
const buyerOf = n => BUYER[n.cat] || ORG;
const INSTALLER = {cabinet: 'Apex Carpentry', door: 'Apex Carpentry', hardware: 'Apex Carpentry', storage: 'Apex Carpentry', blinds: 'Apex Carpentry',
  counter: 'Stone Bros', tile: 'Stone Bros', shower: 'Stone Bros', floor: 'FloorWorks', paint: 'FloorWorks',
  lighting: 'BrightElectric', ceilingfan: 'BrightElectric', detector: 'BrightElectric', exhaust: 'BrightElectric', appliance: 'BrightElectric'};
const installerOf = n => INSTALLER[n.cat] || 'Unassigned';
const orderSrc = sup => sup === 'fer' ? 'Change Order 1' : 'Original scope';   // the bath fixtures came in with Change Order 1
const NEED_DAYS = {floor: 5, cabinet: 8, door: 9, vanity: 9, shower: 7, paint: 10, exhaust: 11, toilet: 12, lighting: 12, ceilingfan: 12,
  counter: 14, tile: 16, storage: 15, appliance: 18, hardware: 20, blinds: 20, detector: 20};
const neededBy = n => { const d = new Date(TODAY); d.setDate(d.getDate() + (NEED_DAYS[n.cat] || 14)); return d; };
const buyerCode = b => b === ORG ? '' : '-' + b.replace(/[^A-Z]/g, '').slice(0, 3);
function orderLines(){
  const map = new Map();
  // A line swapped at pickup stays on its order as ordered, with the swap noted.
  NEEDS.flatMap(withMore).filter(n => n.pick).forEach(n => {
    const p = CATALOG[n.swap ? n.swap.from : n.pick], o = offerOf(n, p), key = o.sup + '|' + p.sku;
    if(!map.has(key)) map.set(key, {key, p, o, sup: o.sup, buyer: buyerOf(n), needs: []});
    map.get(key).needs.push(n);
  });
  return [...map.values()].map(L => {
    L.qty = L.needs.reduce((a, n) => a + n.qty, 0);
    L.b = buy(L.p, L.qty, L.o);
    L.separate = L.needs.reduce((a, n) => a + buy(L.p, n.qty, L.o).total, 0);
    L.ord = L.sup + '|' + L.buyer;   // one order per supplier and buyer
    const pickup = L.pickup = (S.lineFul[L.key] || S.ordFul[L.ord] || S.ful[L.sup]) === 'pickup';
    L.arrive = pickup ? (L.o.stock >= L.b.n ? TOMORROW : L.o.ship) : L.o.ship;
    L.how = pickup ? (L.o.stock >= L.b.n ? 'Ready for pickup' : 'Ships to the store') : 'Delivery to the job';
    L.backups = [...new Set(L.needs.flatMap(n => n.backups))];
    L.swap = L.needs.find(n => n.swap)?.swap || null;
    L.need = new Date(Math.min(...L.needs.map(n => +neededBy(n))));
    L.late = L.arrive > L.need;
    return L;
  });
}
/* Before you order (merged with Payment): one table after the orders, right
   above "Order all" — how it's paid, the PO numbers, who receives it, the one
   substitution rule, then anything Kai flagged (over allowance is a flag, not a
   stop). */
/* Demo: Review order's "Before you order", from Shop MVP */
function checksHtml(lines){
  const todo = NEEDS.filter(n => !n.pick && !isGC(n)), late = lines.filter(L => L.late);
  const over = NEEDS.filter(isOver), overRooms = ROOMS.filter(r => roomCost(r.id).over);
  const cnt = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`, short = p => esc(p.name.split(/,|\(/)[0].trim());
  const md = d => d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
  const row = (kind, label, count, detail, act) => `<div class="bo-row ${kind}"><span class="bo-ic">${kind === 'info' ? '↻' : kind === 'ok' ? '✓' : '!'}</span>
    <span class="bo-t"><b>${label}${count ? ':' : ''}</b>${count ? ` ${count}` : ''}</span><span class="bo-d">${detail}</span><span class="bo-a">${act || ''}</span></div>`;
  const btn = (act, t, attrs) => `<button class="btn sm" data-act="${act}"${attrs || ''}>${t}</button>`;
  const rows = [row('info', 'Substitution policy', '', 'Only products within template are pre-approved')];
  if(late.length) rows.push(row('warn', 'Arrives late', cnt(late.length, 'item'), late.map(L => `${short(L.p)}: arrives ${md(L.arrive)}, needed ${md(L.need)}`).join(' · '), btn('rv-view', 'View', ` data-key="${late[0].key}"`)));
  if(over.length || overRooms.length) rows.push(row('warn', 'Over allowance', [over.length ? cnt(over.length, 'task') : '', overRooms.length ? cnt(overRooms.length, 'department') : ''].filter(Boolean).join(', '),
    over.map(n => `${esc(n.task)} ${money0(overBy(n))} over`).concat(overRooms.map(r => `${esc(r.name)} ${money0(roomCost(r.id).over)} over`)).join(' · '), btn('fix-review', 'Review')));
  if(todo.length) rows.push(row('warn', 'Missing products', cnt(todo.length, 'task'), todo.map(n => esc(taskLabel(n))).join(', '), btn('fix-todo', 'Choose now')));
  if(rows.length === 1) rows.push(row('ok', 'All clear', '', 'Every task has a product and nothing arrives late'));
  return `<div class="checks bo">${rows.join('')}</div>`;
}
function beforeOrderHtml(){
  const over = NEEDS.filter(isOver), overRooms = ROOMS.filter(r => roomCost(r.id).over);
  const cnt = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
  const row = (k, body, act, cls) => `<div class="pay-row${cls ? ' ' + cls : ''}"><span class="k">${k}</span><span>${body}</span>${act || '<span></span>'}</div>`;
  const rows = [
    row('Pay with', '<b style="color:var(--ink)">Kai Pro account</b> · Net 30 · billed to Main St Renovation', '<button class="link">Change</button>'),
    row('Receives it', `<b style="color:var(--ink)">${TEAM.JR.name}</b> · ${esc(TEAM.JR.role)}`, '<button class="link">Change</button>'),
    row('Substitutions', 'Template products only · anything else asks you first', '<button class="link" data-act="screen" data-v="pickup">See how</button>')];
  if(over.length || overRooms.length) rows.push(row('Over allowance',
    `<b style="color:var(--ink)">${[over.length ? cnt(over.length, 'task') : '', overRooms.length ? cnt(overRooms.length, 'department') : ''].filter(Boolean).join(', ')}</b> · ${over.map(n => `${esc(n.task)} ${money0(overBy(n))} over`).concat(overRooms.map(r => `${esc(r.name)} ${money0(roomCost(r.id).over)} over`)).join(' · ')}`,
    '<button class="link" data-act="fix-review">Review</button>', 'flag'));
  return `<section class="rv-sec"><h2>Before you order</h2><div class="pay">${rows.join('')}</div></section>`;
}
/* ── Purchase order ──
   What you see after Order: the PO itself, as the job's Documents tab shows it
   (Purchase order · supplier). A yellow drafting mat, one white sheet: who it's
   for, where it goes, four facts, then the items banded by supplier with the
   total. With several orders at once, arrows step through them.
   Two states. Draft: what Order now / Order all open — nothing is sent; check
   it, then Place order (present tense: Buyer, Bill to). Sent: placed with the
   supplier, and it can't be cancelled — Print, Export, Share only. */
const poId = k => 'PO-' + String([...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 90000000 + 10000000);
const poRow = k => groupsOf(orderLines()).flatMap(g => g.rows).find(x => x.k === k);
const poTotal = r => r.lines.reduce((a, L) => a + L.b.total, 0);
/* One sheet: a strip saying whether it's a draft (with its own Place order) or
   placed, then the PO itself. */
function poSheetHtml(r){
  const k = r.k, s = SUPPLIERS[r.sup], id = poId(k), arr = new Date(Math.max(...r.lines.map(L => +L.arrive))), total = poTotal(r);
  const ship = r.kind === 'delivery' ? `Ship to: ${esc(JOB.street)}, ${esc(JOB.city)}` : `Deliver to store: ${esc(s.name)}, ${esc(s.store)}`;
  const fact = (fk, v) => `<div class="po-f"><span class="po-fk">${fk}</span><span class="po-fv">${v}</span></div>`;
  const unit = p => perUnit(p) === 'each' ? '' : ` <i>/ ${esc(perUnit(p))}</i>`;
  const line = L => `<div class="po-line">
      <span class="po-th"><img src="${ART.product(L.p)}" alt=""></span>
      <span class="po-nm"><b>${esc(L.p.name)}</b><i>SKU ${esc(L.p.sku)} · For ${L.needs.map(m => `<u>${esc(ROOM[m.room].name)} › ${esc(taskLabel(m))}</u>`).join(', ')}</i></span>
      <span class="po-q">${esc(L.b.label)}</span>
      <span class="po-u">${money(L.o.price)}${unit(L.p)}</span>
      <span class="po-a">${money(L.b.total)}</span></div>`;
  const draft = S.poDraft.has(k);
  const billTo = r.buyer === ORG ? 'Kai Pro account, Net 30' : esc(r.buyer), who = esc(r.buyer === ORG ? ORG_ACCT : r.buyer);
  return `<section class="po-one" data-po="${esc(k)}">
    ${draft ? `<div class="po-strip"><span><b>Draft</b> · nothing sent to ${esc(s.name)} yet</span></div>`
      : `<div class="po-strip sent"><span><b>✓ Placed with ${esc(s.name)} · ${TODAY.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}</b> · a placed order can’t be cancelled</span></div>`}
    <article class="po-sheet${draft ? ' is-draft' : ''}">${draft ? '<span class="po-wm" aria-hidden="true">Draft</span>' : ''}
      <header class="po-hd">
        <div class="po-hd-l"><span class="po-k">Purchase order</span><h1>${who}</h1><span class="po-ship">${ship}</span><span class="po-ship">${draft ? `Buyer: ${who} · Bill to: ${billTo}` : `Bought by ${who} · Billed to ${billTo}`}</span></div>
        <div class="po-facts">
          ${fact('Status', draft ? '<span class="po-pill draft">Draft</span>' : '<span class="po-pill">Sent</span>')}
          ${fact('Source', `From ${esc(orderSrc(r.sup))}`)}
          ${fact('Prepared', TODAY.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}))}
          ${fact(r.kind === 'delivery' ? 'Delivery' : 'At the store', draft ? `${wmd(arr)}, if placed today` : wmd(arr))}
          ${fact('Document ID', `<span class="po-id">${id}</span>`)}
        </div></header>
      <div class="po-note"><p><b>Materials only.</b> Labor for these tasks is paid to the contractor.</p><button type="button" class="po-link" data-act="po-close">Part of the job at ${esc(JOB.street)} ›</button></div>
      <div class="po-tbl">
        <div class="po-line po-hdr"><span class="po-th"></span><span class="po-nm">Item</span><span class="po-q">Qty</span><span class="po-u">Unit price</span><span class="po-a">Amount</span></div>
        <div class="po-band"><span>${esc(s.name)} · ${KIND[r.kind]}</span><b>${money(total)}</b></div>
        ${r.lines.map(line).join('')}
        <div class="po-line po-foot"><span class="po-th"></span><span class="po-nm"><b>Order total</b></span><span class="po-q"></span><span class="po-u"></span><span class="po-a">${money(total)}</span></div>
      </div>
    </article></section>`;
}
/* All the orders on one page: a contents list on the left (sticky; it jumps to
   each PO and marks the one you're reading), the sheets stacked on the right. */
function poJump(k, now){
  const el = $('#rvScroll'), sec = el && [...el.querySelectorAll('.po-one[data-po]')].find(x => x.dataset.po === k); if(!sec) return;
  const bar = el.querySelector('.po-bar'), top = el.scrollTop + sec.getBoundingClientRect().top - el.getBoundingClientRect().top - (bar ? bar.offsetHeight : 0) - 16;
  el.scrollTo({top, behavior: now ? 'auto' : 'smooth'});
}
// the contents list marks the PO you're reading
function poSpy(){
  const el = $('#rvScroll'); if(!el || !el.querySelector('.po-toc')) return;
  const bar = el.querySelector('.po-bar'), line = el.getBoundingClientRect().top + (bar ? bar.offsetHeight : 0) + 120;
  let cur = null; el.querySelectorAll('.po-one[data-po]').forEach(x => { if(x.getBoundingClientRect().top <= line) cur = x.dataset.po; });
  if(!cur) cur = el.querySelector('.po-one[data-po]')?.dataset.po;
  if(el.scrollTop + el.clientHeight >= el.scrollHeight - 4){ const all = el.querySelectorAll('.po-one[data-po]'); cur = all[all.length - 1].dataset.po; }
  el.querySelectorAll('.po-ti').forEach(b => b.classList.toggle('on', b.dataset.k === cur));
}
document.addEventListener('scroll', e => { if(e.target && e.target.id === 'rvScroll') poSpy(); }, true);
/* On the purchase-order page the dark bar keeps only the logo and the address;
   the page's own bar (Orders › Draft purchase orders, Print, Export, Place) moves up into it. */
function poTop(pb){
  const top = $('#poTop'), hb = top && top.closest('.bar'); if(!top) return;
  hb.classList.toggle('po-mode', !!pb);
  if(pb) top.replaceChildren(pb); else top.replaceChildren();
}
function poDocHtml(){
  const R = S.poList.map(poRow).filter(Boolean); if(!R.length){ S.po = null; return ''; }
  const drafts = R.filter(r => S.poDraft.has(r.k)), n = R.length, sum = rs => money(rs.reduce((a, r) => a + poTotal(r), 0));
  const ic = (d) => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const name = drafts.length ? (n === 1 ? 'Draft purchase order' : 'Draft purchase orders') : (n === 1 ? 'Purchase order' : 'Purchase orders');
  const place = drafts.length > 1 ? `<button type="button" class="po-btn go" data-act="po-place-all">Place all ${drafts.length} · ${sum(drafts)}</button>`
    : drafts.length ? `<button type="button" class="po-btn go" data-act="po-place" data-k="${esc(drafts[0].k)}">Place order · ${sum(drafts)}</button>` : '';
  const toc = n < 2 ? '' : `<nav class="po-toc" aria-label="Purchase orders"><span class="po-k">${n} purchase orders</span>
    ${R.map((r, i) => { const s = SUPPLIERS[r.sup], d = S.poDraft.has(r.k);
      return `<button type="button" class="po-ti${r.k === S.po ? ' on' : ''}" data-act="po-jump" data-k="${esc(r.k)}"><i>${String(i + 1).padStart(2, '0')}</i><span><b>${esc(s.name)}</b><em>${KIND[r.kind]}${r.buyer !== ORG ? ` · ${esc(r.buyer)}` : ''}</em></span><span class="po-ti-r"><b>${money0(poTotal(r))}</b><em class="${d ? 'dr' : 'ok'}">${d ? 'Draft' : '✓ Placed'}</em></span></button>`; }).join('')}
    <div class="po-toc-tot"><span>Total</span><b>${sum(R)}</b></div></nav>`;
  return `<div class="po-wrap">
    <div class="po-bar">
      <nav class="po-crumb"><button type="button" data-act="po-close">Orders</button><span aria-hidden="true">›</span><b>${name} · ${n === 1 ? esc(SUPPLIERS[R[0].sup].name) : n}</b></nav>
      <div class="po-acts">
        <button type="button" class="po-btn" data-act="po-print">${ic('<path d="M4.5 6V2.5h7V6M4.5 11.5h-2v-5h11v5h-2M4.5 9.5h7v4h-7z"/>')}Print</button>
        <button type="button" class="po-btn" data-act="po-export" data-id="${n === 1 ? poId(R[0].k) : 'POs-' + JOB.id}">${ic('<path d="M8 2.5v8M4.8 7.5 8 10.7l3.2-3.2M3 13.5h10"/>')}Export</button>
        ${place ? '' : '<button type="button" class="po-btn go" data-act="trk-open">Track orders</button>'}${place || `<button type="button" class="po-btn ink" data-act="po-share">${ic('<path d="M14.5 1.5 7 9M14.5 1.5 10 14.5 7 9 1.5 6z"/>')}Share</button>`}
      </div></div>
    <div class="po-mat"><div class="po-layout${toc ? '' : ' solo'}">${toc}
      <div class="po-sheets">
        ${R.map(poSheetHtml).join('')}
      </div></div></div></div>`;
}
/* An order, laid out like the purchase order it becomes (the PO document in
   Shop with Kai · Layout): who it's from and for, its facts on the right, then
   a table of items in bands with subtotals. It isn't a PO yet, so it says so,
   and it keeps what a cart needs: pickup or delivery, Remove, the photos. */
function orderCard(ord, lines){
  const sup = lines[0].sup, buyer = lines[0].buyer, s = SUPPLIERS[sup], tot = lines.reduce((a, L) => a + L.b.total, 0);
  const np = lines.filter(L => L.pickup).length, nd = lines.length - np, pickup = np >= nd, mixed = np && nd;
  const edit = !S.placed, both = S.src.mode === 'both';
  const lineHow = L => edit && both ? `<div class="seg" role="group" aria-label="Pickup or delivery for this line"><button type="button" class="${L.pickup ? 'on' : ''}" data-act="line-ful" data-key="${L.key}" data-v="pickup" aria-pressed="${L.pickup}">Pickup</button><button type="button" class="${L.pickup ? '' : 'on'}" data-act="line-ful" data-key="${L.key}" data-v="delivery" aria-pressed="${!L.pickup}">Delivery</button></div>` : `<span class="how-t">${L.pickup ? 'Pickup' : 'Delivery'}</span>`;
  // The tasks a line is for: "For Kitchen › Cabinets · 14 LF", with the task's contractor in the
  // Contractor column on the same row. Each opens in Scope. Long lists fold to two.
  const tasks = L => {
    const open = S.rvMore.has(L.key), many = L.needs.length > 3, show = many && !open ? L.needs.slice(0, 2) : L.needs;
    return `<span class="ots">${show.map(n => `<button type="button" class="ot" data-act="rv-task" data-id="${n.xof || n.id}" title="Open ${esc(n.task)} in Scope"><span class="ot-t"><i>For</i><span class="ot-n"><u>${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))}</u> <span class="ot-q">· ${qtyText(n.cat, n.qty)}</span></span></span><span class="ot-c">${esc(installerOf(n))}</span></button>`).join('')}${many ? `<button type="button" class="ot-more" data-act="rv-more" data-key="${L.key}">${open ? 'Show fewer' : `+${L.needs.length - 2} more`}</button>` : ''}</span>`;
  };
  // The out-of-stock rule shows only where a line has its own; the team's is the default and needs no word.
  const own = L => L.needs.some(n => n.sub);
  const md = d => d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
  const unit = p => perUnit(p) === 'each' ? 'ea' : perUnit(p);
  const row = L => `<div class="oline${L.late ? ' late' : ''}" data-key="${L.key}">
      <img src="${ART.product(L.p)}" alt="">
      <span class="tx"><b>${esc(L.p.name)}</b><span class="o-meta">SKU ${esc(L.p.sku)} · Needed by ${md(L.need)}</span>${tasks(L)}
        ${L.late ? `<span class="late-ln">! <b>Arrives after it’s needed</b> · arrives ${wmd(L.arrive)} · needed by ${wmd(L.need)}</span>` : ''}
        ${L.swap ? `<span class="bk">Swapped at pickup → ${esc(CATALOG[L.swap.to].name)}${L.swap.co ? ' · in the next change order' : L.swap.pre ? ' · pre-approved substitution' : ' · no change order'}</span>`
          : own(L) ? `<span class="own-ln">${subLineHtml(L.needs, 'If it’s out: ')}</span>` : ''}</span>
      <span class="q"><b>${L.b.label}</b>${L.b.sub ? `<i>${L.b.sub}</i>` : ''}</span>
      <span class="up"><b class="num">${money(L.o.price)}</b><i> / ${unit(L.p)}</i></span>
      <span class="how">${lineHow(L)}</span>
      <span class="a"><b class="num">${money(L.b.total)}</b>${edit ? `${L.swap || own(L) ? '' : `<button type="button" class="ln-q" data-act="sub-open" data-ids="${L.needs.map(n => n.id).join(',')}" title="What happens if it's out of stock: ${esc(SUB_OPTS[SUB_TEAM].short.toLowerCase())}, the team's setting">If it’s out…</button>`}<button type="button" class="ln-rm" data-act="line-rm" data-key="${L.key}" title="Take ${esc(L.p.name.split(/,|\(/)[0].trim())} off the list${L.needs.length > 1 ? ` in ${L.needs.length} rooms` : ''}">${TRASH}Remove</button>` : ''}</span></div>`;
  const groups = new Map();
  lines.slice().sort((a, b) => a.arrive - b.arrive).forEach(L => { const k = L.how + '|' + L.arrive.toDateString(); if(!groups.has(k)) groups.set(k, {L0: L, items: []}); groups.get(k).items.push(L); });
  const items = [...groups.values()].map(g => `<div class="when"><b>${esc(g.L0.how)}</b><span>${rel(g.L0.arrive) === 'tomorrow' ? 'Tomorrow, 7 AM' : wmd(g.L0.arrive)}</span><span>· ${g.items.length} ${g.items.length === 1 ? 'item' : 'items'}</span><span class="when-amt num">${money(g.items.reduce((a, L) => a + L.b.total, 0))}</span></div>${g.items.map(row).join('')}`).join('');
  const po = `PO-${JOB.id.split('-')[1]}-${sup.toUpperCase()}${buyerCode(buyer)}`;
  const status = S.placed ? 'Submitted' : 'Not submitted yet';   // and until then, Buyer / Bill to rather than Bought by / Billed to
  const placedTrack = S.placed ? `<div class="track"><span class="done">Submitted</span><span>${pickup ? 'Ready tomorrow 7 AM' : 'Shipped'}</span><span>${pickup ? 'Picked up' : 'Delivered'}</span></div>` : '';
  return `<div class="order" id="ord-${ord.replace('|', '-').replace(/\W/g, '')}" data-ord="${ord}">
    <div class="order-hd po-hd">
      <div class="po-l"><span class="k">${S.placed ? 'Order' : 'Order · not submitted yet'}</span>
        <h3>${monoHtml(s)}${esc(s.name)}</h3>
        <p>${S.placed ? 'Bought by' : 'Buyer:'} <b>${esc(buyer)}</b> · ${S.placed ? 'Billed to' : 'Bill to'}: ${buyer === ORG ? `${esc(ORG_ACCT)} account` : `${esc(buyer)}’s account`}</p>${placedTrack}</div>
      <dl class="po-meta${S.placed ? ' n3' : ''}">
        <div><dt>Status</dt><dd><span class="po-st${S.placed ? ' ok' : ''}"><i></i>${status}</span></dd></div>
        ${S.placed ? `<div><dt>PO number</dt><dd>${po}<small>Order #${4400000 + JOB.id.length * 1371 + sup.charCodeAt(0) * 97 + buyer.length}</small></dd></div>` : ''}<!-- no PO number until it's submitted: it would read as already sent -->
        <div><dt>Amount</dt><dd><b class="num">${money(tot)}</b><small>${lines.length} ${lines.length === 1 ? 'line' : 'lines'} · before tax</small></dd></div>
      </dl></div>
    <div class="ful">${!edit || !both ? '' : `<div class="seg" title="For every line in this order"><button type="button" class="${!mixed && pickup ? 'on' : ''}" data-act="ful" data-ord="${ord}" data-v="pickup">Pickup</button><button type="button" class="${!mixed && !pickup ? 'on' : ''}" data-act="ful" data-ord="${ord}" data-v="delivery">Delivery</button></div>`}
      <span class="tx">${mixed ? `<b>Pickup and delivery</b><span>${np} ${np === 1 ? 'line' : 'lines'} for pickup at ${esc(s.store)} · ${nd} delivered to ${esc(shortAddr(S.src.addr))}</span>` : pickup ? `<b>Pickup at ${esc(s.store)}</b><span>${s.mi} mi from the job</span>` : `<b>Delivery to ${esc(shortAddr(S.src.addr))}</b><span>Free over $45</span>`}</span></div>
    <div class="po-cols"><span>Item · for task</span><span>Contractor</span><span class="r">Qty</span><span class="r">Unit price</span><span>${edit && both ? 'Pickup or delivery' : 'Gets there by'}</span><span class="r">Amount</span></div>
    ${items}</div>`;
}
/* ── Timeline at the top of Review ──
   One row per purchase: a store, one way of getting it (pickup, ships to the
   store, delivery), one arrival day. Each row runs from today (the yellow dot:
   submitting orders today) to the day it arrives (truck or store), then the
   buffer before the tasks it's for need it (the photos, on each task's
   Needed-by day). A hollow circle marks the latest day you could still order
   and keep the buffer. Red means it arrives after a task needs it. The top row
   counts the tasks that need materials each day. The left panel picks what
   the timeline shows: everything, a type, or one task. */
const BUFFER = 2;   // days a product should be in hand before its task needs it
const dayN = d => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - TODAY) / 864e5);
const dayAt = i => { const d = new Date(TODAY); d.setDate(d.getDate() + i); return d; };
const TL_IC = {
  site: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13.6 9.2 7.4"/><path d="M7.4 5.6 10 3l1.4-.4 2 2-.5 1.3-1.6-.4-1.6 1.6z" fill="currentColor"/><path d="M13 13.6 7.2 7.8"/><path d="M7.2 7.8a2.7 2.7 0 0 1-3.6-3.5l1.7 1.7 1.2-.3.3-1.2-1.7-1.7a2.7 2.7 0 0 1 3.5 3.6"/></svg>',
  walk: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="2.6" r="1.3" fill="currentColor" stroke="none"/><path d="M8.6 5.2 7 9.4l2.6 2.2.8 3M7 9.4 5.6 14.4M8.6 5.2l2.4 2.4 2 .4M8.6 5.2 6 6.4 5 8.6"/></svg>',
  truck: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M1.5 4h8v7h-8zM9.5 6.5h3l2 2.5v2h-5z"/><circle cx="4.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></svg>',
  store: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M2 6.5 3.2 2.5h9.6L14 6.5M2.8 6.5v7h10.4v-7M2 6.5h12M6.2 13.5v-4h3.6v4"/></svg>',
  cart: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 2h2l1.6 8h7.6l1.6-5.6H4.3"/><circle cx="6" cy="13" r="1.1" fill="currentColor"/><circle cx="12" cy="13" r="1.1" fill="currentColor"/></svg>'
};
const inSel = n => {
  const sl = S.sel;
  if(sl.kind === 'need') return n.id === sl.id || n.xof === sl.id || n.of === sl.id;
  if(sl.kind === 'type') return n.cat === sl.cat;
  if(sl.kind === 'dept') return DEPT[n.cat] === sl.dept;
  if(sl.kind === 'crew') return crew(n) === sl.crew;
  return sl.room === 'all' || n.room === sl.room;
};
const selAll = () => S.sel.kind === 'room' && S.sel.room === 'all';
function selName(){
  const sl = S.sel;
  if(sl.kind === 'need'){ const n = need(sl.id); return n ? `${esc(taskLabel(n))} · ${esc(ROOM[n.room].name)}` : ''; }
  if(sl.kind === 'type') return esc(CAT_INFO[sl.cat].label);
  if(sl.kind === 'dept') return esc(sl.dept);
  if(sl.kind === 'crew') return esc(sl.crew);
  return sl.room === 'all' ? '' : esc(ROOM[sl.room].name);
}
/* Hovering a photo or a day's task count opens a card: the day it's needed,
   each task with its product and price, and how it gets there (red if late). */
const TL_POP = {};
function popHtml(d, items, foot, bad){
  return `<div class="tp-hd">Needed ${longDay(dayAt(d))}</div>${items.map(it => `<div class="tp-row">${it.p ? `<img src="${ART.product(it.p)}" alt="">` : '<span class="tp-none"></span>'}<span class="tp-tx"><b>${esc(taskLabel(it.n))} · ${esc(ROOM[it.n.room].name)}</b><i>${esc(it.sub)}</i></span><span class="tp-amt num">${it.amt == null ? '' : money0(it.amt)}</span></div>`).join('')}${foot ? `<div class="tp-ft${bad ? ' bad' : ''}">${esc(foot)}</div>` : ''}`;
}
(() => {
  let pop = null;
  const hide = () => { if(pop) pop.hidden = true; };
  document.addEventListener('mouseover', e => {
    const t = e.target.closest && e.target.closest('[data-pop]'); if(!t){ hide(); return; }
    const html = TL_POP[t.dataset.pop]; if(!html) return;
    if(!pop){ pop = document.createElement('div'); pop.className = 'tl-pop'; document.body.appendChild(pop); }
    pop.innerHTML = html; pop.hidden = false;
    const r = t.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - 40)) + 'px';
    pop.style.top = (r.bottom + 8 + h > innerHeight - 8 ? r.top - h - 8 : r.bottom + 8) + 'px';
  });
  document.addEventListener('scroll', hide, true);
})();
/* Hovering anywhere over the days drops a line through that date across every
   row, and lights the date up in the header. */
document.addEventListener('mousemove', e => {
  const box = e.target.closest && e.target.closest('.tg-box');
  document.querySelectorAll('.tg-box').forEach(b => { if(b !== box){ const c = b.querySelector('.tg-cross'); if(c) c.hidden = true; b.querySelectorAll('.tg-days .hov').forEach(h => h.classList.remove('hov')); } });
  if(!box) return;
  const tr = box.querySelector('.tg-overlay .tg-track'), c = box.querySelector('.tg-cross'), N = +box.dataset.n, r = tr.getBoundingClientRect();
  const hd = box.querySelector('.tg-days').getBoundingClientRect(), inX = e.clientX >= r.left && e.clientX < r.right;
  const i = inX ? Math.floor((e.clientX - r.left) / r.width * N) : -1;
  c.hidden = i < 0; if(i >= 0) c.style.left = ((i + .5) / N * 100) + '%';
  box.querySelectorAll('.tg-days > span').forEach(sp => sp.classList.toggle('hov', +sp.dataset.i === i));
});
document.addEventListener('mouseleave', () => document.querySelectorAll('.tg-cross').forEach(c => { c.hidden = true; }));
/* Linked hover: a timeline row and the purchases holding the same lines light
   up together, whichever one the pointer is on. Inside an open purchase, the
   matching item rows light up too. */
(() => {
  let cur = null;
  const clear = () => document.querySelectorAll('#rvScroll .is-linked').forEach(x => x.classList.remove('is-linked'));
  document.addEventListener('mouseover', e => {
    const src = e.target.closest && e.target.closest('#rvScroll .tg-row[data-keys], #rvScroll .pr[data-keys]');
    if(src === cur) return; cur = src; clear(); if(!src) return;
    const ks = new Set(src.dataset.keys.split(',')), hit = el => el.dataset.keys.split(',').some(k => ks.has(k));
    const other = src.classList.contains('pr') ? '.tg-row[data-keys]' : '.pr[data-keys]';
    src.classList.add('is-linked');
    document.querySelectorAll('#rvScroll ' + other).forEach(el => { if(hit(el)) el.classList.add('is-linked'); });
    document.querySelectorAll('#rvScroll .mline[data-key]').forEach(el => { if(ks.has(el.dataset.key)) el.classList.add('is-linked'); });
  });
})();
const tripIc = (pickup, ship) => { const [a, b] = !pickup ? ['truck', 'site'] : ship ? ['truck', 'store'] : ['walk', 'store'];
  return `<span class="ic2">${TL_IC[a]}<em>→</em>${TL_IC[b]}</span>`; };
function tgSync(){
  const b = document.querySelector('.tg-bwrap'), h = document.querySelector('.tg-hwrap'), box = document.querySelector('.tg-box'); if(!b || !h) return;
  box.style.setProperty('--vis', b.clientWidth + 'px'); h.scrollLeft = b.scrollLeft;
}
document.addEventListener('scroll', e => { if(e.target && e.target.classList && e.target.classList.contains('tg-bwrap')){ S.tlScroll = e.target.scrollLeft; tgSync(); } }, true);
window.addEventListener('resize', tgSync);
/* Filters for the timeline: by contractor (whose tasks the items are for) and
   by how it gets there. Pick any number in each; none picked means all. */
const tlOk = n => inSel(n) && (!S.tlCon.size || S.tlCon.has(installerOf(n)));
function tlFilters(){
  const cons = [...new Set(NEEDS.map(installerOf))].sort((a, b) => (a === 'Unassigned') - (b === 'Unassigned') || a.localeCompare(b));
  const meth = [['store', 'In store', tripIc(true, false)], ['pickup', 'Deliver to store', tripIc(true, true)], ['delivery', 'Delivery', tripIc(false)]];
  // two compact dropdowns; each lists checkboxes, and its button says what's picked
  const dd = (key, label, set, opts, act) => {
    const open = S.tfOpen === key, n = set.size, shown = !n ? 'All' : n === 1 ? (opts.find(o => o[0] === [...set][0]) || [])[1] : `${n} picked`;
    return `<div class="tf-dd${open ? ' open' : ''}${n ? ' on' : ''}"><button type="button" class="tf-btn" data-act="tf-open" data-v="${key}" aria-haspopup="menu" aria-expanded="${open}"><span class="tf-k">${label}</span><b>${esc(shown)}</b><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5l3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      ${open ? `<div class="tf-menu" role="menu">${opts.map(([v, l, ic]) => `<button type="button" class="tf-opt${set.has(v) ? ' on' : ''}" role="menuitemcheckbox" aria-checked="${set.has(v)}" data-act="${act}" data-v="${esc(v)}"><i class="tf-cb">${set.has(v) ? '✓' : ''}</i>${ic || ''}<span>${esc(l)}</span></button>`).join('')}
        ${n ? `<button type="button" class="tf-opt tf-all" data-act="tf-clear1" data-v="${key}">Show all</button>` : ''}</div>` : ''}</div>`;
  };
  return `<div class="tg-filt">${dd('con', 'Contractor', S.tlCon, cons.map(c => [c, c]), 'tl-con')}${dd('meth', 'Gets there', S.tlMeth, meth, 'tl-meth')}</div>`;
}
// a click outside an open filter menu closes it
document.addEventListener('click', e => { if(S.tfOpen && !e.target.closest('.tf-dd')){ S.tfOpen = null; if(S.screen === 'review') renderReview(); } }, true);
function timelineHtml(lines, trk){
  const TD = trk ? S.trackDay : 0;   // Track orders: the day shown as today
  setTimeout(() => { const b = document.querySelector('.tg-bwrap'); if(b) b.scrollLeft = S.tlScroll || 0; tgSync(); }, 0);
  /* Styled after the Project Review timeline: hairline rows, one ink line for
     today, dashed week lines, solid segmented bars, mono caps for labels.
     Rows are grouped Order today / Can wait. Each bar runs from today to
     the day it arrives ("on its way"), then the buffer before the first task
     needs it (lime), or a red stretch for the days it's late. Photos sit on
     each task's Needed-by day; hover for the details. */
  /* Merged Timeline: each row is one purchase — the same purchases the order
     list had (store · how · buyer), under the same deadline headings. A row
     opens into its items, one sub-row each, on the same dates. */
  const G = groupsOf(lines), R = [];
  G.forEach((g, gi) => g.rows.forEach(p => {
    if(S.tlMeth.size && !S.tlMeth.has(p.kind)) return;
    if(trk && !isDone(p.k, p.kind === 'store')) return;   // tracking: only what's ordered or bought
    const ls = p.lines.filter(L => L.needs.some(tlOk)); if(!ls.length) return;
    const items = ls.flatMap(L => L.needs.filter(tlOk).map(n => ({n, L, d: dayN(neededBy(n))})));
    const store = p.kind === 'store', arr = Math.max(...ls.map(L => dayN(L.arrive)));
    const r = {gi, pk: p.k, kind: p.kind, buyer: p.buyer, sup: p.sup, pickup: p.kind !== 'delivery', how: p.kind === 'pickup' ? 'Ships to the store' : store ? 'Ready for pickup' : 'Delivery to the job', lines: ls, items, store};
    r.lead = store ? 0 : arr; r.arrive = r.lead;
    r.need = Math.min(...items.map(x => x.d)); r.last = Math.max(...items.map(x => x.d));
    r.orderBy = r.need - BUFFER - r.lead; r.late = r.arrive > r.need;
    r.amt = S.tlCon.size ? items.reduce((a, it) => a + buy(it.L.p, it.n.qty, it.L.o).total, 0) : ls.reduce((a, L) => a + L.b.total, 0);   // only that contractor's items
    R.push(r);
  }));
  const tasks = NEEDS.filter(n => !n.of && tlOk(n));
  // Zoom: Month shows up to five weeks at once; Week shows seven days, wide enough to read. Arrows page through.
  const T = Math.max(21, ...R.map(r => Math.max(r.last, r.arrive)), ...tasks.map(n => dayN(neededBy(n)))) + 2;
  // Horizontal scroll: the whole range is drawn, each day a fixed width (Week zooms in); the dates scroll sideways.
  const week = S.tlZoom === 'week', N = T, a0 = 0, DW = week ? 110 : 42;
  const ST = trk || S.tlStyle !== 'fat' ? 'grid' : 'fat';   // trying two displays: Grid (filled day boxes, the default) and Big bars
  const days = Array.from({length: N}, (_, i) => dayAt(a0 + i));
  const pc = v => (v / N * 100).toFixed(3) + '%', x = i => pc(i - a0 + .5);
  const span = (a, b) => `left:${x(a)};width:${pc(Math.max(b - a, 0))}`;
  // the grid behind every row: a dashed line each Monday, the ink line for today
  const grid = `<div class="tg-grid" aria-hidden="true">${days.map((d, i) => d.getDay() === 1 ? `<span style="left:${pc(i)}"></span>` : '').join('')}${a0 === 0 ? `<b style="left:${x(0)}"></b>` : ''}</div>`;
  const head = `<div class="tg-hd"><div class="tg-lab"></div><div class="tg-days">${days.map((d, i) => { const j = a0 + i, wd = d.toLocaleDateString('en-US', {weekday: 'short'});
      return `<span class="${j === TD ? 'now' : ''}${d.getDay() === 1 ? ' mon' : ''}" data-i="${i}" style="left:${x(j)}">${j === TD ? `<em>Today${week ? ` · ${wd}` : ''}</em>` : week ? `<em>${wd}${d.getDate() === 1 || i === 0 ? ` · ${d.toLocaleDateString('en-US', {month: 'short'})}` : ''}</em>` : d.getDate() === 1 || i === 0 ? `<em>${d.toLocaleDateString('en-US', {month: 'short'})}</em>` : ''}<b>${d.getDate()}</b></span>`; }).join('')}</div></div>`;
  // daily tasks as a quiet bar chart: how many tasks need materials that day
  const byDay = new Map(); tasks.forEach(n => { const d = dayN(neededBy(n)); if(!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(n); });
  const most = Math.max(1, ...[...byDay.values()].map(v => v.length));
  const tline = [...byDay.entries()].map(([d, ns]) => { const none = ns.filter(n => !n.pick).length, h = k => Math.round(4 + k / most * 22);
    const id = 'tk' + d; TL_POP[id] = popHtml(d, ns.map(n => { const p = n.pick && CATALOG[n.pick]; return {n, p, sub: p ? `${p.name} · ${qtyText(n.cat, n.qty)}` : 'No product yet', amt: p ? buy(p, n.qty, offerOf(n, p)).total : null}; }), none ? `${none} without a product yet` : '', !!none);
    return `<span class="tg-tk" style="left:${x(d)}" data-pop="${id}"><i>${ns.length}</i><span class="tg-col" style="height:${h(ns.length)}px">${none ? `<span class="tg-none" style="height:${Math.round(none / ns.length * 100)}%"></span>` : ''}</span></span>`; }).join('');
  const row = r => {
    const s = SUPPLIERS[r.sup], n = r.items.length, ship = r.how === 'Ships to the store', kind = r.pickup ? (ship ? 'Ships to store' : 'In store') : 'Delivery';
    const groups = new Map(); r.items.forEach(it => { if(!groups.has(it.d)) groups.set(it.d, []); groups.get(it.d).push(it); });
    const how = r.pickup ? (ship ? `pickup at ${s.name}` : `in-store buy at ${s.name}`) : `${s.name} delivery`;
    const thumbs = [...groups.entries()].map(([d, its]) => { const late = d < r.arrive, id = 'pk' + r.sup + r.arrive + '-' + d + '-' + its[0].L.key;
      TL_POP[id] = popHtml(d, its.map(it => ({n: it.n, p: it.L.p, sub: `${it.L.p.name} · ${qtyText(it.n.cat, it.n.qty)}`, amt: buy(it.L.p, it.n.qty, it.L.o).total})),
        late ? `Comes with the ${how}, ${md(dayAt(r.arrive))} · ${daysTxt(r.arrive - d)} late` : `Comes with the ${how}, ${md(dayAt(r.arrive))}`, late);
      return `<span class="tg-pk${late ? ' late' : ''}" style="left:${x(d)}" data-pop="${id}"><img src="${ART.product(its[0].L.p)}" alt="">${its.length > 1 ? `<b>${its.length}</b>` : ''}</span>`; }).join('');
    const p0 = r.items[0].L.p, nm = n === 1 ? esc(shortNm(p0)) : `${n} items`;
    // The heading already gives the buy-by date and the bar's icons give the method,
    // so the caption only adds what neither says: when it arrives, or that it's late.
    const meta = trk ? trkSay(r, TD).meta : r.late ? `<span class="bad">${daysTxt(r.arrive - r.need)} late · arrives ${md(dayAt(r.arrive))}</span>`
      : r.store ? ''
      : `Arrives ${md(dayAt(Math.max(r.arrive, 1)))}`;   // if you order today, the same date as the table and the PO
    /* The bar reads left to right as a plan:
       · Can wait: a dashed blue window from today to the last day to order (or
         go to the store), then the trip (beige, ships or delivers), then the buffer.
       · Order today: the trip from today to the day it arrives, then any time
         it waits on site (white), then the buffer — or red for the days it's late. */
    const sg = (cls, w, t) => w > 0 ? `<span class="sg ${cls}" style="flex:${w}" data-pop="${barPop(cls)}">${t || ''}</span>` : '';
    // no legend: each part of the bar says what it is on hover
    /* No legend: every bar part and grid box says what it is on hover. One way of
       talking about how it gets there: In store, Delivery (to the job), Deliver to store. */
    const sayOf = (c, d) => {
      const A = arrD !== null ? md(dayAt(arrD)) : '', at = `${esc(s.name)}, ${esc(s.store)}`;
      const ob = md(dayAt(Math.max(r.orderBy, 0)));   // last day to order or buy
      const route = r.pickup ? `Deliver to store: ${at}` : 'Delivery to the job';
      return {
        win: r.store ? `<b>Time to buy in store</b> — any day up to ${ob}, at ${at}.` : `<b>Time to order</b> — any day up to ${ob}. ${route}, arrives ${A}.`,
        ord: r.store ? `<b>${d === 0 ? 'Buy in store today' : 'Last day to buy in store'}</b> at ${at}.` : `<b>Order today</b> — ${route}, arrives ${A}.${r.orderBy > 0 && !r.late ? ` Last day to order: ${ob}.` : ''}`,
        go: `<b>On its way</b> — ${route}, ${daysTxt(r.lead)}. Arrives ${A}.`,
        arr: (d === undefined ? `<b>${wmd(dayAt(arrD))}</b> · ` : '') + (r.pickup ? `<b>Arrives at the store</b> — ${at}.` : '<b>Delivery to the job</b>.'),   // the grid card's header already has the date
        hold: `<b>Here, waiting</b> — nothing needs it until ${md(dayAt(r.need))}.`,
        buf: `<b>${BUFFER}-day buffer</b> — spare days in case it’s late. First needed ${md(dayAt(r.need))}.`,
        late: `<b>Late</b> — needed ${md(dayAt(r.need))}, but it arrives ${md(dayAt(r.arrive))}.`,
        pin: `<b>Needed ${wmd(dayAt(r.need))}</b> — it arrives ${md(dayAt(r.arrive))}, ${daysTxt(r.arrive - r.need)} late.`,
        sp: `<b>Between tasks</b> — more of this order is needed later.`}[c];
    };
    const barPop = c => { const id = 'sg' + r.pk + c; TL_POP[id] = `<div class="tp-say">${sayOf(c)}</div>`; return id; };
    const fat = ST === 'fat', say = (w, min, t) => fat && w * DW >= min ? `<span>${t}</span>` : '';   // Big bars: words inside when they fit
    // the day it gets there (delivered to the job, or ready at the store); in-store buys have none — you take it with you
    // Only in-store buys show a window to buy in; orders show what happens if you order today.
    const wait = !trk && r.store && r.orderBy > 0 && !S.placed && !r.late, arrD = r.store ? null : Math.max(r.arrive, 1);
    const dest = r.pickup ? `at ${s.name}` : 'at the job';
    const ic = tripIc(r.pickup, ship), trip = (w, t) => sg('go', w, `<i>${ic}</i>${w >= 3 || (fat && w * DW >= 70) ? `<span>${daysTxt(r.lead)}</span>` : ''}`);
    const tripTxt = r.store ? 'In store' : `${kind} · ${daysTxt(r.lead)}`;
    let segs, end;
    if(wait){
      const winTxt = `${r.store ? 'Buy' : 'Order'} by ${md(dayAt(r.orderBy))}`;   // the walk → store icons say where
      segs = sg('win', r.orderBy, say(r.orderBy, 120, winTxt) + (r.store ? `<i>${ic}</i>` : '')) + (r.store ? '' : trip(r.lead, tripTxt)) + sg('buf', BUFFER, say(BUFFER, 64, 'Buffer'));
      end = r.need;
    } else {
      const go = Math.max(r.lead, r.store ? 0 : 1), bufA = Math.max(r.need - BUFFER, go);
      segs = (r.store ? '' : trip(go, tripTxt)) + (!r.late && r.need > go ? sg('hold', bufA - go) + sg('buf', r.need - bufA, say(r.need - bufA, 64, 'Buffer')) : '');
      end = r.late ? Math.max(go, r.need) : Math.max(go, r.need);
    }
    const done = isDone(r.pk, r.store);
    /* Grid: one box per day, filled by what's happening that day — time to
       order (blue), the order or store day itself (deep blue), on its way
       (peach), waiting on site, buffer (green), needed (yellow, with the photo),
       late (red). Same plan as the bars, read as a heat map. */
    const cells = () => {
      const st = new Array(N).fill(''), put = (a, b, c) => { for(let d = Math.max(0, a); d < Math.min(N, b); d++) st[d] = c; };
      put(r.need, r.last + 1, 'sp');
      let ord = null;
      if(wait){
        put(0, r.orderBy, 'win'); put(r.orderBy + 1, r.orderBy + r.lead, 'go'); put(Math.max(r.orderBy + r.lead, r.need - BUFFER), r.need, 'buf'); ord = r.orderBy;
      } else {
        const go = Math.max(r.lead, r.store ? 0 : 1), bufA = Math.max(r.need - BUFFER, go);
        put(0, go, 'go');
        if(r.late) put(r.need, r.arrive, 'late'); else { put(go, bufA, 'hold'); put(bufA, r.need, 'buf'); }
        if((!S.placed && !done) || trk) ord = 0;   // tracking: the day it was ordered or bought
      }
      if(ord !== null) st[ord] = 'ord';
      if(arrD !== null && arrD < N && !groups.has(arrD)) st[arrD] = 'arr';
      const ph = new Map(); [...groups.entries()].forEach(([d, its]) => ph.set(d, its));
      let goSeen = false, lateSeen = false;
      return `<div class="tg-cells" style="grid-template-columns:repeat(${N},1fr)">${st.map((c, d) => {
        const its = ph.get(d);
        if(its){ const late = d < r.arrive, id = 'pk' + r.sup + r.arrive + '-' + d + '-' + its[0].L.key;
          return `<span class="gc need${late ? ' late' : ''}" data-pop="${id}"><img src="${ART.product(its[0].L.p)}" alt="">${its.length > 1 ? `<b>${its.length}</b>` : ''}${d === arrD ? `<i class="gc-arr">${TL_IC[r.pickup ? 'store' : 'site']}</i>` : ''}</span>`; }
        let t = '';
        // each step says what happens, with one icon: cart · Order, truck · Ship, where it lands · Arrive
        if(c === 'ord') t = trk ? `<b class="gc-ck">✓</b><em>${r.store ? 'Bought' : 'Placed'}</em>` : `${TL_IC.cart}<em>${r.store ? 'Buy' : 'Order'}</em>`;
        if(c === 'go' && !goSeen){ goSeen = true; t = `${TL_IC.truck}<em>Ship</em>`; }
        if(c === 'arr') t = `${TL_IC[r.pickup ? 'store' : 'site']}<em>${trk && d <= TD ? (r.pickup ? 'At store' : 'Delivered') : 'Arrive'}</em>`;
        if(c === 'late' && !lateSeen){ lateSeen = true; t = `<em>+${r.arrive - r.need}d</em>`; }
        // no legend: each box says what it is on hover
        const tip = sayOf(c, d);
        const pid = tip ? 'gc' + r.pk + '-' + d : '';
        if(tip) TL_POP[pid] = `<div class="tp-hd">${longDay(dayAt(d))}</div><div class="tp-say">${tip}</div>`;
        return `<span class="gc ${c}${trk && d > TD ? ' fut' : ''}${trk && d === TD ? ' tdy' : ''}"${tip ? ` data-pop="${pid}"` : ''}>${t}</span>`; }).join('')}</div>`;
    };
    const track = ST === 'grid' ? cells() : `<span class="tg-thread" style="${span(0, r.last)}"></span>
        <span class="tg-bar" style="${span(0, end)}">${segs}</span>
        ${r.late ? `<span class="tg-late" style="${span(r.need, r.arrive)}" data-pop="${barPop('late')}">${r.arrive - r.need >= 3 || (fat && (r.arrive - r.need) * DW >= 60) ? `${daysTxt(r.arrive - r.need)} late` : ''}</span><span class="tg-pin" style="left:${x(r.need)}" data-pop="${barPop('pin')}">!</span>` : ''}
        ${fat && arrD !== null ? `<span class="tg-arr${r.late ? ' late' : ''}" style="left:${x(arrD)}" data-pop="${barPop('arr')}"><i>${TL_IC[r.pickup ? 'store' : 'site']}</i>${r.pickup ? 'At store' : 'Deliver on'} ${md(dayAt(arrD))}</span>` : ''}
        ${thumbs}`;
    return `<div class="tgp${done && !trk ? ' done' : ''}"><div class="tg-row${r.late ? ' late' : ''}" data-act="rv-view" data-keys="${r.lines.map(L => L.key).join(',')}" title="Show ${n === 1 ? 'this item' : 'these items'} in the orders below">
      <div class="tg-lab">
        <span class="tg-stage tg-who" title="${r.buyer === ORG ? ORG : 'Contractor'} ${r.store ? 'buys it' : 'orders it'}"><span class="tg-tag">${r.buyer === ORG ? 'You' : esc(r.buyer)}</span></span>
        <span class="tg-name"><span class="tg-sup">${monoHtml(s)}</span><b>${nm}</b><span class="num">${money0(r.amt)}</span></span>
        <span class="tg-meta">${meta}</span></div>
      <div class="tg-track">${track}</div></div></div>`;
  };
  const now = R.filter(r => r.orderBy <= 0), wait = R.filter(r => r.orderBy > 0), nl = R.filter(r => r.late).length, sn = selName();
  const none = tasks.filter(n => !n.pick).length;
  const grp = (name, rs, tag) => rs.length ? `<div class="tg-gh"><span class="tg-gn">${name}<i>${rs.length}</i></span><span class="tg-gt">${tag}</span></div>${rs.map(row).join('')}` : '';
  const styleSeg = `<div class="tg-try"><span class="tf-k">Display</span><div class="seg" role="group" aria-label="Display">${[['grid', 'Grid'], ['fat', 'Big bars']].map(([v, l]) => `<button type="button" class="${ST === v ? 'on' : ''}" data-act="tl-style" data-v="${v}">${l}</button>`).join('')}</div></div>`;
  const key = '';   // no legend in any display; every bar part and box explains itself on hover
  return `<section class="rv-sec tl tg st-${ST}">
    <div class="tg-top"><h2>${trk ? 'Calendar' : sn ? `Timeline <span class="tl-for">· ${sn}</span>` : 'Timeline'}</h2>${tlFilters()}
      <div class="tg-zoom">${trk ? '' : `<div class="seg" role="group" aria-label="Display">${[['grid', 'Grid'], ['fat', 'Big bars']].map(([v, l]) => `<button type="button" class="${ST === v ? 'on' : ''}" data-act="tl-style" data-v="${v}">${l}</button>`).join('')}</div>`}
        <div class="seg" role="group" aria-label="Zoom"><button type="button" class="${week ? 'on' : ''}" data-act="tl-zoom" data-v="week">Week</button><button type="button" class="${week ? '' : 'on'}" data-act="tl-zoom" data-v="month">Month</button></div></div></div>
    ${sn ? '<button type="button" class="link tl-all" data-act="tl-all">← Show everything</button>' : ''}
    <div class="tg-box" data-n="${N}" style="--tw:${N * DW}px"><div class="tg-hwrap"><div class="tg-wide">${head}</div></div>
      <div class="tg-bwrap"><div class="tg-wide"><div class="tg-body">
        ${trk ? trkGroups(R, row) : R.length ? G.map((g, gi) => { const rs = R.filter(r => r.gi === gi).sort((a, b) => b.late - a.late || a.orderBy - b.orderBy); return rs.length ? `<div class="tg-gh"><span class="tg-gn">${g.b <= 1 ? 'By tomorrow' : `By ${dayAt(g.b).toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric'})}`}<i>${rs.length}</i></span><span class="tg-gt num">${money(rs.reduce((a, r) => a + r.amt, 0))}</span></div>${rs.map(row).join('')}` : ''; }).join('') : `<div class="tg-row"><div class="tg-lab"></div><div class="tg-track"><span class="tg-empty">${S.tlCon.size || S.tlMeth.size ? 'Nothing matches these filters.' : 'No product chosen for this yet, so nothing to order.'}</span></div></div>`}
        <div class="tg-overlay" aria-hidden="true"><div></div><div class="tg-track">${grid}<i class="tg-cross" hidden></i></div></div>
      </div></div></div></div>
    ${key}
  </section>`;
}
/* ── Track orders ──
   After ordering: the same Grid calendar for what's been ordered or bought,
   grouped by where each order stands, and a table of the orders with their PO,
   status and dates. A demo stepper moves "today" so the statuses can move. */
function trkSay(r, T){
  const arr = Math.max(r.arrive, 1), at = dayAt(arr), late = r.late ? ` · ${daysTxt(r.arrive - r.need)} late` : '';
  if(r.store) return {g: 'store', pill: 'Bought', cls: 'ok', meta: 'Bought in store', when: 'Bought ' + md(dayAt(0))};
  if(T >= arr) return r.pickup ? {g: 'ready', pill: 'At the store', cls: 'ok', meta: `<span class="ok">At the store since ${md(at)}</span>`, when: 'At the store ' + md(at)}
    : {g: 'done', pill: 'Delivered', cls: 'ok', meta: `<span class="ok">Delivered ${md(at)}</span>`, when: 'Delivered ' + md(at)};
  if(T < 1) return {g: 'way', pill: 'Confirmed', cls: 'ink', meta: (r.late ? '<span class="bad">' : '') + `Arrives ${md(at)}${late}` + (r.late ? '</span>' : ''), when: (r.pickup ? 'At the store ' : 'Delivers ') + md(at)};
  return {g: 'way', pill: 'On its way', cls: 'go', meta: (r.late ? '<span class="bad">' : '') + `On its way · arrives ${md(at)}${late}` + (r.late ? '</span>' : ''), when: (r.pickup ? 'At the store ' : 'Delivers ') + md(at)};
}
const TRK_G = [['way', 'On its way'], ['ready', 'At the store'], ['done', 'Delivered'], ['store', 'Bought in store']];
function trkGroups(R, row){
  if(!R.length) return `<div class="tg-row"><div class="tg-lab"></div><div class="tg-track"><span class="tg-empty">Nothing ordered yet.</span></div></div>`;
  return TRK_G.map(([g, name]) => { const rs = R.filter(r => trkSay(r, S.trackDay).g === g).sort((a, b) => b.late - a.late || a.arrive - b.arrive);
    return rs.length ? `<div class="tg-gh"><span class="tg-gn">${name}<i>${rs.length}</i></span><span class="tg-gt num">${money(rs.reduce((a, r) => a + r.amt, 0))}</span></div>${rs.map(row).join('')}` : ''; }).join('');
}
function trackHtml(lines){
  const all = groupsOf(lines).flatMap(g => g.rows), got = all.filter(r => isDone(r.k, r.kind === 'store')), left = all.filter(r => !isDone(r.k, r.kind === 'store'));
  const tl = timelineHtml(lines, true);   // builds the rows; their statuses come from trkSay
  const rowOf = r => { const ls = r.lines, need = Math.min(...ls.flatMap(L => L.needs.map(n => dayN(neededBy(n))))), arrive = r.kind === 'store' ? 0 : Math.max(...ls.map(L => dayN(L.arrive)));
    return {...r, store: r.kind === 'store', pickup: r.kind !== 'delivery', arrive, need, late: r.kind !== 'store' && arrive > need, amt: ls.reduce((a, L) => a + L.b.total, 0)}; };
  const rs = got.map(rowOf), T = S.trackDay, says = rs.map(r => trkSay(r, T));
  const cnt = g => says.filter(x => x.g === g).length, lateN = rs.filter(r => r.late && trkSay(r, T).g === 'way').length;
  const chips = [['On its way', cnt('way')], ['At the store', cnt('ready')], ['Delivered', cnt('done')], ['Bought in store', cnt('store')]].map(([k, v]) => `<div class="trk-c${v ? '' : ' zero'}"><b class="num">${v}</b><span>${k}</span></div>`).join('');
  const thumbs = ls => { const ps = [...new Set(ls.map(L => L.p))]; return `<span class="pr-ths">${ps.slice(0, 4).map(p => `<img src="${ART.product(p)}" alt="" title="${esc(p.name)}">`).join('')}${ps.length > 4 ? `<i>+${ps.length - 4}</i>` : ''}</span>`; };
  const tr = (r, i) => { const s = SUPPLIERS[r.sup], x = says[i];
    return `<div class="trk-r${r.late && x.g === 'way' ? ' late' : ''}">${monoHtml(s)}
      <span class="trk-w"><b>${esc(s.name)}${r.buyer !== ORG ? ` · for ${esc(r.buyer)}` : ''}</b><span>${KIND[r.kind]} · ${esc(s.store)}</span></span>
      <span class="trk-po">${r.store ? '<span class="trk-none">No PO · bought in store</span>' : `<b>${poId(r.k)}</b><span>Placed ${md(dayAt(0))}</span>`}</span>
      <span class="trk-st"><span class="trk-pill ${x.cls}">${x.pill}</span><span>${x.when}${r.late && x.g === 'way' ? ` · <span class="bad">${daysTxt(r.arrive - r.need)} late</span>` : ''}</span></span>
      <span class="trk-it">${thumbs(r.lines)}<span>${(k => `${k} ${k === 1 ? 'item' : 'items'}`)(r.lines.reduce((a, L) => a + L.needs.length, 0))} · ${money(r.amt)}</span></span>
      <span class="trk-a">${r.store ? '' : `<button type="button" class="btn sm" data-act="po-open" data-k="${esc(r.k)}">View PO</button>`}</span></div>`; };
  return `<div class="rv trk">
    <div class="rv-top"><div><button class="link" data-act="trk-close">← Review order</button><h1 style="margin-top:10px">Track orders</h1>
      ${left.length ? `<p><button type="button" class="link" data-act="trk-close">${left.length} still to order or buy</button></p>` : ''}</div>
      <div class="trk-demo" title="Demo only: move today to see orders move along"><span>Demo · today is</span><button type="button" data-act="trk-day" data-d="-1" aria-label="Day before"${T ? '' : ' disabled'}>‹</button><b>${wmd(dayAt(T))}</b><button type="button" data-act="trk-day" data-d="1" aria-label="Next day">›</button></div></div>
    <div class="trk-chips">${chips}${lateN ? `<div class="trk-c bad"><b class="num">${lateN}</b><span>Arriving late</span></div>` : ''}</div>
    ${tl}
    <section class="rv-sec"><h2 class="pr-h trk-h">Orders</h2>
      ${rs.length ? `<div class="trk-box"><div class="trk-r trk-hd"><span></span><span>Supplier</span><span>PO</span><span>Status</span><span>Items</span><span></span></div>${rs.map((r, i) => [r, i]).sort((a, b) => TRK_G.findIndex(g => g[0] === says[a[1]].g) - TRK_G.findIndex(g => g[0] === says[b[1]].g)).map(([r, i]) => tr(r, i)).join('')}</div>` : '<p class="rv-fine">Nothing ordered yet. Place orders in Review order and they show up here.</p>'}
    </section></div>`;
}
/* ── Merged: orders by date ──
   Instead of one card per supplier, purchases are grouped by the last day to
   make them and still keep the buffer: "Order or buy in store by tomorrow",
   "Buy in store by Sunday, Nov 22", "Order by Wednesday, Nov 25". Each row is
   one purchase — who buys, what they do (buy in store, order for pickup or
   delivery), when they get it, the items — and opens to a table of the tasks
   it covers. In stock at the store = buy in store, same day; otherwise it's
   ordered and ships. */
const isDone = (k, store) => S.rvDone.has(k) || (S.placed && !store);
const kindOf = L => L.pickup ? (L.o.stock >= L.b.n ? 'store' : 'pickup') : 'delivery';
const KIND = {store: 'In store', pickup: 'Deliver to store', delivery: 'Delivery'};   // the three words used everywhere
const byWhen = L => { const lead = kindOf(L) === 'store' ? 0 : dayN(L.arrive); return Math.max(1, dayN(L.need) - BUFFER - lead); };   // 1 = tomorrow (or already late)
const longDay = d => d.toLocaleDateString('en-US', {weekday: 'long', month: 'short', day: 'numeric'});
const groupsOf = lines => {
  // One trip's worth: a line joins the group started by an earlier deadline up to 4 days before it,
  // and the group is due by its earliest day, so nothing in it is bought late.
  const G = new Map(); let start = null;
  lines.slice().sort((x, y) => byWhen(x) - byWhen(y)).forEach(L => { const w = byWhen(L); if(start === null || (start === 1 ? w > 1 : w > start + 3)) start = w; const b = start; if(!G.has(b)) G.set(b, new Map()); const R = G.get(b), k = `${L.sup}|${kindOf(L)}|${L.buyer}|${b}`;
    if(!R.has(k)) R.set(k, {k, sup: L.sup, kind: kindOf(L), buyer: L.buyer, lines: []}); R.get(k).lines.push(L); });
  const ko = {store: 0, delivery: 1, pickup: 2};
  return [...G.entries()].sort((a, b) => a[0] - b[0]).map(([b, R]) => ({b, rows: [...R.values()].sort((x, y) => ko[x.kind] - ko[y.kind] || (x.buyer !== ORG) - (y.buyer !== ORG))}));
};
const grpTitle = g => {
  const ks = new Set(g.rows.map(r => r.kind)), when = g.b <= 1 ? 'tomorrow' : longDay(dayAt(g.b));
  return `${ks.size === 1 && ks.has('store') ? 'Buy in store' : ks.has('store') ? 'Order or buy in store' : 'Order'} by ${when}`;
};
function datesHtml(lines){
  const G = groupsOf(lines); if(!G.length) return '<p class="rv-fine">Nothing to buy yet.</p>';
  if(S.rvOpen === null) S.rvOpen = new Set([G[0].rows[0].k]);
  const thumbs = ls => { const ps = [...new Set(ls.map(L => L.p))]; return `<span class="pr-ths">${ps.slice(0, 4).map(p => `<img src="${ART.product(p)}" alt="" title="${esc(p.name)}">`).join('')}${ps.length > 4 ? `<i>+${ps.length - 4}</i>` : ''}</span>`; };
  /* The timeline's Contractor and Gets there filters narrow these tables too:
     only the purchases that get there that way, and inside them only that
     contractor's items. Groups keep their place (and id) so the bar's jumps still line up. */
  const conOk = n => !S.tlCon.size || S.tlCon.has(installerOf(n)), filt = S.tlCon.size || S.tlMeth.size;
  const items = r => r.lines.flatMap(L => L.needs.filter(conOk).map(n => ({n, L})));
  const head = '<div class="pr-cols"><span></span><span>Who</span><span>Does what</span><span>Gets it</span><span>Items</span><span></span></div>';
  const row = r => {
    const s = SUPPLIERS[r.sup], open = S.rvOpen.has(r.k), done = isDone(r.k, r.kind === 'store');
    const its = items(r), tot = S.tlCon.size ? its.reduce((a, {n, L}) => a + buy(L.p, n.qty, L.o).total, 0) : r.lines.reduce((a, L) => a + L.b.total, 0), late = r.lines.filter(L => L.late).length, arr = r.lines[0].arrive;
    const gets = r.kind === 'store' ? '<b>Same day</b>' : `<b>${wmd(arr)}</b><i>${r.kind === 'delivery' ? 'At the job' : 'At the store'}</i>`;   // "Does what" already says In store / Delivery / Deliver to store
    const who = `<span class="pr-tag" title="${r.buyer === ORG ? esc(ORG) : `Contractor · ${esc(r.buyer)}`}">${r.buyer === ORG ? 'You' : esc(r.buyer)}</span>`;   // like the timeline: You, or the contractor's name
    const act = r.kind === 'store' ? (done ? '✓ Bought' : 'Mark as bought') : (done ? '✓ Ordered' : 'Order now');
    const getsBy = r.buyer === ORG ? TEAM.JR.name : r.buyer;
    const table = !open ? '' : `<div class="pr-items"><div class="pi-cols"><span></span><span>Item</span><span>Room</span><span>Product</span><span>Qty</span><span>Needed</span><span>Who gets it</span><span class="r">Price</span><span></span></div>
      ${its.map(({n, L}) => { const tl = L.arrive > neededBy(n); return `<div class="pi mline${tl ? ' late' : ''}" data-key="${L.key}">
        <img src="${ART.product(L.p)}" alt=""><b>${esc(taskLabel(n))}</b><span>${esc(ROOM[n.room].name)}</span><span class="pi-p">${esc(L.p.name)}</span><span>${qtyText(n.cat, n.qty)}</span>
        <span class="pi-n" ${tl ? `title="Arrives ${wmd(L.arrive)}, after it's needed"` : ''}>${md(neededBy(n))}${tl ? ' · late' : ''}</span><span>${esc(getsBy)}</span><span class="r num">${money(buy(L.p, n.qty, L.o).total)}</span>
        <button type="button" class="pi-ed" data-act="rv-edit" data-id="${n.xof || n.id}" title="Change ${esc(n.task)} in Shop" aria-label="Edit">✎</button></div>`; }).join('')}</div>`;
    return `<div class="pr${open ? ' open' : ''}${late ? ' late' : ''}${done ? ' done' : ''}" data-pk="${r.k}" data-keys="${r.lines.map(L => L.key).join(',')}">
      <div class="pr-row" data-act="pr-tog" data-k="${r.k}">
        <span class="pr-car" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none"><path d="M4.5 3L7.5 6l-3 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        <span class="pr-who">${who}</span>
        <span class="pr-do">${monoHtml(s)}<span><b>${KIND[r.kind]}</b><i>${s.logo ? '' : `${esc(s.name)} · `}${esc(s.store.split(' · ')[0])} · ${s.mi} mi</i></span></span>
        <span class="pr-gets">${gets}${late ? `<em>${late === 1 ? '1 item arrives' : `${late} items arrive`} after it’s needed</em>` : ''}</span>
        <span class="pr-its">${thumbs(r.lines)}<i>${its.length} ${its.length === 1 ? 'item' : 'items'} · ${money(tot)}</i></span>
        <span class="pr-act">${done && r.kind !== 'store' ? `<button type="button" class="btn po-view" data-act="po-open" data-k="${r.k}" title="Open the purchase order"><span class="ok-dot">✓</span> Ordered · View PO</button>` : `<button type="button" class="btn${done ? ' ok' : ''}" data-act="pr-done" data-k="${r.k}">${act}</button>`}</span>
      </div>${table}</div>`;
  };
  const shown = G.map(g => ({b: g.b, rows: g.rows.filter(r => !S.tlMeth.size || S.tlMeth.has(r.kind)).map(r => ({...r, lines: r.lines.filter(L => L.needs.some(conOk))})).filter(r => r.lines.length)}));
  const meth = {store: 'In store', pickup: 'Deliver to store', delivery: 'Delivery'};
  const note = !filt ? '' : `<div class="pr-filt"><span>Showing only <b>${[S.tlCon.size ? andList([...S.tlCon].map(esc)) : '', S.tlMeth.size ? andList([...S.tlMeth].map(k => meth[k])) : ''].filter(Boolean).join(' · ')}</b>, as filtered on the timeline.</span><button type="button" class="link" data-act="tl-fclear">Show all orders</button></div>`;
  if(filt && !shown.some(g => g.rows.length)) return `<section class="rv-sec pr-grp">${note}<p class="rv-fine">No orders match these filters.</p></section>`;
  // Each date's orders in one go: draft POs for the ones still to order (in-store buys aren't ordered)
  const grpOrder = g => { const rs = g.rows.filter(r => r.kind !== 'store' && !isDone(r.k, false)); if(S.placed || rs.length < 2) return '';
    const tot = rs.reduce((a, r) => a + r.lines.reduce((b, L) => b + L.b.total, 0), 0);
    return `<button type="button" class="btn ink pr-all" data-act="place-grp" data-ks="${esc(rs.map(r => r.k).join(','))}" title="A draft purchase order for each of these ${rs.length}, to check before anything is sent">Bulk order · ${money(tot)}</button>`; };
  return note.replace('class="pr-filt"', 'class="pr-filt top"') + shown.map((g, i) => g.rows.length ? `<section class="rv-sec pr-grp${i === shown.findIndex(x => x.rows.length) ? ' first' : ''}" id="grp-${i}"><div class="pr-hrow"><h2 class="pr-h">${grpTitle(g)}</h2>${grpOrder(g)}</div>
    <div class="pr-box">${i === shown.findIndex(x => x.rows.length) ? head : ''}${g.rows.map(row).join('')}</div></section>` : '').join('');
}
/* ── Kai found fixes for you ──
   Each problem Kai can see on the list, what it suggests, what that changes
   (time and cost), and one click to do it — or Keep as is. Late items first:
   another store that has it in time ("Switch to Lowe's"); failing that, a
   similar product that gets here in time ("Swap it"). Then tasks with no
   product: Kai's top pick for each. Allowances aren't policed here. */
const daysTxt = k => `${k} ${k === 1 ? 'day' : 'days'}`;
const arrOf = (p, q, o) => (pickOn() && o.stock >= buy(p, q, o).n) ? TOMORROW : o.ship;
const shortNm = p => p.name.split(/,|\(/)[0].trim();
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function findFixes(lines){
  const F = [], sw = new Map(), swaps = [], stuck = [];
  lines.filter(L => L.late).forEach(L => {
    const late = dayN(L.arrive) - dayN(L.need);
    const alt = L.p.offers.filter(o => o.sup !== L.sup && supOk(o.sup)).map(o => ({o, arr: arrOf(L.p, L.qty, o)})).filter(a => a.arr <= L.need).sort((a, b) => a.arr - b.arr)[0];
    if(alt){ if(!sw.has(alt.o.sup)) sw.set(alt.o.sup, []); sw.get(alt.o.sup).push({L, late, alt}); return; }
    const c = BY_CAT[L.p.cat].filter(p => p.sku !== L.p.sku && sold(p) && L.needs.every(n => fitsNeed(p, n)))
      .map(p => { const o = p.offers.filter(x => supOk(x.sup)).map(x => ({o: x, arr: arrOf(p, L.qty, x)})).sort((a, b) => a.arr - b.arr)[0]; return o && {p, o: o.o, arr: o.arr}; })
      .filter(x => x && x.arr <= L.need).sort((a, b) => (b.p.mood - a.p.mood) || Math.abs(a.p.price - L.p.price) - Math.abs(b.p.price - L.p.price))[0];
    if(c) swaps.push({L, late, c}); else stuck.push({L, late});
  });
  sw.forEach((its, sup) => {
    const nm = SUPPLIERS[sup].name, max = Math.max(...its.map(x => x.late)), first = its.reduce((a, x) => x.alt.arr < a ? x.alt.arr : a, its[0].alt.arr);
    const delta = its.reduce((a, x) => a + buy(x.L.p, x.L.qty, x.alt.o).total - x.L.b.total, 0), n = its.length;
    F.push({id: 'sw-' + sup, ps: its.map(x => x.L.p), keys: its.map(x => x.L.key),
      prob: `${n === 1 ? `The ${esc(shortNm(its[0].L.p))} arrives` : `${n} items arrive`} ${n > 1 ? 'up to ' : ''}${daysTxt(max)} after ${n === 1 ? 'it’s' : 'they’re'} needed.`,
      sug: `Get ${n === 1 ? 'it' : 'them'} from ${esc(nm)} instead, ready ${rel(first)}.`, time: `<b class="ok">On time</b> · ${n > 1 ? 'up to ' : ''}${daysTxt(max)} sooner`, delta, cta: `Switch to ${esc(nm)}`,
      apply: () => { const snap = its.flatMap(x => x.L.needs.map(m => [m, S.offer[m.id]])); its.forEach(x => x.L.needs.forEach(m => { S.offer[m.id] = sup; })); return () => snap.forEach(([m, o]) => { if(o) S.offer[m.id] = o; else delete S.offer[m.id]; }); }});
  });
  if(swaps.length){
    const max = Math.max(...swaps.map(x => x.late)), n = swaps.length, last = swaps.reduce((a, x) => x.c.arr > a ? x.c.arr : a, swaps[0].c.arr);
    const delta = swaps.reduce((a, x) => a + buy(x.c.p, x.L.qty, x.c.o).total - x.L.b.total, 0);
    F.push({id: 'swap', ps: swaps.map(x => x.L.p), keys: swaps.map(x => x.L.key),
      prob: `${n === 1 ? `The ${esc(shortNm(swaps[0].L.p))} arrives` : `${n} items arrive`} ${n > 1 ? 'up to ' : ''}${daysTxt(max)} late, and no store has ${n === 1 ? 'it' : 'them'} sooner.`,
      sug: `Swap to ${n === 1 ? 'a similar product' : 'similar products'} that ${n === 1 ? 'gets' : 'get'} here in time: ${andList(swaps.map(x => esc(shortNm(x.c.p))))}. Here ${rel(last)}.`, time: `<b class="ok">On time</b> · ${n > 1 ? 'up to ' : ''}${daysTxt(max)} sooner`, delta, cta: n === 1 ? 'Swap it' : 'Swap them',
      apply: () => { const snap = swaps.flatMap(x => x.L.needs.map(m => [m, m.pick, S.offer[m.id]])); swaps.forEach(x => x.L.needs.forEach(m => { m.pick = x.c.p.sku; S.offer[m.id] = x.c.o.sup; })); return () => snap.forEach(([m, pk, o]) => { m.pick = pk; if(o) S.offer[m.id] = o; else delete S.offer[m.id]; }); }});
  }
  stuck.forEach(x => F.push({id: 'stuck-' + x.L.key, ps: [x.L.p], keys: [x.L.key], prob: `The ${esc(shortNm(x.L.p))} arrives ${daysTxt(x.late)} after it’s needed.`,
    sug: 'No store or similar product gets here sooner. Order it today so the wait is as short as it can be.', time: `Here ${wmd(x.L.arrive)}`, delta: null}));
  const todo = NEEDS.filter(n => !n.pick && !n.of).map(n => { const p = BY_CAT[n.cat].filter(q => sold(q) && fitsNeed(q, n)).sort((a, b) => score(b, [n]) - score(a, [n]))[0]; return p && {n, p, o: firstOffer(p)}; }).filter(Boolean);
  if(todo.length){
    const n = todo.length, last = todo.reduce((a, x) => { const d = arrOf(x.p, x.n.qty, x.o); return d > a ? d : a; }, TODAY);
    F.push({id: 'todo', ps: todo.map(x => x.p), see: 'fix-todo',
      prob: `${n} ${n === 1 ? 'task has' : 'tasks have'} no product yet.`, sug: n <= 3 ? `Add Kai’s top pick for ${n === 1 ? 'it' : 'each'}: ${andList(todo.map(x => esc(shortNm(x.p))))}.` : `Add Kai’s top pick for each, so every task is on an order.`,
      time: `Here ${rel(last)}`, delta: todo.reduce((a, x) => a + buy(x.p, x.n.qty, x.o).total, 0), add: true, cta: n === 1 ? 'Add it' : 'Add them',
      apply: () => { todo.forEach(x => { x.n.pick = x.p.sku; }); return () => todo.forEach(x => { x.n.pick = null; }); }});
  }
  return F;
}
const costTxt = f => f.delta == null ? '—' : Math.abs(f.delta) < .5 ? '<b class="ok">$0 extra</b>' : f.delta < 0 ? `<b class="ok">Saves ${money0(-f.delta)}</b>` : `<b class="${f.add ? 'add' : 'up'}">+${money0(f.delta)}${f.add ? '' : ' more'}</b>`;
let FIXES = [];
function fixesHtml(lines){
  FIXES = findFixes(lines);
  const live = FIXES.filter(f => !S.fixKeep.has(f.id)), act = live.filter(f => f.apply), kept = FIXES.length - live.length;
  if(!FIXES.length) return '';
  const tot = act.reduce((a, f) => a + (f.delta || 0), 0), lateFix = act.some(f => f.id !== 'todo');
  const all = act.length > 1 ? `<div class="fx-all"><span>Fix all: <b class="ok">${[lateFix ? 'everything on time' : '', act.some(f => f.id === 'todo') ? 'every task has a product' : ''].filter(Boolean).join(' · ')}</b> · ${costTxt({delta: tot, add: true})}</span><button type="button" class="btn pri" data-act="fix-all">Fix all</button></div>` : '';
  const card = f => `<div class="fx">
    <div class="fx-c"><span class="k">Problem</span><p>${f.prob}</p><span class="fx-ths">${[...new Set(f.ps)].slice(0, 5).map(p => `<img src="${ART.product(p)}" alt="" title="${esc(p.name)}">`).join('')}</span></div>
    <div class="fx-c"><span class="k">Kai suggests</span><p>${f.sug}</p></div>
    <div class="fx-c"><span class="k">What changes</span><dl><div><dt>Time</dt><dd>${f.time}</dd></div><div><dt>Cost</dt><dd>${costTxt(f)}</dd></div></dl></div>
    <div class="fx-a">${f.apply ? `<button type="button" class="btn pri" data-act="fix-do" data-f="${f.id}">${f.cta}</button>` : ''}<button type="button" class="btn" data-act="fix-keep" data-f="${f.id}">Keep as is</button>
      <button type="button" class="link" ${f.see ? `data-act="${f.see}"` : `data-act="rv-view" data-key="${f.keys[0]}"`}>See ${f.ps.length} ${f.ps.length === 1 ? 'item' : 'items'}</button></div></div>`;
  return `<section class="rv-sec fx-sec"><div class="fx-top"><h2 class="pr-h">Kai found fixes for you</h2>${all}</div>
    ${live.length ? live.map(card).join('') : '<p class="fx-none">Nothing left to fix.</p>'}
    ${kept ? `<button type="button" class="link fx-kept" data-act="fix-unkeep">${kept} kept as is · show again</button>` : ''}</section>`;
}
function renderReview(){
  const host = $('#review'); let el = $('#rvScroll');
  if(!el){ el = document.createElement('div'); el.id = 'rvScroll'; el.className = 'rv-scroll'; host.appendChild(el); }
  if(!picksReady()){ poTop(null); el.innerHTML = `<div class="rv"><div class="pk-wrap">${pkCardHtml('review')}</div></div>`; return; }
  const keep = el.scrollTop, lines = orderLines();
  const bySup = new Map(); lines.forEach(L => { if(!bySup.has(L.ord)) bySup.set(L.ord, []); bySup.get(L.ord).push(L); });
  const sups = [...bySup.keys()].sort((a, b) => bySup.get(b).length - bySup.get(a).length);   // order keys: 'sup|buyer'
  const oName = o => { const [sp, by] = o.split('|'); return `${SUPPLIERS[sp].name} · ${by}`; }, oMono = o => SUPPLIERS[o.split('|')[0]];
  const sub = lines.reduce((a, L) => a + L.separate, 0), total = lines.reduce((a, L) => a + L.b.total, 0), combined = sub - total, tax = total * .07;
  const todo = NEEDS.filter(n => !n.pick && !isGC(n)).length;
  // Demo: Shop MVP's Review & order: checks, one card per order, payment; no timeline or tracking.
  // The summary: a bar pinned to the bottom, so the orders get the full width.
  const bar = `<div class="rv-bar">
    <div class="rb-more"><dl class="rb-sum"><div><dt>Materials</dt><dd>${money(sub)}</dd></div>${combined > .5 ? `<div><dt>Combined across rooms</dt><dd class="ok">−${money(combined)}</dd></div>` : ''}<div><dt>Estimated tax</dt><dd>${money(tax)}</dd></div><div class="est"><dt>Materials estimate for the job</dt><dd>${money(JOB.materialsEstimate)}</dd></div></dl></div>
    <div class="rb-in">
      <div class="rb-ords">${sups.map(s => `<button type="button" class="rb-o" data-act="jump-ord" data-ord="${s}" title="Go to the ${esc(oName(s))} order"><span class="mono" style="background:${oMono(s).tone}">${oMono(s).mono}</span><span class="nm">${esc(s.split('|')[1])}</span><span class="num">${money(bySup.get(s).reduce((a, L) => a + L.b.total, 0))}</span></button>`).join('')}</div>
      <button type="button" class="rb-tot" title="Hover for the breakdown"><span class="k">Order amount</span><b class="num">${money(total + tax)}</b><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 7.5 6 4l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      ${S.placed ? `<button class="btn ink lg" data-act="screen" data-v="pickup">Open the pickup list</button>` : `<button class="btn pri lg" data-act="place">Submit ${sups.length} orders</button>`}
    </div></div>`;
  host.classList.toggle('po-focus', !!S.po);   // the purchase order is a focused page: no left panel
  if(S.po){ const doc = poDocHtml(); if(doc){ el.innerHTML = doc; poTop(el.querySelector('.po-bar')); poSpy(); return; } host.classList.remove('po-focus'); }
  poTop(null);
  if(S.sow && S.placed){ host.classList.add('po-focus'); el.innerHTML = sowHtml(); el.scrollTop = S.sowTop || 0; S.sowTop = 0; return; }   // demo: the scope of work
  el.innerHTML = `<div class="rv">
    <div class="rv-top"><div><button class="link" data-act="screen" data-v="shop">← Back to shopping</button><h1 style="margin-top:10px">${S.placed ? 'Orders' : 'Review order'}</h1>
      <p>${esc(JOB.street)} · ${lines.length} lines from ${NEEDS.filter(n => n.pick).length} items · ${sups.length} orders</p></div>
</div>
    <nav class="rv-jump" aria-label="Jump to an order"><span class="k">Orders</span>${sups.map(s => `<button type="button" class="rv-jump-b" data-act="jump-ord" data-ord="${s}"><span class="mono" style="background:${oMono(s).tone}">${oMono(s).mono}</span><span>${esc(oName(s))}</span><span class="num">${money(bySup.get(s).reduce((a, L) => a + L.b.total, 0))}</span></button>`).join('')}</nav>
    ${S.placed ? `<div class="placed"><span class="ic">✓</span><div><b>${sups.length} orders submitted</b><p>Pickups are ready tomorrow at 7 AM. ${TEAM.JR.name} has the pickup list; S. Patel and T. Oyelaran were told. Swaps at the store follow your swap rules.</p></div><span class="placed-acts"><button class="btn pri" data-act="sow-open">View scope of work</button><button class="btn" data-act="screen" data-v="pickup">See the pickup list</button></span></div>` : ''}
    <div>
      ${S.placed ? '' : `<section class="rv-sec"><h2>Before you order <span>Kai checked the list · none of these stop you from submitting</span></h2>${checksHtml(lines)}</section>`}
      <section class="rv-sec"><h2>Your orders <span>one per supplier and buyer · same items from different rooms are bought as one line</span></h2>${sups.map(s => orderCard(s, bySup.get(s))).join('')}
        <p class="rv-fine">${S.placed ? 'Orders and POs are on the job’s Documents tab.' : `One order and PO per supplier and buyer.${todo ? ` ${todo} that ${todo === 1 ? 'needs' : 'need'} a product will follow later.` : ''}`} Anything chosen later goes on a new order. Submitted orders are never edited.</p></section>
      <section class="rv-sec"><h2>Payment</h2><div class="pay">
        <div class="pay-row"><span class="k">Pay with</span><span><b style="color:var(--ink)">Kai Pro account</b> · Net 30 · billed to Main St Renovation</span><button class="link">Change</button></div>
        <div class="pay-row"><span class="k">PO numbers</span><span>Added to each order automatically, so invoices match the job</span><span></span></div>
        <div class="pay-row"><span class="k">Receives it</span><span><b style="color:var(--ink)">${TEAM.JR.name}</b> · ${esc(TEAM.JR.role)} — pickup lists, delivery texts, swap requests</span><button class="link">Change</button></div>
        <div class="pay-row"><span class="k">Substitutions</span><span>Your team’s setting: <b style="color:var(--ink)">replace with any similar item</b> within 10% or $150 of the line, with <b style="color:var(--success)">no change order</b>. Anything else asks you first.</span><button class="link" data-act="screen" data-v="pickup">See how</button></div>
      </div></section>
    </div>
    </div>${bar}`;
  el.scrollTop = keep;
  reviewSpy();
}
/* ── Demo: the official scope of work, issued with the orders ──
   Every task in the scope, room by room, with its products and labor. Products bought
   through Kai carry their store and order; tasks whose product isn't bought through Kai
   stay in the scope, marked as supplied by their contractor. */
const SOW = {id: 'SOW-00000E7D', ver: 'Scope V3', propId: '418207', market: 'Wilmington', type: 'Acquisition', listed: '2,140 sqft', beds: '4 / 2.5', built: '1978',
  access: 'Lockbox 4412 · side door', questions: 'M. Abbott · (910) 555-0148'};
const SOW_PRE = {kitchen: 'KIT', living: 'LIV', bed2: 'BD2', bath: 'BTH', pbath: 'PBA', pbed: 'PBD'};
const TRADE = {'Apex Carpentry': 'Carpentry', 'Stone Bros': 'Stone & tile', 'FloorWorks': 'Flooring & paint', 'BrightElectric': 'Electrical'};
const sowCode = n => `${SOW_PRE[n.room] || 'GEN'}-${(_h(n.id) >>> 0).toString(16).toUpperCase().slice(-4).padStart(4, '0')}`;
function sowHtml(){
  const fmt = d => d.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
  const tasks = firstPerTask(NEEDS.filter(n => !n.of));
  const lab = n => LABOR[n.id] || 0, mat = n => optsOf(n).reduce((a, o) => a + needTotal(o), 0);
  const total = tasks.reduce((a, n) => a + lab(n) + mat(n), 0) + LO_SUM(), viaKai = tasks.reduce((a, n) => a + mat(n), 0);
  const others = tasks.filter(isGC);
  const ords = new Set(orderLines().map(L => L.ord)).size;
  const prodRow = o => { const p = o.pick && CATALOG[o.pick], who = installerOf(o.of ? need(o.of) : o);
    if(!p) return `<tr class="sow-off"><td class="sow-p"><div class="sow-pi"><span class="sow-lg sow-none" aria-hidden="true">${isGC(o) ? HAT : '—'}</span><span><b>${esc(o.of ? (o.opt || CAT_INFO[o.cat].label) : CAT_INFO[o.cat].label)}</b><i>${isGC(o) ? `Supplied by ${esc(who)} · not bought through Kai` : 'Product not chosen yet · bought through Kai later'}</i></span></div></td><td class="sow-m">${esc(o.opt && !o.of ? o.opt : '')}</td><td class="num">${esc(qtyText(o.cat, o.qty))}</td><td class="num sow-mu">—</td><td class="num sow-mu">${isGC(o) ? 'By contractor' : 'To come'}</td></tr>`;
    const of = offerOf(o, p), b = buy(p, o.qty, of), sp = SUPPLIERS[of.sup];
    return `<tr><td class="sow-p"><div class="sow-pi"><span class="sow-lg">${sp.logo ? supLogo(of.sup) : esc(sp.mono || sp.name)}</span><span><b>${esc(p.name)}</b><i>${esc(qtyText(o.cat, o.qty))} · SKU ${esc(p.sku)} · Kai order · ${esc(sp.name)}</i></span></div></td><td class="sow-m">${esc(o.of ? (o.opt || '') : '')}</td><td class="num">${b.n}</td><td class="num">${money(of.price)}</td><td class="num"><b>${money(b.total)}</b></td></tr>`; };
  const rooms = ROOMS.map(r => { const ts = tasks.filter(n => n.room === r.id), lo = LABOR_ONLY.filter(t => t.room === r.id); if(!ts.length && !lo.length) return '';
    const rt = ts.reduce((a, n) => a + lab(n) + mat(n), 0) + LO_SUM(lo);
    const body = ts.map(n => { const who = installerOf(n), opts = optsOf(n).flatMap(withMore);
      return `<article class="sow-t"><div class="sow-th"><div><span class="sow-code">${sowCode(n)}</span><h4>${esc(n.task)}<span class="sow-st">◇ Not started</span></h4></div>
          <div class="sow-who"><span class="k">Assigned to · Trade</span><span><b>${esc(who)}</b> · ${esc(TRADE[who] || 'General')}</span></div></div>
        ${n.desc ? `<span class="k">Description</span><p class="sow-d">${esc(n.desc)}</p>` : ''}
        <table class="sow-tb"><thead><tr><th>Product</th><th>Modifier</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>
          <tbody>${opts.map(prodRow).join('')}${lab(n) ? '' : '<!--'}<tr class="sow-lab"><td class="sow-p"><div class="sow-pi"><span class="sow-lg sow-none" aria-hidden="true">⚒</span><span><b>Labor</b><i>${esc(who)}</i></span></div></td><td></td><td class="num">1</td><td class="num">${money(lab(n))}</td><td class="num"><b>${money(lab(n))}</b></td></tr>${lab(n) ? '' : '-->'}</tbody></table></article>`; }).join('');
    return `<section class="sow-room" id="sow-${r.id}"><div class="sow-rh"><b>${esc(r.name.toUpperCase())}</b><span>· ${r.w * r.h} sqft</span><span>· ${ts.length + lo.length} ${ts.length + lo.length === 1 ? 'task' : 'tasks'}</span><b class="num">${money(rt)}</b></div>${body}${lo.map(t => `<article class="sow-t"><div class="sow-th"><div><span class="sow-code">${SOW_PRE[t.room]}-${(_h(t.id) >>> 0).toString(16).toUpperCase().slice(-4)}</span><h4>${esc(t.task)}<span class="sow-st">◇ Not started</span></h4></div>
        <div class="sow-who"><span class="k">Assigned to · Trade</span><span><b>${esc(t.crew)}</b> · ${esc(TRADE[t.crew] || 'General')}</span></div></div>
      <span class="k">Description</span><p class="sow-d">${esc(t.desc)}</p>
      <table class="sow-tb"><thead><tr><th>Product</th><th>Modifier</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>
        <tbody><tr class="sow-off"><td class="sow-p"><div class="sow-pi"><span class="sow-lg sow-none" aria-hidden="true">—</span><span><b>No products</b><i>Labor only</i></span></div></td><td></td><td class="num">—</td><td class="num sow-mu">—</td><td class="num sow-mu">—</td></tr>
        <tr class="sow-lab"><td class="sow-p"><div class="sow-pi"><span class="sow-lg sow-none" aria-hidden="true">⚒</span><span><b>Labor</b><i>${esc(t.crew)}</i></span></div></td><td></td><td class="num">1</td><td class="num">${money(t.labor)}</td><td class="num"><b>${money(t.labor)}</b></td></tr></tbody></table></article>`).join('')}</section>`; }).join('');
  const f = (k, v) => `<div><span class="k">${k}</span><span>${v}</span></div>`;
  return `<div class="sow-page">
    <div class="sow-bar"><button type="button" class="link" data-act="sow-close">← Orders</button><span class="sow-crumb">Documents <i>›</i> <b>${SOW.ver}</b></span><span class="sp"></span>
      <label class="sow-jump"><span class="sr">Jump to</span><select data-sowjump><option value="">Jump to</option>${ROOMS.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></label>
      <button type="button" class="btn ink" data-act="sow-print">Print</button><button type="button" class="btn ink" data-act="sow-print" title="Save as PDF from the print dialog">Export</button></div>
    <div class="sow-paper">
      <header class="sow-hd"><div><p class="sow-eye"><span class="sow-badge">Approved</span>Scope of work · <b>${SOW.id}</b></p><h1>${esc(JOB.street)}</h1><p class="sow-city">${esc(JOB.city)}</p></div>
        <div class="sow-tot"><span class="k">Scope total</span><b class="num">${money(total)}</b><span>Approved budget <b>${money(JOB_BUDGET)}</b></span></div></header>
      <div class="sow-g3">${f('Approved', fmt(new Date(2026, 11, 1)))}${f('Access', SOW.access)}${f('Questions', SOW.questions)}</div>
      <div class="sow-g4">${f('Property ID', SOW.propId)}${f('Job name', esc(JOB.name))}${f('Market', SOW.market)}${f('Type', SOW.type)}${f('Listed', SOW.listed)}${f('Measured', ROOMS.reduce((a, r) => a + r.w * r.h, 0).toLocaleString() + ' sqft')}${f('Beds / Baths', SOW.beds)}${f('Built', SOW.built)}</div>
      <div class="sow-src"><div><span class="k">Materials bought through Kai</span><b class="num">${money(viaKai)}</b><span>${ords} orders · submitted ${fmt(new Date(2026, 11, 1))}</span></div>
        <div><span class="k">Supplied by contractors</span><b>${others.length} ${others.length === 1 ? 'task' : 'tasks'}</b><span>Not bought through Kai; priced in each contractor’s labor</span></div>
        <div><span class="k">Labor</span><b class="num">${money(tasks.reduce((a, n) => a + lab(n), 0) + LO_SUM())}</b><span>${new Set(tasks.map(installerOf).concat(LABOR_ONLY.map(t => t.crew))).size} contractors · ${LABOR_ONLY.length} labor-only ${LABOR_ONLY.length === 1 ? 'task' : 'tasks'}</span></div></div>
      ${rooms}</div></div>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-act^="sow-"]'); if(!t) return;
  const a = t.dataset.act;
  if(a === 'sow-open'){ S.sow = true; render(); }
  else if(a === 'sow-close'){ S.sow = false; render(); }
  else if(a === 'sow-print') window.print();
});
document.addEventListener('change', e => {
  if(!e.target.matches || !e.target.matches('[data-sowjump]')) return;
  const el = document.getElementById('sow-' + e.target.value), sc = $('#rvScroll'); e.target.value = '';
  if(el && sc) sc.scrollTo({top: sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 64, behavior: 'smooth'});
});

/* Jumping to a supplier's order, and showing which one you're in. */
function jumpSup(ord){
  const el = $('#rvScroll'), card = [...el.querySelectorAll('.order[data-ord]')].find(o => o.dataset.ord === ord); if(!card) return;
  const bar = el.querySelector('.rv-jump'), off = (bar && bar.offsetHeight ? bar.offsetHeight : 0) + 16;
  const to = el.scrollTop + card.getBoundingClientRect().top - el.getBoundingClientRect().top - off;
  const from = el.scrollTop, t0 = performance.now(), MS = 420, calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step = now => { const k = Math.min(1, (now - t0) / MS); el.scrollTop = from + (to - from) * (1 - Math.pow(1 - k, 3)); if(k < 1) requestAnimationFrame(step); };
  if(calm) el.scrollTop = to; else requestAnimationFrame(step);
  setTimeout(() => { el.scrollTop = to; }, MS + 60);
  const hd = card.querySelector('.order-hd'); hd.classList.remove('flash'); void hd.offsetWidth; hd.classList.add('flash');
}
function reviewSpy(){
  const el = $('#rvScroll'); if(!el || S.screen !== 'review') return;
  const bar = el.querySelector('.rv-jump'), line = el.getBoundingClientRect().top + (bar && bar.offsetHeight ? bar.offsetHeight : 0) + 60;
  let cur = null; el.querySelectorAll('.order[data-ord]').forEach(o => { if(o.getBoundingClientRect().top <= line) cur = o.dataset.ord; });
  el.querySelectorAll('[data-act="jump-ord"]').forEach(b => b.classList.toggle('on', b.dataset.ord === cur));
}
document.addEventListener('scroll', e => { if(e.target && e.target.id === 'rvScroll') reviewSpy(); }, true);
/* Shop scroll-spy: the task at the top of the main panel lights up in the left panel,
   along with its department and product type, and the left panel scrolls to keep it in view. */
let SPY_RAF = 0, SPY_K = '';
function shopSpy(){
  const main = $('#shop .work-main'), list = $('#list'); if(!main || !list || S.screen !== 'shop' || tabPageOn() || !picksReady()) return;
  const secs = [...main.querySelectorAll('.roomv .rm > .nb, .roomv .rm > .nb-grp')]; if(!secs.length) return;
  const hd = main.querySelector('.shelf-hd.rm-stick, .roomv .rm-hd'), line = main.getBoundingClientRect().top + (hd ? hd.offsetHeight : 0) + 60;
  let cur = secs[0]; for(const el of secs){ if(el.getBoundingClientRect().top <= line) cur = el; else break; }
  const id = cur.dataset.need || cur.querySelector('[data-need]')?.dataset.need, n = id && need(id); if(!n) return;
  const k = tkOf(n); if(k === SPY_K && list.querySelector('.spy')) return; SPY_K = k;
  list.querySelectorAll('.spy').forEach(x => x.classList.remove('spy'));
  const row = [...list.querySelectorAll('.nv-task[data-id]')].find(r => { const m = need(r.dataset.id); return m && tkOf(m) === k; });
  if(!row) return;
  row.classList.add('spy');
  row.closest('.nv-set')?.querySelector('.nv-sh')?.classList.add('spy');
  row.closest('.nv-grp')?.querySelector('.nv-gh')?.classList.add('spy');
  // keep it in view inside the panel's own scroll, below its sticky headers
  let sc = row.parentElement; while(sc && sc !== document.body && !(sc.scrollHeight > sc.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
  if(!sc || sc === document.body) return;
  const r = row.getBoundingClientRect(), b = sc.getBoundingClientRect(), pad = 96;
  if(r.top < b.top + pad || r.bottom > b.bottom - 24) sc.scrollTo({top: sc.scrollTop + (r.top - b.top) - pad, behavior: 'smooth'});
}
document.addEventListener('scroll', e => { if(e.target && e.target.classList && e.target.classList.contains('work-main') && e.target.closest('#shop')){ cancelAnimationFrame(SPY_RAF); SPY_RAF = requestAnimationFrame(shopSpy); } }, true);

/* ═════════════ PICKUP (phone) ═════════════ */
// "Within the template": a product the job's template already uses for that kind of item
const inTemplate = c => Object.values(TEMPLATE_PICK).includes(c.sku);
function pickupLines(){
  return orderLines().filter(L => L.sup === 'hd' && L.pickup).sort((a, b) => a.o.aisle.localeCompare(b.o.aisle, undefined, {numeric: true}));
}
function swapOptions(L){
  const base = L.b.total;
  const ids = new Set(L.backups), mode = subMode(L.needs[0]);
  const cands = BY_CAT[L.p.cat].filter(c => c.sku !== L.p.sku && c.offers.some(o => o.sup === 'hd' && o.stock >= buy(c, L.qty, o).n));
  const out = cands.map(c => {
    const o = c.offers.find(x => x.sup === 'hd'), b = buy(c, L.qty, o), delta = b.total - base;
    const backup = ids.has(c.sku), tpl = inTemplate(c);
    const ok = mode === 'choose' ? backup : mode === 'template' ? (backup || tpl) : false;
    return {c, o, b, delta, ok, backup,
      why: backup ? `Chosen substitute · ${delta > 0 ? `+${money0(delta)}` : 'same or less'}` : mode === 'approval' ? 'This item is set to ask first'
        : mode === 'choose' ? 'Not one of the chosen substitutes' : tpl ? `Within the template · ${delta > 0 ? `+${money0(delta)}` : 'same or less'}` : 'Not in the template — asks the manager'};
  }).sort((a, b) => (b.backup - a.backup) || (b.ok - a.ok) || (Math.abs(a.delta) - Math.abs(b.delta)));   // closest match first, not cheapest
  // A few that just work, then the closest ones that would need the manager.
  if(mode === 'approval') return out.slice(0, 4);   // every option asks, so show a few more
  return out.filter(o => o.ok).slice(0, 3).concat(out.filter(o => !o.ok).slice(0, 2));
}
function renderPickup(){
  const el = $('#pickup'), lines = pickupLines();
  const flagged = lines.find(L => L.p.sku === 'DT-RIT') || lines[0];
  const ready = lines.filter(L => L.how === 'Ready for pickup'), later = lines.filter(L => L.how !== 'Ready for pickup');
  const got = ready.filter(L => S.pk.got.has(L.p.sku) || S.pk.swaps[L.p.sku] || S.pk.skip.has(L.p.sku)).length;
  const line = L => {
    const sw = S.pk.swaps[L.p.sku], sk = S.pk.skip.has(L.p.sku), miss = L === flagged && !sw && !sk, g = S.pk.got.has(L.p.sku);
    const p = sw ? CATALOG[sw.to] : L.p, b = sw ? buy(p, L.qty, sw.o) : L.b;
    return `<div class="pl${g || sw || sk ? ' got' : ''}${miss ? ' miss' : ''}${sw ? ' swapped' : ''}"><img src="${ART.product(p)}" alt=""><span class="tx"><b>${esc(p.name)}</b><span>${b.label}${b.sub ? ` · ${b.sub}` : ''} · ${esc((sw ? sw.o : L.o).aisle)}</span></span>
      <button class="ck" data-act="got" data-sku="${L.p.sku}" aria-label="Got it">✓</button>
      ${miss ? `<span class="oos"><span class="dot err"></span><span style="font-size:12.5px;color:#8a3a2f">Shelf is empty — store count says 0 since 6:40 AM</span></span><span class="oos"><button class="btn ink" data-act="swap-open" data-sku="${L.p.sku}">${IC.swap} Swap it</button><button class="btn ghost">Ask a store associate</button></span>` : ''}
      ${sw ? `<span class="sw-note"${sw.state === 'asked' ? ' style="color:var(--warn)"' : ''}>${sw.state === 'asked' ? `Waiting on ${TEAM[ME].name} — ${esc(sw.why)}. Keep going.`
        : sw.state === 'approved' ? `Swapped from ${esc(L.p.name)} · approved by ${TEAM[ME].name} · Kai added it to the next change order`
        : sw.pre ? `Swapped from ${esc(L.p.name)} · pre-approved substitution` : `Swapped from ${esc(L.p.name)} · ${esc(sw.why)} · no change order`}<button data-act="swap-undo" data-sku="${L.p.sku}">Undo</button></span>` : ''}
      ${sk ? `<span class="sw-note" style="color:var(--t2)">Left off this pickup · it stays on the list<button data-act="swap-unskip" data-sku="${L.p.sku}">Undo</button></span>` : ''}</div>`;
  };
  let sheet = '';
  if(S.pk.sheet){
    const L = lines.find(x => x.p.sku === S.pk.sheet), mode = subMode(L.needs[0]), opts = mode === 'none' ? [] : swapOptions(L);
    const okOpts = opts.filter(o => o.ok), ask = opts.filter(o => !o.ok);
    const setting = `<div class="ph-set"><span class="sub-ic">${SUB_IC[mode]}</span><span>If it's out: <b>${SUB_OPTS[mode].t}</b>${L.needs[0].subNote ? `<br>Note: “${esc(L.needs[0].subNote)}”` : ''}</span></div>`;
    const opt = (o, best) => `<div class="opt${best ? ' best' : ''}"><div class="top"><img src="${ART.product(o.c)}" alt=""><div><b>${esc(o.c.name)}</b><span>${esc(o.c.brand)} · ${o.b.label} · ${money(o.b.total)} · ${o.o.stock} on the shelf · ${esc(o.o.aisle)}</span></div></div>
      <div class="verdict ${o.ok ? 'ok' : 'ask'}">${o.ok ? (o.backup ? `✓ <span><b>Pre-approved substitution</b></span>` : `✓ <span><b>No change order.</b> ${esc(o.why)}.</span>`) : `! <span><b>Needs ${TEAM[ME].name}'s OK.</b> ${esc(o.why)}. We'll ask now — keep picking up the rest.</span>`}</div>
      <button class="btn ${o.ok ? 'pri' : ''} block" data-act="swap-do" data-from="${L.p.sku}" data-to="${o.c.sku}">${o.ok ? 'Swap to this' : 'Ask to swap'}</button></div>`;
    sheet = `<div class="ph-scrim" data-act="swap-close"></div><div class="ph-sheet"><span class="grab"></span><div class="ph-sheet-hd"><b>Swap ${esc(L.p.name.split(' 3×6')[0])}</b><span>Needed: ${L.b.label} for ${L.needs.map(n => esc(ROOM[n.room].name)).join(', ')} · in stock at this store</span></div>
      <div class="ph-sheet-bd">${setting}${mode === 'none' ? `<p class="ph-none">This one isn't replaced. Leave it off; it stays on the job's list for the next order.</p><button class="btn ink block" data-act="swap-skip" data-sku="${L.p.sku}">Leave it off</button>`
        : `${okOpts.map((o, i) => opt(o, i === 0)).join('')}${ask.length ? `<span class="ph-sec">Needs approval</span>${ask.map(o => opt(o)).join('')}` : ''}`}</div></div>`;
  }
  el.innerHTML = `<div class="pk"><div class="pk-copy"><span class="k">${S.placed ? 'Tomorrow, 7:42 AM' : 'After the orders are placed'}</span><h1>In the store, an empty shelf doesn't stop the job.</h1>
      <p>${TEAM.JR.name}, the crew lead, picks up the Home Depot order. The list comes in aisle order, with each item's quantity in boxes and gallons. When the backsplash tile isn't on the shelf, the swap happens right there. Kai only asks for approval when the swap really changes the job.</p>
      <div class="pk-steps">
        <div><i>1</i><span><b>The list comes in aisle order</b><span>Quantities are in what you carry: boxes, gallons, pieces. Tap ✓ as each goes on the cart.</span></span></div>
        <div><i>2</i><span><b>Out of stock? Tap “Swap it”</b><span>Kai shows what's on this store's shelf right now, following the item's substitution setting: chosen substitutes first, then products within the template.</span></span></div>
        <div><i>3</i><span><b>Inside the rules, it just happens</b><span>The job record updates, the swap is logged with the reason, and the manager is told. No phone call.</span></span></div>
        <div><i>4</i><span><b>Outside the rules, it asks — without stopping</b><span>${TEAM[ME].name} gets one tap to approve; the crew keeps picking up the rest.</span></span></div>
      </div>
      <div class="rulebox"><h3>Substitution (set once for the team, changeable per item)</h3><ol>
        <li><b>Chosen substitutes</b> — picked for the item in advance (“Choose a replacement now”). Always OK: a pre-approved substitution.</li>
        <li><b>Within the template</b> — the team's setting: another product the job's template already uses for this kind of item. OK, and logged.</li>
        <li><b>Anything else</b> asks the job manager. If it's approved, Kai writes it into the next change order. Nobody types it twice.</li></ol></div>
      <p style="margin-top:16px;font-size:13px;color:var(--t2)">Try it: tap <b>Swap it</b> on the tile in the phone.</p>
    </div>
    <div class="phone"><div class="ph-screen"><div class="ph-status"><span>7:42</span><span>●●● ▮</span></div>
      <div class="ph-hd"><span class="k">Pickup · Main St Renovation</span><b>The Home Depot #1863</b><span>Pro desk · order ready since 7:02 AM</span>
        <div class="ph-prog"><div class="bar-track"><span class="b-done" style="width:${ready.length ? got / ready.length * 100 : 0}%"></span></div><span>${got} of ${ready.length}</span></div></div>
      <div class="ph-list">${flagged && !S.pk.swaps[flagged.p.sku] ? `<div class="ph-alert"><span class="dot err"></span><span><b>1 item isn't on the shelf</b>${esc(flagged.p.name)} · ${esc(flagged.o.aisle)}</span><button class="btn ink sm" data-act="swap-open" data-sku="${flagged.p.sku}">Swap it</button></div>` : ''}<div class="ph-aisle">Ready now · in aisle order</div>${ready.map(line).join('')}${later.length ? `<div class="ph-aisle">Ships to the store later</div>${later.map(L => `<div class="pl"><img src="${ART.product(L.p)}" alt=""><span class="tx"><b>${esc(L.p.name)}</b><span>${L.b.label} · arrives ${wmd(L.arrive)}</span></span><span></span></div>`).join('')}` : ''}</div>
      ${sheet}${S.pk.toast ? `<div class="ph-toast">${S.pk.toast}</div>` : ''}</div></div></div>`;
}

/* ═════════════ Actions ═════════════ */
function select(sel){
  const from = S.sel;
  if(JSON.stringify(from) !== JSON.stringify(sel)){ S.tkOpen.clear(); S.tkShut.clear(); S.tkRank.clear(), S.youSet = null; }   // a new page starts from the rule again
  S.sel = sel; S.detail = null; S.detailFor = null; S.detailSh = null; S.q = ''; S.chips.clear(); S.sort = 'rec';
  // demo: the left panel follows a pick made in Scope or Shop. A room, contractor or department it can't show in
  // its current view switches it to the view that has that row (All, Labor, Materials).
  const pvFor = {room: sel.room !== 'all' && 'all', crew: 'labor', dept: 'materials', type: 'materials'}[sel.kind];
  if(pvFor && S.pv !== pvFor){ S.pv = pvFor; S.pvAuto = false; }
  if(S.screen === 'review'){ renderList(); renderReview(); return; }   // Review: the left panel picks what the timeline shows
  if(S.screen === 'kw'){ setPanes(['scope']); return; }   // Overview / Documents: the task opens in Scope
  if(S.screen !== 'shop') S.screen = 'shop';
  render(true);
  // Coming back from a shelf to its room: land on that item, not the top.
  if(sel.kind === 'room' && from.kind === 'need') roomJump(from.id);
  // Keep the list showing where you are.
  const lb = $('#list .list-body'), g = $('#list .grp.on') || $('#list .nv-gh.on') || $('#list .nv-sh.on'), r = $('#list .row.on') || $('#list .nv-task.on');   // demo: the navigator's rows too
  if(g){ const d = g.getBoundingClientRect().top - lb.getBoundingClientRect().top; if(d < 0 || d > lb.clientHeight - 80) lb.scrollTop += d; }
  else if(r) r.scrollIntoView({block: 'nearest'});
}
function roomJump(id){
  const b = document.querySelector(`#work [data-need="${id}"]`); if(!b) return;
  b.scrollIntoView({block: 'start'});
  b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
}
function choose(sku, forId, count, rep){
  if(!forId && S.sel.kind === 'type' && selNeeds().length > 1){ S.detail = null; S.dQty = null; S.dSup = null; render(); pickAsk(sku); return; }   // product first, then its tasks
  if(forId && !rep){ const h = hostOf(need(forId)); if(h && h.pick && h.pick !== sku){ addMore(h, sku, count); return; } }   // adding adds; Replace swaps
  const p = CATALOG[sku], single = !!forId || S.sel.kind === 'need' || (S.sel.kind === 'type' && selNeeds().length === 1);   // one task: Replace says what it replaced
  const shG = null;   // a choice in one room is for that room; Shared products changes them all
  const tgt = (forId ? (shG ? [need(forId), ...shMates(need(forId)).filter(m => m.id !== forId)] : [need(forId)]) : single ? selNeeds() : inclNeeds()).filter(n => fitsNeed(p, n));
  const skipped = (single ? [] : inclNeeds()).filter(n => !fitsNeed(p, n));
  const before = tgt.map(n => [n, n.pick, n.backups.slice(), n.qty, S.offer[n.id]]);
  if(S.dSup && S.detail === sku) tgt.forEach(n => { S.offer[n.id] = S.dSup; });   // the store picked on the product sheet
  else if(rep) tgt.forEach(n => { S.offer[n.id] = prefOffer(p, n).sup; });   // Replace keeps the store when it sells it
  const was = single && tgt[0].pick && tgt[0].pick !== sku ? CATALOG[tgt[0].pick] : null;
  tgt.forEach(n => { n.backups = n.backups.filter(s => s !== sku); n.pick = sku; if(count && single) setCount(n, p, count); });
  S.detail = null; S.dQty = null; S.dSup = null;
  const short = x => shG ? shortName(x) : esc(x.name.split(/,|\(/)[0].trim());   // shared: keep the colour, it's often the only difference
  if(forId && youSettled(need(forId)) && !(shG && tgt.length > 1)) return;   // settled: fold it and move on, no toast (unless other rooms changed with it)
  toast(`${was ? `Replaced ${short(was)} with ${short(p)}` : `Added ${short(p)}`}${shG && tgt.length > 1 ? ` in ${roomsTxt(tgt)}` : single ? '' : ` to ${tgt.map(n => esc(ROOM[n.room].name)).join(', ')}`}.${skipped.length ? ` ${skipped.map(n => esc(ROOM[n.room].name)).join(', ')} needs a ${skipped[0].fit}″ one — add it on its own.` : ''}`,
    () => { before.forEach(([n, pk, bk, q, of]) => { n.pick = pk; n.backups = bk; n.qty = q; if(of) S.offer[n.id] = of; else delete S.offer[n.id]; }); render(); });
  render();
  if(forId){ delete ALT_Q[forId + '|' + sku]; flashPick(forId); }
}
function addMore(n, sku, count){
  const p = CATALOG[sku], had = (n.more || []).find(x => x.pick === sku);
  S.detail = null; S.dQty = null;
  if(had){ toast(`${esc(p.name.split(/,|\(/)[0].trim())} is already on ${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))}.`); S.dSup = null; render(); flashPick(had.id); return; }
  const x = mkMore(n, sku, count ? qtyForCount(p, count) : n.qty), sup = S.dSup || prefOffer(p, n).sup;
  S.offer[x.id] = sup; S.dSup = null;
  const hp = CATALOG[n.pick], want = howOf(offerOf(n, hp).sup, hp.sku, n), lk = `${sup}|${sku}`, hadLk = S.lineFul[lk];
  if(howOf(sup, sku, x) !== want) S.lineFul[lk] = want;
  n.more = (n.more || []).concat(x); delete ALT_Q[n.id + '|' + sku];
  toast(`Added ${esc(p.name.split(/,|\(/)[0].trim())} to ${esc(ROOM[n.room].name)} › ${esc(taskLabel(n))} · ${esc(SUPPLIERS[sup].name)}, ${want}.`, () => { n.more = n.more.filter(y => y !== x); delete S.offer[x.id]; if(hadLk) S.lineFul[lk] = hadLk; else delete S.lineFul[lk]; render(); });
  render(); flashPick(x.id);
}
function toggleBackup(sku, forId){
  const tgt = forId ? [need(forId)] : S.sel.kind === 'need' ? selNeeds() : inclNeeds();
  const on = tgt.every(n => n.backups.includes(sku));
  tgt.forEach(n => {
    if(!n.pick || n.pick === sku) return;
    if(on){ n.backups = n.backups.filter(s => s !== sku); if(!n.backups.length && n.sub === 'choose') n.sub = null; }
    else if(!n.backups.includes(sku)){ n.backups.push(sku); if(n.backups.length > 2) n.backups.shift(); n.sub = 'choose'; }
  });
  toast(on ? 'Removed from substitutes.' : `${esc(CATALOG[sku].name)} is a substitute now. If your pick is out, the crew swaps to it as a pre-approved substitution.`);
  render();
}
function bestBackup(n){
  const p = CATALOG[n.pick];
  return BY_CAT[n.cat].filter(c => c.sku !== p.sku && !n.backups.includes(c.sku) && c.mood && fitsNeed(c, n))
    .sort((a, b) => (Math.abs(a.price - p.price) / p.price - (a.offers.some(o => o.stock > 10) ? .2 : 0)) - (Math.abs(b.price - p.price) / p.price - (b.offers.some(o => o.stock > 10) ? .2 : 0)))[0];
}
function autoBackups(needs){
  let k = 0;
  needs.forEach(n => { if(!n.pick) return; const c = bestBackup(n); if(c && n.backups.length < 2){ n.backups.push(c.sku); k++; } });
  return k;
}
function go(screen){
  // Review opens on everything; going back to shop puts back what you had, unless you picked something here.
  if(screen === 'review' && S.screen !== 'review'){ S.track = false; S.rvBack = S.sel; S.sel = {kind: 'room', room: 'all'}; }
  else if(S.screen === 'review' && screen !== 'review' && S.rvBack){ if(selAll()) S.sel = S.rvBack; S.rvBack = null; }
  S.screen = screen; S.detail = null;
  render(true);
  const sc = screen === 'review' ? $('#rvScroll') : $('#' + screen); if(sc && screen !== 'shop') sc.scrollTop = 0;
}

document.addEventListener('click', e => {   // an open card menu closes when you click anywhere else
  if(NB_EDIT && !e.target.closest('.nb-dd-w')){ NB_EDIT = null; if(!e.target.closest('[data-act]')) renderWork(); }
  if(REF_SW && !e.target.closest('.pane-sw')){ REF_SW = false; if(!e.target.closest('[data-act]')) renderWork(); }
}, true);
document.addEventListener('mouseover', e => {
  const sec = e.target.closest && e.target.closest('#shop .work-main [data-need]'); const n = sec && need(sec.dataset.need), c = n ? n.cat : '';
  if(c === document.body.dataset.mbCat) return; document.body.dataset.mbCat = c;
  document.querySelectorAll('.mb-card').forEach(el => el.classList.toggle('hl', !!c && el.dataset.cats.split(' ').includes(c)));
});
document.addEventListener('keydown', e => { if(e.key === 'Escape' && NB_EDIT){ NB_EDIT = null; renderWork(); } });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if(!t) return;
  // Inside a dialog, only its own buttons act; the backdrop behind it closes it.
  const stop = e.target.closest('[data-stop]');
  if(stop && !stop.contains(t)) return;
  const a = t.dataset.act, sku = t.dataset.sku, id = t.dataset.id;
  if(t.tagName === 'SELECT' || (t.tagName === 'INPUT' && t.type !== 'checkbox')) return;
  switch(a){
    case 'screen':
      if(t.dataset.v === 'shop'){ if(S.shopFresh && picksReady()){ S.shopFresh = false; S.sel = {kind: 'room', room: 'all'}; S.tkOpen.clear(); S.tkShut.clear(); S.tkRank.clear(), S.youSet = null; }   // first visit after picks: All materials
        setPanes(['shop']); break; }   // Shop on its own
      go(t.dataset.v); break;
    case 'inert': toast(`${esc(t.textContent.trim())} isn’t part of this concept.`); break;
    case 'kwtab':
      if((e.metaKey || e.ctrlKey) && S.screen === 'shop'){ besideTab(t.dataset.page); break; }   // ⌘-click: beside the shelf instead
      setPanes([t.dataset.page]); break;
    case 'tcheck': {
      const p = t.dataset.page, ps = curPanes();
      if(ps.includes(p)){ if(ps.length > 1) setPanes(ps.filter(x => x !== p)); break; }   // the only one stays
      if(ps.length >= 2) break;                                                          // two at most
      setPanes([...ps, p]); break;
    }
    case 'doc-dl': toast(`${esc(t.dataset.n)} downloaded as ${t.dataset.k === 'pdf' ? 'PDF' : t.dataset.k === 'csv' ? 'Excel' : 'a photo ZIP'}.`); break;
    case 'reset': location.reload(); break;
    case 'pk-start': pkStart(null); break;
    case 'pk-refresh': { const ks = t.dataset.k ? [t.dataset.k] : [...S.picks.changed.keys()].filter(k => !S.picks.refresh.has(k)); if(ks.length) pkStart(ks); break; }
    case 'pk-demo-change': pkChangeDemo(); break;
    case 'pk-demo-ready': { const P = S.picks, inShop = P.st === 'gen' && S.screen === 'shop'; P.st = 'ready'; P.p = 1; P.at = pkNow(); if(!inShop) pkFirstView(); clearInterval(PK_T); render(); break; }
    case 'pk-demo-load': {   // demo step: Shop from the moment Kai starts, at half speed so there's time to talk over it
      const P = S.picks; MD.pop = null; MD.popMore = false; S.g.on = false; P.changed.clear(); P.refresh.clear();
      S.shOpen.clear(); S.shShut.clear(); S.shSel = null; S.shQ = {}; S.tkOpen.clear(); S.tkShut.clear(); S.tkRank.clear(); S.youSet = null;
      if(S.screen !== 'shop') go('shop'); else if(!curPanes().includes('shop')) setPanes(['shop']);
      pkStart(null); P.ms = PK_MS * 2; const m = $('#shop .work-main'); if(m) m.scrollTop = 0; break; }
    case 'pk-bump': { const P = S.picks, k = t.dataset.k; P.front = [k, ...P.front.filter(x => x !== k)]; pkPatch(); toast('Kai will do this one next.'); break; }
    case 'undo': if(toast.undo){ const u = toast.undo; toast.undo = null; $('#toast').innerHTML = ''; u(); } break;
    case 'group': S.group = t.dataset.v; render(); break;
    case 'pv': S.pv = t.dataset.v; S.pvAuto = false; if(S.sel.room === 'all') render(); else renderList(); break;   // picked by hand: leaving Shop keeps it
    case 'nv-tog': { const k = t.dataset.k; if(t.dataset.o === '1'){ S.pvOpen.delete(k); S.pvShut.add(k); } else { S.pvShut.delete(k); S.pvOpen.add(k); nvKids(k); } renderList(); break; }
    case 'nv-find': S.pvFind = !S.pvFind; if(!S.pvFind) S.pvQ = ''; renderList(); if(S.pvFind){ const i = $('#nvQ'); if(i) i.focus(); } break;
    case 'nv-clear': S.pvQ = ''; renderList(); break;
    case 'flt-menu': S.fltOpen = !S.fltOpen; renderList(); break;
    case 'filter': S.filter = t.dataset.v; S.fltOpen = false; if(S.screen === 'kw') renderList(); else if(S.screen !== 'shop') go('shop'); else render(); break;
    case 'sel-need': select({kind: 'need', id}); break;
    case 'task-open': taskAsk(id); break;   // a shelf's task heading: the task, in a window
    case 'tl-con': case 'tl-meth': { const set = a === 'tl-con' ? S.tlCon : S.tlMeth, v = t.dataset.v; if(set.has(v)) set.delete(v); else set.add(v); renderReview(); break; }
    case 'tf-open': S.tfOpen = S.tfOpen === t.dataset.v ? null : t.dataset.v; renderReview(); break;
    case 'tf-clear1': (t.dataset.v === 'con' ? S.tlCon : S.tlMeth).clear(); S.tfOpen = null; renderReview(); break;
    case 'tl-fclear': S.tlCon.clear(); S.tlMeth.clear(); renderReview(); break;
    case 'tl-style': S.tlStyle = t.dataset.v; renderReview(); break;
    case 'tl-zoom': S.tlZoom = t.dataset.v; S.tlScroll = 0; renderReview(); break;
    case 'tl-page': { const w = S.tlZoom === 'week' ? 7 : 35; S.tlFrom = Math.max(0, (S.tlFrom || 0) + (+t.dataset.d) * w); renderReview(); break; }
    case 'tl-all': select({kind: 'room', room: 'all'}); break;   // a list row always opens that item's full shelf
    case 'sel-room': if(t.closest('.nv-gh') && S.sel.kind === 'room' && S.sel.room === t.dataset.room){ nvFlip('r:' + t.dataset.room); break; }   // a second click on the open room's row folds it
      S.pvShut.delete('r:' + t.dataset.room); select({kind: 'room', room: t.dataset.room}); break;
    case 'room-jump': roomJump(id); break;
    case 'sel-dept': { const d = t.dataset.dept;
      if(t.closest('.nv-gh') && S.sel.kind === 'dept' && S.sel.dept === d){ nvFlip('d:' + d); break; }   // a second click on the open department folds it
      S.pvShut.delete('d:' + d); select({kind: 'dept', dept: d}); break; }
    case 'sel-crew': { const c = t.dataset.crew;   // demo: a contractor in Labor, like a room in All
      if(t.closest('.nv-gh') && S.sel.kind === 'crew' && S.sel.crew === c){ nvFlip('l:' + c); break; }
      S.pvShut.delete('l:' + c); select({kind: 'crew', crew: c}); break; }
    case 'style-all': styleAll(t.dataset.cat, t.dataset.key); break;
    case 'sh-tog': { const k = t.dataset.k, el = t.closest('.shg'), o = el && !el.classList.contains('shut'); if(o){ S.shOpen.delete(k); S.shShut.add(k); if(S.shSel && S.shSel.k === k) S.shSel = null; } else { S.shShut.delete(k); S.shOpen.add(k); } renderWork(); break; }
    case 'sh-sel': shSelect(t.dataset.k, sku, t.dataset.sup); break;
    case 'sh-no': shPopClose(true); break;
    case 'sh-ok': shApply(); break;
    case 'sh-tk': case 'sh-tka': { const x = S.shSel, g = x && shGroups().find(y => y.k === x.k); if(!g) break;
      if(id) x.off.has(id) ? x.off.delete(id) : x.off.add(id);
      else { const can = g.ns.filter(n => !shWhy(CATALOG[x.sku], n)); x.off = new Set(can.some(n => x.off.has(n.id)) ? [] : can.map(n => n.id)); }
      shPopDraw(i => id ? i.dataset.id === id : i.dataset.act === 'sh-tka'); break; }
    case 'sh-qx': S.shQ[t.dataset.k] = ''; renderWork(); break;
    case 'sh-all': { const k = t.dataset.k; S.shAll.has(k) ? S.shAll.delete(k) : S.shAll.add(k); renderWork(); break; }
    case 'sh-big': S.shSel = null; S.shBig = !S.shBig; SH_G = null; S.sel = {kind: 'room', room: 'all'}; render(); toast(S.shBig ? 'Demo: Units 2–4 added to Shared products, so each item covers more rooms. Only that section grows.' : 'Back to the six-room job.'); break;
    case 'sh-go': { const k = t.dataset.k; S.shShut.delete(k); S.shOpen.add(k);   // open the item in Shared products, from wherever you are
      const away = S.sel.kind !== 'room' || S.sel.room !== 'all' || S.filter !== 'all';
      if(away){ S.filter = 'all'; select({kind: 'room', room: 'all'}); } else renderWork();
      setTimeout(() => { const el = document.querySelector(`.shg[data-shk="${CSS.escape(k)}"]`); if(el) el.scrollIntoView({block: 'start', behavior: away ? 'auto' : 'smooth'}); }, away ? 60 : 0); break; }
    case 'q-go': { const c = t.dataset.cat; S.g.cur = c; if(S.g.list && !S.g.list.includes(c)) S.g.list.push(c), S.g.list.sort((a, b) => qRank(a) - qRank(b)); S.g.done.delete(c); renderList(); renderWork(); setTimeout(() => qScrollTo(c), 40); break; }
    case 'q-ph': { const qid = t.dataset.id, d = qDecisions().find(y => y.id === qid), x = d && qSuggest(d); if(!x) break;
      const L = qPhotoList(d, x), cur = (S.g.ph = S.g.ph || {})[qid] || 0;
      S.g.ph[qid] = t.dataset.i != null ? +t.dataset.i : (cur + (+t.dataset.d) + L.length) % L.length;
      const el = document.querySelector(`.q-car[data-car="${qid}"]`); if(el) el.outerHTML = qPhotos(d, x); break; }
    case 'q-tk': qToggleTask(t.dataset.cat, t.dataset.tk); break;
    case 'q-edit': S.g.done.delete(t.dataset.cat); S.g.cur = t.dataset.cat; renderList(); renderWork(); setTimeout(() => qScrollTo(t.dataset.cat), 40); break;
    case 'q-ok': qApply(t.dataset.cat, t.dataset.key); break;
    case 'q-more': S.g.more = S.g.more === t.dataset.cat ? '' : t.dataset.cat; renderWork(); break;
    case 'q-sure': S.g.sureOpen = !S.g.sureOpen; S.g.anim = false; renderWork(); break;
    case 'q-classic': S.g.on = false; select({kind: 'type', cat: t.dataset.cat}); break;
    case 'g-off': S.g.on = false; select({kind: 'room', room: 'all'}); break;
    case 'g-on': break;   // demo: classic view only
    case 'set-pair': {   // a matching set: this task's size here, the other size on the other task(s)
      const a = CATALOG[t.dataset.sku2], b = CATALOG[sku], n = need(id), ms = t.dataset.ids.split(',').map(need);
      setAllTo(a.sku, [n]); setAllTo(b.sku, ms); render(); youSettled(n); break; }   // no toast: the cards themselves show the change
    case 'sel-type': if(t.closest('.nv-sh') && S.sel.kind === 'type' && S.sel.cat === t.dataset.cat){ nvFlip('c:' + t.dataset.cat); break; }   // a second click on the open type's row folds it
      S.ack.add('rep' + t.dataset.cat); S.pvShut.delete('c:' + t.dataset.cat); if(S.group !== 'product') S.group = 'product'; select({kind: 'type', cat: t.dataset.cat}); break;   // and open its tasks in the list
    case 'choose': S.shQ['n:' + id] = ''; if(t.dataset.sup) S.dSup = t.dataset.sup;   // the box's buttons buy from the store it shows
      choose(sku, id, t.dataset.k ? +t.dataset.k : null, !!t.dataset.rep); break;
    case 'cq': { const n = need(id); if(n) cqSet(n, n.qty + (+t.dataset.d) * cqStep(n.cat)); break; }
    case 'cq-reset': { const n = need(id); if(n) cqSet(n, n.planQty); break; }
    case 'qty': { const n = need(id), p = n && CATALOG[n.pick]; if(!p) break;
      const k = buy(p, n.qty, offerOf(n, p)).n + (+t.dataset.d);
      if(k < 1) removePick([n]); else { setCount(n, p, k); render(); } break; }
    case 'look-ph': { const rid = t.dataset.room, L = phList(rid), slot = t.closest('.look-ph');
      if(!L.length || !slot) break;
      LOOK_PH[rid] = ((LOOK_PH[rid] || 0) + (+t.dataset.d) + L.length) % L.length;
      slot.outerHTML = lookPhHtml(rid);   // just the slot: the page doesn't move
      const b = document.querySelector(`.look-ph[data-room="${rid}"] .look-ph-b.${+t.dataset.d < 0 ? 'prev' : 'next'}`); if(b) b.focus();
      break; }
    case 'car': { const c = t.closest('.nb, .shg').querySelector('.rcar'), g = carGeo(c); g.tr.scrollBy({left: (+t.dataset.d) * g.per * g.step, behavior: 'smooth'}); break; }
    case 'dqty': { const p = CATALOG[S.detail], n = S.detailFor ? need(S.detailFor) : selNeeds()[0]; if(!p || !n) break;
      S.dQty = Math.max(1, (S.dQty || buy(p, n.qty, offerOf(n, p)).n) + (+t.dataset.d)); renderWork(); break; }
    case 'remove': removePick((t.dataset.ids || '').split(',').filter(Boolean).map(need).filter(n => n && n.pick === sku)); break;
    case 'backup': toggleBackup(sku, id); break;
    case 'sub-open': subOpen((t.dataset.ids || id || '').split(',').filter(Boolean), t.dataset.sku); break;
    case 'sub-close': S.subDraft = null; renderSub(); break;
    case 'sub-mode': S.subDraft.mode = t.dataset.v; renderSub(); break;
    case 'sub-pick': { const pk = S.subDraft.picks, i = pk.indexOf(sku); if(i >= 0) pk.splice(i, 1); else if(pk.length < 2) pk.push(sku); else toast('Up to 2 substitutes. Remove one first.'); renderSub(); break; }
    case 'sub-save': subSave(); break;
    case 'swap-skip': S.pk.skip.add(sku); S.pk.sheet = null; S.pk.toast = 'Left off this pickup. It stays on the job’s list, so nothing is lost.'; renderPickup(); setTimeout(() => { S.pk.toast = ''; if(S.screen === 'pickup') renderPickup(); }, 5000); break;
    case 'swap-unskip': S.pk.skip.delete(sku); renderPickup(); break;
    case 'rm-backup': (id ? [need(id)] : selNeeds()).forEach(n => { n.backups = n.backups.filter(s => s !== sku); if(!n.backups.length && n.sub === 'choose') n.sub = null; }); render(); break;
    case 'auto-backup': { const k = autoBackups(id ? [need(id)] : selNeeds()); toast(k ? `Kai added a backup: same look, close in price, in stock nearby.` : 'No more good backups for this one.'); render(); break; }
    case 'detail': S.dQty = null; S.dSup = null; S.detail = sku; S.detailFor = stackSel() ? (id || null) : null; S.detailSh = t.closest('.shg') ? t.closest('.shg').dataset.shk : null; S.detailImg = 0; renderWork(); break;
    case 'close-detail': S.detail = null; S.detailFor = null; S.detailSh = null; renderWork(); break;
    case 'img': S.detailImg = +t.dataset.i; renderWork(); break;
    case 'img-step': S.detailImg = (S.detailImg + (+t.dataset.d) + 3) % 3; renderWork(); break;
    case 'pd-step': { const L = pdList(S.detailFor ? [need(S.detailFor)] : selNeeds()), i = L.indexOf(S.detail) + (+t.dataset.d);
      if(i < 0 || i >= L.length) break;
      S.detail = L[i]; S.detailImg = 0; S.dQty = null; S.dSup = null; renderWork();
      const b = document.querySelector(`.pdm-pager [data-d="${t.dataset.d}"]`); if(b && !b.disabled) b.focus(); break; }
    case 'pd-update': { const p = CATALOG[S.detail], n = S.detailFor ? need(S.detailFor) : selNeeds()[0]; if(!p || !n || n.pick !== p.sku) break;
      const q0 = n.qty; setCount(n, p, +t.dataset.k); S.detail = null; S.dQty = null; S.dSup = null;
      toast(`Updated ${esc(p.name.split(/,|\(/)[0].trim())} to ${buy(p, n.qty, offerOf(n, p)).label}.`, () => { n.qty = q0; render(); });
      render(); break; }
    case 'pd-ful': setFul(t.dataset.sup, t.dataset.v); renderWork(); break;
    case 'nb-edit': NB_EDIT = NB_EDIT && NB_EDIT.id === id && NB_EDIT.k === t.dataset.k ? null : {id, k: t.dataset.k}; renderWork(); break;
    case 'nb-sup': { const n = need(id), p = CATALOG[n.pick]; if(!p) break; S.offer[n.id] = t.dataset.sup; NB_EDIT = null;
      toast(`Buying ${esc(p.name.split(/,|\(/)[0].trim())} from ${esc(SUPPLIERS[t.dataset.sup].name)}.`); render(); break; }
    case 'nb-ful': { const n = need(id), p = CATALOG[n.pick]; if(!p) break;   // the same override the order's line uses in Review
      const o = offerOf(n, p), k = `${o.sup}|${p.sku}`, base = (S.ordFul[`${o.sup}|${buyerOf(n)}`] || S.ful[o.sup]) === 'pickup' ? 'pickup' : 'delivery';
      if(t.dataset.v === base) delete S.lineFul[k]; else S.lineFul[k] = t.dataset.v; NB_EDIT = null; render(); break; }
    case 'alt-qty': { const n = need(id), c = CATALOG[sku], o = prefOffer(c, n), kk = id + '|' + sku;   // a draft count, drawn in place so the carousel stays put
      const k = Math.max(1, (ALT_Q[kk] || buy(c, n.qty, o).n) + +t.dataset.d); ALT_Q[kk] = k;
      const card = t.closest('.nb-alt'), b = buy(c, qtyForCount(c, k), o);
      card.querySelector('.alt-stp .stp-n b').textContent = b.label; card.querySelector('.alt-stp [data-d="-1"]').disabled = k <= 1;
      const p0 = n.pick && CATALOG[n.pick]; card.querySelector('.ln').innerHTML = altLnHtml(b, b.total - (p0 ? buy(p0, n.qty, offerOf(n, p0)).total : 0), !!p0); card.querySelector('[data-act="choose"]').dataset.k = k; break; }
    case 'pd-sup': {   // the store: a pick switches at once; otherwise it rides along with Add
      const p = CATALOG[S.detail]; if(!p) break;
      const single = S.sel.kind === 'need' || !!S.detailFor, n0 = S.detailFor ? need(S.detailFor) : selNeeds()[0];
      const fitT = (single ? [n0] : inclNeeds()).filter(n => fitsNeed(p, n)), sup = t.dataset.sup;
      if(fitT.length && fitT.every(n => n.pick === p.sku)){ fitT.forEach(n => { S.offer[n.id] = sup; }); toast(`Buying ${esc(p.name.split(/,|\(/)[0].trim())} from ${esc(SUPPLIERS[sup].name)}.`); render(); }
      else { S.dSup = sup; renderWork(); }
      break; }
    case 'src-open': S.src.open = !S.src.open; renderWork(); break;
    case 'src-all': S.src.ret = 'all'; render(); break;
    case 'chip': { const v = t.dataset.v; if(S.chips.has(v)) S.chips.delete(v); else S.chips.add(v); renderWork(); break; }
    case 'clear-chips': S.chips.clear(); S.q = ''; renderWork(); break;
    case 'ref': { const tab = t.dataset.tab, i = S.ref.open.indexOf(tab);
      if(S.ref.page){ S.ref.page = null; S.ref.full = false; if(i < 0) refAdd(tab); renderWork(); break; }
      if(i >= 0) S.ref.open.splice(i, 1); else refAdd(tab); if(!S.ref.open.length) S.ref.full = false; renderWork(); break; }
    case 'ref-add': refAdd(t.dataset.tab); renderWork(); break;
    case 'ref-photo': S.ref.ph = t.dataset.k; MV.sel = new Set([t.dataset.k]); if(S.ref.page){ S.ref.page = null; S.ref.full = false; } if(!S.ref.open.includes('media')) refAdd('media'); renderWork(); break;
    case 'ref-prod': S.ref.prod = sku; renderWork(); break;
    case 'ref-full': S.ref.full = !S.ref.full; renderWork(); break;
    case 'ref-sw': REF_SW = !REF_SW; renderWork(); break;
    case 'ref-go': { const to = t.dataset.to; REF_SW = false;   // demo: the title menu
      if(to === 'scope' || to === 'documents'){ besideTab(to); break; }
      if(to === 'photos' || to === 'mood') MV.src = to;
      if(to === 'floorplan' || to === 'rooms') MD.view = to === 'rooms' ? 'rooms' : 'plan';
      const ref = to === 'photos' || to === 'mood' ? 'media' : to === 'floorplan' || to === 'rooms' ? 'plan' : to;
      if(S.ref.page){ S.ref.page = null; S.ref.open = [ref]; S.ref.side = 'right'; render(); break; }
      S.ref.open = [ref]; render(); break; }
    case 'ref-to': { const r0 = S.ref.open[0], to = t.dataset.tab; REF_SW = false;   // swap this pane to another reference
      S.ref.open = [...new Set(S.ref.open.map(x => x === r0 ? to : x))]; render(); break; }
    case 'shop-task': { const id2 = t.dataset.id; setPanes(['shop']); select({kind: 'need', id: id2}); break; }
    case 'ref-wide': {
      if(S.ref.w >= 600){ S.ref.w = 440; renderWork(); break; }
      // Two columns beside the shelf, and the shelf keeps room for at least one good column of products.
      const room = $('#work').clientWidth - 440, want = Math.min(room, 680);
      if(want < 600){ S.ref.full = true; toast('Not enough room beside the products, so here they are side by side in full view.'); }
      else S.ref.w = want;
      renderWork(); break;
    }
    case 'ref-close': S.ref.open = []; S.ref.full = false; renderWork(); break;
    case 'pg-close': besideClose(); break;   // a page opened beside the shelf (Scope, Documents, Overview)
    case 'ack': S.ack.add(t.dataset.k); render(); break;
    case 'match': { const n = need(id), was = n.pick; n.pick = sku; toast(`${esc(ROOM[n.room].name)} now matches the other rooms.`, () => { n.pick = was; render(); }); render(); break; }
    case 'match-all': { const ns = selNeeds().filter(n => fitsNeed(CATALOG[sku], n)), was = ns.map(n => [n, n.pick]); ns.forEach(n => { if(fitsNeed(CATALOG[sku], n)) n.pick = sku; }); toast(`${ns.length === selNeeds().length ? 'All ' : ''}${ns.length} tasks use ${esc(CATALOG[sku].name)} now.`, () => { was.forEach(([n, p]) => { n.pick = p; }); render(); }); render(); break; }
    case 'incl': { const n = need(id), s = exclSet(n.cat); if(s.has(id)) s.delete(id); else s.add(id); renderWork(); break; }
    case 'ful': { const o = t.dataset.ord; S.ordFul[o] = t.dataset.v; orderLines().filter(L => L.ord === o).forEach(L => { delete S.lineFul[L.key]; }); renderReview(); break; }   // every line in this order
    case 'rv-more': { const k = t.dataset.key; if(S.rvMore.has(k)) S.rvMore.delete(k); else S.rvMore.add(k); renderReview(); break; }
    case 'rv-task': { const id2 = t.dataset.id; setPanes(['scope']); select({kind: 'need', id: id2}); break; }   // the task, in Scope
    case 'rv-view': {   // to the item(s) in the orders: open every purchase holding them, scroll to the first, flash them all
      const el = $('#rvScroll'), ks = new Set((t.dataset.keys || t.dataset.key).split(','));
      const find = () => [...el.querySelectorAll('.mline[data-key]')].filter(x => ks.has(x.dataset.key));
      const prs = [...el.querySelectorAll('.pr[data-keys]')].filter(x => x.dataset.keys.split(',').some(k => ks.has(k)));
      if(prs.some(x => !S.rvOpen.has(x.dataset.pk))){ prs.forEach(x => S.rvOpen.add(x.dataset.pk)); renderReview(); }
      const rows = find(); if(!rows.length) break;
      const r0 = rows[0], one = rows.length === 1;
      const to = el.scrollTop + r0.getBoundingClientRect().top - el.getBoundingClientRect().top - (one ? (el.clientHeight - r0.offsetHeight) / 2 : 140);
      el.scrollTo({top: to, behavior: 'smooth'}); setTimeout(() => { el.scrollTop = to; }, 480);
      rows.forEach(x => { x.classList.remove('flash'); void x.offsetWidth; x.classList.add('flash'); }); break; }
    case 'line-ful': {   // one line's own way; back to its order's way drops the override
      const k = t.dataset.key, sup = k.split('|')[0], v = t.dataset.v;
      const L0 = orderLines().find(L => L.key === k), base = L0 ? (S.ordFul[L0.ord] || S.ful[sup]) : S.ful[sup];
    if(v === base) delete S.lineFul[k]; else S.lineFul[k] = v;
      renderReview();
      const row = document.querySelector(`.oline[data-key="${k}"]`); if(row){ row.scrollIntoView({block: 'nearest'}); row.classList.add('flash'); }
      break; }
    case 'line-rm': { const L = orderLines().find(x => x.key === t.dataset.key); if(L) removePick(L.needs); break; }
    case 'jump-ord': jumpSup(t.dataset.ord); break;
    case 'fix-do': { const f = FIXES.find(x => x.id === t.dataset.f); if(!f) break; const undo = f.apply(); render(); toast(`Done: ${f.cta}.`, () => { undo(); render(); }); break; }
    case 'fix-all': { const fs = FIXES.filter(f => f.apply && !S.fixKeep.has(f.id)), us = fs.map(f => f.apply()); render(); toast(`Fixed ${fs.length} things.`, () => { us.reverse().forEach(u => u()); render(); }); break; }
    case 'fix-keep': S.fixKeep.add(t.dataset.f); renderReview(); break;
    case 'fix-unkeep': S.fixKeep.clear(); renderReview(); break;
    case 'jump-grp': { if(!$('#grp-' + t.dataset.i) && (S.tlCon.size || S.tlMeth.size)){ S.tlCon.clear(); S.tlMeth.clear(); renderReview(); }
      const el = $('#rvScroll'), g = $('#grp-' + t.dataset.i); if(g) el.scrollTo({top: el.scrollTop + g.getBoundingClientRect().top - el.getBoundingClientRect().top - 12, behavior: 'smooth'}); break; }
    case 'pr-tog': if(e.target.closest('[data-act="pr-done"]')) break; { const k = t.dataset.k; if(S.rvOpen.has(k)) S.rvOpen.delete(k); else S.rvOpen.add(k); renderReview(); } break;
    case 'pr-done': { const k = t.dataset.k, store = k.split('|')[1] === 'store'; if(store){ if(S.rvDone.has(k)) S.rvDone.delete(k); else { S.rvDone.add(k); toast('Marked as bought.'); } }
      else { S.poDraft = new Set([k]); S.po = k; S.poList = [k]; }   // Order now: the draft PO, to check and place
      renderReview(); if(S.po) $('#rvScroll').scrollTop = 0; } break;
    // the purchase order document
    case 'po-open': S.po = t.dataset.k; S.poList = groupsOf(orderLines()).flatMap(g => g.rows).filter(r => r.kind !== 'store' && isDone(r.k, false)).map(r => r.k); renderReview(); poJump(S.po, true); break;
    case 'po-close': S.po = null; S.poDraft.clear(); renderReview(); break;   // leaving drafts: nothing was sent
    case 'po-jump': S.po = t.dataset.k; poJump(S.po); break;
    case 'po-place': case 'po-place-all': {   // Place order: sent to the supplier, and it can't be cancelled after this
      const ks = a === 'po-place-all' ? S.poList.filter(k => S.poDraft.has(k)) : [t.dataset.k];
      ks.forEach(k => { S.poDraft.delete(k); S.rvDone.add(k); });
      const all = groupsOf(orderLines()).flatMap(g => g.rows).filter(r => r.kind !== 'store').every(r => S.rvDone.has(r.k));
      if(all) S.placed = true;
      toast(ks.length > 1 ? `${ks.length} orders placed.${all ? ' Pickup list sent to J. Ruiz.' : ''}` : `Order placed with ${esc(SUPPLIERS[ks[0].split('|')[0]].name)}.${all ? ' Pickup list sent to J. Ruiz.' : ''}`);
      const el = $('#rvScroll'), top = el.scrollTop; renderReview(); el.scrollTop = top; break; }
    case 'po-print': window.print(); break;
    case 'po-export': toast(`Downloaded ${t.dataset.id}.pdf`); break;
    case 'po-share': toast('Link to this purchase order copied.'); break;
    case 'rv-edit': go('shop'); select({kind: 'need', id}); break;
    case 'fix-backups': { const k = autoBackups(NEEDS.filter(n => n.pick && !n.backups.length)); toast(`Kai added backups to ${k} items — same look, close in price, in stock nearby. Change any of them on the shelf.`); render(); break; }
    case 'fix-review': { S.filter = 'changed'; const n = NEEDS.find(isOver), r = ROOMS.find(x => roomCost(x.id).over);
      if(n) select({kind: 'need', id: n.id}); else if(r){ S.filter = 'all'; select({kind: 'room', room: r.id}); } break; }   // only a department over: open that room
    case 'cost-book': toast('Would open this in the Cost Book (page not built yet).'); break;
    case 'fix-todo': { S.filter = 'todo'; const n = NEEDS.find(x => !x.pick && !isGC(x)); if(S.screen === 'review') go('shop'); select({kind: 'need', id: n.id}); break; }
    case 'fix-off': { const n = need(id), maj = majorityPick(NEEDS.filter(m => m.cat === n.cat && m.id !== id)); if(maj){ n.pick = maj; toast(`${esc(ROOM[n.room].name)} now uses ${esc(CATALOG[maj].name)}, like the other rooms.`); render(); } break; }
    case 'trk-open': if(S.screen !== 'review') go('review'); S.po = null; S.poDraft.clear(); S.track = true; render(); $('#rvScroll').scrollTop = 0; break;
    case 'trk-close': S.track = false; render(); $('#rvScroll').scrollTop = 0; break;
    case 'trk-day': S.trackDay = Math.max(0, S.trackDay + (+t.dataset.d)); renderReview(); break;
    case 'plan-room': { const r = t.dataset.room || null; S.planRoom = S.planRoom === r ? null : r; select({kind: 'room', room: S.planRoom || 'all'}); break; }   // Needs product on the floor plan: one room's list and its shelves, or every room
    case 'sb-todo': S.todoOpen = !S.todoOpen; renderWork(); break;
    case 'sb-go': S.todoOpen = false; select({kind: 'need', id}); break;   // a task still to pick: its shelf
    case 'sb-missing': { S.todoOpen = false; S.filter = 'todo'; select({kind: 'room', room: 'all'});   // every task missing a product, starting at the first
      const sec = document.querySelector(`#shop [data-need="${id}"]`); if(sec){ sec.scrollIntoView({block: 'start'}); $('#shop .work-main').scrollBy(0, -70); flashPick(id); } break; }
    case 'sb-filter': S.todoOpen = false; S.filter = S.filter === 'todo' ? 'all' : 'todo'; render(); break;
    case 'tk-tog': { const n = need(id), k = n && tkOf(n); if(!k) break; if(tkIsOpen(n)){ S.tkOpen.delete(k); S.tkShut.add(k); } else { S.tkShut.delete(k); S.tkOpen.add(k); } renderWork(); break; }
    case 'apply-more': { const n = need(id); pickAsk(sku, NEEDS.filter(m => m.cat === n.cat && tkOf(m) !== tkOf(n))); break; }   // the same product for the other tasks, in the task window
    case 'place-grp': { const ks = t.dataset.ks.split(','); S.poDraft = new Set(ks); S.poList = ks; S.po = ks[0]; render(); $('#rvScroll').scrollTop = 0; break; }   // one date's orders, as draft POs
    case 'place': S.placed = true; S.sow = true; toast(`Orders submitted. Here’s the scope of work; the pickup list went to ${TEAM.JR.name}.`); render(); $('#rvScroll').scrollTop = 0; break;   // demo: the scope of work opens with the orders   // demo: as in Shop MVP   // Order all: a draft PO for each, to check and place
    case 'got': { if(S.pk.got.has(sku)) S.pk.got.delete(sku); else S.pk.got.add(sku); renderPickup(); break; }
    case 'swap-open': S.pk.sheet = sku; S.pk.toast = ''; renderPickup(); break;
    case 'swap-close': S.pk.sheet = null; renderPickup(); break;
    case 'swap-do': {
      const L = pickupLines().find(x => x.p.sku === t.dataset.from), o = swapOptions(L).find(x => x.c.sku === t.dataset.to);
      S.pk.swaps[L.p.sku] = {to: o.c.sku, o: o.o, why: o.why, co: !o.ok, pre: o.ok && o.backup, state: o.ok ? 'ok' : 'asked'};
      S.pk.sheet = null;
      if(o.ok){
        L.needs.forEach(n => { n.swap = {from: L.p.sku, to: o.c.sku, how: o.c.name, co: false, pre: !!o.backup}; n.pick = o.c.sku; n.backups = n.backups.filter(s => s !== o.c.sku); });
        S.pk.toast = o.backup ? `Swapped to the <b>pre-approved substitution</b>. Logged on the job, and ${TEAM[ME].name} was told.`
          : `Swapped. Logged on the job with the reason, and ${TEAM[ME].name} was told. <b>No change order.</b>`;
      } else {
        S.pk.toast = `Asked ${TEAM[ME].name}. Keep picking up — you'll get a buzz when it's approved.`;
        setTimeout(() => { const sw = S.pk.swaps[L.p.sku]; if(sw && sw.state === 'asked'){ sw.state = 'approved'; L.needs.forEach(n => { n.swap = {from: L.p.sku, to: o.c.sku, how: o.c.name, co: true}; n.pick = o.c.sku; }); S.pk.toast = `${TEAM[ME].name} approved the swap. It's in the next change order — nothing to type.`; if(S.screen === 'pickup') renderPickup(); } }, 3200);
      }
      renderPickup(); setTimeout(() => { S.pk.toast = ''; if(S.screen === 'pickup') renderPickup(); }, 6500);
      break;
    }
    case 'swap-undo': {
      const sw = S.pk.swaps[sku]; delete S.pk.swaps[sku];
      NEEDS.filter(n => n.swap && n.swap.from === sku).forEach(n => { n.pick = sku; n.swap = null; });
      S.pk.toast = ''; renderPickup(); break;
    }
  }
});
// Drag the board's inner edge to make it wider; past ~600px its sections sit side by side.
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-grip]'); if(!g) return;
  e.preventDefault();
  const work = $('#work'), r = work.getBoundingClientRect();
  g.setPointerCapture(e.pointerId); document.body.classList.add('dragging');
  const mv = ev => { S.ref.w = Math.round(Math.max(340, Math.min(S.ref.side === 'left' ? ev.clientX - r.left : r.right - ev.clientX, r.width - 360))); work.style.setProperty('--bw', S.ref.w + 'px'); };
  const up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); document.body.classList.remove('dragging'); renderWork(); };
  g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
});
document.addEventListener('change', e => {
  const t = e.target;
  if(t.matches('select[data-act="sort"]')){ S.sort = t.value; renderWork(); }
  if(t.matches('input[data-src], select[data-src]')) srcSet(t);
  if(t.matches('.cq-in')) cqSet(need(t.dataset.id), t.value);
});
document.addEventListener('input', e => {
  if(e.target.id === 'q'){ S.q = e.target.value; renderGridOnly(); }
  if(e.target.classList.contains('sh-q')){ const k = e.target.dataset.k, v = e.target.value; S.shQ[k] = v; S.car[k.startsWith('n:') ? k.slice(2) : 'sh-' + k] = 0; renderWork(); const i = [...document.querySelectorAll('.sh-q')].find(x => x.dataset.k === k); if(i){ i.focus(); i.setSelectionRange(v.length, v.length); } }
  if(e.target.id === 'nvQ'){ const v = e.target.value; S.pvQ = v; renderList(); const i = $('#nvQ'); if(i){ i.focus(); i.setSelectionRange(v.length, v.length); } }
  if(e.target.id === 'subNote' && S.subDraft) S.subDraft.note = e.target.value;
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form="note"]'); if(!f) return;
  e.preventDefault();
  const v = f.t.value.trim(); if(!v) return;
  const n = selNeeds()[0]; (S.notes[n.id] || (S.notes[n.id] = [])).push([ME, v, 'just now']);
  toast('Posted on the job. Whoever takes the turn next will see it.'); render();
});
document.addEventListener('keydown', e => {
  if(S.detail && !S.subDraft && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(e.target.closest && e.target.closest('input, select, textarea'))){
    S.detailImg = (S.detailImg + (e.key === 'ArrowLeft' ? -1 : 1) + 3) % 3; renderWork(); e.preventDefault(); return;
  }
  if(e.key === 'Enter' && e.target.matches && e.target.matches('input[data-src]')){ e.target.blur(); return; }   // blur saves it
  if(e.key !== 'Escape') return;
  if(S.src.open){ S.src.open = false; renderWork(); return; }
  if(S.subDraft){ S.subDraft = null; renderSub(); return; }
  if(S.pk.sheet){ S.pk.sheet = null; renderPickup(); return; }
  if(S.detail){ S.detail = null; renderWork(); return; }
  if(S.ref.full){ S.ref.full = false; renderWork(); }
});

/* ── Render ── */
/* One left panel on every tab (the same tasks, rooms and amounts throughout).
   Demo: it opens on Labor and stays on whatever view you pick, on Shop and Review alike; the phone has no panel. */
function syncPanel(){
  if(S.screen !== 'shop' && S.screen !== 'kw' && S.screen !== 'review') return;
  const onShop = S.screen === 'review' || (S.screen === 'shop' && curPanes().includes('shop'));   // Review is the cart: Materials too
  S.wasShop = onShop;
  const host = $('#' + S.screen), list = $('#list');
  if(list.parentElement !== host) host.prepend(list);
}
function render(reset){
  document.body.classList.toggle('pk-gen', S.picks.st === 'gen' || S.picks.refresh.size > 0);
  if(S.screen === 'shop' && !tabPageOn()) S.picks.unseen = false;
  document.body.classList.toggle('pk-new', !!S.picks.unseen);
  renderBar(); setTimeout(pkBarPaint);
  ['shop', 'review', 'pickup', 'notes', 'kw'].forEach(s => { $('#' + s).hidden = S.screen !== s; });
  syncPanel();
  if(S.screen === 'kw'){ showKw(S.kwPage); renderList(); }
  if(S.screen === 'shop'){ renderList(); renderWork(reset); }
  if(S.screen === 'review'){ renderList(); renderReview(); }
  if(S.screen === 'pickup') renderPickup();
  if(S.screen !== 'review') poTop(null);
  if(S.screen !== 'shop') renderDetail();
  mdPopRender();
}
/* Placeholder task allowances. Only a few tasks had one set; now every task
   does, so each shelf reads "Task $x / $y" (a task allowance covers labor and
   materials). Where the scope set none: the task's template cost (its picks, or
   a mid-priced product where nothing is picked) plus its labor, plus a quarter,
   to the next $50. An option shares its task's allowance, which sits on the
   task's first option. */
(() => {
  const mid = cat => { const ps = BY_CAT[cat].filter(sold).sort((x, y) => x.price - y.price); return ps[Math.floor(ps.length / 2)]; };
  const matOf = o => { const p = o.pick ? CATALOG[o.pick] : mid(o.cat); return p ? buy(p, o.qty, firstOffer(p)).total : 0; };
  NEEDS.filter(n => !n.of && !n.allow).forEach(n => {
    n.allow = Math.ceil((optsOf(n).reduce((a, o) => a + matOf(o), 0) + (LABOR[n.id] || 0)) * 1.25 / 50) * 50;
  });
})();
/* ── Models, Will it fit? and the shopping run (Option C · demo) ──
   Brought in from Maria's Shop-with-Kai prototype, trimmed for the demo
   (no mood board, room grades, 3D model or walkthrough):
   · The Floorplan tab becomes Models, open beside Shop by default: the floor plan
     with the product icons Kai placed. Tap a room to open it; tap a product to
     jump to its decision.
   · Will it fit?: every room's size and openings, with the product going into each.
   · Start: "Let Kai handle the shopping", or pick it yourself room by room. The run
     opens a window with a timer that fills in room by room, then a summary.
   · A labor + materials meter against the job budget.
   Lives inside the app's scope, set up before the first render. */

const MD = {view: 'plan', room: null, fit: new Set(['kitchen']), pop: null, popMore: false, srcOpen: false};
const JOB_BUDGET = 40000;   // set on the job (Overview); read against the current job total

/* Product icons: one simple line glyph per product type, square tiles, no circles */
const MD_GL = {
  cabinet: '<rect x="3.5" y="4.5" width="17" height="15"/><path d="M12 4.5v15M10 10.5v3M14 10.5v3"/>',
  counter: '<path d="M2.5 10.5l4-4h15l-4 4z"/><path d="M2.5 10.5v3h15v-3M17.5 13.5l4-4v-3"/>',
  tile: '<rect x="3.5" y="5.5" width="17" height="13"/><path d="M3.5 9.8h17M3.5 14.2h17M9 5.5v4.3M15 5.5v4.3M6.3 9.8v4.4M12 9.8v4.4M17.7 9.8v4.4M9 14.2v4.3M15 14.2v4.3"/>',
  shower: '<path d="M6 20.5V6.5h6.5v2.5"/><path d="M9.5 9h6"/><path d="M10.5 11.5v1.5M12.5 11.5v1.5M14.5 11.5v1.5M11.5 15v1.5M13.5 15v1.5"/>',
  appliance: '<rect x="4.5" y="3.5" width="15" height="17"/><path d="M4.5 8.5h15M7.5 6h1.5M11.25 6h1.5M15 6h1.5"/><rect x="7.5" y="11.5" width="9" height="6"/>',
  lighting: '<path d="M12 3v3.5M5.5 6.5h13l-2.5 5h-8z"/><path d="M8.5 14.5l-1.5 2.5M12 14.5v3.5M15.5 14.5l1.5 2.5"/>',
  door: '<rect x="6.5" y="3" width="11" height="18"/><rect x="8.75" y="5.5" width="6.5" height="5.5"/><rect x="8.75" y="13" width="6.5" height="5.5"/>',
  hardware: '<rect x="7.5" y="4" width="5" height="16"/><path d="M12.5 10.5h6.5v3h-6.5"/>',
  vanity: '<rect x="3.5" y="10.5" width="17" height="9"/><path d="M3.5 13h17M12 13v6.5M9 10.5V5.5h4.5"/>',
  toilet: '<rect x="7" y="3.5" width="7" height="5.5"/><path d="M5 9h12c0 3.5-2 5.5-5.5 5.5H11l.8 5.5H7.6l.7-5.6C6.3 13.6 5 11.8 5 9z"/>',
  exhaust: '<rect x="4.5" y="4.5" width="15" height="15"/><path d="M7.5 8.5h9M7.5 11h9M7.5 13.5h9M7.5 16h9"/>',
  ceilingfan: '<path d="M12 3v4.5"/><rect x="10" y="7.5" width="4" height="3"/><path d="M10 8.5H3.5l1 2H10M14 8.5h6.5l-1 2H14M10.5 10.5 10 14h4l-.5-3.5"/>',
  blinds: '<rect x="4.5" y="3.5" width="15" height="17"/><path d="M4.5 7h15M4.5 10.5h15M4.5 14h15M4.5 17.5h15"/>',
  detector: '<rect x="5" y="5" width="14" height="14"/><rect x="9" y="9" width="6" height="6"/>',
  floor: '<rect x="3" y="4" width="18" height="16"/><path d="M3 8h18M3 12h18M3 16h18M9 4v4M16 8v4M7 12v4M13 16v4"/>',
  paint: '<path d="M5 8h14v12H5z"/><path d="M5 11.5h14M8 8c0-3 8-3 8 0"/>',
  storage: '<rect x="3.5" y="4.5" width="17" height="15"/><path d="M3.5 8.5h17M12 8.5V11M12 11l-4 3.5h8z"/>'
};
const mdIcon = cat => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">${MD_GL[cat] || MD_GL.cabinet}</svg>`;
const mdRoomOf = n => n.room || (n.of && need(n.of) ? need(n.of).room : '');
const mdRoomNeeds = rid => NEEDS.filter(n => mdRoomOf(n) === rid);
const ftIn = ft => `${Math.floor(ft)}′-${Math.round((ft - Math.floor(ft)) * 12)}″`;
const mdLabel = n => `${ROOM[mdRoomOf(n)] ? ROOM[mdRoomOf(n)].name : ''} · ${(n.of ? need(n.of).task : n.task)}`;

/* Openings and fixed sizes per room, from the scope walk. t: the task whose product
   goes there; fit: the opening width a product must fit (vanities carry a size). */
const MD_OPEN = {
  kitchen: [
    {k: 'Window', d: '6′-10″ W × 3′-10″ H'}, {k: 'Window', d: '2′-7″ W × 3′-10″ H'},
    {k: 'Refrigerator opening', d: '36″ W × 70″ H', t: 'k4'}, {k: 'Range opening', d: '30″ W', t: 'k4'},
    {k: 'Dishwasher opening', d: '24″ W × 34½″ H', t: 'k4'}, {k: 'Sink base', d: '36″ W', t: 'k1'},
    {k: 'Base cabinets', d: '8′-0″ run · 34½″ H', t: 'k1'}, {k: 'Upper cabinets', d: '6′-0″ run · 30″ H', t: 'k1'},
    {k: 'Pantry and laundry doors', d: '30″ and 32″ W × 80″ H', t: 'k8'}, {k: 'Closet doors (2)', d: '30″ and 32″ W × 80″ H', t: 'k8'}],
  living: [
    {k: 'Front door', d: '36″ W × 80″ H'}, {k: 'Front windows (3)', d: '35″ W × 60″ H each', t: 'l4'},
    {k: 'Ceiling fan box', d: 'Center of room · 8′ ceiling', t: 'l3'}, {k: 'Entry light box', d: 'By the front door', t: 'l6'}],
  pbath: [
    {k: 'Vanity opening', d: '48″ W', t: 'p1', fit: 48}, {k: 'Shower', d: '60″ × 32″ · 7′ walls', t: 'p2'},
    {k: 'Toilet rough-in', d: '12″', t: 'p3'}, {k: 'Exhaust fan', d: 'Existing duct', t: 'p4'},
    {k: 'Bath and closet doors', d: '30″ and 28″ W × 80″ H', t: 'p5'}],
  bath: [
    {k: 'Vanity opening', d: '30″ W', t: 'b1', fit: 30}, {k: 'Toilet rough-in', d: '12″', t: 'b2'},
    {k: 'Door', d: '30″ W × 80″ H', t: 'b6'}, {k: 'Ceiling box', d: 'Over the door', t: 'b5'}],
  pbed: [
    {k: 'Bedroom door', d: '32″ W × 80″ H', t: 'r5'}, {k: 'Closet door', d: '30″ W × 80″ H', t: 'r5'},
    {k: 'Closet', d: '6′-0″ W', t: 'r4'}, {k: 'Windows (2)', d: '35″ W × 60″ H each'}, {k: 'Ceiling', d: 'No fan box yet · 8′ ceiling', t: 'r3'}],
  bed2: [
    {k: 'Door', d: '30″ W × 80″ H', t: 'e5'}, {k: 'Windows (2)', d: '35″ W × 60″ H each', t: 'e3'}, {k: 'Ceiling box', d: 'Center of the room', t: 'e4'}]
};
/* Where windows and doors sit on the plan: side n/e/s/w, at (0–1 along the wall), len in feet */
const MD_WALL = {   // demo layout: every room opens onto the center hall
  kitchen: [['win', 'n', .5, 4], ['win', 'w', .5, 3], ['door', 'e', .6, 3]],
  living:  [['win', 'w', .35, 4], ['win', 's', .3, 4], ['door', 's', .85, 3], ['door', 'e', .3, 3]],
  bed2:    [['win', 'n', .5, 4], ['win', 'e', .5, 3], ['door', 'w', .6, 3]],
  bath:    [['door', 'w', .5, 2.5]],
  pbath:   [['win', 'e', .5, 2], ['door', 's', .5, 2.5]],
  pbed:    [['win', 'e', .5, 4], ['win', 's', .55, 4], ['door', 'w', .3, 3]]
};

/* What state a product icon is in */
function mdYouSet(){
  if(!picksReady() || !S.g.on) return new Set();
  const ds = qDecisions(), L = S.g.list || qLeft(ds).map(d => d.id), out = new Set();
  ds.filter(d => L.includes(d.id) && !S.g.done.has(d.id)).forEach(d => d.ts.forEach(t => out.add(d.cat + '|' + tkOf(t))));
  return out;
}
const mdState = (n, you) => !picksReady() ? 'wait' : !n.pick ? 'none' : you.has(n.cat + '|' + tkOf(n)) ? 'you' : 'set';
function mdRunIx(){ const m = new Map(); pkOrder().forEach((n, i) => m.set(tkOf(n), i)); return m; }

function mdTile(n, x, y, t, you, ix){
  const st = mdState(n, you), p = n.pick && CATALOG[n.pick];
  const tip = `${mdLabel(n)}${p ? ` · ${shortNm(p)}` : st === 'wait' ? '' : ' · no product yet'}`;
  return `<g class="md-ic ${st}" data-act="md-prod" data-id="${n.id}" data-ix="${ix == null ? '' : ix}" data-cat="${n.cat}" data-tk="${esc(tkOf(n))}" role="button" aria-label="${esc(tip)}"><title>${esc(tip)}</title>
    ${p && S.picks.st === 'gen' ? `<image class="md-run-im" href="${ART.product(p)}" x="${x}" y="${y}" width="${t}" height="${t}" preserveAspectRatio="xMidYMid slice"/>` : ''}${p && picksReady() ? `<image href="${ART.product(p)}" x="${x}" y="${y}" width="${t}" height="${t}" preserveAspectRatio="xMidYMid slice"/><rect class="md-fr" x="${x}" y="${y}" width="${t}" height="${t}"/>`
      : isGC(n) && picksReady() ? `<rect class="md-gc" x="${x}" y="${y}" width="${t}" height="${t}"/><svg class="md-gc-i" x="${x + t * .2}" y="${y + t * .2}" width="${t * .6}" height="${t * .6}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${HAT_P}</svg>`
      : `<rect class="md-plus" x="${x}" y="${y}" width="${t}" height="${t}"/><text class="md-plus-t" x="${x + t / 2}" y="${y + t / 2}" text-anchor="middle" dominant-baseline="central" font-size="${t * .62}">+</text>`}</g>`;   // demo: like the left panel's slot, + until a product, then its photo
}

/* ── Floor plan ── */
function mdPlanSvg(){
  const s = 12, P = 12, W = Math.max(...ROOMS.map(r => r.x + r.w)), H = Math.max(...ROOMS.map(r => r.y + r.h));
  const you = mdYouSet(), ord = mdRunIx(), R = MD.room && ROOM[MD.room];
  const vb = R ? [R.x * s + P - 30, R.y * s + P - 26, R.w * s + 60, R.h * s + 52] : [0, 0, W * s + P * 2, H * s + P * 2];
  const wallMark = (r, [kind, side, at, len]) => {
    const x = r.x * s + P, y = r.y * s + P, w = r.w * s, h = r.h * s, L = len * s;
    const horiz = side === 'n' || side === 's', cx = horiz ? x + w * at : side === 'w' ? x : x + w, cy = horiz ? (side === 'n' ? y : y + h) : y + h * at;
    const gx = horiz ? cx - L / 2 : cx - 2.5, gy = horiz ? cy - 2.5 : cy - L / 2, gw = horiz ? L : 5, gh = horiz ? 5 : L;
    if(kind === 'win') return `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="#fff" stroke="#1A1A1A" stroke-width=".7"/>${horiz ? `<path d="M${gx} ${cy}h${gw}" stroke="#1A1A1A" stroke-width=".6"/>` : `<path d="M${cx} ${gy}v${gh}" stroke="#1A1A1A" stroke-width=".6"/>`}`;
    const inx = side === 'w' ? 1 : side === 'e' ? -1 : 0, iny = side === 'n' ? 1 : side === 's' ? -1 : 0;   // the leaf opens into the room
    const hx = horiz ? gx : cx, hy = horiz ? cy : gy;
    return `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="#fff"/>`;   // demo: a door is a clean gap, no swing line
  };
  const rooms = ROOMS.map(r => {
    const x = r.x * s + P, y = r.y * s + P, w = r.w * s, h = r.h * s, on = MD.room === r.id, dim = !!MD.room && !on;
    const ns = mdRoomNeeds(r.id).sort((a, b) => ord.get(tkOf(a)) - ord.get(tkOf(b))), g = 3, fitT = tt => { const c = Math.max(1, Math.floor((w - 12 + g) / (tt + g))); return 19 + Math.ceil(ns.length / c) * (tt + g) <= h - 4; };
    let t = 40; while(t > 14 && !fitT(t)) t--;   // demo: tiles as big as the room allows
    const cols = Math.max(1, Math.floor((w - 12 + g) / (t + g)));
    const tiles = ns.map((n, i) => mdTile(n, x + 6 + (i % cols) * (t + g), y + 19 + Math.floor(i / cols) * (t + g), t, you, ord.get(tkOf(n)))).join('');
    return `<g class="md-rm${on ? ' on' : ''}${dim ? ' dim' : ''}">
      <rect class="md-fl" x="${x}" y="${y}" width="${w}" height="${h}" data-act="md-room" data-room="${r.id}" role="button" aria-label="${on ? 'Back to every room' : `Open ${esc(r.name)}`}"><title>${on ? 'Back to every room' : `Open ${esc(r.name)}`}</title></rect>
      <text class="md-rn" x="${x + 6}" y="${y + 12.5}">${esc(r.name.toUpperCase())}</text>${tiles}</g>`;
  }).join('');
  const house = `<rect x="${P}" y="${P}" width="${W * s}" height="${H * s}" fill="#fff" stroke="#1A1A1A" stroke-width="2.4" pointer-events="none"/>`;
  const walls = ROOMS.map(r => `<rect x="${r.x * s + P}" y="${r.y * s + P}" width="${r.w * s}" height="${r.h * s}" fill="none" stroke="#1A1A1A" stroke-width="2.4" pointer-events="none"/>`).join('');
  const marks = ROOMS.map(r => (MD_WALL[r.id] || []).map(m => wallMark(r, m)).join('')).join('');
  const dims = R ? `<g class="md-dim" pointer-events="none"><path d="M${R.x * s + P} ${R.y * s + P - 12}h${R.w * s}M${R.x * s + P} ${R.y * s + P - 16}v8M${R.x * s + P + R.w * s} ${R.y * s + P - 16}v8"/><text x="${R.x * s + P + R.w * s / 2}" y="${R.y * s + P - 16}" text-anchor="middle">${ftIn(R.w)}</text>
      <path d="M${R.x * s + P - 12} ${R.y * s + P}v${R.h * s}M${R.x * s + P - 16} ${R.y * s + P}h8M${R.x * s + P - 16} ${R.y * s + P + R.h * s}h8"/><text x="${R.x * s + P - 16}" y="${R.y * s + P + R.h * s / 2}" text-anchor="middle" transform="rotate(-90 ${R.x * s + P - 16} ${R.y * s + P + R.h * s / 2})">${ftIn(R.h)}</text></g>` : '';
  return `<svg class="md-svg" viewBox="${vb.join(' ')}" role="img" aria-label="Floor plan with Kai's products">${house}${rooms}${walls}<g pointer-events="none">${marks}</g>${dims}</svg>`;
}
function mdLegend(){   // demo: no hint text under the plan; the way back when a room is open, and the key once Kai has shopped
  const back = MD.room ? '<p class="md-hint"><button type="button" class="link md-back" data-act="md-room" data-room="">← All rooms</button></p>' : '';
  if(!picksReady()) return back;
  return `${back}<div class="md-leg"><span><i class="you"></i>Needs you</span><span><i class="set"></i>Kai set it</span><span><i class="none"></i>No product yet</span></div>`;
}

/* Kai's read of a room: the look its picks add up to, from the products themselves */
const MD_LOOK = [['floor', 'floors'], ['paint', 'walls'], ['cabinet', 'cabinets'], ['counter', 'counters'], ['tile', 'tile'], ['vanity', 'vanity'], ['shower', 'shower tile'], ['lighting', 'lights'], ['hardware', 'hardware']];
function mdLook(r){
  const ns = mdRoomNeeds(r.id).filter(n => n.pick && n.cat !== 'paint' || n.pick && !n.of);
  const parts = MD_LOOK.map(([cat, w]) => { const n = ns.find(m => m.cat === cat); return n ? [CATALOG[n.pick], w] : null; }).filter(Boolean);
  if(!parts.length) return '';
  const txt = parts.map(([p, w]) => { const nm = shortNm(p).replace(/\s+(LVP|Stock Cabinet|Quartz|Cabinet)$/i, ''); return nm.toLowerCase().endsWith(w.replace(/s$/, '')) ? nm : `${nm} ${w}`; }).join(', ');
  return `<div class="md-look"><div class="md-look-hd"><span class="k">The look · ${esc(r.name)}</span></div>
    <div class="md-pal">${parts.map(([p]) => `<i style="background:${p.color}" title="${esc(shortNm(p))}"></i>`).join('')}</div><p>${esc(txt)}.</p></div>`;
}

/* ── Will it fit? ── */
function mdOpenRow(o){
  const n = o.t && need(o.t), p = n && n.pick && CATALOG[n.pick], ready = picksReady();
  let fit = '';
  if(n && ready){
    if(!p) fit = '<span class="md-fx none">No product yet</span>';
    else if(o.fit && p.size) fit = p.size <= o.fit ? `<span class="md-fx ok">✓ ${p.size}″ fits</span>` : `<span class="md-fx err">${p.size}″ won’t fit</span>`;
  }
  const prod = n && ready && p ? `<button type="button" class="md-fp" data-act="md-prod" data-id="${n.id}" title="Go to its decision"><i class="md-tic">${mdIcon(n.cat)}</i><span>${esc(shortNm(p))}</span></button>` : '';
  return `<div class="md-o"><div class="md-o1"><span>${esc(o.k)}</span><b class="num">${esc(o.d)}</b></div>${prod || fit ? `<div class="md-o2">${prod}${fit}</div>` : ''}</div>`;
}
function mdFit(){   // demo: Rooms: each room's size, area and tasks; tap one to open it on the floorplan
  const rows = ROOMS.map(r => { const k = taskCount(NEEDS.filter(n => n.room === r.id));
    return `<button type="button" class="md-rm-row" data-act="md-open" data-room="${r.id}" title="Open ${esc(r.name)} on the floorplan"><b>${esc(r.name)}</b><span class="num">${ftIn(r.w)} × ${ftIn(r.h)}</span><span class="num md-fsf">${r.w * r.h} SF</span><span class="md-rk">${k} ${k === 1 ? 'task' : 'tasks'}</span><i aria-hidden="true">›</i></button>`; }).join('');
  const sf = ROOMS.reduce((a, r) => a + r.w * r.h, 0);
  return `<section class="md-fit"><header><h3>${ROOMS.length} rooms · ${sf.toLocaleString()} SF</h3><span>Measured by ${esc(TEAM.TO.name)} on the scope walk · Mar 2 · 8′ ceilings</span></header>${rows}</section>`;
}

/* The Models pane */
function secModels(){   // demo: Floorplan (the plan, tap a room) or Rooms (each room's size; tap one to see it on the plan)
  if(MD.view === 'rooms') return `<div class="md">${mdFit()}</div>`;
  const R = MD.room && ROOM[MD.room];
  const look = picksReady() && R ? mdLook(R) : '';
  const sf = ROOMS.reduce((a, r) => a + r.w * r.h, 0);
  const dims = R ? `<p class="md-dims"><b>${esc(R.name)}</b> · ${ftIn(R.w)} × ${ftIn(R.h)} · ${R.w * R.h} SF</p>`
    : `<p class="md-dims"><b>${ROOMS.length} rooms</b> · ${sf.toLocaleString()} SF<button type="button" class="link" data-act="ref-go" data-to="rooms">See rooms ›</button></p>`;
  const meas = `<section class="md-fit"><header><h3>Measurements</h3><span>Measured by ${esc(TEAM.TO.name)} on the scope walk · Mar 2 · 8′ ceilings</span></header>${ROOMS.map(r => `<div class="md-fr"><div class="md-frh md-frs"><b>${esc(r.name)}</b><span class="num">${ftIn(r.w)} × ${ftIn(r.h)}</span><span class="num md-fsf">${r.w * r.h} SF</span></div></div>`).join('')}</section>`;
  return `<div class="md"><div class="md-stage">${mdPlanSvg()}</div>${mdLegend()}${look}${meas}</div>`;
}

/* Jump from a product (on the plan, the model, a hotspot or Will it fit?) to its decision */
function mdGo(id){
  const n = need(id); if(!n) return;
  if(!picksReady()){ toast('Kai places products here once it has shopped. Press Start to begin.'); return; }
  if(!S.g.on || tabPageOn() || S.pair){ select({kind: 'need', id: n.id}); return; }
  const ds = qDecisions(), tk = tkOf(n);
  const d = ds.find(x => x.split && x.cat === n.cat && tkOf(x.ts[0]) === tk) || ds.find(x => !x.split && x.cat === n.cat && x.ts.some(t => tkOf(t) === tk));
  if(d) mdJump(d.id);
}
function mdJump(c){   // open a decision on the guided page and scroll to it
  const ds = qDecisions(); S.g.cur = c;
  if(!S.g.list) S.g.list = qLeft(ds).map(x => x.id);
  if(!S.g.list.includes(c)){ S.g.list.push(c); S.g.list.sort((a, b) => qRank(a) - qRank(b)); }
  renderList(); renderWork();
  setTimeout(() => { qScrollTo(c); const el = document.querySelector(`#shop .q-flow > [data-cat="${c}"]`); if(el){ el.classList.remove('md-flash'); void el.offsetWidth; el.classList.add('md-flash'); } }, 40);
}
/* The left panel in the guided page: a task or product type scrolls to its decision;
   a room opens in Models and scrolls to its first decision; All scope goes back to the top. */
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('#list [data-act]'); if(!t) return;
  MV.focus = null;   // Media follows the panel: S.sel, or (guided) what was clicked below
  if(!(S.screen === 'shop' && picksReady() && S.g.on && !tabPageOn() && !S.pair)) return;
  const a = t.dataset.act;
  MV.focus = a === 'sel-need' ? {kind: 'need', id: t.dataset.id} : a === 'sel-type' ? {kind: 'type', cat: t.dataset.cat} : a === 'sel-room' ? {kind: 'room', room: t.dataset.room} : null;
  if(a === 'sel-need'){ e.stopImmediatePropagation(); mdGo(t.dataset.id); return; }
  if(a === 'sel-type'){ e.stopImmediatePropagation(); const ds = qDecisions(), d = ds.find(x => x.cat === t.dataset.cat && !x.split) || ds.find(x => x.cat === t.dataset.cat); if(d) mdJump(d.id); return; }
  if(a === 'sel-room'){ e.stopImmediatePropagation(); const r = t.dataset.room, m = $('#shop .work-main');
    MD.room = r === 'all' ? null : r; if(MD.room) MD.fit = new Set([r]);
    renderWork();
    if(r === 'all'){ if(m) m.scrollTo({top: 0, behavior: 'smooth'}); return; }
    const ds = qDecisions(), L = S.g.list || [], d = L.map(id => ds.find(x => x.id === id)).find(x => x && x.ts.some(tt => tt.room === r)); if(d) qScrollTo(d.id); }
}, true);
/* The decision you're on lights its products on the plan */
function mdHL(){
  const cur = S.g.cur, [cat, tk] = String(cur || '').split('|');
  const d = cur && picksReady() && S.g.on ? qDecisions().find(x => x.id === cur) : null, ks = d ? new Set(d.ts.map(tkOf)) : null;
  document.querySelectorAll('.md-ic, .md-hs').forEach(el => el.classList.toggle('cur', !!d && el.dataset.cat === cat && (!el.dataset.tk || ks.has(el.dataset.tk))));
  void tk;
}
let MD_SPY = 0;
document.addEventListener('scroll', e => {
  if(!(e.target && e.target.classList && e.target.classList.contains('work-main'))) return;
  cancelAnimationFrame(MD_SPY); MD_SPY = requestAnimationFrame(() => requestAnimationFrame(mdHL));
}, true);

/* ── Money: labor and materials against the job budget ── */
function mdMoney(){
  const T = taskCount(NEEDS), got = picksReady() ? firstPerTask(NEEDS).filter(t => optsOf(t).some(o => o.pick)).length : 0;
  const lab = NEEDS.reduce((a, n) => a + (LABOR[n.id] || 0), 0) + LO_SUM(), mat = picksReady() ? NEEDS.reduce((a, n) => a + needTotal(n), 0) : 0, tot = lab + mat, max = Math.max(JOB_BUDGET, tot);
  return `<div class="md-money"><div class="md-mt"><span>Picked <b class="num">${got} of ${T}</b></span><span><i class="md-sw lab"></i>Labor <b class="num">${money0(lab)}</b></span><span><i class="md-sw mat"></i>Materials <b class="num">${money0(mat)}</b></span></div>
    <div class="md-bar" role="img" aria-label="Current job total ${money0(tot)} of ${money0(JOB_BUDGET)} budget"><span class="lab" style="width:${(lab / max * 100).toFixed(1)}%"></span><span class="mat" style="width:${(mat / max * 100).toFixed(1)}%"></span></div>
    <div class="md-mb">Current job total <b class="num">${money0(tot)}</b> of <span class="num">${money0(JOB_BUDGET)}</span> budget</div></div>`;
}

/* ── Start ── */
function mdStartHtml(){
  const T = taskCount(NEEDS), rooms = new Set(NEEDS.map(n => n.room).filter(Boolean)).size;
  const rms = ROOMS.filter(r => NEEDS.some(n => n.room === r.id)), measured = rms.filter(r => r.w && r.h).length;
  const depts = [...new Set(NEEDS.map(n => DEPT[n.cat]))], allowed = depts.filter(d => DEPT_ALLOW[d]).length;
  const chk = (ok, txt) => `<li class="${ok ? 'ok' : 'warn'}"><span>${ok ? '✓' : '!'}</span>${txt}</li>`;
  const how = [shipOn() ? 'Delivery' : '', pickOn() ? (shipOn() ? 'in store' : 'In store') : ''].filter(Boolean).join(' + ');
  return `<section class="pk-card md-start">
    <h2>Let Kai handle the shopping</h2>
    <p>Kai picks every product from your measurements and the ${esc(TEMPLATE_NAME)} template, checking price, stock and lead time. Nothing is bought until you approve.</p>
    <p class="md-scope">Current scope <b>${money0(NEEDS.reduce((a, n) => a + (LABOR[n.id] || 0), 0) + LO_SUM())}</b> <span>of ${money0(JOB_BUDGET)} budget</span></p>
    <ul class="pk-chk">${chk(true, `<b>${T} tasks</b> across ${rooms} rooms`)}${chk(measured === rms.length, `<b>${measured} of ${rms.length} rooms</b> measured`)}${chk(allowed === depts.length, `<b>${allowed} of ${depts.length} departments</b> have allowances`)}</ul>
    <button type="button" class="md-srcb" data-act="md-src" aria-expanded="${MD.srcOpen}"><span class="k">Stores and delivery</span><span>${esc(retName())} · ${how}</span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="${MD.srcOpen ? 'M2.5 7.5L6 4l3.5 3.5' : 'M2.5 4.5L6 8l3.5-3.5'}"/></svg></button>
    ${MD.srcOpen ? pkSrcForm() : ''}
    <div class="md-acts"><button type="button" class="btn pri lg md-go" data-act="pk-start">Start →</button><span class="md-take">Leave anytime; we’ll ping you.</span></div>
    <button type="button" class="link md-self" data-act="md-self">Pick it myself, room by room</button>
  </section>`;
}

/* ── The run window: a timer, every room filling in, then a summary ── */
const mdClock = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
function mdRoomRows(final){
  const ix = mdRunIx();
  return ROOMS.map(r => { const ts = firstPerTask(mdRoomNeeds(r.id).filter(n => !n.of)).sort((a, b) => ix.get(tkOf(a)) - ix.get(tkOf(b))); if(!ts.length) return '';
    return `<div class="mdp-r"><span class="mdp-rn">${esc(r.name)}</span><span class="mdp-ics">${ts.map(n => { const has = optsOf(n).some(o => o.pick);
      const gc = !has && isGC(n);
      return `<i class="mdp-ic${final ? (has ? ' got' : gc ? ' gc' : ' miss') : ''}${has || gc ? '' : ' nopick'}${gc ? ' gcx' : ''}" data-ix="${ix.get(tkOf(n))}" title="${esc(n.task)}${gc ? ` · supplied by ${esc(installerOf(n))}, not bought through Kai` : ''}">${(o => o ? `<img class="mdp-im" src="${ART.product(CATALOG[o.pick])}" alt="">` : '')(optsOf(n).find(o => o.pick))}<span class="mdp-pl">${gc ? HAT : '+'}</span></i>`; }).join('')}</span></div>`; }).join('');   // like the plan: + until the run reaches it, then the product
}
function mdRunHtml(){
  const T = taskCount(NEEDS);
  return `<div class="mdp" role="dialog" aria-label="Kai is shopping" data-pk-prog>
    <div class="mdp-hd"><i class="pk-spin" aria-hidden="true"></i><b>Kai is shopping your scope</b></div>
    <p class="mdp-sub"><span class="pk-n">0 of ${T} tasks</span></p>
    <div class="mdp-k">Every room</div>
    <div class="mdp-rooms">${mdRoomRows(false)}</div>
    <div class="pk-bar"><span class="pk-fill"></span></div>
    <div class="mdp-ft"><button type="button" class="link" data-act="md-hide" title="Keep working; we’ll ping you when it’s done">Run in background</button><button type="button" class="link" data-act="pk-demo-ready" title="Demo only: skip the wait">Skip →</button></div></div>`;
}
function mdDoneHtml(){
  const T = taskCount(NEEDS), got = firstPerTask(NEEDS).filter(t => optsOf(t).some(o => o.pick)).length;
  const mat = NEEDS.reduce((a, n) => a + needTotal(n), 0), lab = NEEDS.reduce((a, n) => a + (LABOR[n.id] || 0), 0) + LO_SUM(), look = qLeft(qDecisions()).length;
  const det = !MD.popMore ? '' : `<table class="mdp-tbl"><thead><tr><th>Room</th><th>Picked</th><th>Materials</th></tr></thead><tbody>${ROOMS.map(r => { const ts = firstPerTask(mdRoomNeeds(r.id).filter(n => !n.of)), k = ts.filter(t => optsOf(t).some(o => o.pick)).length, m = mdRoomNeeds(r.id).reduce((a, n) => a + needTotal(n), 0);
      return `<tr><td>${esc(r.name)}</td><td class="num">${k} of ${ts.length}</td><td class="num">${money0(m)}</td></tr>`; }).join('')}</tbody></table>`;
  return `<div class="mdp done" role="dialog" aria-label="Kai's done shopping">
    <div class="mdp-hd"><span class="mdp-ok" aria-hidden="true">✓</span><b>Kai’s done shopping</b></div>
    <dl class="mdp-stats"><div><dt>Selected</dt><dd><b>${got}</b> of ${T} tasks</dd></div><div><dt>Materials</dt><dd><b>${money0(mat)}</b></dd></div><div><dt>Job total</dt><dd><b>${money0(mat + lab)}</b> of ${money0(JOB_BUDGET)}</dd></div></dl>
    <div class="mdp-k">Every room</div>
    <div class="mdp-rooms">${mdRoomRows(true)}</div>
    <button type="button" class="btn pri lg mdp-go" data-act="md-review">Review Kai’s selections →</button></div>`;
}
function mdPopRender(){
  if(MD.pop === 'run' && picksReady()) MD.pop = 'done';
  let el = document.getElementById('mdPop');
  const on = S.screen === 'shop' && curPanes().includes('shop') && (MD.pop === 'run' && S.picks.st === 'gen' || MD.pop === 'done');   // only over the shelf, not Scope, Media or Models pages
  if(!on){ if(el) el.remove(); return; }
  if(!el){ el = document.createElement('div'); el.id = 'mdPop'; el.className = 'in'; document.body.appendChild(el); setTimeout(() => el.classList.remove('in'), 400); }   // slides in once, not on every change
  const m = document.querySelector('#shop .work-main'), r = m ? m.getBoundingClientRect() : null;
  if(r){ Object.assign(el.style, {left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px'}); }
  const want = MD.pop + (MD.popMore ? '+' : '');
  if(el.dataset.v !== want){ el.dataset.v = want; el.innerHTML = MD.pop === 'run' ? mdRunHtml() : mdDoneHtml(); }
  mdPaintRun();
}
// The moving parts only: the clock, and the icons as the run reaches them (window and plan alike)
function mdPaintRun(){
  const P = S.picks; if(P.st !== 'gen') return;
  const T = pkOrder().length, done = Math.floor(P.p * T);
  const t = document.querySelector('[data-md-t]'); if(t) t.textContent = mdClock(P.p * PK_MIN * 60);
  document.querySelectorAll('.mdp-ic[data-ix], .md-ic[data-ix]').forEach(el => { const i = +el.dataset.ix; if(el.dataset.ix === '') return;
    el.classList.toggle('got', i < done); el.classList.toggle('now', i === done); el.classList.toggle('miss', i < done && el.classList.contains('nopick')); });
}
window.addEventListener('resize', () => { if(document.getElementById('mdPop')) mdPopRender(); });
// Kai's done window: a click anywhere outside the card closes it, and that click still does its job
document.addEventListener('click', e => {
  if(MD.pop !== 'done' || !document.getElementById('mdPop') || (e.target.closest && e.target.closest('#mdPop .mdp'))) return;
  MD.pop = null; MD.popMore = false; mdPopRender();
}, true);

/* ── Clicks ── */
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-act]'); if(!t) return;
  const a = t.dataset.act; if(!a.startsWith('md-')) return;
  switch(a){
    case 'md-room': { const r = t.dataset.room || null; MD.room = r && MD.room === r ? null : r; if(MD.room) MD.fit = new Set([r]); renderWork(); break; }   // the open room again: every room
    case 'md-prod': mdGo(t.dataset.id); break;
    case 'md-open': MD.view = 'plan'; MD.room = t.dataset.room; MD.fit = new Set([t.dataset.room]); renderWork(); break;   // a room in Rooms, on the floorplan
    case 'md-fit': { const r = t.dataset.room; MD.fit.has(r) ? MD.fit.delete(r) : MD.fit.add(r); renderWork(); break; }
    case 'md-src': MD.srcOpen = !MD.srcOpen; renderWork(); break;
    case 'md-hide': MD.pop = 'hidden'; mdPopRender(); pkBarPaint(); break;
    case 'md-watch': MD.pop = 'run'; if(S.screen !== 'shop') go('shop'); else if(!curPanes().includes('shop')) setPanes(['shop']); mdPopRender(); pkBarPaint(); break;
    case 'md-more': MD.popMore = !MD.popMore; mdPopRender(); break;
    case 'md-review': { MD.pop = null; MD.popMore = false; mdPopRender(); const m = document.querySelector('#shop .work-main'); if(m) m.scrollTo({top: 0}); break; }
    case 'md-self': {   // shop it yourself: every task starts without a product, room by room
      NEEDS.forEach(n => { n.pick = null; n.backups = []; });
      const P = S.picks; P.st = 'ready'; P.p = 1; P.at = ''; clearInterval(PK_T);   // no Kai picks were made
      S.g.on = false; pkFirstView(); select({kind: 'room', room: 'kitchen'});
      toast('Shopping room by room. Every task starts without a product.'); break; }
  }
});
/* ── Media gallery (from the KaiWeb project prototype) ──
   Photos grouped by room (or by task), then in folding bands by month, week or day,
   newest first. A tile carries its task, a checkbox, and on hover the stage, date
   and who took it. Clicking a tile selects it. The options menu sets what shows. */
const MV = {src: 'photos', view: 'gallery', saved: null, imp: false, pin: '', focus: null, show: 'all', size: 'm', by: 'month', cl: 'groups', sel: new Set(), shut: new Set(), menu: false};
const MV_YEAR = 2026, MV_START = new Date(MV_YEAR, 2, 2);   // the scope walk, Mar 2: day #1
const MV_KEYS = [[/cabinet/i, 'cabinet'], [/sink|counter/i, 'counter'], [/backsplash/i, 'tile'], [/appliance/i, 'appliance'], [/floor|carpet/i, 'floor'],
  [/light/i, 'lighting'], [/exhaust/i, 'exhaust'], [/fan/i, 'ceilingfan'], [/window/i, 'blinds'], [/shower/i, 'shower'], [/vanity/i, 'vanity'], [/closet/i, 'door']];
function mvTask(r, title){   // which task a photo is of, from its title; the room when nothing matches
  const ns = firstPerTask(NEEDS.filter(n => n.room === r && !n.of));
  for(const [re, cat] of MV_KEYS) if(re.test(title)){ const n = ns.find(m => m.cat === cat || (cat === 'ceilingfan' && m.cat === 'exhaust')); if(n) return n; }
  return null;
}
function mvItems(){
  return ROOMS.flatMap(r => (PHOTOS[r.id] || []).map((p, i) => {
    const d = new Date(`${p[1]} ${MV_YEAR}`), n = mvTask(r.id, p[0]);
    return {k: r.id + ':' + i, r: r.id, i, p, d, n, kind: 'photo'};
  }));
}
const MV_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function mvBand(d){
  const day = Math.round((d - MV_START) / 864e5) + 1, md = x => `${MV_MON[x.getMonth()]} ${x.getDate()}`;
  if(MV.by === 'day') return {key: 'd' + day, sort: day, label: `Day #${day}, <b>${md(d)}, ${d.getFullYear()}</b>`};
  if(MV.by === 'week'){ const w = Math.floor((day - 1) / 7) + 1, a = new Date(MV_START.getTime() + (w - 1) * 7 * 864e5), b = new Date(a.getTime() + 6 * 864e5);
    return {key: 'w' + w, sort: w, label: `Week #${w}, <b>${md(a)} – ${md(b)}</b>`}; }
  const m = (d.getFullYear() - MV_START.getFullYear()) * 12 + d.getMonth() - MV_START.getMonth() + 1;
  return {key: 'm' + m, sort: m, label: `Month #${m}, <b>${MV_MON[d.getMonth()]} ${d.getFullYear()}</b>`};
}
const MV_ICO = {photo: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="4" width="13" height="9.5"/><path d="M5.5 4l1-2h3l1 2"/><rect x="6" y="6.5" width="4" height="4"/></svg>'};
const mvPl = n => `${n} ${n === 1 ? 'photo' : 'photos'}`;
function mvTile(x){
  const on = MV.sel.has(x.k), tag = x.n ? x.n.task : ROOM[x.r].name;
  return `<div class="mv-t${on ? ' on' : ''}" data-act="mv-sel" data-k="${x.k}" role="checkbox" aria-checked="${on}" tabindex="0" title="${esc(x.p[0])}">
    <img src="${ART.photo(ROOM[x.r].scene, x.i)}" alt="${esc(x.p[0])}" loading="lazy">
    <span class="mv-tag">${esc(tag)}</span><span class="mv-ck" aria-hidden="true">${on ? '✓' : ''}</span>
    <span class="mv-ft"><span><b>Scope walk</b><i>${esc(x.p[1])}, ${MV_YEAR} · ${esc(TEAM[x.p[2]].name)}</i></span>${MV_ICO.photo}</span></div>`;
}
function mvMenu(){   // Display: the settings you set once, one compact row each
  const seg = (k, opts, cls) => `<div class="mv-seg${cls ? ' ' + cls : ''}">${opts.map(([v, l, t]) => `<button type="button" class="${MV[k] === v ? 'on' : ''}" data-act="mv-set" data-f="${k}" data-v="${v}" aria-pressed="${MV[k] === v}"${t ? ` title="${t}" aria-label="${t}"` : ''}>${l}</button>`).join('')}</div>`;
  const sz = w => `<i class="mv-sz" style="width:${w}px"></i>`;
  const row = (label, ctl) => `<div class="mv-o"><span class="mv-ok">${label}</span>${ctl}</div>`;
  const ph = MV.src === 'photos';
  /* Mood board: the same rows as Property; View, Group by and Cluster by are dummies there */
  const moodXs = () => mvPins(mvBoard()).filter(p => !MV_GONE.has(p.id)).length + MV_UP.length;
  return `<div class="mv-pop" role="dialog" aria-label="Display settings">
    ${row('View', seg('view', [['gallery', 'Gallery'], ['timeline', 'Timeline']]))}
    ${row('Show', mvShow(ph ? mvScope(mvItems()).xs : Array.from({length: moodXs()}, () => ({kind: 'photo'}))))}
    ${row('Thumbnails', seg('size', [['s', sz(8), 'Small'], ['m', sz(12), 'Medium'], ['l', sz(16), 'Large']], 'ico'))}
    ${row('Group by', seg('by', [['day', 'Day'], ['week', 'Week'], ['month', 'Month']]))}
    ${row('Cluster by', seg('cl', [['groups', 'Rooms'], ['tasks', 'Tasks']]))}</div>`;
}
function mvShow(all){   // Show: one choice, so radios, each with its count
  const n = {all: all.length, photo: all.filter(x => x.kind === 'photo').length, video: all.filter(x => x.kind === 'video').length};
  return `<div class="mv-rad" role="radiogroup" aria-label="Show">${[['all', 'All'], ['photo', 'Photos'], ['video', 'Videos']].map(([v, l]) =>
    `<label class="${MV.show === v ? 'on' : ''}${n[v] ? '' : ' none'}"><input type="radio" name="mvShow" value="${v}" data-act="mv-set" data-f="show" data-v="${v}"${MV.show === v ? ' checked' : ''}><i aria-hidden="true"></i>${l}<em>${n[v]}</em></label>`).join('')}</div>`;
}
function mvScope(items){   // what the left panel has selected, and its photos
  const sel = MV.focus || S.sel || {}, rn = r => ROOM[r] ? ROOM[r].name : '';
  if(sel.kind === 'need'){ const n = need(sel.id); if(n){ const tk = tkOf(n), r = n.room || (n.of && need(n.of) ? need(n.of).room : ''), task = n.of ? need(n.of).task : n.task;
      const xs = items.filter(x => x.n && tkOf(x.n) === tk);
      return xs.length ? {label: `${rn(r)} · ${task}`, xs} : {label: `${rn(r)} · ${task}`, note: 'No photos of this task yet. Showing the room.', xs: items.filter(x => x.r === r)}; } }
  if(sel.kind === 'type' && sel.cat) return {label: CAT_INFO[sel.cat] ? CAT_INFO[sel.cat].label : sel.cat, xs: items.filter(x => x.n && x.n.cat === sel.cat)};
  if(sel.kind === 'dept') return {label: sel.dept, xs: items.filter(x => x.n && DEPT[x.n.cat] === sel.dept)};
  if(sel.kind === 'crew') return {label: sel.crew, xs: items.filter(x => x.n && crew(x.n) === sel.crew)};
  if(sel.kind === 'room' && sel.room && sel.room !== 'all') return {label: rn(sel.room), xs: items.filter(x => x.r === sel.room)};
  return {label: 'All rooms', xs: items};
}
function mvHead(){   // [left, right] for the pane header
  const sc = mvScope(mvItems()), n = MV.sel.size, ph = MV.src === 'photos';
  const src = `<div class="mv-src" role="tablist" aria-label="Media source">${[['photos', 'Site photos'], ['mood', 'Mood board']].map(([v, l]) => `<button type="button" role="tab" aria-selected="${MV.src === v}" class="${MV.src === v ? 'on' : ''}" data-act="mv-set" data-f="src" data-v="${v}">${l}</button>`).join('')}</div>`;
  return [`${ph ? `<span class="pane-m mv-ttl" title="Follows what you select in the left panel">${esc(sc.label)}</span>` : ''}`,
    `${n && ph ? `<span class="mv-selc">${n} selected<button type="button" class="link" data-act="mv-clear">Clear</button></span>` : ''}<span class="mv-optw"><button type="button" class="mv-optb${MV.menu ? ' on' : ''}" data-act="mv-menu" aria-expanded="${MV.menu}" aria-haspopup="dialog" title="Display settings"><svg class="mv-sl" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.5h12M2 11.5h12"/><rect x="4.5" y="2.5" width="3" height="4"/><rect x="9" y="9.5" width="3" height="4"/></svg><span class="mv-optl">Display</span></button>${MV.menu ? mvMenu() : ''}</span>`];
}
/* Mood board: start from a Kai-curated board, or bring a Pinterest board (a dummy
   import in this demo), then save the pins Kai should weigh most. */
const MV_BOARDS = [
  {name: 'Warm minimal', by: 'Kai template', tags: 'Gray-washed oak · White shaker · Brushed nickel', f: 'none',
    sw: MOOD.swatches.map(x => ({...x})), rules: MOOD.rules.slice()},
  {name: 'Modern farmhouse', by: 'Kai curated', tags: 'Shiplap · Black hardware · Natural oak', f: 'sepia(.25) contrast(1.08)',
    sw: [{k: 'Walls', v: 'Alabaster · SW 7008', c: '#EDEAE0'}, {k: 'Trim & doors', v: 'Tricorn Black · SW 6258', c: '#3A3A3A'}, {k: 'Floors', v: 'Natural oak', c: '#B08A62', grain: true},
      {k: 'Cabinets', v: 'White shaker', c: '#F4F2EC', shaker: true}, {k: 'Counters', v: 'Butcher block', c: '#C9A27A'}, {k: 'Tile', v: 'White subway, dark grout', c: '#F5F4F0', subway: true}, {k: 'Metals', v: 'Matte black', c: '#3B3B3B', metal: true}],
    rules: ['Matte black hardware and fixtures', 'Warm, natural oak floors', 'White shaker cabinets']},
  {name: 'Coastal', by: 'Kai curated', tags: 'White oak · Sea-glass tile · Linen', f: 'saturate(.7) hue-rotate(150deg) brightness(1.06)',
    sw: [{k: 'Walls', v: 'Sea Salt · SW 6204', c: '#CDD6CC'}, {k: 'Trim & doors', v: 'Extra White · SW 7006', c: '#F1F1EC'}, {k: 'Floors', v: 'Whitewashed oak', c: '#D8CFC0', grain: true},
      {k: 'Cabinets', v: 'Soft white shaker', c: '#F2EFE7', shaker: true}, {k: 'Counters', v: 'White quartz', c: '#ECEBE8', vein: true}, {k: 'Tile', v: 'Sea-glass subway', c: '#BFD5D0', subway: true}, {k: 'Metals', v: 'Brushed nickel', c: '#A8A9A6', metal: true}],
    rules: ['Cool, airy colors', 'Brushed nickel or chrome', 'Light, whitewashed floors']},
  {name: 'Japandi', by: 'Kai curated', tags: 'Light ash · Plaster · Matte black', f: 'saturate(.55) contrast(1.04)',
    sw: [{k: 'Walls', v: 'Limewash plaster', c: '#E4DDD0'}, {k: 'Trim & doors', v: 'Light ash', c: '#D6C3A3'}, {k: 'Floors', v: 'Light ash plank', c: '#CDB894', grain: true},
      {k: 'Cabinets', v: 'Flat-panel ash', c: '#D9C7A6'}, {k: 'Counters', v: 'Warm white solid surface', c: '#EFEBE3'}, {k: 'Tile', v: 'Handmade stone zellige', c: '#CFC8BC', subway: true}, {k: 'Metals', v: 'Matte black', c: '#2F2F2F', metal: true}],
    rules: ['Low, quiet, natural materials', 'Light wood and plaster', 'Black only as an accent']},
  {name: 'Classic gray', by: 'Kai curated', tags: 'Driftwood gray · Chrome · Gray subway', f: 'saturate(.35) brightness(1.02)',
    sw: [{k: 'Walls', v: 'Repose Gray · SW 7015', c: '#CCC9C0'}, {k: 'Trim & doors', v: 'Pure White · SW 7005', c: '#F2F0EA'}, {k: 'Floors', v: 'Driftwood gray', c: '#9D968B', grain: true},
      {k: 'Cabinets', v: 'Dove gray shaker', c: '#C9C7C0', shaker: true}, {k: 'Counters', v: 'Gray quartz', c: '#BDBBB6', vein: true}, {k: 'Tile', v: 'Gray subway', c: '#D7D6D2', subway: true}, {k: 'Metals', v: 'Chrome', c: '#B8BABA', metal: true}],
    rules: ['Mid-gray floors', 'Chrome fixtures', 'Gray or white tile']}
];
const MV_SCENES = [['kitchen', 'Open kitchen'], ['living', 'Living room'], ['bath', 'Spa bath'], ['bed', 'Calm bedroom'], ['kitchen', 'Shelving wall'], ['living', 'Reading corner'], ['bed', 'Linen bedding'], ['bath', 'Vanity wall']];
function mvPins(b){   // a board's pins: its swatches, room scenes in its look, and a few products from the catalog
  const swp = b.sw.map((sw, i) => ({id: `${b.name}:s${i}`, img: ART.swatch(sw), cap: sw.v}));
  const scn = MV_SCENES.slice(0, b.imported ? 8 : 6).map(([sc, cap], i) => ({id: `${b.name}:p${i}`, img: ART.photo(sc, i), cap, f: b.f}));
  const prods = Object.values(CATALOG).filter(p => p.color).sort((x, y) => mvNear(x.color, b) - mvNear(y.color, b)).slice(0, 3).map((p, i) => ({id: `${b.name}:c${i}`, img: ART.product(p), cap: shortNm(p)}));
  const out = []; scn.forEach((p, i) => { out.push(p); if(swp[i]) out.push(swp[i]); }); return out.concat(swp.slice(scn.length), prods);
}
function mvNear(hex, b){ const h = x => [1, 3, 5].map(i => parseInt(String(x).slice(i, i + 2), 16) || 0), a = h(hex); return Math.min(...b.sw.map(sw => { const c = h(sw.c); return Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]); })); }
const mvBoard = () => MV_BOARDS.find(b => b.name === MOOD.name) || MV_BOARDS[0];
function mvUse(b){ MOOD.name = b.name; MOOD.source = b.by; MOOD.swatches = b.sw.map(x => ({...x})); MOOD.rules = b.rules.slice(); }
function mvCollage(b){
  const p = mvPins(b), im = (x, cls) => `<span class="mvb-i${cls ? ' ' + cls : ''}"><img src="${x.img}" alt=""${x.f ? ` style="filter:${x.f}"` : ''}></span>`;
  return `<span class="mvb-col">${im(p[0], 'big')}${im(p[1])}${im(p[3] || p[2])}</span>`;
}
/* Demo: the mood board is just photos: the job's board to start, plus anything you upload. */
const MV_UP = [];   // uploaded photos this session: {id, url, name}
let MV_GONE = new Set();   // board photos removed
function mvMood(){
  const base = mvPins(mvBoard()).filter(p => !MV_GONE.has(p.id));
  const all = MV_UP.map(u => ({id: u.id, img: u.url, cap: u.name, up: true})).concat(base);
  return `<div class="mv mvm mv-${MV.size}">
    <p class="mv-cap"><b>${all.length} ${all.length === 1 ? 'photo' : 'photos'}</b> · Kai shops to the look of these</p>
    <div class="mv-grid mvp-grid">
      <label class="mvu" data-mvdrop><input type="file" accept="image/*" multiple data-mvup hidden><span class="mvu-plus" aria-hidden="true">+</span><b>Upload photos</b><span>or drop them here</span></label>
      ${all.map(p => `<figure class="mvp"><span class="mvp-i"><img src="${p.img}" alt=""${p.f ? ` style="filter:${p.f}"` : ''} loading="lazy"><button type="button" class="mvs-x" data-act="mv-rm" data-id="${esc(p.id)}" aria-label="Remove ${esc(p.cap)}">×</button></span><figcaption>${esc(p.cap)}</figcaption></figure>`).join('')}
    </div></div>`;
}
const mvAdd = files => { [...files].filter(f => /^image\//.test(f.type)).forEach(f => MV_UP.unshift({id: 'up:' + Date.now() + ':' + f.name, url: URL.createObjectURL(f), name: f.name.replace(/\.[^.]+$/, '')})); renderWork(); };
document.addEventListener('change', e => { if(e.target.matches && e.target.matches('[data-mvup]')){ mvAdd(e.target.files); e.target.value = ''; } });
document.addEventListener('dragover', e => { const d = e.target.closest && e.target.closest('[data-mvdrop]'); if(d){ e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', e => { const d = e.target.closest && e.target.closest('[data-mvdrop]'); if(d) d.classList.remove('over'); });
document.addEventListener('drop', e => { const d = e.target.closest && e.target.closest('[data-mvdrop]'); if(d){ e.preventDefault(); d.classList.remove('over'); mvAdd(e.dataTransfer.files); } });
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-act="mv-rm"]'); if(!t) return;
  const id = t.dataset.id, k = MV_UP.findIndex(u => u.id === id);
  if(k >= 0){ URL.revokeObjectURL(MV_UP[k].url); MV_UP.splice(k, 1); } else MV_GONE.add(id);
  renderWork();
});
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-act="mv-board"],[data-act="mv-pin"]'); if(!t) return;
  if(t.dataset.act === 'mv-board'){ const b = MV_BOARDS.find(x => x.name === t.dataset.b); if(!b) return; mvUse(b); renderWork();
    toast(`Mood board set to ${esc(b.name)}. ${picksReady() ? 'Kai uses it the next time it shops.' : 'Kai shops with it when you press Start.'}`); return; }
  const id = t.dataset.id; if(MV.saved.has(id)) MV.saved.delete(id); else { const p = mvPins(mvBoard()).find(x => x.id === id); if(p) MV.saved.set(id, p); }
  renderWork();
});
document.addEventListener('submit', e => {   // demo only: looks like an import, makes a board from Kai's art
  const f = e.target.closest && e.target.closest('[data-form="mv-imp"]'); if(!f) return; e.preventDefault();
  const v = (f.u.value || '').trim(); MV.pin = v;
  if(!/pinterest\./i.test(v)){ toast('Paste a Pinterest board link, like pinterest.com/you/board-name.'); return; }
  const slug = (v.split('?')[0].split('/').filter(Boolean).pop() || 'my-board'), name = slug.replace(/[-_]+/g, ' ').replace(/\b\w/, c => c.toUpperCase()).slice(0, 32);
  MV.imp = true; renderWork();
  setTimeout(() => {
    const base = MV_BOARDS[1 + slug.length % (MV_BOARDS.length - 1)];
    const b = {...base, name: MV_BOARDS.some(x => x.name === name) ? name + ' (Pinterest)' : name, by: 'Pinterest · 24 pins', tags: base.tags, imported: true};
    MV_BOARDS.unshift(b); mvUse(b); MV.imp = false; MV.pin = ''; renderWork();
    toast(`Imported “${esc(b.name)}” from Pinterest.`);
  }, 1400);
});
function mvGallery(){
  if(MV.src === 'mood') return mvMood();
  const sc = mvScope(mvItems()), all = sc.xs, L = all.filter(x => MV.show === 'all' || x.kind === MV.show);
  const clusters = [];
  if(MV.cl === 'groups') ROOMS.forEach(r => { const xs = L.filter(x => x.r === r.id); if(xs.length) clusters.push({id: 'g:' + r.id, name: r.name, kind: 'Group', xs}); });
  else { const by = new Map(); L.forEach(x => { const id = x.n ? x.n.id : 'room:' + x.r; if(!by.has(id)) by.set(id, {id: 't:' + id, name: x.n ? `${ROOM[x.r].name} · ${x.n.task}` : ROOM[x.r].name, kind: x.n ? 'Task' : 'Room', xs: []}); by.get(id).xs.push(x); }); clusters.push(...by.values()); }
  const body = clusters.map(c => {
    const bands = new Map(); c.xs.forEach(x => { const b = mvBand(x.d); if(!bands.has(b.key)) bands.set(b.key, {...b, xs: []}); bands.get(b.key).xs.push(x); });
    const bs = [...bands.values()].sort((a, b) => b.sort - a.sort).map(b => { const k = c.id + '|' + b.key, shut = MV.shut.has(k);
      return `<div class="mv-band${shut ? ' shut' : ''}"><button type="button" class="mv-bh" data-act="mv-fold" data-k="${esc(k)}" aria-expanded="${!shut}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="${shut ? 'M4.5 2.5L8 6l-3.5 3.5' : 'M2.5 4.5L6 8l3.5-3.5'}"/></svg><span>${b.label}</span><em>${mvPl(b.xs.length)}</em></button>
        ${shut ? '' : `<div class="mv-grid">${b.xs.map(mvTile).join('')}</div>`}</div>`; }).join('');
    return `<section class="mv-cl"><header class="mv-ch"><span><b>${esc(c.name)}</b><i>${c.kind}</i></span><em>${mvPl(c.xs.length)}</em></header>${bs}</section>`;
  }).join('');
  return `<div class="mv mv-${MV.size}"><p class="mv-cap mv-cap-side"><b>${esc(sc.label)}</b> · ${mvPl(L.length)}</p>
    ${sc.note ? `<p class="mv-note">${sc.note}</p>` : ''}${body || `<div class="mv-empty"><span class="mv-plus">+</span><b>No ${MV.show === 'video' ? 'videos' : 'photos'} yet</b><p>Once field agents complete a walk, ${MV.show === 'video' ? 'videos' : 'photos'} will surface here, organized by room and walk date.</p></div>`}</div>`;
}
document.addEventListener('click', e => {
  if(MV.menu && !e.target.closest('.mv-optw')){ MV.menu = false; renderWork(); }
  const t = e.target.closest && e.target.closest('[data-act^="mv-"]'); if(!t) return;
  switch(t.dataset.act){
    case 'mv-menu': MV.menu = !MV.menu; break;
    case 'mv-set': MV[t.dataset.f] = t.dataset.v; break;
    case 'mv-fold': { const k = t.dataset.k; MV.shut.has(k) ? MV.shut.delete(k) : MV.shut.add(k); break; }
    case 'mv-sel': { const k = t.dataset.k; MV.sel.has(k) ? MV.sel.delete(k) : MV.sel.add(k); break; }
    case 'mv-clear': MV.sel.clear(); break;
    default: return;
  }
  renderWork();
});
document.addEventListener('keydown', e => {
  if(e.key === 'Escape' && MV.menu){ MV.menu = false; renderWork(); }
  const t = e.target.closest && e.target.closest('.mv-t'); if(t && (e.key === ' ' || e.key === 'Enter')){ e.preventDefault(); t.click(); }
});

/* After each Shop render: light the current decision, keep the run window placed */
function mdAfter(){ mdHL(); mdPopRender(); }

window.__ideal = {S, go, select};
render(true);
})();
