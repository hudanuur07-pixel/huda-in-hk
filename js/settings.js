// First-time setup, settings, backup and help.
import {S, kv, defaults, normalise, setState, esc, uid, num, gbp, gbp0, hk, rate, today, isDate, fmtDate, fmtShort, fmtMonth, save, photos, usedPhotos, real, clearExamples, addExamples, cat, sum, dk, diff, sweepPhotos, monthBudget, catTotal, monthDays, monthOf} from './core.js';
import {icon, CAT_ICONS} from './icons.js';
import {views, act, form, chg, ui, change, render, sheet, closeSheet, toast, withUndo, ask, top, seg, field, input, radios, check, bad, vals, shareFile, go, $, $$, after} from './ui.js';
import {fetchRate} from './money.js';
import {ocrReady, ocrPrepare} from './receipts.js';

const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
const alone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const applyLook = () => {
  const h = document.documentElement, d = S.theme === 'dark' || (S.theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches);
  h.dataset.theme = d ? 'dark' : 'light'; h.dataset.size = S.size;
  $('meta[name=theme-color]').content = d ? '#2A251F' : '#F5F0E8';
  try { localStorage.theme = S.theme; localStorage.size = S.size; } catch { /* fine */ }
};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { applyLook(); });

/* ---------- first-time setup ---------- */
let skipGate = false;
const HOME = `<ol class="steps"><li>Tap the <b>Share</b> button in Safari ${icon('share')} (you may need to tap <b>•••</b> first).</li><li>Scroll down. Tap <b>Add to Home Screen</b>.</li><li>Keep <b>Open as Web App</b> on, if you see it.</li><li>Tap <b>Add</b>. Then open the app from your home screen.</li></ol>`;
// Suggested split: food first, then getting around, then the rest. Whole pounds, and it always adds up to the total.
const SHARE = {food: 45, shopping: 20, transport: 15, bills: 8, misc: 12};
const suggest = tot => {
  const cs = S.cats.filter(c => !c.fund), w = c => SHARE[c.id] || 10, all = cs.reduce((a, c) => a + w(c), 0), o = {};
  for (const c of cs) o[c.id] = {pc: Math.round(w(c) / all * 100), amt: Math.floor(tot * w(c) / all + 1e-6)};
  o.food.amt = Math.round((tot - cs.reduce((a, c) => a + (c.id === 'food' ? 0 : o[c.id].amt), 0)) * 100) / 100;
  return o;
};
const pct = (x, tot) => tot > 0 && x > 0 ? String(Math.round(x / tot * 1000) / 10) : '';
act.useSplit = b => {
  const f = b.closest('form'), tot = typed(vals(f))[0]; if (!(tot > 0)) return bad(f, 'total', 'Type your monthly budget first');
  const g = suggest(tot), less = b.dataset.v === 'less'; if (less) g.food.amt = Math.round(tot * .3);
  if (!f.elements.total.value) f.elements.total.value = tot; // keep the month the same when food goes down
  for (const k in g) f.elements['b_' + k].value = g[k].amt;
  f.elements.total.dispatchEvent(new Event('input', {bubbles: true})); toast(less ? 'Food is now 30%. The rest is yours to save or share out.' : 'Filled in. Change any you like, then save.');
};
const budgets = () => { const tot = monthBudget(), g = suggest(tot); return S.cats.map(c => `<div class="bud split-row">${icon(c.icon)}<span class="grow">${esc(c.name)}<small>${c.fund ? 'In total, on top of your month' : `Suggested ${g[c.id].pc}%`}</small></span><span class="boxes">${c.fund ? '' : `<span class="pound"><input class="pc" name="p_${c.id}" inputmode="decimal" autocomplete="off" value="${pct(c.budget, tot)}" placeholder="0" aria-label="${esc(c.name)} percent of the month">%</span>`}<span class="pound">£<input name="b_${c.id}" inputmode="decimal" autocomplete="off" value="${c.budget || ''}" placeholder="0" aria-label="${esc(c.name)} budget in pounds"></span></span></div>`).join(''); };
const own = (n, t, hint, v, ph) => `<label class="bud"><span class="grow">${t}<small>${hint}</small></span><span class="pound">£<input name="${n}" inputmode="decimal" autocomplete="off" value="${v || ''}" placeholder="${ph}" aria-label="${t} in pounds"></span></label>`;
const auto = (tot, food) => { const d = monthDays(monthOf(today())); return [tot, tot / d, food / d].map(x => x.toFixed(2).replace(/\.00$/, '')); };
const allBudgets = () => { const [t, d, f] = auto(monthBudget(), cat('food').budget); return `<button type="button" class="btn" data-a="calcOpen">${icon('coin')}Work it out for me</button><p class="mut">Or type your own numbers here.</p><section class="card list trim">${own('total', 'Monthly budget', 'Leave empty to add up your categories', S.total, auto(catTotal(), 0)[0])}${own('dayLimit', 'Daily limit', 'Leave empty and I work it out', S.dayLimit, d)}${own('foodDay', 'Daily food limit', 'Leave empty and I work it out', S.foodDay, f)}</section><p class="note stop" id="dnote" aria-live="polite" hidden></p><p class="note" id="bnote" hidden></p><h3>Split by category</h3><p class="mut">Pick a start, then change any % or £.</p><div class="two btns"><button type="button" class="btn ghost" data-a="useSplit">Suggested split</button><button type="button" class="btn ghost" data-a="useSplit" data-v="less">Less on food</button></div><section class="card list">${budgets()}</section>`; };
// A daily limit can't be more than the monthly budget shared across this month's days.
const tooHigh = (tot, d, food, fd) => {
  const m = monthOf(today()), n = monthDays(m), name = fmtMonth(m).split(' ')[0], cap = x => Math.floor(x / n * 100 + 1e-6) / 100;
  const say = (x, c, b, w) => `${gbp(x)} a day${w} is too much. ${gbp0(b)} for ${name} is ${gbp(c)} a day at most.`;
  if (d > 0 && tot > 0 && d > cap(tot)) return ['dayLimit', say(d, cap(tot), tot, '')];
  if (fd > 0 && food > 0 && fd > cap(food)) return ['foodDay', say(fd, cap(food), food, ' for food')];
  if (fd > 0 && !food && tot > 0 && fd > cap(tot)) return ['foodDay', say(fd, cap(tot), tot, ' for food')];
  return null;
};
const typed = v => { const g = k => Math.max(0, num(v[k]) || 0); return [g('total') || sum(S.cats.filter(c => !c.fund), c => g('b_' + c.id)), g('dayLimit'), g('b_food'), g('foodDay')]; };
const overText = (tot, cats) => `Your categories add up to ${pct(cats, tot)}%. That's ${gbp0(cats - tot)} too much. Bring it down to 100%.`;
const limitsOk = (f, v) => {
  const cats = sum(S.cats.filter(c => !c.fund), c => Math.max(0, num(v['b_' + c.id]) || 0)), tot = Math.max(0, num(v.total) || 0);
  if (tot && cats > tot + .05) return bad(f, 'b_food', overText(tot, cats));
  const t = tooHigh(...typed(v)); return t ? bad(f, t[0], t[1]) : true;
};
// keep the grey "worked out" numbers right while she types
document.addEventListener('input', e => {
  const f = e.target.form; if (!f?.elements.dayLimit) return;
  const v = n => Math.max(0, num(f.elements[n]?.value) || 0);
  if (e.target.name.startsWith('p_')) { // she typed a %: work out the pounds
    if (!v('total')) f.elements.total.value = typed(vals(f))[0] || '';
    if (!v('total')) { e.target.value = ''; return bad(f, 'total', 'Type your monthly budget first'); }
    const m = v('total') * v(e.target.name) / 100; f.elements['b_' + e.target.name.slice(2)].value = m ? String(Math.round(m * 100) / 100) : '';
  }
  const cats = sum(S.cats.filter(c => !c.fund), c => v('b_' + c.id)), tot = v('total') || cats, [, d, fd] = auto(tot, v('b_food'));
  f.elements.total.placeholder = auto(cats, 0)[0]; f.elements.dayLimit.placeholder = d; f.elements.foodDay.placeholder = fd;
  for (const c of S.cats) { const p = f.elements['p_' + c.id]; if (p && p !== e.target) p.value = pct(v('b_' + c.id), tot); }
  const dn = $('#dnote', f), high = tooHigh(tot, v('dayLimit'), v('b_food'), v('foodDay')); dn.hidden = !high; dn.textContent = high ? high[1] : '';
  const n = $('#bnote', f), gap = v('total') ? v('total') - cats : 0; n.hidden = Math.abs(gap) < .01; n.classList.toggle('stop', gap < 0); n.textContent = gap > 0 ? `${gbp0(gap)} (${pct(gap, tot)}%) left over. Save it, or add it to a category.` : overText(tot, cats);
});
/* ---------- "Work it out for me": trips and savings come out first, the rest is shared over the days ---------- */
const MONTH = 365.25 / 12;
const calc = v => {
  const g = k => Math.max(0, num(v[k]) || 0), start = S.arrive > today() ? S.arrive : today(), end = isDate(v.end) ? v.end : S.end, days = diff(start, end) + 1;
  if (!(g('have') > 0)) return {wait: 'Type how much money you have.'};
  if (days < 1) return {wait: 'Pick an end date in the future.'};
  const each = v.per === 'month', months = days / MONTH, trips = g('trips'), pot = each ? 0 : g('pot');
  const rest = each ? g('have') - trips / months : g('have') - trips - pot;
  if (rest <= 0) return {wait: `That's not enough. Trips${pot ? ' and safe money' : ''} come to more than you have. Make one of them smaller.`};
  const month = Math.floor((each ? rest : rest / days * MONTH) + 1e-6); if (month < 5) return {wait: 'That leaves less than £5 a month. Check your numbers.'};
  const split = suggest(month); if (v.food === 'less') split.food.amt = Math.round(month * .3);
  const spare = Math.round((month - Object.values(split).reduce((a, x) => a + x.amt, 0)) * 100) / 100;
  return {each, month, day: month / MONTH, days, start, end, trips, pot, split, spare, have: g('have'), tripsEach: trips / months, rest};
};
const calcOut = v => {
  const c = calc(v); if (c.wait) return `<p class="mut">${c.wait}</p>`;
  const how = c.each ? `${gbp0(c.have)} a month${c.trips ? ` − ${gbp(c.tripsEach)} a month for trips` : ''}` : `${gbp0(c.have)}${c.trips ? ` − ${gbp0(c.trips)} trips` : ''}${c.pot ? ` − ${gbp0(c.pot)} kept safe` : ''} = ${gbp0(c.rest)}, shared over ${c.days} days`;
  return `<small>You can spend</small><p class="big"><b>${gbp0(c.month)}</b> a month · about ${gbp(c.day)} a day</p><small>${how}</small><div class="list">${S.cats.filter(x => !x.fund).map(x => `<p class="spread calc-row"><span>${esc(x.name)}</span><b>${gbp0(c.split[x.id].amt)}</b></p>`).join('')}${c.spare > 0 ? `<p class="spread calc-row"><span class="good">Left over to save</span><b class="good">${gbp0(c.spare)}</b></p>` : ''}${c.trips ? `<p class="spread calc-row"><span>Trips, in total</span><b>${gbp0(c.trips)}</b></p>` : ''}</div>`;
};
act.calcOpen = b => {
  const f = b.closest('form'), t = f && f.elements.b_trips ? vals(f) : {}, trips = num(t.b_trips) || (t.b_trips === undefined ? cat('trips').budget : 0), soon = S.arrive > today(), inc = soon ? sum(S.incomes, i => i.amt) : 0, typedMonth = num(t.total) || 0, month = !inc && typedMonth > 0;
  sheet('Work it out for me', `<form data-f="calc">${radios('per', [['all', 'For the whole trip'], ['month', 'Each month']], month ? 'month' : 'all', 'The money I have is')}
  ${field('How much? (£)', input('have', month ? typedMonth : inc || '', 'inputmode="decimal" placeholder="0"'), inc ? 'I added up your money coming in. Change it if you like.' : soon ? 'Add up everything you will have.' : 'What you have now, plus money still to come.')}
  ${field('Trip money, in total (£)', input('trips', trips || '', 'inputmode="decimal" placeholder="0"'), 'I take this out first.')}<div id="potbox">${field('Keep safe for emergencies (£)', input('pot', S.pot || '', 'inputmode="decimal" placeholder="0"'), 'I take this out too.')}</div>
  ${field('Make it last until', input('end', S.end, 'type="date"'))}${radios('food', [['normal', 'Normal (45%)'], ['less', 'Less (30%)']], 'normal', 'Money for food')}
  <section class="card trim" id="calcout" aria-live="polite"></section><div class="stack"><button class="btn">Use these numbers</button></div></form>`);
  calcShow();
};
const calcShow = () => { const f = $('form[data-f=calc]'); if (!f) return; const v = vals(f); $('#potbox').hidden = v.per === 'month'; $('#calcout').innerHTML = calcOut(v); };
document.addEventListener('input', e => { if (e.target.form?.dataset.f === 'calc') calcShow(); });
form.calc = (f, v) => {
  const c = calc(v); if (c.wait) return bad(f, 'have', c.wait);
  closeSheet();
  withUndo(`Done. ${gbp0(c.month)} a month`, () => { S.total = c.month; S.dayLimit = S.foodDay = 0; S.end = c.end; if (!c.each) S.pot = c.pot; for (const x of S.cats) x.budget = x.fund ? c.trips : c.split[x.id].amt; });
};
act.budgetEdit = () => sheet('My budget', `<form data-f="budgets">${allBudgets()}<div class="stack"><button class="btn">Save</button></div></form>`);
const incRow = i => `<button type="button" class="tx" data-a="incEdit" data-id="${i.id}">${icon('coin')}<span class="grow"><b>${esc(i.name)}</b><small>${i.got ? 'Arrived' : i.date ? `${i.rough ? 'Around ' : ''}${fmtDate(i.date)}` : 'Date not known yet'}</small></span><b>${gbp0(i.amt)}</b></button>`;
const incomes = () => `${S.incomes.length ? `<div class="list">${[...S.incomes].sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).map(incRow).join('')}</div>` : '<p class="mut">Nothing added yet.</p>'}<button type="button" class="btn ghost" data-a="incNew">+ Add money coming in</button>`;
views.setup = () => {
  if (ios && !alone() && !skipGate) return `<div class="setup">${icon('cup', 'xxl')}<h1>First, add me to your home screen</h1><p>Do this <b>before</b> you set up. Safari and the home-screen app keep separate data, so start in the app.</p><section class="card trim">${HOME}</section><button class="link" data-a="skipGate">Use it in Safari anyway</button></div>`;
  const s = S.step, foot = (n = 'Next') => `<div class="two">${s > 1 ? '<button type="button" class="btn ghost" data-a="stepBack">Back</button>' : ''}<button class="btn">${n}</button></div>`;
  const head = `<p class="mut">Step ${s} of 5</p><div class="dots" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>`;
  const b = {
    1: () => `${icon('cup', 'xxl')}<h1>Welcome</h1><p>A calm place for your money and your meals in Hong Kong. Everything stays on this phone.</p><form data-f="su1">${field('Your name', input('name', S.name))}${foot()}</form><label class="btn ghost scan">I have a starter or backup file<input type="file" accept=".json,application/json" class="sr" data-c="restore"></label>`,
    2: () => `<h1>Your budgets</h1><p>How much each month? You can change these any time.</p><form data-f="su2">${allBudgets()}${foot()}</form>`,
    3: () => `<h1>Money coming in</h1><form data-f="su3">${incomes()}<div class="f"><label class="bud">${icon('lock')}<span class="grow">Emergency pot<small>Locked away. Not in your budget.</small></span><span class="pound">£<input name="pot" inputmode="decimal" autocomplete="off" value="${S.pot || ''}" placeholder="0"></span></label></div>${foot()}</form>`,
    4: () => `<h1>Dates and rate</h1><form data-f="su4"><div class="two">${field('You arrive', input('arrive', S.arrive, 'type="date"'))}${field('You leave', input('end', S.end, 'type="date"'))}</div>${rateBits()}${foot()}</form>`,
    5: () => `<h1>Nearly done</h1>${alone() ? `<section class="card"><p class="good"><b>You're in the home-screen app. Perfect.</b></p></section>` : `<section class="card"><h2>Add to your home screen</h2>${HOME}</section>`}<section class="card"><h2>Backups</h2><p>Your data is only on this phone. Once a week the app will remind you to save a copy to iCloud Drive.</p></section><form data-f="su5">${check('ex', 'Show me example data to start with', !S.tx.length)}${foot('Start')}</form>`
  };
  return `<div class="setup">${head}${b[s]()}</div>`;
};
act.skipGate = () => { skipGate = true; render(); };
const step = n => { S.step = n; save(); render(true); };
act.stepBack = () => step(S.step - 1);
form.su1 = (f, v) => { S.name = v.name.trim() || 'there'; step(2); };
const saveBudgets = v => { for (const k of ['total', 'dayLimit', 'foodDay']) if (v[k] !== undefined) S[k] = Math.max(0, num(v[k]) || 0); S.cats.forEach(c => { if (v['b_' + c.id] !== undefined) c.budget = Math.max(0, num(v['b_' + c.id]) || 0); }); };
form.su2 = (f, v) => { if (!limitsOk(f, v)) return; saveBudgets(v); step(3); };
form.su3 = (f, v) => { S.pot = Math.max(0, num(v.pot) || 0); step(4); };
form.su4 = (f, v) => { if (!saveDates(f, v)) return; if (!saveRate(f, v)) return; step(5); };
form.su5 = (f, v) => { S.setup = true; S.firstUse = S.firstUse || Date.now(); if (v.ex && !S.tx.length) addExamples(); history.replaceState(null, '', '#/feed'); change(); scrollTo(0, 0); fetchRate(); navigator.storage?.persist?.().catch(() => {}); };
const saveDates = (f, v) => { if (!isDate(v.arrive)) return bad(f, 'arrive', 'Pick your arrival date'); S.arrive = v.arrive; if (isDate(v.end)) S.end = v.end; return true; };
const rateBits = () => `${radios('mode', [['live', 'Live rate'], ['fixed', 'My own rate']], S.rate.mode, 'Exchange rate')}${field('My own rate: £1 = HK$', input('fixed', S.rate.fixed, 'inputmode="decimal"'), 'Only used if you pick “My own rate”.')}`;
const saveRate = (f, v) => { const n = num(v.fixed); if (v.mode === 'fixed' && !(n > 1 && n < 100)) return bad(f, 'fixed', 'Type a rate like 10.42'); S.rate.mode = v.mode; if (n > 1 && n < 100) S.rate.fixed = n; return true; };

/* ---------- settings ---------- */
const link = (h, t, s, i) => `<a class="tx" href="#/settings/${h}">${icon(i)}<span class="grow"><b>${t}</b><small>${s}</small></span>${icon('next', 'chev')}</a>`;
const ago = t => { if (!t) return 'never'; const d = Math.floor((Date.now() - t) / 864e5); return d < 1 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
const BK = ['settings', 'Settings'];
const pages = {
  look: () => `${top('Appearance', {back: BK})}<section class="card"><h2>Colours</h2>${seg('theme', [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']], S.theme)}<h2>Text size</h2>${seg('size', [['0', 'A'], ['1', 'A+'], ['2', 'A++']], String(S.size))}<p>This is how your text looks.</p></section>`,
  you: () => `${top('You and your trip', {back: BK})}<form class="card" data-f="you">${field('Your name', input('name', S.name))}<div class="two">${field('You arrive', input('arrive', S.arrive, 'type="date"'))}${field('You leave', input('end', S.end, 'type="date"'))}</div>${rateBits()}<button class="btn">Save</button></form>`,
  cats: () => `${top('Budgets', {back: BK})}<form data-f="budgets">${allBudgets()}<p class="mut">Trips have their own fund. You can change that amount too.</p><button class="btn">Save budgets</button></form><h2 class="sec">Categories</h2><section class="card list">${S.cats.map(c => `<button class="tx" data-a="catEdit" data-id="${c.id}">${icon(c.icon)}<span class="grow"><b>${esc(c.name)}</b><small>${c.subs.map(s => esc(s.name)).join(', ')}</small></span><i class="sw" style="background:${c.color}"></i></button>`).join('')}</section><button class="btn ghost" data-a="catNew">+ Add a category</button>`,
  income: () => `${top('Money coming in', {back: BK})}<section class="card">${incomes()}</section><form class="card" data-f="pot">${field('Emergency pot (£)', input('pot', S.pot, 'inputmode="decimal"'), 'Locked away. It is never counted in your budget.')}<button class="btn">Save pot</button></form>`,
  routines: () => `${top('Routines', {back: BK})}${'<p class="mut">These repeat every day. For a new list each morning, use “My list for today” in Plan.</p>'}${listEd('routines.am', 'Every morning')}${listEd('routines.pm', 'Every evening')}`,
  subjects: () => `${top('Subjects', {back: BK})}${listEd('subjects', 'Focus timer subjects')}`,
  again: () => `${top('“Again?” items', {back: BK})}<section class="card"><p class="mut">One-tap repeats in the + menu.</p>${S.again.length ? `<div class="list">${S.again.map(a => `<button class="tx" data-a="againEdit" data-id="${a.id}">${icon(cat(a.cat).icon)}<span class="grow"><b>${esc(a.name)}</b><small>${esc(a.place || cat(a.cat).name)}</small></span><b>${a.cur === 'GBP' ? gbp(a.amt) : 'HK$' + a.amt}</b></button>`).join('')}</div>` : ''}<button class="btn ghost" data-a="againEdit">+ Add an item</button><label class="tick"><input type="checkbox" data-c="againAuto" ${S.againAuto ? 'checked' : ''}><span class="bx">${icon('check')}</span><span>Also suggest things I buy often</span></label></section>`,
  links: () => `${top('iPhone links', {back: BK})}<section class="card"><h2>Apple Pay logging</h2><p>${S.lastPay ? `<b class="good">Working.</b> Last added ${fmtDate(S.lastPay)}.` : 'Not used yet.'}</p><a class="btn ghost" href="#/pay">Add Apple Pay spends</a><a class="link" href="#/help/pay">How to set it up ›</a></section><section class="card"><h2>9pm reminder</h2><label class="tick"><input type="checkbox" data-c="remind" ${S.reminderOn ? 'checked' : ''}><span class="bx">${icon('check')}</span><span>I have set this up</span></label><a class="link" href="#/help/remind">How to set it up ›</a></section>`,
  reader: () => { setTimeout(async () => { const e = $('#rdr'); if (e) e.innerHTML = await ocrReady() ? '<b class="good">Ready. Works with no internet.</b>' : '<b>Not saved on this phone yet.</b>'; }); return `${top('Receipt reader', {back: BK})}<section class="card"><p id="rdr">Checking…</p><p>The reader is about 9 MB. Save it once on Wi-Fi and it works in airplane mode.</p><button class="btn" data-a="ocrGet">Save it to my phone</button></section><section class="card"><h2>Language</h2>${seg('ocrLang', [['both', 'English + Chinese'], ['eng', 'English only']], S.ocrLang)}<p class="mut">English only is faster.</p></section>`; },
  backup: () => `${top('Backup', {back: BK})}<section class="card trim"><p>Last backup: <b>${ago(S.lastBackup)}</b></p><p>One file with everything, including photos.</p><button class="btn" data-a="backup">Make a backup</button></section><section class="card"><h2>Restore</h2><p>This replaces what is in the app now.</p><label class="btn ghost scan">Choose a backup file<input type="file" accept=".json,application/json" class="sr" data-c="restore"></label></section><section class="card"><h2>Start again</h2>${S.ex ? '<button class="btn ghost" data-a="clearEx">Clear example data</button>' : S.tx.length ? '' : '<button class="btn ghost" data-a="exAdd">Show example data</button>'}<button class="btn danger" data-a="wipe">Delete everything</button></section>`
};
views.settings = p => p && Object.hasOwn(pages, p) ? pages[p]() : `${top('Settings', {back: ['feed', 'Feed']})}<section class="card list">${link('look', 'Appearance', `${{light: 'Light', dark: 'Dark', auto: 'Auto'}[S.theme]} · Text ${['A', 'A+', 'A++'][S.size]}`, 'gear')}${link('you', 'You and your trip', 'Name, dates, exchange rate', 'plane')}</section>
 <section class="card list">${link('cats', 'Budgets and categories', `${gbp0(monthBudget())} a month`, 'coin')}${link('income', 'Money coming in', `${S.incomes.filter(i => !i.got).length} to come · pot ${gbp0(S.pot)}`, 'lock')}${link('again', '“Again?” items', 'One-tap repeats', 'cup')}</section>
 <section class="card list">${link('routines', 'Routines', 'Morning and evening', 'task')}${link('subjects', 'Focus subjects', S.subjects.length + ' subjects', 'timer')}</section>
 <section class="card list">${link('links', 'iPhone links', `Apple Pay ${S.lastPay ? 'on' : 'not used yet'} · Reminder ${S.reminderOn ? 'on' : 'off'}`, 'phone')}${link('reader', 'Receipt reader', 'Works offline once saved', 'receipt')}${link('backup', 'Backup and restore', `Last backup: ${ago(S.lastBackup)}`, 'box')}</section>
 <section class="card list"><a class="tx" href="#/help">${icon('feed')}<span class="grow"><b>Help</b><small>How everything works</small></span>${icon('next', 'chev')}</a></section><p class="mut center">Version 1 · Your data stays on this phone</p>`;
act.theme = b => { S.theme = b.dataset.v; applyLook(); change(); };
act.size = b => { S.size = +b.dataset.v; applyLook(); change(); };
act.ocrLang = b => { S.ocrLang = b.dataset.v; change(); };
act.ocrGet = async b => { b.disabled = true; b.textContent = 'Saving…'; try { await ocrPrepare(); toast('Saved. Receipts work offline now.'); } catch { toast('Could not download. Check your internet.'); } render(); };
form.you = (f, v) => { if (!saveDates(f, v) || !saveRate(f, v)) return; S.name = v.name.trim(); change(); toast('Saved'); fetchRate(); };
form.budgets = (f, v) => { if (!limitsOk(f, v)) return; saveBudgets(v); if ($('.sheet')) closeSheet(); change(); toast('Budget saved'); };
form.pot = (f, v) => { S.pot = Math.max(0, num(v.pot) || 0); change(); toast('Saved'); };
chg.againAuto = e => { S.againAuto = e.checked; save(); }; chg.remind = e => { S.reminderOn = e.checked; save(); };

/* simple editable lists */
const listOf = p => p.split('.').reduce((o, k) => o[k], S);
const listEd = (p, t) => `<section class="card"><h2>${t}</h2>${listOf(p).map((x, i) => `<div class="gro"><span class="grow">${esc(x.t)}</span>${i ? `<button class="round plain" data-a="leUp" data-p="${p}" data-id="${x.id}" aria-label="Move ${esc(x.t)} up">${icon('down', 'flip')}</button>` : ''}<button class="btn small ghost" data-a="leEdit" data-p="${p}" data-id="${x.id}">Edit</button></div>`).join('') || '<p class="mut">Nothing here yet.</p>'}<button class="btn ghost" data-a="leEdit" data-p="${p}">+ Add</button></section>`;
act.leEdit = b => { const {p, id} = b.dataset, x = listOf(p).find(x => x.id === id); sheet(x ? 'Edit' : 'Add', `<form data-f="le" data-p="${p}" data-id="${id || ''}">${field('Name', input('t', x?.t || ''))}<div class="stack"><button class="btn">Save</button>${x ? `<button type="button" class="btn danger" data-a="leDel" data-p="${p}" data-id="${id}">Delete</button>` : ''}</div></form>`); };
form.le = (f, v) => { if (!v.t.trim()) return bad(f, 't', 'Type a name'); const l = listOf(f.dataset.p), x = l.find(x => x.id === f.dataset.id); if (x) { if (f.dataset.p === 'subjects' && S.timer.subject === x.t) S.timer.subject = v.t.trim(); x.t = v.t.trim(); } else l.push({id: uid(), t: v.t.trim()}); closeSheet(); change(); };
act.leDel = b => { closeSheet(); withUndo('Deleted', () => { const l = listOf(b.dataset.p), x = l.splice(l.findIndex(x => x.id === b.dataset.id), 1)[0]; if (b.dataset.p === 'subjects' && S.timer.subject === x.t) S.timer.subject = S.subjects[0]?.t || ''; }); };
act.leUp = b => { const l = listOf(b.dataset.p), i = l.findIndex(x => x.id === b.dataset.id); if (i > 0) { [l[i - 1], l[i]] = [l[i], l[i - 1]]; change(); } };

/* "Again?" items */
act.againEdit = b => { const a = S.again.find(x => x.id === b.dataset.id) || {}; sheet(a.id ? 'Edit item' : 'Add an “Again?” item', `<form data-f="againF" data-id="${a.id || ''}">${field('Name', input('name', a.name || '', 'placeholder="Iced matcha"'))}${MONEY(a.amt || '', a.cur || 'HKD')}${field('Category', SEL('cs', a.cat ? `${a.cat}/${a.sub}` : 'food/drinks'))}${field('Place (optional)', input('place', a.place || ''))}<div class="stack"><button class="btn">Save</button>${a.id ? `<button type="button" class="btn danger" data-a="againDel" data-id="${a.id}">Delete</button>` : ''}</div></form>`); };
form.againF = (f, v) => { const amt = num(v.amt); if (!v.name.trim()) return bad(f, 'name', 'Type a name'); if (!(amt > 0)) return bad(f, 'amt', 'Type the price'); const [c, s] = v.cs.split('/'), o = {name: v.name.trim(), place: v.place.trim(), amt, cur: v.cur, cat: c, sub: s}, a = S.again.find(x => x.id === f.dataset.id); if (a) Object.assign(a, o); else S.again.push({id: uid(), ...o}); closeSheet(); change(); };
act.againDel = b => { closeSheet(); withUndo('Deleted', () => { S.again = S.again.filter(x => x.id !== b.dataset.id); }); };
import {money as MONEY, catSelect as SEL} from './ui.js';

/* money coming in */
const incForm = (i = {}) => sheet(i.id ? 'Edit money coming in' : 'Money coming in', `<form data-f="inc" data-id="${i.id || ''}">${field('What is it?', input('name', i.name || '', 'placeholder="For example: student finance"'))}${field('How much? (£)', input('n', i.amt || '', 'inputmode="decimal"'))}${field('Date', input('date', i.date || '', 'type="date"'), 'Leave empty if you don\'t know yet.')}${check('rough', 'The date is a guess', i.rough)}${check('got', 'It has arrived', i.got)}<div class="stack"><button class="btn">Save</button>${i.id ? `<button type="button" class="btn danger" data-a="incDel" data-id="${i.id}">Delete</button>` : ''}</div></form>`);
act.incNew = () => incForm(); act.incEdit = b => incForm(S.incomes.find(i => i.id === b.dataset.id));
const keepPot = () => { const p = $('.setup [name=pot]'); if (p) S.pot = Math.max(0, num(p.value) || 0); };
form.inc = (f, v) => { const n = num(v.n); if (!v.name.trim()) return bad(f, 'name', 'Type a name'); if (!(n > 0)) return bad(f, 'n', 'Type how much'); keepPot(); const o = {name: v.name.trim(), amt: n, date: isDate(v.date) ? v.date : '', rough: !!v.rough, got: !!v.got}, i = S.incomes.find(i => i.id === f.dataset.id); if (i) Object.assign(i, o); else S.incomes.push({id: uid(), ...o}); closeSheet(); change(); };
act.incDel = b => { keepPot(); closeSheet(); withUndo('Deleted', () => { S.incomes = S.incomes.filter(i => i.id !== b.dataset.id); }); };

/* categories */
const COLS = ['#D08A6C', '#C2558C', '#8FA9C6', '#C9A85A', '#A8B47A', '#72B0AB', '#E0563F', '#7E7436', '#FDC1B4', '#9A86C0'];
const LOCK = {food: ['eat', 'drinks', 'groc']}; // the Food pages need these three
const FIXED = ['food', 'misc', 'trips'];
act.catEdit = b => {
  const c = S.cats.find(c => c.id === b.dataset.id) || {};
  sheet(c.id ? 'Edit category' : 'Add a category', `<form data-f="cat" data-id="${c.id || ''}">${field('Name', input('name', c.name || ''))}${c.id ? '' : field('Monthly budget (£)', input('budget', '', 'inputmode="decimal"'))}
  <fieldset class="f"><legend>Colour</legend><div class="sws">${[...new Set([...COLS, c.color].filter(Boolean))].map((x, i) => `<label><input type="radio" name="color" value="${x}" ${x === (c.color || COLS[7]) ? 'checked' : ''} aria-label="Colour ${i + 1}"><i style="background:${x}"></i></label>`).join('')}<label class="mix"><input type="color" name="mix" value="${c.color || COLS[7]}" data-c="mix" aria-label="Pick any colour"></label></div></fieldset>
  <fieldset class="f"><legend>Icon</legend><div class="sws ics">${CAT_ICONS.map(x => `<label><input type="radio" name="icon" value="${x}" ${x === (c.icon || 'box') ? 'checked' : ''} aria-label="${x}"><i>${icon(x)}</i></label>`).join('')}</div></fieldset>
  <div class="stack"><button class="btn">Save</button></div></form>${c.id ? `<h3>Sections</h3><div class="list">${c.subs.map(s => `<div class="gro"><span class="grow">${esc(s.name)}</span><button class="btn small ghost" data-a="subEdit" data-c-id="${c.id}" data-id="${s.id}">Edit</button></div>`).join('')}</div><div class="stack"><button class="btn ghost" data-a="subAdd" data-v="${c.id}">+ Add a section</button>${FIXED.includes(c.id) ? '' : `<button class="btn danger" data-a="catDel" data-id="${c.id}">Delete category</button>`}</div>` : ''}`);
};
act.catNew = () => act.catEdit({dataset: {}});
chg.mix = e => { const f = e.form; let r = $('input[name=color][data-mix]', f); if (!r) { r = document.createElement('input'); r.type = 'radio'; r.name = 'color'; r.dataset.mix = '1'; r.className = 'sr'; e.parentNode.append(r); } r.value = e.value; r.checked = true; };
form.cat = (f, v) => { if (!v.name.trim()) return bad(f, 'name', 'Type a name'); const color = /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : COLS[7], c = S.cats.find(c => c.id === f.dataset.id); if (c) Object.assign(c, {name: v.name.trim(), color, icon: v.icon}); else S.cats.push({id: uid(), name: v.name.trim(), color, icon: v.icon || 'box', budget: Math.max(0, num(v.budget) || 0), subs: [{id: uid(), name: 'General'}]}); closeSheet(); change(); toast('Saved'); };
const every = fn => { S.tx.forEach(fn); S.again.forEach(fn); S.receipts.forEach(r => r.items.forEach(fn)); };
act.catDel = b => { const c = cat(b.dataset.id), n = S.tx.filter(t => t.cat === c.id).length, m = cat('misc'); ask(`Delete ${c.name}?`, n ? `${n} spend${n > 1 ? 's' : ''} will move to ${esc(m.name)}.` : 'It has no spending in it.', 'Delete category', () => withUndo('Category deleted', () => { const o = (m.subs.find(s => s.id === 'other') || m.subs[0]).id; every(t => { if (t.cat === c.id) { t.cat = 'misc'; t.sub = o; } }); S.cats = S.cats.filter(x => x.id !== c.id); })); };
const subForm = (c, s) => sheet(s ? 'Edit section' : `Add a section to ${c.name}`, `<form data-f="sub" data-cid="${c.id}" data-id="${s?.id || ''}">${field('Name', input('name', s?.name || '', c.fund ? 'placeholder="For example: Japan"' : ''))}<div class="stack"><button class="btn">Save</button>${s && c.subs.length > 1 && !LOCK[c.id]?.includes(s.id) ? `<button type="button" class="btn danger" data-a="subDel" data-cid="${c.id}" data-id="${s.id}">Delete section</button>` : ''}</div></form>`);
act.subAdd = b => subForm(cat(b.dataset.v)); act.subEdit = b => { const c = cat(b.dataset.cId); subForm(c, c.subs.find(s => s.id === b.dataset.id)); };
form.sub = (f, v) => { if (!v.name.trim()) return bad(f, 'name', 'Type a name'); const c = cat(f.dataset.cid), s = c.subs.find(s => s.id === f.dataset.id); if (s) s.name = v.name.trim(); else c.subs.push({id: uid(), name: v.name.trim()}); closeSheet(); change(); toast('Saved'); };
act.subDel = b => { const c = cat(b.dataset.cid), s = c.subs.find(s => s.id === b.dataset.id), o = c.subs.find(x => x.id !== s.id), n = S.tx.filter(t => t.cat === c.id && t.sub === s.id).length; ask(`Delete ${s.name}?`, n ? `${n} spend${n > 1 ? 's' : ''} will move to ${esc(o.name)}.` : 'It has no spending in it.', 'Delete section', () => withUndo('Section deleted', () => { every(t => { if (t.cat === c.id && t.sub === s.id) t.sub = o.id; }); c.subs = c.subs.filter(x => x.id !== s.id); })); };

/* ---------- backup and restore ---------- */
let file = null;
act.backup = async b => {
  b.disabled = true; b.textContent = 'Getting it ready…';
  try {
    const parts = [`{"app":"huda-in-hk","kind":"backup","made":"${new Date().toISOString()}","state":${JSON.stringify(S)},"photos":{`]; let n = 0;
    for (const k of usedPhotos()) { const d = await photos.get(k); if (d) parts.push(`${n++ ? ',' : ''}${JSON.stringify(k)}:${JSON.stringify(d)}`); }
    parts.push('}}'); file = new Blob(parts, {type: 'application/json'});
    sheet('Your backup is ready', `<p>${(file.size / 1048576).toFixed(1)} MB, with ${n} photo${n === 1 ? '' : 's'}.</p><ol class="steps"><li>Tap <b>Save my backup</b>.</li><li>Choose <b>Save to Files</b>.</li><li>Pick <b>iCloud Drive</b>, then tap <b>Save</b>.</li></ol><div class="stack"><button class="btn" data-a="backupSave">${icon('share')}Save my backup</button></div>`);
  } catch (e) { console.warn(e); toast('Backup did not work. Close the app and try again.'); }
  render();
};
act.backupSave = async () => { const r = await shareFile(file, `huda-backup-${today()}.json`, 'application/json'); if (r === 'cancelled') return toast('Not saved yet. Tap the button to try again.'); S.lastBackup = Date.now(); closeSheet(); change(); toast('Backup saved'); };
chg.restore = async el => {
  const f = el.files[0]; el.value = ''; if (!f) return; let j;
  try { j = JSON.parse(await f.text()); if (j.app !== 'huda-in-hk' || !(j.kind === 'starter' ? j.data : j.state && Array.isArray(j.state.tx))) throw 0; } catch { return toast('That is not a Huda in HK file.'); }
  if (j.kind === 'starter') {
    for (const [k, b] of Object.entries(j.data.budgets || {})) { const c = S.cats.find(c => c.id === k); if (c) c.budget = +b || 0; }
    for (const k of ['name', 'arrive', 'end', 'pot']) if (j.data[k] !== undefined) S[k] = j.data[k];
    if (Array.isArray(j.data.incomes)) S.incomes = j.data.incomes.map(i => ({id: uid(), ...i}));
    setState(S); change(); return toast('Your starting numbers are in. Tap Next to check them.');
  }
  const yes = async () => {
    try {
      const old = S; // photos first: if this fails, nothing has been replaced
      for (const [k, d] of Object.entries(j.photos || {})) if (/^[\w-]{1,64}$/.test(k) && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d)) await photos.set(k, d);
      setState(j.state); $('#toast').innerHTML = ''; S.lastBackup = S.lastBackup || Date.parse(j.made) || 0; await save(); if (old !== S) await sweepPhotos();
      applyLook(); location.hash = '#/feed'; render(true); toast('Restored');
    } catch (e) { console.warn(e); toast('Restore did not finish. Try again.'); }
  };
  const n = j.state.tx.length; if (!S.setup) return yes();
  ask('Restore this backup?', `Made ${j.made ? fmtDate(dk(new Date(j.made))) : 'earlier'}, with ${n} spend${n === 1 ? '' : 's'}. It replaces everything in the app now.`, 'Restore', yes);
};
act.exAdd = () => { addExamples(); change(); go('feed'); };
act.wipe = () => ask('Delete everything?', 'All spending, meals, photos and settings will go. This cannot be undone. Make a backup first if you might want it.', 'Delete everything', async () => { setState(defaults()); $('#toast').className = ''; await photos.clear(); await save(); await kv.set('safe', null); await kv.set('damaged', null); applyLook(); location.hash = '#/feed'; render(true); });

/* ---------- help ---------- */
const url = () => location.origin + location.pathname.replace(/index\.html$/, '');
const H = [
  ['start', 'Start here', () => `<p>Tap <b>+</b> to add anything. The four tabs at the bottom show everything else.</p><p>Tap almost anything to edit or delete it. If you delete by mistake, tap <b>Undo</b>.</p>`],
  ['add', 'Adding things quickly', () => `<p>Tap <b>+</b>, then <b>Just say it</b>. If it doesn't listen, tap the mic on your iPhone keyboard and speak.</p><ul><li>“matcha 38 dollars”</li><li>“lunch 52 HKD Islam Food”</li><li>“ran out of rice”</li><li>“add eggs to list”</li><li>“remind me to email my tutor”</li></ul><p>“Dollars” means Hong Kong dollars. Say “pounds” for £.</p><p><b>Again?</b> repeats a common buy in one tap.</p>`],
  ['budget', 'How the budget works', () => `<ul><li><b>Change it any time:</b> Budget › Change budget and daily limit. Type your own monthly budget, daily limit and daily food limit. The daily limits can't add up to more than the month.</li><li><b>Work it out for me</b> does the maths. Type what you have. It takes out trips and emergency money first, then shares the rest over your days and categories.</li><li><b>Splitting your month:</b> tap <b>Suggested split</b> (45% food) or <b>Less on food</b> (30% food). Then change any % or £. Each one updates the other. The total can't go over 100%.</li><li>If you leave the daily limit empty, the app shares your monthly budget across the days of the month.</li><li><b>About £X a day</b> is what is left, shared across the days left.</li><li><b>Trips</b> has its own fund. Trip spending does not touch your monthly budget.</li><li>The <b>emergency pot</b> is never counted.</li><li>Each spend keeps the exchange rate from the day you added it.</li></ul><p>Change budgets in Settings › Budgets and categories.</p>`],
  ['food', 'Food and groceries', () => `<p>Each meal you add shows on your Feed and in Food. Home cooked prices don't count in the budget, because your groceries already do.</p><p>Tap <b>Shopping</b> at the bottom of the screen. Your list is on the Feed too. Type things with commas between them, then tick them in the shop.</p><p>In Shopping › At home, tap <b>Ran out</b> and the item moves to your shopping list. Tap an item at home to set how long it lasts.</p>`],
  ['receipts', 'Scanning receipts', () => `<ol><li>Lay it flat in good light. Fill the photo with the receipt.</li><li>Tap <b>+</b>, then <b>Receipt</b>.</li><li>Check every item. The reader makes mistakes, mostly with Chinese and faded ink.</li><li>Pick a section for each item, then save.</li></ol><p>If you already logged the same amount with Apple Pay, the app offers to replace it, so it isn't counted twice.</p><p>To use it with no internet, save the reader first: Settings › Receipt reader.</p>`],
  ['plan', 'Plan and focus', () => `<p><b>My list for today</b> is yours to write each morning, on the Feed or in Plan. Ticked tasks are gone the next day. Tasks you didn't finish stay, so nothing is forgotten.</p><p>Want something every day? Add it in Settings › Routines. Routines reset each day. Deadlines turn orange a week before and red 2 days before.</p><p>The focus timer stays right if you leave the app. It can't ring while the app is closed, so set an iPhone timer too if you need a sound.</p>`],
  ['pay', 'Apple Pay', () => `<h3>One spend: 3 taps</h3><ol><li>Tap <b>+</b>, then <b>Apple Pay</b>.</li><li>Type the amount.</li><li>Tap what it was. Done.</li></ol><h3>Lots of spends: one screenshot</h3><ol><li>Open the <b>Wallet</b> app and tap your card, so you can see your list of spends.</li><li>Take a screenshot: press the <b>side button</b> and <b>volume up</b> together.</li><li>Here, tap <b>+</b>, then <b>Apple Pay</b>, then <b>Add from a Wallet screenshot</b>.</li><li>Check the list, then tap <b>Add ticked spends</b>.</li></ol><p>Spends you already added are unticked or skipped. Your screenshot stays on your phone and isn't saved in the app.</p><p>If your bank's app shows a list of shops and prices, a screenshot of that may work too.</p><p><b>Good to know:</b> no web app can read Apple Pay by itself.</p>`],
  ['auto', 'Apple Pay with Shortcuts (optional)', () => `<p>You don't need this. It's for logging spends automatically. <b>Shortcuts</b> is a free Apple app in the App Store.</p><p>Your iPhone will write each Apple Pay spend into a file. Then you add them all to the app in one go.</p><ol><li>Open the <b>Shortcuts</b> app. Tap <b>Automation</b>, then <b>+</b>.</li><li>Choose <b>Transaction</b> (it may be called <b>Wallet</b>).</li><li>Tick the cards you use. Choose <b>Run Immediately</b>. Tap <b>Next</b>.</li><li>Tap <b>New Blank Automation</b>.</li><li>Search for <b>Text</b> and add it. In the box put these, with a | between each:<br><b>Current Date | Shortcut Input | Shortcut Input</b></li><li>Tap the first <b>Shortcut Input</b> and choose <b>Amount</b>. Tap the second and choose <b>Merchant</b>.</li><li>Tap <b>Current Date</b>. Set Date Format to <b>ISO 8601</b> and turn on <b>Include Time</b>.</li><li>Search for <b>Append to Text File</b> and add it. Set the file path to <b>huda-pay.txt</b>. Keep <b>Make New Line</b> on.</li><li>Tap <b>Done</b>.</li></ol><p><b>To add them:</b> in this app open <b>Settings › iPhone links › Add Apple Pay spends</b>, then <b>Choose my log file</b>. It is in iCloud Drive › Shortcuts. Spends you already added are skipped.</p><p><b>Good to know:</b> Octopus and cash may not show up. Add those with +.</p><h3>Other way: open a link</h3><p>You can also use an <b>Open URLs</b> action with this link. On iPhone it opens in Safari, not in your home-screen app, so you then have to copy it across. The file way is easier.</p><p class="code">${esc(url())}#/add?amount=<b>Amount</b>&amp;merchant=<b>Merchant</b>&amp;currency=HKD</p>`],
  ['remind', 'Set up the 9pm reminder', () => `<h3>Easy way, no Shortcuts</h3><ol><li>Open Apple's <b>Reminders</b> app. Tap <b>New Reminder</b>.</li><li>Type <b>Log today's spending</b>.</li><li>Turn on <b>Date</b> and <b>Time</b>, and set 21:00.</li><li>Set <b>Repeat</b> to <b>Daily</b>. Tap <b>Add</b>.</li></ol><h3>With Shortcuts</h3><ol><li>Open <b>Shortcuts</b>. Tap <b>Automation</b>, then <b>+</b>.</li><li>Choose <b>Time of Day</b>. Set <b>21:00</b> and <b>Daily</b>.</li><li>Choose <b>Run Immediately</b>. Tap <b>Next</b>.</li><li>Tap <b>New Blank Automation</b>.</li><li>Search for <b>Show Notification</b> and add it.</li><li>Type: <b>Log today's spending</b>. Tap <b>Done</b>.</li></ol><p>At 9pm you get a message. Then open the app from your home screen.</p>`],
  ['fix', 'If a Shortcut stops working', () => `<ol><li>Open Shortcuts › Automation. Tap it and check it is <b>on</b>.</li><li>Check <b>Run Immediately</b> is chosen, not “Run After Confirmation”.</li><li>For Apple Pay, check your cards are still ticked. New cards must be ticked too.</li><li>Open Files › iCloud Drive › Shortcuts › huda-pay.txt. Each line should look like:<br><b>2027-01-14T13:05 | HK$38.00 | HeyTea</b></li><li>Still stuck? Delete the automation and make it again.</li></ol><p>The words on screen can change a little when iPhone updates.</p>`],
  ['backup', 'Backups and new phones', () => `<p>Your data is only on this phone. Back up every week: Settings › Backup and restore › Make a backup › Save to Files › iCloud Drive.</p><p><b>New phone, or data gone?</b> Add the app to the home screen again. On the first page tap <b>I have a starter or backup file</b> and choose your newest backup.</p><p><b>Never delete the app icon without a backup.</b> Deleting it deletes your data.</p>`],
  ['broken', 'If the app looks stuck', () => `<ol><li>Close the app fully (swipe it away) and open it again.</li><li>Restart your phone.</li><li>If it still won't work and you have a backup, delete the icon, add the app again from Safari, then restore.</li></ol><p>App address: <b>${esc(url())}</b></p>`]
];
views.help = id => `${top('Help', {back: BK})}${H.map(([k, t, b]) => `<details class="card help" ${k === id ? 'open' : ''} id="h-${k}"><summary>${t}</summary>${b()}</details>`).join('')}`;
after.push(r => { if (r === 'help') { const o = $('details[open].help'); if (o) o.scrollIntoView(); } });
