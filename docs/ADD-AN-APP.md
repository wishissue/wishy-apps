# Add an app to the Wishy site (guide v1.0)

Works for every repo you own. Setup is **once**, then **two small steps per app**. After that, publishing a GitHub Release is all you ever do.

## How it works (30 seconds)

- An app is on the site **only if its repo contains** `.github/workflows/wishy-publish.yml`. Only you can add files to your repos, so nobody else can put an app on the site. Delete the file and the app leaves the site.
- When you publish a release, that workflow pings this repo. This repo rebuilds `data/catalog.json` (what the site loads) and `feed.xml` (RSS) in about a minute.
- Every 30 minutes this repo also rebuilds on its own, so nothing is missed if a ping fails.
- The site is one fast static page. Visitors never call GitHub's API, and images are never copied: the site stores only their GitHub address.

## One time: create the token

1. GitHub > your profile picture > **Settings** > **Developer settings** > **Personal access tokens** > **Fine-grained tokens** > **Generate new token**.
2. Name: `wishy-site-ping`. Expiration: 1 year (or no expiration).
3. **Resource owner:** wishissue. **Repository access:** *Only select repositories* > **wishy-apps**.
4. **Permissions > Repository permissions > Actions: Read and write.** Nothing else.
5. Generate and copy the token (`github_pat_...`). You will paste it once per app repo.

This token can do exactly one thing: start the site rebuild. It cannot read or change code, and the build ignores anything it is sent, so a leaked token can at worst waste a few minutes of build time. If it leaks, delete it and make a new one.

## Per app (about 1 minute)

**Step 1. Add the workflow file.** In the app repo: **Add file > Create new file**. Name it `.github/workflows/wishy-publish.yml` (typing the slashes creates the folders). Paste the contents of `templates/wishy-publish.yml` from this repo. It is the same for every app, with nothing to edit. Commit.

**Step 2. Add the secret.** App repo > **Settings > Secrets and variables > Actions > New repository secret**. Name: `WISHY_TOKEN`. Value: the token. Save.

Optional: **Actions > Wishy publish > Run workflow** to list the app right away. Without it, the app appears within 30 minutes.

Many repos at once, from a computer with the `gh` CLI:

```
for r in WishyClip wishtube WishyBrowser; do gh secret set WISHY_TOKEN -R wishissue/$r; done
```

## Every release

Publish a **GitHub Release** (a tag alone does not count; drafts are ignored). Attach your APK or other files. The site and RSS update in 1 to 2 minutes. RSS readers then pick it up on their own schedule, usually within an hour.

## What makes an app look good

The build finds these by itself:

- **Name and tagline:** the repo description and the README's first heading. Override anything in `site.json` under `overrides`.
- **Icon:** a file named `icon`, `logo` or `app-icon` (SVG, PNG, JPG or WebP), or one named after the repo, such as `myapp.svg`, in the repo root or in `images/`. SVG is preferred over a raster file because it stays sharp at every size. An Android launcher icon works as a last resort.
- **Screenshots:** images in a `screenshots/` or `images/` folder, or images in the README.
- **Downloads:** release files (`.apk`, `.exe`, `.dmg`, `.AppImage`, `.zip` and so on). Names containing `arm64` are chosen first for Android.

## Take an app off the site

Delete its `wishy-publish.yml` (gone within 30 minutes), or add its name to `"hide"` in `site.json` (gone on the next build).

## Moving the old apps over

`site.json` has an `"include"` list. Those repos show even without the workflow, so the site never goes empty while you add the file to each one. When all are done, set `"include": []`.

## If something looks wrong

| Problem | Fix |
| --- | --- |
| Release published but site did not update | App repo > Actions > *Wishy publish*: is there a run, and is it green? A red run with 401/403/404 means the token or secret is wrong or expired. Make a new token and re-save the secret. |
| Releases made by another workflow (using `GITHUB_TOKEN`) | GitHub does not fire `release` triggers for those. Either wait up to 30 minutes, or add the "Tell the Wishy site" step to the end of that release workflow. |
| New app does not appear | Check the file path is exactly `.github/workflows/wishy-publish.yml` on the default branch, and the repo is public and not a fork. Then run **Update site** in this repo's Actions tab and read the log. |
| Update site is greyed out or "disabled" | Actions tab > Update site > **Enable workflow**. (The build touches `data/heartbeat.txt` every ~20 days to prevent GitHub's 60-day inactivity pause.) |
| GitHub is down during a build | Nothing breaks. The last good data for each app is kept. |

## Versions

| Part | Version |
| --- | --- |
| Site and build | 2.5 |
| `wishy-publish.yml` (app repos) | 1.0 |
| `data/catalog.json` schema | 2 |
| This guide | 1.0 |
