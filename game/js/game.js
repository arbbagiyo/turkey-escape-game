// GOBBLE RUN — game.js (Builder B: gameplay)
// G.createGame(scene, opts) — turkey vs farmer runner toward -Z, x in [-4.5,4.5].
(function () {
  'use strict';
  window.G = window.G || {};
  var G = window.G;

  G.STAGE_NAMES = { 1: 'Farmyard', 2: 'Barn Kitchen', 3: 'Kitchen Gauntlet' };

  var TRACK_HALF = 4.5, GRAVITY = -30, JUMP_VEL = 11;
  var BASE_SPEED = 11, LATERAL_SPEED = 7;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  G.createGame = function (scene, opts) {
    opts = opts || {};
    var stage = opts.stage || 1;
    var seed = (opts.seed != null) ? opts.seed : 1234;

    var game = {
      state: 'title', score: 0, distance: 0, feathers: 3,
      stage: stage, corn: 0, farmerGap: 14, dangerLevel: 0,
      speedScale: 1, time: 0, onEvent: null,
      turkey: { group: null, x: 0, z: 0, y: 0, vy: 0, speed: 0, ducking: false },
      farmer: { group: null, z: 14, speed: 0, mode: 'chase' },
      world: null, particles: null
    };

    var invulnT = 0, slowT = 0, stepT = 0, sizzleT = 0, closeT = 0, prevDanger = 0;
    var startZ = 0;

    function emit(name) { try { if (game.onEvent) game.onEvent(name); } catch (e) {} }
    function layoutStage(s) { return s > 3 ? 3 : s; }

    function buildAll() {
      try { game.skyGroup = G.buildSky ? G.buildSky(scene, layoutStage(game.stage)) : null; } catch (e) { game.skyGroup = null; }
      try { game.turkey.group = G.buildTurkey ? G.buildTurkey() : null; } catch (e) {}
      try { game.farmer.group = G.buildFarmer ? G.buildFarmer() : null; } catch (e) {}
      if (game.turkey.group) scene.add(game.turkey.group);
      if (game.farmer.group) scene.add(game.farmer.group);
      try { game.particles = G.createParticles ? G.createParticles(scene) : null; } catch (e) {}
      game.speedScale = game.stage > 3 ? 1 + (game.stage - 3) * 0.12 : 1;
      try { game.world = G.buildWorld ? G.buildWorld(layoutStage(game.stage), seed) : null; } catch (e) { game.world = null; }
      if (game.world && game.world.group) scene.add(game.world.group);
      resetPositions();
    }

    function resetPositions() {
      game.turkey.x = 0; game.turkey.z = startZ; game.turkey.y = 0; game.turkey.vy = 0;
      game.turkey.ducking = false;
      game.farmer.z = startZ + 14; game.farmer.mode = 'chase';
      game.farmerGap = 14; game.dangerLevel = 0; game.distance = 0;
      game.corn = 0; game.score = 0; game.feathers = 3; game.time = 0;
      invulnT = 0; slowT = 0; stepT = 0; sizzleT = 0; closeT = 0; prevDanger = 0;
      syncMeshes(0);
    }

    function removeGroup(grp) { try { if (grp && grp.parent) grp.parent.remove(grp); } catch (e) {} }

    function syncMeshes(dt) {
      var t = game.turkey, f = game.farmer;
      if (t.group) {
        t.group.position.set(t.x, t.y, t.z);
        t.group.rotation.y = 0; // turkey model is built facing -Z (travel direction)
        var duckScale = t.ducking ? 0.72 : 1;
        t.group.scale.y += (duckScale - t.group.scale.y) * Math.min(1, dt * 14 + 0.3);
      }
      if (f.group) {
        f.group.position.set(clamp(t.x * 0.6, -TRACK_HALF, TRACK_HALF), 0, f.z);
        f.group.rotation.y = 0; // farmer model is built facing -Z
      }
    }

    game.setStage = function (newStage, newSeed) {
      if (game.world) removeGroup(game.world.group);
      removeGroup(game.turkey.group); removeGroup(game.farmer.group);
      game.stage = newStage || 1;
      if (newSeed != null) seed = newSeed;
      buildAll();
    };

    game.start = function () { if (game.state === 'title' || game.state === 'caught' || game.state === 'escaped') game.state = 'playing'; };
    game.pauseToggle = function () {
      if (game.state === 'playing') game.state = 'paused';
      else if (game.state === 'paused') game.state = 'playing';
    };
    game.restart = function (newStage) { game.setStage(newStage || game.stage, seed); game.state = 'playing'; };
    game.dispose = function () {
      if (game.world) removeGroup(game.world.group);
      removeGroup(game.turkey.group); removeGroup(game.farmer.group);
      game.state = 'title';
    };

    function inHayZone() {
      if (!game.world || !game.world.hayZones) return false;
      var t = game.turkey;
      for (var i = 0; i < game.world.hayZones.length; i++) {
        var hz = game.world.hayZones[i];
        var dx = t.x - hz.x, dz = t.z - hz.z;
        if (dx * dx + dz * dz <= (hz.r || 2) * (hz.r || 2)) return true;
      }
      return false;
    }

    function burst(pos, color, n) {
      try { if (game.particles && game.particles.burst) game.particles.burst(pos, color, n, 2.2); } catch (e) {}
    }

    game.update = function (dt, input) {
      dt = clamp(dt || 0, 0, 0.05);
      if (game.particles && game.particles.update) { try { game.particles.update(dt); } catch (e) {} }
      if (game.state !== 'playing') {
        // idle animation on title/caught/escaped so the scene stays alive
        game.time += dt;
        try { if (G.animateTurkey && game.turkey.group) G.animateTurkey(game.turkey.group, game.time, 0, game.state === 'caught' ? 'caught' : 'idle'); } catch (e) {}
        try { if (G.animateFarmer && game.farmer.group) G.animateFarmer(game.farmer.group, game.time, 0, 'idle'); } catch (e) {}
        syncMeshes(dt);
        return;
      }
      game.time += dt;
      var t = game.turkey, f = game.farmer;
      invulnT = Math.max(0, invulnT - dt);
      slowT = Math.max(0, slowT - dt);
      sizzleT = Math.max(0, sizzleT - dt);
      closeT = Math.max(0, closeT - dt);

      // --- turkey movement ---
      var stageBonus = (game.stage - 1) * 0.6;
      var baseSpeed = (BASE_SPEED + stageBonus) * game.speedScale;
      var slowFactor = slowT > 0 ? 0.6 : 1;
      var hiding = false;
      t.ducking = !!(input && input.duckHeld) && t.y <= 0.01;
      if (t.ducking && inHayZone()) hiding = true;
      var speed = baseSpeed * slowFactor * (hiding ? 0.55 : 1);
      t.speed = speed;

      var dir = 0;
      if (input) { if (input.left) dir -= 1; if (input.right) dir += 1; }
      t.x = clamp(t.x + dir * LATERAL_SPEED * dt, -TRACK_HALF, TRACK_HALF);

      if (input && input.pressedJump && input.pressedJump() && t.y <= 0.01 && !t.ducking) {
        t.vy = JUMP_VEL; emit('gobble');
      }
      if (t.y > 0 || t.vy > 0) {
        t.vy += GRAVITY * dt;
        t.y += t.vy * dt;
        if (t.y <= 0) { t.y = 0; t.vy = 0; }
      }

      var prevZ = t.z;
      t.z -= speed * dt;
      game.distance += Math.abs(t.z - prevZ);

      // --- farmer ---
      f.mode = hiding ? 'search' : 'chase';
      var farmerSpeed;
      if (hiding) {
        farmerSpeed = baseSpeed * 0.4;
      } else {
        farmerSpeed = baseSpeed * 1.04;
        if (game.farmerGap > 18) farmerSpeed *= 1.12;
        else if (game.farmerGap < 5) farmerSpeed *= 0.94;
      }
      f.speed = farmerSpeed;
      f.z -= farmerSpeed * dt;
      game.farmerGap = f.z - t.z; // farmer behind (larger z), turkey ahead toward -Z
      game.dangerLevel = clamp(1 - game.farmerGap / 18, 0, 1);

      if (game.dangerLevel >= 0.7 && prevDanger < 0.7 && closeT <= 0) { emit('close'); closeT = 2; }
      prevDanger = game.dangerLevel;

      // --- collisions ---
      var world = game.world;
      if (world && world.obstacles) {
        for (var i = 0; i < world.obstacles.length; i++) {
          var o = world.obstacles[i];
          if (o._hit) continue;
          var halfW = (o.w || 1) / 2, halfD = (o.d || 1) / 2;
          var overlapX = Math.abs(t.x - o.x) < halfW + 0.45;
          var overlapZ = Math.abs(t.z - o.z) < halfD + 0.45;
          if (!overlapX || !overlapZ) continue;
          if (o.jumpable && t.y > (o.h || 1) * 0.55) continue;
          o._hit = true;
          if (o.type === 'puddle') {
            slowT = 0.8; emit('cluck');
          } else if (invulnT <= 0) {
            game.feathers -= 1; invulnT = 1.2;
            f.z -= 4; game.farmerGap = f.z - t.z;
            emit('hit');
            if (typeof THREE !== 'undefined') burst(new THREE.Vector3(t.x, 1, t.z), 0xd98c4a, 18);
          }
        }
      }

      // --- pickups ---
      if (world && world.pickups) {
        for (var j = 0; j < world.pickups.length; j++) {
          var p = world.pickups[j];
          if (p.taken) continue;
          var dxp = t.x - p.x, dzp = t.z - p.z;
          if (dxp * dxp + dzp * dzp < 0.9 * 0.9) {
            p.taken = true; game.corn += 1; emit('corn');
            if (p.mesh) p.mesh.visible = false;
            if (typeof THREE !== 'undefined') burst(new THREE.Vector3(p.x, 1, p.z), 0xffd23f, 12);
          }
        }
      }

      // --- oven proximity sizzle ---
      if (world && world.obstacles && sizzleT <= 0) {
        for (var k = 0; k < world.obstacles.length; k++) {
          var ob = world.obstacles[k];
          if (ob.type !== 'oven') continue;
          var dxo = t.x - ob.x, dzo = t.z - ob.z;
          if (dxo * dxo + dzo * dzo < 9) { emit('sizzle'); sizzleT = 0.6; break; }
        }
      }

      // --- footsteps ---
      if (t.y <= 0.01) {
        stepT += dt;
        if (stepT >= 0.28) { stepT = 0; emit('step'); }
      }

      game.score = Math.floor(game.distance) + game.corn * 25;

      // --- end conditions ---
      if (game.feathers <= 0 || game.farmerGap <= 0.6) {
        game.state = 'caught'; emit('caught');
      } else if (world && world.finishZ != null && t.z <= world.finishZ) {
        game.state = 'escaped'; emit('escaped');
      }

      // --- animation ---
      var speedNorm = clamp(speed / 16, 0, 1);
      var turkeyMode = t.y > 0.05 ? 'jump' : (t.ducking ? 'duck' : 'run');
      try { if (G.animateTurkey && t.group) G.animateTurkey(t.group, game.time, speedNorm, turkeyMode); } catch (e) {}
      try { if (G.animateFarmer && f.group) G.animateFarmer(f.group, game.time, clamp(f.speed / 16, 0, 1), f.mode === 'search' ? 'search' : 'run'); } catch (e) {}
      syncMeshes(dt);
    };

    buildAll();
    return game;
  };
})();
