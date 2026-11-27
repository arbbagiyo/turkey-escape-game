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
    var elProgressFill = document.getElementById('progress-fill');
    var elProgressBird = document.getElementById('progress-bird');
    var elCombo = document.getElementById('hud-combo');
    var elBanner = document.getElementById('stage-banner');
    var elPopup = document.getElementById('score-popup');
    var bannerTimer = null, popupTimer = null;

    var last = { score: null, distance: null, feathers: null, stage: null, corn: null, danger: -1, progress: -1, combo: -1 };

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
      // escape progress bar: how far to the finish gate
      if (typeof game.progress === 'number' && elProgressFill) {
        var pct = Math.round(Math.max(0, Math.min(1, game.progress)) * 100);
        if (pct !== last.progress) {
          last.progress = pct;
          elProgressFill.style.width = pct + '%';
          if (elProgressBird) elProgressBird.style.left = pct + '%';
        }
      }
      // corn combo badge (shows from ×2 up)
      if (elCombo) {
        var combo = Number(game.combo) || 0;
        if (combo !== last.combo) {
          last.combo = combo;
          if (combo >= 2) {
            elCombo.textContent = 'COMBO ×' + Math.min(combo, 5);
            elCombo.classList.add('show');
          } else {
            elCombo.classList.remove('show');
          }
        }
      }
    }

    // Big centre banner, e.g. "STAGE 2 — BARN KITCHEN" at run start.
    function showBanner(text) {
      if (!elBanner) return;
      elBanner.textContent = text;
      elBanner.classList.remove('show');
      // restart the CSS animation
      void elBanner.offsetWidth;
      elBanner.classList.add('show');
      if (bannerTimer) clearTimeout(bannerTimer);
      bannerTimer = setTimeout(function () { elBanner.classList.remove('show'); }, 2100);
    }

    // Small floating score popup, e.g. "+100 GOLDEN CORN!" / "CLOSE! +10".
    function popup(text, cls) {
      if (!elPopup) return;
      elPopup.textContent = text;
      elPopup.className = 'score-popup show ' + (cls || '');
      if (popupTimer) clearTimeout(popupTimer);
      popupTimer = setTimeout(function () { elPopup.classList.remove('show'); }, 1100);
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

    return { update: update, setDanger: setDanger, showBanner: showBanner, popup: popup };
  };
})();
