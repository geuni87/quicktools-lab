/* QuickTools Lab — AI API token cost calculator.
   No dependencies. Every calculation runs in the browser; nothing is uploaded.

   Prices are list prices in USD per 1,000,000 tokens, read from the providers'
   own pricing pages on 12 December 2026. `cached` is the cache-read (hit) rate. */
(function () {
  'use strict';

  var MODELS = [
    { id: 'gpt-6.3-astra', provider: 'OpenAI', name: 'GPT-6.3 Astra', input: 8, cached: 0.40, output: 40 },
    { id: 'gpt-6.2-sol', provider: 'OpenAI', name: 'GPT-6.2 Sol', input: 2, cached: 0.10, output: 10 },
    { id: 'gpt-6.1-terra', provider: 'OpenAI', name: 'GPT-6.1 Terra', input: 1, cached: 0.05, output: 5 },
    { id: 'gpt-6-luna', provider: 'OpenAI', name: 'GPT-6 Luna', input: 0.10, cached: 0.01, output: 0.50 },
    { id: 'claude-fable-5.2', provider: 'Anthropic', name: 'Claude Fable 5.2', input: 8, cached: 0.20, output: 40 },
    { id: 'claude-opus-5.5', provider: 'Anthropic', name: 'Claude Opus 5.5', input: 4, cached: 0.20, output: 20 },
    { id: 'claude-sonnet-5.5', provider: 'Anthropic', name: 'Claude Sonnet 5.5', input: 2, cached: 0.10, output: 10 },
    { id: 'claude-haiku-5.5', provider: 'Anthropic', name: 'Claude Haiku 5.5', input: 0.10, cached: 0.01, output: 0.50 },
    { id: 'gemini-4-carbon', provider: 'Google', name: 'Gemini 4 Carbon', input: 4, cached: 0.20, output: 20 },
    { id: 'gemini-4-neon', provider: 'Google', name: 'Gemini 4 Neon', input: 3, cached: 0.15, output: 15 },
    { id: 'gemini-4-hydrogen', provider: 'Google', name: 'Gemini 4 Hydrogen', input: 1.5, cached: 0.075, output: 7.5 },
    { id: 'gemini-3.8-flash', provider: 'Google', name: 'Gemini 3.8 Flash', input: 0.75, cached: 0.075, output: 3.75 },
    { id: 'gemini-3.5-flash-lite', provider: 'Google', name: 'Gemini 3.5 Flash-Lite', input: 0.30, cached: 0.03, output: 2.50 }
  ];

  var BATCH_FACTOR = 0.5;      // Batch APIs bill asynchronous work at half price.
  var DAYS_PER_MONTH = 30;
  var CACHE_EPSILON = 1e-9;    // models within this of the minimum count as tied.

  function $(id) { return document.getElementById(id); }

  function num(value) {
    if (value === null || value === undefined) return 0;
    var n = Number(String(value).replace(/[,_\s]/g, ''));
    return isFinite(n) && n > 0 ? n : 0;
  }

  function group(text) {
    var parts = String(text).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function money(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    if (n === 0) return '$0.00';
    if (n < 0.01) return '$' + trimDecimals(n.toFixed(6), 4);
    if (n < 1) return '$' + trimDecimals(n.toFixed(4), 2);
    return '$' + group(Number(n.toFixed(2)).toFixed(2));
  }

  function trimDecimals(text, atLeast) {
    if (text.indexOf('.') === -1) return text;
    var s = text.replace(/0+$/, '');
    if (s.charAt(s.length - 1) === '.') s = s.slice(0, -1);
    var decimals = s.length - s.indexOf('.') - 1;
    while (decimals < atLeast) { s += '0'; decimals += 1; }
    return s;
  }

  /* Rough token estimate for pasted text: English averages about four
     characters per token; CJK characters are closer to one token each. */
  function estimateTokens(text) {
    if (!text) return 0;
    var s = String(text);
    var cjk = (s.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g) || []).length;
    var rest = s.length - cjk;
    return Math.round(rest / 4 + cjk);
  }

  function perRequest(model, inputTokens, outputTokens, cacheSharePct, batch) {
    var share = Math.min(Math.max(num(cacheSharePct), 0), 100) / 100;
    var cachedTokens = inputTokens * share;
    var freshTokens = inputTokens - cachedTokens;
    var inputCost = (freshTokens / 1e6) * model.input + (cachedTokens / 1e6) * model.cached;
    var outputCost = (outputTokens / 1e6) * model.output;
    var total = (inputCost + outputCost) * (batch ? BATCH_FACTOR : 1);
    return { inputCost: inputCost, outputCost: outputCost, total: total };
  }

  function project(requestCost, requests, unit) {
    var perDay = unit === 'month' ? requests / DAYS_PER_MONTH : requests;
    return { day: requestCost * perDay, month: requestCost * perDay * DAYS_PER_MONTH };
  }

  function compute(state) {
    var inputTokens = num(state.inputTokens);
    var outputTokens = num(state.outputTokens);
    var requests = num(state.requests);
    var unit = state.unit === 'month' ? 'month' : 'day';
    var cacheShare = state.cacheOn ? num(state.cacheShare) : 0;
    var batch = !!state.batch;
    var hasUsage = requests > 0 && (inputTokens > 0 || outputTokens > 0);

    var rows = MODELS.map(function (model) {
      var one = perRequest(model, inputTokens, outputTokens, cacheShare, batch);
      var span = project(one.total, requests, unit);
      return {
        id: model.id,
        provider: model.provider,
        name: model.name,
        request: one.total,
        day: span.day,
        month: span.month
      };
    });

    var minMonthly = 0, maxMonthly = 0;
    if (rows.length) {
      minMonthly = rows.reduce(function (min, r) { return r.month < min ? r.month : min; }, rows[0].month);
      maxMonthly = rows.reduce(function (max, r) { return r.month > max ? r.month : max; }, rows[0].month);
    }

    var cheapest = [];
    if (hasUsage && minMonthly > 0) {
      cheapest = rows.filter(function (r) { return r.month - minMonthly <= CACHE_EPSILON; })
                     .map(function (r) { return r.id; });
    }

    var perMonth = unit === 'month' ? requests : requests * DAYS_PER_MONTH;
    return {
      hasUsage: hasUsage,
      rows: rows,
      cheapest: cheapest,
      minMonthly: hasUsage ? minMonthly : 0,
      maxMonthly: hasUsage ? maxMonthly : 0,
      monthlyInputTokens: inputTokens * perMonth,
      monthlyOutputTokens: outputTokens * perMonth,
      monthlyTokens: (inputTokens + outputTokens) * perMonth,
      monthlyRequests: perMonth,
      savings: hasUsage ? maxMonthly - minMonthly : 0
    };
  }

  function readState() {
    var monthRadio = $('tc-unit-month');
    return {
      inputTokens: $('tc-input') ? $('tc-input').value : 0,
      outputTokens: $('tc-output') ? $('tc-output').value : 0,
      requests: $('tc-requests') ? $('tc-requests').value : 0,
      unit: monthRadio && monthRadio.checked ? 'month' : 'day',
      cacheOn: $('tc-cache-on') ? !!$('tc-cache-on').checked : false,
      cacheShare: $('tc-cache-share') ? $('tc-cache-share').value : 0,
      batch: $('tc-batch') ? !!$('tc-batch').checked : false
    };
  }

  function setText(id, value) {
    var el = $(id);
    if (el) el.textContent = value;
  }

  function summaryText(result, state) {
    var input = num(state.inputTokens), output = num(state.outputTokens), requests = num(state.requests);
    var lines = [
      'AI token cost estimate — QuickTools Lab',
      group(input) + ' input + ' + group(output) + ' output tokens per request',
      group(requests) + ' requests per ' + (state.unit === 'month' ? 'month' : 'day') +
        ' · cache ' + (state.cacheOn ? num(state.cacheShare) + '%' : 'off') +
        ' · batch ' + (state.batch ? 'on (50% off)' : 'off')
    ];
    if (!result.hasUsage) {
      lines.push('No usage entered yet.');
      return lines.join('\n');
    }
    var best = result.rows.filter(function (r) { return result.cheapest.indexOf(r.id) !== -1; })
                          .sort(function (a, b) { return a.month - b.month; });
    lines.push('');
    lines.push('Cheapest: ' + best.map(function (r) { return r.name; }).join(' / ') +
      ' — ' + money(result.minMonthly) + ' per 30 days');
    var top = result.rows.slice().sort(function (a, b) { return a.month - b.month; }).slice(0, 3);
    top.forEach(function (r) {
      lines.push('· ' + r.name + ': ' + money(r.request) + '/request, ' + money(r.day) + '/day, ' + money(r.month) + '/month');
    });
    return lines.join('\n');
  }

  function render() {
    var state = readState();
    var result = compute(state);

    var shareInput = $('tc-cache-share');
    if (shareInput) shareInput.disabled = !state.cacheOn;

    result.rows.forEach(function (row) {
      var isBest = result.cheapest.indexOf(row.id) !== -1;
      setText('c-' + row.id + '-req', result.hasUsage ? money(row.request) : '—');
      setText('c-' + row.id + '-day', result.hasUsage ? money(row.day) : '—');
      setText('c-' + row.id + '-mon', result.hasUsage ? money(row.month) : '—');
      setText('tag-' + row.id, isBest ? 'Cheapest' : '');
      var tr = $('row-' + row.id);
      if (tr) tr.className = isBest ? 'best' : '';
    });

    setText('tc-tokens-month', group(Math.round(result.monthlyTokens)));
    setText('tc-input-month', group(Math.round(result.monthlyInputTokens)));
    setText('tc-output-month', group(Math.round(result.monthlyOutputTokens)));
    setText('tc-requests-month', group(Math.round(result.monthlyRequests)) + ' requests');

    if (!result.hasUsage) {
      setText('tc-best-month', '—');
      setText('tc-best-name', 'Waiting for your usage');
      setText('tc-best-note', 'Enter how many tokens go in and out and how many requests you make.');
      setText('tc-spread', '—');
    } else {
      var bestNames = result.rows.filter(function (r) { return result.cheapest.indexOf(r.id) !== -1; })
                                 .map(function (r) { return r.name; });
      setText('tc-best-month', money(result.minMonthly));
      setText('tc-best-name', bestNames.join(' · '));
      var multiple = result.minMonthly > 0 ? (result.maxMonthly / result.minMonthly) : 0;
      setText('tc-best-note',
        'per 30 days at your usage — ' + (multiple >= 1.05
          ? 'the priciest model costs ' + money(result.maxMonthly) + ', ' + multiple.toFixed(1) + '× more'
          : 'every model lands within a few percent of the others'));
      setText('tc-spread', money(result.savings));
    }

    var footer = $('tc-summary');
    if (footer) footer.textContent = summaryText(result, state);

    return result;
  }

  function init() {
    ['tc-input', 'tc-output', 'tc-requests', 'tc-cache-share'].forEach(function (id) {
      var el = $(id);
      if (el && el.addEventListener) el.addEventListener('input', render);
    });
    ['tc-cache-on', 'tc-batch', 'tc-unit-day', 'tc-unit-month'].forEach(function (id) {
      var el = $(id);
      if (el && el.addEventListener) el.addEventListener('change', render);
    });

    document.querySelectorAll('[data-requests]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var field = $('tc-requests');
        if (!field) return;
        field.value = btn.getAttribute('data-requests');
        render();
      });
    });

    var sample = $('tc-sample');
    if (sample && sample.addEventListener) {
      sample.addEventListener('input', function () {
        var tokens = estimateTokens(sample.value);
        setText('tc-sample-count', sample.value.length
          ? group(sample.value.length) + ' characters ≈ ' + group(tokens) + ' tokens'
          : 'Paste a prompt, an article or a whole message thread.');
      });
    }

    ['input', 'output'].forEach(function (target) {
      var btn = $('tc-use-' + target);
      if (!btn || !btn.addEventListener) return;
      btn.addEventListener('click', function () {
        var field = $(target === 'input' ? 'tc-input' : 'tc-output');
        if (!field) return;
        var tokens = estimateTokens(sample ? sample.value : '');
        if (!sample || !sample.value) {
          btn.textContent = 'Paste text first';
          setTimeout(function () { btn.textContent = 'Use as ' + target; }, 1500);
          return;
        }
        field.value = String(tokens);
        render();
      });
    });

    var reset = $('tc-reset');
    if (reset && reset.addEventListener) {
      reset.addEventListener('click', function () {
        var input = $('tc-input');
        if (input) input.value = '2000';
        var output = $('tc-output');
        if (output) output.value = '500';
        var requests = $('tc-requests');
        if (requests) requests.value = '1000';
        var day = $('tc-unit-day');
        if (day) day.checked = true;
        var cache = $('tc-cache-on');
        if (cache) cache.checked = false;
        var share = $('tc-cache-share');
        if (share) share.value = '80';
        var batch = $('tc-batch');
        if (batch) batch.checked = false;
        var box = $('tc-sample');
        if (box) box.value = '';
        setText('tc-sample-count', 'Paste a prompt, an article or a whole message thread.');
        render();
      });
    }

    var copy = $('tc-copy');
    if (copy && copy.addEventListener) {
      copy.addEventListener('click', function () {
        var text = $('tc-summary') ? $('tc-summary').textContent : '';
        if (!text) return;
        var done = function () {
          var original = copy.textContent;
          copy.textContent = 'Copied';
          copy.classList.add('copied');
          setTimeout(function () { copy.textContent = original; copy.classList.remove('copied'); }, 1500);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, done);
        } else {
          done();
        }
      });
    }

    render();
  }

  window.TokenCost = {
    MODELS: MODELS,
    BATCH_FACTOR: BATCH_FACTOR,
    money: money,
    estimateTokens: estimateTokens,
    perRequest: perRequest,
    project: project,
    compute: compute,
    readState: readState,
    summary: summaryText,
    render: render
  };

  init();
})();
