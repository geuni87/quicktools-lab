# QuickTools Lab

Free English web tools that run entirely in the browser — no accounts, nothing you type is uploaded.

**Live site:** https://geuni87.github.io/quicktools-lab/

## Tools

| Page | What it does |
| --- | --- |
| [`/`](https://geuni87.github.io/quicktools-lab/) | Percentage calculator, discount calculator, margin & markup calculator, tip & bill split |
| [`/words.html`](https://geuni87.github.io/quicktools-lab/words.html) | Word and character counter with sentences, paragraphs, reading time and speaking time |
| [`/age-calculator.html`](https://geuni87.github.io/quicktools-lab/age-calculator.html) | Exact age in years, months and days, total days lived and a next-birthday countdown |
| [`/password-generator.html`](https://geuni87.github.io/quicktools-lab/password-generator.html) | Strong random passwords with length, character types and a strength meter in bits |
| [`/ai-token-cost.html`](https://geuni87.github.io/quicktools-lab/ai-token-cost.html) | AI API token cost calculator — 13 Claude, GPT and Gemini models per request, per day and per 30 days, with prompt caching and Batch discounts |
| `/privacy.html` | What the site does and does not collect |

## How it is built

Hand-written HTML, CSS and JavaScript. No frameworks, no build step — the whole site is a handful of static files, which is why it loads fast and works offline once cached.

```
index.html             the calculators (main landing page)
words.html             word & character counter
age-calculator.html    age & birthday countdown
password-generator.html random password generator
ai-token-cost.html    AI API token cost calculator (prices read 12 Dec 2026)
privacy.html           privacy statement (includes the analytics disclosure)
styles.css             shared stylesheet (responsive 390px+, dark mode)
app.js                 calculator logic
words.js               word counter logic
age.js                 age logic
password.js            password logic
token-cost.js          token cost logic and model price table
sitemap.xml            URLs for search engines
robots.txt             crawler rules + sitemap location
rss.xml                feed of tools
404.html               not-found page
og-image.png           social sharing image (1200×630)
```

## Visitor measurement

Google Analytics 4, measurement ID `G-5K8S94QYFR`, is installed with the `gtag.js` snippet in the `<head>` of every page. Pages must stay identical in this respect: when a page is added, copy the snippet block and the `styles.css?v=` version from an existing page. What the tag does and how visitors can opt out are described in `privacy.html`.

## Tests

Each tool has a unit test that loads its JavaScript in [quickjs](https://pypi.org/project/quickjs/) with a tiny DOM stub and checks the numbers the page displays:

```
python3 test_app.py        # percentage, discount, margin, tip (20 checks)
python3 test_words.py      # word counter (14 checks)
python3 test_age.py        # age calculator (31 checks)
python3 test_password.py   # password generator (32 checks)
python3 test_token_cost.py # AI token cost calculator (103 checks)
./run_tests.sh             # all five, non-zero exit on any failure
```

## SEO setup

- Unique `<title>` and `<meta name="description">` per page, canonical URLs, Open Graph and Twitter cards
- `JSON-LD` structured data: `WebApplication`, `FAQPage` and `BreadcrumbList`
- Visible how-to, formula table and FAQ text on each tool page
- `sitemap.xml`, `rss.xml` and `robots.txt` at the repository root

## Deploying changes

GitHub Pages serves this repository from the **`gh-pages` branch**, so a change only goes live after it reaches that branch:

```bash
git add -A && git commit -m "Describe the change"
git push origin main
git push origin main:gh-pages   # publish
```

If you would rather serve from `main` directly, open **Settings → Pages → Source** and choose **Deploy from a branch → `main` / `(root)`**; after that, `git push` alone is enough.

Stylesheet and script URLs carry a version query (`styles.css?v=4`, `app.js?v=20261210`). Bump it when you change those files, otherwise returning visitors may keep an older cached copy for a few minutes.

## Adding a new tool

1. Copy `age-calculator.html` as a starting point and give it its own `<title>`, description, canonical URL and JSON-LD.
2. Keep the header and footer markup — including the GA4 block and the `styles.css?v=` version — identical to the other pages.
3. Add a card for it on `index.html` (`All QuickTools Lab tools`) so the hub links to it.
4. Add the new URL to `sitemap.xml` and an item to `rss.xml`, then request indexing in Google Search Console.
5. Add a `test_<tool>.py` beside the others and list it in `run_tests.sh`.
