(function () {
  'use strict';

  function fmtInt(n) {
    var v = Math.floor(Number(n) || 0);
    return String(v);
  }

  function stageNameFor(game) {
    if (!game) return '—';
    var stage = game.stage;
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

  G.createHud = function () {
    var elScore = document.getElementById('hud-score');
    var elDistance = document.getElementById('hud-distance');
    var elStage = document.getElementById('hud-stage');
    var elCorn = document.getElementById('hud-corn');
    var elFeathers = document.getElementById('hud-feathers');
    var elWarning = document.getElementById('farmer-warning');
    var featherEls = elFeathers ? elFeathers.querySelectorAll('.feather') : [];

    var last = { score: null, distance: null, feathers: null, stage: null, corn: null, danger: -1 };

    function update(game) {
      if (!game) return;
      var score = fmtInt(game.score);
      if (score !== last.score) {
        last.score = score;
        if (elScore) elScore.textContent = score;
      }
      var distance = fmtInt(game.distance);
      if (distance !== last.distance) {
        last.distance = distance;
        if (elDistance) elDistance.textContent = distance;
      }
      var feathers = Number(game.feathers);
      if (!isFinite(feathers)) feathers = 3;
      feathers = Math.max(0, Math.min(3, Math.round(feathers)));
      if (feathers !== last.feathers) {
        last.feathers = feathers;
        for (var i = 0; i < featherEls.length; i++) {
          if (i < feathers) featherEls[i].classList.remove('lost');
          else featherEls[i].classList.add('lost');
        }
      }
      var stageText = stageNameFor(game);
      if (stageText !== last.stage) {
        last.stage = stageText;
        if (elStage) elStage.textContent = stageText;
      }
      if (elCorn) {
        var corn = fmtInt(game.corn);
        if (corn !== last.corn) {
          last.corn = corn;
          elCorn.textContent = corn;
        }
      }
      if (typeof game.dangerLevel === 'number') {
        setDanger(game.dangerLevel);
      }
    }

    function setDanger(level) {
      if (!elWarning) return;
      var v = Number(level);
      if (!isFinite(v)) v = 0;
      v = Math.max(0, Math.min(1, v));
      var bucket = v >= 0.75 ? 2 : (v >= 0.45 ? 1 : 0);
      if (bucket === last.danger) return;
      last.danger = bucket;
      if (bucket === 0) {
        elWarning.classList.remove('show');
        elWarning.classList.remove('danger-high');
      } else if (bucket === 1) {
        elWarning.classList.add('show');
        elWarning.classList.remove('danger-high');
      } else {
        elWarning.classList.add('show');
        elWarning.classList.add('danger-high');
      }
    }

    return { update: update, setDanger: setDanger };
  };
})();
