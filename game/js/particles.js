// particles.js — GOBBLE RUN pooled particle bursts (Builder A)
// Classic script, shares global G. Points-based, no external assets.
(function () {
  'use strict';

  // createParticles(scene): { burst(pos, color, n, spread), update(dt) }
  // - pos: THREE.Vector3 (or {x,y,z})
  // - color: hex number (e.g. 0xffffff) — single color per burst
  // - n: particle count (clamped to pool capacity)
  // - spread: optional speed scale (default 1)
  // Particles have gravity, drag, fade-out via size/alpha shrink, and recycle.
  function createParticles(scene) {
    var MAX = 1200; // pool size

    var positions = new Float32Array(MAX * 3);
    var colors = new Float32Array(MAX * 3);
    var sizes = new Float32Array(MAX);

    // CPU-side state
    var vel = new Float32Array(MAX * 3);
    var life = new Float32Array(MAX);     // remaining seconds
    var lifeMax = new Float32Array(MAX);
    var grav = new Float32Array(MAX);     // gravity multiplier per particle
    var drag = new Float32Array(MAX);
    var baseSize = new Float32Array(MAX);
    var active = new Uint8Array(MAX);
    var cursor = 0; // round-robin allocation

    // Park all particles far below ground initially
    for (var i = 0; i < MAX; i++) {
      positions[i * 3 + 1] = -100;
      sizes[i] = 0;
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    // Soft round sprite via canvas (feather/dust look)
    function makeSprite() {
      try {
        var c = document.createElement('canvas');
        c.width = 64; c.height = 64;
        var x = c.getContext('2d');
        var grad = x.createRadialGradient(32, 32, 2, 32, 32, 30);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = grad;
        x.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(c);
      } catch (e) { return null; }
    }

    var mat = new THREE.PointsMaterial({
      size: 0.22,
      map: makeSprite(),
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      sizeAttenuation: true,
      alphaTest: 0.01
    });

    var points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 10;
    scene.add(points);

    var tmpColor = new THREE.Color();

    function burst(pos, color, n, spread) {
      if (!pos) return;
      var count = Math.max(1, Math.min(MAX, (n | 0) || 12));
      var sp = (spread === undefined || spread === null) ? 1 : spread;
      tmpColor.setHex(color === undefined ? 0xffffff : color);
      var px = pos.x || 0, py = pos.y || 0, pz = pos.z || 0;

      for (var k = 0; k < count; k++) {
        var idx = cursor;
        cursor = (cursor + 1) % MAX;
        var i3 = idx * 3;

        positions[i3] = px + (Math.random() - 0.5) * 0.25;
        positions[i3 + 1] = py + (Math.random() - 0.5) * 0.25;
        positions[i3 + 2] = pz + (Math.random() - 0.5) * 0.25;

        // Random direction, biased upward (feathers/dust puff up then settle)
        var theta = Math.random() * Math.PI * 2;
        var up = Math.random() * 1.4 + 0.4;
        var rad = Math.random() * 1.6;
        vel[i3] = Math.cos(theta) * rad * sp;
        vel[i3 + 1] = up * 1.8 * sp;
        vel[i3 + 2] = Math.sin(theta) * rad * sp;

        // Slight per-particle color jitter
        var jit = 0.85 + Math.random() * 0.3;
        colors[i3] = Math.min(1, tmpColor.r * jit);
        colors[i3 + 1] = Math.min(1, tmpColor.g * jit);
        colors[i3 + 2] = Math.min(1, tmpColor.b * jit);

        lifeMax[idx] = life[idx] = 0.5 + Math.random() * 0.9;
        grav[idx] = 0.55 + Math.random() * 0.5; // feathers float (low gravity)
        drag[idx] = 1.6 + Math.random() * 1.2;
        baseSize[idx] = 0.6 + Math.random() * 0.9;
        active[idx] = 1;
        sizes[idx] = baseSize[idx];
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      geo.attributes.size.needsUpdate = true;
    }

    function update(dt) {
      if (!dt || dt <= 0) return;
      dt = Math.min(dt, 0.05); // clamp tab-switch spikes
      var anyAlive = false;
      for (var idx = 0; idx < MAX; idx++) {
        if (!active[idx]) continue;
        life[idx] -= dt;
        var i3 = idx * 3;
        if (life[idx] <= 0) {
          active[idx] = 0;
          positions[i3 + 1] = -100;
          sizes[idx] = 0;
          continue;
        }
        anyAlive = true;
        // integrate: gravity + drag
        var d = Math.max(0, 1 - drag[idx] * dt);
        vel[i3] *= d;
        vel[i3 + 2] *= d;
        vel[i3 + 1] = vel[i3 + 1] * d - 6.5 * grav[idx] * dt;
        // gentle flutter (feather sway)
        vel[i3] += Math.sin(life[idx] * 14 + idx) * 0.35 * dt;
        positions[i3] += vel[i3] * dt;
        positions[i3 + 1] += vel[i3 + 1] * dt;
        positions[i3 + 2] += vel[i3 + 2] * dt;
        // floor bounce/settle
        if (positions[i3 + 1] < 0.03) {
          positions[i3 + 1] = 0.03;
          vel[i3 + 1] *= -0.25;
          vel[i3] *= 0.7; vel[i3 + 2] *= 0.7;
        }
        // shrink as life fades
        var f = life[idx] / lifeMax[idx];
        sizes[idx] = baseSize[idx] * (0.35 + 0.65 * f);
      }
      if (anyAlive) {
        geo.attributes.position.needsUpdate = true;
        geo.attributes.size.needsUpdate = true;
      }
    }

    // Convenience presets (not required by contract, handy for game code)
    function featherBurst(pos, n) { burst(pos, 0xf5e6c8, n || 14, 1.0); }
    function dustBurst(pos, n) { burst(pos, 0xcbb28a, n || 10, 0.7); }
    function cornBurst(pos, n) { burst(pos, 0xf6c90e, n || 12, 0.9); }

    // Thanksgiving confetti: autumn palette, wide spread, long float.
    var CONFETTI_COLORS = [0xe8873a, 0xd94f30, 0xf6c90e, 0x8a3324, 0x6aa84f];
    function confetti(pos, n) {
      var total = Math.max(10, n || 60);
      var per = Math.max(2, Math.floor(total / CONFETTI_COLORS.length));
      for (var c = 0; c < CONFETTI_COLORS.length; c++) {
        burst(pos, CONFETTI_COLORS[c], per, 3.2);
      }
    }

    function dispose() {
      scene.remove(points);
      geo.dispose();
      mat.dispose();
      if (mat.map) mat.map.dispose();
    }

    return {
      burst: burst,
      update: update,
      featherBurst: featherBurst,
      dustBurst: dustBurst,
      cornBurst: cornBurst,
      confetti: confetti,
      dispose: dispose,
      points: points
    };
  }

  G.createParticles = createParticles;
})();
