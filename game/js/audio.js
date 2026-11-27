// GOBBLE RUN — audio.js (Builder B)
// WebAudio synth only, no assets. Lazy context, resume on gesture.
(function () {
  'use strict';
  window.G = window.G || {};
  var G = window.G;

  G.createAudio = function () {
    var ctx = null, master = null, lastStep = 0, lastSizzle = 0;

    function ensure() {
      try {
        if (!ctx) {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = 0.5;
          master.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
      } catch (e) { return null; }
    }

    function tone(freq, dur, type, vol, slideTo, delay) {
      try {
        var c = ensure(); if (!c || !master) return;
        var t = c.currentTime + (delay || 0);
        var o = c.createOscillator(), g = c.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq, t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
        g.gain.setValueAtTime(vol || 0.3, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + dur + 0.02);
      } catch (e) {}
    }

    function noise(dur, vol, filterFreq, delay) {
      try {
        var c = ensure(); if (!c || !master) return;
        var t = c.currentTime + (delay || 0);
        var len = Math.max(1, Math.floor(c.sampleRate * dur));
        var buf = c.createBuffer(1, len, c.sampleRate);
        var d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var src = c.createBufferSource(); src.buffer = buf;
        var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
        var g = c.createGain(); g.gain.value = vol || 0.3;
        src.connect(f); f.connect(g); g.connect(master);
        src.start(t);
      } catch (e) {}
    }

    function play(name) {
      try {
        var now = (window.performance && performance.now) ? performance.now() : Date.now();
        switch (name) {
          case 'gobble': // descending warble
            for (var i = 0; i < 5; i++) tone(620 - i * 70, 0.09, 'sawtooth', 0.18, 380 - i * 40, i * 0.07);
            break;
          case 'cluck': tone(500, 0.06, 'square', 0.12, 260); break;
          case 'step':
            if (now - lastStep < 120) return; lastStep = now;
            noise(0.05, 0.08, 900); break;
          case 'corn': tone(880, 0.09, 'sine', 0.25, 1320); tone(1320, 0.12, 'sine', 0.2, 1760, 0.07); break;
          case 'hit': noise(0.18, 0.4, 500); tone(900, 0.22, 'sawtooth', 0.25, 300); break;
          case 'sizzle':
            if (now - lastSizzle < 250) return; lastSizzle = now;
            noise(0.25, 0.12, 4000); break;
          case 'close': tone(300, 0.12, 'square', 0.22, 300); tone(450, 0.16, 'square', 0.22, 450, 0.14); break;
          case 'caught': tone(520, 0.3, 'sawtooth', 0.25, 260); tone(380, 0.4, 'sawtooth', 0.25, 150, 0.25); tone(240, 0.6, 'sawtooth', 0.22, 90, 0.55); break;
          case 'escaped': [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.28, null, i * 0.09); }); break;
          case 'stageclear': [392, 523, 659, 784].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.3, null, i * 0.12); }); tone(1047, 0.5, 'triangle', 0.3, null, 0.5); break;
          case 'click': tone(700, 0.05, 'sine', 0.18, 500); break;
          default: break;
        }
      } catch (e) {}
    }

    return {
      play: play,
      resume: function () { ensure(); },
      getContext: function () { return ctx; }
    };
  };
})();
