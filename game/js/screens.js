(function () {
  'use strict';

  function fmtInt(n) {
    return String(Math.floor(Number(n) || 0));
  }

  function stageNameFor(stats) {
    if (!stats) return '—';
    if (stats.stageName != null && stats.stageName !== '') return String(stats.stageName);
    var stage = stats.stage;
    var names = (window.G && window.G.STAGE_NAMES) || null;
    if (names) {
      if (Array.isArray(names)) {
        var idx = Number(stage);
        if (isFinite(idx)) {
          if (names[idx] != null) return String(names[idx]);
          if (names[idx - 1] != null) return String(names[idx - 1]);
        }
      } else if (typeof names === 'object') {
        if (names[stage] != null) return String(names[stage]);
        if (names[String(stage)] != null) return String(names[String(stage)]);
      }
    }
    if (stage == null || stage === '') return '—';
    return 'Stage ' + stage;
  }

  G.createScreens = function (handlers) {
    handlers = handlers || {};
    var screens = {
      title: document.getElementById('screen-title'),
      pause: document.getElementById('screen-pause'),
      caught: document.getElementById('screen-caught'),
      escaped: document.getElementById('screen-escaped')
    };

    function fillStats(prefix, stats) {
      if (!stats) return;
      var elScore = document.getElementById(prefix + '-score');
      var elDistance = document.getElementById(prefix + '-distance');
      var elCorn = document.getElementById(prefix + '-corn');
      var elStage = document.getElementById(prefix + '-stage');
      var elBest = document.getElementById(prefix + '-best');
      if (elScore) elScore.textContent = fmtInt(stats.score);
      if (elDistance) elDistance.textContent = fmtInt(stats.distance);
      if (elCorn) elCorn.textContent = fmtInt(stats.corn);
      if (elStage) elStage.textContent = stageNameFor(stats);
      if (elBest) elBest.textContent = fmtInt(stats.best);
    }

    function hide() {
      var keys = Object.keys(screens);
      for (var i = 0; i < keys.length; i++) {
        var el = screens[keys[i]];
        if (el) el.classList.remove('active');
      }
    }

    function show(name, stats) {
      hide();
      if (name === 'caught') fillStats('caught', stats);
      if (name === 'escaped') fillStats('escaped', stats);
      var el = screens[name];
      if (el) el.classList.add('active');
    }

    function wire(id, fn) {
      var el = document.getElementById(id);
      if (!el || typeof fn !== 'function') return;
      el.addEventListener('click', function (ev) {
        ev.preventDefault();
        try { fn(); } catch (e) { /* keep UI alive */ }
      });
    }

    wire('btn-play', handlers.onPlay);
    wire('btn-resume', handlers.onResume);
    wire('btn-restart-pause', handlers.onRestart);
    wire('btn-run-again-caught', handlers.onRestart);
    wire('btn-run-again-escaped', handlers.onRestart);
    wire('btn-next-stage', handlers.onNextStage);

    return { show: show, hide: hide };
  };
})();
