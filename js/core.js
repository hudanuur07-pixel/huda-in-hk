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
    am: [], // she writes her own list each morning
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
/* Everything loaded or restored goes through here. It keeps only known fields with safe values,
   so a damaged or booby-trapped backup file can't crash the app or run code in it. */
const cId = v => /^[\w-]{1,64}$/.test(v) && typeof v !== 'object' ? String(v) : '';
const cS = (v, n = 300) => typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, n) : '';
const cN = (v, lo = 0, hi = 1e7, d = 0) => { v = typeof v === 'number' || typeof v === 'string' && v.trim() ? Number(v) : NaN; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const cD = (v, d = '') => typeof v === 'string' && isDate(v) ? v : d;
const cT = (v, d = '12:00') => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? String(v) : d;
const one = (v, ok, d = ok[0]) => ok.includes(v) ? v : d;
const cur = v => one(v, ['HKD', 'GBP']);
const col = v => /^#[0-9a-f]{6}$/i.test(v) ? String(v) : '#7E7436';
const rows = (v, f) => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object' && !Array.isArray(x)).map(x => { const o = f(x); if ('id' in o && !o.id) o.id = uid(); if (x.ex === true) o.ex = true; return o; });
const obj = v => v && typeof v === 'object' ? v : {};
const cName = v => cS(v).trim() || 'No name';
const spend = x => ({id: cId(x.id), name: cName(x.name), place: cS(x.place), amt: cN(x.amt, -1e7), cur: cur(x.cur), cat: cId(x.cat) || 'misc', sub: cId(x.sub) || 'other'});
const cRate = v => cN(v, 1, 100, 10);
const gb = (x, r) => cN(x.gbp, -1e7, 1e7, cur(x.cur) === 'GBP' ? cN(x.amt, -1e7) : r2(cN(x.amt, -1e7) / r));
const texts = v => rows(v, x => ({id: cId(x.id), t: cName(x.t)}));
export const normalise = raw => {
  const d = defaults(), r = {...d, ...obj(raw)}, o = {}, now = today();
  o.v = 1; o.setup = !!r.setup; o.step = Math.round(cN(r.step, 1, 5, 1)); o.ex = !!r.ex; o.name = cS(r.name, 60);
  o.arrive = cD(r.arrive, d.arrive); o.end = cD(r.end, d.end);
  const ids = new Set();
  o.cats = rows(Array.isArray(r.cats) ? r.cats : d.cats, c => { const sid = new Set(); return {id: cId(c.id), name: cName(c.name), color: col(c.color), icon: /^[a-z]{2,12}$/.test(c.icon) ? c.icon : 'box', budget: cN(c.budget), ...(c.id === 'trips' ? {fund: true} : {}), subs: rows(c.subs, s => ({id: cId(s.id), name: cName(s.name)})).filter(s => !sid.has(s.id) && sid.add(s.id))}; }).filter(c => !ids.has(c.id) && ids.add(c.id));
  for (const c of d.cats) if (['food', 'misc', 'trips'].includes(c.id) && !ids.has(c.id)) o.cats.push(c);
  const food = o.cats.find(c => c.id === 'food'); // the Food pages need these three
  for (const s of d.cats[0].subs) if (!food.subs.some(x => x.id === s.id)) food.subs.push(s);
  for (const c of o.cats) if (!c.subs.length) c.subs = [sub(uid(), 'Other')];
  for (const k of ['total', 'dayLimit', 'foodDay', 'pot', 'lastBackup', 'firstUse']) o[k] = cN(r[k], 0, k.length > 7 && k !== 'dayLimit' ? 9e12 : 1e7);
  o.incomes = rows(r.incomes, x => ({id: cId(x.id), name: cName(x.name), amt: cN(x.amt), date: cD(x.date), rough: !!x.rough, got: !!x.got}));
  o.tx = rows(r.tx, x => { const rt = cRate(x.rate), t = {...spend(x), date: cD(x.date, now), time: cT(x.time), src: cId(x.src) || 'hand', gbp: gb(x, rt), rate: rt}; if (cId(x.meal)) t.meal = cId(x.meal); if (cId(x.receipt)) t.receipt = cId(x.receipt); if (x.note) t.note = cS(x.note, 2000); return t; });
  o.meals = rows(r.meals, x => { const rt = cRate(x.rate); return {id: cId(x.id), tx: cId(x.tx), dish: cName(x.dish), place: cS(x.place), home: !!x.home, type: one(x.type, ['meal', 'drink']), amt: cN(x.amt), cur: cur(x.cur), gbp: gb(x, rt), rate: rt, rating: Math.round(cN(x.rating, 0, 5)), halal: !!x.halal, desc: cS(x.desc, 5000), photo: cId(x.photo), date: cD(x.date, now), time: cT(x.time)}; });
  o.receipts = rows(r.receipts, x => ({id: cId(x.id), shop: cS(x.shop), place: cS(x.place), date: cD(x.date, now), time: cT(x.time), cur: cur(x.cur), rate: cRate(x.rate), photo: cId(x.photo), items: rows(x.items, i => ({id: cId(i.id), name: cName(i.name), price: cN(i.price, -1e7), cat: cId(i.cat) || 'misc', sub: cId(i.sub) || 'other', size: cN(i.size) || '', unit: one(i.unit, ['g', 'kg', 'ml', 'l', 'pcs'])}))}));
  o.list = rows(r.list, x => ({id: cId(x.id), name: cName(x.name), done: !!x.done}));
  o.stock = rows(r.stock, x => ({id: cId(x.id), name: cName(x.name), days: Math.round(cN(x.days, 0, 3650)), since: cD(x.since, now), out: !!x.out}));
  o.tasks = rows(r.tasks, x => ({id: cId(x.id), t: cName(x.t), done: !!x.done, on: cD(x.on), date: cD(x.date)}));
  o.deadlines = rows(r.deadlines, x => ({id: cId(x.id), t: cName(x.t), start: cD(x.start), due: cD(x.due, now), done: !!x.done}));
  // the first version came with a ready-made morning list: take it out if she never changed it
  const old = {a1: 'Drink water', a2: 'Skincare and SPF', a3: 'Pack bag: keys, Octopus, charger'};
  o.routines = {am: texts(obj(r.routines).am).filter(x => old[x.id] !== x.t), pm: texts(obj(r.routines).pm)};
  o.done = {date: cD(obj(r.done).date), ids: (Array.isArray(obj(r.done).ids) ? r.done.ids : []).map(cId).filter(Boolean)};
  o.subjects = texts(r.subjects);
  const t = {...d.timer, ...obj(r.timer)}, b = t.back && typeof t.back === 'object' ? t.back : null;
  o.timer = {phase: one(t.phase, ['focus', 'break']), len: cN(t.len, 60, 14400, 1500), start: cN(t.start, 0, 9e12), before: cN(t.before, 0, 14400), on: t.on === true, subject: cS(t.subject), brk: cN(t.brk, 60, 7200, 300), back: b ? {len: cN(b.len, 60, 14400, 1500), before: cN(b.before, 0, 14400)} : null};
  o.focusLog = rows(r.focusLog, x => ({id: cId(x.id), subject: cS(x.subject), mins: cN(x.mins, 0, 1440), date: cD(x.date, now)}));
  o.again = rows(r.again, spend); o.againAuto = r.againAuto !== false;
  const q = {...d.rate, ...obj(r.rate)};
  o.rate = {v: cRate(q.v), date: cD(q.date), hist: (Array.isArray(q.hist) ? q.hist : []).filter(x => Array.isArray(x) && cD(x[0]) && Number(x[1]) > 0).map(x => [x[0], cRate(x[1])]).slice(-7), mode: one(q.mode, ['live', 'fixed']), fixed: cRate(q.fixed), at: cN(q.at, 0, 9e12)};
  o.theme = one(r.theme, ['auto', 'light', 'dark']); o.size = one(Number(r.size), [0, 1, 2]);
  o.seen = (Array.isArray(r.seen) ? r.seen : []).filter(x => typeof x === 'string').map(x => x.slice(0, 400)).slice(-2000);
  o.lastPay = cD(r.lastPay); o.reminderOn = !!r.reminderOn; o.ocrLang = one(r.ocrLang, ['both', 'eng']);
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
/* Loads the data. If it is damaged, falls back to the safe copy kept from an earlier day. */
export const load = async () => {
  const raw = await kv.get('state'); let from = 'new';
  if (raw) {
    try { S = normalise(JSON.parse(raw)); from = 'ok'; }
    catch {
      await kv.set('damaged', raw); const safe = await kv.get('safe');
      if (safe) { S = normalise(JSON.parse(safe.raw)); from = 'safe'; await save(); } else from = 'lost';
    }
    if (from === 'ok') { const safe = await kv.get('safe'); if (!safe || safe.day !== today()) await kv.set('safe', {day: today(), raw}); }
  }
  try { localStorage.theme = S.theme; localStorage.size = S.size; } catch { /* private mode */ }
  return from;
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
export const num = s => { const n = parseFloat(String(s ?? '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.').replace(/[^\d.-]/g, '')); return isFinite(n) && Math.abs(n) <= 1e7 ? n : NaN; };

/* ---------- categories and totals ---------- */
export const cat = id => S.cats.find(c => c.id === id) || S.cats.find(c => c.id === 'misc');
export const subOf = (c, s) => { const k = cat(c); return k.subs.find(x => x.id === s) || k.subs[k.subs.length - 1]; };
export const label = t => `${cat(t.cat).name} › ${subOf(t.cat, t.sub).name}`;
export const fundCat = id => !!cat(id).fund;
export const daily = () => S.tx.filter(t => !fundCat(t.cat));           // trips use their own fund
export const catTotal = () => sum(S.cats.filter(c => !c.fund), c => c.budget);
export const monthBudget = () => +S.total || catTotal();
export const dayBudget = (m = monthOf(today())) => { const most = monthBudget() / monthDays(m); return S.dayLimit > 0 && (S.dayLimit < most || !most) ? S.dayLimit : most; }; // a longer month never goes over budget
export const foodDay = () => { const most = cat('food').budget / monthDays(monthOf(today())); return S.foodDay > 0 && (S.foodDay < most || !most) ? S.foodDay : most; };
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
  if (S.list.some(l => !l.done && key(l.name) === key(name))) return false;
  S.list = S.list.filter(l => key(l.name) !== key(name)); // ticked before? put it back on
  S.list.unshift({id: uid(), name: name[0].toUpperCase() + name.slice(1), done: false, ...(ex ? {ex} : {})}); // newest first, so she sees it
  return true;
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
