// The + sheet: say it, six tiles, "Again?", and Apple Pay spends.
import {S, esc, gbp, hk, toGBP, rate, num, uid, today, tk, addTx, addToList, markOut, real, key, label, cat, findSame, nice, isDate, subOf, fmtShort} from './core.js';
import {icon} from './icons.js';
import {act, form, ui, change, sheet, closeSheet, toast, field, input, money, catSelect, check, bad, listen, setDirty, $, $$, go, views, top, empty, withUndo, chg} from './ui.js';
import {parseSay, guess, parsePay, parseMoney} from './parse.js';
import {spendForm} from './money.js';
import {mealForm, putMeal} from './food.js';
import {taskForm} from './plan.js';
import {scan} from './receipts.js';

const isMeal = (c, s) => c === 'food' && (s === 'eat' || s === 'drinks');
export const againList = () => {
  const out = S.again.map(a => ({...a, meal: isMeal(a.cat, a.sub)}));
  if (S.againAuto) {
    const m = new Map();
    for (const t of S.tx) if (!t.receipt && !t.ex && t.name) { const k = key(t.name) + '|' + t.amt + t.cur, x = m.get(k) || {...t, n: 0}; x.n++; m.set(k, x); }
    for (const x of [...m.values()].filter(x => x.n > 1).sort((a, b) => b.n - a.n)) if (out.length < 6 && !out.some(o => key(o.name) === key(x.name) && +o.amt === +x.amt)) out.push(x);
  }
  if (!out.length && S.ex) { const t = S.tx.find(t => t.ex && t.name === 'Iced matcha'); if (t) out.push({...t}); }
  return out;
};
let again = [];
act.quickAdd = () => {
  again = againList();
  const tile = (a, i, n) => a === 'scan' ? `<label class="tile">${icon(i)}<span>${n}</span><input type="file" accept="image/*" class="sr" data-c="scan"></label>` : `<button class="tile" data-a="${a}">${icon(i)}<span>${n}</span></button>`;
  sheet('Quick add', `<form data-f="say" class="say"><button type="button" class="btn saybtn" data-a="sayGo">${icon('mic')}Just say it</button><div class="inline"><input id="saytext" name="q" autocomplete="off" enterkeyhint="go" aria-label="Say or type it" placeholder="matcha 38 dollars"><button class="round dark" aria-label="Go">${icon('next')}</button></div><small class="hint">Try “lunch 52 HKD Islam Food”, “ran out of rice” or “add eggs to list”.</small></form>
  <div class="tiles">${tile('scan', 'receipt', 'Receipt')}${tile('qMeal', 'bowl', 'Meal or drink')}${tile('qSpend', 'coin', 'Quick spend')}${tile('qTask', 'task', 'Task')}${tile('qList', 'basket', 'Add to list')}${tile('qOut', 'empty', 'Ran out')}</div>
  ${again.length ? `<h3>Again?</h3><div class="chips">${again.map((a, i) => `<button class="chip" data-a="againGo" data-i="${i}">${esc(a.name)} · ${gbp(toGBP(a.amt, a.cur))}</button>`).join('')}</div>` : ''}
  <a class="link" href="#/pay" data-a="payOpen">Add Apple Pay spends ›</a>`);
};
act.qMeal = () => mealForm(); act.qSpend = () => spendForm(); act.qTask = () => taskForm();
act.payOpen = () => { closeSheet(); go('pay'); };
const names = (kind, v = '') => sheet(kind === 'out' ? 'Ran out' : 'Add to list', `<form data-f="names" data-k="${kind}">${field(kind === 'out' ? 'What ran out?' : 'What do you need?', input('q', v, 'list="homes" enterkeyhint="done"'), 'For more than one, put a comma between them.')}<datalist id="homes">${S.stock.map(s => `<option value="${esc(s.name)}">`).join('')}</datalist>
  ${kind === 'out' && S.stock.some(s => !s.out) ? `<div class="chips">${S.stock.filter(s => !s.out).slice(0, 12).map(s => `<button type="button" class="chip" data-a="outOne" data-v="${esc(s.name)}">${esc(s.name)}</button>`).join('')}</div>` : ''}<div class="stack"><button class="btn">${kind === 'out' ? 'Move to shopping list' : 'Add'}</button></div></form>`);
act.qList = () => names('list'); act.qOut = () => names('out');
act.outOne = b => { closeSheet(); withUndo(`${b.dataset.v} is on your shopping list`, () => markOut(b.dataset.v)); };
form.names = (f, v) => { const l = v.q.split(',').map(x => x.trim()).filter(Boolean); if (!l.length) return bad(f, 'q', 'Type an item'); closeSheet(); withUndo('Added to your shopping list', () => { real(); l.forEach(x => f.dataset.k === 'out' ? markOut(x) : addToList(x)); }); };
act.againGo = b => {
  const a = again[+b.dataset.i]; closeSheet();
  withUndo(`${a.name} logged · ${gbp(toGBP(a.amt, a.cur))}`, () => {
    if (isMeal(a.cat, a.sub)) putMeal('', {dish: a.name, place: a.place || '', type: a.sub === 'drinks' ? 'drink' : 'meal', home: false, amt: +a.amt, cur: a.cur, rating: 0, halal: S.meals.some(m => m.halal && !m.ex && key(m.dish) === key(a.name) && key(m.place) === key(a.place)), desc: '', date: today(), time: tk()});
    else { real(); addTx({name: a.name, place: a.place || '', amt: +a.amt, cur: a.cur, cat: a.cat, sub: a.sub}); }
  });
};

/* ---------- just say it ---------- */
act.sayGo = b => { const i = $('#saytext'); listen(i, b, () => understood(i.value)); };
form.say = (f, v) => understood(v.q);
const understood = q => {
  const p = parseSay(q || '');
  if (!p) { toast('Say or type something first'); return; }
  if (p.type === 'spend') return confirmSpend({...p, src: 'say'}, 'Is this right?');
  if (p.type === 'task') { taskForm({t: p.t}); setDirty(); return; }
  if (p.type === 'unknown') return sheet('What is this?', `<p>I heard: <b>${esc(p.text)}</b></p><div class="stack"><button class="btn" data-a="unk" data-k="list" data-v="${esc(p.text)}">Add to shopping list</button><button class="btn ghost" data-a="unk" data-k="task" data-v="${esc(p.text)}">Make it a task</button><button class="btn ghost" data-a="unk" data-k="spend" data-v="${esc(p.text)}">It's a spend. Add the price</button></div>`);
  names(p.type, p.items.join(', ')); setDirty();
};
act.unk = b => { const {k, v} = b.dataset; if (k === 'list') names('list', v); else if (k === 'task') taskForm({t: v}); else confirmSpend({name: v, place: '', amt: '', cur: 'HKD', src: 'say'}, 'Add the price'); setDirty(); };
export const confirmSpend = (p, title) => {
  const [c, s] = guess(p.name, p.place, S), same = p.src === 'pay' && p.amt ? findSame(p.amt, p.cur, p.date || today()) : null;
  sheet(title, `<form data-f="confirm" data-src="${p.src}">${same ? `<div class="note"><p>You may have logged this already: <b>${esc(same.name)} ${gbp(same.gbp)}</b>.</p></div>` : ''}${field('What', input('name', p.name))}${money(p.amt, p.cur, 'How much')}${field('Category', catSelect('cs', `${c}/${s}`))}${field('Place', input('place', p.place || ''))}<input type="hidden" name="date" value="${esc(p.date || '')}"><input type="hidden" name="time" value="${esc(p.time || '')}">${check('post', 'If it is food or drink, show it in my food diary', true)}<div class="stack"><button class="btn">Looks right. Save</button></div></form>`);
};
form.confirm = (f, v) => {
  const amt = num(v.amt), [c, s] = v.cs.split('/'); if (!(amt > 0)) return bad(f, 'amt', 'Type how much it was');
  const name = v.name.trim() || subOf(c, s).name, date = isDate(v.date) ? v.date : today(), time = v.time || tk();
  if (v.post && isMeal(c, s)) putMeal('', {dish: name, place: v.place.trim(), type: s === 'drinks' ? 'drink' : 'meal', home: false, amt, cur: v.cur, rating: 0, halal: false, desc: '', date, time});
  else { real(); addTx({name, place: v.place.trim(), amt, cur: v.cur, cat: c, sub: s, date, time, src: f.dataset.src}); }
  if (f.dataset.src === 'pay') S.lastPay = today();
  closeSheet(); change(); toast(`Saved ${gbp(toGBP(amt, v.cur))}`);
};

/* ---------- Apple Pay: links (#/add?amount=…) ---------- */
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), alone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
export const catchLink = () => {
  const h = location.hash, m = h.match(/^#\/?add\?(.*)$/); if (!m) return false;
  history.replaceState(null, '', '#/feed');
  const q = new URLSearchParams(m[1]), a = parseMoney(q.get('amount'), q.get('currency')), shop = (q.get('merchant') || 'Apple Pay').slice(0, 80);
  if (!a || !(a.amt > 0) || a.amt > 1e6) return false;
  setTimeout(() => {
    if (ios && !alone()) { // Safari and the home-screen app keep separate data on iPhone
      const l = `HUDA-PAY|${today()} ${tk()}|${a.cur} ${a.amt}|${shop}`;
      sheet('Send this to your app', `<p><b>${esc(shop)}</b> · ${a.cur === 'GBP' ? gbp(a.amt) : 'HK$' + a.amt}</p><p>This page opened in Safari. Your real data is in the home-screen app.</p><ol><li>Tap Copy.</li><li>Open Huda in HK from your home screen.</li><li>Tap +, then “Add Apple Pay spends”, then Paste.</li></ol><div class="stack"><button class="btn" data-a="copyPay" data-v="${esc(l)}">Copy</button></div>`);
    } else if (S.setup) confirmSpend({name: shop, place: shop, ...a, src: 'pay'}, 'Apple Pay spend');
  }, 50);
  return true;
};
act.copyPay = async b => { try { await navigator.clipboard.writeText(b.dataset.v); toast('Copied. Now open your app.'); } catch { toast('Copy did not work. Add it by hand with +.'); } };

/* ---------- Apple Pay: log file or paste ---------- */
let pend = [];
views.pay = () => `${top('Apple Pay spends', {back: ['feed', 'Feed']})}<section class="card trim"><p>Your iPhone Shortcut writes each Apple Pay spend into a small file. Add them all here in one go.</p><label class="btn scan">Choose my log file<input type="file" accept=".txt,text/plain" class="sr" data-c="payFile"></label><button class="btn ghost" data-a="payPaste">Paste instead</button><p class="mut">Look in iCloud Drive › Shortcuts › huda-pay.txt. Spends you already added are skipped.</p></section><a class="card row" href="#/help/pay"><b class="grow">How to set this up</b>${icon('next')}</a>`;
chg.payFile = async el => { const f = el.files[0]; el.value = ''; if (f) payCheck(await f.text()); };
act.payPaste = async () => { try { const t = await navigator.clipboard.readText(); if (parsePay(t).length) return payCheck(t); } catch { /* ask below */ } sheet('Paste your spends', `<form data-f="payText">${field('Paste here', '<textarea name="t" rows="5" placeholder="2027-01-14 13:05 | HK$38.00 | HeyTea"></textarea>')}<div class="stack"><button class="btn">Next</button></div></form>`); };
form.payText = (f, v) => payCheck(v.t);
const payCheck = text => {
  const n = {}; const all = parsePay(text).map(p => { n[p.raw] = (n[p.raw] || 0) + 1; return {...p, id: n[p.raw] > 1 ? p.raw + '#' + n[p.raw] : p.raw}; });
  if (!all.length) return sheet('Nothing found', '<p>I could not find any spends in that. Each line should look like this:</p><p><b>date | amount | shop</b></p>');
  const old = new Set(S.seen); pend = all.filter(p => p.amt <= 1e6 && !old.has(p.id)); const more = Math.max(0, pend.length - 100); pend = pend.slice(0, 100);
  if (!pend.length) return sheet('All up to date', '<p>You have already added every spend in this file.</p>');
  sheet(`${pend.length} new spend${pend.length > 1 ? 's' : ''}`, `<form data-f="payAdd"><p class="mut">Untick any you don't want. Check each category.${more ? ` Showing 100. Choose the file again for the other ${more}.` : ''}</p>${pend.map((p, i) => { const [c, s] = guess(p.name, p.name, S), same = findSame(p.amt, p.cur, p.date) || S.tx.find(t => !t.ex && t.date === p.date && t.cur === p.cur && Math.abs(t.amt - p.amt) < .06) || S.receipts.find(r => !r.ex && r.date === p.date && r.cur === p.cur && Math.abs(r.items.reduce((a, x) => a + x.price, 0) - p.amt) < .06); return `<div class="ri">${check('on' + i, `<b>${esc(p.name)}</b> · ${p.cur === 'GBP' ? gbp(p.amt) : 'HK$' + p.amt.toFixed(2)}<small>${nice(p.date)}, ${p.time}${same ? ' · <span class="warn">looks already logged</span>' : ''}</small>`, !same)}${catSelect('c' + i, `${c}/${s}`).replace('<select', '<select aria-label="Category"')}</div>`; }).join('')}<div class="stack"><button class="btn">Add ticked spends</button></div></form>`);
};
form.payAdd = (f, v) => { let n = 0; pend.forEach((p, i) => { if (v['on' + i]) { const [c, s] = v['c' + i].split('/'); real(); addTx({name: p.name, place: p.name, amt: p.amt, cur: p.cur, cat: c, sub: s, date: p.date, time: p.time, src: 'pay'}); n++; } S.seen.push(p.id); }); S.seen = S.seen.slice(-2000); S.lastPay = today(); closeSheet(); change(); toast(n ? `${n} added` : 'Nothing added'); };
