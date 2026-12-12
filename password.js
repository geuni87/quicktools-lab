/* QuickTools Lab — strong random password generator. All randomness stays in the browser. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var lengthEl = $('g-length');
  if (!lengthEl) return;

  var POOLS = {
    lower: 'abcdefghijklmnopqrstuvwxyz',
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    numbers: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{};:,.?/'
  };

  // Characters that are easy to mix up when reading a password out loud or retyping it.
  var AMBIGUOUS = 'O0Il1|`\'"';

  function hasCrypto() {
    return typeof crypto !== 'undefined' && crypto && typeof crypto.getRandomValues === 'function';
  }

  function randomInt(max) {
    if (max <= 0) return 0;
    if (hasCrypto()) {
      var limit = Math.floor(4294967296 / max) * max;
      var buf = new Uint32Array(1);
      for (var i = 0; i < 64; i++) {
        crypto.getRandomValues(buf);
        if (buf[0] < limit) return buf[0] % max;
      }
      return buf[0] % max;
    }
    return Math.floor(Math.random() * max);
  }

  function filterAmbiguous(chars) {
    var out = '';
    for (var i = 0; i < chars.length; i++) {
      if (AMBIGUOUS.indexOf(chars[i]) === -1) out += chars[i];
    }
    return out;
  }

  function buildPool(opts) {
    var sets = [];
    if (opts.lower) sets.push(POOLS.lower);
    if (opts.upper) sets.push(POOLS.upper);
    if (opts.numbers) sets.push(POOLS.numbers);
    if (opts.symbols) sets.push(POOLS.symbols);
    if (opts.avoidAmbiguous) {
      sets = sets.map(filterAmbiguous).filter(function (s) { return s.length > 0; });
    }
    return {
      sets: sets,
      all: sets.join('')
    };
  }

  function shuffle(chars) {
    for (var i = chars.length - 1; i > 0; i--) {
      var j = randomInt(i + 1);
      var tmp = chars[i];
      chars[i] = chars[j];
      chars[j] = tmp;
    }
    return chars;
  }

  function generate(opts) {
    var pool = buildPool(opts);
    var length = Math.round(Number(opts.length));
    if (!isFinite(length)) length = 16;
    if (length < 4) return { error: 'Length must be at least 4 characters.' };
    if (length > 128) length = 128;
    if (!pool.all) return { error: 'Choose at least one character type (lowercase, uppercase, numbers or symbols).' };
    if (length < pool.sets.length) {
      return { error: 'Length must be at least ' + pool.sets.length + ' for the selected character types.' };
    }

    var chars = [];
    pool.sets.forEach(function (set) { chars.push(set.charAt(randomInt(set.length))); });
    while (chars.length < length) chars.push(pool.all.charAt(randomInt(pool.all.length)));
    shuffle(chars);

    var password = chars.join('');
    var bits = entropy(length, pool.all.length);
    return {
      password: password,
      poolSize: pool.all.length,
      entropy: bits,
      strength: strength(bits)
    };
  }

  function entropy(length, poolSize) {
    if (!length || !poolSize) return 0;
    return length * (Math.log(poolSize) / Math.LN2);
  }

  function strength(bits) {
    if (bits < 45) return { label: 'Weak', level: 'weak' };
    if (bits < 65) return { label: 'Fair', level: 'fair' };
    if (bits < 90) return { label: 'Strong', level: 'good' };
    return { label: 'Very strong', level: 'strong' };
  }

  function options() {
    return {
      length: Number(lengthEl.value),
      lower: !!($('g-lower') && $('g-lower').checked),
      upper: !!($('g-upper') && $('g-upper').checked),
      numbers: !!($('g-numbers') && $('g-numbers').checked),
      symbols: !!($('g-symbols') && $('g-symbols').checked),
      avoidAmbiguous: !!($('g-noambiguous') && $('g-noambiguous').checked)
    };
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  var generated = '';

  function render() {
    var result = generate(options());
    var out = $('g-output');
    var meter = $('g-meter');
    var fill = $('g-meter-fill');

    if (result.error) {
      generated = '';
      if (out) out.textContent = '—';
      setText('g-entropy', '—');
      setText('g-label', '—');
      setText('g-advice', result.error);
      if (meter) meter.className = 'meter';
      if (fill) fill.style.width = '0%';
      return result;
    }

    generated = result.password;
    if (out) out.textContent = result.password;

    var bits = Math.round(result.entropy);
    setText('g-entropy', bits + ' bits of entropy');
    setText('g-label', result.strength.label + ' · ' + result.poolSize + ' character pool');
    if (fill) fill.style.width = Math.min(100, Math.round(result.entropy / 128 * 100)) + '%';
    if (meter) meter.className = 'meter ' + result.strength.level;

    var advice = result.strength.level === 'weak'
      ? 'Short or narrow pools guess quickly. Aim for 14 characters or more and mix in numbers and symbols.'
      : 'Generated on this device with the browser’s secure random number generator. Nothing is sent anywhere.';
    setText('g-advice', advice);
    return result;
  }

  var generateBtn = $('g-generate');
  if (generateBtn) generateBtn.addEventListener('click', render);
  ['g-lower', 'g-upper', 'g-numbers', 'g-symbols', 'g-noambiguous'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('change', render);
  });
  lengthEl.addEventListener('input', render);

  document.querySelectorAll('[data-length]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      lengthEl.value = btn.getAttribute('data-length');
      render();
    });
  });

  var copyBtn = $('g-copy');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      if (!generated) {
        var original = copyBtn.textContent;
        copyBtn.textContent = 'Generate one first';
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
        navigator.clipboard.writeText(generated).then(done, done);
      } else {
        done();
      }
    });
  }

  var year = $('year');
  if (year) year.textContent = String(new Date().getFullYear());

  render();

  // Exposed for unit tests and console checks.
  window.PasswordTool = {
    POOLS: POOLS, AMBIGUOUS: AMBIGUOUS, buildPool: buildPool, generate: generate,
    entropy: entropy, strength: strength, render: render, options: options
  };
})();
