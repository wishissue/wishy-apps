/*
 * markdown.js (v1.0): a tiny, safe Markdown-to-HTML converter for posts.
 *
 * Safe by construction: ALL text is escaped first, then only a fixed set of tags is added.
 * Raw HTML in a post is shown as plain text. Links and images must start with http:// or https://.
 *
 * Supports: # ## ### headings, paragraphs, **bold**, *italic*, `code`, ``` code blocks ```,
 * - bullet and 1. numbered lists, > quotes, --- lines, [text](url), ![alt](url), bare links.
 */
'use strict';

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const isUrl = (u) => /^https?:\/\/[^\s"'<>`]+$/i.test(u);

function inline(raw) {
  const stash = [];
  const keep = (html) => { stash.push(html); return `\u0000${stash.length - 1}\u0000`; };
  let s = String(raw).replace(/\u0000/g, '');

  // Code first, so nothing inside it is changed.
  s = s.replace(/`([^`\n]+)`/g, (m, code) => keep(`<code>${esc(code)}</code>`));
  // Images, then links. The pieces are escaped as they are stashed.
  s = s.replace(/!\[([^\]\n]*)\]\(\s*([^)\s]+)\s*\)/g, (m, alt, url) =>
    isUrl(url) ? keep(`<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy" decoding="async">`) : m);
  s = s.replace(/\[([^\]\n]+)\]\(\s*([^)\s]+)\s*\)/g, (m, text, url) =>
    isUrl(url) ? keep(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${inline(text)}</a>`) : m);
  // Bare links.
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<>"'`)]+[^\s<>"'`).,;:!?])/g, (m, pre, url) =>
    pre + keep(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`));

  s = esc(s);
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
       .replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)/g, '$1<em>$2</em>')
       .replace(/(^|[^\w])_([^_\s][^_\n]*?)_(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => stash[+i]);
}

function toHtml(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let para = [];
  let list = null; // { tag, items }
  let quote = [];

  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join('\n')).replace(/\n/g, '<br>')}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; } };
  const flushQuote = () => { if (quote.length) { out.push(`<blockquote>${inline(quote.join('\n')).replace(/\n/g, '<br>')}</blockquote>`); quote = []; } };
  const flushAll = () => { flushPara(); flushList(); flushQuote(); };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;
    if ((m = line.match(/^```/))) {
      flushAll();
      const code = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
    } else if (!line.trim()) {
      flushAll();
    } else if ((m = line.match(/^(#{1,3})\s+(.+)$/))) {
      flushAll();
      const level = m[1].length === 1 ? 3 : 4; // the page's own h1/h2 are big, so posts start at h3
      out.push(`<h${level}>${inline(m[2].trim())}</h${level}>`);
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flushAll();
      out.push('<hr>');
    } else if ((m = line.match(/^\s*[-*+]\s+(.+)$/))) {
      flushPara(); flushQuote();
      if (!list || list.tag !== 'ul') { flushList(); list = { tag: 'ul', items: [] }; }
      list.items.push(m[1]);
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.+)$/))) {
      flushPara(); flushQuote();
      if (!list || list.tag !== 'ol') { flushList(); list = { tag: 'ol', items: [] }; }
      list.items.push(m[1]);
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      flushPara(); flushList();
      quote.push(m[1]);
    } else {
      flushList(); flushQuote();
      para.push(line);
    }
  }
  flushAll();
  return out.join('\n');
}

// Plain text version, for list previews and feed summaries.
function toText(markdown, max) {
  let t = String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^[#>\-*+\d.)\s]+/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (max && t.length > max) t = t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  return t;
}

module.exports = { toHtml, toText, esc, isUrl };
