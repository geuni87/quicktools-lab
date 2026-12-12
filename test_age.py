import json, quickjs, sys

IDS = ["a-birth", "a-asof", "a-age", "a-summary", "a-totalmonths", "a-totalweeks",
       "a-totaldays", "a-totalhours", "a-nextdate", "a-nextin", "a-turning", "a-bornon",
       "a-note", "copy-age", "reset-age", "year"]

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
    '__els["%s"] = {id:"%s", value:"", textContent:"", className:"", style:{}, '
    'addEventListener:function(){}, focus:function(){}, getAttribute:function(){return null;}, '
    'classList:{add:function(){},remove:function(){}}};' % (i, i) for i in IDS))

ctx = quickjs.Context()
ctx.eval(harness)
ctx.eval(open("/workspace/work/en-webtool/age.js", encoding="utf-8").read())

def setv(el, v):
    ctx.eval('__els["%s"].value = %s;' % (el, json.dumps(str(v))))

def text(el):
    return ctx.eval('__els["%s"].textContent;' % el)

def calc(birth, asof=""):
    setv("a-birth", birth)
    setv("a-asof", asof)
    ctx.eval("window.AgeTool.calc();")

cases = []
def check(label, actual, expected):
    ok = actual == expected
    cases.append(ok)
    print(("PASS " if ok else "FAIL ") + label + "  got=" + repr(actual) + ("" if ok else "  want=" + repr(expected)))

# ---- exact age and totals
calc("1990-03-10", "2026-12-12")
check("exact age", text("a-age"), "36 years, 9 months, 2 days")
check("summary", text("a-summary"), "Born March 10, 1990 — measured on December 12, 2026.")
check("total months", text("a-totalmonths"), "441 months")
check("total weeks", text("a-totalweeks"), "1,918 weeks")
check("total days", text("a-totaldays"), "13,426 days")
check("total hours", text("a-totalhours"), "322,224 hours")
check("born on", text("a-bornon"), "Saturday, March 10, 1990")
check("next birthday date", text("a-nextdate"), "March 10, 2027")
check("next birthday in", text("a-nextin"), "88 days")
check("turning", text("a-turning"), "Turning 37")

# ---- birthday today
calc("1990-12-12", "2026-12-12")
check("today exact age", text("a-age"), "36 years, 0 months, 0 days")
check("today countdown", text("a-nextin"), "Today")
check("today note", text("a-note"), "Happy birthday! Today is the birthday for this year.")

# ---- new year boundary, weeks with remainder
calc("2000-01-01", "2027-01-01")
check("27th birthday", text("a-age"), "27 years, 0 months, 0 days")
check("weeks with remainder", text("a-totalweeks"), "1,408 weeks 6 days")
check("leap day counted", text("a-totaldays"), "9,862 days")

# ---- leap day birthday in a common year
calc("2004-02-29", "2027-02-28")
check("29 Feb birthday in common year", text("a-nextdate"), "February 28, 2027")
check("29 Feb countdown", text("a-nextin"), "Today")
check("29 Feb exact age", text("a-age"), "22 years, 11 months, 30 days")
check("born on leap day", text("a-bornon"), "Sunday, February 29, 2004")

# ---- age on a future date, one month before birth month
calc("2010-08-15", "2026-12-12")
check("teen age", text("a-age"), "16 years, 3 months, 27 days")
check("teen totals", text("a-totaldays"), "5,963 days")

# ---- guards
calc("2030-01-01", "2026-12-12")
check("future birth guard", text("a-note"), "The date of birth is after the measurement date, so there is no age to show yet.")
check("future birth clears age", text("a-age"), "—")

calc("2020-02-30", "2026-12-12")
check("invalid date guard", text("a-note"), "That date is not valid — check the day and month.")

calc("", "")
check("empty birth hint", text("a-note"), "Enter your date of birth to see your exact age.")

# ---- helpers
check("leap year 2000", ctx.eval("window.AgeTool.isLeap(2000)"), True)
check("leap year 1900", ctx.eval("window.AgeTool.isLeap(1900)"), False)
check("days in Feb 2024", ctx.eval("window.AgeTool.daysInMonth(2024, 2)"), 29)
check("parse rejects 2020-13-01", ctx.eval("window.AgeTool.parseDate('2020-13-01')"), None)
check("parse accepts 2020-02-29", ctx.eval("JSON.stringify(window.AgeTool.parseDate('2020-02-29'))"),
      '{"y":2020,"m":2,"d":29}')

print("\n%d/%d passed" % (sum(cases), len(cases)))
sys.exit(0 if all(cases) else 1)
