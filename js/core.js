// Data, storage and money helpers. Everything stays on the phone (IndexedDB).
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
export const sum = (a, f = x => x) => r2(a.reduce((t, x) => t + (+f(x) || 0), 0));
export const key = s => String(s || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* ---------- dates: stored as local "wall clock" text, so moving time zone never shifts a day ---------- */
const p2 = n => String(n).padStart(2, '0');
export const dk = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const tk = (d = new Date()) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const D = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k, n) => { const d = D(k); d.setDate(d.getDate() + n); return dk(d); };
export const diff = (a, b) => Math.round((D(b) - D(a)) / 864e5);
export const today = () => dk();
export const monthOf = k => k.slice(0, 7);
export const monthDays = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate(); };
export const addMonth = (m, n) => { const [y, mo] = m.split('-').map(Number); return dk(new Date(y, mo - 1 + n, 1, 12)).slice(0, 7); };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const fmtDay = k => { const d = D(k); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
export const fmtDate = k => { const d = D(k); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
export const fmtShort = k => { const d = D(k); return `${d.getDate()} ${MON[d.getMonth()]}`; };
export const fmtMonth = m => `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
export const nice = k => { const n = diff(k, today()); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n === -1 ? 'Tomorrow' : fmtDay(k); };
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(D(s)) && dk(D(s)) === s;
export const weekStart = k => addDays(k, -((D(k).getDay() + 6) % 7));

/* ---------- default data (no personal amounts here: this file is public) ---------- */
const sub = (id, name) => ({id, name});
export const defaults = () => ({
  v: 1, setup: false, step: 1, ex: false, name: 'Huda', arrive: '2027-01-01', end: '2027-05-24',
  cats: [
    {id: 'food', name: 'Food', color: '#D08A6C', icon: 'bowl', budget: 0, subs: [sub('eat', 'Eating out'), sub('drinks', 'Drinks'), sub('groc', 'Groceries')]},
    {id: 'shopping', name: 'Shopping', color: '#C2558C', icon: 'bag', budget: 0, subs: [sub('beauty', 'Makeup & beauty'), sub('clothes', 'Clothes'), sub('home', 'Home')]},
    {id: 'transport', name: 'Transport', color: '#8FA9C6', icon: 'train', budget: 0, subs: [sub('mtr', 'MTR'), sub('bus', 'Bus'), sub('taxi', 'Taxi')]},
    {id: 'bills', name: 'Phone & bills', color: '#C9A85A', icon: 'phone', budget: 0, subs: [sub('sim', 'SIM top-up'), sub('plan', 'Phone plan')]},
    {id: 'misc', name: 'Miscellaneous', color: '#A8B47A', icon: 'box', budget: 0, subs: [sub('laundry', 'Laundry'), sub('printing', 'Printing'), sub('other', 'Other')]},
    {id: 'trips', name: 'Trips', color: '#72B0AB', icon: 'plane', budget: 0, fund: true, subs: [sub('taiwan', 'Taiwan'), sub('malaysia', 'Malaysia')]}
  ],
  total: 0, dayLimit: 0, foodDay: 0, // typed by her; 0 = work it out
  pot: 0, incomes: [], tx: [], meals: [], receipts: [], list: [], stock: [], tasks: [], deadlines: [],
  routines: {
    am: [{id: 'a1', t: 'Drink water'}, {id: 'a2', t: 'Skincare and SPF'}, {id: 'a3', t: 'Pack bag: keys, Octopus, charger'}],
    pm: [{id: 'p1', t: "Log today's spending"}, {id: 'p2', t: 'Skincare'}, {id: 'p3', t: 'Charge phone and laptop'}]
  },
  done: {date: '', ids: []},
  subjects: [{id: 's1', t: 'Reading'}, {id: 's2', t: 'Coursework'}, {id: 's3', t: 'Revision'}],
  timer: {phase: 'focus', len: 1500, start: 0, before: 0, on: false, subject: 'Reading', brk: 300, back: null},
  focusLog: [], again: [], againAuto: true,
  rate: {v: 10, date: '', hist: [], mode: 'live', fixed: 10, at: 0},
  theme: 'auto', size: 0, lastBackup: 0, firstUse: 0, seen: [], lastPay: '', reminderOn: false, ocrLang: 'both'
});

/* ---------- storage ---------- */
let db;
const open = () => new Promise((ok, no) => {
  const q = indexedDB.open('huda-in-hk', 1);
  q.onupgradeneeded = () => { q.result.createObjectStore('kv'); q.result.createObjectStore('photos'); };
  q.onsuccess = () => { db = q.result; db.onclose = () => { db = null; }; db.onversionchange = () => db.close(); ok(db); };
  q.onerror = () => no(q.error);
});
const run = async (store, mode, fn) => {
  for (let i = 0; ; i++) {
    try {
      if (!db) await open();
      return await new Promise((ok, no) => {
        const t = db.transaction(store, mode), q = fn(t.objectStore(store));
        t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error || new Error('Storage stopped'));
      });
    } catch (e) { db = null; if (i) throw e; } // iPhones sometimes drop the connection: reopen once
  }
};
export const kv = {get: k => run('kv', 'readonly', s => s.get(k)), set: (k, v) => run('kv', 'readwrite', s => s.put(v, k))};
export const photos = {
  get: k => run('photos', 'readonly', s => s.get(k)), set: (k, v) => run('photos', 'readwrite', s => s.put(v, k)),
  del: k => run('photos', 'readwrite', s => s.delete(k)), keys: () => run('photos', 'readonly', s => s.getAllKeys()),
  clear: () => run('photos', 'readwrite', s => s.clear())
};

export let S = defaults();
export const normalise = raw => {
  const d = defaults(), o = {...d, ...raw};
  for (const k of Object.keys(d)) {
    if (Array.isArray(d[k])) { if (!Array.isArray(o[k])) o[k] = d[k]; }
    else if (d[k] && typeof d[k] === 'object') o[k] = {...d[k], ...(o[k] && typeof o[k] === 'object' ? o[k] : {})};
  }
  for (const c of d.cats) if (['food', 'misc', 'trips'].includes(c.id) && !o.cats.some(x => x.id === c.id)) o.cats.push(c);
  for (const c of o.cats) if (!Array.isArray(c.subs) || !c.subs.length) c.subs = [sub(uid(), 'Other')];
  return o;
};
export const setState = s => { S = normalise(s); };
let onFail = () => {};
export const onSaveFail = f => { onFail = f; };
let chain = Promise.resolve();
export const save = () => {
  const snap = JSON.stringify(S);
  chain = chain.then(() => kv.set('state', snap)).catch(e => onFail(e));
  return chain;
};
export const load = async () => {
  const raw = await kv.get('state');
  if (raw) S = normalise(JSON.parse(raw));
  try { localStorage.theme = S.theme; localStorage.size = S.size; } catch { /* private mode */ }
};
export const usedPhotos = () => new Set([...S.meals, ...S.receipts].map(x => x.photo).filter(Boolean));
export const sweepPhotos = async () => { const u = usedPhotos(); for (const k of await photos.keys()) if (!u.has(k)) await photos.del(k); };

/* ---------- money ---------- */
export const rate = () => (S.rate.mode === 'fixed' ? +S.rate.fixed : +S.rate.v) || 10;
export const toGBP = (a, cur) => r2(cur === 'GBP' ? +a : +a / rate());
const commas = n => n.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const gbp = n => { const a = Math.abs(n).toFixed(2).split('.'); return `${n < -0.004 ? '-' : ''}£${commas(a[0])}.${a[1]}`; };
export const gbp0 = n => Math.abs(n % 1) < .005 || Math.abs(n) >= 100 ? `${n < -.5 ? '-' : ''}£${commas(Math.abs(n).toFixed(0))}` : gbp(n);
export const hk = n => `${n < -.04 ? '-' : ''}HK$${commas(Math.abs(n).toFixed(Math.abs(n) >= 1000 ? 0 : 1).replace(/\.0$/, ''))}`;
export const txHK = t => t.cur === 'HKD' ? +t.amt : t.gbp * (t.rate || rate());
export const num = s => { const n = parseFloat(String(s ?? '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.').replace(/[^\d.-]/g, '')); return isFinite(n) ? n : NaN; };

/* ---------- categories and totals ---------- */
export const cat = id => S.cats.find(c => c.id === id) || S.cats.find(c => c.id === 'misc');
export const subOf = (c, s) => { const k = cat(c); return k.subs.find(x => x.id === s) || k.subs[k.subs.length - 1]; };
export const label = t => `${cat(t.cat).name} › ${subOf(t.cat, t.sub).name}`;
export const fundCat = id => !!cat(id).fund;
export const daily = () => S.tx.filter(t => !fundCat(t.cat));           // trips use their own fund
export const catTotal = () => sum(S.cats.filter(c => !c.fund), c => c.budget);
export const monthBudget = () => +S.total || catTotal();
export const dayBudget = (m = monthOf(today())) => +S.dayLimit || monthBudget() / monthDays(m);
export const foodDay = () => +S.foodDay || cat('food').budget / monthDays(monthOf(today()));
export const spentOn = d => sum(daily().filter(t => t.date === d), t => t.gbp);
export const spentMonth = m => sum(daily().filter(t => monthOf(t.date) === m), t => t.gbp);
export const catTx = (id, m) => S.tx.filter(t => cat(t.cat).id === id && (cat(id).fund || monthOf(t.date) === m));
export const byTime = (a, b) => (b.date + b.time).localeCompare(a.date + a.time);

export const addTx = o => {
  const t = {id: uid(), name: 'Spend', place: '', amt: 0, cur: 'HKD', cat: 'misc', sub: 'other', date: today(), time: tk(), src: 'hand', ...o};
  t.gbp = toGBP(t.amt, t.cur); t.rate = rate(); S.tx.push(t); return t;
};
export const editTx = (t, o) => {
  const re = o.amt !== undefined && (+o.amt !== +t.amt || (o.cur || t.cur) !== t.cur);
  Object.assign(t, o); if (re) { t.gbp = toGBP(t.amt, t.cur); t.rate = rate(); }
};
export const findSame = (amt, cur, date, skip) => S.tx.find(t => !t.ex && t.id !== skip && !t.receipt && !t.meal && Math.abs(diff(t.date, date)) <= 1 && t.cur === cur && Math.abs(t.amt - amt) < .06);

/* ---------- groceries ---------- */
export const purchases = k => S.receipts.flatMap(r => r.items.filter(i => key(i.name) === k && i.price > 0).map(i => ({...i, shop: r.shop, place: r.place, date: r.date, rid: r.id, gbp: r.cur === 'GBP' ? i.price : r2(i.price / (r.rate || rate()))}))).sort((a, b) => b.date.localeCompare(a.date));
export const priceKeys = () => { const m = new Map(); for (const r of S.receipts) for (const i of r.items) if (i.price > 0) m.set(key(i.name), i.name); return m; };
export const estimate = name => {
  const k = key(name); if (!k) return null;
  let p = purchases(k);
  if (!p.length) { const hit = [...priceKeys().keys()].find(x => (' ' + x + ' ').includes(' ' + k + ' ') || (' ' + k + ' ').includes(' ' + x + ' ') || x.replace(/s$/, '') === k.replace(/s$/, '')); if (hit) p = purchases(hit); }
  if (!p.length) return null;
  const last = p[0], latest = new Map();
  for (const x of p) if (!latest.has(key(x.shop))) latest.set(key(x.shop), x);
  const best = [...latest.values()].sort((a, b) => a.gbp - b.gbp)[0], save = r2(last.gbp - best.gbp);
  return {gbp: last.gbp, shop: last.shop, k: key(last.name), tip: save >= .05 && key(best.shop) !== key(last.shop) ? `${best.shop} is ${gbp(save)} cheaper` : ''};
};
export const lowStock = s => !s.out && s.days > 0 && s.since && diff(s.since, today()) >= s.days;
export const addToList = (name, ex) => {
  name = String(name).trim(); if (!name) return;
  if (!S.list.some(l => !l.done && key(l.name) === key(name))) S.list.push({id: uid(), name: name[0].toUpperCase() + name.slice(1), done: false, ...(ex ? {ex} : {})});
};
export const markOut = name => {
  const k = key(name); let s = S.stock.find(x => key(x.name) === k);
  if (!s) S.stock.push(s = {id: uid(), name: name[0].toUpperCase() + name.slice(1), days: 0, since: today(), out: false});
  s.out = true; addToList(s.name);
};
export const restock = (name, date = today()) => {
  const k = key(name), s = S.stock.find(x => key(x.name) === k);
  if (s) { s.out = false; s.since = date; } else S.stock.push({id: uid(), name, days: 0, since: date, out: false});
};

/* ---------- example data: disappears when real data arrives ---------- */
export const clearExamples = () => {
  for (const k of ['tx', 'meals', 'receipts', 'list', 'stock', 'tasks', 'deadlines', 'focusLog']) S[k] = S[k].filter(x => !x.ex);
  S.ex = false;
};
export const real = () => { if (S.ex) { clearExamples(); return true; } return false; }; // call before saving something real
export const addExamples = () => {
  const n = today(), ex = true, R = rate(), H = (g) => r2(g * R);
  const tx = (d, time, name, place, g, c, s, more = {}) => { const t = addTx({date: addDays(n, -d), time, name, place, amt: H(g), cur: 'HKD', cat: c, sub: s, ex, ...more}); return t; };
  const meal = (d, time, dish, place, g, type, rating, halal, desc) => {
    const id = uid(), t = tx(d, time, dish, place, g, 'food', type === 'drink' ? 'drinks' : 'eat', {meal: id});
    S.meals.push({id, tx: t.id, dish, place, home: false, type, amt: t.amt, cur: 'HKD', gbp: t.gbp, rating, halal, desc, photo: '', date: t.date, time, ex});
  };
  meal(0, '09:10', 'Iced matcha', 'Matcha bar, Festival Walk', 3.8, 'drink', 4, false, 'Smooth and not too sweet.');
  meal(0, '12:40', 'Beef brisket noodles', 'Islam Food', 6.2, 'meal', 5, true, 'Rich broth, soft beef. Go before 1pm.');
  meal(1, '18:20', 'Chicken rice', 'Campus canteen', 4.1, 'meal', 3, true, 'Quick and filling.');
  meal(3, '15:05', 'Mango pomelo sago', 'Dessert shop, Mong Kok', 4.6, 'drink', 5, false, 'Cold, creamy and fresh.');
  tx(1, '08:45', 'MTR to Central', '', 1.2, 'transport', 'mtr'); tx(2, '17:30', 'Lip tint', 'Sasa', 8.5, 'shopping', 'beauty');
  tx(4, '10:00', 'SIM top-up', '', 9, 'bills', 'sim'); tx(5, '19:00', 'Laundry', 'Halls', 1.9, 'misc', 'laundry');
  for (const [d, shop, place, items] of [
    [2, 'Wellcome', 'Kowloon Tong', [['Jasmine rice 2kg', 4.6, 'food', 'groc', 2, 'kg'], ['Eggs 10 pack', 2.6, 'food', 'groc', 10, 'pcs'], ['Shampoo 400ml', 4.3, 'shopping', 'home', 400, 'ml']]],
    [9, 'ParknShop', 'Festival Walk', [['Jasmine rice 2kg', 4.2, 'food', 'groc', 2, 'kg'], ['Eggs 10 pack', 2.9, 'food', 'groc', 10, 'pcs']]]
  ]) {
    const id = uid(), its = items.map(([name, g, c, s, size, unit]) => ({id: uid(), name, price: H(g), cat: c, sub: s, size, unit}));
    const r = {id, shop, place, date: addDays(n, -d), time: '18:00', cur: 'HKD', rate: R, photo: '', items: its, ex}; S.receipts.push(r); syncReceipt(r);
  }
  for (const x of ['Jasmine rice 2kg', 'Eggs 10 pack']) addToList(x, ex);
  S.stock.push({id: uid(), name: 'Shampoo 400ml', days: 42, since: addDays(n, -44), out: false, ex}, {id: uid(), name: 'Olive oil', days: 60, since: addDays(n, -10), out: false, ex});
  S.tasks.push({id: uid(), t: 'Set up Octopus card', done: true, on: n, ex}, {id: uid(), t: 'Buy laundry liquid', done: false, ex}, {id: uid(), t: 'Email exchange office', done: false, ex});
  S.deadlines.push({id: uid(), t: 'Example essay', start: addDays(n, 1), due: addDays(n, 6), ex});
  S.ex = true;
};
/* one budget entry per sub-section on a receipt */
export const syncReceipt = r => {
  const old = S.tx.filter(t => t.receipt === r.id);
  S.tx = S.tx.filter(t => t.receipt !== r.id);
  const g = new Map();
  for (const i of r.items) { const k = i.cat + '/' + i.sub; if (!g.has(k)) g.set(k, []); g.get(k).push(i); }
  for (const [k, its] of g) {
    const [c, s] = k.split('/'), amt = sum(its, i => i.price);
    S.tx.push({id: old.find(t => t.cat === c && t.sub === s)?.id || uid(), name: r.shop || 'Receipt', place: r.place || '', amt, cur: r.cur, gbp: r.cur === 'GBP' ? amt : r2(amt / r.rate), rate: r.rate, cat: c, sub: s, date: r.date, time: r.time || '12:00', src: 'receipt', receipt: r.id, note: its.map(i => i.name).join(', '), ...(r.ex ? {ex: true} : {})});
  }
};
