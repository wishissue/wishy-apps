/*
 * catalog.js (v2.0): turns one GitHub repository into the "app" object the website shows.
 * Pure functions, no network. Used by scripts/build.js.
 *
 * Images are never copied. We only store their raw.githubusercontent.com address,
 * so GitHub keeps serving them and nothing here can go stale on disk.
 */
'use strict';

const RAW = process.env.GITHUB_RAW || 'https://raw.githubusercontent.com';
const collator = new Intl.Collator(undefined, { numeric: true });

const IMG = /\.(png|jpe?g|webp|gif|svg)$/i;

function rawUrl(repo, path) {
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  return `${RAW}/${repo.full_name}/${repo.default_branch}/${encoded}`;
}

function stripMarkup(s) {
  return s.replace(/<[^>]+>/g, '').replace(/[*_`[\]]/g, '').trim();
}

function norm(s) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseReadme(md) {
  const out = { name: '', images: [] };
  const h1 = md.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || md.match(/^#\s+(.+)$/m);
  if (h1) out.name = stripMarkup(h1[1]);

  const found = [];
  for (const m of md.matchAll(/<img\b[^>]*>/gi)) {
    const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(m[0]);
    const alt = /\balt\s*=\s*["']([^"']*)["']/i.exec(m[0]);
    if (src) found.push({ at: m.index, src: src[1], alt: alt ? alt[1] : '' });
  }
  for (const m of md.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)/g)) {
    found.push({ at: m.index, src: m[2], alt: m[1] });
  }
  found.sort((a, b) => a.at - b.at);

  out.images = found
    .filter((f) => !/^(https?:)?\/\//i.test(f.src) && !f.src.startsWith('data:'))
    .map((f) => {
      let path = f.src.split(/[?#]/)[0].replace(/^\.?\//, '');
      try { path = decodeURI(path); } catch (err) { /* keep as written */ }
      return { path, alt: f.alt.trim() };
    });
  return out;
}

// Root, or one of the usual folders for artwork. Deeper folders hold README art and Android resources.
function inIconFolder(path) {
  const dir = path.split('/').slice(0, -1).join('/');
  return dir === '' || /^(images|assets|icons?|branding|art)$/i.test(dir);
}

function pickIcon(files, repoName) {
  // An icon file named after the app (wishtube.svg, telewish.svg, wishifiles1.svg) counts too,
  // because many repos keep it as "<repo>.svg" in the root or in images/.
  const appKey = norm(repoName || '');
  let best = null;
  let bestScore = 0;
  for (const path of files) {
    if (!IMG.test(path)) continue;
    const stem = path.split('/').pop().toLowerCase().replace(/\.[^.]+$/, '');
    if (/foreground|background|monochrome|round|banner|splash|notification|screenshot|preview|feature|cover/.test(stem)) continue;
    if (/node_modules|\/androidtest\/|\/test\//i.test(path)) continue;
    // README artwork (hero, buttons, section icons) is never the app icon.
    if (/(^|\/)(readme|assets\/icons)\//i.test(path)) continue;
    if (/^(hero|btn|tile|nav|section|divider|footer|stats)[-_]/.test(stem)) continue;

    let score;
    if (/^(app[-_]?icon|icon|logo|ic_logo|ic_launcher|favicon)$/.test(stem)) score = 100;
    else if (appKey && inIconFolder(path) && new RegExp('^' + appKey + '\\d*$').test(norm(stem))) score = 98;
    else if (/icon|logo/.test(stem)) score = 40;
    else continue;

    if (stem === 'favicon') score -= 20;
    if (stem === 'ic_launcher') score -= 10;
    score -= path.split('/').length * 3;
    if (/xxxhdpi/.test(path)) score += 6;
    else if (/xxhdpi/.test(path)) score += 4;
    else if (/xhdpi/.test(path)) score += 2;
    // SVG is sharp at every size, so it wins over a raster icon of the same kind.
    if (/\.svg$/i.test(path)) score += 5;

    if (score > bestScore) { best = path; bestScore = score; }
  }
  return best;
}

function pickShots(files, readmeImages, iconPath) {
  const fileSet = new Set(files);
  const folder = /^(images|screenshots?|screens|docs\/(images|screenshots?))\/[^/]+\.(png|jpe?g|webp|gif)$/i;
  const fastlane = /^fastlane\/metadata\/android\/[^/]+\/images\/(phone|sevenInch|tenInch)Screenshots\/[^/]+\.(png|jpe?g|webp)$/i;
  const notShot = /icon|logo|banner|badge|favicon|cover|social|header/i;
  const ok = (p) => p !== iconPath && !notShot.test(p.split('/').pop());

  const shots = [];
  const seen = new Set();
  const add = (path, alt) => {
    if (seen.has(path)) return;
    seen.add(path);
    shots.push({ path, alt });
  };

  // Same order as the README, so the first screenshot is the one the author led with.
  for (const img of readmeImages) {
    if (fileSet.has(img.path) && IMG.test(img.path) && !/\.svg$/i.test(img.path) &&
        !/^app\/src\//.test(img.path) && ok(img.path)) add(img.path, img.alt);
  }
  files
    .filter((p) => (folder.test(p) || fastlane.test(p)) && ok(p))
    .sort(collator.compare)
    .forEach((p) => add(p, ''));

  return shots.slice(0, 12);
}

const OS_ORDER = ['Android', 'Windows', 'macOS', 'Linux', 'Firefox', 'Chrome', 'Other'];
const ASSET_TYPES = [
  { re: /\.apk$/i, os: 'Android' },
  { re: /\.(exe|msi)$/i, os: 'Windows' },
  { re: /\.(dmg|pkg)$/i, os: 'macOS' },
  { re: /\.(appimage|deb|rpm|flatpak|snap)$/i, os: 'Linux' },
  { re: /\.xpi$/i, os: 'Firefox' },
  { re: /\.crx$/i, os: 'Chrome' },
  { re: /\.(zip|7z|tar\.gz|tgz)$/i, os: 'Other' },
];

function describeAsset(asset) {
  const type = ASSET_TYPES.find((t) => t.re.test(asset.name));
  if (!type) return null; // checksums, notes and so on
  const n = asset.name.toLowerCase();
  let rank = 5;
  let hint = '';
  if (type.os === 'Android') {
    if (/arm64|v8a/.test(n)) { rank = 1; hint = 'Best for most phones and tablets'; }
    else if (/universal/.test(n)) { rank = 2; hint = 'Works on any device (larger file)'; }
    else if (/armeabi|v7a|arm32/.test(n)) { rank = 3; hint = 'Older 32-bit devices'; }
    else if (/x86/.test(n)) { rank = 4; hint = 'Emulators and Intel devices'; }
    else rank = 2;
  } else if (type.os !== 'Other') {
    rank = 1;
  } else {
    rank = 9;
  }
  return { name: asset.name, url: asset.browser_download_url, size: asset.size, os: type.os, rank, hint };
}

function visitorOS() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
  if (/windows/i.test(ua)) return 'Windows';
  if (/macintosh|mac os/i.test(ua)) return 'macOS';
  if (/linux|x11/i.test(ua)) return 'Linux';
  return '';
}

function pickPrimary(downloads) {
  if (!downloads.length) return null;
  const mine = downloads.filter((d) => d.os === visitorOS());
  return (mine.length ? mine : downloads)[0];
}

function firstSentence(text) {
  const t = text.trim().replace(/\s+/g, ' ');
  const m = t.match(/^.*?[.!?](?=\s|$)/);
  let s = m ? m[0] : t;
  if (s.length > 140) s = s.slice(0, 137).replace(/\s+\S*$/, '') + '…';
  return s;
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function buildApp(entry, repo, releases, tree, readmeText) {
  const files = ((tree && tree.tree) || []).filter((n) => n.type === 'blob').map((n) => n.path);
  const readme = parseReadme(readmeText || '');
  const release = releases.find((r) => !r.draft) || null;

  const downloads = ((release && release.assets) || [])
    .map(describeAsset)
    .filter(Boolean)
    .sort((a, b) => OS_ORDER.indexOf(a.os) - OS_ORDER.indexOf(b.os) || a.rank - b.rank || collator.compare(a.name, b.name));
  const best = pickPrimary(downloads);

  const homepage = /^https?:\/\//i.test(entry.homepage || repo.homepage || '') ? (entry.homepage || repo.homepage) : '';

  let primary;
  if (entry.download) {
    primary = { href: entry.download, label: 'Get', long: 'Download', external: false };
  } else if (best) {
    primary = { href: best.url, label: 'Get', long: best.os === 'Other' ? 'Download' : `Download for ${best.os}`, external: false };
  } else if (homepage) {
    primary = { href: homepage, label: 'Open', long: 'Open app', external: true };
  } else {
    primary = { href: repo.html_url, label: 'View', long: 'View on GitHub', external: true };
  }

  const readmeName = readme.name && readme.name.length <= 32 &&
    (norm(readme.name).includes(norm(repo.name)) || norm(repo.name).includes(norm(readme.name)))
    ? readme.name : '';
  const name = entry.name || readmeName || capitalize(repo.name.replace(/[-_]+/g, ' '));

  const description = (repo.description || '').trim();
  const tagline = entry.tagline || (description ? firstSentence(description) : '');
  const about = entry.about || (description && description !== tagline ? description : '');

  const oses = [...new Set(downloads.map((d) => d.os).filter((o) => o !== 'Other'))];
  let platform = entry.platform || '';
  if (!platform) {
    if (/android tv|fire tv/i.test(description)) platform = 'Android TV';
    else if (oses.length) platform = oses.join(', ');
    else if (homepage) platform = 'Web';
  }

  const iconPath = entry.icon ? null : pickIcon(files, repo.name);
  const iconUrl = entry.icon
    ? (/^https?:\/\//i.test(entry.icon) ? entry.icon : rawUrl(repo, entry.icon.replace(/^\.?\//, '')))
    : (iconPath ? rawUrl(repo, iconPath) : '');

  const shots = entry.screenshots
    ? entry.screenshots.map((s) => ({ url: /^https?:\/\//i.test(s) ? s : rawUrl(repo, s.replace(/^\.?\//, '')), alt: '' }))
    : pickShots(files, readme.images, iconPath).map((s) => ({ url: rawUrl(repo, s.path), alt: s.alt }));

  const tag = release ? String(release.tag_name || '') : '';
  const title = release ? String(release.name || '') : '';
  const looksLikeVersion = (s) => /\d/.test(s) && s.length <= 20;
  // "v1.2.8" beats a release title such as "better ui and ux" or "WishyClip 1.2.8".
  const version = looksLikeVersion(tag) ? tag : (looksLikeVersion(title) ? title : (tag || title).slice(0, 20));
  const beta = !!release && (release.prerelease || /alpha|beta|rc\b/i.test(`${release.tag_name} ${release.name || ''}`));
  const spdx = repo.license && repo.license.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : '';

  return {
    slug: repo.name.toLowerCase(),
    name,
    tagline,
    about,
    platform,
    beta,
    iconUrl,
    shots,
    downloads,
    primary,
    forced: !!entry.download,
    web: homepage && best ? homepage : '',
    version,
    updated: (release && release.published_at) || repo.pushed_at || '',
    size: best ? best.size : 0,
    license: spdx,
    repoUrl: repo.html_url,
    releasesUrl: `${repo.html_url}/releases`,
    issuesUrl: repo.has_issues ? `${repo.html_url}/issues` : '',
    androidApk: downloads.some((d) => d.os === 'Android'),
  };
}


module.exports = { buildApp, capitalize, norm, pickIcon, pickShots, parseReadme, RAW };
