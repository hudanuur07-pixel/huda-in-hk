// Feed, budget overview, spending and category pages.
import {S, estimate, catTotal, esc, sum, today, monthOf, monthDays, addMonth, addDays, diff, fmtDay, fmtShort, fmtMonth, fmtDate, nice, weekStart, gbp, gbp0, hk, rate, txHK, cat, subOf, label, daily, monthBudget, dayBudget, spentOn, spentMonth, catTx, byTime, addTx, editTx, real, num, isDate, uid, toGBP, save} from './core.js';
import {icon} from './icons.js';
import {go, views, act, form, chg, ui, route, change, render, sheet, closeSheet, toast, withUndo, top, tabs, bar, split, field, input, money, catSelect, stars, ph, empty, bad, after, $, softRender} from './ui.js';

/* ---------- exchange rate ---------- */
export const fetchRate = async force => {
  if (!navigator.onLine || (!force && Date.now() - S.rate.at < 3 * 36e5)) return false;
  const grab = async u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(u, {signal: c.signal}); if (!r.ok) throw 0; return await r.json(); } finally { clearTimeout(t); } };
  let h = [];
  try {
    const j = await grab(`https://api.frankfurter.dev/v1/${addDays(today(), -16)}..?base=GBP&symbols=HKD`);
    h = Object.entries(j.rates || {}).map(([d, r]) => [d, +r.HKD]).filter(x => x[1] > 0).sort((a, b) => a[0].localeCompare(b[0])).slice(-7);
  } catch { /* try the second source */ }
  if (!h.length) {
    try { const j = await grab('https://open.er-api.com/v6/latest/GBP'); const v = +j.rates?.HKD; if (v > 0) h = [...S.rate.hist.filter(x => x[0] !== today()), [today(), v]].slice(-7); } catch { /* offline: keep the last rate */ }
  }
  if (!h.length) return false;
  S.rate.hist = h; S.rate.v = h[h.length - 1][1]; S.rate.date = h[h.length - 1][0]; S.rate.at = Date.now(); save(); softRender(); return true;
};
act.refreshRate = async () => { toast('Checking the rate…'); toast(await fetchRate(true) ? 'Rate updated' : 'No connection. Using the last saved rate.'); };
const rateCard = () => {
  const r = S.rate, h = r.mode === 'fixed' ? [] : r.hist; let line = '', ch = '';
  if (h.length > 1) {
    const v = h.map(x => x[1]), lo = Math.min(...v), hi = Math.max(...v), pt = v.map((y, i) => [4 + i * 112 / (v.length - 1), 36 - (hi === lo ? 14 : (y - lo) / (hi - lo) * 28)]), e = pt[pt.length - 1];
    line = `<svg class="spark" viewBox="0 0 122 42" role="img" aria-label="Last ${h.length} rates, from ${v[0].toFixed(2)} to ${v[v.length - 1].toFixed(2)}"><polyline points="${pt.map(p => p.map(n => n.toFixed(1)).join()).join(' ')}" fill="none" stroke="var(--sapphire)" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${e[0]}" cy="${e[1]}" r="4" fill="var(--sapphire)"/></svg>`;
    const c = (v[v.length - 1] / v[v.length - 2] - 1) * 100; ch = `<span class="${c >= 0 ? 'good' : 'badc'}">${c >= 0 ? '▲' : '▼'} ${Math.abs(c).toFixed(1)}%</span> · `;
  }
  const when = r.mode === 'fixed' ? 'Your own fixed rate' : r.date ? `${ch}${r.date === today() ? 'today' : fmtShort(r.date)}` : 'Starter rate. Go online to update.';
  return `<button class="card row rate" data-a="refreshRate"><span class="grow"><small>Exchange rate</small><b class="big">£1 = HK$${rate().toFixed(2)}</b><small>${when}</small></span>${line}</button>`;
};

/* ---------- feed ---------- */
export const taskRow = t => `<button class="todo ${t.done ? 'done' : ''}" data-a="taskTick" data-id="${t.id}" role="checkbox" aria-checked="${!!t.done}"><span class="bx">${icon('check')}</span><span>${esc(t.t)}</span></button>`;
/* write-your-own list: one box, add as many as you like */
export const dayAdd = () => `<form class="inline day-add" data-f="dayAdd"><input id="dayin" name="t" autocomplete="off" enterkeyhint="done" aria-label="Add to today's list" placeholder="Write a task"><button type="button" class="round" data-a="dictate" data-t="t" aria-label="Speak the task">${icon('mic')}</button><button class="round dark" aria-label="Add">${icon('plus')}</button></form>`;
form.dayAdd = (f, v) => { const t = v.t.trim(); if (!t) return bad(f, 't', 'Write a task first'); real(); S.tasks.push({id: uid(), t: t[0].toUpperCase() + t.slice(1), done: false, on: '', date: today()}); change(); $('#dayin')?.focus(); };
export const fresh = () => !S.tasks.some(t => t.date === today());
export const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning. What do you want to do today?' : 'What do you want to do today?'; };
export const todays = () => S.tasks.filter(t => t.done ? t.on === today() : !t.date || t.date <= today());
/* shopping list on the Feed: add, tick, done. The full page has prices and what is at home. */
const shopCard = () => {
  const open = S.list.filter(l => !l.done), got = S.list.filter(l => l.done), show = [...open, ...got].slice(0, 6), more = S.list.length - show.length, tot = sum(open, l => estimate(l.name)?.gbp || 0);
  return `<section class="card" id="shop"><div class="spread"><h2>Shopping list</h2><a class="link" href="#/groceries" data-a="shopOpen">See all</a></div>${open.length ? `<small>${open.length} to buy${tot > 0 ? ` · about ${gbp(tot)}` : ''}</small>` : `<p>${got.length ? 'You got everything.' : 'What do you need to buy?'}</p>`}
  ${show.map(l => `<button class="todo ${l.done ? 'done' : ''}" data-a="listTick" data-id="${l.id}" role="checkbox" aria-checked="${l.done}"><span class="bx">${icon('check')}</span><span>${esc(l.name)}</span></button>`).join('')}${more > 0 ? `<p class="mut">And ${more} more</p>` : ''}
  <form class="inline day-add" data-f="listAdd"><input id="addin" name="name" autocomplete="off" enterkeyhint="done" aria-label="Add to shopping list" placeholder="Eggs, milk, shampoo"><button type="button" class="round" data-a="dictate" data-t="name" aria-label="Speak the item">${icon('mic')}</button><button class="round dark" aria-label="Add">${icon('plus')}</button></form>${got.length ? '<button class="btn small ghost" data-a="listClear">Clear ticked items</button>' : ''}</section>`;
};
act.shopOpen = () => { ui.grocTab = 'list'; go('groceries'); };
views.feed = () => {
  const d = today(), n = diff(S.arrive, d), sp = spentOn(d), db = dayBudget(), left = db - sp, m = monthOf(d), ws = weekStart(d);
  const wk = sum(daily().filter(t => t.date >= ws && t.date <= d), t => t.gbp), tt = todays(), dn = tt.filter(t => t.done).length;
  const show = [...tt.filter(t => !t.done), ...tt.filter(t => t.done)].slice(0, 3);
  const posts = [...S.meals].sort(byTime), need = S.firstUse && Date.now() - Math.max(S.lastBackup, S.firstUse) > 7 * 864e5;
  const dayLine = n >= 0 ? `Day ${n + 1}` : `${-n} day${n === -1 ? '' : 's'} to go`;
  return `<header class="top feed-top"><div class="grow"><small>${dayLine} · ${fmtDay(d)}</small><h1>Hi ${esc(S.name || 'there')}</h1></div>
    <span class="pill ${left < 0 ? 'over' : ''}"><b>${gbp(Math.abs(left))}</b><small>${left < 0 ? 'over today' : 'left today'}</small></span>
    <a class="round" href="#/settings" aria-label="Settings">${icon('gear')}</a></header>
  ${S.ex ? `<div class="note"><p>This is <b>example data</b>. It goes away when you add your own.</p><button class="btn small ghost" data-a="clearEx">Clear it now</button></div>` : ''}
  ${need && !S.ex ? `<div class="note"><p><b>Time to back up.</b> It takes a few seconds.</p><a class="btn small" href="#/settings/backup">Back up</a></div>` : ''}
  <a class="card trim" href="#/budget"><small>Today's budget</small><p class="big"><b>${gbp(sp)}</b> of ${gbp0(db)} spent</p>${bar(sp, db)}
    <span class="hk">${hk(sp * rate())} of ${hk(db * rate())}</span>
    <span class="tags"><span class="tag">Week ${gbp0(wk)} / ${gbp0(db * 7)}</span><span class="tag">Month ${gbp0(spentMonth(m))} / ${gbp0(monthBudget())}</span></span></a>
  ${rateCard()}
  <section class="card"><div class="spread"><h2>My list for today</h2><a class="link" href="#/plan">${tt.length ? `${dn} of ${tt.length} done` : 'Open plan'}</a></div>${fresh() ? `<p>${greet()}</p>` : ''}${show.map(taskRow).join('')}${dayAdd()}</section>
  ${shopCard()}
  <h2 class="sec">Food diary</h2>
  ${posts.length ? posts.slice(0, ui.feedN).map(post).join('') : `<div class="card">${empty('bowl', 'No meals yet', 'Tap + then “Meal or drink”.')}</div>`}
  ${posts.length > ui.feedN ? '<button class="btn ghost" data-a="feedMore">Show more</button>' : ''}`;
};
act.feedMore = () => { ui.feedN += 20; render(); };
act.clearEx = () => withUndo('Example data cleared', real);
const post = m => `<button class="card post" data-a="mealOpen" data-id="${m.id}">${ph(m.photo, m.type, 'hero')}<span class="body"><span class="spread"><b class="dish">${esc(m.dish)}</b>${m.amt > 0 ? `<span class="price"><b>${gbp(m.gbp)}</b><small>${hk(txHK(m))}</small></span>` : ''}</span>
  <small>${m.place ? esc(m.place) + ' · ' : ''}${m.home ? 'Home cooked · ' : ''}${nice(m.date)}, ${m.time}</small><span class="tags">${m.rating ? stars(m.rating) : ''}${m.halal ? '<span class="tag halal">Halal</span>' : ''}</span>${m.desc ? `<span class="desc">${esc(m.desc)}</span>` : ''}</span></button>`;

/* ---------- budget overview ---------- */
const T = [['budget', 'Overview'], ['spending', 'Spending'], ['receipts', 'Receipts']];
export const budgetTabs = on => tabs(T, on);
const month = () => ui.month || monthOf(today());
const monthNav = () => { const m = month(), now = monthOf(today()); return `<div class="month"><button class="round" data-a="month" data-v="-1" aria-label="Month before">${icon('back')}</button><b>${fmtMonth(m)}</b><button class="round" data-a="month" data-v="1" aria-label="Next month" ${m >= now ? 'disabled' : ''}>${icon('next')}</button></div>`; };
act.month = b => { const m = addMonth(month(), +b.dataset.v); ui.month = m >= monthOf(today()) ? '' : m; render(); };
const PAL = ['', '#A8B47A', '#C9A85A', '#8FA9C6', '#C2558C', '#72B0AB', '#D08A6C', '#FDC1B4'];
export const subColor = (c, s) => { const i = c.subs.findIndex(x => x.id === s); return i <= 0 ? c.color : [...PAL.slice(1).filter(x => x !== c.color)][(i - 1) % 6]; };
export const incomeNext = () => S.incomes.filter(i => !i.got && isDate(i.date) && i.date >= addDays(today(), -14)).sort((a, b) => a.date.localeCompare(b.date))[0];
views.budget = () => {
  const m = month(), now = m === monthOf(today()), b = monthBudget(), sp = spentMonth(m), left = b - sp, days = monthDays(m) - +today().slice(8) + 1, nx = incomeNext();
  return `${top('Budget')}${budgetTabs('budget')}${monthNav()}
  <section class="card trim"><small>${now ? 'Spent this month' : 'Spent in ' + fmtMonth(m)}</small><p class="big"><b>${gbp(sp)}</b> of ${gbp0(b)}</p>${bar(sp, b)}<span class="hk">${hk(sp * rate())} of ${hk(b * rate())}</span>
  <p>${left < 0 ? `<b class="badc">${gbp(-left)} over budget</b>` : `<b>${gbp(left)} left</b>`}${now ? ` · ${days} day${days > 1 ? 's' : ''} to go${left > 0 ? ` · about £${Math.floor(left / days)} a day` : ''}` : ''}</p>
  <p>Daily limit: <b>${gbp(dayBudget(m))}</b>${S.dayLimit ? ' · set by you' : ' · worked out for you'}</p>${S.total > catTotal() + .5 && catTotal() ? `<p>Left over to save: <b>${gbp0(S.total - catTotal())}</b></p>` : ''}<span class="tags"><button class="btn small ghost" data-a="budgetEdit">${b ? 'Change budget and daily limit' : 'Set my budget'}</button> <button class="btn small ghost" data-a="calcOpen">Work it out for me</button></span></section>
  <section class="card list">${S.cats.map(c => { const v = sum(catTx(c.id, m), t => t.gbp), o = ui.openCat === c.id; return `<div class="cat"><button class="catrow" data-a="openCat" data-v="${c.id}" aria-expanded="${o}">${icon(c.icon)}<span class="grow"><span class="spread"><b>${esc(c.name)}</b><span>${gbp(v)}${c.budget ? ` / ${gbp0(c.budget)}` : ''}</span></span>${bar(v, c.budget || Math.max(b, v), c.color)}${c.fund ? '<small>Own fund · not in your monthly budget</small>' : ''}</span>${icon('down', 'chev')}</button>
    ${o ? `<div class="subs">${c.subs.map(s => `<p class="spread"><span>${esc(s.name)}</span><span>${gbp(sum(catTx(c.id, m).filter(t => subOf(t.cat, t.sub).id === s.id), t => t.gbp))}</span></p>`).join('')}<a class="link" href="#/cat/${c.id}">Open ${esc(c.name)} page ›</a></div>` : ''}</div>`; }).join('')}</section>
  <div class="two"><a class="card" href="#/settings/income">${icon('coin')}<small>Next money in</small>${nx ? `<b>${gbp0(nx.amt)}</b><small>${esc(nx.name)}<br>${nx.rough ? 'around ' : ''}${fmtShort(nx.date)}</small>` : '<b>None set</b><small>Tap to add</small>'}</a>
  <a class="card" href="#/settings/income">${icon('lock')}<small>Emergency pot</small><b>${gbp0(S.pot)}</b><small>Locked · not in your budget</small></a></div>`;
};
act.openCat = b => { ui.openCat = ui.openCat === b.dataset.v ? null : b.dataset.v; render(); };

/* ---------- transactions ---------- */
export const txRow = t => `<button class="tx" data-a="txOpen" data-id="${t.id}">${icon(t.cat === 'food' && t.sub === 'drinks' ? 'cup' : t.cat === 'food' && t.sub === 'groc' ? 'basket' : cat(t.cat).icon)}<span class="grow"><b>${esc(t.name)}</b><small>${esc(label(t))} · ${t.time}</small></span><span class="price"><b>${gbp(t.gbp)}</b><small>${hk(txHK(t))}</small></span></button>`;
export const txList = list => { const by = new Map(); for (const t of [...list].sort(byTime)) { if (!by.has(t.date)) by.set(t.date, []); by.get(t.date).push(t); } return [...by].map(([d, ts]) => `<h3 class="day">${nice(d)} · ${gbp(sum(ts, t => t.gbp))}</h3><section class="card list">${ts.map(txRow).join('')}</section>`).join(''); };
views.spending = () => {
  const m = month(), list = S.tx.filter(t => monthOf(t.date) === m);
  return `${top('Budget')}${budgetTabs('spending')}${monthNav()}<section class="card trim"><h2>Spent per day</h2>${chart(m)}</section>${list.length ? txList(list) : `<div class="card">${empty('coin', 'No spending this month', 'Tap + to add some.')}</div>`}`;
};
const chart = m => {
  const n = monthDays(m), db = dayBudget(m), v = Array.from({length: n}, (_, i) => spentOn(`${m}-${String(i + 1).padStart(2, '0')}`));
  const W = 326, H = 130, L = 2, st = (W - 4) / n, peak = Math.max(...v), max = Math.max(db * 1.3, Math.min(peak, db ? db * 5 : peak), 1), y = x => H - Math.min(x, max) / max * (H - 14), t = today();
  return `<svg class="chart" viewBox="0 0 ${W} 170" data-a="dayPick" data-m="${m}" role="img" aria-label="Spending for each day in ${fmtMonth(m)}. Daily budget ${gbp(db)}.">
   ${v.map((x, i) => { const k = `${m}-${String(i + 1).padStart(2, '0')}`, c = k === t ? 'sapphire' : x > db ? 'coral' : 'olive', h = H - y(x); return (x > 0 ? `<rect x="${(L + i * st + 1).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(st - 2).toFixed(1)}" height="${Math.max(2, h).toFixed(1)}" rx="1.500" fill="var(--${c})"/>` : '') + `<text x="${(L + i * st + st / 2).toFixed(1)}" y="${i % 2 ? 163 : 147}" text-anchor="middle" class="${k === t ? 'now' : ''}">${i + 1}</text>`; }).join('')}
   <path d="M0 ${H}H${W}" stroke="var(--text)" stroke-width="1.500"/>${db ? `<path d="M0 ${y(db)}H${W}" stroke="var(--muted)" stroke-width="1.500" stroke-dasharray="5 4"/>` : ''}</svg>
  <p class="mut" id="daypick" aria-live="polite">Dashed line: your ${gbp(db)} daily limit. Tap a bar to see the amount.</p>
  <div class="legend"><span><i style="background:var(--olive)"></i>Under</span><span><i style="background:var(--coral)"></i>Over</span><span><i style="background:var(--sapphire)"></i>Today</span></div>`;
};
act.dayPick = (s, e) => { const b = s.getBoundingClientRect(), n = monthDays(s.dataset.m), i = Math.min(n, Math.max(1, Math.ceil((e.clientX - b.left) / b.width * n))), k = `${s.dataset.m}-${String(i).padStart(2, '0')}`; $('#daypick').innerHTML = `<b>${fmtDay(k)}: ${gbp(spentOn(k))}</b> (daily limit ${gbp(dayBudget(s.dataset.m))})`; };

export const spendForm = (o = {}) => {
  sheet(o.id ? 'Edit spend' : 'Quick spend', `<form data-f="spend" data-id="${o.id || ''}">${field('What was it?', input('name', o.name || '', 'placeholder="For example: tote bag" enterkeyhint="next"'))}${money(o.amt ?? '', o.cur || 'HKD', 'How much?')}
   ${field('Category', catSelect('cs', o.cat ? `${o.cat}/${o.sub}` : 'misc/other'))}${field('Place (optional)', input('place', o.place || ''))}
   <div class="two">${field('Date', input('date', o.date || today(), 'type="date"'))}${field('Time', input('time', o.time || '', 'type="time"'))}</div>
   <div class="stack"><button class="btn">Save</button>${o.id ? `<button type="button" class="btn ghost" data-a="txAgain" data-id="${o.id}">Add to “Again?”</button><button type="button" class="btn danger" data-a="txDel" data-id="${o.id}">Delete</button>` : ''}</div></form>`);
};
form.spend = (f, v) => {
  const amt = num(v.amt), [c, s] = v.cs.split('/');
  if (!(amt > 0)) return bad(f, 'amt', 'Type how much it was');
  const o = {name: v.name.trim() || subOf(c, s).name, place: v.place.trim(), amt, cur: v.cur, cat: c, sub: s, date: isDate(v.date) ? v.date : today()}; if (v.time) o.time = v.time;
  const t = S.tx.find(t => t.id === f.dataset.id);
  if (t) editTx(t, o); else { real(); addTx(o); }
  closeSheet(); change(); toast(`Saved ${gbp(toGBP(amt, v.cur))}`);
};
act.txOpen = b => { const t = S.tx.find(t => t.id === b.dataset.id); if (!t) return; if (t.receipt) location.hash = '#/receipt/' + t.receipt; else if (t.meal) act.mealEdit({dataset: {id: t.meal}}); else spendForm(t); };
act.txDel = b => { closeSheet(); withUndo('Spend deleted', () => { S.tx = S.tx.filter(t => t.id !== b.dataset.id); }); };
act.txAgain = b => { const t = S.tx.find(t => t.id === b.dataset.id); S.again.push({id: uid(), name: t.name, place: t.place, amt: t.amt, cur: t.cur, cat: t.cat, sub: t.sub}); closeSheet(); change(); toast('Added to “Again?”'); };

/* ---------- category page ---------- */
views.cat = id => {
  const c = S.cats.find(c => c.id === id); if (!c) return views.budget();
  const m = month(), ts = catTx(c.id, m), v = sum(ts, t => t.gbp), parts = c.subs.map(s => ({s, v: sum(ts.filter(t => subOf(t.cat, t.sub).id === s.id), t => t.gbp), c: subColor(c, s.id)}));
  return `${top(c.name, {back: ['budget', 'Budget'], right: icon(c.icon, 'xl')})}${c.fund ? '' : monthNav()}
  <section class="card trim"><small>${c.fund ? 'Spent from this fund' : 'Spent'}</small><p class="big"><b>${gbp(v)}</b> of ${gbp0(c.budget)}</p>${split(parts)}<span class="hk">${hk(v * rate())} of ${hk(c.budget * rate())}</span><p>${v > c.budget ? `<b class="badc">${gbp(v - c.budget)} over</b>` : `<b>${gbp(c.budget - v)} left</b>`}</p></section>
  <section class="card"><h2>Sections</h2>${parts.map(p => `<div class="sect"><p class="spread"><span>${esc(p.s.name)}</span><span><b>${gbp(p.v)}</b> · ${v > 0 ? Math.round(Math.max(0, p.v) / v * 100) : 0}%</span></p>${bar(p.v, Math.max(v, .01), p.c)}</div>`).join('')}
  <button class="btn ghost" data-a="subAdd" data-v="${c.id}">+ Add a section</button></section>
  ${ts.length ? `<h2 class="sec">Recent purchases</h2>${txList([...ts].sort(byTime).slice(0, 40))}` : `<div class="card">${empty(c.icon, 'Nothing here yet')}</div>`}`;
};
