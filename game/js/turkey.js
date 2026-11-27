// turkey.js — GOBBLE RUN turkey model + animation (Builder A)
// Classic script, shares global G. All primitives, no external assets.
(function () {
  'use strict';

  function mat(color, rough) {
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: rough === undefined ? 0.75 : rough,
      metalness: 0.0,
      flatShading: true
    });
  }

  function box(w, h, d, color) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function sphere(r, color, sx, sy, sz) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 11), mat(color));
    if (sx !== undefined) m.scale.set(sx, sy, sz);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function cone(r, h, color, seg) {
    var m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 10), mat(color));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function cyl(rt, rb, h, color, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), mat(color));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  // Palette
  var COL = {
    body: 0x8a5a2b,      // warm brown
    bodyDark: 0x6b421e,
    belly: 0xd9a86c,     // tan chest
    tailBase: 0x7a4a22,
    tailMid: 0xb5712e,
    tailTip: 0xf08a24,   // orange tips
    neck: 0x3a6ea5,      // blue-ish neck (turkey wattle area tint)
    head: 0x4a86c8,      // bright blue head (readable)
    beak: 0xf6a21a,
    wattle: 0xe23b3b,
    leg: 0xf08a24,
    eye: 0x1a1a1a,
    eyeWhite: 0xffffff
  };

  // Build a turkey ~1.1 units tall, facing -Z (direction of travel).
  // Origin at ground (y=0 under feet).
  function buildTurkey() {
    var g = new THREE.Group();
    g.name = 'turkey';

    // ---- body (round, scaled sphere) ----
    var body = new THREE.Group();
    body.name = 'body';
    var bodyMesh = sphere(0.42, COL.body, 1.0, 0.92, 1.25);
    bodyMesh.position.set(0, 0.62, 0.08);
    body.add(bodyMesh);

    // belly / chest patch (lighter, front)
    var chest = sphere(0.34, COL.belly, 0.82, 0.78, 0.7);
    chest.position.set(0, 0.58, -0.34);
    body.add(chest);

    // ---- tail fan (flattened boxes in a fan, behind body at +Z) ----
    var tail = new THREE.Group();
    tail.name = 'tail';
    tail.position.set(0, 0.62, 0.48);
    var featherCount = 9;
    var fanSpread = 1.9; // radians total
    for (var i = 0; i < featherCount; i++) {
      var t = featherCount === 1 ? 0 : (i / (featherCount - 1) - 0.5);
      var ang = t * fanSpread;
      var feather = new THREE.Group();
      // shaft
      var shaft = box(0.09, 0.62, 0.04, COL.tailBase);
      shaft.position.y = 0.31;
      feather.add(shaft);
      // mid band
      var mid = box(0.13, 0.22, 0.045, COL.tailMid);
      mid.position.y = 0.52;
      feather.add(mid);
      // orange tip
      var tip = box(0.15, 0.18, 0.05, COL.tailTip);
      tip.position.y = 0.70;
      feather.add(tip);
      feather.rotation.z = ang;
      feather.rotation.x = -0.55; // tilt back/up
      tail.add(feather);
    }
    body.add(tail);

    // ---- neck + head ----
    var head = new THREE.Group();
    head.name = 'head';
    head.position.set(0, 0.78, -0.42);
    // neck (angled cylinder)
    var neck = cyl(0.09, 0.13, 0.34, COL.neck, 10);
    neck.position.set(0, 0.05, 0.08);
    neck.rotation.x = 0.6;
    head.add(neck);
    // head sphere
    var skull = sphere(0.17, COL.head, 0.95, 1.0, 1.05);
    skull.position.set(0, 0.22, -0.06);
    head.add(skull);
    // beak (cone pointing -Z / forward)
    var beak = cone(0.07, 0.22, COL.beak, 8);
    beak.position.set(0, 0.20, -0.26);
    beak.rotation.x = -Math.PI / 2;
    head.add(beak);
    // lower beak
    var beakLo = cone(0.05, 0.14, 0xd9821a, 8);
    beakLo.position.set(0, 0.14, -0.22);
    beakLo.rotation.x = -Math.PI / 2 + 0.25;
    head.add(beakLo);
    // red wattle (small sphere under beak + snood on top)
    var wattle = sphere(0.07, COL.wattle, 0.8, 1.3, 0.8);
    wattle.position.set(0, 0.06, -0.20);
    head.add(wattle);
    var snood = sphere(0.045, COL.wattle, 0.7, 1.4, 0.7);
    snood.position.set(0, 0.30, -0.20);
    snood.rotation.x = 0.4;
    head.add(snood);
    // eyes (white + pupil, both sides)
    [-1, 1].forEach(function (s) {
      var ew = sphere(0.045, COL.eyeWhite);
      ew.position.set(s * 0.13, 0.27, -0.12);
      head.add(ew);
      var ep = sphere(0.024, COL.eye);
      ep.position.set(s * 0.155, 0.27, -0.145);
      head.add(ep);
      // worried brow (tiny box)
      var brow = box(0.09, 0.02, 0.02, 0x2b2b2b);
      brow.position.set(s * 0.12, 0.33, -0.13);
      brow.rotation.z = s * -0.5;
      head.add(brow);
    });
    body.add(head);

    // ---- wings (flattened boxes on sides, pivot at shoulder) ----
    function makeWing(side) {
      var w = new THREE.Group();
      w.name = side < 0 ? 'wingL' : 'wingR';
      w.position.set(side * 0.38, 0.74, 0.02);
      var upper = box(0.08, 0.34, 0.42, COL.bodyDark);
      upper.position.set(side * 0.04, -0.14, 0.02);
      w.add(upper);
      var tip = box(0.06, 0.22, 0.30, COL.tailMid);
      tip.position.set(side * 0.06, -0.36, 0.06);
      w.add(tip);
      // feather fingers
      for (var f = 0; f < 3; f++) {
        var fg = box(0.04, 0.14, 0.05, COL.tailTip);
        fg.position.set(side * 0.07, -0.50, -0.06 + f * 0.09);
        w.add(fg);
      }
      w.rotation.z = side * 0.25;
      return w;
    }
    var wingL = makeWing(-1);
    var wingR = makeWing(1);
    body.add(wingL);
    body.add(wingR);

    g.add(body);

    // ---- legs (pivot at hip, y~0.38) ----
    function makeLeg(side) {
      var leg = new THREE.Group();
      leg.name = side < 0 ? 'legL' : 'legR';
      leg.position.set(side * 0.16, 0.40, 0.02);
      var thigh = cyl(0.055, 0.045, 0.20, COL.bodyDark, 8);
      thigh.position.y = -0.08;
      leg.add(thigh);
      var shin = cyl(0.028, 0.028, 0.24, COL.leg, 8);
      shin.position.y = -0.26;
      leg.add(shin);
      // foot: 3 toes (flattened boxes fanned forward)
      var foot = new THREE.Group();
      foot.position.set(0, -0.38, -0.02);
      for (var ti = -1; ti <= 1; ti++) {
        var toe = box(0.045, 0.025, 0.16, COL.leg);
        toe.position.set(ti * 0.055, 0, -0.06);
        toe.rotation.y = ti * 0.35;
        foot.add(toe);
      }
      var backToe = box(0.04, 0.025, 0.09, COL.leg);
      backToe.position.set(0, 0, 0.05);
      foot.add(backToe);
      leg.add(foot);
      return leg;
    }
    var legL = makeLeg(-1);
    var legR = makeLeg(1);
    g.add(legL);
    g.add(legR);

    g.userData.parts = {
      body: body,
      head: head,
      tail: tail,
      legL: legL,
      legR: legR,
      wingL: wingL,
      wingR: wingR
    };
    g.userData.baseY = 0; // ground origin
    // Collect every material once so setTurkeyFlash can tint them cheaply.
    var mats = [];
    g.traverse(function (obj) {
      if (obj.isMesh && obj.material && mats.indexOf(obj.material) === -1) mats.push(obj.material);
    });
    g.userData.mats = mats;
    return g;
  }

  // Hit flash: amount 0..1 mixes every material's emissive toward white.
  function setTurkeyFlash(turkey, amount) {
    if (!turkey || !turkey.userData.mats) return;
    var a = Math.max(0, Math.min(1, amount || 0));
    var mats = turkey.userData.mats;
    for (var i = 0; i < mats.length; i++) {
      var m = mats[i];
      if (m.emissive) m.emissive.setRGB(a * 0.9, a * 0.85, a * 0.8);
    }
  }

  // Reset all part transforms to neutral pose (called each frame before posing).
  function resetPose(p) {
    p.body.position.set(0, 0, 0);
    p.body.rotation.set(0, 0, 0);
    p.body.scale.set(1, 1, 1);
    p.head.position.set(0, 0.78, -0.42);
    p.head.rotation.set(0, 0, 0);
    p.tail.rotation.set(0, 0, 0);
    p.legL.rotation.set(0, 0, 0);
    p.legR.rotation.set(0, 0, 0);
    p.legL.position.set(-0.16, 0.40, 0.02);
    p.legR.position.set(0.16, 0.40, 0.02);
    p.wingL.rotation.set(0, 0, -0.25);
    p.wingR.rotation.set(0, 0, 0.25);
    p.wingL.position.set(-0.38, 0.74, 0.02);
    p.wingR.position.set(0.38, 0.74, 0.02);
  }

  // animateTurkey(turkey, t, speedNorm, mode, lean)
  // t: seconds (monotonic). speedNorm: 0..1 (1 = full sprint).
  // mode: 'run' | 'idle' | 'jump' | 'duck' | 'caught'
  // lean: -1..1 lateral input; the body rolls into lane changes.
  function animateTurkey(turkey, t, speedNorm, mode, lean) {
    if (!turkey || !turkey.userData.parts) return;
    var p = turkey.userData.parts;
    var s = Math.max(0, Math.min(1, speedNorm || 0));
    resetPose(p);

    if (mode === 'run') {
      var freq = 6 + s * 8; // steps/sec-ish
      var ph = t * freq * Math.PI;
      var swing = 0.55 + s * 0.45;
      p.legL.rotation.x = Math.sin(ph) * swing;
      p.legR.rotation.x = Math.sin(ph + Math.PI) * swing;
      // knee-ish lift via slight z on swing leg
      p.legL.rotation.z = Math.max(0, Math.sin(ph)) * 0.08;
      p.legR.rotation.z = Math.max(0, Math.sin(ph + Math.PI)) * -0.08;
      // body bob + forward lean + roll into lane changes
      p.body.position.y = Math.abs(Math.sin(ph)) * (0.03 + s * 0.05);
      p.body.rotation.x = -0.08 - s * 0.14;
      p.body.rotation.z = Math.sin(ph) * 0.05 - (lean || 0) * 0.28;
      p.body.rotation.y = -(lean || 0) * 0.18;
      p.head.rotation.z = -(lean || 0) * 0.2;
      // head bob counter + look forward
      p.head.position.y = 0.78 + Math.sin(ph * 2) * 0.02;
      p.head.rotation.x = 0.10 + s * 0.08;
      // wings: slight flap, more at speed (panic flap)
      var flap = Math.sin(ph * 0.5 + 0.6) * (0.15 + s * 0.35);
      p.wingL.rotation.z = -0.25 - flap;
      p.wingR.rotation.z = 0.25 + flap;
      p.wingL.rotation.x = Math.sin(ph) * 0.10;
      p.wingR.rotation.x = Math.sin(ph + Math.PI) * 0.10;
      // tail wiggle
      p.tail.rotation.y = Math.sin(ph * 0.5) * 0.10;
      p.tail.rotation.x = Math.sin(ph) * 0.04;
    } else if (mode === 'idle') {
      var b = Math.sin(t * 2.2);
      p.body.position.y = b * 0.015;
      p.body.scale.set(1, 1 + b * 0.015, 1); // breathing
      p.head.rotation.y = Math.sin(t * 0.7) * 0.35;
      // occasional peck: sharp dip every ~3s
      var cyc = t % 3.2;
      var peck = 0;
      if (cyc < 0.35) peck = Math.sin((cyc / 0.35) * Math.PI) * 0.85;
      p.head.rotation.x = peck;
      p.head.position.y = 0.78 - peck * 0.10;
      p.head.position.z = -0.42 - peck * 0.06;
      // tail slow sway, wings settled
      p.tail.rotation.y = Math.sin(t * 1.1) * 0.08;
      p.wingL.rotation.z = -0.25 + Math.sin(t * 2.2) * 0.03;
      p.wingR.rotation.z = 0.25 - Math.sin(t * 2.2) * 0.03;
      // weight shift
      p.body.rotation.z = Math.sin(t * 0.9) * 0.03;
      p.legL.rotation.x = Math.sin(t * 0.9) * 0.04;
      p.legR.rotation.x = Math.sin(t * 0.9 + Math.PI) * 0.04;
    } else if (mode === 'jump') {
      // legs tucked, wings spread wide, head up
      p.legL.rotation.x = 0.9;
      p.legR.rotation.x = 0.9;
      p.legL.position.y = 0.46;
      p.legR.position.y = 0.46;
      var spread = 1.15 + Math.sin(t * 18) * 0.18; // frantic flap while airborne
      p.wingL.rotation.z = -spread;
      p.wingR.rotation.z = spread;
      p.wingL.rotation.y = 0.25;
      p.wingR.rotation.y = -0.25;
      p.body.rotation.x = -0.22;
      p.body.rotation.z = -(lean || 0) * 0.35;
      p.body.position.y = 0.04;
      p.head.rotation.x = -0.15;
      p.head.position.y = 0.82;
      p.tail.rotation.x = 0.25;
    } else if (mode === 'duck') {
      // body lowered & squashed, head down, wings tucked tight
      p.body.position.y = -0.20;
      p.body.scale.set(1.05, 0.78, 1.05);
      p.body.rotation.x = 0.12;
      p.head.position.set(0, 0.52, -0.30);
      p.head.rotation.x = 0.55;
      p.legL.rotation.x = 0.55;
      p.legR.rotation.x = 0.55;
      p.legL.position.y = 0.28;
      p.legR.position.y = 0.28;
      p.wingL.rotation.z = -0.08;
      p.wingR.rotation.z = 0.08;
      p.tail.rotation.x = -0.15;
    } else if (mode === 'caught') {
      // toppled on back/side, legs kicking up, slight spin wobble
      turkey.rotation.x = -Math.PI / 2 + 0.25;
      turkey.rotation.z = Math.sin(t * 3.0) * 0.18;
      turkey.position.y = Math.max(turkey.position.y, 0.30);
      p.body.position.y = 0.02;
      p.body.rotation.x = 0.2;
      // legs up, kicking
      p.legL.rotation.x = -1.4 + Math.sin(t * 10) * 0.35;
      p.legR.rotation.x = -1.4 + Math.sin(t * 10 + Math.PI) * 0.35;
      // wings splayed
      p.wingL.rotation.z = -1.3;
      p.wingR.rotation.z = 1.3;
      p.wingL.rotation.x = Math.sin(t * 8) * 0.2;
      p.wingR.rotation.x = Math.sin(t * 8 + 1) * 0.2;
      // head lolling, dizzy sway
      p.head.rotation.z = Math.sin(t * 2.4) * 0.4;
      p.head.rotation.x = 0.3;
      p.tail.rotation.y = Math.sin(t * 4) * 0.15;
      return; // skip upright cleanup below
    } else {
      // unknown mode -> idle-ish
      p.body.position.y = Math.sin(t * 2.2) * 0.015;
    }

    // Non-caught modes: ensure turkey itself is upright (game controls y for jumps).
    if (mode !== 'caught') {
      turkey.rotation.x = 0;
      turkey.rotation.z = 0;
    }
  }

  G.buildTurkey = buildTurkey;
  G.animateTurkey = animateTurkey;
  G.setTurkeyFlash = setTurkeyFlash;
})();
