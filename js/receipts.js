// Receipts: scan on the phone, check, split into sections, price history.
import {S, esc, sum, r2, today, gbp, hk, rate, cat, subOf, real, num, isDate, uid, photos, purchases, syncReceipt, key, restock, fmtDate, fmtShort, nice, byTime, findSame, priceKeys, diff, save} from './core.js';
import {icon} from './icons.js';
import {views, act, form, chg, ui, change, render, sheet, closeSheet, toast, withUndo, top, chips, field, input, radios, catSelect, check, ph, empty, bad, shrink, setDirty, ask, $, $$, go} from './ui.js';
import {parseReceipt, perUnit, guessItem} from './parse.js';
import {budgetTabs} from './money.js';

const rGBP = (r, n) => r.cur === 'GBP' ? n : r2(n / (r.rate || rate()));
const rHK = (r, n) => r.cur === 'HKD' ? n : n * (r.rate || rate());
views.receipts = () => {
  const L = S.receipts.filter(r => ui.recF === 'all' || r.items.some(i => cat(i.cat).id === ui.recF)).sort((a, b) => byTime({date: a.date, time: a.time || ''}, {date: b.date, time: b.time || ''}));
  return `${top('Budget')}${budgetTabs('receipts')}<label class="btn scan">${icon('camera')}Scan a receipt<input type="file" accept="image/*" class="sr" data-c="scan"></label><button class="btn ghost" data-a="receiptNew">Type one in instead</button>
  ${chips('recF', [['all', 'All'], ...S.cats.filter(c => ['food', 'shopping', 'transport'].includes(c.id)).map(c => [c.id, c.name])], ui.recF)}
  ${L.length ? L.map(r => { const g = new Map(); for (const i of r.items) { const n = subOf(i.cat, i.sub).name; g.set(n, (g.get(n) || 0) + i.price); } const t = sum(r.items, i => i.price); return `<a class="card row rec" href="#/receipt/${r.id}">${ph(r.photo, 'receipt', 'thumb')}<span class="grow"><span class="spread"><b>${esc(r.shop || 'Receipt')}</b><span class="price"><b>${gbp(rGBP(r, t))}</b><small>${hk(rHK(r, t))}</small></span></span><small>${r.place ? esc(r.place) + ' · ' : ''}${nice(r.date)} · ${r.items.length} item${r.items.length === 1 ? '' : 's'}</small><span class="tags">${[...g].map(([n, v]) => `<span class="tag">${esc(n)} ${gbp(rGBP(r, v))}</span>`).join('')}</span></span></a>`; }).join('') : `<div class="card">${empty('receipt', 'No receipts here', 'Scan one to split it for you.')}</div>`}`;
};
act.recF = b => { ui.recF = b.dataset.v; render(); };
views.receipt = id => {
  const r = S.receipts.find(r => r.id === id); if (!r) return views.receipts();
  const t = sum(r.items, i => i.price);
  return `${top(r.shop || 'Receipt', {back: ['receipts', 'Receipts']})}<section class="card trim"><small>${r.place ? esc(r.place) + ' · ' : ''}${fmtDate(r.date)}</small><p class="big"><b>${gbp(rGBP(r, t))}</b> · ${hk(rHK(r, t))}</p></section>
  <p class="mut">Tap an item to see its price history.</p><section class="card list">${r.items.map(i => `<a class="tx" href="#/item/${encodeURIComponent(key(i.name))}"><span class="grow"><b>${esc(i.name)}</b><small>${esc(subOf(i.cat, i.sub).name)}</small></span><span class="price"><b>${gbp(rGBP(r, i.price))}</b><small>${hk(rHK(r, i.price))}</small></span></a>`).join('')}</section>
  ${r.photo ? `<img data-photo="${r.photo}" class="full" alt="Photo of the receipt">` : ''}<div class="stack"><button class="btn" data-a="receiptEdit" data-id="${r.id}">Edit</button><button class="btn danger" data-a="receiptDel" data-id="${r.id}">Delete</button></div>`;
};
act.receiptDel = b => { withUndo('Receipt deleted', () => { S.receipts = S.receipts.filter(r => r.id !== b.dataset.id); S.tx = S.tx.filter(t => t.receipt !== b.dataset.id); }); go('receipts'); };

/* ---------- reading the photo (all on the phone) ---------- */
const OCR = new URL('../ocr/', import.meta.url).href;
export const OCR_FILES = ['tesseract.min.js', 'worker.min.js', 'tesseract-core-simd-lstm.wasm.js', 'eng.traineddata.gz', 'chi_tra.traineddata.gz'].map(f => OCR + f);
export const ocrReady = async () => { try { return (await Promise.all(OCR_FILES.map(f => caches.match(f)))).every(Boolean); } catch { return false; } };
export const ocrPrepare = async () => { for (const f of OCR_FILES) if (!(await caches.match(f))) { const r = await fetch(f); if (!r.ok) throw new Error('Download failed'); await r.arrayBuffer(); } };
let job = 0;
const toGrey = src => new Promise((ok, no) => {
  const im = new Image();
  im.onerror = no;
  im.onload = () => { // big, grey, high contrast: easier to read
    const k = Math.min(2, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k | 0; c.height = im.naturalHeight * k | 0;
    const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data, h = new Uint32Array(256);
    for (let i = 0; i < p.length; i += 4) { const g = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11 | 0; p[i] = g; h[g]++; }
    if (h.slice(0, 100).reduce((q, v) => q + v, 0) > c.width * c.height / 2) { for (let i = 0; i < p.length; i += 4) p[i] = 255 - p[i]; h.reverse(); } // white writing on black: flip it
    let lo = 0, hi = 255, n = c.width * c.height, a = 0; while (a < n * .02 && lo < 255) a += h[lo++]; a = 0; while (a < n * .1 && hi > 0) a += h[hi--];
    const s = 255 / Math.max(30, hi - lo);
    for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, (p[i] - lo) * s));
    x.putImageData(d, 0, 0); ok(c);
  };
  im.src = src;
});
export const read = async (img, step) => {
  if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = OCR_FILES[0]; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('Reader not downloaded')); }; document.head.append(s); });
  const w = await window.Tesseract.createWorker(S.ocrLang === 'eng' ? 'eng' : ['eng', 'chi_tra'], 1, {workerPath: OCR_FILES[1], corePath: OCR_FILES[2], langPath: OCR.replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none', logger: m => step(m), errorHandler: () => {}});
  try { await w.setParameters({tessedit_pageseg_mode: '6', preserve_interword_spaces: '0'}); return (await w.recognize(await toGrey(img))).data.text; } finally { w.terminate(); }
};
export const scan = async file => {
  const me = ++job; let photo, big;
  sheet('Reading your receipt', `<div class="reading">${icon('receipt', 'xl')}<p id="ocrmsg" aria-live="polite">Getting ready…</p><div class="bar"><i id="ocrbar" style="width:4%"></i></div><p class="mut">This happens on your phone. It can take up to a minute.</p><button class="btn ghost" data-a="closeSheet">Cancel</button></div>`, {onClose: () => { if (me === job) job++; }});
  const step = m => { const b = $('#ocrbar'); if (b && me === job) { b.style.width = 10 + 88 * (m.status === 'recognizing text' ? m.progress : 0) + '%'; $('#ocrmsg').textContent = m.status === 'recognizing text' ? 'Reading the words…' : 'Getting ready…'; } };
  let d;
  try { big = await shrink(file, 2200, .85); photo = await shrink(file, 1300, .68); d = parseReceipt(await read(big, step), S); }
  catch (e) { console.warn(e); d = null; }
  if (me !== job) return; job++;
  if (!photo) { closeSheet(); return toast('That photo could not be opened. Try again.'); }
  checkScreen({...(d || {shop: '', cur: 'HKD', date: '', total: 0, items: []}), pic: photo, fail: !d ? 'The reader is not on your phone yet. Go online, then open Settings › Receipt reader. You can still type the items.' : !d.items.length ? 'I could not find any prices. Type the items, or try a flatter, brighter photo.' : ''});
};
chg.scan = el => { const f = el.files[0]; el.value = ''; if (f) scan(f); };

/* ---------- check screen ---------- */
let dr; // the receipt being checked
const row = (i, n) => `<fieldset class="ri" data-n="${n}"><legend class="sr">Item ${n + 1}</legend><div class="ri1">${input('n', i.name, `aria-label="Item name" placeholder="Item" list="known"`)}<input name="p" inputmode="text" autocomplete="off" aria-label="Price" placeholder="0.00" value="${i.price === '' ? '' : (+i.price).toFixed(2)}" data-c="riSum"><button type="button" class="round plain" data-a="riDel" data-n="${n}" aria-label="Remove item">${icon('close')}</button></div>${catSelect('c', i.cat + '/' + i.sub).replace('<select', '<select aria-label="Section"')}<div class="ri2"><span>Size (optional)</span><input name="z" inputmode="decimal" autocomplete="off" aria-label="Size" value="${esc(i.size || '')}"><select name="u" aria-label="Unit">${['g', 'kg', 'ml', 'l', 'pcs'].map(u => `<option ${u === (i.unit || 'g') ? 'selected' : ''}>${u}</option>`).join('')}</select></div></fieldset>`;
export const checkScreen = d => {
  dr = {date: today(), place: '', ...d}; if (!isDate(dr.date)) dr.date = today(); if (!dr.items.length) dr.items = [blank()];
  draw();
};
const blank = () => { const l = dr?.items?.[dr.items.length - 1]; return {name: '', price: '', cat: l?.cat || 'food', sub: l?.sub || 'groc', size: '', unit: 'g'}; };
const draw = () => {
  sheet(dr.id ? 'Edit receipt' : 'Check your receipt', `<form data-f="receipt">${dr.fail ? `<div class="note"><p>${esc(dr.fail)}</p></div>` : dr.id || !dr.pic ? '' : '<p class="mut">Fix anything that looks wrong, then save.</p>'}
  ${dr.pic || dr.photo ? `<details><summary>Show the photo</summary>${dr.pic ? `<img class="full" src="${dr.pic}" alt="Photo of the receipt">` : `<img class="full" data-photo="${dr.photo}" alt="Photo of the receipt">`}</details>` : ''}
  ${field('Shop', input('shop', dr.shop))}${field('Place (optional)', input('place', dr.place))}<div class="two">${field('Date', input('date', dr.date, 'type="date"'))}${radios('cur', [['HKD', 'HK$'], ['GBP', '£']], dr.cur, 'Currency')}</div>
  <h3>Items</h3><datalist id="known">${[...priceKeys().values()].map(n => `<option value="${esc(n)}">`).join('')}</datalist><div id="items">${dr.items.map(row).join('')}</div><button type="button" class="btn ghost" data-a="riAdd">+ Add an item</button>
  <div class="tot" id="tot" aria-live="polite">${totals()}</div><div id="dup">${dupBox()}</div><div class="stack"><button class="btn">Save receipt</button></div></form>`, {onClose: null});
  if (!dr.id && dr.pic) setDirty();
};
const pull = () => { const f = $('form[data-f=receipt]'); if (!f) return; const E = f.elements; dr.shop = E.shop.value.trim(); dr.place = E.place.value.trim(); dr.date = E.date.value; dr.cur = E.cur.value; dr.items = $$('.ri', f).map(r => { const g = n => $(`[name=${n}]`, r).value, [c, s] = g('c').split('/'), p = num(g('p')); return {id: dr.items[r.dataset.n]?.id, name: g('n').trim(), price: isNaN(p) ? '' : r2(p), cat: c, sub: s, size: num(g('z')) || '', unit: g('u')}; }); };
const M = n => dr.cur === 'GBP' ? gbp(n) : `HK$${n.toFixed(2)}`;
const totals = () => { const t = sum(dr.items, i => i.price), off = dr.total ? r2(dr.total - t) : 0; return `<b>Items add up to ${M(t)}</b>${dr.total ? `<br><span class="${Math.abs(off) > .5 ? 'warn' : 'good'}">Receipt total: ${M(dr.total)}${Math.abs(off) > .5 ? ` (${M(Math.abs(off))} ${off > 0 ? 'missing' : 'too much'})` : ' · matches'}</span>` : ''}`; };
const dup = () => dr.id ? null : findSame(sum(dr.items, i => i.price), dr.cur, isDate(dr.date) ? dr.date : today()) || (dr.total && findSame(dr.total, dr.cur, isDate(dr.date) ? dr.date : today()));
const dupBox = () => { const t = dup(); return t ? `<div class="note">${check('replace', `Replace “${esc(t.name)}” ${gbp(t.gbp)}, already logged on ${fmtShort(t.date)}, so it isn't counted twice`, true)}</div>` : ''; };
chg.riSum = () => { pull(); $('#tot').innerHTML = totals(); $('#dup').innerHTML = dupBox(); };
const redo = fn => { pull(); fn(); const y = $('.sheet').scrollTop; $('#items').innerHTML = dr.items.map(row).join(''); $('#tot').innerHTML = totals(); $('#dup').innerHTML = dupBox(); $('.sheet').scrollTop = y; setDirty(); };
act.riAdd = () => { redo(() => dr.items.push(blank())); $$('.ri [name=n]').pop().focus(); };
act.riDel = b => redo(() => { dr.items.splice(+b.dataset.n, 1); });
act.receiptNew = () => { closeSheet(); checkScreen({shop: '', cur: 'HKD', total: 0, items: []}); };
act.receiptEdit = b => { const r = S.receipts.find(r => r.id === b.dataset.id); checkScreen(JSON.parse(JSON.stringify({...r, total: 0}))); };
form.receipt = async (f, v) => {
  pull(); const items = dr.items.filter(i => i.name && i.price !== '' && i.price);
  if (!items.length) return toast('Add at least one item with a name and price');
  if (dr.items.some(i => (i.name && !i.price) || (!i.name && i.price))) return toast('One item is missing a name or price');
  const old = S.receipts.find(r => r.id === dr.id), t = v.replace && dup();
  const photo = dr.pic ? uid() : dr.photo || ''; if (dr.pic) await photos.set(photo, dr.pic);
  if (!old) real();
  const r = old || {id: uid(), rate: rate(), time: dr.time || (t && t.time) || new Date().toTimeString().slice(0, 5)};
  Object.assign(r, {shop: dr.shop || 'Receipt', place: dr.place, date: isDate(dr.date) ? dr.date : today(), cur: dr.cur, photo, items: items.map(i => ({...i, id: i.id || uid()}))});
  if (!old) S.receipts.push(r);
  if (t) S.tx = S.tx.filter(x => x.id !== t.id);
  syncReceipt(r);
  if (!old) for (const i of r.items) if (i.price > 0 && i.cat === 'food' && i.sub === 'groc') { restock(i.name, r.date); const k = key(i.name); S.list = S.list.filter(l => { const q = key(l.name); return !(q === k || (' ' + k + ' ').includes(' ' + q + ' ')); }); }
  closeSheet(); go('receipt/' + r.id); change(); toast('Receipt saved');
};

/* ---------- price history ---------- */
const COL = ['#A3452E', '#2F6F6A', '#8D3563', '#7E7436', '#526B87', '#8A6A1E'], COLD = ['#F0957F', '#72B0AB', '#E08DB6', '#C2B86F', '#A9C1DB', '#E0C27A'];
views.item = k => {
  const p = purchases(k); if (!p.length) return `${top('Item', {back: ['receipts', 'Receipts']})}<div class="card">${empty('receipt', 'No prices for this item yet')}</div>`;
  const best = p.reduce((a, b) => b.gbp < a.gbp ? b : a), shops = [...new Set(p.map(x => x.shop))], dark = document.documentElement.dataset.theme === 'dark', col = s => (dark ? COLD : COL)[shops.indexOf(s) % 6];
  return `${top(p[0].name, {back: ['receipts', 'Receipts']})}<section class="card trim"><small>Cheapest so far</small><p class="big"><b>${gbp(best.gbp)}</b> at ${esc(best.shop)}</p><small>${best.place ? esc(best.place) + ' · ' : ''}${fmtDate(best.date)}${perUnit(best) ? ' · ' + perUnit(best) : ''}</small></section>
  <section class="card"><h2>Price over time</h2>${line(p, shops, col)}<div class="legend">${shops.map(s => `<span><i style="background:${col(s)}"></i>${esc(s)}</span>`).join('')}</div></section>
  <section class="card list">${p.map(x => `<a class="tx" href="#/receipt/${x.rid}"><span class="grow"><b>${esc(x.shop)}</b><small>${x.place ? esc(x.place) + ' · ' : ''}${fmtDate(x.date)}${perUnit(x) ? '<br>' + perUnit(x) : ''}</small></span><span class="price"><b>${gbp(x.gbp)}</b><small>${hk(x.gbp * rate())}</small></span></a>`).join('')}</section><p class="mut">Add a size when you edit a receipt to see the price per kg or litre.</p>`;
};
const line = (p, shops, col) => {
  const ds = p.map(x => x.date).sort(), a = ds[0], span = Math.max(1, diff(a, ds[ds.length - 1])), hi = Math.max(...p.map(x => x.gbp)) * 1.15, X = d => ds[0] === ds[ds.length - 1] ? 180 : 50 + diff(a, d) / span * 262, Y = v => 128 - v / hi * 112;
  return `<svg class="chart" viewBox="0 0 326 152" role="img" aria-label="Price of ${esc(p[0].name)} over time, by shop">${[0, hi / 2, hi / 1.15].map(v => `<path d="M42 ${Y(v)}H320" stroke="var(--line)"/><text x="36" y="${Y(v) + 4}" text-anchor="end">£${v.toFixed(v < 100 ? 1 : 0)}</text>`).join('')}${shops.map(s => { const q = p.filter(x => x.shop === s).reverse(); return `<polyline fill="none" stroke="${col(s)}" stroke-width="2" points="${q.map(x => X(x.date) + ',' + Y(x.gbp)).join(' ')}"/>${q.map(x => `<circle cx="${X(x.date)}" cy="${Y(x.gbp)}" r="4.500" fill="${col(s)}" stroke="var(--card)" stroke-width="1.500"/>`).join('')}`; }).join('')}<text x="50" y="148">${fmtShort(a)}</text>${ds[0] !== ds[ds.length - 1] ? `<text x="318" y="148" text-anchor="end">${fmtShort(ds[ds.length - 1])}</text>` : ''}</svg>`;
};
