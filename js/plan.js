// Plan: deadlines, routines, to-do and the focus timer.
import {S, esc, sum, today, dk, addDays, diff, fmtDay, fmtShort, nice, real, uid, isDate, num, save} from './core.js';
import {icon} from './icons.js';
import {views, act, form, chg, ui, change, render, route, sheet, closeSheet, toast, withUndo, top, tabs, field, input, empty, bad, shareFile, after, $} from './ui.js';
import {taskRow, todays, dayAdd, fresh, greet} from './money.js';

const T = [['plan', 'Today'], ['focus', 'Focus']];
const count = d => { const n = diff(today(), d.due); return n < 0 ? ['late', `${-n} day${n === -1 ? '' : 's'} late`] : n === 0 ? ['red', 'Due today'] : [n <= 2 ? 'red' : n <= 7 ? 'orange' : 'calm', n === 1 ? 'Due tomorrow' : `${n} days`]; };
const doneIds = () => S.done.date === today() ? S.done.ids : [];
const routine = (k, n) => { const L = S.routines[k], d = doneIds(); return `<section class="card"><div class="spread"><h2>${n}</h2><span class="mut">${L.filter(x => d.includes(x.id)).length} of ${L.length}</span></div>${L.length ? L.map(x => { const on = d.includes(x.id); return `<button class="todo ${on ? 'done' : ''}" data-a="routTick" data-id="${x.id}" role="checkbox" aria-checked="${on}"><span class="bx">${icon('check')}</span><span>${esc(x.t)}</span></button>`; }).join('') : '<p class="mut">Nothing here yet.</p>'}<a class="link" href="#/settings/routines">Edit routines ›</a></section>`; };
views.plan = () => {
  const dl = [...S.deadlines].filter(d => !d.done).sort((a, b) => a.due.localeCompare(b.due)), tt = todays(), later = S.tasks.filter(t => !t.done && t.date && t.date > today()).sort((a, b) => a.date.localeCompare(b.date));
  const tr = t => `<div class="gro">${taskRow(t)}${!t.done && t.date && t.date < today() ? `<small>from ${fmtShort(t.date)}</small>` : ''}<button class="round plain" data-a="taskEdit" data-id="${t.id}" aria-label="Edit ${esc(t.t)}">${icon('next')}</button></div>`;
  return `${top('Plan')}${tabs(T, 'plan')}<section class="card trim"><div class="spread"><h2>My list for today</h2><button class="btn small ghost" data-a="taskNew">For another day</button></div>${fresh() ? `<p>${greet()}</p>` : ''}${dayAdd()}${tt.length ? [...tt].sort((a, b) => a.done - b.done).map(tr).join('') : ''}${later.length ? `<h3>Later</h3>${later.map(t => `<div class="gro">${taskRow(t)}<small>${fmtShort(t.date)}</small><button class="round plain" data-a="taskEdit" data-id="${t.id}" aria-label="Edit ${esc(t.t)}">${icon('next')}</button></div>`).join('')}` : ''}</section>
  <section class="card"><div class="spread"><h2>Deadlines</h2><button class="btn small ghost" data-a="dlNew">+ Add</button></div>${dl.length ? dl.map(d => { const [c, t] = count(d); return `<button class="dl" data-a="dlOpen" data-id="${d.id}"><span class="grow"><b>${esc(d.t)}</b><small>${d.start ? `${d.start <= today() ? 'Started by' : 'Start by'} ${fmtShort(d.start)} · ` : ''}Due ${fmtDay(d.due)}</small></span><span class="count ${c}">${t}</span></button>`; }).join('') : '<p class="mut">No deadlines. Lovely.</p>'}</section>
  ${S.routines.am.length ? routine('am', 'Every morning') : ''}${routine('pm', 'Evening routine')}`;
};
act.routTick = b => { const d = doneIds(), id = b.dataset.id; S.done = {date: today(), ids: d.includes(id) ? d.filter(x => x !== id) : [...d, id]}; change(); };
act.taskTick = b => { const t = S.tasks.find(t => t.id === b.dataset.id); t.done = !t.done; t.on = t.done ? today() : ''; change(); };
export const taskForm = (t = {}) => sheet(t.id ? 'Edit task' : 'Add a task', `<form data-f="task" data-id="${t.id || ''}">${field('What do you need to do?', input('t', t.t || ''))}${field('Day (optional)', input('date', t.date || '', 'type="date"'), 'Leave empty to show it every day until done.')}<div class="stack"><button class="btn">Save</button>${t.id ? `<button type="button" class="btn danger" data-a="taskDel" data-id="${t.id}">Delete</button>` : ''}</div></form>`);
act.taskNew = () => taskForm();
act.taskEdit = b => taskForm(S.tasks.find(t => t.id === b.dataset.id));
form.task = (f, v) => { if (!v.t.trim()) return bad(f, 't', 'Type the task'); const o = {t: v.t.trim(), date: isDate(v.date) ? v.date : ''}, t = S.tasks.find(t => t.id === f.dataset.id); if (t) Object.assign(t, o); else { real(); S.tasks.push({id: uid(), done: false, ...o}); } closeSheet(); change(); toast('Saved'); };
act.taskDel = b => { closeSheet(); withUndo('Task deleted', () => { S.tasks = S.tasks.filter(t => t.id !== b.dataset.id); }); };

const dlForm = (d = {}) => sheet(d.id ? 'Deadline' : 'Add a deadline', `<form data-f="dl" data-id="${d.id || ''}">${field('What is due?', input('t', d.t || '', 'placeholder="For example: marketing essay"'))}<div class="two">${field('Start by', input('start', d.start || '', 'type="date"'))}${field('Due', input('due', d.due || '', 'type="date"'))}</div><div class="stack"><button class="btn">Save</button></div></form>
  ${d.id ? `<div class="stack"><button class="btn ghost" data-a="dlDone" data-id="${d.id}">${icon('task')}Mark as done</button><button class="btn ghost" data-a="ics" data-id="${d.id}">${icon('calendar')}Add to iPhone Calendar</button><button class="btn ghost" data-a="ics" data-share="1" data-id="${d.id}">Did nothing open? Share it instead</button><button class="btn danger" data-a="dlDel" data-id="${d.id}">Delete</button></div>` : ''}`);
act.dlNew = () => dlForm();
act.dlOpen = b => dlForm(S.deadlines.find(d => d.id === b.dataset.id));
form.dl = (f, v) => { if (!v.t.trim()) return bad(f, 't', 'Type what is due'); if (!isDate(v.due)) return bad(f, 'due', 'Pick the due date'); if (v.start && v.start > v.due) return bad(f, 'start', '“Start by” must be before the due date'); const o = {t: v.t.trim(), start: isDate(v.start) ? v.start : '', due: v.due}, d = S.deadlines.find(d => d.id === f.dataset.id); if (d) Object.assign(d, o); else { real(); S.deadlines.push({id: uid(), ...o}); } closeSheet(); change(); toast('Saved'); };
act.dlDone = b => { closeSheet(); withUndo('Well done!', () => { S.deadlines.find(d => d.id === b.dataset.id).done = true; }); };
act.dlDel = b => { closeSheet(); withUndo('Deadline deleted', () => { S.deadlines = S.deadlines.filter(d => d.id !== b.dataset.id); }); };
export const ics = d => {
  const c = k => k.replace(/-/g, ''), t = s => s.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const fold = l => { const o = []; let x = '', n = 0; for (const ch of l) { const w = new TextEncoder().encode(ch).length; if (n + w > 73) { o.push(x); x = ' '; n = 1; } x += ch; n += w; } return [...o, x].join('\r\n'); };
  const ev = (id, day, s, trig) => ['BEGIN:VEVENT', `UID:${d.id}-${id}@huda-in-hk`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${c(day)}`, `DTEND;VALUE=DATE:${c(addDays(day, 1))}`, `SUMMARY:${t(s)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t(s)}`, `TRIGGER:${trig}`, 'END:VALARM', 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Huda in HK//EN', 'CALSCALE:GREGORIAN', ...ev('due', d.due, 'Due: ' + d.t, '-PT15H'), ...(d.start ? ev('start', d.start, 'Start: ' + d.t, 'PT9H') : []), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
};
act.ics = async b => {
  const d = S.deadlines.find(d => d.id === b.dataset.id), blob = new Blob([ics(d)], {type: 'text/calendar;charset=utf-8'}), n = 'deadline.ics';
  if (b.dataset.share) return shareFile(blob, n, 'text/calendar');
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
};

/* ---------- focus timer: works from the clock, so it stays right when the app is closed ---------- */
const used = () => S.timer.before + (S.timer.on ? Math.max(0, Date.now() - S.timer.start) / 1000 : 0);
const left = () => Math.max(0, S.timer.len - used());
const mm = s => { s = Math.ceil(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const fmtMin = m => m >= 60 ? `${Math.floor(m / 60)}h ${Math.round(m % 60)}m` : `${Math.round(m)} min`;
const R = 104, C = 2 * Math.PI * R;
let beep;
const chime = () => { try { const t0 = beep.currentTime; [523, 659, 784].forEach((f, i) => { const o = beep.createOscillator(), g = beep.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t0 + i * .22); g.gain.linearRampToValueAtTime(.12, t0 + i * .22 + .03); g.gain.exponentialRampToValueAtTime(.001, t0 + i * .22 + .6); o.connect(g).connect(beep.destination); o.start(t0 + i * .22); o.stop(t0 + i * .22 + .7); }); } catch { /* no sound */ } };
let wake;
const awake = async on => { try { if (on) wake = await navigator.wakeLock?.request('screen'); else { await wake?.release(); wake = null; } } catch { /* fine */ } };
const log = (sec, at) => { if (sec >= 60) { real(); S.focusLog.push({id: uid(), subject: S.timer.subject, mins: Math.round(sec / 6) / 10, date: dk(new Date(at))}); } };
views.focus = () => {
  const t = S.timer, l = left(), run = t.on || t.before > 0, fresh = !run && t.phase === 'focus', td = S.focusLog.filter(x => x.date === today()), by = new Map(); td.forEach(x => by.set(x.subject, (by.get(x.subject) || 0) + x.mins));
  const m = t.len / 60, preset = [15, 25, 45, 60].includes(m);
  return `${top('Plan')}${tabs(T, 'focus')}<section class="card trim focus">${fresh ? field("I'm studying", `<select data-c="subj">${[...new Set([...S.subjects.map(s => s.t), t.subject])].filter(Boolean).map(s => `<option ${s === t.subject ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`) : `<p class="center"><small>${t.phase === 'break' ? 'Break time' : 'Studying'}</small><br><b>${t.phase === 'break' ? 'Rest your eyes' : esc(t.subject)}</b></p>`}
  <div class="ring"><svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="${R}" fill="none" stroke="var(--track)" stroke-width="14"/><circle id="ring" cx="120" cy="120" r="${R}" fill="none" stroke="var(--${t.phase === 'break' ? 'sapphire' : 'olive'})" stroke-width="14" stroke-linecap="round" transform="rotate(-90 120 120)" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - l / t.len)}"/></svg><b id="clock" role="timer">${mm(l)}</b></div>
  <div class="two">${t.on ? '<button class="btn" data-a="tPause">Pause</button>' : `<button class="btn" data-a="tGo">${run ? 'Carry on' : 'Start'}</button>`}${t.phase === 'break' ? '<button class="btn ghost" data-a="tBack">End break</button>' : '<button class="btn ghost" data-a="tBreak">Take a break</button>'}</div>
  ${run && t.phase === 'focus' ? '<button class="btn ghost" data-a="tEnd">Finish now and save my time</button>' : ''}</section>
  ${fresh ? `<section class="card"><h2>Session length</h2><div class="chips">${[15, 25, 45, 60].map(x => `<button class="chip ${x === m ? 'on' : ''}" aria-pressed="${x === m}" data-a="tLen" data-v="${x}">${x} min</button>`).join('')}<button class="chip ${preset ? '' : 'on'}" aria-pressed="${!preset}" data-a="tCustom">${preset ? 'Custom' : `Custom: ${m} min`}</button></div><button class="link" data-a="tCustom">Break length: ${t.brk / 60} min · change ›</button></section>` : ''}
  <section class="card"><div class="spread"><h2>Focused today</h2><b>${fmtMin(sum(td, x => x.mins))}</b></div>${[...by].map(([s, x]) => `<p class="spread"><span>${esc(s)}</span><span>${fmtMin(x)}</span></p>`).join('') || '<p class="mut">Finish a session and it shows here.</p>'}<a class="link" href="#/settings/subjects">Edit subjects ›</a></section>`;
};
chg.subj = e => { S.timer.subject = e.value; save(); };
const set = (o, r = true) => { Object.assign(S.timer, o); save(); if (r && route()[0] === 'focus') render(); awake(S.timer.on); };
act.tGo = () => { try { beep = beep || new (window.AudioContext || window.webkitAudioContext)(); beep.resume(); } catch { /* no sound */ } set({on: true, start: Date.now()}); };
act.tPause = () => set({before: used(), on: false});
act.tLen = b => set({len: +b.dataset.v * 60, before: 0});
act.tBreak = () => { const t = S.timer; set({back: {len: t.len, before: used()}, phase: 'break', len: t.brk, before: 0, on: true, start: Date.now()}); };
act.tBack = () => { const b = S.timer.back || {len: 1500, before: 0}; set({phase: 'focus', len: b.len, before: b.before, on: false, back: null}); };
act.tEnd = () => { const u = Math.min(used(), S.timer.len); log(u, Date.now()); set({before: 0, on: false}); toast(u >= 60 ? 'Saved. Nice work.' : 'Under a minute, so not saved.'); };
act.tCustom = () => sheet('Timer lengths', `<form data-f="tlen">${field('Session, in minutes', input('m', S.timer.len / 60, 'inputmode="numeric"'))}${field('Break, in minutes', input('b', S.timer.brk / 60, 'inputmode="numeric"'))}<div class="stack"><button class="btn">Save</button></div></form>`);
form.tlen = (f, v) => { const m = Math.round(num(v.m)), b = Math.round(num(v.b)); if (!(m >= 1 && m <= 240)) return bad(f, 'm', 'Pick 1 to 240 minutes'); if (!(b >= 1 && b <= 120)) return bad(f, 'b', 'Pick 1 to 120 minutes'); closeSheet(); set({len: m * 60, brk: b * 60, before: 0}); };
export const tick = () => {
  const t = S.timer; if (!t.on) return;
  if (left() <= 0) {
    const end = t.start + (t.len - t.before) * 1000, late = Date.now() - end > 5000;
    if (t.phase === 'focus') { log(t.len, end); set({before: 0, on: false}); toast(late ? 'Your session finished while you were away. Saved.' : 'Session done. Well done!'); }
    else { act.tBack(); toast('Break over. Ready when you are.'); }
    chime(); if (route()[0] === 'feed') render(); return;
  }
  const c = $('#clock'); if (c) { c.textContent = mm(left()); $('#ring').setAttribute('stroke-dashoffset', C * (1 - left() / t.len)); }
};
