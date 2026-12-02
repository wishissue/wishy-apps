/*
 * posts.js (v1.0): turns compose.md into a post, an edit or a delete, then cleans up.
 *
 *   1. Reads compose.md. An empty template does nothing.
 *   2. Adds / edits / deletes in data/posts.json (numbers are never reused).
 *   3. Removes expired posts.
 *   4. Rewrites POSTS.md (the list of numbers) and feed.xml.
 *   5. Resets compose.md to the blank template.
 *
 * If compose.md has a mistake, nothing is changed and compose.md is left as it is,
 * so you can fix it and push again. The error is shown in the red run in the Actions tab.
 *
 * Run by hand:  node scripts/posts.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { loadConfig, readJSON, writeIfChanged, ROOT } = require('./lib/config.js');
const { buildFeed } = require('./lib/feed.js');
const posts = require('./lib/posts.js');

const file = (...p) => path.join(ROOT, ...p);

function main() {
  const config = loadConfig();
  const composeText = fs.existsSync(file('compose.md')) ? fs.readFileSync(file('compose.md'), 'utf8') : '';
  const storeIn = posts.normalizeStore(readJSON(file('data', 'posts.json'), null));

  const result = posts.apply(storeIn, composeText);
  const store = result.store;
  const lines = result.log.slice();
  for (const p of posts.prune(store)) lines.push(`Expired and removed #${p.id}: ${p.title || p.excerpt}`);

  const catalog = readJSON(file('data', 'catalog.json'), { apps: [] });
  const releases = readJSON(file('data', 'releases.json'), { repos: {} });

  writeIfChanged(file('data', 'posts.json'), JSON.stringify(store, null, 2) + '\n');
  // Same data as a script, so the page also works when index.html is opened straight from disk (file://).
  writeIfChanged(file('data', 'posts.js'), 'window.WISHY_POSTS = ' + JSON.stringify(store) + ';\n');
  writeIfChanged(file('POSTS.md'), posts.indexMarkdown(store));
  writeIfChanged(file('feed.xml'), buildFeed(config, catalog.apps || [], releases.repos || {}, posts.ordered(store)));
  // Reset only after everything above worked.
  if (result.acted) writeIfChanged(file('compose.md'), posts.TEMPLATE);

  const summary = lines.length ? lines.join('\n') : 'compose.md is empty, nothing to post.';
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### Posts\n\n' + lines.map((l) => `- ${l}`).join('\n') + '\n'); } catch (err) { /* summary is optional */ }
  }
}

try {
  main();
} catch (err) {
  console.error(`::error title=compose.md has a problem::${err.message}`);
  console.error(err.message);
  process.exit(1);
}
