# Posts, notifications and blogs (guide v1.0)

Write a post by editing **one file**, `compose.md`. Commit it to `main` and about a minute later the post is on the website and in the RSS feed. The file then **resets itself to blank**, ready for the next one. You can do all of this from the GitHub app or website.

## Write a post

1. Open `compose.md` > pencil icon (edit).
2. Fill in the fields. Put the text **under the `---` line**.
3. Commit to `main`. Done.

```
type: blog
title: WishyClip 1.2.6 is out
pin: no
images:
- https://example.com/screenshot.png

---
## What's new
- Fixed the **update checker**
- Faster export
```

| Field | What it does |
| --- | --- |
| `type` | `blog` (needs a title, shows as a card with "Read more"), `notification` (a banner at the top of the site), or `post` (a short update, like a tweet). |
| `title` | Headline. Optional for `post` and `notification`. |
| `pin` | `yes` keeps it at the top. |
| `expires` | Days (`7`), a date (`2026-12-31`) or `never`. Empty: notifications disappear after **14 days**, everything else stays. |
| `link` / `button` | An optional button under the post, and its label. |
| `images` | One link per line, each starting with `- `. Images are **never copied**. The site just points at your link. Pictures can also go inside the text as `![caption](https://...)`. |
| `delete` | Post numbers to remove, like `delete: #3, #5`. |
| `edit` | A post number to change. Only the fields you fill in are changed. |

Markdown in the text: `**bold**`, `*italic*`, `[link](https://...)`, `## heading`, `- list`, `1. list`, `> quote`, `` `code` ``. Raw HTML is shown as plain text, never run.

## Numbers, delete and edit

Every post gets a number: #1, #2, #3... Numbers are **never reused**. The run's summary (Actions tab > Posts) and the `POSTS.md` file in the repo list every post with its number and when it expires.

- **Delete:** put `delete: #3` in `compose.md` and commit. The post leaves the site and the feed.
- **Edit:** put `edit: 3`, then only the fields you want changed. Example: `edit: 3` and `expires: never` keeps #3 forever. Text under `---` replaces the old text.
- You can delete and write a new post in the same commit.

## What cleans itself up

- `compose.md` resets after every successful run.
- Expired posts (notifications after 14 days by default) are removed from the site, the feed and `data/posts.json` on the next 30-minute build.
- Nothing is stored except the text and the image *links*, so there is nothing else to tidy.

## RSS

Posts appear in `feed.xml` as full posts: formatted text and pictures, with the post type as the category. Releases of your apps appear in the same feed. Deleted and expired posts leave the feed.

## If something goes wrong

If `compose.md` has a mistake (for example a blog with no title, or an image link that does not start with `http`), the run turns **red**, nothing changes and your text stays in `compose.md`. Open the run (Actions tab > Posts) to read the one-line reason, fix the file and commit again. An unchanged blank template does nothing.

Wait for the green tick before sending the next post.

## Versions

| Part | Version |
| --- | --- |
| `compose.md` template | 1.0 |
| Posts system | 1.0 |
| Site and build | 2.4 |
