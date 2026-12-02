/* Shared theme for every page (index.html, donate.html, ...).
   Load it in <head> without defer so the saved theme is applied before first paint.

   The choice is kept in localStorage ("wishissue-theme") and, as a backup, in window.name,
   which survives page-to-page navigation in the same tab even where localStorage is
   per-file (some browsers when the site is opened straight from disk).
   Pages stay in step: other open tabs update through the "storage" event, and a page
   restored with the Back button re-reads the theme on "pageshow". */
(function () {
  var KEY = 'wishissue-theme', NAME_RE = /(?:^|;)wishissue-theme=(light|dark)(?:;|$)/;
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };

  function valid(t) { return t === 'light' || t === 'dark' ? t : null; }

  function readSaved() {
    var t = null;
    try { t = valid(localStorage.getItem(KEY)); } catch (e) { /* storage blocked */ }
    if (!t) { var m = NAME_RE.exec(window.name || ''); if (m) t = m[1]; }
    return t;
  }

  function writeSaved(t) {
    try { localStorage.setItem(KEY, t); } catch (e) { /* storage blocked */ }
    try {
      var rest = (window.name || '').replace(NAME_RE, ';').replace(/^;+|;+$/g, '');
      window.name = (rest ? rest + ';' : '') + KEY + '=' + t;
    } catch (e) { /* ignore */ }
  }

  function current() { return root.dataset.theme || (mq.matches ? 'dark' : 'light'); }

  /* browser chrome colour (address bar on phones) follows the page, not only the OS */
  function syncMeta() {
    var bg = getComputedStyle(document.body || root).backgroundColor;
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) { metas[i].removeAttribute('media'); metas[i].setAttribute('content', bg); }
  }

  function syncToggles() {
    var on = current() === 'dark';
    var t = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < t.length; i++) t[i].setAttribute('aria-checked', on ? 'true' : 'false');
    if (document.body) syncMeta();
  }

  function apply(t, animate) {
    t = valid(t);
    var same = t ? root.dataset.theme === t : !root.dataset.theme;
    if (same) { syncToggles(); return; }
    function go() { if (t) root.dataset.theme = t; else delete root.dataset.theme; syncToggles(); }
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (animate && document.startViewTransition && !reduce) document.startViewTransition(go); else go();
  }

  /* 1. before first paint */
  var saved = readSaved();
  if (saved) root.dataset.theme = saved;
  root.className = 'js';
  if (saved) writeSaved(saved); /* copy into both stores so the next page finds it either way */

  /* 2. once the page exists: wire every toggle */
  function init() {
    var t = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < t.length; i++) {
      t[i].addEventListener('click', function () {
        var next = current() === 'dark' ? 'light' : 'dark';
        writeSaved(next);
        apply(next, true);
      });
    }
    syncToggles();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  /* 3. keep every page in step */
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(e.newValue, true); });
  window.addEventListener('pageshow', function () { apply(readSaved(), false); });
  if (mq.addEventListener) mq.addEventListener('change', syncToggles);

  window.wishTheme = { get: current, set: function (t) { writeSaved(t); apply(t, true); } };
})();
