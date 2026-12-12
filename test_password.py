import json, quickjs, sys

CHECKS = ["g-lower", "g-upper", "g-numbers", "g-symbols", "g-noambiguous"]
IDS = ["g-length", "g-output", "g-meter", "g-meter-fill", "g-label", "g-entropy",
       "g-advice", "g-generate", "g-copy", "year"] + CHECKS

harness = """
var __els = {};
%s
var document = {
  getElementById: function (id) { return __els[id] || null; },
  querySelectorAll: function () { return []; },
  querySelector: function () { return null; },
  createElement: function (t) { return { textContent: '', style: {}, appendChild: function(){} }; },
  body: { appendChild: function(){}, removeChild: function(){} }
};
var navigator = { clipboard: null };
var window = {};
var setTimeout = function () {};
""" % ("\n".join(
    '__els["%s"] = {id:"%s", value:"", checked:%s, textContent:"", className:"", style:{}, '
    'addEventListener:function(){}, focus:function(){}, '
    'classList:{add:function(){},remove:function(){}}};' % (
        i, i, "true" if i in ("g-lower", "g-upper", "g-numbers", "g-symbols") else "false")
    for i in IDS))

ctx = quickjs.Context()
ctx.eval(harness)
ctx.eval('__els["g-length"].value = "16";')
ctx.eval(open("/workspace/work/en-webtool/password.js", encoding="utf-8").read())

def text(el):
    return ctx.eval('__els["%s"].textContent;' % el)

def gen(opts):
    return json.loads(ctx.eval('JSON.stringify(window.PasswordTool.generate(%s))' % json.dumps(opts)))

cases = []
def check(label, actual, expected):
    ok = actual == expected
    cases.append(ok)
    print(("PASS " if ok else "FAIL ") + label + "  got=" + repr(actual) + ("" if ok else "  want=" + repr(expected)))

ALL = {"length": 16, "lower": True, "upper": True, "numbers": True, "symbols": True, "avoidAmbiguous": False}

# ---- default generation
r = gen(ALL)
check("default length", len(r["password"]), 16)
check("default pool size", r["poolSize"], 86)
check("default entropy rounded", round(r["entropy"]), 103)
check("default strength", r["strength"]["label"], "Very strong")
check("has lowercase", any(c.islower() for c in r["password"]), True)
check("has uppercase", any(c.isupper() for c in r["password"]), True)
check("has digit", any(c.isdigit() for c in r["password"]), True)
check("has symbol", any(not c.isalnum() for c in r["password"]), True)

# ---- one character type only
r = gen({"length": 12, "lower": True, "upper": False, "numbers": False, "symbols": False, "avoidAmbiguous": False})
check("lower only charset", all("a" <= c <= "z" for c in r["password"]), True)
check("lower only pool", r["poolSize"], 26)
check("lower only entropy", round(r["entropy"]), 56)
check("lower only strength", r["strength"]["label"], "Fair")

# ---- length guards
check("too short", "error" in gen({"length": 3, "lower": True, "upper": True, "numbers": True, "symbols": True, "avoidAmbiguous": False}), True)
check("no type chosen", "error" in gen({"length": 16, "lower": False, "upper": False, "numbers": False, "symbols": False, "avoidAmbiguous": False}), True)
r = gen({"length": 4, "lower": True, "upper": True, "numbers": True, "symbols": True, "avoidAmbiguous": False})
check("minimum length for four types", len(r["password"]), 4)
check("each type present at length 4",
      any(c.islower() for c in r["password"]) and any(c.isupper() for c in r["password"])
      and any(c.isdigit() for c in r["password"]) and any(not c.isalnum() for c in r["password"]), True)

# ---- look-alike filter
r = gen({"length": 40, "lower": True, "upper": True, "numbers": True, "symbols": True, "avoidAmbiguous": True})
check("filtered pool size", r["poolSize"], 81)
check("no look-alike characters", any(c in "O0Il1|`'\"\"" for c in r["password"]), False)

# ---- uniqueness
seen = set()
for _ in range(200):
    seen.add(gen({"length": 12, "lower": True, "upper": True, "numbers": True, "symbols": False, "avoidAmbiguous": False})["password"])
check("200 distinct passwords", len(seen), 200)

# ---- strength thresholds
check("44 bits weak", ctx.eval("window.PasswordTool.strength(44).label"), "Weak")
check("45 bits fair", ctx.eval("window.PasswordTool.strength(45).label"), "Fair")
check("65 bits strong", ctx.eval("window.PasswordTool.strength(65).label"), "Strong")
check("90 bits very strong", ctx.eval("window.PasswordTool.strength(90).label"), "Very strong")
check("entropy of 16 from 86", round(ctx.eval("window.PasswordTool.entropy(16, 86)")), 103)

# ---- page wiring
ctx.eval('__els["g-length"].value = "20";')
ctx.eval("window.PasswordTool.render();")
check("render output length", len(text("g-output")), 20)
check("render entropy line", text("g-entropy"), "129 bits of entropy")
check("render strength line", text("g-label"), "Very strong · 86 character pool")
check("render meter class", ctx.eval('__els["g-meter"].className'), "meter strong")
check("render meter width", ctx.eval('__els["g-meter-fill"].style.width'), "100%")

# unchecking every type shows the guard instead of a password
for el in ["g-lower", "g-upper", "g-numbers", "g-symbols"]:
    ctx.eval('__els["%s"].checked = false;' % el)
ctx.eval("window.PasswordTool.render();")
check("empty selection output", text("g-output"), "—")
check("empty selection advice", text("g-advice").startswith("Choose at least one character type"), True)
check("empty selection meter", ctx.eval('__els["g-meter"].className'), "meter")

print("\n%d/%d passed" % (sum(cases), len(cases)))
sys.exit(0 if all(cases) else 1)
