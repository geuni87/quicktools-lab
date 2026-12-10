/* QuickTools Lab — word & character counter. Runs fully in the browser. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var textarea = $('text');
  if (!textarea) return;

  var READ_WPM = 225;
  var SPEAK_WPM = 130;

  var STOPWORDS = ('a an the and or but if then than that this these those of in on at to for from by with without ' +
    'as is are was were be been being it its it\'s i you he she they we me my your our their his her them us ' +
    'not no so do does did done have has had will would can could should may might must just also very too more ' +
    'most some any all each about into over under again further once here there when where why how what which who ' +
    'whom whose out up down off only own same such nor own s t don now').split(/\s+/);

  var stopSet = Object.create(null);
  STOPWORDS.forEach(function (w) { stopSet[w] = true; });

  function timeLabel(minutes) {
    if (!minutes || minutes <= 0) return '0 sec';
    var totalSeconds = Math.round(minutes * 60);
    if (totalSeconds < 60) return totalSeconds + ' sec';
    var m = Math.floor(totalSeconds / 60);
    var s = totalSeconds % 60;
    if (m < 60) return m + ' min' + (s ? ' ' + s + ' sec' : '');
    var h = Math.floor(m / 60);
    return h + ' hr ' + (m % 60) + ' min';
  }

  function count() {
    var text = textarea.value || '';
    var trimmed = text.trim();

    var words = trimmed === '' ? [] : trimmed.split(/\s+/);
    var wordCount = words.length;

    var chars = text.length;
    var noSpace = text.replace(/\s/g, '').length;

    var sentences = trimmed === '' ? 0 : text.split(/[.!?…]+/).filter(function (s) { return s.trim() !== ''; }).length;
    var paragraphs = trimmed === '' ? 0 : text.split(/\n+/).filter(function (p) { return p.trim() !== ''; }).length;

    var letters = 0;
    words.forEach(function (w) { letters += w.replace(/[^\p{L}\p{N}]/gu, '').length; });
    var avg = wordCount ? (letters / wordCount) : 0;

    $('s-words').textContent = wordCount.toLocaleString('en-US');
    $('s-chars').textContent = chars.toLocaleString('en-US');
    $('s-nospace').textContent = noSpace.toLocaleString('en-US');
    $('s-sentences').textContent = sentences.toLocaleString('en-US');
    $('s-paragraphs').textContent = paragraphs.toLocaleString('en-US');
    $('s-reading').textContent = timeLabel(wordCount / READ_WPM);
    $('s-speaking').textContent = timeLabel(wordCount / SPEAK_WPM);
    $('s-avg').textContent = avg ? avg.toFixed(1) : '0';

    // keyword frequency
    var freq = Object.create(null);
    var tokens = trimmed.toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];
    tokens.forEach(function (raw) {
      var w = raw.replace(/^'+|'+$/g, '');
      if (w.length < 3 || stopSet[w]) return;
      freq[w] = (freq[w] || 0) + 1;
    });
    var top = Object.keys(freq).map(function (w) { return [w, freq[w]]; })
      .filter(function (p) { return p[1] > 1 || wordCount < 40; })
      .sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); })
      .slice(0, 6);

    var list = $('keywords');
    list.textContent = '';
    if (!top.length) {
      var li = document.createElement('li');
      li.textContent = wordCount ? 'No repeated words yet' : 'Start typing…';
      list.appendChild(li);
    } else {
      top.forEach(function (pair) {
        var item = document.createElement('li');
        item.textContent = pair[0] + ' ×' + pair[1];
        list.appendChild(item);
      });
    }

    return { words: wordCount, chars: chars, noSpace: noSpace, sentences: sentences, paragraphs: paragraphs,
      reading: timeLabel(wordCount / READ_WPM), speaking: timeLabel(wordCount / SPEAK_WPM) };
  }

  var latest = count();
  textarea.addEventListener('input', function () { latest = count(); });

  var copyBtn = $('copy-words');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var s = latest;
      var text = 'Word count\nWords: ' + s.words + '\nCharacters: ' + s.chars + ' (no spaces: ' + s.noSpace + ')' +
        '\nSentences: ' + s.sentences + '\nParagraphs: ' + s.paragraphs +
        '\nReading time: ' + s.reading + '\nSpeaking time: ' + s.speaking;
      var done = function () {
        var original = copyBtn.textContent;
        copyBtn.textContent = 'Copied';
        copyBtn.classList.add('copied');
        setTimeout(function () { copyBtn.textContent = original; copyBtn.classList.remove('copied'); }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { done(); });
      } else { done(); }
    });
  }

  var clearBtn = $('clear-text');
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      textarea.value = '';
      latest = count();
      textarea.focus();
    });
  }

  var year = $('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
