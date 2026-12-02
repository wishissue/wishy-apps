/* Shared theme for every page (index.html, donate.html, ...).
   Load it in <head> without defer so the theme is applied before first paint.

   The theme FOLLOWS THE VISITOR'S DEVICE (prefers-color-scheme) and updates live when the
   device switches between light and dark (manual, sunset schedule, etc.).
   The toggle button is only a temporary override for the current tab: it is kept in
   window.name so it carries across pages of this site, and it is dropped the moment the
   device changes theme or the tab is closed. Nothing is stored permanently, so a returning
   visitor always gets what their device is set to. */
(function () {
  var KEY = 'wishissue-theme', NAME_RE = /(?:^|;)wishissue-theme=(light|dark)(?:;|$)/;
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };

  function valid(t) { return t === 'light' || t === 'dark' ? t : null; }

  function readSaved() {
    var m = NAME_RE.exec(window.name || '');
    return m ? m[1] : null;
  }

  function writeSaved(t) {
    try {
      var rest = (window.name || '').replace(NAME_RE, ';').replace(/^;+|;+$/g, '');
      window.name = (rest ? rest + ';' : '') + (t ? KEY + '=' + t : '');
    } catch (e) { /* ignore */ }
  }

  /* forget any theme saved by earlier versions of this script */
  try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }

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
  window.addEventListener('pageshow', function () { apply(readSaved(), false); });
  /* the device changed theme: drop any manual override and follow the device again */
  function onDeviceChange() { writeSaved(null); apply(null, true); }
  if (mq.addEventListener) mq.addEventListener('change', onDeviceChange);
  else if (mq.addListener) mq.addListener(onDeviceChange);

  window.wishTheme = { get: current, set: function (t) { writeSaved(valid(t)); apply(t, true); } };
})();
