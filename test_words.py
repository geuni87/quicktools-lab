import json, quickjs, sys

IDS = ["text","s-words","s-chars","s-nospace","s-sentences","s-paragraphs","s-reading","s-speaking","s-avg","keywords","copy-words","clear-text","year"]

harness = """
var __els = {};
%s
var __kids = [];
var document = {
  getElementById: function (id) { return __els[id] || null; },
  querySelectorAll: function () { return []; },
  querySelector: function () { return null; },
  createElement: function (t) { return { tagName: t, textContent: '', style: {}, appendChild: function(){} }; },
  body: { appendChild: function(){}, removeChild: function(){} }
};
var navigator = { clipboard: null };
var window = {};
var setTimeout = function () {};
__els["keywords"].appendChild = function (child) { __kids.push(child.textContent); };
__els["keywords"].textContent = "";
""" % ("\n".join('__els["%s"] = {id:"%s", value:"", textContent:"", classList:{add:function(){},remove:function(){}}, addEventListener:function(){}, focus:function(){}};' % (i, i) for i in IDS))

SRC = open("/workspace/work/en-webtool/words.js", encoding="utf-8").read()

def load(text):
    ctx = quickjs.Context()
    ctx.eval(harness)
    ctx.eval('__els["text"].value = %s;' % json.dumps(text))
    ctx.eval(SRC)
    return ctx

cases = []
def check(label, actual, expected):
    ok = actual == expected
    cases.append(ok)
    print(("PASS " if ok else "FAIL ") + label + "  got=" + repr(actual) + ("" if ok else "  want=" + repr(expected)))

sample = "Hello world. This is a test!\n\nSecond paragraph here."
c = load(sample)
check("words", c.eval('__els["s-words"].textContent'), "9")
check("chars", c.eval('__els["s-chars"].textContent'), str(len(sample)))
check("no spaces", c.eval('__els["s-nospace"].textContent'), str(len(sample.replace(" ","").replace("\n",""))))
check("sentences", c.eval('__els["s-sentences"].textContent'), "3")
check("paragraphs", c.eval('__els["s-paragraphs"].textContent'), "2")
check("avg word length", c.eval('__els["s-avg"].textContent'), "4.4")
check("reading time", c.eval('__els["s-reading"].textContent'), "2 sec")
check("keyword list not empty", c.eval('__kids.length > 0'), True)

c2 = load("")
check("empty words", c2.eval('__els["s-words"].textContent'), "0")
check("empty reading", c2.eval('__els["s-reading"].textContent'), "0 sec")
check("empty keyword hint", c2.eval('__kids[__kids.length-1]'), "Start typing…")

long_text = ("word " * 1000).strip()
c3 = load(long_text)
check("1000 words", c3.eval('__els["s-words"].textContent'), "1000")
check("reading 1000 words", c3.eval('__els["s-reading"].textContent'), "4 min 27 sec")
check("speaking 1000 words", c3.eval('__els["s-speaking"].textContent'), "7 min 42 sec")

print("\n%d/%d passed" % (sum(cases), len(cases)))
sys.exit(0 if all(cases) else 1)
