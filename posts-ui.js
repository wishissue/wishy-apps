/* posts-ui.js (Patch 03): draws news, notices and posts. Shared by index.html and news.html.

   Calm on purpose, like the rest of the site:
   - A notice is one slim black strip with slowly running text (index.html only).
   - A post is a quiet card: a plain light banner, a heading, a line of text. The banner shows the app's own icon when the
     post is about an app, the post's first picture when it has one, and otherwise just a large initial. Nothing is
     decorated, and a picture that fails to load falls back to the initial instead of leaving a broken box.
   - An opened post reads like a page of a book: small label, big title, banner, then the text in a narrow column.

   Needs the icon sprite of the page (notifications, arrow_back, arrow_forward, close, chevron_left, chevron_right, open_in_new).
   Plain ES5 on purpose, like the rest of the site, so older phones keep working. */
(function () {
  'use strict';

  var TICKER_SPEED = 70;    /* px per second: slow enough to read */
  var DRIFT_SPEED = 0.026;  /* px per millisecond, about 26px a second */
  var MS = { bell: 'notifications', open: 'open_in_new', close: 'close', back: 'arrow_back', next: 'arrow_forward' };
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- small helpers ---------- */
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safe(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function mi(n) { return '<svg class="mi" aria-hidden="true"><use href="#i-' + MS[n] + '"/></svg>'; }
  function live(p) { return !p.expires || Date.parse(p.expires) > Date.now(); }
  function label(p) { return p.type === 'notification' ? 'Notice' : p.type === 'blog' ? 'Blog' : 'Update'; }
  function ago(iso) {
    var s = (Date.now() - Date.parse(iso)) / 1000, m = s / 60, h = m / 60, d = h / 24;
    if (s < 90) return 'Just now';
    if (m < 60) return Math.round(m) + ' min ago';
    if (h < 24) return Math.round(h) + ' h ago';
    if (d < 7) return Math.round(d) + ' d ago';
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  function mins(p) { var w = String(p.body || '').trim().split(/\s+/).length; return Math.max(1, Math.round(w / 200)); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function iconOf(app) { var u = app && app.iconUrl || ''; return /^https?:\/\//i.test(u) || /^data:image\//i.test(u) ? u : ''; }
  function initial(p) { return esc(String(p.title || p.excerpt || '?').trim().charAt(0).toUpperCase()); }

  /* reveal on scroll: the page's own observer when there is one (index.html), otherwise a private one */
  var ownIO = null;
  function observe(el) {
    if (window.io) { window.io.observe(el); return; }
    if (!('IntersectionObserver' in window)) { el.classList.add('in'); return; }
    if (!ownIO) ownIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ownIO.unobserve(e.target); } }); }, { threshold: 0.12 });
    ownIO.observe(el);
  }

  /* ---------- which app is a post about ---------- */
  function appFor(p, apps) {
    var i, a, t, m, slug = '';
    if (!apps || !apps.length) return null;
    m = String(p.link || '').match(/#\/app\/([^\/?#]+)/);
    if (m) { try { slug = decodeURIComponent(m[1]).toLowerCase(); } catch (e) { slug = m[1].toLowerCase(); } }
    if (slug) for (i = 0; i < apps.length; i++) if (apps[i].slug === slug) return apps[i];
    t = norm(p.title);
    if (t) for (i = 0; i < apps.length; i++) {
      a = apps[i];
      if (norm(a.name).length > 3 && t.indexOf(norm(a.name)) > -1) return a;
      if (String(a.slug).length > 3 && t.indexOf(norm(a.slug)) > -1) return a;
    }
    return null;
  }

  /* ---------- the banner ---------- */
  function banner(p, app, cls) {
    var u = iconOf(app), pic = !u && safe(p.images && p.images[0]), inner;
    if (u) inner = '<img class="bi" src="' + esc(u) + '" alt="" decoding="async" data-l="' + initial(p) + '">';
    else if (pic) inner = '<img class="bp" src="' + esc(pic) + '" alt="" loading="lazy" decoding="async" data-l="' + initial(p) + '">';
    else inner = '<span class="bl" aria-hidden="true">' + initial(p) + '</span>';
    return '<div class="art' + (cls ? ' ' + cls : '') + '">' + inner + '</div>';
  }
  /* a banner picture that cannot be fetched becomes the initial instead */
  document.addEventListener('error', function (e) {
    var im = e.target;
    if (!im || im.tagName !== 'IMG' || !im.parentNode || !im.parentNode.classList || !im.parentNode.classList.contains('art')) return;
    var s = document.createElement('span');
    s.className = 'bl'; s.setAttribute('aria-hidden', 'true'); s.textContent = im.getAttribute('data-l') || '?';
    im.replaceWith(s);
  }, true);

  /* ---------- cards ---------- */
  function meta(p, long) {
    var bits = [label(p), ago(p.created)];
    if (long && p.type === 'blog') bits.push(mins(p) + ' min read');
    if (p.pinned) bits.push('Pinned');
    return '<span class="pm"><time datetime="' + esc(p.created) + '" title="' + esc(new Date(p.created).toLocaleString()) + '">' + bits.map(esc).join(' · ') + '</time></span>';
  }
  function wrap(cls, i) {
    var w = document.createElement('article');
    w.className = 'pcw rv' + (cls ? ' ' + cls : '');
    w.style.setProperty('--d', (0.05 + (i || 0) * 0.08) + 's');
    return w;
  }
  function card(p, app, i) {
    var head = p.title || p.excerpt || 'Update', more = p.title && p.excerpt && p.excerpt !== p.title, w = wrap('', i);
    w.innerHTML = '<a class="pc" href="#/post/' + p.id + '" data-post="' + p.id + '">' + banner(p, app) +
      '<div class="px"><h3>' + esc(head) + '</h3>' + (more ? '<p class="ex">' + esc(p.excerpt) + '</p>' : '') + meta(p) + '</div></a>';
    observe(w);
    return w;
  }
  /* a notice in the list on news.html: one quiet row */
  function notice(p, i) {
    var w = wrap('nt', i);
    w.innerHTML = '<a class="nc" href="#/post/' + p.id + '" data-post="' + p.id + '"><span class="nb" aria-hidden="true">' + mi('bell') + '</span>' +
      '<span class="nx"><b>' + esc(p.title || p.excerpt) + '</b>' + (p.title && p.excerpt && p.excerpt !== p.title ? '<span>' + esc(p.excerpt) + '</span>' : '') + '</span>' +
      '<span class="nm">' + esc(ago(p.created)) + '</span></a>';
    observe(w);
    return w;
  }

  /* ---------- the notice strip ---------- */
  function ticker(el, p, onDismiss) {
    var parts = [[p.title, 'tk-t'], [p.excerpt && p.excerpt !== p.title ? p.excerpt : '', 'tk-e']].filter(function (x) { return x[0]; }),
      block = '<span class="tk-b">' + parts.map(function (x) { return '<span class="' + x[1] + '">' + esc(x[0]) + '</span><i class="tk-d" aria-hidden="true"></i>'; }).join('') + '</span>',
      plain = parts.map(function (x) { return x[0]; }).join('. '), main, track, raf = 0;
    if (el._ro) { el._ro.disconnect(); el._ro = null; }
    el.className = 'tick';
    el.hidden = false;
    el.innerHTML = '<span class="tk-cap l" aria-hidden="true">' + mi('bell') + '</span>' +
      '<a class="tk-main" href="#/post/' + p.id + '" data-post="' + p.id + '" aria-label="Notice: ' + esc(plain) + '. Open"><div class="tk-track" aria-hidden="true"></div></a>' +
      '<span class="tk-cap r"><button type="button" class="tk-x" aria-label="Dismiss notice" title="Dismiss">' + mi('close') + '</button></span>';
    main = el.querySelector('.tk-main');
    track = el.querySelector('.tk-track');
    /* The message is repeated until one group is wider than the strip, then the group is doubled and slid left by exactly
       one group, so the loop never shows a gap. The speed is fixed, so a long message simply takes longer to go round. */
    function fit() {
      var w, reps, g = '', i;
      if (!main.clientWidth) return;
      track.style.animation = 'none';
      track.innerHTML = '<div class="tk-g">' + block + '</div>';
      w = track.firstChild.offsetWidth || 1;
      reps = Math.max(1, Math.ceil((main.clientWidth + 40) / w));
      for (i = 0; i < reps; i++) g += block;
      track.innerHTML = '<div class="tk-g">' + g + '</div><div class="tk-g">' + g + '</div>';
      track.style.setProperty('--dur', Math.max(14, Math.round(w * reps / TICKER_SPEED)) + 's');
      void track.offsetWidth;
      track.style.animation = '';
    }
    function soon() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; fit(); }); }
    if ('ResizeObserver' in window) { el._ro = new ResizeObserver(soon); el._ro.observe(main); } else { soon(); addEventListener('resize', soon); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
    el.querySelector('.tk-x').onclick = function (e) { e.preventDefault(); e.stopPropagation(); if (onDismiss) onDismiss(p); };
  }
  var DIS_KEY = 'wishy:dismissed';
  function dismissed() { try { return JSON.parse(localStorage.getItem(DIS_KEY)) || []; } catch (e) { return []; } }
  function bar(el, list) {
    var gone = dismissed(), p, id;
    p = list.filter(function (x) { return x.type === 'notification' && gone.indexOf(x.id + ':' + x.updated) < 0; })[0];
    if (!p) { if (el._ro) { el._ro.disconnect(); el._ro = null; } el.hidden = true; el.innerHTML = ''; el.removeAttribute('data-pid'); return; }
    id = p.id + ':' + p.updated;
    if (el.getAttribute('data-pid') === id && !el.hidden) return; /* already showing this one: do not restart it */
    el.setAttribute('data-pid', id);
    ticker(el, p, function (q) {
      var d = dismissed(); d.push(q.id + ':' + q.updated);
      try { localStorage.setItem(DIS_KEY, JSON.stringify(d.slice(-50))); } catch (e) { /* storage unavailable: fine */ }
      bar(el, list);
    });
  }

  /* ---------- one post, opened: label, title, banner, then the text like a page ---------- */
  function detail(p, app, o) {
    var l = safe(p.link);
    o = o || {};
    return '<article class="pdt">' +
      '<div class="top"><a class="rb" href="' + esc(o.back || '#news') + '" aria-label="' + esc(o.backLabel || 'Back to news') + '">' + mi('back') + '</a>' + (o.all ? '<a class="btn sm t" href="news.html">All posts</a>' : '') + '</div>' +
      meta(p, true) + (p.title ? '<h1>' + esc(p.title) + '</h1>' : '') + banner(p, app, 'wide') +
      '<div class="pb">' + (p.html || '') + '</div>' +
      (l ? '<div class="pact"><a class="btn ink" href="' + esc(l) + '" target="_blank" rel="noopener">' + esc(p.button || 'Open') + mi('open') + '</a></div>' : '') + '</article>';
  }
  /* pictures inside a post are the author's own links; one that cannot be fetched is dropped instead of leaving a broken box */
  function harden(root) {
    [].forEach.call(root.querySelectorAll('.pb img'), function (im) {
      im.addEventListener('error', function () {
        im.remove();
        [].forEach.call(root.querySelectorAll('.pics'), function (g) { if (!g.querySelector('img')) g.remove(); });
      });
    });
  }

  /* ---------- the rail: drifts slowly one way, then back ---------- */
  function drift(rail) {
    var pos = 0, dir = 1, hold = 2400, last = 0, mine = -1, raf = 0, paused = false, onScreen = true, io = null;
    if (rail._d) rail._d();
    if (reduced) { rail._d = null; return; }
    function step(t) {
      var dt = last ? Math.min(50, t - last) : 16, max;
      raf = requestAnimationFrame(step);
      last = t;
      if (paused || !onScreen || document.hidden) return;
      max = rail.scrollWidth - rail.clientWidth;
      if (max < 12) return;
      if (Math.abs(rail.scrollLeft - mine) > 2.5) { pos = rail.scrollLeft; hold = 3500; } /* the visitor scrolled: wait */
      if (hold > 0) { hold -= dt; return; }
      pos += dir * dt * DRIFT_SPEED;
      if (pos >= max) { pos = max; dir = -1; hold = 2600; } else if (pos <= 0) { pos = 0; dir = 1; hold = 2600; }
      rail.scrollLeft = pos;
      mine = rail.scrollLeft;
    }
    function on() { paused = true; }
    function off() { paused = false; }
    function touch() { hold = 4500; }
    rail.addEventListener('pointerenter', on);
    rail.addEventListener('pointerleave', off);
    rail.addEventListener('focusin', on);
    rail.addEventListener('focusout', off);
    rail.addEventListener('touchstart', touch, { passive: true });
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; }); io.observe(rail); }
    raf = requestAnimationFrame(step);
    rail._d = function () {
      cancelAnimationFrame(raf);
      if (io) io.disconnect();
      rail.removeEventListener('pointerenter', on);
      rail.removeEventListener('pointerleave', off);
      rail.removeEventListener('focusin', on);
      rail.removeEventListener('focusout', off);
      rail.removeEventListener('touchstart', touch);
    };
  }
  function nudge(rail, dir) { rail.scrollBy({ left: dir * Math.max(240, rail.clientWidth * 0.8), behavior: reduced ? 'auto' : 'smooth' }); }

  window.WishyPosts = { esc: esc, safe: safe, mi: mi, live: live, appFor: appFor, card: card, notice: notice, ticker: ticker, bar: bar, detail: detail, harden: harden, drift: drift, nudge: nudge, observe: observe, ago: ago };
})();
