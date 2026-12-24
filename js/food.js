// Food diary and groceries.
import {S, foodDay, esc, sum, today, monthOf, gbp, gbp0, hk, rate, txHK, cat, catTx, byTime, addTx, editTx, real, num, isDate, uid, toGBP, tk, save, photos, monthDays, estimate, addToList, markOut, restock, lowStock, diff, fmtShort, nice, findSame, key} from './core.js';
import {icon} from './icons.js';
import {views, act, form, chg, ui, change, render, sheet, closeSheet, toast, withUndo, top, seg, chips, split, field, input, radios, check, money, stars, starPick, micArea, ph, empty, bad, shrink, setDirty, $} from './ui.js';
import {subColor} from './money.js';

const MAPS = 'https://www.google.com/maps/search/?api=1&query=halal+food+near+me';
views.food = () => {
  const m = monthOf(today()), f = cat('food'), ts = catTx('food', m), sp = sum(ts, t => t.gbp), left = foodDay() - sum(ts.filter(t => t.date === today()), t => t.gbp);
  const parts = f.subs.map(s => ({n: s.name, v: sum(ts.filter(t => t.sub === s.id), t => t.gbp), c: subColor(f, s.id)}));
  const ms = S.meals.filter(x => !!x.home === (ui.foodTab === 'home') && (ui.foodF === 'all' || (ui.foodF === 'top' ? x.rating >= 4 : x.type === ui.foodF))).sort(ui.foodF === 'top' ? (a, b) => b.rating - a.rating || byTime(a, b) : byTime);
  return `${top('Food')}<div class="two btns"><a class="btn ghost" href="#/groceries" data-a="shopOpen">${icon('basket')}Shopping list</a><a class="btn ghost" href="${MAPS}" target="_blank" rel="noopener">${icon('pin')}Halal (Maps)</a></div>
  <section class="card trim"><small>Food budget this month</small><p class="big"><b>${gbp(sp)}</b> of ${gbp0(f.budget)}</p>${split(parts)}<span class="hk">${hk(sp * rate())} of ${hk(f.budget * rate())}</span>
  <div class="legend">${parts.map(p => `<span><i style="background:${p.c}"></i>${esc(p.n)} <b>${gbp(p.v)}</b></span>`).join('')}</div><p>${left >= 0 ? `<b>${gbp(left)}</b> left for food today` : `<b class="badc">${gbp(-left)}</b> over for food today`} <small>(limit ${gbp(foodDay())})</small></p><button class="btn small ghost" data-a="budgetEdit">Change my limits</button></section>
  ${seg('foodTab', [['eat', 'Eating out'], ['home', 'Home cooked']], ui.foodTab)}${chips('foodF', [['all', 'All'], ['meal', 'Meals'], ['drink', 'Drinks'], ['top', 'Top rated']], ui.foodF)}
  ${ms.length ? `<div class="grid">${ms.slice(0, ui.foodN || 40).map(x => `<button class="card dishc" data-a="mealOpen" data-id="${x.id}">${ph(x.photo, x.type, 'sq')}<span class="body"><b>${esc(x.dish)}</b><small>${esc(x.place || (x.home ? 'Home' : ''))}</small>${x.desc ? `<span class="clip">${esc(x.desc)}</span>` : ''}<span class="spread">${x.rating ? `<span class="rate1">${icon('star', 'on')}${x.rating}<small>/5</small></span>` : '<span></span>'}${x.amt > 0 ? `<b>${gbp(x.gbp)}</b>` : ''}</span>${x.halal ? '<span class="tag halal">Halal</span>' : ''}</span></button>`).join('')}</div>${ms.length > (ui.foodN || 40) ? '<button class="btn ghost" data-a="foodMore">Show more</button>' : ''}` : `<div class="card">${empty(ui.foodF === 'drink' ? 'cup' : 'bowl', 'Nothing here yet', 'Add a meal and it shows here.')}</div>`}
  <button class="btn" data-a="mealNew">+ Add a meal or drink</button>`;
};
act.foodTab = b => { ui.foodTab = b.dataset.v; render(); };
act.foodF = b => { ui.foodF = b.dataset.v; render(); };
act.foodMore = () => { ui.foodN = (ui.foodN || 40) + 40; render(); };

/* ---------- meal form ---------- */
let pic; // undefined = unchanged, '' = removed, data url = new
export const mealForm = (m = {}) => {
  pic = undefined;
  sheet(m.id ? 'Edit meal' : 'Add a meal or drink', `<form data-f="meal" data-id="${m.id || ''}">
  <label class="photo-pick"><span id="pic">${m.photo ? ph(m.photo, m.type, 'hero') : `<span class="ph meal hero">${icon('camera')}<b>Add a photo</b></span>`}</span><input type="file" accept="image/*" data-c="mealPic" class="sr" aria-label="Add a photo"></label>
  ${field('Dish or drink', input('dish', m.dish || '', 'placeholder="For example: iced matcha"'))}${field('Place', input('place', m.place || '', 'list="places"'))}<datalist id="places">${[...new Set(S.meals.map(x => x.place).filter(Boolean))].map(p => `<option value="${esc(p)}">`).join('')}</datalist>
  ${radios('type', [['meal', 'Meal'], ['drink', 'Drink']], m.type || 'meal', 'Meal or drink')}${radios('home', [['', 'Eating out'], ['1', 'Home cooked']], m.home ? '1' : '', 'Where from')}
  ${money(m.amt || '', m.cur || 'HKD')}<small class="hint">Home cooked prices are only a note. Your groceries are already in the budget.</small>
  ${starPick(m.rating)}${check('halal', 'Halal', m.halal)}<div class="f"><span>Description</span>${micArea('desc', m.desc, 'What was it like?')}</div>
  <div class="two">${field('Date', input('date', m.date || today(), 'type="date"'))}${field('Time', input('time', m.time || tk(), 'type="time"'))}</div>
  <div class="stack"><button class="btn">Save</button>${m.id ? `<button type="button" class="btn danger" data-a="mealDel" data-id="${m.id}">Delete</button>` : ''}</div></form>`);
};
act.mealNew = () => mealForm(ui.foodTab === 'home' && location.hash.startsWith('#/food') ? {home: true} : {});
chg.mealPic = async el => { const f = el.files[0]; if (!f) return; try { pic = await shrink(f, 1080, .74); $('#pic').innerHTML = `<img class="hero" alt="Your photo" src="${pic}">`; setDirty(); } catch (e) { toast(e.message); } };
/* saves a meal and keeps its budget entry in step */
export const putMeal = (id, o) => {
  let m = S.meals.find(x => x.id === id);
  if (!m) { real(); m = {id: uid(), tx: '', photo: ''}; S.meals.push(m); }
  Object.assign(m, o);
  let t = S.tx.find(x => x.id === m.tx);
  if (m.home || !(m.amt > 0)) { if (t) S.tx = S.tx.filter(x => x !== t); m.tx = ''; m.gbp = m.amt > 0 ? toGBP(m.amt, m.cur) : 0; m.rate = rate(); return m; }
  const d = {name: m.dish, place: m.place, amt: m.amt, cur: m.cur, cat: 'food', sub: m.type === 'drink' ? 'drinks' : 'eat', date: m.date, time: m.time, meal: m.id};
  if (!t) t = findSame(m.amt, m.cur, m.date); // already logged by Apple Pay? join them, don't count twice
  if (t) editTx(t, d); else t = addTx({...d, ...(m.ex ? {ex: true} : {})});
  m.tx = t.id; m.gbp = t.gbp; m.rate = t.rate; return m;
};
form.meal = async (f, v) => {
  if (!v.dish.trim()) return bad(f, 'dish', 'Type the name of the dish');
  const amt = num(v.amt) > 0 ? num(v.amt) : 0; let o = {dish: v.dish.trim(), place: v.place.trim(), type: v.type, home: !!v.home, amt, cur: v.cur, rating: +v.rating || 0, halal: !!v.halal, desc: v.desc.trim(), date: isDate(v.date) ? v.date : today(), time: v.time || tk()};
  if (pic) { const k = uid(); await photos.set(k, pic); o.photo = k; } 
  putMeal(f.dataset.id, o); closeSheet(); change(); toast('Saved');
};
act.mealOpen = b => { const m = S.meals.find(x => x.id === b.dataset.id); if (!m) return; sheet(m.dish, `${ph(m.photo, m.type, 'hero')}<p class="spread"><span>${esc(m.place || (m.home ? 'Home cooked' : ''))}<br><small>${nice(m.date)}, ${m.time}</small></span>${m.amt > 0 ? `<span class="price"><b>${gbp(m.gbp)}</b><small>${hk(txHK(m))}</small></span>` : ''}</p><span class="tags">${m.rating ? stars(m.rating) : ''}${m.halal ? '<span class="tag halal">Halal</span>' : ''}</span>${m.desc ? `<p>${esc(m.desc)}</p>` : ''}<div class="stack"><button class="btn" data-a="mealEdit" data-id="${m.id}">Edit</button></div>`); };
act.mealEdit = b => { const m = S.meals.find(x => x.id === b.dataset.id); if (m) mealForm(m); };
act.mealDel = b => { closeSheet(); withUndo('Meal deleted', () => { const m = S.meals.find(x => x.id === b.dataset.id); S.meals = S.meals.filter(x => x !== m); S.tx = S.tx.filter(t => t.id !== m.tx); }); };

/* ---------- groceries ---------- */
const UNITS = [[1, 'days'], [7, 'weeks']];
const lasts = d => !d ? 'No time set' : d % 7 === 0 ? `Lasts ${d / 7} week${d === 7 ? '' : 's'}` : `Lasts ${d} day${d === 1 ? '' : 's'}`;
views.groceries = () => {
  const list = ui.grocTab === 'list', head = `${top('Shopping')}${seg('grocTab', [['list', 'Shopping list'], ['home', 'At home']], ui.grocTab)}`;
  const add = `<form class="inline" data-f="${list ? 'listAdd' : 'stockAdd'}"><input id="addin" name="name" autocomplete="off" enterkeyhint="done" aria-label="${list ? 'Add to shopping list' : 'Add something you have'}" placeholder="${list ? 'Type here' : 'Something you have'}"><button type="button" class="round" data-a="dictate" data-t="name" aria-label="Speak the item">${icon('mic')}</button><button class="btn addb">Add</button></form>`;
  if (list) {
    const L = [...S.list].sort((a, b) => a.done - b.done).map(l => ({...l, e: estimate(l.name)})), open = L.filter(l => !l.done), tot = sum(open, l => l.e?.gbp), no = open.filter(l => !l.e).length;
    return `${head}${add}<section class="card trim"><small>Estimated total</small><p class="big"><b>${gbp(tot)}</b> · ${hk(tot * rate())}</p><small>${no ? `${no} item${no > 1 ? 's have' : ' has'} no price yet. Scan receipts to learn prices.` : 'From your last receipts'}</small></section>
    ${L.length ? `<section class="card list">${L.map(l => `<div class="gro ${l.done ? 'done' : ''}"><button class="todo ${l.done ? 'done' : ''}" data-a="listTick" data-id="${l.id}" role="checkbox" aria-checked="${l.done}"><span class="bx">${icon('check')}</span><span>${esc(l.name)}${l.e?.tip && !l.done ? `<small class="good">${esc(l.e.tip)}</small>` : ''}</span></button>${l.e ? `<a class="price" href="#/item/${encodeURIComponent(l.e.k)}"><b>${gbp(l.e.gbp)}</b><small>${hk(l.e.gbp * rate())}</small></a>` : ''}<button class="round plain" data-a="listDel" data-id="${l.id}" aria-label="Remove ${esc(l.name)}">${icon('close')}</button></div>`).join('')}</section>${L.some(l => l.done) ? '<div class="stack"><button class="btn ghost" data-a="listDone">Move ticked items to At home</button><button class="btn ghost" data-a="listClear">Clear ticked items</button></div>' : ''}` : `<div class="card">${empty('basket', 'Your list is empty', 'Type or say an item above.')}</div>`}`;
  }
  const H = [...S.stock].sort((a, b) => a.out - b.out || lowStock(b) - lowStock(a) || a.name.localeCompare(b.name));
  return `${head}${add}${H.length ? `<section class="card list">${H.map(s => `<div class="gro"><button class="stock" data-a="stockEdit" data-id="${s.id}"><b>${esc(s.name)}</b><small>${s.out ? 'Ran out · on your shopping list' : lowStock(s) ? '<span class="warn">Might be running low</span>' : lasts(s.days)}${s.since && !s.out ? ` · since ${fmtShort(s.since)}` : ''}</small></button><button class="btn small ghost" data-a="${s.out ? 'stockIn' : 'stockOut'}" data-id="${s.id}">${s.out ? 'Got it' : 'Ran out'}</button></div>`).join('')}</section><p class="mut">Tap a name to set how long it lasts.</p>` : `<div class="card">${empty('box', 'Nothing at home yet', 'Add things you like to keep in stock.')}</div>`}`;
};
act.grocTab = b => { ui.grocTab = b.dataset.v; render(); };
const again = () => { if (!ui.quiet) $('#addin')?.focus(); };
form.listAdd = (f, v) => {
  const ns = v.name.split(/,|\n| and /).map(n => n.trim()).filter(Boolean).map(n => n[0].toUpperCase() + n.slice(1)); if (!ns.length) return bad(f, 'name', 'Type what you need in the box first');
  real(); const put = [...ns].reverse().filter(n => addToList(n)).reverse(); change(); again();
  toast(!put.length ? `${ns.length > 1 ? 'Those are' : ns[0] + ' is'} already on your list` : put.length === 1 ? `Added ${put[0]}` : `Added ${put.length} things`);
};
form.stockAdd = (f, v) => { if (!v.name.trim()) return bad(f, 'name', 'Type something you have first'); real(); const n = v.name.trim(); restock(n[0].toUpperCase() + n.slice(1)); change(); again(); };
const L = id => S.list.find(x => x.id === id), K = id => S.stock.find(x => x.id === id);
act.listTick = b => { const l = L(b.dataset.id); l.done = !l.done; change(); };
act.listDel = b => withUndo('Removed', () => { S.list = S.list.filter(l => l.id !== b.dataset.id); });
act.listDone = () => withUndo('Moved to At home', () => { S.list.filter(l => l.done).forEach(l => restock(l.name)); S.list = S.list.filter(l => !l.done); });
act.listClear = () => withUndo('Cleared', () => { S.list = S.list.filter(l => !l.done); });
act.stockOut = b => withUndo('Added to your shopping list', () => markOut(K(b.dataset.id).name));
act.stockIn = b => { const s = K(b.dataset.id); restock(s.name); S.list = S.list.filter(l => key(l.name) !== key(s.name)); change(); };
act.stockEdit = b => { const s = K(b.dataset.id), w = s.days && s.days % 7 === 0; sheet('Edit item', `<form data-f="stock" data-id="${s.id}">${field('Name', input('name', s.name))}<div class="two">${field('Usually lasts', input('n', s.days ? (w ? s.days / 7 : s.days) : '', 'inputmode="numeric" placeholder="6"'))}${field('Unit', `<select name="u">${UNITS.map(([v, t]) => `<option value="${v}" ${(w || !s.days ? 7 : 1) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}</div>${field('Last bought', input('since', s.since || today(), 'type="date"'))}<div class="stack"><button class="btn">Save</button><button type="button" class="btn danger" data-a="stockDel" data-id="${s.id}">Delete</button></div></form>`); };
form.stock = (f, v) => { const s = K(f.dataset.id); if (!v.name.trim()) return bad(f, 'name', 'Type a name'); s.name = v.name.trim(); s.days = Math.max(0, Math.round((num(v.n) || 0) * +v.u)); if (isDate(v.since)) s.since = v.since; closeSheet(); change(); toast('Saved'); };
act.stockDel = b => { closeSheet(); withUndo('Item deleted', () => { S.stock = S.stock.filter(s => s.id !== b.dataset.id); }); };
