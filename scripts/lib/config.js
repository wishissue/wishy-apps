/* config.js: reads site.json (shared by build.js and posts.js). */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');

function readJSON(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (err) { return fallback; }
}

function loadConfig() {
  const raw = readJSON(path.join(ROOT, 'site.json'), null);
  if (!raw) throw new Error('site.json is missing or is not valid JSON.');
  const owner = String(raw.owner || '').trim();
  if (!owner) throw new Error('site.json needs an "owner" (your GitHub username).');
  const lower = (list) => new Set((Array.isArray(list) ? list : []).map((s) => String(s).toLowerCase()));
  const overrides = {};
  for (const [k, v] of Object.entries(raw.overrides || {})) overrides[k.toLowerCase()] = v || {};
  return {
    raw,
    owner,
    siteUrl: String(raw.siteUrl || `https://${owner.toLowerCase()}.github.io/wishy-apps/`).replace(/\/?$/, '/'),
    include: (Array.isArray(raw.include) ? raw.include : []).map(String),
    hide: lower(raw.hide),
    order: (Array.isArray(raw.order) ? raw.order : []).map((s) => String(s).toLowerCase()),
    overrides,
  };
}


// Write only when the text differs. Returns true when the file changed.
function writeIfChanged(p, text) {
  let prev = null;
  try { prev = fs.readFileSync(p, 'utf8'); } catch (err) { /* first run */ }
  if (prev === text) return false;
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
  return true;
}

module.exports = { loadConfig, readJSON, writeIfChanged, ROOT };
