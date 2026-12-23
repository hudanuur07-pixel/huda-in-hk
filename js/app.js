// Start-up.
import {S, load, save, sweepPhotos, kv} from './core.js';
import {icon} from './icons.js';
import {$, render, toast, closeSheet, views} from './ui.js';
import {fetchRate} from './money.js';
import './food.js';
import {ocrPrepare} from './receipts.js';
import {tick} from './plan.js';
import {applyLook} from './settings.js';
import {catchLink} from './quick.js';

const start = async () => {
  if (window.FRAMED) return;
  $('#fab').innerHTML = icon('plus');
  let from;
  try { from = await load(); } catch (e) {
    console.warn(e);
    $('#view').innerHTML = '<div class="setup"><h1>I can\'t open your data</h1><p>Close the app fully and open it again. If this keeps happening, restart your phone.</p><p>Your data has not been deleted.</p></div>'; return;
  }
  if (from === 'safe') setTimeout(() => toast('Your data was damaged, so I opened the last safe copy. Check your newest entries.'), 600);
  if (from === 'lost') setTimeout(() => toast('Your data was damaged. Tap “I have a starter or backup file” to restore it.'), 600);
  applyLook(); tick(); catchLink(); render();
  addEventListener('hashchange', () => { if (catchLink()) return render(); closeSheet(); render(); });
  let day = new Date().toDateString();
  const wake = () => { if (document.visibilityState !== 'visible') return; tick(); fetchRate(); if (day !== new Date().toDateString()) { day = new Date().toDateString(); if (!$('.sheet')) render(); } };
  document.addEventListener('visibilitychange', wake); addEventListener('online', () => fetchRate());
  setInterval(tick, 1000); setInterval(wake, 6e4);
  if (S.setup) { fetchRate(); sweepPhotos().catch(() => {}); }
  if ('serviceWorker' in navigator) {
    let had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true; });
    try {
      const r = await navigator.serviceWorker.register('sw.js'); r.update().catch(() => {});
      const offer = w => { if (w && navigator.serviceWorker.controller) { const t = $('#toast'); t.innerHTML = '<span>A new version is ready</span><button type="button">Update</button>'; t.className = 'show'; $('button', t).onclick = () => w.postMessage('update'); } };
      if (r.waiting) offer(r.waiting);
      r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
      await navigator.serviceWorker.ready;
      // Save the receipt reader quietly, so it works in airplane mode later.
      const later = () => { if (navigator.onLine && navigator.serviceWorker.controller) ocrPrepare().catch(() => {}); };
      setTimeout(later, 6000);
    } catch (e) { console.warn('Offline mode not ready', e); }
  }
};
start();
