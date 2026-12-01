/*
 * build.js (v2.0): the whole "backend" in one file.
 *
 * What it does, in order:
 *   1. Lists the public repos of the owner in site.json.
 *   2. Keeps a repo only if it contains .github/workflows/wishy-publish.yml
 *      (or is listed in "include" in site.json). Only the owner can add that file,
 *      so nobody else can put an app on the site.
 *   3. Reads each kept repo from GitHub once (releases, files, README).
 *   4. Writes everything the site and the RSS feed need:
 *        data/catalog.json   what the website loads (one small file)
 *        data/releases.json  release history the feed is built from
 *        feed.xml            the Atom/RSS feed
 *
 * Rules that keep it stable:
 *   - Everything is rebuilt from scratch each run, so removed apps, deleted releases
 *     and dead image links disappear on their own.
 *   - If GitHub fails for one repo (rate limit, outage), that repo's last good data is
 *     kept. Only a clear "not found" or "no marker file" removes an app.
 *   - Images are never downloaded. Only their GitHub addresses are stored.
 *   - Files are written only when something really changed.
 *
 * Run it by hand:  node scripts/build.js        (Node 18 or newer)
 * Environment:     GITHUB_TOKEN (optional, raises the API limit)
 *                  GITHUB_API / GITHUB_RAW (only used by tests)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { buildApp, RAW } = require('./lib/catalog.js');
const { loadConfig, readJSON, writeIfChanged } = require('./lib/config.js');
const { buildFeed } = require('./lib/feed.js');
const posts = require('./lib/posts.js');

const VERSION = '2.5';
const SCHEMA = 2;
const MARKER = '.github/workflows/wishy-publish.yml';
const API = process.env.GITHUB_API || 'https://api.github.com';
const ROOT = path.join(__dirname, '..');
const RELEASES_PER_APP = 10;
const BODY_MAX = 1500;
const HEARTBEAT_DAYS = 20;

const file = (...p) => path.join(ROOT, ...p);

/* ---------- GitHub access ---------- */

class GitHubError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function gh(apiPath) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'wishy-apps-build',
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(API + apiPath, { headers, signal: AbortSignal.timeout(20000) });
      if (res.ok) return res.json();
      // 4xx other than rate limits are answers, not outages: do not retry.
      const limited = (res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0';
      lastErr = new GitHubError(`GitHub returned ${res.status} for ${apiPath}`, limited ? 429 : res.status);
      if (res.status < 500 && !limited) throw lastErr;
      if (limited) throw lastErr;
    } catch (err) {
      lastErr = err;
      if (err instanceof GitHubError && err.status < 500) throw err;
    }
    await new Promise((r) => setTimeout(r, attempt * 1500));
  }
  throw lastErr;
}

async function fetchText(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    return res.ok ? await res.text() : '';
  } catch (err) {
    return '';
  }
}

const notFound = (err) => err && (err.status === 404 || err.status === 409);

/* ---------- small file helpers ---------- */

/* ---------- discovery ---------- */

async function listRepos(owner) {
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await gh(`/users/${encodeURIComponent(owner)}/repos?per_page=100&sort=updated&page=${page}`);
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

// 'yes' | 'no' | 'unknown'. Only a clean 404 counts as "no".
async function hasMarker(repo) {
  try {
    await gh(`/repos/${repo.full_name}/contents/${MARKER}`);
    return 'yes';
  } catch (err) {
    return notFound(err) ? 'no' : 'unknown';
  }
}

async function discover(config, previousSlugs) {
  const repos = await listRepos(config.owner);
  const byName = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
  const wanted = new Map(); // slug -> { repo, via }

  const candidates = repos.filter((r) => !r.fork && !r.archived && !r.disabled && !r.private &&
    !config.hide.has(r.name.toLowerCase()) && r.name.toLowerCase() !== 'wishy-apps');

  let cursor = 0;
  const workers = Array.from({ length: 6 }, async () => {
    while (cursor < candidates.length) {
      const repo = candidates[cursor++];
      const slug = repo.name.toLowerCase();
      const answer = await hasMarker(repo);
      if (answer === 'yes') wanted.set(slug, { repo, via: 'workflow' });
      else if (answer === 'unknown' && previousSlugs.has(slug)) wanted.set(slug, { repo, via: 'kept' });
    }
  });
  await Promise.all(workers);

  // Pinned apps that do not have the workflow yet (handy while moving repos over).
  for (const item of config.include) {
    let owner = config.owner;
    let name = item;
    if (item.includes('/')) [owner, name] = item.split('/');
    const slug = name.toLowerCase();
    if (config.hide.has(slug) || wanted.has(slug)) continue;
    let repo = owner.toLowerCase() === config.owner.toLowerCase() ? byName.get(slug) : null;
    if (!repo) {
      try { repo = await gh(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`); }
      catch (err) { if (!notFound(err)) console.warn(`Could not look up pinned repo ${item}: ${err.message}`); }
    }
    if (repo && !repo.private) wanted.set(slug, { repo, via: 'include' });
  }
  return wanted;
}

/* ---------- reading one repo ---------- */

async function readRepo(config, repo) {
  const base = `/repos/${repo.full_name}`;
  const soft = (err) => { if (notFound(err)) return null; throw err; };
  const [releases, tree, readme] = await Promise.all([
    gh(`${base}/releases?per_page=${RELEASES_PER_APP}`).catch(soft),
    gh(`${base}/git/trees/${repo.default_branch}?recursive=1`).catch(soft),
    fetchText(`${RAW}/${repo.full_name}/${repo.default_branch}/README.md`),
  ]);
  const entry = Object.assign({ repo: repo.name }, config.overrides[repo.name.toLowerCase()] || {});
  const app = buildApp(entry, repo, releases || [], tree, readme);

  const history = (releases || [])
    .filter((r) => !r.draft)
    .map((r) => ({
      tag: r.tag_name || '',
      title: (r.name || r.tag_name || '').trim(),
      url: r.html_url,
      date: r.published_at || r.created_at || '',
      body: String(r.body || '').replace(/\r\n/g, '\n').trim().slice(0, BODY_MAX),
    }))
    .filter((r) => r.url && r.date);
  return { app, history };
}

/* ---------- ordering ---------- */

function sortApps(config, apps) {
  const rank = (a) => { const i = config.order.indexOf(a.slug); return i < 0 ? Infinity : i; };
  return apps.slice().sort((a, b) =>
    rank(a) - rank(b) ||
    new Date(b.updated || 0) - new Date(a.updated || 0) ||
    a.name.localeCompare(b.name));
}

/* ---------- main ---------- */

(async () => {
  const config = loadConfig();
  const prevCatalog = readJSON(file('data', 'catalog.json'), { apps: [] });
  const prevReleases = readJSON(file('data', 'releases.json'), { repos: {} });
  const prevBySlug = new Map((prevCatalog.apps || []).map((a) => [a.slug, a]));

  const wanted = await discover(config, new Set(prevBySlug.keys()));
  if (!wanted.size) {
    throw new Error('No apps found (no repo has the wishy-publish workflow and "include" is empty). Keeping the old files.');
  }

  const apps = [];
  const releases = {};
  const failures = [];
  await Promise.all([...wanted.entries()].map(async ([slug, { repo, via }]) => {
    try {
      const { app, history } = await readRepo(config, repo);
      apps.push(app);
      releases[slug] = history;
      console.log(`+ ${repo.name} (${via})`);
    } catch (err) {
      if (notFound(err)) { console.log(`- ${repo.name}: not found, removed`); return; }
      // Outage or rate limit: do not punish the app, keep what we had.
      const old = prevBySlug.get(slug);
      failures.push(`${repo.name}: ${err.message}`);
      if (old) {
        apps.push(old);
        releases[slug] = (prevReleases.repos || {})[slug] || [];
        console.warn(`! ${repo.name}: ${err.message}. Kept the last good data.`);
      } else {
        console.warn(`! ${repo.name}: ${err.message}. No earlier data, skipped for now.`);
      }
    }
  }));

  if (!apps.length) throw new Error('Every app failed to load, so the old files were kept.');

  const sorted = sortApps(config, apps);
  const sortedReleases = {};
  for (const a of sorted) sortedReleases[a.slug] = releases[a.slug] || [];

  // Catalog: the "generated" time only moves when the content does, so history stays quiet.
  const body = { schema: SCHEMA, site: VERSION, apps: sorted };
  const sameBody = JSON.stringify({ schema: prevCatalog.schema, site: prevCatalog.site, apps: prevCatalog.apps }) === JSON.stringify(body);
  const catalog = Object.assign({ generated: sameBody && prevCatalog.generated ? prevCatalog.generated : new Date().toISOString() }, body);
  const changed = [];
  if (writeIfChanged(file('data', 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n')) changed.push('data/catalog.json');
  if (writeIfChanged(file('data', 'releases.json'), JSON.stringify({ schema: SCHEMA, repos: sortedReleases }, null, 2) + '\n')) changed.push('data/releases.json');

  // Posts: drop the ones that have expired, then put posts and releases into one feed.
  const store = posts.normalizeStore(readJSON(file('data', 'posts.json'), null));
  for (const p of posts.prune(store)) console.log(`- expired post #${p.id}: ${p.title || p.excerpt}`);
  if (writeIfChanged(file('data', 'posts.json'), JSON.stringify(store, null, 2) + '\n')) changed.push('data/posts.json');
  if (writeIfChanged(file('POSTS.md'), posts.indexMarkdown(store))) changed.push('POSTS.md');
  if (writeIfChanged(file('feed.xml'), buildFeed(config, sorted, sortedReleases, posts.ordered(store)))) changed.push('feed.xml');

  // A tiny file that moves every few weeks. GitHub pauses scheduled workflows in repos that
  // have had no activity for 60 days, and this keeps this repo "active".
  const beat = file('data', 'heartbeat.txt');
  let last = 0;
  try { last = Date.parse(fs.readFileSync(beat, 'utf8').trim()) || 0; } catch (err) { /* first run */ }
  if (Date.now() - last > HEARTBEAT_DAYS * 86400000) {
    fs.writeFileSync(beat, new Date().toISOString() + '\n');
    changed.push('data/heartbeat.txt');
  }

  console.log(changed.length ? `Updated: ${changed.join(', ')}` : 'Nothing changed.');
  console.log(`${sorted.length} app(s) listed.`);
  if (failures.length) console.warn(`${failures.length} repo(s) had problems:\n  ${failures.join('\n  ')}`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
