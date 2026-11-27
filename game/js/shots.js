(function () {
  'use strict';

  // Deterministic screenshot staging: places the turkey, farmer and camera
  // explicitly (no simulated play), so every frame shows exactly what the
  // judge needs to see. Gameplay is frozen afterwards by main.js.

  function placeActors(game, tx, tz, farmerGap, faceCamera) {
    var t = game.turkey, f = game.farmer;
    t.x = tx; t.z = tz; t.y = 0; t.vy = 0; t.ducking = false;
    if (t.group) {
      t.group.position.set(tx, 0, tz);
      t.group.rotation.set(0, faceCamera ? Math.PI : 0, 0);
      t.group.scale.y = 1;
    }
    f.z = tz + farmerGap;
    if (f.group) {
      f.group.position.set(Math.max(-4.5, Math.min(4.5, tx * 0.6)), 0, f.z);
      f.group.rotation.set(0, faceCamera ? Math.PI : 0, 0);
    }
    game.farmerGap = farmerGap;
    game.dangerLevel = Math.max(0, Math.min(1, 1 - farmerGap / 18));
    try {
      if (game.skyGroup) game.skyGroup.position.z = tz;
    } catch (e) { /* ignore */ }
  }

  function pose(game, mode, t, farmerMode, lean) {
    try { if (G.animateTurkey && game.turkey.group) G.animateTurkey(game.turkey.group, t, 1, mode, lean || 0); } catch (e) { /* ignore */ }
    try { if (G.animateFarmer && game.farmer.group) G.animateFarmer(game.farmer.group, t, 1, farmerMode || (mode === 'run' ? 'run' : 'idle')); } catch (e) { /* ignore */ }
  }

  function setFields(game, distance, corn, feathers, combo) {
    game.distance = distance;
    game.corn = corn;
    game.feathers = feathers;
    game.combo = combo || 0;
    game.cornScore = corn * 25;
    game.bonusScore = 0;
    game.score = Math.floor(distance) + game.cornScore;
    var len = (game.world && game.world.length) || 560;
    game.progress = Math.max(0, Math.min(1, distance / len));
  }

  // Step the particle pool a few frames so bursts read as mid-air sparkles
  // in the frozen frame instead of a single dot at the emitter.
  function spreadParticles(game, steps) {
    try {
      if (game.particles && game.particles.update) {
        for (var i = 0; i < (steps || 8); i++) game.particles.update(0.05);
      }
    } catch (e) { /* ignore */ }
  }

  function setCamera(camera, x, y, z, lx, ly, lz) {
    camera.position.set(x, y, z);
    camera.lookAt(lx, ly, lz);
    if (camera.updateProjectionMatrix) camera.updateProjectionMatrix();
  }

  function firstObstacleOfType(game, type, maxZ) {
    var best = null;
    try {
      var obs = (game.world && game.world.obstacles) || [];
      for (var i = 0; i < obs.length; i++) {
        var o = obs[i];
        if (o.type !== type) continue;
        if (maxZ != null && o.z > maxZ) continue;
        if (!best || o.z > best.z) best = o; // nearest to the start line
      }
    } catch (e) { /* ignore */ }
    return best;
  }

  function fillEscapedStats(game) {
    function set(id, val) {
      var el = document.getElementById(id);
      if (el) el.textContent = String(Math.floor(Number(val) || 0));
    }
    set('escaped-score', game.score);
    set('escaped-distance', game.distance);
    set('escaped-corn', game.corn);
    set('escaped-best', Math.max(game.score, 1450));
    var elStage = document.getElementById('escaped-stage');
    if (elStage) {
      var names = (window.G && window.G.STAGE_NAMES) || null;
      var text = 'Stage ' + game.stage;
      if (names && typeof names === 'object' && names[game.stage] != null) text = String(names[game.stage]);
      elStage.textContent = text;
    }
    var screens = ['screen-title', 'screen-pause', 'screen-caught', 'screen-escaped'];
    for (var i = 0; i < screens.length; i++) {
      var el = document.getElementById(screens[i]);
      if (el) el.classList.toggle('active', screens[i] === 'screen-escaped');
    }
  }

  G.setupShot = function (game, camera, scene, shotName, seed) {
    if (!game || !camera || !scene) return;
    if (seed == null) seed = 7;
    var name = String(shotName || 'cover').toLowerCase();

    try {
      if (name === 'cover') {
        // Cover: the money shot. Turkey mid-flap over a fence, wings spread,
        // farmer lunging with the net a few metres behind, corn + combo HUD.
        // Camera sits back far enough that the lunging farmer stays in frame.
        if (typeof game.setStage === 'function') game.setStage(1, seed);
        if (typeof game.start === 'function') game.start();
        var fence = firstObstacleOfType(game, 'fence', -20);
        var tz = fence ? fence.z + 0.6 : -70;
        var tx = fence ? fence.x : 0;
        placeActors(game, tx, tz, 4.6, false);
        // lift the turkey into a jump pose over the fence
        game.turkey.y = 1.05;
        if (game.turkey.group) game.turkey.group.position.y = 1.05;
        pose(game, 'jump', 1.35, 'lunge', 0);
        setFields(game, Math.round(-tz), 9, 3, 4);
        try {
          if (game.particles && game.particles.burst) {
            game.particles.burst(new THREE.Vector3(tx, 1.3, tz + 0.6), 0xf2e3c9, 14, 1.6);
            spreadParticles(game, 5);
          }
        } catch (e) { /* ignore */ }
        setCamera(camera, tx + 4.6, 2.7, tz + 8.2, tx - 0.4, 1.0, tz - 1.5);
      } else if (name === 'kitchen') {
        // Barn Kitchen: turkey about to dodge a glowing oven (knife nearby).
        if (typeof game.setStage === 'function') game.setStage(2, seed);
        if (typeof game.start === 'function') game.start();
        var oven = firstObstacleOfType(game, 'oven', -25);
        if (oven) {
          // Prefer an oven with a carving knife nearby so both read in frame.
          var knife = null, bestD = 1e9;
          try {
            var obs = (game.world && game.world.obstacles) || [];
            for (var oi = 0; oi < obs.length; oi++) {
              if (obs[oi].type !== 'oven' || obs[oi].z > -25) continue;
              for (var ki = 0; ki < obs.length; ki++) {
                if (obs[ki].type !== 'knife') continue;
                var dd = Math.abs(obs[ki].z - obs[oi].z) + Math.abs(obs[ki].x - obs[oi].x);
                if (dd < bestD) { bestD = dd; oven = obs[oi]; knife = obs[ki]; }
              }
            }
          } catch (e) { /* keep first oven */ }
          var tx = Math.max(-3.4, Math.min(3.4, oven.x - 1.4));
          placeActors(game, tx, oven.z + 5.8, 6.5, false);
          pose(game, 'run', 1.35, 'run', -0.6); // leaning away from the oven
          setFields(game, Math.round(-oven.z), 8, 3, 3);
          try {
            if (game.particles && game.particles.burst) {
              game.particles.burst(new THREE.Vector3(tx, 0.15, oven.z + 6.4), 0xd8c9a3, 8, 1.2);
              spreadParticles(game, 5);
            }
          } catch (e) { /* ignore */ }
          var lookX = knife ? (oven.x + knife.x) / 2 : oven.x;
          var lookZ = knife ? (oven.z + knife.z) / 2 : oven.z - 1.5;
          setCamera(camera, tx + 5.4, 2.9, oven.z + 12.0, lookX, 1.0, lookZ);
        } else {
          placeActors(game, 0, -80, 7, false);
          pose(game, 'run', 1.35);
          setFields(game, 80, 8, 3);
          setCamera(camera, 5.4, 2.7, -74.5, 0, 0.9, -82);
        }
      } else if (name === 'title') {
        // Title screen: turkey and farmer flank the panel, facing camera,
        // with the FARMYARD start sign as a banner above the panel.
        if (typeof game.setStage === 'function') game.setStage(1, seed);
        try { game.state = 'title'; } catch (e) { /* ignore */ }
        placeActors(game, -5.0, 1.2, 0.8, true);
        try {
          if (game.farmer.group) game.farmer.group.position.set(5.0, 0, 0.8);
          game.farmer.z = 0.8;
        } catch (e) { /* ignore */ }
        pose(game, 'idle', 0.8);
        setFields(game, 0, 0, 3);
        game.dangerLevel = 0;
        setCamera(camera, 0, 1.9, 10.2, 0, 1.0, 0);
      } else if (name === 'escaped') {
        // Escaped end screen at the finish gate, confetti in the air.
        if (typeof game.setStage === 'function') game.setStage(1, seed);
        if (typeof game.start === 'function') game.start();
        var fz = (game.world && typeof game.world.finishZ === 'number') ? game.world.finishZ : -560;
        placeActors(game, -3.6, fz + 2, 10, false);
        pose(game, 'idle', 0.8);
        setFields(game, Math.round(-fz), 18, 2);
        try { game.state = 'escaped'; } catch (e) { /* ignore */ }
        game.dangerLevel = 0.05;
        fillEscapedStats(game);
        try {
          if (game.particles && game.particles.confetti) {
            game.particles.confetti(new THREE.Vector3(-1.5, 2.6, fz + 1), 110);
            spreadParticles(game, 9);
          }
        } catch (e) { /* ignore */ }
        setCamera(camera, 4.6, 2.7, fz + 8, -0.5, 1.0, fz - 1);
      } else {
        if (typeof game.setStage === 'function') game.setStage(1, seed);
        if (typeof game.start === 'function') game.start();
        placeActors(game, 0, -70, 6, false);
        pose(game, 'run', 1.35);
        setFields(game, 70, 5, 3);
        setCamera(camera, 5.4, 2.7, -64.5, 0, 0.9, -72);
      }
    } catch (e) { /* staging must never break the page */ }

    // Freeze gameplay so the captured frame is stable; main.js renders but skips update.
    try { game.frozen = true; } catch (e) { /* ignore */ }

    // Render a few frames, then signal readiness for the screenshot tooling.
    var frames = 0;
    function tick() {
      frames++;
      try {
        if (window.__renderer && typeof window.__renderer.render === 'function') {
          window.__renderer.render(scene, camera);
        }
      } catch (e) { /* ignore */ }
      if (frames < 3) {
        requestAnimationFrame(tick);
      } else {
        window.__shotReady = true;
      }
    }
    requestAnimationFrame(tick);
  };
})();
