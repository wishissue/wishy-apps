/*
 * posts.js (v1.0): reads compose.md and keeps data/posts.json.
 *
 * Every post gets a number (#1, #2, ...). Numbers are never reused, so "delete #3"
 * always means the same post. Notifications expire by themselves.
 */
'use strict';

const { toHtml, toText, isUrl, esc } = require('./markdown.js');

const VERSION = '1.0';
const KNOWN_TYPES = ['blog', 'notification', 'post'];
const DEFAULT_EXPIRY_DAYS = { notification: 14 };
const LIMITS = { title: 120, body: 20000, images: 12, button: 30 };
const DAY = 86400000;
// Colour themes a blog can wear (its card and its page). Keep in sync with THEMES in posts-ui.js and .bt-* in style.css.
const THEMES = ['ocean', 'coral', 'sage', 'plum', 'sun', 'teal', 'rose', 'berry'];

const TEMPLATE = `# Wishy compose v${VERSION}
# Fill this in, commit it to main, and the site does the rest. The file then resets itself.
# Lines starting with # are ignored. Leave a field empty to skip it.
#
# type:     blog | notification | post     (post = short update, like a tweet)
# title:    needed for a blog, optional for the others
# pin:      yes keeps it at the top
# theme:    blog colours: ocean | coral | sage | plum | sun | teal | rose | berry
#           Empty = picked for you, so every blog looks different from the last.
# expires:  a number of days, a date like 2026-12-31, or never.
#           Empty = notifications vanish after 14 days, everything else stays.
# link:     optional button link (and button: its label)
# images:   one image link per line, each starting with "- ". Images are never copied.
# delete:   post numbers to remove, like  delete: #3, #5
# edit:     a post number to change. Only the fields you fill in are changed.
# The text goes under the --- line. Markdown works: **bold**, *italic*, [link](https://...),
# ## heading, - list, > quote, ![picture](https://...)

type: post
title:
pin: no
theme:
expires:
link:
button:
images:
-
-
delete:
edit:

---

`;

/* ---------- reading compose.md ---------- */

function parseCompose(text) {
  const src = String(text || '').replace(/\r\n?/g, '\n');
  const cut = src.search(/^---[ \t]*$/m);
  const head = (cut < 0 ? src : src.slice(0, cut)).split('\n');
  const body = cut < 0 ? '' : src.slice(cut).replace(/^---[ \t]*\n?/, '').trim();

  const f = { type: '', title: '', pin: '', theme: '', expires: '', link: '', button: '', images: [], delete: '', edit: '' };
  let inImages = false;
  for (const raw of head) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const kv = line.match(/^([a-zA-Z]+)\s*:\s*(.*)$/);
    if (kv && Object.prototype.hasOwnProperty.call(f, kv[1].toLowerCase())) {
      const key = kv[1].toLowerCase();
      inImages = key === 'images';
      if (key === 'images') { if (kv[2].trim()) f.images.push(kv[2].trim()); }
      else f[key] = kv[2].trim();
      continue;
    }
    const item = line.match(/^[-*]\s*(.*)$/);
    if (inImages && item) { if (item[1].trim()) f.images.push(item[1].trim()); continue; }
    throw new Error(`Line not understood: "${line.slice(0, 60)}". Fields look like  title: Hello  and images look like  - https://...`);
  }
  return { fields: f, body };
}

const numbersIn = (s) => [...new Set((String(s).match(/\d+/g) || []).map(Number))];

/* ---------- storage ---------- */

function emptyStore() { return { schema: 1, next: 1, posts: [] }; }

function normalizeStore(raw) {
  const s = raw && Array.isArray(raw.posts) ? raw : emptyStore();
  const maxId = s.posts.reduce((m, p) => Math.max(m, p.id || 0), 0);
  return { schema: 1, next: Math.max(Number(s.next) || 1, maxId + 1), posts: s.posts };
}

function expiryFrom(value, type, now) {
  const v = String(value || '').trim().toLowerCase();
  if (!v) return DEFAULT_EXPIRY_DAYS[type] ? new Date(now + DEFAULT_EXPIRY_DAYS[type] * DAY).toISOString() : null;
  if (v === 'never' || v === 'no' || v === 'none') return null;
  if (/^\d+$/.test(v)) return new Date(now + Number(v) * DAY).toISOString();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const d = Date.parse(v + 'T23:59:59Z');
    if (!Number.isNaN(d)) return new Date(d).toISOString();
  }
  throw new Error(`"expires: ${value}" is not a number of days, a date like 2026-12-31, or "never".`);
}

const yes = (v) => /^(y|yes|true|1|on)$/i.test(String(v).trim());

function checkImages(list) {
  const out = list.filter(Boolean);
  for (const u of out) if (!isUrl(u)) throw new Error(`Image link must start with http:// or https:// : ${u.slice(0, 60)}`);
  if (out.length > LIMITS.images) throw new Error(`At most ${LIMITS.images} images per post.`);
  return out;
}

function checkTheme(v) {
  const t = String(v || '').trim().toLowerCase();
  if (!t || t === 'auto') return '';
  if (!THEMES.includes(t)) throw new Error(`theme "${v}" is not one of: ${THEMES.join(', ')} (or leave it empty).`);
  return t;
}

function checkLink(u) {
  if (u && !isUrl(u)) throw new Error(`link must start with http:// or https:// : ${u.slice(0, 60)}`);
  return u;
}

// Renders everything a page or feed needs from the source fields.
function finish(p) {
  const imageHtml = p.images.length
    ? `<div class="pics n${Math.min(p.images.length, 4)}">${p.images.map((u, i) => `<img src="${esc(u)}" alt="${esc((p.title || 'Image') + ' ' + (i + 1))}" loading="lazy" decoding="async">`).join('')}</div>`
    : '';
  p.html = [toHtml(p.body), imageHtml].filter(Boolean).join('\n');
  p.excerpt = toText(p.body, 180) || p.title;
  return p;
}

/* ---------- applying a compose file ---------- */

function apply(storeIn, composeText, nowMs) {
  const store = normalizeStore(JSON.parse(JSON.stringify(storeIn)));
  const { fields: f, body } = parseCompose(composeText);
  const log = [];
  const now = nowMs || Date.now();

  const toDelete = numbersIn(f.delete);
  const toEdit = numbersIn(f.edit);
  if (toEdit.length > 1) throw new Error('edit: takes one post number at a time.');
  const wantsNew = !toEdit.length && (f.title || body || f.images.length);
  if (toEdit.length && toDelete.includes(toEdit[0])) throw new Error(`Post #${toEdit[0]} is both deleted and edited.`);

  if (!toDelete.length && !toEdit.length && !wantsNew) return { store, log, acted: false };

  for (const id of toDelete) {
    const at = store.posts.findIndex((p) => p.id === id);
    if (at < 0) log.push(`#${id} was not found (already gone?).`);
    else { log.push(`Deleted #${id}: ${store.posts[at].title || store.posts[at].excerpt}`); store.posts.splice(at, 1); }
  }

  if (f.type && !/^[a-z][a-z0-9-]{0,19}$/i.test(f.type)) throw new Error(`type "${f.type}" should be one word like blog, notification or post.`);

  if (toEdit.length) {
    const p = store.posts.find((x) => x.id === toEdit[0]);
    if (!p) throw new Error(`Cannot edit #${toEdit[0]}: no such post.`);
    if (f.type) p.type = f.type.toLowerCase();
    if (f.title) p.title = f.title.slice(0, LIMITS.title);
    if (body) p.body = body.slice(0, LIMITS.body);
    if (f.images.length) p.images = checkImages(f.images);
    if (f.link) p.link = checkLink(f.link);
    if (f.button) p.button = f.button.slice(0, LIMITS.button);
    if (f.pin) p.pinned = yes(f.pin);
    if (f.theme) { const t = checkTheme(f.theme); if (t) p.theme = t; else delete p.theme; }
    if (f.expires) p.expires = expiryFrom(f.expires, p.type, now);
    if (p.type === 'blog' && !p.title) throw new Error('A blog needs a title.');
    p.updated = new Date(now).toISOString();
    finish(p);
    log.push(`Edited #${p.id}: ${p.title || p.excerpt}`);
  } else if (wantsNew) {
    const type = (f.type || 'post').toLowerCase();
    if (type === 'blog' && !f.title) throw new Error('A blog needs a title.');
    if (!f.title && !body) throw new Error('Nothing to post: add a title or some text under the --- line.');
    const iso = new Date(now).toISOString();
    const p = finish({
      id: store.next,
      type,
      title: f.title.slice(0, LIMITS.title),
      body: body.slice(0, LIMITS.body),
      images: checkImages(f.images),
      link: checkLink(f.link),
      button: (f.button || '').slice(0, LIMITS.button),
      pinned: yes(f.pin),
      ...(checkTheme(f.theme) ? { theme: checkTheme(f.theme) } : {}),
      created: iso,
      updated: iso,
      expires: expiryFrom(f.expires, type, now),
    });
    store.next += 1;
    store.posts.push(p);
    log.push(`Created #${p.id} (${p.type}): ${p.title || p.excerpt}${p.expires ? ` - expires ${p.expires.slice(0, 10)}` : ''}`);
  }
  return { store, log, acted: true };
}

// Remove expired posts. Returns the removed ones so they can be reported.
function prune(store, nowMs) {
  const now = nowMs || Date.now();
  const gone = store.posts.filter((p) => p.expires && Date.parse(p.expires) <= now);
  store.posts = store.posts.filter((p) => !gone.includes(p));
  return gone;
}

// Newest first, pinned on top.
function ordered(store) {
  return store.posts.slice().sort((a, b) =>
    (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || Date.parse(b.created) - Date.parse(a.created) || b.id - a.id);
}

// A human list so you can see which number to delete.
function indexMarkdown(store) {
  const rows = ordered(store).map((p) =>
    `| #${p.id} | ${p.type}${p.pinned ? ' (pinned)' : ''} | ${(p.title || p.excerpt).replace(/\|/g, '/').slice(0, 70)} | ${p.created.slice(0, 10)} | ${p.expires ? p.expires.slice(0, 10) : 'never'} |`);
  return `# Posts

Auto-generated. To remove one, put its number in compose.md, like \`delete: #3\`.

${rows.length ? `| No. | Type | Title | Posted | Expires |\n| --- | --- | --- | --- | --- |\n${rows.join('\n')}` : '_No posts yet._'}
`;
}

module.exports = { VERSION, TEMPLATE, parseCompose, apply, prune, ordered, emptyStore, normalizeStore, indexMarkdown, KNOWN_TYPES, THEMES };
