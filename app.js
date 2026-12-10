/* QuickTools Lab — vanilla JS, no dependencies. Every calculation runs in the browser. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  function getNum(el) {
    if (!el) return null;
    var raw = String(el.value).replace(/,/g, '').trim();
    if (raw === '') return null;
    var n = Number(raw);
    return isFinite(n) ? n : null;
  }

  function group(numStr) {
    var parts = String(numStr).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function fmt(n, digits) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var d = typeof digits === 'number' ? digits : 2;
    var rounded = Number(n.toFixed(d));
    if (rounded === 0) rounded = 0;
    var s = rounded.toFixed(d);
    if (d > 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return group(s);
  }

  function money(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var rounded = Number(n.toFixed(2));
    if (rounded === 0) rounded = 0;
    return '$' + group(rounded.toFixed(2));
  }

  function pct(n, digits) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return fmt(n, typeof digits === 'number' ? digits : 2) + '%';
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  var state = { percent: '', discount: '', margin: '', tip: '' };

  /* ---------------- percentage ---------------- */
  function calcPercent() {
    var a = getNum($('p-a')), b = getNum($('p-b'));
    var c = getNum($('p-c')), d = getNum($('p-d'));
    var e = getNum($('p-e')), f = getNum($('p-f'));

    var line1 = '—';
    if (a !== null && b !== null) {
      var r1 = a / 100 * b;
      line1 = fmt(r1) + '  (' + fmt(a) + '% of ' + fmt(b) + ')';
    }
    setText('p-r1', line1);

    var line2 = '—';
    if (c !== null && d !== null && d !== 0) {
      line2 = pct(c / d * 100) + '  (' + fmt(c) + ' of ' + fmt(d) + ')';
    } else if (d === 0) {
      line2 = 'Cannot divide by zero';
    }
    setText('p-r2', line2);

    var line3 = '—';
    if (e !== null && f !== null && e !== 0) {
      var change = (f - e) / e * 100;
      var word = change > 0 ? 'increase' : (change < 0 ? 'decrease' : 'no change');
      line3 = (change > 0 ? '+' : '') + pct(change) + '  ' + word;
    } else if (e === 0) {
      line3 = 'Starting value cannot be zero';
    }
    setText('p-r3', line3);

    state.percent = [line1, line2, line3].every(function (x) { return x === '—'; })
      ? '' : 'Percentage\n1) ' + line1 + '\n2) ' + line2 + '\n3) ' + line3;
  }

  /* ---------------- discount ---------------- */
  function calcDiscount() {
    var price = getNum($('d-price')), rate = getNum($('d-rate'));
    var sale = getNum($('d-sale')), taken = getNum($('d-taken'));

    if (price !== null && rate !== null) {
      var save = price * rate / 100;
      var final = price - save;
      setText('d-final', money(final));
      setText('d-save', 'You save ' + money(save) + ' on ' + money(price));
      state.discount = 'Discount\nOriginal price: ' + money(price) + '\nDiscount: ' + pct(rate) +
        '\nFinal price: ' + money(final) + '\nYou save: ' + money(save);
    } else {
      setText('d-final', '—');
      setText('d-save', 'You save —');
      state.discount = '';
    }

    if (sale !== null && taken !== null && taken < 100) {
      var original = sale / (1 - taken / 100);
      var savedWas = original - sale;
      setText('d-original', money(original));
      setText('d-was', 'The item was ' + money(savedWas) + ' more before the discount');
      var reverse = 'Sale price: ' + money(sale) + '\nDiscount: ' + pct(taken) +
        '\nOriginal price: ' + money(original);
      state.discount = state.discount ? state.discount + '\n\nReverse\n' + reverse : 'Discount\n' + reverse;
    } else {
      setText('d-original', taken === 100 ? 'Discount cannot be 100%' : '—');
      setText('d-was', taken === 100 ? 'A 100% discount means the item is free' : 'The item was —');
    }
  }

  /* ---------------- margin ---------------- */
  function calcMargin() {
    var cost = getNum($('m-cost')), price = getNum($('m-price'));
    var cost2 = getNum($('m-cost2')), target = getNum($('m-target'));

    if (cost !== null && price !== null) {
      var profit = price - cost;
      var margin = price !== 0 ? profit / price * 100 : null;
      var markup = cost !== 0 ? profit / cost * 100 : null;
      setText('m-profit', money(profit));
      setText('m-margin', margin === null ? '—' : pct(margin));
      setText('m-markup', markup === null ? '—' : pct(markup));
      state.margin = 'Margin & markup\nCost: ' + money(cost) + '\nSelling price: ' + money(price) +
        '\nProfit: ' + money(profit) +
        '\nMargin: ' + (margin === null ? '—' : pct(margin)) +
        '\nMarkup: ' + (markup === null ? '—' : pct(markup));
    } else {
      setText('m-profit', '—');
      setText('m-margin', '—');
      setText('m-markup', '—');
      state.margin = '';
    }

    if (cost2 !== null && target !== null) {
      if (target >= 100) {
        setText('m-suggest', 'Margin must be under 100%');
        setText('m-suggest-note', 'No selling price can produce a 100% margin — that would mean zero cost.');
      } else {
        var suggest = cost2 / (1 - target / 100);
        setText('m-suggest', money(suggest));
        setText('m-suggest-note', 'Profit of ' + money(suggest - cost2) + ' on ' + money(cost2) + ' of cost');
        var targetText = 'Cost: ' + money(cost2) + '\nTarget margin: ' + pct(target) +
          '\nPrice to charge: ' + money(suggest);
        state.margin = state.margin ? state.margin + '\n\nTarget margin\n' + targetText : 'Margin & markup\n' + targetText;
      }
    } else {
      setText('m-suggest', '—');
      setText('m-suggest-note', 'Add your selling costs on top of the product cost.');
    }
  }

  /* ---------------- tip ---------------- */
  function calcTip() {
    var bill = getNum($('t-bill')), rate = getNum($('t-rate')), people = getNum($('t-people'));

    if (bill !== null && rate !== null) {
      var tip = bill * rate / 100;
      var total = bill + tip;
      var n = (people !== null && people >= 1) ? Math.floor(people) : 1;
      var each = total / n;
      setText('t-tip', money(tip));
      setText('t-total', money(total));
      setText('t-each', money(each));
      state.tip = 'Tip & bill split\nBill: ' + money(bill) + '\nTip (' + pct(rate) + '): ' + money(tip) +
        '\nTotal: ' + money(total) + '\nPeople: ' + n + '\nEach pays: ' + money(each);
    } else {
      setText('t-tip', '—');
      setText('t-total', '—');
      setText('t-each', '—');
      state.tip = '';
    }
  }

  var calculators = { percent: calcPercent, discount: calcDiscount, margin: calcMargin, tip: calcTip };

  /* ---------------- wiring ---------------- */
  document.querySelectorAll('.card[data-tool]').forEach(function (card) {
    var name = card.getAttribute('data-tool');
    card.addEventListener('input', function () {
      if (calculators[name]) calculators[name]();
    });
  });

  function copyText(text, button) {
    var done = function () {
      var original = button.textContent;
      button.textContent = 'Copied';
      button.classList.add('copied');
      setTimeout(function () { button.textContent = original; button.classList.remove('copied'); }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(text, done); });
    } else {
      fallback(text, done);
    }
  }

  function fallback(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* nothing else to do */ }
    document.body.removeChild(ta);
  }

  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var name = btn.getAttribute('data-copy');
      if (calculators[name]) calculators[name]();
      var text = state[name];
      if (!text) {
        var original = btn.textContent;
        btn.textContent = 'Enter numbers first';
        setTimeout(function () { btn.textContent = original; }, 1500);
        return;
      }
      copyText(text, btn);
    });
  });

  document.querySelectorAll('[data-reset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var name = btn.getAttribute('data-reset');
      var card = document.querySelector('.card[data-tool="' + name + '"]');
      if (!card) return;
      card.querySelectorAll('input').forEach(function (input) { input.value = ''; });
      state[name] = '';
      if (calculators[name]) calculators[name]();
      var first = card.querySelector('input');
      if (first) first.focus();
    });
  });

  var year = $('year');
  if (year) year.textContent = String(new Date().getFullYear());

  // Expose for quick manual checks in a console.
  window.QuickTools = { fmt: fmt, money: money, pct: pct, calc: calculators };
})();
