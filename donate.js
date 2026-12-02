(function () {
  'use strict';

  // Used if donate.json can't be loaded (e.g. opening the file straight from disk).
  var FALLBACK = {
    goal: 100, raised: 0, currency: '$', month: '',
    kofi: 'https://ko-fi.com/wishismachine',
    links: { discord: 'https://discord.com/invite/B5scEa987Y', youtube: 'https://www.youtube.com/@wishismachine', github: 'https://github.com/wishissue' },
    supporters: [],
    networks: [
      { id: 'trc20', name: 'Tron', tag: 'TRC20', coin: 'USDT', color: '#eb0029', address: 'TUn7M6syjxrgfcUskaxH7UdjnpUngh3fYp', qr: 'qr/trc20.svg', note: 'The cheapest way to send. Usually under a dollar in fees.', chips: [{ icon: 'bolt', text: 'Low fees' }, { icon: 'clock', text: 'About a minute' }, { icon: 'coin', text: 'Min 1 USDT' }] },
      { id: 'erc20', name: 'Ethereum', tag: 'ERC20', coin: 'USDT', color: '#627eea', address: '0x7c11cd045bb237e579e8ce58591313aff6f87781', qr: 'qr/erc20.svg', note: 'Network fees are higher, so it suits larger amounts.', chips: [{ icon: 'bolt', text: 'Higher fees' }, { icon: 'clock', text: 'A few minutes' }, { icon: 'coin', text: 'Min 1 USDT' }] }
    ]
  };

  // Material Symbols from the sprite in donate.html.
  var ICON = { coffee: 'local_cafe', bolt: 'bolt', star: 'star', trophy: 'trophy', clock: 'schedule', coin: 'paid', heart: 'favorite' };
  var NS = 'http://www.w3.org/2000/svg';
  function svg(name) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('class', 'i');
    s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS(NS, 'use');
    u.setAttribute('href', '#i-' + ICON[name]);
    s.appendChild(u);
    return s;
  }

  // Official Tron and Ethereum marks from the cryptocurrency-icons set (CC0), drawn in the page's own ink colour.
  var NET_ICON = {
    erc20: '<g fill-rule="evenodd"><path d="M16 32C7.163 32 0 24.837 0 16S7.163 0 16 0s16 7.163 16 16-7.163 16-16 16zm7.994-15.781L16.498 4 9 16.22l7.498 4.353 7.496-4.354zM24 17.616l-7.502 4.351L9 17.617l7.498 10.378L24 17.616z"/><g fill-rule="nonzero"><path fill-opacity=".298" d="M16.498 4v8.87l7.497 3.35zm0 17.968v6.027L24 17.616z"/><path fill-opacity=".801" d="M16.498 20.573l7.497-4.353-7.497-3.348z"/><path fill-opacity=".298" d="M9 16.22l7.498 4.353v-7.701z"/></g></g>',
    trc20: '<g fill-rule="evenodd"><path d="M16 0c8.837 0 16 7.163 16 16s-7.163 16-16 16S0 24.837 0 16 7.163 0 16 0zM7.5 7.257l7.595 19.112 10.583-12.894-3.746-3.562L7.5 7.257zm16.252 6.977l-7.67 9.344.983-8.133 6.687-1.21zM9.472 9.488l6.633 5.502-1.038 8.58L9.472 9.487zM21.7 11.083l2.208 2.099-6.038 1.093 3.83-3.192zM10.194 8.778l10.402 1.914-4.038 3.364-6.364-5.278z"/></g>',
    generic: '<circle cx="16" cy="16" r="14" fill="currentColor"/>'
  };

  var EASE = 'cubic-bezier(.05, .7, .1, 1)';

  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cfg, current = 0, qrCache = {}, copyTimer;

  function money(n) {
    var v = Math.round(n * 100) / 100;
    return cfg.currency + (v % 1 === 0 ? v : v.toFixed(2));
  }

  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } }

  /* ---------- Confetti ---------- */
  var COLORS = ['var(--pri)', 'var(--sec)', 'var(--ter)', 'var(--hl)', 'var(--pri-c)', 'var(--ok)'];

  function burst(x, y, count, hearts) {
    if (reduceMotion) return;
    count = count || 24;
    for (var i = 0; i < count; i++) {
      var el = document.createElement('div');
      el.className = 'bit';
      var size = 7 + Math.random() * 7;
      el.style.width = el.style.height = size + 'px';
      el.style.color = COLORS[(Math.random() * COLORS.length) | 0];
      var heart = hearts || Math.random() < 0.25;
      if (heart) { el.style.width = el.style.height = (size + 6) + 'px'; el.appendChild(svg('heart')); }
      else { el.style.background = 'currentColor'; el.style.borderRadius = Math.random() < 0.5 ? '50%' : '2px'; }
      (sheet.open ? sheet : document.body).appendChild(el);

      var angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      var speed = 90 + Math.random() * 190;
      var dx = Math.cos(angle) * speed, dy = Math.sin(angle) * speed;
      var rot = (Math.random() - 0.5) * 720;
      var anim = el.animate([
        { transform: 'translate(' + x + 'px,' + y + 'px) scale(.4) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(.1,.8,.3,1)' },
        { transform: 'translate(' + (x + dx) + 'px,' + (y + dy) + 'px) scale(1) rotate(' + (rot / 2) + 'deg)', opacity: 1, offset: 0.45, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: 'translate(' + (x + dx * 1.25) + 'px,' + (y + dy + 260 + Math.random() * 120) + 'px) scale(.7) rotate(' + rot + 'deg)', opacity: 0 }
      ], { duration: 1100 + Math.random() * 700, fill: 'forwards' });
      anim.onfinish = (function (node) { return function () { node.remove(); }; })(el);
    }
  }

  function burstFrom(el, count, hearts) {
    var r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, count, hearts);
  }

  /* ---------- Monthly goal ---------- */
  function renderGoal() {
    var goal = Math.max(Number(cfg.goal) || 0, 1);
    var raised = Math.max(Number(cfg.raised) || 0, 0);
    var pct = Math.min(raised / goal, 1);
    var left = Math.max(goal - raised, 0);

    $('goal-month').textContent = cfg.month || 'This month';
    $('goal-target').textContent = money(goal);
    $('meter').setAttribute('aria-valuenow', String(Math.round(pct * 100)));
    $('meter').classList.toggle('done', raised >= goal);
    $('goal-foot').textContent = raised >= goal
      ? 'Goal reached. Thank you!'
      : raised === 0
        ? ''
        : money(left) + ' to go';

    var fill = $('meter-fill');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { fill.style.width = (pct * 100) + '%'; });
    });
    if (raised >= goal) setTimeout(function () { burstFrom($('meter'), 36); }, reduceMotion ? 0 : 1700);

    if (reduceMotion) { $('goal-raised').textContent = money(raised); return; }
    var start = null, dur = 1200;
    function tick(ts) {
      if (start === null) start = ts;
      var t = Math.min((ts - start) / dur, 1), e = 1 - Math.pow(1 - t, 4);
      $('goal-raised').textContent = money(raised * e);
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Supporters ---------- */
  function hue(text) { var n = 0; for (var i = 0; i < text.length; i++) n = (n * 31 + text.charCodeAt(i)) % 360; return n; }

  function renderSupporters() {
    var list = (cfg.supporters || []).filter(Boolean).map(String);
    if (!list.length) return;
    var box = $('avatars');
    list.slice(0, 4).forEach(function (name) {
      var a = document.createElement('span');
      a.className = 'avatar';
      a.style.setProperty('--h', hue(name));
      a.title = name;
      a.textContent = name.trim().charAt(0).toUpperCase();
      box.appendChild(a);
    });
    var shown = list.slice(0, 3), more = list.length - shown.length;
    var names = shown.length > 1 ? shown.slice(0, -1).join(', ') + ' and ' + shown[shown.length - 1] : shown[0];
    $('thanks-text').textContent = 'Thank you ' + names + (more > 0 ? ' + ' + more : '');
    $('supporters').hidden = false;
  }

  /* ---------- Bottom sheet ---------- */
  var sheet = $('sheet'), opener = $('open-crypto');

  function scanAgain() {
    var w = $('qr-wrap');
    w.classList.remove('scanning');
    void w.offsetWidth;
    w.classList.add('scanning');
  }

  function openSheet() {
    sheet.showModal();
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(function () { requestAnimationFrame(function () { sheet.classList.add('open'); scanAgain(); }); });
  }

  function closeSheet() {
    if (!sheet.open) return;
    sheet.classList.remove('open');
    var finish = function () {
      sheet.close();
      document.documentElement.style.overflow = '';
      opener.focus({ preventScroll: true });
    };
    if (reduceMotion) finish(); else setTimeout(finish, 200);
  }

  /* ---------- Network picker ---------- */
  function buildTabs() {
    var seg = $('seg');
    seg.style.setProperty('--n', cfg.networks.length);
    cfg.networks.forEach(function (n, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.id = 'tab-' + n.id;
      b.setAttribute('aria-controls', 'pay');
      if (n.note) b.title = n.note;
      var ic = document.createElementNS(NS, 'svg');
      ic.setAttribute('class', 'net');
      ic.setAttribute('viewBox', '0 0 32 32');
      ic.setAttribute('fill', 'currentColor');
      ic.setAttribute('aria-hidden', 'true');
      ic.innerHTML = NET_ICON[n.id] || NET_ICON.generic;
      b.appendChild(ic);
      b.appendChild(document.createTextNode(n.name));
      b.addEventListener('click', function () { if (i !== current) select(i, true); });
      b.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var next = (current + d + cfg.networks.length) % cfg.networks.length;
        select(next, true);
        seg.querySelectorAll('button')[next].focus();
      });
      seg.appendChild(b);
    });
  }

  function loadQr(n) {
    if (qrCache[n.id]) return Promise.resolve(qrCache[n.id]);
    return fetch(n.qr).then(function (r) { if (!r.ok) throw new Error('qr'); return r.text(); })
      .then(function (s) { qrCache[n.id] = s; return s; });
  }

  function animateIn(el, frames) {
    if (reduceMotion || !el.animate) return;
    el.animate(frames, { duration: 400, easing: EASE });
  }

  function select(i, userAction) {
    current = i;
    var n = cfg.networks[i];

    $('seg').style.setProperty('--i', i);
    $('seg').querySelectorAll('button').forEach(function (b, idx) {
      b.setAttribute('aria-selected', idx === i ? 'true' : 'false');
      b.tabIndex = idx === i ? 0 : -1;
    });
    $('pay').setAttribute('aria-labelledby', 'tab-' + n.id);

    $('addr').textContent = n.address;
    var wt = $('warn-text');
    wt.textContent = '';
    var strong = document.createElement('strong');
    strong.textContent = 'Only ' + n.coin + ' on ' + n.name;
    wt.appendChild(strong);
    wt.appendChild(document.createTextNode(' (' + n.tag + ')'));
    resetCopy();
    if (userAction) animateIn($('addr'), [{ opacity: 0 }, { opacity: 1 }]);

    var box = $('qr');
    loadQr(n).then(function (text) {
      if (cfg.networks[current] !== n) return;
      box.innerHTML = text + '<div class="coin" aria-hidden="true"><span>₮</span></div>';
      var el = box.querySelector('svg');
      el.classList.add('code');
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', 'QR code for the ' + n.name + ' ' + n.coin + ' address');
    }).catch(function () {
      box.innerHTML = '<p class="net-note">QR code unavailable. Please copy the address instead.</p>';
    });

    if (userAction) {
      scanAgain();
      buzz(8);
    }
  }

  /* ---------- Copy ---------- */
  function resetCopy() {
    clearTimeout(copyTimer);
    $('copy').classList.remove('done');
    $('copy').querySelector('.copy-label').textContent = 'Copy address';
  }

  function selectAddr() {
    var r = document.createRange();
    r.selectNodeContents($('addr'));
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
  }

  function copyAddress() {
    var n = cfg.networks[current];
    function ok() {
      $('copy').classList.add('done');
      $('copy').querySelector('.copy-label').textContent = 'Copied';
      $('live').textContent = n.tag + ' address copied';
      burstFrom($('copy'), 26);
      buzz([12, 40, 12]);
      clearTimeout(copyTimer);
      copyTimer = setTimeout(resetCopy, 2600);
    }
    function legacy() {
      selectAddr();
      try { if (document.execCommand('copy')) ok(); } catch (e) { /* the address is selected, so touch-and-hold still works */ }
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(n.address).then(ok, legacy);
    } else { legacy(); }
  }

  /* ---------- Share ---------- */
  function sharePage(origin) {
    var data = { title: 'Support Wishissue', text: 'Free, ad-free apps by Wishissue.', url: location.href.split('#')[0] };
    if (navigator.share) { navigator.share(data).catch(function () { /* cancelled */ }); return; }
    function done() {
      $('live').textContent = 'Link copied';
      var sb = $('link-share');
      if (sb) { sb.classList.add('done'); sb.setAttribute('data-tip', 'Link copied'); setTimeout(function () { sb.classList.remove('done'); sb.setAttribute('data-tip', 'Share'); }, 2200); }
      burstFrom(origin, 20, true);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(data.url).then(done, function () {});
  }

  /* ---------- Start ---------- */
  function setLink(id, href) {
    var a = $(id);
    if (!a) return;
    if (href) a.href = href; else a.hidden = true;
  }

  function start(data) {
    cfg = data;
    $('kofi-link').href = cfg.kofi || FALLBACK.kofi;
    var l = cfg.links || {};
    setLink('link-discord', l.discord);
    setLink('link-youtube', l.youtube);
    setLink('link-github', l.github);
    ['discord', 'youtube', 'github'].forEach(function (k) { setHref('m-' + k, l[k]); setHref('f-' + k, l[k]); });

    buildTabs();
    select(0, false);
    renderGoal();
    renderSupporters();

    $('kofi-link').addEventListener('click', function (e) { burst(e.clientX, e.clientY, 18, true); buzz(10); });
    if ($('heart')) $('heart').addEventListener('click', function () { var h = $('heart'); h.classList.remove('beat'); void h.offsetWidth; h.classList.add('beat'); burstFrom(h, 16, true); buzz([10, 30, 10]); });
    $('link-share').addEventListener('click', function () { sharePage($('link-share')); });

    opener.addEventListener('click', openSheet);
    $('close').addEventListener('click', closeSheet);
    sheet.addEventListener('cancel', function (e) { e.preventDefault(); closeSheet(); });
    sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
    $('copy').addEventListener('click', copyAddress);
    $('addr').addEventListener('focus', selectAddr);
  }

  /* Theme toggle: handled by theme.js, shared with every page. */

  /* ---------- Menu (same behaviour as the home page) ---------- */
  function initMenu() {
    var lg = $('lg'), dr = $('drop'), sc = $('scrim');
    function set(o) { dr.classList.toggle('open', o); sc.classList.toggle('open', o); lg.setAttribute('aria-expanded', o); lg.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); }
    lg.addEventListener('click', function (e) { e.stopPropagation(); set(!dr.classList.contains('open')); });
    dr.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('click', function (e) { if (!dr.contains(e.target)) set(false); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && dr.classList.contains('open')) { set(false); lg.focus(); } });
  }

  /* ---------- Shapes, footer ---------- */
  // Expressive Kit shape maths: r = 1 + a*cos(n*t), scaled by s
  function flowerPath(n, a, s) { var d = '', N = 120, i, t, r; for (i = 0; i < N; i++) { t = i / N * 6.2831853; r = (1 + a * Math.cos(n * t)) * s; d += (i ? 'L' : 'M') + (Math.cos(t) * r).toFixed(3) + ' ' + (Math.sin(t) * r).toFixed(3); } return d + 'Z'; }
  function initShapes() {
    [].forEach.call(document.querySelectorAll('path[data-ck]'), function (p) { var v = p.getAttribute('data-ck').split(','); p.setAttribute('d', flowerPath(+v[0], +v[1], +v[2])); });
  }
  function setHref(id, href) { var a = $(id); if (a && /^https?:\/\//i.test(href || '')) a.href = href; }
  function initFooter() {
    $('made').textContent = '\u00a9 ' + new Date().getFullYear() + ' Wishissue';
    loadApps().then(renderApps);
    var wm = document.querySelector('.wm');
    if (!wm || !window.matchMedia('(hover: hover)').matches || reduceMotion) return;
    wm.innerHTML = wm.textContent.split('').map(function (c) { return '<span>' + c + '</span>'; }).join('');
    var ws = [].slice.call(wm.children);
    addEventListener('pointermove', function (e) {
      var b = wm.getBoundingClientRect();
      if (e.clientY < b.top - 120 || e.clientY > b.bottom + 120) { ws.forEach(function (s) { s.style.transform = ''; }); return; }
      ws.forEach(function (s) { var r = s.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2)), k = Math.max(0, 1 - d / 160); s.style.transform = 'translateY(' + (-k * 26).toFixed(1) + 'px) scale(' + (1 + k * 0.18).toFixed(3) + ')'; });
    }, { passive: true });
  }


  /* ---------- Apps (footer list) ----------
     Same data as the home page: data/catalog.json, then the copy the home page saved in this
     browser, then site.json, then a built-in list, so the list is never empty. */
  var APPS_FALLBACK = [
    { slug: 'wishyclip', name: 'WishyClip', iconUrl: 'https://raw.githubusercontent.com/wishissue/WishyClip/main/images/icon.png' },
    { slug: 'wishtube', name: 'WishTube', iconUrl: 'https://raw.githubusercontent.com/wishissue/wishtube/master/wishtube.svg' },
    { slug: 'wishybrowser', name: 'WishyBrowser', iconUrl: 'https://raw.githubusercontent.com/wishissue/WishyBrowser/main/images/icon.svg' },
    { slug: 'wishwa', name: 'Wishwa', iconUrl: 'https://raw.githubusercontent.com/wishissue/wishwa/main/wishwa.svg' },
    { slug: 'telewish', name: 'Telewish', iconUrl: 'https://raw.githubusercontent.com/wishissue/telewish/main/telewish.svg' },
    { slug: 'wishifiles', name: 'Wishi Files', iconUrl: 'https://raw.githubusercontent.com/wishissue/wishifiles/main/images/wishifiles1.svg' }
  ];
  function okList(a) { return Array.isArray(a) && a.length && a.every(function (x) { return x && x.slug && x.name; }); }
  function loadApps() {
    return fetch('data/catalog.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (c) { if (!okList(c && c.apps)) throw 0; return c.apps; })
      .catch(function () {
        try { var saved = JSON.parse(localStorage.getItem('wishy:catalog:v2')); if (okList(saved && saved.apps)) return saved.apps; } catch (e) { /* none saved */ }
        return fetch('site.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (s) {
          var hide = s.hide || [], ov = s.overrides || {};
          var list = (s.order || s.include || []).filter(function (n) { return hide.indexOf(n) < 0; }).map(function (n) {
            var known = APPS_FALLBACK.filter(function (a) { return a.slug === n.toLowerCase(); })[0] || {};
            return { slug: n.toLowerCase(), name: (ov[n] && ov[n].name) || known.name || n, iconUrl: known.iconUrl || '' };
          });
          if (!okList(list)) throw 0;
          return list;
        });
      })
      .catch(function () { return APPS_FALLBACK; });
  }
  function appHref(a) { return 'index.html#/app/' + encodeURIComponent(a.slug); }
  function renderApps(apps) {
    var f = $('fapps');
    if (f) {
      f.textContent = '';
      apps.forEach(function (a) { var l = document.createElement('a'); l.href = appHref(a); l.textContent = a.name; f.appendChild(l); });
    }
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    var els = document.querySelectorAll('.rv');
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    els.forEach(function (e) { io.observe(e); });
  }

  initShapes();
  initMenu();
  initFooter();
  initReveal();

  fetch('donate.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('config'); return r.json(); })
    .then(start)
    .catch(function () { start(FALLBACK); });
})();
