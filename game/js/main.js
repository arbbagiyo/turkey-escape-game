(function () {
  'use strict';

  function param(name) {
    try {
      var q = new URLSearchParams(window.location.search);
      return q.get(name);
    } catch (e) { return null; }
  }

  var seedParam = parseInt(param('seed'), 10);
  var seed = isFinite(seedParam) ? seedParam : 7;
  var shotName = param('shot');

  var container = document.getElementById('game-container');

  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  try {
    if (THREE.PCFSoftShadowMap !== undefined) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  } catch (e) { /* ignore */ }
  try {
    if (renderer.outputColorSpace !== undefined && THREE.SRGBColorSpace !== undefined) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if (renderer.outputEncoding !== undefined && THREE.sRGBEncoding !== undefined) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }
  } catch (e) { /* ignore */ }
  try {
    if (renderer.toneMapping !== undefined && THREE.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
  } catch (e) { /* ignore */ }
  if (container) container.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 400);
  camera.position.set(0, 3.4, 7.5);

  try { if (typeof G.buildSky === 'function') G.buildSky(scene, 1); } catch (e) { /* ignore */ }

  var game = null;
  try { game = G.createGame(scene, { stage: 1, seed: seed }); } catch (e) { game = null; }
  if (!game) {
    // Last-resort stub so the page never dies with a blank screen.
    game = {
      state: 'title', score: 0, distance: 0, feathers: 3, stage: 1, corn: 0,
      farmerGap: 10, dangerLevel: 0, frozen: false,
      turkey: { group: null, x: 0, z: 0, y: 0, speed: 0 }, farmer: { group: null, z: 0 },
      start: function () { this.state = 'playing'; },
      pauseToggle: function () { this.state = this.state === 'paused' ? 'playing' : 'paused'; },
      restart: function (s) { this.stage = s || 1; this.state = 'playing'; },
      setStage: function (s) { this.stage = s || 1; },
      update: function () {}, onEvent: null
    };
  }

  var input = null;
  try { input = (typeof G.createInput === 'function') ? G.createInput() : null; } catch (e) { input = null; }
  if (!input) {
    input = {
      left: false, right: false, jumpHeld: false, duckHeld: false,
      pressedJump: function () { return false; },
      pressedPause: function () { return false; },
      pressedRestart: function () { return false; },
      pressedStart: function () { return false; }
    };
  }

  var audio = null;
  try { audio = (typeof G.createAudio === 'function') ? G.createAudio() : null; } catch (e) { audio = null; }
  if (!audio) audio = { play: function () {}, resume: function () {} };

  var hud = null;
  try { hud = (typeof G.createHud === 'function') ? G.createHud() : null; } catch (e) { hud = null; }
  if (!hud) hud = { update: function () {}, setDanger: function () {} };

  // Best score persists across runs (localStorage, no network).
  var bestScore = 0;
  try { bestScore = parseInt(window.localStorage.getItem('gobble-run-best'), 10) || 0; } catch (e) { bestScore = 0; }
  function noteBest() {
    if (typeof game.score === 'number' && game.score > bestScore) {
      bestScore = game.score;
      try { window.localStorage.setItem('gobble-run-best', String(bestScore)); } catch (e) { /* ignore */ }
    }
    return bestScore;
  }
  function showTitleBest() {
    try {
      var el = document.getElementById('title-best');
      if (el) el.textContent = bestScore > 0 ? 'Best score: ' + bestScore : '';
    } catch (e) { /* ignore */ }
  }

  function statsOf() {
    return { score: game.score, distance: game.distance, corn: game.corn, stage: game.stage, best: noteBest() };
  }

  function stageBanner() {
    try {
      var names = G.STAGE_NAMES || {};
      var name = names[game.stage] || ('Stage ' + game.stage);
      if (hud && typeof hud.showBanner === 'function') hud.showBanner('STAGE ' + game.stage + ' — ' + String(name).toUpperCase());
    } catch (e) { /* ignore */ }
  }

  function safeStart() {
    try { if (typeof game.start === 'function') game.start(); } catch (e) { /* ignore */ }
  }

  var screens = null;
  var handlers = {
    onPlay: function () {
      try { audio.resume(); } catch (e) { /* ignore */ }
      try { if (typeof audio.startMusic === 'function') audio.startMusic(); } catch (e) { /* ignore */ }
      if (screens) screens.hide();
      safeStart();
      stageBanner();
    },
    onResume: function () {
      try { audio.resume(); } catch (e) { /* ignore */ }
      try { if (typeof game.pauseToggle === 'function') game.pauseToggle(); } catch (e) { /* ignore */ }
      if (screens && game.state === 'playing') screens.hide();
    },
    onRestart: function () {
      try { audio.resume(); } catch (e) { /* ignore */ }
      try { if (typeof audio.startMusic === 'function') audio.startMusic(); } catch (e) { /* ignore */ }
      try { if (typeof game.restart === 'function') game.restart(1); } catch (e) { /* ignore */ }
      if (game.state !== 'playing') safeStart();
      if (screens) screens.hide();
      stageBanner();
    },
    onNextStage: function () {
      try { audio.resume(); } catch (e) { /* ignore */ }
      try { if (typeof audio.startMusic === 'function') audio.startMusic(); } catch (e) { /* ignore */ }
      var next = (Number(game.stage) || 1) + 1;
      try { if (typeof game.setStage === 'function') game.setStage(next, seed); } catch (e) { /* ignore */ }
      try { if (typeof G.buildSky === 'function') G.buildSky(scene, next); } catch (e) { /* ignore */ }
      safeStart();
      if (screens) screens.hide();
      stageBanner();
    }
  };
  try { screens = (typeof G.createScreens === 'function') ? G.createScreens(handlers) : null; } catch (e) { screens = null; }
  if (!screens) screens = { show: function () {}, hide: function () {} };
  screens.show('title');
  showTitleBest();

  var lastScreenState = 'title';
  function syncScreens() {
    var st = game.state;
    if (st === lastScreenState) return;
    lastScreenState = st;
    if (st === 'caught') screens.show('caught', statsOf());
    else if (st === 'escaped') screens.show('escaped', statsOf());
    else if (st === 'paused') screens.show('pause');
    else if (st === 'title') screens.show('title');
    else if (st === 'playing') screens.hide();
  }

  var shakeT = 0;
  function onGameEvent(name) {
    try { audio.play(name); } catch (e) { /* ignore */ }
    if (name === 'caught' || name === 'escaped' || name === 'paused' || name === 'pause') {
      lastScreenState = null; // force sync on next frame
    }
    if (name === 'hit') shakeT = 0.35;
    else if (name === 'land') shakeT = Math.max(shakeT, 0.12);
    else if (name === 'caught') shakeT = 0.5;
    if (hud && typeof hud.popup === 'function') {
      try {
        if (name === 'goldcorn') hud.popup('+100 GOLDEN CORN! BOOST!', '');
        else if (name === 'feather') hud.popup('FEATHER RESTORED!', 'feather');
        else if (name === 'nearmiss') hud.popup('CLOSE! +10', 'close');
        else if (name === 'stumble') hud.popup('HE STUMBLED! RUN!', 'close');
      } catch (e) { /* ignore */ }
    }
  }
  try { game.onEvent = onGameEvent; } catch (e) { /* ignore */ }

  var audioResumed = false;
  function resumeAudioOnce() {
    if (audioResumed) return;
    audioResumed = true;
    try { audio.resume(); } catch (e) { /* ignore */ }
  }
  window.addEventListener('pointerdown', resumeAudioOnce);
  window.addEventListener('keydown', resumeAudioOnce);

  window.addEventListener('keydown', function (ev) {
    var code = ev.code || '';
    if ((code === 'Enter' || code === 'Space') && game.state === 'title') {
      ev.preventDefault();
      handlers.onPlay();
    } else if (code === 'KeyR' && (game.state === 'caught' || game.state === 'escaped' || game.state === 'paused')) {
      handlers.onRestart();
    } else if (code === 'KeyM') {
      try {
        if (typeof audio.setMuted === 'function') audio.setMuted(!audio.isMuted());
      } catch (e) { /* ignore */ }
    }
  });

  function onResize() {
    try {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    } catch (e) { /* ignore */ }
  }
  window.addEventListener('resize', onResize);

  window.__game = game;
  window.__scene = scene;
  window.__camera = camera;
  window.__renderer = renderer;

  var camTarget = new THREE.Vector3(0, 3.4, 7.5);
  var lookTarget = new THREE.Vector3(0, 1.0, -6);
  var smoothedLook = new THREE.Vector3(0, 1.0, -6);
  var baseFov = 62;

  function speedNormOf() {
    try {
      if (typeof game.speedNorm === 'number') return Math.max(0, Math.min(1, game.speedNorm));
      if (game.turkey && typeof game.turkey.speedNorm === 'number') {
        return Math.max(0, Math.min(1, game.turkey.speedNorm));
      }
      var s = game.turkey && typeof game.turkey.speed === 'number' ? game.turkey.speed : 0;
      return Math.max(0, Math.min(1, (s - 6) / 16));
    } catch (e) { return 0; }
  }

  var prevTurkeyX = 0, camRoll = 0;
  function updateCamera(dt) {
    var tx = 0, ty = 0, tz = 0;
    try {
      if (game.turkey && game.turkey.group && game.turkey.group.position) {
        tx = game.turkey.group.position.x;
        ty = game.turkey.group.position.y;
        tz = game.turkey.group.position.z;
      } else if (game.turkey) {
        tx = Number(game.turkey.x) || 0;
        ty = Number(game.turkey.y) || 0;
        tz = Number(game.turkey.z) || 0;
      }
    } catch (e) { /* keep zeros */ }
    camTarget.set(tx * 0.75, ty + 3.4, tz + 7.5);
    lookTarget.set(tx, ty + 1.0, tz - 6);
    var k = 1 - Math.exp(-6 * Math.max(dt, 0.001));
    camera.position.lerp(camTarget, k);
    smoothedLook.lerp(lookTarget, k);
    // impact shake (decays) + a touch of roll while changing lanes
    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt);
      var amp = shakeT * 0.55;
      camera.position.x += (Math.random() - 0.5) * amp;
      camera.position.y += (Math.random() - 0.5) * amp;
    }
    camera.lookAt(smoothedLook);
    var lateralVel = dt > 0 ? (tx - prevTurkeyX) / dt : 0;
    prevTurkeyX = tx;
    var targetRoll = Math.max(-0.06, Math.min(0.06, lateralVel * 0.008));
    camRoll += (targetRoll - camRoll) * Math.min(1, dt * 8);
    camera.rotation.z += camRoll;
    var boostKick = (typeof game.boostT === 'number' && game.boostT > 0) ? 5 : 0;
    var fov = baseFov + speedNormOf() * 8 + boostKick;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  var lastTime = performance.now();
  var frameCount = 0;
  var shotDone = false;

  function loop(now) {
    requestAnimationFrame(loop);
    var dt = (now - lastTime) / 1000;
    lastTime = now;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.033) dt = 0.033;
    frameCount++;

    try {
      if (typeof input.pressedPause === 'function' && input.pressedPause()) {
        if (game.state === 'playing' || game.state === 'paused') {
          try { if (typeof game.pauseToggle === 'function') game.pauseToggle(); } catch (e) { /* ignore */ }
        }
      }
      if (game.state === 'title' && typeof input.pressedStart === 'function' && input.pressedStart()) {
        handlers.onPlay();
      }
      if ((game.state === 'caught' || game.state === 'escaped') &&
          typeof input.pressedRestart === 'function' && input.pressedRestart()) {
        handlers.onRestart();
      }
    } catch (e) { /* ignore */ }

    // Update in every state (game.update idles the actors on menu screens),
    // except when a screenshot staging has frozen the scene.
    if (!game.frozen) {
      try { game.update(dt, input); } catch (e) { /* keep rendering */ }
    }

    try {
      hud.update(game);
      if (typeof game.dangerLevel !== 'number' && typeof game.farmerGap === 'number') {
        hud.setDanger(Math.max(0, Math.min(1, 1 - game.farmerGap / 12)));
      }
    } catch (e) { /* ignore */ }

    syncScreens();
    if (!game.frozen) updateCamera(dt);

    // Keep the sky dome + sun (and its shadow camera) centred on the turkey
    // so lighting/shadows survive the full length of the track.
    try {
      if (game.skyGroup && game.turkey && typeof game.turkey.z === 'number') {
        game.skyGroup.position.z = game.turkey.z;
      }
    } catch (e) { /* ignore */ }

    try { renderer.render(scene, camera); } catch (e) { /* ignore */ }

    if (shotName && !shotDone && frameCount >= 5) {
      shotDone = true;
      try {
        if (String(shotName).toLowerCase() !== 'title') screens.hide();
        if (typeof G.setupShot === 'function') G.setupShot(game, camera, scene, shotName, seed);
        if (String(shotName).toLowerCase() === 'title') screens.show('title');
      } catch (e) { /* ignore */ }
    }
  }
  requestAnimationFrame(loop);
})();
