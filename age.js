/* QuickTools Lab — exact age & birthday countdown. Runs fully in the browser. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var birthEl = $('a-birth');
  if (!birthEl) return;

  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

  function daysInMonth(y, m) {
    return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }

  function parseDate(value) {
    if (!value) return null;
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value).trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (y < 1 || y > 9999 || mo < 1 || mo > 12 || d < 1) return null;
    if (d > daysInMonth(y, mo)) return null;
    return { y: y, m: mo, d: d };
  }

  function toDays(date) { return Math.round(Date.UTC(date.y, date.m - 1, date.d) / 86400000); }

  function weekdayOf(date) { return new Date(Date.UTC(date.y, date.m - 1, date.d)).getUTCDay(); }

  function group(n) {
    var parts = String(n).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function today() {
    var now = new Date();
    return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  }

  function pretty(date) { return MONTH_NAMES[date.m - 1] + ' ' + date.d + ', ' + date.y; }

  function iso(date) { return date.y + '-' + pad(date.m) + '-' + pad(date.d); }

  /* Whole years, months and days between two dates, counting calendar fields. */
  function diffYMD(from, to) {
    var years = to.y - from.y;
    var months = to.m - from.m;
    var days = to.d - from.d;

    if (days < 0) {
      months -= 1;
      var pm = to.m - 1, py = to.y;
      if (pm === 0) { pm = 12; py -= 1; }
      days += daysInMonth(py, pm);
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    return { years: years, months: months, days: days };
  }

  /* Next 29 February birthday falls on 28 February in a common year. */
  function nextBirthday(birth, from) {
    function candidate(year) {
      var m = birth.m, d = birth.d;
      if (m === 2 && d === 29 && !isLeap(year)) d = 28;
      return { y: year, m: m, d: d };
    }
    var c = candidate(from.y);
    if (toDays(c) < toDays(from)) c = candidate(from.y + 1);
    return c;
  }

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  function clear(id) {
    var el = $(id);
    if (el) el.textContent = el.getAttribute('data-empty') || '—';
  }

  var lastText = '';

  function calc() {
    var birth = parseDate(birthEl.value);
    var asOf = parseDate($('a-asof') ? $('a-asof').value : '') || today();

    if (!birth) {
      ['a-age', 'a-summary', 'a-totalmonths', 'a-totalweeks', 'a-totaldays', 'a-totalhours',
        'a-nextdate', 'a-nextin', 'a-turning', 'a-bornon'].forEach(clear);
      setText('a-note', birthEl.value ? 'That date is not valid — check the day and month.' : 'Enter your date of birth to see your exact age.');
      lastText = '';
      return;
    }

    if (toDays(birth) > toDays(asOf)) {
      ['a-age', 'a-summary', 'a-totalmonths', 'a-totalweeks', 'a-totaldays', 'a-totalhours',
        'a-nextdate', 'a-nextin', 'a-turning', 'a-bornon'].forEach(clear);
      setText('a-note', 'The date of birth is after the measurement date, so there is no age to show yet.');
      lastText = '';
      return;
    }

    var diff = diffYMD(birth, asOf);
    var totalDays = toDays(asOf) - toDays(birth);
    var totalWeeks = Math.floor(totalDays / 7);
    var weekDays = totalDays % 7;
    var totalMonths = diff.years * 12 + diff.months;

    var ageText = plural(diff.years, 'year') + ', ' + plural(diff.months, 'month') + ' and ' + plural(diff.days, 'day');
    setText('a-age', plural(diff.years, 'year') + ', ' + plural(diff.months, 'month') + ', ' + plural(diff.days, 'day'));
    setText('a-summary', 'Born ' + pretty(birth) + ' — measured on ' + pretty(asOf) + '.');

    setText('a-totalmonths', group(totalMonths) + (totalMonths === 1 ? ' month' : ' months'));
    setText('a-totalweeks', group(totalWeeks) + ' weeks' + (weekDays ? ' ' + weekDays + ' days' : ''));
    setText('a-totaldays', group(totalDays) + ' days');
    setText('a-totalhours', group(totalDays * 24) + ' hours');

    var next = nextBirthday(birth, asOf);
    var daysLeft = toDays(next) - toDays(asOf);
    var turning = next.y - birth.y;
    setText('a-nextdate', pretty(next));
    setText('a-nextin', daysLeft === 0 ? 'Today' : plural(daysLeft, 'day'));
    setText('a-turning', 'Turning ' + turning);
    setText('a-bornon', DAY_NAMES[weekdayOf(birth)] + ', ' + pretty(birth));

    setText('a-note', daysLeft === 0
      ? 'Happy birthday! Today is the birthday for this year.'
      : diff.years + ' years old today; next birthday in ' + plural(daysLeft, 'day') + '.');

    lastText = 'Age calculator\nDate of birth: ' + pretty(birth) +
      '\nMeasured on: ' + pretty(asOf) +
      '\nExact age: ' + ageText +
      '\nTotal months: ' + totalMonths +
      '\nTotal weeks: ' + totalWeeks + (weekDays ? ' weeks ' + weekDays + ' days' : '') +
      '\nTotal days: ' + totalDays +
      '\nBorn on a ' + DAY_NAMES[weekdayOf(birth)] +
      '\nNext birthday: ' + pretty(next) + ' (' + (daysLeft === 0 ? 'today' : daysLeft + ' days') + ', turning ' + turning + ')';
  }

  birthEl.addEventListener('input', calc);
  var asofEl = $('a-asof');
  if (asofEl) asofEl.addEventListener('input', calc);

  var copyBtn = $('copy-age');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      if (!lastText) {
        var original = copyBtn.textContent;
        copyBtn.textContent = 'Enter a date first';
        setTimeout(function () { copyBtn.textContent = original; }, 1500);
        return;
      }
      var done = function () {
        var text = copyBtn.textContent;
        copyBtn.textContent = 'Copied';
        copyBtn.classList.add('copied');
        setTimeout(function () { copyBtn.textContent = text; copyBtn.classList.remove('copied'); }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lastText).then(done, done);
      } else {
        done();
      }
    });
  }

  var resetBtn = $('reset-age');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      birthEl.value = '';
      if (asofEl) asofEl.value = '';
      calc();
      birthEl.focus();
    });
  }

  var year = $('year');
  if (year) year.textContent = String(new Date().getFullYear());

  calc();

  // Exposed for unit tests and console checks.
  window.AgeTool = {
    parseDate: parseDate, diffYMD: diffYMD, nextBirthday: nextBirthday,
    toDays: toDays, daysInMonth: daysInMonth, isLeap: isLeap, weekdayOf: weekdayOf, calc: calc
  };
})();
