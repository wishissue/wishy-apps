/*
 * feed.js (v1.0): builds feed.xml (Atom) from app releases and posts.
 * Releases show as plain entries. Posts show as full posts: formatted text and pictures.
 */
'use strict';

const { esc } = require('./markdown.js');
const { norm } = require('./catalog.js');

const FEED_ITEMS = 40;
const xmlSafe = (s) => String(s || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '');

function buildFeed(config, apps, releasesBySlug, posts) {
  const nameOf = new Map(apps.map((a) => [a.slug, a.name]));
  const site = config.siteUrl;
  const items = [];

  for (const [slug, list] of Object.entries(releasesBySlug || {})) {
    if (!nameOf.has(slug)) continue;
    const appName = nameOf.get(slug);
    for (const r of list) {
      const title = r.title || r.tag;
      const shown = norm(title).includes(norm(appName)) ? title : `${appName} ${title}`; // never "WishyClip WishyClip 1.2"
      items.push({ id: r.url, title: shown, url: r.url, date: r.date, updated: r.date, text: r.body || 'New release.', category: 'release' });
    }
  }
  for (const p of posts || []) {
    const url = `${site}#/post/${p.id}`;
    const more = p.link ? `<p><a href="${esc(p.link)}">${esc(p.button || 'Read more')}</a></p>` : '';
    items.push({
      id: `${site}#/post/${p.id}`, title: p.title || p.excerpt, url, date: p.created, updated: p.updated || p.created,
      html: (p.html || '') + more, text: p.excerpt, category: p.type,
    });
  }

  const valid = (d) => !Number.isNaN(new Date(d).getTime());
  for (let i = items.length - 1; i >= 0; i--) {
    if (!valid(items[i].date)) items.splice(i, 1);
    else if (!valid(items[i].updated)) items[i].updated = items[i].date;
  }
  items.sort((a, b) => new Date(b.date) - new Date(a.date) || a.id.localeCompare(b.id));
  const top = items.slice(0, FEED_ITEMS);
  const title = config.raw.title || config.owner;
  const updated = top.length ? new Date(Math.max(...top.map((i) => new Date(i.updated).getTime()))).toISOString() : '1970-01-01T00:00:00.000Z';

  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${esc(title)} updates</title>
  <subtitle>News and new releases from free, open source ${esc(title)} apps.</subtitle>
  <link href="${esc(site)}"/>
  <link rel="self" type="application/atom+xml" href="${esc(site)}feed.xml"/>
  <id>${esc(site)}</id>
  <updated>${updated}</updated>
  <author><name>${esc(title)}</name></author>
${top.map((i) => `  <entry>
    <title>${esc(xmlSafe(i.title))}</title>
    <link href="${esc(i.url)}"/>
    <id>${esc(i.id)}</id>
    <published>${new Date(i.date).toISOString()}</published>
    <updated>${new Date(i.updated).toISOString()}</updated>
    <category term="${esc(i.category)}"/>
${i.html
    ? `    <summary type="text">${esc(xmlSafe(i.text))}</summary>\n    <content type="html">${esc(xmlSafe(i.html))}</content>`
    : `    <content type="text">${esc(xmlSafe(i.text))}</content>`}
  </entry>`).join('\n')}
</feed>
`;
}

module.exports = { buildFeed };
