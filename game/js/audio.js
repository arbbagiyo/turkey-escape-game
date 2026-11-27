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
          case 'flap': // wing whoosh + soft chirp
            noise(0.16, 0.22, 1800); tone(740, 0.1, 'sine', 0.14, 520, 0.02); break;
          case 'land': noise(0.09, 0.2, 700); tone(150, 0.08, 'sine', 0.18, 90); break;
          case 'nearmiss': noise(0.14, 0.2, 2600); tone(1200, 0.08, 'sine', 0.1, 800, 0.03); break;
          case 'goldcorn': [1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, 0.14, 'triangle', 0.24, null, i * 0.06); }); break;
          case 'feather': tone(659, 0.18, 'sine', 0.22, 988); tone(988, 0.22, 'sine', 0.18, 1319, 0.1); break;
          case 'lunge': tone(220, 0.16, 'square', 0.2, 140); noise(0.12, 0.14, 1200, 0.02); break;
          case 'stumble': tone(600, 0.3, 'sawtooth', 0.18, 160); noise(0.2, 0.18, 600, 0.12); break;
          default: break;
        }
      } catch (e) {}
    }

    // --- background music: a cheerful banjo-ish arpeggio loop (G major) ---
    // Plucked triangle notes, I–IV–V–I, quiet enough to sit under the SFX.
    // Scheduled a bar at a time with a lookahead timer; M toggles mute.
    var musicTimer = null, nextBarTime = 0, barIndex = 0, muted = false;
    var MUSIC_BARS = [
      [392, 494, 587, 784, 587, 494, 587, 494],   // G
      [523, 659, 784, 1047, 784, 659, 784, 659],  // C
      [392, 494, 587, 784, 587, 494, 587, 494],   // G
      [587, 740, 880, 1175, 880, 740, 880, 740]   // D
    ];
    var STEP = 0.21; // seconds per eighth note

    function scheduleBar() {
      try {
        var c = ensure(); if (!c || !master) return;
        var bar = MUSIC_BARS[barIndex % MUSIC_BARS.length];
        barIndex++;
        for (var i = 0; i < bar.length; i++) {
          var t = nextBarTime + i * STEP;
          var o = c.createOscillator(), g = c.createGain();
          o.type = 'triangle';
          o.frequency.value = bar[i];
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, t + STEP * 1.6);
          o.connect(g); g.connect(master);
          o.start(t); o.stop(t + STEP * 1.8);
        }
        // soft bass root on the downbeat
        var bo = c.createOscillator(), bg = c.createGain();
        bo.type = 'sine';
        bo.frequency.value = bar[0] / 2;
        bg.gain.setValueAtTime(0.0001, nextBarTime);
        bg.gain.exponentialRampToValueAtTime(0.07, nextBarTime + 0.03);
        bg.gain.exponentialRampToValueAtTime(0.001, nextBarTime + STEP * 4);
        bo.connect(bg); bg.connect(master);
        bo.start(nextBarTime); bo.stop(nextBarTime + STEP * 4.2);
        nextBarTime += STEP * bar.length;
      } catch (e) {}
    }

    function startMusic() {
      try {
        var c = ensure(); if (!c) return;
        if (musicTimer) return;
        nextBarTime = c.currentTime + 0.1;
        scheduleBar();
        musicTimer = setInterval(function () {
          try {
            if (!ctx) return;
            while (nextBarTime < ctx.currentTime + 0.6) scheduleBar();
          } catch (e) {}
        }, 200);
      } catch (e) {}
    }

    function stopMusic() {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    }

    function setMuted(m) {
      muted = !!m;
      try { if (master) master.gain.value = muted ? 0 : 0.5; } catch (e) {}
      return muted;
    }

    return {
      play: play,
      resume: function () { ensure(); },
      startMusic: startMusic,
      stopMusic: stopMusic,
      setMuted: setMuted,
      isMuted: function () { return muted; },
      getContext: function () { return ctx; }
    };
  };
})();
