// Shared screen pieces: rendering, sheets, toasts, form bits, photos and voice.
import {S, esc, save, photos, setState, toGBP, gbp, hk, num, rate, onSaveFail, kv} from './core.js';
import {icon} from './icons.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const views = {};   // route name -> function returning html
export const act = {};     // data-a clicks
export const form = {};    // data-f form submits
export const chg = {};     // data-c changes
export const ui = {month: '', foodTab: 'eat', foodF: 'all', grocTab: 'list', recF: 'all', openCat: null, feedN: 20};
export const go = h => { if (location.hash === '#/' + h) render(true); else location.hash = '#/' + h; };
export const route = () => { const p = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } }); return [p[0] || 'feed', ...p.slice(1)]; };

const TABS = [['feed', 'Feed', 'feed'], ['food', 'Food', 'bowl'], ['groceries', 'Shopping', 'basket'], ['budget', 'Budget', 'coin'], ['plan', 'Plan', 'calendar']];
const PARENT = {feed: 'feed', food: 'food', groceries: 'groceries', budget: 'budget', spending: 'budget', receipts: 'budget', receipt: 'budget', item: 'budget', cat: 'budget', plan: 'plan', focus: 'plan'};
let last = '';
const spots = {};
export const render = top => {
  let [r, ...a] = route();
  if (!S.setup) r = 'setup';
  if (!Object.hasOwn(views, r)) { r = 'feed'; a = []; }
  const v = $('#view'), id = r + '/' + a.join('/');
  if (last && last !== id) spots[last] = scrollY;
  const y = last === id ? scrollY : 0;
  try { v.innerHTML = views[r](...a); }
  catch (e) { console.warn(e); v.innerHTML = `<div class="card">${empty('box', 'This page had a problem', 'Your data is still here. Try another tab, or make a backup.')}<a class="btn" href="#/settings/backup">Make a backup</a></div>`; }
  v.className = 'v-' + r;
  document.body.classList.toggle('bare', r === 'setup');
  const buy = S.list.filter(l => !l.done).length;
  $('#tabs').innerHTML = TABS.map(([h, n, i]) => `<a href="#/${h}" ${h === 'groceries' ? 'data-a="shopOpen"' : ''} class="${PARENT[r] === h ? 'on' : ''}" ${PARENT[r] === h ? 'aria-current="page"' : ''}>${icon(i)}<span>${n}</span>${h === 'groceries' && buy ? `<b class="tabn" aria-label="${buy} to buy">${buy > 99 ? '99+' : buy}</b>` : ''}</a>`).join('');
  if (last && last !== id && !$('#toast button')) $('#toast').className = '';
  if (last !== id || top) scrollTo(0, top ? 0 : y);
  last = id;
  hydrate(v);
  after.forEach(f => f(r));
};
export const after = [];
export const change = () => { save(); render(); };
// Background refresh (rates etc.): never wipe text she is typing.
export const softRender = () => { if (!$('#view').contains(document.activeElement) || !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) render(); };

/* ---------- toast ---------- */
let tt;
export const toast = (msg, undo) => {
  const t = $('#toast'); clearTimeout(tt);
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Undo</button>' : ''}`; t.className = 'show';
  if (undo) $('button', t).onclick = () => { undo(); t.className = ''; };
  tt = setTimeout(() => { t.className = ''; }, undo ? 7000 : 3200);
};
export const withUndo = (msg, fn) => { const snap = JSON.stringify(S); fn(); change(); toast(msg, () => { setState(JSON.parse(snap)); change(); }); };
onSaveFail(() => toast('Could not save. Your phone may be full. Make a backup now.'));

/* ---------- bottom sheet ---------- */
let dirty = false, onClose = null, opener = null;
export const sheet = (title, body, o = {}) => {
  const root = $('#sheet-root'), was = root.firstChild;
  if (!was) opener = document.activeElement;
  root.innerHTML = `<div class="scrim ${was ? 'still' : ''}" data-a="scrim"></div><section class="sheet ${was ? 'still' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1">
    <header><h2>${esc(title)}</h2><button type="button" class="round" data-a="closeSheet" aria-label="Close">${icon('close')}</button></header>${body}</section>`;
  if (!$('#toast button')) $('#toast').className = '';
  dirty = false; onClose = o.onClose || null; document.body.classList.add('locked');
  $('.sheet', root).focus({preventScroll: true});
  hydrate(root);
};
export const closeSheet = () => { $('#sheet-root').innerHTML = ''; document.body.classList.remove('locked'); dirty = false; const f = onClose; onClose = null; if (f) f(); if (opener?.isConnected) opener.focus({preventScroll: true}); };
export const setDirty = () => { dirty = true; };
act.closeSheet = closeSheet;
act.scrim = () => dirty ? toast('Not saved yet. Tap Save, or ✕ to close.') : closeSheet();
const asks = {};
export const ask = (title, text, yes, fn, no = 'Cancel') => { asks.fn = fn; sheet(title, `<p>${text}</p><div class="stack"><button class="btn danger" data-a="askYes">${esc(yes)}</button><button class="btn ghost" data-a="closeSheet">${esc(no)}</button></div>`); };
act.askYes = () => { const f = asks.fn; closeSheet(); f(); };

/* ---------- form bits ---------- */
export const top = (title, o = {}) => `<header class="top">${o.back ? `<a class="back" href="#/${o.back[0]}">${icon('back')}<span>${esc(o.back[1])}</span></a>` : ''}<div class="top-row"><h1>${esc(title)}</h1>${o.right || ''}</div></header>`;
export const tabs = (items, on) => `<div class="seg" role="group">${items.map(([h, n]) => `<a href="#/${h}" class="${h === on ? 'on' : ''}" ${h === on ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</div>`;
export const seg = (a, items, on) => `<div class="seg" role="group">${items.map(([v, n]) => `<button type="button" data-a="${a}" data-v="${v}" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}">${n}</button>`).join('')}</div>`;
export const chips = (a, items, on) => `<div class="chips" role="group">${items.map(([v, n]) => `<button type="button" data-a="${a}" data-v="${esc(v)}" class="chip ${v === on ? 'on' : ''}" aria-pressed="${v === on}">${esc(n)}</button>`).join('')}</div>`;
export const bar = (v, max, color) => { const p = max > 0 ? Math.min(100, v / max * 100) : v > 0 ? 100 : 0, over = v > max + .004; return `<div class="bar" role="img" aria-label="${Math.round(max > 0 ? v / max * 100 : 0)}% used"><i style="width:${Math.max(0, p)}%;background:${over ? 'var(--coral)' : color || 'var(--olive)'}"></i></div>`; };
export const split = parts => { const t = parts.reduce((a, p) => a + Math.max(0, p.v), 0); return `<div class="bar split" aria-hidden="true">${parts.filter(p => p.v > 0).map(p => `<i style="flex:${p.v / t};background:${p.c}"></i>`).join('')}</div>`; };
export const field = (l, html, hint = '') => `<label class="f"><span>${l}</span>${html}${hint ? `<small>${hint}</small>` : ''}</label>`;
export const input = (n, v = '', x = '') => `<input name="${n}" value="${esc(v)}" autocomplete="off" ${x}>`;
export const radios = (n, items, on, legend = '') => `<fieldset class="f"><legend>${legend}</legend><div class="opts">${items.map(([v, t]) => `<label class="opt"><input type="radio" name="${n}" value="${esc(v)}" ${String(v) === String(on) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;
export const check = (n, t, on) => `<label class="tick"><input type="checkbox" name="${n}" ${on ? 'checked' : ''}><span class="bx">${icon('check')}</span><span>${t}</span></label>`;
export const money = (amt = '', cur = 'HKD', lbl = 'Price') => `<div class="f"><span id="ml">${lbl}</span><div class="money"><div class="opts cur">${[['HKD', 'HK$'], ['GBP', '£']].map(([v, t]) => `<label class="opt"><input type="radio" name="cur" value="${v}" ${v === cur ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div><input name="amt" inputmode="decimal" autocomplete="off" aria-labelledby="ml" placeholder="0.00" value="${esc(amt)}"></div><small class="conv" aria-live="polite">${conv(amt, cur)}</small></div>`;
const conv = (a, c) => { const n = num(a); return n > 0 ? (c === 'GBP' ? `about ${hk(n * rate())}` : `about ${gbp(toGBP(n, 'HKD'))}`) : 'Shows the other currency as you type'; };
export const catSelect = (n, v) => `<select name="${n}">${S.cats.map(c => `<optgroup label="${esc(c.name)}">${c.subs.map(s => `<option value="${c.id}/${s.id}" ${v === c.id + '/' + s.id ? 'selected' : ''}>${esc(c.name)} › ${esc(s.name)}</option>`).join('')}</optgroup>`).join('')}</select>`;
export const stars = (n, cls = '') => `<span class="stars ${cls}" role="img" aria-label="${n || 0} out of 5">${[1, 2, 3, 4, 5].map(i => icon('star', i <= n ? 'on' : '')).join('')}</span>`;
export const starPick = v => `<fieldset class="f"><legend>Rating</legend><div class="starpick">${[1, 2, 3, 4, 5].map(i => `<label><input type="radio" name="rating" value="${i}" ${+v === i ? 'checked' : ''}><span class="sr">${i} star${i > 1 ? 's' : ''}</span>${icon('star')}</label>`).join('')}</div></fieldset>`;
export const micArea = (n, v, ph) => `<div class="mic-wrap"><textarea name="${n}" rows="3" placeholder="${esc(ph)}">${esc(v || '')}</textarea><button type="button" class="round" data-a="dictate" data-t="${n}" aria-label="Speak instead of typing">${icon('mic')}</button></div>`;
export const empty = (ic, t, s = '') => `<div class="empty">${icon(ic)}<p><b>${t}</b></p>${s ? `<p>${s}</p>` : ''}</div>`;
export const vals = f => Object.fromEntries(new FormData(f));
export const bad = (f, n, msg) => { const e = f.elements[n]; toast(msg); (e?.focus ? e : f).focus?.(); return false; };

/* ---------- photos ---------- */
export const ph = (id, type, cls = '') => id ? `<img class="${cls}" data-photo="${esc(id)}" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=">` : `<div class="ph ${type} ${cls}">${icon({drink: 'cup', receipt: 'receipt'}[type] || 'bowl')}</div>`;
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); photos.get(e.target.dataset.photo).then(d => { if (d) e.target.src = d; }).catch(() => {}); } }), {rootMargin: '400px'});
export const hydrate = r => { seen.takeRecords(); $$('img[data-photo]', r).forEach(i => seen.observe(i)); };
export const shrink = (file, max, q) => new Promise((ok, no) => {
  const u = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); const d = c.toDataURL('image/jpeg', q); c.width = 0; ok(d); };
  im.onerror = () => { URL.revokeObjectURL(u); no(new Error('That photo could not be opened')); };
  im.src = u;
});

/* ---------- voice: use Safari speech if it works, otherwise the keyboard mic ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
export const listen = (el, btn, done) => {
  const fallback = msg => { btn?.classList.remove('live'); rec = null; el.focus(); toast(msg || 'Tap the mic on your iPhone keyboard and speak.'); };
  if (rec) { rec.stop(); return; }
  if (!SR || !navigator.onLine) return fallback();
  let got = false, started = false;
  const base = el.value ? el.value.trim() + ' ' : '';
  try {
    const me = rec = new SR(); rec.lang = 'en-GB'; rec.interimResults = true; rec.continuous = false;
    const timer = setTimeout(() => { if (!started && rec === me) { try { me.abort(); } catch { /* not running */ } fallback(); } }, 3500);
    rec.onstart = () => { started = true; btn?.classList.add('live'); toast('Listening… speak now'); };
    rec.onresult = e => { got = true; el.value = base + [...e.results].map(r => r[0].transcript).join(''); };
    rec.onerror = () => {};
    rec.onend = () => { clearTimeout(timer); if (rec !== me) return; btn?.classList.remove('live'); rec = null; if (got) { setDirty(); done?.(); } else fallback(); };
    rec.start();
  } catch { fallback(); }
};
const AUTO = ['listAdd', 'stockAdd', 'dayAdd']; // one-box lists: adding never needs a second step
const autoAdd = el => { const f = el.form; if (!el.isConnected || !el.value.trim() || !f) return; ui.quiet = true; f.requestSubmit(); setTimeout(() => { ui.quiet = false; }, 50); };
act.dictate = b => { const f = b.closest('form'), el = $(`[name="${b.dataset.t}"]`, f); listen(el, b, AUTO.includes(f.dataset.f) ? () => autoAdd(el) : null); };
// the keyboard's own Done button closes it without sending the form: add what she typed
document.addEventListener('change', e => { const el = e.target; if (AUTO.includes(el.form?.dataset.f)) setTimeout(() => { if (!rec && document.activeElement !== el) autoAdd(el); }, 250); });

/* ---------- files out: share sheet first, plain download if not available ---------- */
export const shareFile = async (blob, name, type) => {
  const f = new File([blob], name, {type});
  if (navigator.canShare?.({files: [f]})) {
    try { await navigator.share({files: [f]}); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return 'downloaded';
};

/* ---------- one listener for everything ---------- */
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) { if (b.tagName === 'A') e.preventDefault(); act[b.dataset.a](b, e); } });
document.addEventListener('submit', async e => {
  const f = e.target; e.preventDefault(); if (!form[f.dataset.f] || f.busy) return;
  f.busy = true; // stops a double tap from saving twice
  try { await form[f.dataset.f](f, vals(f)); } catch (x) { console.warn(x); toast('Something went wrong. Nothing was saved.'); } finally { f.busy = false; }
});
document.addEventListener('change', e => { const c = e.target.dataset.c; if (c && chg[c]) chg[c](e.target, e); });
document.addEventListener('input', e => {
  if (e.target.closest('.sheet form')) dirty = true;
  const f = e.target.form; if (f && (e.target.name === 'amt' || e.target.name === 'cur')) { const c = $('.conv', f); if (c) c.textContent = conv(f.elements.amt.value, f.elements.cur.value); }
});
document.addEventListener('keydown', e => {
  const s = $('.sheet'); if (!s) return;
  if (e.key === 'Escape') return act.scrim();
  if (e.key === 'Tab') { const f = $$('button,a[href],input,select,textarea,summary', s).filter(x => x.offsetParent); const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
});
// keep the sheet above the iPhone keyboard
const vv = window.visualViewport;
const kb = () => document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); }
export {kv};
