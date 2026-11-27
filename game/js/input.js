// GOBBLE RUN — input.js (Builder B)
// Keyboard state with edge-triggered consume methods. Classic script, global G.
(function () {
  'use strict';
  window.G = window.G || {};
  var G = window.G;

  var GAME_KEYS = {
    ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1,
    ' ': 1, Spacebar: 1,
    a: 1, d: 1, w: 1, s: 1, A: 1, D: 1, W: 1, S: 1,
    p: 1, P: 1, r: 1, R: 1, Escape: 1, Enter: 1
  };

  G.createInput = function () {
    var state = {
      left: false, right: false, jumpHeld: false, duckHeld: false,
      _jumpEdge: false, _pauseEdge: false, _restartEdge: false, _startEdge: false,
      pressedJump: function () { var v = this._jumpEdge; this._jumpEdge = false; return v; },
      pressedPause: function () { var v = this._pauseEdge; this._pauseEdge = false; return v; },
      pressedRestart: function () { var v = this._restartEdge; this._restartEdge = false; return v; },
      pressedStart: function () { var v = this._startEdge; this._startEdge = false; return v; },
      clearEdges: function () { this._jumpEdge = this._pauseEdge = this._restartEdge = this._startEdge = false; },
      dispose: function () {
        window.removeEventListener('keydown', onDown, false);
        window.removeEventListener('keyup', onUp, false);
        window.removeEventListener('blur', onBlur, false);
      }
    };

    function isLeft(k) { return k === 'ArrowLeft' || k === 'a' || k === 'A'; }
    function isRight(k) { return k === 'ArrowRight' || k === 'd' || k === 'D'; }
    function isJump(k) { return k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W'; }
    function isDuck(k) { return k === 'ArrowDown' || k === 's' || k === 'S'; }
    function isPause(k) { return k === 'p' || k === 'P' || k === 'Escape'; }
    function isRestart(k) { return k === 'r' || k === 'R'; }
    function isStart(k) { return k === 'Enter' || k === ' ' || k === 'Spacebar'; }

    function onDown(e) {
      var k = e.key;
      if (GAME_KEYS[k] || isLeft(k) || isRight(k) || isJump(k) || isDuck(k)) {
        if (e.preventDefault) e.preventDefault();
      }
      if (isLeft(k)) state.left = true;
      if (isRight(k)) state.right = true;
      if (isDuck(k)) state.duckHeld = true;
      if (isJump(k)) {
        state.jumpHeld = true;
        if (!e.repeat) state._jumpEdge = true;
      }
      if (!e.repeat) {
        if (isPause(k)) state._pauseEdge = true;
        if (isRestart(k)) state._restartEdge = true;
        if (isStart(k)) state._startEdge = true;
      }
    }

    function onUp(e) {
      var k = e.key;
      if (isLeft(k)) state.left = false;
      if (isRight(k)) state.right = false;
      if (isDuck(k)) state.duckHeld = false;
      if (isJump(k)) state.jumpHeld = false;
    }

    function onBlur() {
      state.left = state.right = state.jumpHeld = state.duckHeld = false;
    }

    window.addEventListener('keydown', onDown, false);
    window.addEventListener('keyup', onUp, false);
    window.addEventListener('blur', onBlur, false);
    return state;
  };
})();
