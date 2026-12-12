"""Unit tests for token-cost.js — the AI API token cost calculator.

The JavaScript is loaded in quickjs with a tiny DOM stub, and the numbers the
page displays are checked against arithmetic worked out by hand. The page markup
is also checked so the visible price columns cannot drift from the model table.
"""
import json, os, re, sys
import quickjs

HERE = os.path.dirname(os.path.abspath(__file__))
JS_PATH = os.path.join(HERE, "token-cost.js")
HTML_PATH = os.path.join(HERE, "ai-token-cost.html")

harness = """
var __els = {};
function __mk(id) {
  if (!__els[id]) {
    __els[id] = {
      id: id, value: "", checked: false, disabled: false, textContent: "", className: "",
      style: {}, addEventListener: function () {}, focus: function () {},
      classList: { add: function () {}, remove: function () {} }
    };
  }
  return __els[id];
}
var document = {
  getElementById: __mk,
  querySelectorAll: function () { return []; },
  querySelector: function () { return null; },
  createElement: function () { return __mk("__tmp"); },
  body: { appendChild: function () {}, removeChild: function () {} }
};
var navigator = {};
var window = {};
var setTimeout = function () {};
"""

ctx = quickjs.Context()
ctx.eval(harness)
ctx.eval('__mk("tc-unit-day").checked = true;')
ctx.eval(open(JS_PATH, encoding="utf-8").read())

cases = []


def check(label, actual, expected):
    ok = actual == expected
    cases.append(ok)
    print(("PASS " if ok else "FAIL ") + label + "  got=" + repr(actual) +
          ("" if ok else "  want=" + repr(expected)))


def js(expr):
    return ctx.eval(expr)


def setv(element_id, value):
    js('__mk("%s").value = %s;' % (element_id, json.dumps(str(value))))


def setchk(element_id, value):
    js('__mk("%s").checked = %s;' % (element_id, "true" if value else "false"))


def text(element_id):
    return js('__mk("%s").textContent;' % element_id)


def compute(state):
    return json.loads(js('JSON.stringify(window.TokenCost.compute(%s))' % json.dumps(state)))


def money(value):
    return js('window.TokenCost.money(%s);' % json.dumps(value))


def row(result, model_id):
    for r in result["rows"]:
        if r["id"] == model_id:
            return r
    raise AssertionError("no row for " + model_id)


MODELS = json.loads(js("JSON.stringify(window.TokenCost.MODELS)"))

DEFAULT = {"inputTokens": "2000", "outputTokens": "500", "requests": "1000", "unit": "day",
           "cacheOn": False, "cacheShare": "80", "batch": False}

# ---- the price table -------------------------------------------------------
check("thirteen models", len(MODELS), 13)
check("three providers", sorted({m["provider"] for m in MODELS}), ["Anthropic", "Google", "OpenAI"])
check("unique ids", len({m["id"] for m in MODELS}), 13)
price_table_ok = all(
    m["input"] > 0 and m["output"] > 0 and 0 < m["cached"] < m["input"] and m["output"] >= m["input"]
    for m in MODELS
)
check("every model has sane prices (output >= input, 0 < cached < input)", price_table_ok, True)

by_id = {m["id"]: m for m in MODELS}
check("terra prices", (by_id["gpt-6.1-terra"]["input"], by_id["gpt-6.1-terra"]["cached"],
                       by_id["gpt-6.1-terra"]["output"]), (1, 0.05, 5))
check("haiku prices", (by_id["claude-haiku-5.5"]["input"], by_id["claude-haiku-5.5"]["cached"],
                       by_id["claude-haiku-5.5"]["output"]), (0.1, 0.01, 0.5))
check("gemini 3.8 flash promo prices", (by_id["gemini-3.8-flash"]["input"],
                                        by_id["gemini-3.8-flash"]["cached"],
                                        by_id["gemini-3.8-flash"]["output"]), (0.75, 0.075, 3.75))

# ---- token estimate from pasted text --------------------------------------
estimate = lambda s: js('window.TokenCost.estimateTokens(%s);' % json.dumps(s))
check("empty text estimates zero", estimate(""), 0)
check("four characters make a token", estimate("abcd"), 1)
check("400 characters make 100 tokens", estimate("a" * 400), 100)
check("Korean counts a token per character", estimate("가나다라"), 4)
check("mixed text adds both rules", estimate("가나다라" + "a" * 4), 5)

# ---- money formatting -----------------------------------------------------
check("money zero", money(0), "$0.00")
check("money tiny per-request cost", money(0.00045), "$0.00045")
check("money small keeps two or more decimals", money(0.002), "$0.002")
check("money nine mills", money(0.009), "$0.009")
check("money keeps four decimals when needed", money(0.0135), "$0.0135")
check("money below a dollar", money(0.1), "$0.10")
check("money cents", money(1.5), "$1.50")
check("money thousands", money(1234.5), "$1,234.50")
check("money round number", money(1080), "$1,080.00")
check("money missing value", money(None), "—")

# ---- one request ----------------------------------------------------------
def per_request(model_id, inp, out, share=0, batch=False):
    return json.loads(js('JSON.stringify(window.TokenCost.perRequest(window.TokenCost.MODELS[%d],%s,%s,%s,%s))'
                         % ([m["id"] for m in MODELS].index(model_id), inp, out, share,
                            "true" if batch else "false")))

one = per_request("gpt-6.1-terra", 2000, 500)
check("terra input cost", round(one["inputCost"], 8), 0.002)
check("terra output cost", round(one["outputCost"], 8), 0.0025)
check("terra per request", round(one["total"], 8), 0.0045)

cached = per_request("gpt-6.1-terra", 2000, 500, 50)
check("half-cached input cost", round(cached["inputCost"], 8), 0.00105)
check("half-cached per request", round(cached["total"], 8), 0.00355)

check("batch halves the request", round(per_request("gpt-6.1-terra", 2000, 500, 0, True)["total"], 8), 0.00225)
check("cache share above 100 is clamped", round(per_request("gpt-6.1-terra", 2000, 500, 150)["total"], 8),
      round(per_request("gpt-6.1-terra", 2000, 500, 100)["total"], 8))
check("negative cache share is ignored", round(per_request("gpt-6.1-terra", 2000, 500, -20)["total"], 8), 0.0045)

# ---- projecting a volume --------------------------------------------------
def project(cost, requests, unit):
    return json.loads(js('JSON.stringify(window.TokenCost.project(%s,%s,%s))'
                         % (json.dumps(cost), requests, json.dumps(unit))))

check("1000 a day per day", round(project(0.01, 1000, "day")["day"], 8), 10)
check("1000 a day per month", round(project(0.01, 1000, "day")["month"], 8), 300)
check("3000 a month per day", round(project(0.01, 3000, "month")["day"], 8), 1)
check("3000 a month per month", round(project(0.01, 3000, "month")["month"], 8), 30)

# ---- the whole comparison -------------------------------------------------
res = compute(DEFAULT)
check("thirteen rows computed", len(res["rows"]), 13)
check("terra per request", round(row(res, "gpt-6.1-terra")["request"], 8), 0.0045)
check("terra per day", round(row(res, "gpt-6.1-terra")["day"], 8), 4.5)
check("terra per month", round(row(res, "gpt-6.1-terra")["month"], 8), 135)
check("astra per month", round(row(res, "gpt-6.3-astra")["month"], 8), 1080)
check("luna per request", round(row(res, "gpt-6-luna")["request"], 8), 0.00045)
check("luna per month", round(row(res, "gpt-6-luna")["month"], 8), 13.5)
check("carbon per month", round(row(res, "gemini-4-carbon")["month"], 8), 540)
check("cheapest is a tie between Luna and Haiku", sorted(res["cheapest"]),
      ["claude-haiku-5.5", "gpt-6-luna"])
check("cheapest monthly", round(res["minMonthly"], 8), 13.5)
check("priciest monthly", round(res["maxMonthly"], 8), 1080)
check("saving between cheapest and priciest", round(res["savings"], 8), 1066.5)
check("monthly tokens", res["monthlyTokens"], 75000000)
check("monthly requests", res["monthlyRequests"], 30000)
check("usage flag", res["hasUsage"], True)

monthly = compute(dict(DEFAULT, requests="3000", unit="month"))
check("monthly volume keeps the same month cost", round(row(monthly, "gpt-6.1-terra")["month"], 8), 13.5)
check("monthly volume gives a daily rate", round(row(monthly, "gpt-6.1-terra")["day"], 8), 0.45)
check("monthly volume request count", monthly["monthlyRequests"], 3000)

batched = compute(dict(DEFAULT, batch=True))
check("batch halves the month", round(row(batched, "gpt-6-luna")["month"], 8), 6.75)

cache_all = compute(dict(DEFAULT, cacheOn=True, cacheShare="100"))
check("full cache bills the cache-read rate", round(row(cache_all, "gpt-6.1-terra")["month"], 8),
      round((2000 / 1e6 * 0.05 + 500 / 1e6 * 5) * 1000 * 30, 8))
check("cache off ignores the share", round(row(compute(dict(DEFAULT, cacheShare="100")), "gpt-6.1-terra")["month"], 8), 135)

empty = compute({"inputTokens": "0", "outputTokens": "0", "requests": "1000", "unit": "day",
                 "cacheOn": False, "cacheShare": "80", "batch": False})
check("no usage flag off", empty["hasUsage"], False)
check("no usage means no cheapest model", empty["cheapest"], [])
check("no usage zero cost", empty["minMonthly"], 0)
no_requests = compute(dict(DEFAULT, requests="0"))
check("zero requests is not usage", no_requests["hasUsage"], False)

# ---- what the page shows --------------------------------------------------
setv("tc-input", 2000)
setv("tc-output", 500)
setv("tc-requests", 1000)
setchk("tc-unit-day", True)
setchk("tc-unit-month", False)
setchk("tc-cache-on", False)
setchk("tc-batch", False)
setv("tc-cache-share", 80)
js("window.TokenCost.render();")

check("render terra month", text("c-gpt-6.1-terra-mon"), "$135.00")
check("render astra month", text("c-gpt-6.3-astra-mon"), "$1,080.00")
check("render luna request", text("c-gpt-6-luna-req"), "$0.00045")
check("render terra day", text("c-gpt-6.1-terra-day"), "$4.50")
check("render cheapest headline", text("tc-best-month"), "$13.50")
check("render cheapest names", text("tc-best-name"), "GPT-6 Luna · Claude Haiku 5.5")
check("render spread", text("tc-spread"), "$1,066.50")
check("render monthly tokens", text("tc-tokens-month"), "75,000,000")
check("render monthly requests", text("tc-requests-month"), "30,000 requests")
check("cheapest note mentions the multiple", "80.0×" in text("tc-best-note"), True)
check("cheapest row painted", js('__mk("row-gpt-6-luna").className'), "best")
check("second tied row painted", js('__mk("row-claude-haiku-5.5").className'), "best")
check("priciest row plain", js('__mk("row-gpt-6.3-astra").className'), "")
check("cheapest tag text", text("tag-gpt-6-luna"), "Cheapest")
check("plain tag stays empty", text("tag-gpt-6.3-astra"), "")
check("summary is copyable", text("tc-summary").startswith("AI token cost estimate — QuickTools Lab"), True)
check("summary names the cheapest", "GPT-6 Luna" in text("tc-summary"), True)

# cache checkbox enables the share field
setchk("tc-cache-on", True)
js("window.TokenCost.render();")
check("cache share enabled when caching is on", js('__mk("tc-cache-share").disabled'), False)
check("cached month for terra", text("c-gpt-6.1-terra-mon"), "$89.40")
setv("tc-cache-share", 50)
js("window.TokenCost.render();")
check("half cache month for terra", text("c-gpt-6.1-terra-mon"), "$106.50")

# the page falls back to dashes before any usage is entered
setv("tc-input", 0)
setv("tc-output", 0)
setv("tc-requests", 0)
js("window.TokenCost.render();")
check("empty usage shows dashes", text("c-gpt-6.1-terra-mon"), "—")
check("empty usage headline", text("tc-best-month"), "—")
check("empty usage clears the paint", js('__mk("row-gpt-6-luna").className'), "")

# ---- the page markup ------------------------------------------------------
html = open(HTML_PATH, encoding="utf-8").read()

def price(value):
    s = ("%.3f" % value).rstrip("0").rstrip(".")
    if "." not in s:
        s += ".00"
    elif len(s.split(".")[1]) == 1:
        s += "0"
    return "$" + s

check("page carries the GA4 tag", 'gtag/js?id=G-5K8S94QYFR' in html, True)
check("page configures the GA4 id", "gtag('config', 'G-5K8S94QYFR')" in html, True)
check("page has one canonical url", len(re.findall(r'rel="canonical"', html)), 1)
check("canonical points at the tool", 'https://geuni87.github.io/quicktools-lab/ai-token-cost.html' in html, True)
check("page loads the tool script", 'src="token-cost.js' in html, True)
check("page loads the shared stylesheet at v6", "styles.css?v=6" in html, True)
row_ids = re.findall(r'<tr id="row-([^"]+)"', html)
check("a table row for every model", sorted(row_ids), sorted(m["id"] for m in MODELS))
check("every model links to its cell ids",
      all(('id="c-%s-mon"' % m["id"]) in html and ('data-model="%s"' % m["id"]) in html for m in MODELS), True)

drift = []
for model in MODELS:
    block = re.search(r'<tr id="row-%s".*?</tr>' % re.escape(model["id"]), html, re.S)
    cells = re.findall(r'<td class="num">(\$[\d.,]+)</td>', block.group(0)) if block else []
    want = [price(model["input"]), price(model["cached"]), price(model["output"])]
    if cells[:3] != want:
        drift.append((model["id"], cells[:3], want))
check("visible price columns match the JavaScript table", drift, [])

for schema in ("WebApplication", "FAQPage", "BreadcrumbList"):
    check("JSON-LD has " + schema, ('"@type": "%s"' % schema) in html, True)
check("title names the calculator", "<title>AI API Token Cost Calculator" in html, True)
check("meta description present", 'name="description" content="Estimate what AI API calls really cost' in html, True)
check("open graph tags present", 'property="og:title"' in html and 'property="og:image"' in html, True)
check("pricing checked date is stated", "Pricing last checked: 12 December 2026" in html, True)
check("all three provider sources are linked",
      all(url in html for url in ("developers.openai.com/api/docs/pricing",
                                  "docs.claude.com/en/docs/about-claude/pricing",
                                  "ai.google.dev/gemini-api/docs/pricing")), True)

index_html = open(os.path.join(HERE, "index.html"), encoding="utf-8").read()
check("index links to the new tool",
      'href="ai-token-cost.html"' in index_html and "AI API Token Cost Calculator" in index_html, True)
check("index nav carries the link", '<a href="ai-token-cost.html">Token<span class="lg"> Cost</span></a>' in index_html, True)
sitemap = open(os.path.join(HERE, "sitemap.xml"), encoding="utf-8").read()
check("sitemap lists the tool", "quicktools-lab/ai-token-cost.html" in sitemap, True)
rss = open(os.path.join(HERE, "rss.xml"), encoding="utf-8").read()
check("rss lists the tool", "quicktools-lab/ai-token-cost.html" in rss, True)
readme = open(os.path.join(HERE, "README.md"), encoding="utf-8").read()
check("readme lists the tool", "ai-token-cost.html" in readme and "token-cost.js" in readme, True)
check("other pages link to the tool",
      all('href="ai-token-cost.html"' in open(os.path.join(HERE, f), encoding="utf-8").read()
          for f in ("words.html", "age-calculator.html", "password-generator.html")), True)

print("\n%d/%d passed" % (sum(cases), len(cases)))
sys.exit(0 if all(cases) else 1)
