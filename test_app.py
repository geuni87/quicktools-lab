import json, quickjs, sys

DOM_IDS = ["p-a","p-b","p-c","p-d","p-e","p-f","p-r1","p-r2","p-r3",
           "d-price","d-rate","d-final","d-save","d-sale","d-taken","d-original","d-was",
           "m-cost","m-price","m-profit","m-margin","m-markup","m-cost2","m-target","m-suggest","m-suggest-note",
           "t-bill","t-rate","t-people","t-tip","t-total","t-each","year",
           "text","s-words","s-chars","s-nospace","s-sentences","s-paragraphs","s-reading","s-speaking","s-avg",
           "keywords","copy-words","clear-text"]

harness = """
var __els = {};
%s
var document = {
  getElementById: function (id) { return __els[id] || null; },
  querySelectorAll: function () { return []; },
  querySelector: function () { return null; },
  createElement: function (t) { return { textContent: '', appendChild: function(){}, style:{} }; },
  body: { appendChild: function(){}, removeChild: function(){} }
};
var navigator = { clipboard: null };
var window = {};
var setTimeout = function () {};
""" % ("\n".join('__els["%s"] = {id:"%s", value:"", textContent:"", addEventListener:function(){}, focus:function(){}};' % (i, i) for i in DOM_IDS))

ctx = quickjs.Context()
ctx.eval(harness)
ctx.eval(open("/workspace/work/en-webtool/app.js", encoding="utf-8").read())

def setv(el, v):
    ctx.eval('__els["%s"].value = %s;' % (el, json.dumps(str(v))))
def gett(el):
    return ctx.eval('__els["%s"].textContent;' % el)

def run(name):
    ctx.eval("window.QuickTools.calc.%s();" % name)

cases = []
def check(label, actual, expected):
    ok = actual == expected
    cases.append(ok)
    print(("PASS " if ok else "FAIL ") + label + "  got=" + repr(actual) + ("" if ok else "  want=" + repr(expected)))

# ---- percentage
for el, v in [("p-a",15),("p-b",200),("p-c",30),("p-d",200),("p-e",200),("p-f",250)]:
    setv(el, v)
run("percent")
check("15% of 200", gett("p-r1"), "30  (15% of 200)")
check("30 of 200", gett("p-r2"), "15%  (30 of 200)")
check("200 -> 250", gett("p-r3"), "+25%  increase")
setv("p-e", 250); setv("p-f", 200); run("percent")
check("250 -> 200", gett("p-r3"), "-20%  decrease")
setv("p-d", 0); setv("p-c", 5); run("percent")
check("divide by zero", gett("p-r2"), "Cannot divide by zero")
setv("p-a", ""); run("percent")
check("empty input -> dash", gett("p-r1"), "—")

# ---- discount
setv("d-price", 100); setv("d-rate", 15); setv("d-sale", 68); setv("d-taken", 15)
run("discount")
check("100 at 15% off", gett("d-final"), "$85.00")
check("savings line", gett("d-save"), "You save $15.00 on $100.00")
check("68 after 15% off", gett("d-original"), "$80.00")
setv("d-taken", 100); run("discount")
check("100% discount guard", gett("d-original"), "Discount cannot be 100%")
setv("d-price", 12.99); setv("d-rate", 30); run("discount")
check("12.99 at 30% off", gett("d-final"), "$9.09")

# ---- margin
setv("m-cost", 60); setv("m-price", 100); setv("m-cost2", 60); setv("m-target", 40)
run("margin")
check("profit", gett("m-profit"), "$40.00")
check("margin", gett("m-margin"), "40%")
check("markup", gett("m-markup"), "66.67%")
check("price for 40% margin", gett("m-suggest"), "$100.00")
check("suggest note", gett("m-suggest-note"), "Profit of $40.00 on $60.00 of cost")
setv("m-target", 100); run("margin")
check("100% margin guard", gett("m-suggest"), "Margin must be under 100%")

# ---- tip
setv("t-bill", 80); setv("t-rate", 18); setv("t-people", 4)
run("tip")
check("tip", gett("t-tip"), "$14.40")
check("total", gett("t-total"), "$94.40")
check("each", gett("t-each"), "$23.60")

print("\n%d/%d passed" % (sum(cases), len(cases)))
sys.exit(0 if all(cases) else 1)
