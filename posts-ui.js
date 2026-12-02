/* posts-ui.js (Patch 03): draws news, notices and posts. Shared by index.html and news.html.

   Calm on purpose, like the rest of the site:
   - A notice is one slim black strip with slowly running text (index.html only).
   - A blog card (Expressive Kit style): a dotted panel with a flower-shaped blob behind the post's picture, then a mono date
     and tag, the title, a line of text and a round arrow. The picture is the post's first image, else the app's icon, else a
     large initial. Both are transparent art, so they sit straight on the blob. A picture that fails falls back to the initial.
   - A note (notice or short update) is just one row: icon, small label, title, description, arrow. No thumbnail, no button.
   - An opened blog shows its picture once, at the top; the same picture is not repeated in the text.

   Needs the icon sprite of the page (notifications, arrow_back, arrow_forward, close, chevron_left, chevron_right, open_in_new).
   Plain ES5 on purpose, like the rest of the site, so older phones keep working. */
(function () {
  'use strict';

  var TICKER_SPEED = 70;    /* px per second: slow enough to read */
  var DRIFT_SPEED = 0.026;  /* px per millisecond, about 26px a second */
  var MS = { open: 'open_in_new', close: 'close', back: 'arrow_back', next: 'arrow_forward' };
  /* Material Symbols Rounded paths drawn inline, so they never depend on the page's sprite */
  var ICON = {
    campaign: '<svg class="mi" viewBox="0 -960 960 960" aria-hidden="true"><path d="M850-450h-90q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h90q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5ZM677-274q8-10 19.83-12 11.82-2 22.17 6l73 54q10 8 12 19.83 2 11.82-6 22.17-8 10-19.83 12-11.82 2-22.17-6l-73-54q-10-8-12-19.83-2-11.82 6-22.17Zm115-460-70 53q-10.35 8-22.17 6Q688-677 680-687q-8-10-6-22t12-20l70-53q10.35-8 22.17-6Q790-786 798-776q8 10 6 22t-12 20ZM210-360h-70q-24.75 0-42.37-17.63Q80-395.25 80-420v-120q0-24.75 17.63-42.38Q115.25-600 140-600h180l155-93q15-9 30-.06 15 8.93 15 26.06v374q0 17.13-15 26.06-15 8.94-30-.06l-155-93h-50v130q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63-8.5-8.62-8.5-21.37v-130Zm350 14v-268q27 24 43.5 58.5T620-480q0 41-16.5 75.5T560-346Z"/></svg>',
    article: '<svg class="mi" viewBox="0 -960 960 960" aria-hidden="true"><path d="M180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h600q24 0 42 18t18 42v600q0 24-18 42t-42 18H180Zm127-159h215q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H307q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Zm0-171h346q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H307q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Zm0-171h346q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H307q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Z"/></svg>',
    go: '<svg class="mi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M8.5 7H17v8.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  ICON.bell = ICON.campaign;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- small helpers ---------- */
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safe(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function mi(n) { return ICON[n] || '<svg class="mi" aria-hidden="true"><use href="#i-' + MS[n] + '"/></svg>'; }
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
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dateMono(iso) { var d = new Date(iso); return pad(d.getDate()) + ' \u00b7 ' + d.toLocaleDateString('en', { month: 'short' }).toUpperCase() + ' ' + d.getFullYear(); }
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

  /* ---------- the banner: dotted panel, a flower-shaped blob, the picture on top ---------- */
  /* The blob is a circle pushed in and out by a few cosine "petals". A shape is just a set of petal strengths ({8: .075} is
     an eight-petal flower), so two shapes can be blended by blending their strengths. That is how it changes shape smoothly. */
  var TAU = 6.2831853;
  var SHAPES = [{ 8: 0.075 }, { 6: 0.1 }, { 4: 0.075 }, { 9: 0.065 }, { 5: 0.09 }, { 3: 0.1, 6: 0.02 }, { 12: 0.05 }, { 7: 0.08 }, {}];
  var KS = [3, 4, 5, 6, 7, 8, 9, 12];
  var HOLD = 0.45, PERIOD = 6200; /* each shape is held for 45% of its time, then it melts into the next */
  function blobD(A, B, e) {
    var d = '', N = 96, i, j, t, r, k, amp;
    for (i = 0; i < N; i++) {
      t = i / N * TAU; r = 1;
      for (j = 0; j < KS.length; j++) { k = KS[j]; amp = (A[k] || 0) * (1 - e) + (B[k] || 0) * e; if (amp) r += amp * Math.cos(k * t); }
      r *= 0.9; d += (i ? 'L' : 'M') + (Math.cos(t) * r).toFixed(3) + ' ' + (Math.sin(t) * r).toFixed(3);
    }
    return d + 'Z';
  }
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  /* each post starts on a different shape, so a row of cards is never a row of copies */
  function blob(p) {
    var seed = (p.id || 0) % SHAPES.length;
    return '<svg class="blob" data-s="' + seed + '" viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true"><path d="' + blobD(SHAPES[seed], SHAPES[seed], 0) + '"/></svg>';
  }
  /* one shared animation loop for every blob on the page; blobs that are off screen are skipped */
  var blobIO = null, lastFrame = 0;
  function frame(now) {
    var els, i, el, t, idx, f, n = SHAPES.length;
    requestAnimationFrame(frame);
    if (document.hidden || now - lastFrame < 30) return; /* about 33 frames a second is plenty for a slow shape change */
    lastFrame = now;
    els = document.querySelectorAll('.blob');
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (!el._p) {
        el._p = el.firstChild; el._seed = +el.getAttribute('data-s') || 0; el._v = true;
        if ('IntersectionObserver' in window) {
          if (!blobIO) blobIO = new IntersectionObserver(function (es) { es.forEach(function (x) { x.target._v = x.isIntersecting; }); });
          blobIO.observe(el);
        }
      }
      if (!el._v) continue;
      t = (now + el._seed * 1900) / PERIOD; idx = Math.floor(t); f = t - idx;
      el._p.setAttribute('d', blobD(SHAPES[(idx + el._seed) % n], SHAPES[(idx + el._seed + 1) % n], f < HOLD ? 0 : ease((f - HOLD) / (1 - HOLD))));
    }
  }
  if (!reduced) requestAnimationFrame(frame);

  /* the dotted panel follows a mouse: a lit patch of dots under the pointer, and the blob leans a little towards it */
  var lastArt = null, pe = null, praf = 0;
  function calm(a) { a.style.removeProperty('--px'); a.style.removeProperty('--py'); }
  document.addEventListener('pointermove', function (e) {
    var a;
    if (e.pointerType === 'touch') return;
    a = e.target.closest ? e.target.closest('.art') : null;
    if (a !== lastArt) { if (lastArt) calm(lastArt); lastArt = a; }
    if (!a) return;
    pe = e;
    if (!praf) praf = requestAnimationFrame(function () {
      var r;
      praf = 0;
      if (!lastArt || !pe) return;
      r = lastArt.getBoundingClientRect();
      lastArt.style.setProperty('--mx', (pe.clientX - r.left) + 'px');
      lastArt.style.setProperty('--my', (pe.clientY - r.top) + 'px');
      lastArt.style.setProperty('--px', ((pe.clientX - r.left) / r.width - 0.5) * 2);
      lastArt.style.setProperty('--py', ((pe.clientY - r.top) / r.height - 0.5) * 2);
    });
  }, { passive: true });
  document.addEventListener('pointerleave', function () { if (lastArt) { calm(lastArt); lastArt = null; } }, true);

  /* ---------- loading placeholders: the same shapes as the real thing, so nothing jumps when it arrives ---------- */
  function skeleton(n, kind) {
    var h = '', i;
    for (i = 0; i < n; i++) h += kind === 'notes'
      ? '<div class="sk sk-n" aria-hidden="true"><i class="sk-c"></i><span><i></i><i></i></span></div>'
      : '<div class="sk" aria-hidden="true"><i class="sk-a"></i><i class="sk-l"></i><i class="sk-l s"></i></div>';
    return h;
  }
  /* the one picture a blog shows: its own first image, else the icon of the app it is about */
  function heroOf(p, app) {
    var pic = safe(p.images && p.images[0]), u = iconOf(app);
    if (pic) return { src: pic, cls: 'bp' };
    if (u) return { src: u, cls: 'bi' };
    return null;
  }
  function banner(p, app, cls) {
    var h = heroOf(p, app), inner;
    if (h) inner = '<img class="' + h.cls + '" src="' + esc(h.src) + '" alt="" decoding="async" data-l="' + initial(p) + '">';
    else inner = '<span class="bl" aria-hidden="true">' + initial(p) + '</span>';
    return '<div class="art' + (cls ? ' ' + cls : '') + '">' + blob(p) + inner + '</div>';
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
    var bits = [label(p), dateMono(p.created)];
    if (long && p.type === 'blog') bits.push(mins(p) + ' min read');
    if (p.pinned) bits.push('Pinned');
    return '<span class="pm"><time datetime="' + esc(p.created) + '" title="' + esc(new Date(p.created).toLocaleString()) + '">' + bits.map(esc).join(' \u00b7 ') + '</time></span>';
  }
  function wrap(cls, i) {
    var w = document.createElement('article');
    w.className = 'pcw rv' + (cls ? ' ' + cls : '');
    w.style.setProperty('--d', (0.05 + (i || 0) * 0.08) + 's');
    return w;
  }
  function card(p, app, i) {
    var head = p.title || p.excerpt || 'Update', more = p.title && p.excerpt && p.excerpt !== p.title, w = wrap('', i),
      tag = p.pinned ? 'Pinned' : app && app.name ? app.name : label(p);
    w.innerHTML = '<a class="pc" href="#/post/' + p.id + '" data-post="' + p.id + '">' + banner(p, app) +
      '<div class="px"><div class="pr"><time class="mono" datetime="' + esc(p.created) + '" title="' + esc(new Date(p.created).toLocaleString()) + '">' + esc(dateMono(p.created)) + '</time><span class="chip mono">' + esc(tag) + '</span></div>' +
      '<h3>' + esc(head) + '</h3>' +
      '<div class="pf2">' + (more ? '<p class="ex">' + esc(p.excerpt) + '</p>' : '<span></span>') + '<span class="go" aria-hidden="true">' + mi('go') + '</span></div></div></a>';
    observe(w);
    return w;
  }
  /* a note (notice or short update): one row, no thumbnail, no button. The row itself is the link. */
  function notice(p, i) {
    var w = wrap('nt', i), l = safe(p.link), more = p.title && p.excerpt && p.excerpt !== p.title,
      a = l ? 'href="' + esc(l) + '" target="_blank" rel="noopener"' : 'href="#/post/' + p.id + '" data-post="' + p.id + '"';
    w.innerHTML = '<a class="nc" ' + a + '><span class="nb" aria-hidden="true">' + mi(p.type === 'notification' ? 'campaign' : 'article') + '</span>' +
      '<span class="nx"><span class="nt2 mono">' + esc(label(p) + ' \u00b7 ' + ago(p.created)) + '</span><b>' + esc(p.title || p.excerpt) + '</b>' + (more ? '<span class="nd">' + esc(p.excerpt) + '</span>' : '') + '</span>' +
      '<span class="go" aria-hidden="true">' + mi('go') + '</span></a>';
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
    el.innerHTML = '<span class="tk-cap l" aria-hidden="true">' + mi('campaign') + '</span>' +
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

  /* ---------- one post, opened: label, title, the picture once, then the text like a page ---------- */
  /* the picture shown at the top is taken out of the text, so it is never shown twice */
  function bodyOf(p, src) {
    var d, imgs, pics, i, n;
    if (!src || !p.html) return p.html || '';
    d = document.createElement('div');
    d.innerHTML = p.html;
    imgs = d.querySelectorAll('img');
    for (i = 0; i < imgs.length; i++) if (imgs[i].getAttribute('src') === src) imgs[i].parentNode.removeChild(imgs[i]);
    pics = d.querySelectorAll('.pics');
    for (i = 0; i < pics.length; i++) {
      n = pics[i].querySelectorAll('img').length;
      if (!n) pics[i].parentNode.removeChild(pics[i]); else pics[i].className = 'pics n' + n;
    }
    return d.innerHTML;
  }
  function detail(p, app, o) {
    var l = safe(p.link), blog = p.type === 'blog', h = blog ? heroOf(p, app) : null;
    o = o || {};
    return '<article class="pdt' + (blog ? '' : ' plain') + '">' +
      '<div class="top"><a class="rb" href="' + esc(o.back || '#news') + '" aria-label="' + esc(o.backLabel || 'Back to news') + '">' + mi('back') + '</a>' + (o.all ? '<a class="nall" href="news.html">All posts' + mi('go') + '</a>' : '') + '</div>' +
      meta(p, true) + (p.title ? '<h1>' + esc(p.title) + '</h1>' : '') + (blog ? banner(p, app, 'wide') : '') +
      '<div class="pb">' + bodyOf(p, h && h.src) + '</div>' +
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

  window.WishyPosts = { skeleton: skeleton, esc: esc, safe: safe, mi: mi, live: live, appFor: appFor, card: card, notice: notice, ticker: ticker, bar: bar, detail: detail, harden: harden, drift: drift, nudge: nudge, observe: observe, ago: ago };
})();
