# QuickTools Lab

Free English web tools that run entirely in the browser — no accounts, no cookies, no tracking.

**Live site:** https://geuni87.github.io/quicktools-lab/

## Tools

| Page | What it does |
| --- | --- |
| [`/`](https://geuni87.github.io/quicktools-lab/) | Percentage calculator, discount calculator, margin & markup calculator, tip & bill split |
| [`/words.html`](https://geuni87.github.io/quicktools-lab/words.html) | Word and character counter with sentences, paragraphs, reading time and speaking time |
| `/privacy.html` | What the site does and does not collect |

## How it is built

Hand-written HTML, CSS and JavaScript. No frameworks, no build step, no external requests — the whole site is a handful of static files, which is why it loads fast and works offline once cached.

```
index.html      the calculators (main landing page)
words.html      word & character counter
privacy.html    privacy statement
styles.css      shared stylesheet (responsive, dark mode)
app.js          calculator logic
words.js        word counter logic
sitemap.xml     URLs for search engines
robots.txt      crawler rules + sitemap location
404.html        not-found page
og-image.png    social sharing image (1200×630)
```

## SEO setup

- Unique `<title>` and `<meta name="description">` per page, canonical URLs, Open Graph and Twitter cards
- `JSON-LD` structured data: `WebApplication`, `FAQPage` and `BreadcrumbList`
- Visible how-to, formula table and FAQ text on each tool page
- `sitemap.xml` and `robots.txt` at the repository root

## Deploying changes

GitHub Pages serves this repository from the **`gh-pages` branch**, so a change only goes live after it reaches that branch:

```bash
git add -A && git commit -m "Describe the change"
git push origin main
git push origin main:gh-pages   # publish
```

If you would rather serve from `main` directly, open **Settings → Pages → Source** and choose **Deploy from a branch → `main` / `(root)`**; after that, `git push` alone is enough.

Stylesheet and script URLs carry a version query (`styles.css?v=3`, `app.js?v=20261210`). Bump it when you change those files, otherwise returning visitors may keep an older cached copy for a few minutes.

## Adding a new tool

1. Copy `words.html` as a starting point and give it its own `<title>`, description, canonical URL and JSON-LD.
2. Add a card for it on `index.html` so the hub links to it.
3. Add the new URL to `sitemap.xml`, then request indexing in Google Search Console.
