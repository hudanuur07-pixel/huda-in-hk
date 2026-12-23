// Runs before the page shows: sets light/dark and text size, and refuses to run hidden inside another website.
(function () {
  var h = document.documentElement;
  if (window.top !== window.self) { h.style.display = 'none'; window.FRAMED = true; return; }
  try {
    var t = localStorage.theme || 'auto', z = localStorage.size || '0';
    var d = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches);
    h.dataset.theme = d ? 'dark' : 'light'; h.dataset.size = z;
    document.querySelector('meta[name=theme-color]').content = d ? '#2A251F' : '#F5F0E8';
  } catch (e) { /* use the defaults */ }
})();
