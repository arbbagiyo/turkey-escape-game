// farmer.js — GOBBLE RUN farmer model + animation (Builder A)
// Classic script, shares global G. All primitives, no external assets.
(function () {
  'use strict';

  function mat(color, rough, opts) {
    var m = new THREE.MeshStandardMaterial({
      color: color,
      roughness: rough === undefined ? 0.8 : rough,
      metalness: 0.0,
      flatShading: true
    });
    if (opts) { for (var k in opts) m[k] = opts[k]; }
    return m;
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
  function cyl(rt, rb, h, color, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), mat(color));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  var COL = {
    overalls: 0x2f5fb3,   // blue denim
    overallsDark: 0x24497f,
    shirt: 0xc0392b,      // red plaid-ish shirt (solid red + stripe boxes)
    shirtDark: 0x922b21,
    skin: 0xf2c79b,
    hat: 0xe8c95a,        // straw
    hatBand: 0x8a5a2b,
    boot: 0x4a2f1a,
    hair: 0x5a3a1a,
    pole: 0x8a5a2b,
    netRing: 0x9aa5b1,
    netMesh: 0xffffff
  };

  // Plaid-ish shirt texture via canvas (red with darker checks).
  function makePlaidTexture() {
    try {
      var c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      var x = c.getContext('2d');
      x.fillStyle = '#c0392b'; x.fillRect(0, 0, 128, 128);
      x.fillStyle = 'rgba(146,43,33,0.55)';
      for (var i = 0; i < 128; i += 32) { x.fillRect(i, 0, 10, 128); x.fillRect(0, i, 128, 10); }
      x.fillStyle = 'rgba(255,255,255,0.35)';
      for (var j = 16; j < 128; j += 32) { x.fillRect(j, 0, 3, 128); x.fillRect(0, j, 128, 3); }
      var tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 2);
      return tex;
    } catch (e) { return null; }
  }

  // Build a farmer ~1.9 units tall, facing -Z. Origin at ground.
  function buildFarmer() {
    var g = new THREE.Group();
    g.name = 'farmer';
    var plaid = makePlaidTexture();

    // ---- legs (blue overalls + boots), pivot at hip y~0.95 ----
    function makeLeg(side) {
      var leg = new THREE.Group();
      leg.name = side < 0 ? 'legL' : 'legR';
      leg.position.set(side * 0.16, 0.98, 0);
      var thigh = box(0.20, 0.48, 0.24, COL.overalls);
      thigh.position.y = -0.24;
      leg.add(thigh);
      var shin = box(0.17, 0.42, 0.20, COL.overallsDark);
      shin.position.y = -0.66;
      leg.add(shin);
      // cuff
      var cuff = box(0.19, 0.09, 0.22, COL.overalls);
      cuff.position.y = -0.84;
      leg.add(cuff);
      // boot
      var boot = box(0.19, 0.12, 0.34, COL.boot);
      boot.position.set(0, -0.92, -0.05);
      leg.add(boot);
      return leg;
    }
    var legL = makeLeg(-1);
    var legR = makeLeg(1);
    g.add(legL);
    g.add(legR);

    // ---- torso group (hips + shirt + overalls bib) ----
    var torso = new THREE.Group();
    torso.name = 'torso';
    torso.position.y = 0.98;
    g.add(torso);

    var hips = box(0.52, 0.22, 0.30, COL.overalls);
    hips.position.y = 0.08;
    torso.add(hips);

    var shirtMat = plaid
      ? new THREE.MeshStandardMaterial({ map: plaid, roughness: 0.85, flatShading: true })
      : mat(COL.shirt);
    var chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.32), shirtMat);
    chest.position.y = 0.44;
    chest.castShadow = true; chest.receiveShadow = true;
    torso.add(chest);

    // overalls bib + straps + buttons
    var bib = box(0.34, 0.30, 0.04, COL.overalls);
    bib.position.set(0, 0.40, -0.17);
    torso.add(bib);
    [-1, 1].forEach(function (s) {
      var strap = box(0.09, 0.34, 0.03, COL.overalls);
      strap.position.set(s * 0.13, 0.62, -0.16);
      torso.add(strap);
      var btn = cyl(0.025, 0.025, 0.02, 0xd9a441, 8);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(s * 0.13, 0.54, -0.19);
      torso.add(btn);
    });
    // belt
    var belt = box(0.58, 0.08, 0.34, COL.boot);
    belt.position.y = 0.20;
    torso.add(belt);

    // ---- arms (pivot at shoulder), shirt sleeves + skin hands ----
    function makeArm(side) {
      var arm = new THREE.Group();
      arm.name = side < 0 ? 'armL' : 'armR';
      arm.position.set(side * 0.34, 0.64, 0);
      var upper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.36, 0.17), shirtMat);
      upper.position.y = -0.17;
      upper.castShadow = true; upper.receiveShadow = true;
      arm.add(upper);
      var fore = box(0.13, 0.30, 0.15, COL.skin);
      fore.position.y = -0.48;
      arm.add(fore);
      var hand = sphere(0.08, COL.skin, 1, 0.9, 1);
      hand.position.y = -0.66;
      arm.add(hand);
      arm.rotation.z = side * 0.12;
      return arm;
    }
    var armL = makeArm(-1);
    var armR = makeArm(1);
    torso.add(armL);
    torso.add(armR);

    // ---- butterfly net prop in right hand ----
    var net = new THREE.Group();
    net.name = 'net';
    // attach near right hand (end of armR)
    net.position.set(0, -0.66, -0.04);
    armR.add(net);
    var pole = cyl(0.022, 0.022, 1.15, COL.pole, 8);
    pole.position.y = 0.45;
    net.add(pole);
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.028, 10, 24),
      mat(COL.netRing, 0.4)
    );
    ring.position.y = 1.05;
    ring.castShadow = true;
    net.add(ring);
    // net bag: translucent cone-ish (open cylinder) inside ring
    var bagMat = new THREE.MeshStandardMaterial({
      color: COL.netMesh, transparent: true, opacity: 0.35,
      side: THREE.DoubleSide, roughness: 0.9, flatShading: true
    });
    var bag = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.10, 0.45, 12, 1, true), bagMat);
    bag.position.y = 0.85;
    net.add(bag);
    // net cross strings (thin boxes)
    for (var ci = 0; ci < 3; ci++) {
      var str = box(0.62, 0.008, 0.008, 0xdddddd);
      str.position.y = 1.05;
      str.rotation.y = ci * Math.PI / 3;
      net.add(str);
    }
    net.rotation.x = 0.3;

    // ---- head + straw hat ----
    var head = new THREE.Group();
    head.name = 'head';
    head.position.set(0, 0.76, 0);
    torso.add(head);
    var neck = cyl(0.09, 0.10, 0.12, COL.skin, 10);
    neck.position.y = 0.02;
    head.add(neck);
    var skull = sphere(0.21, COL.skin, 0.92, 1.05, 0.95);
    skull.position.y = 0.22;
    head.add(skull);
    // nose + ears
    var nose = sphere(0.05, 0xe8b07e, 0.8, 0.9, 1.1);
    nose.position.set(0, 0.20, -0.20);
    head.add(nose);
    [-1, 1].forEach(function (s) {
      var ear = sphere(0.055, COL.skin, 0.5, 0.9, 0.7);
      ear.position.set(s * 0.20, 0.22, 0);
      head.add(ear);
      var eye = sphere(0.028, 0x1a1a1a);
      eye.position.set(s * 0.08, 0.27, -0.18);
      head.add(eye);
      var brow = box(0.09, 0.02, 0.02, COL.hair);
      brow.position.set(s * 0.08, 0.32, -0.18);
      brow.rotation.z = s * 0.35; // grumpy slant
      head.add(brow);
    });
    // mustache
    var stache = box(0.20, 0.045, 0.05, COL.hair);
    stache.position.set(0, 0.12, -0.19);
    head.add(stache);
    // straw hat: brim (flat cylinder) + crown + band
    var brim = cyl(0.38, 0.40, 0.035, COL.hat, 20);
    brim.position.y = 0.38;
    head.add(brim);
    var crown = cyl(0.20, 0.24, 0.18, COL.hat, 16);
    crown.position.y = 0.48;
    head.add(crown);
    var band = cyl(0.245, 0.25, 0.06, COL.hatBand, 16);
    band.position.y = 0.41;
    head.add(band);

    g.userData.parts = {
      armL: armL,
      armR: armR,
      legL: legL,
      legR: legR,
      net: net,
      head: head,
      torso: torso
    };
    return g;
  }

  function resetPose(p) {
    p.torso.position.set(0, 0.98, 0);
    p.torso.rotation.set(0, 0, 0);
    p.head.position.set(0, 0.76, 0);
    p.head.rotation.set(0, 0, 0);
    p.legL.position.set(-0.16, 0.98, 0);
    p.legR.position.set(0.16, 0.98, 0);
    p.legL.rotation.set(0, 0, 0);
    p.legR.rotation.set(0, 0, 0);
    p.armL.position.set(-0.34, 0.64, 0);
    p.armR.position.set(0.34, 0.64, 0);
    p.armL.rotation.set(0, 0, -0.12);
    p.armR.rotation.set(0, 0, 0.12);
    p.net.rotation.set(0.3, 0, 0);
    p.net.position.set(0, -0.66, -0.04);
  }

  // animateFarmer(farmer, t, speedNorm, mode)
  // mode: 'run' | 'search' | 'idle' | 'lunge' | 'stumble'
  function animateFarmer(farmer, t, speedNorm, mode) {
    if (!farmer || !farmer.userData.parts) return;
    var p = farmer.userData.parts;
    var s = Math.max(0, Math.min(1, speedNorm || 0));
    resetPose(p);
    farmer.rotation.x = 0;
    farmer.rotation.z = 0;

    if (mode === 'run') {
      var freq = 5 + s * 5;
      var ph = t * freq * Math.PI;
      var swing = 0.55 + s * 0.40;
      p.legL.rotation.x = Math.sin(ph) * swing;
      p.legR.rotation.x = Math.sin(ph + Math.PI) * swing;
      // left arm pumps opposite; right arm holds net up/forward
      p.armL.rotation.x = Math.sin(ph + Math.PI) * swing * 0.9;
      p.armL.rotation.z = -0.15;
      p.armR.rotation.x = -1.15 + Math.sin(ph) * 0.12; // raised forward
      p.armR.rotation.z = 0.35;
      // net raised, ready to scoop; bobs with stride
      p.net.rotation.x = -0.5 + Math.sin(ph * 2) * 0.08;
      p.net.rotation.z = Math.sin(ph) * 0.10;
      // torso lean + bob + sway
      p.torso.position.y = 0.98 + Math.abs(Math.sin(ph)) * 0.05;
      p.torso.rotation.x = -0.10 - s * 0.10;
      p.torso.rotation.y = Math.sin(ph) * 0.08;
      p.torso.rotation.z = Math.sin(ph) * 0.04;
      // head: fixed stare forward (toward turkey), slight bounce
      p.head.rotation.x = 0.12;
      p.head.position.y = 0.76 + Math.sin(ph * 2) * 0.015;
    } else if (mode === 'search') {
      // slow shuffling steps, head scanning left/right, net lowered & sweeping
      var sph = t * 2.2 * Math.PI;
      p.legL.rotation.x = Math.sin(sph) * 0.28;
      p.legR.rotation.x = Math.sin(sph + Math.PI) * 0.28;
      p.torso.position.y = 0.98 + Math.abs(Math.sin(sph)) * 0.02;
      p.torso.rotation.x = 0.10; // hunched, peering
      // head turns left/right (scan), pauses at extremes via eased sine
      var scan = Math.sin(t * 0.9);
      var eased = scan * Math.abs(scan) * 1.4; // dwell at extremes
      p.head.rotation.y = eased * 0.85;
      p.head.rotation.x = 0.22 + Math.sin(t * 1.7) * 0.05;
      // left arm hangs, slight swing; right arm low, net sweeping side to side
      p.armL.rotation.x = Math.sin(sph + Math.PI) * 0.18;
      p.armR.rotation.x = -0.45 + Math.sin(t * 0.9 + 0.5) * 0.15;
      p.armR.rotation.z = 0.25 + Math.sin(t * 0.9) * 0.30;
      p.net.rotation.x = 0.9; // lowered toward ground
      p.net.rotation.y = Math.sin(t * 0.9) * 0.4;
      // occasional scratch-head? keep simple: slight head tilt
      p.head.rotation.z = Math.sin(t * 0.45) * 0.08;
    } else if (mode === 'lunge') {
      // full-extension dive: torso pitched far forward, net arm reaching out,
      // back leg kicked behind — the "gotcha!" moment.
      var lp = Math.min(1, (t * 6) % 1.2); // quick snap forward
      p.torso.rotation.x = -0.35 - lp * 0.35;
      p.torso.position.y = 0.98 - lp * 0.10;
      p.armR.rotation.x = -1.9; // net arm thrust forward-down
      p.armR.rotation.z = 0.15;
      p.net.rotation.x = -1.2; // ring flat, ready to scoop
      p.armL.rotation.x = 1.1; // left arm thrown back for balance
      p.legL.rotation.x = -0.9; // front leg planted
      p.legR.rotation.x = 1.0; // back leg kicked out
      p.head.rotation.x = -0.25; // eyes locked on the turkey
    } else if (mode === 'stumble') {
      // face-plant recovery: pitched forward, arms windmilling, net dragging
      var wob = Math.sin(t * 9);
      p.torso.rotation.x = 0.45 + wob * 0.06;
      p.torso.position.y = 0.90;
      p.armL.rotation.x = wob * 1.4;
      p.armR.rotation.x = -wob * 1.4;
      p.armL.rotation.z = -0.7;
      p.armR.rotation.z = 0.7;
      p.net.rotation.x = 1.4; // net dragging on the ground
      p.legL.rotation.x = Math.sin(t * 7) * 0.5;
      p.legR.rotation.x = Math.sin(t * 7 + Math.PI) * 0.5;
      p.head.rotation.x = 0.5; // looking at the dirt
      p.head.rotation.z = Math.sin(t * 5) * 0.2;
    } else { // 'idle'
      var b = Math.sin(t * 1.8);
      p.torso.position.y = 0.98 + b * 0.012;
      p.torso.rotation.x = b * 0.02;
      p.head.rotation.y = Math.sin(t * 0.5) * 0.25;
      p.head.rotation.x = 0.05 + Math.sin(t * 1.1) * 0.03;
      p.armL.rotation.x = Math.sin(t * 1.8) * 0.05;
      p.armR.rotation.x = -0.25 + Math.sin(t * 1.8 + 1) * 0.04; // net resting forward-low
      p.net.rotation.x = 0.55;
      // weight shift
      p.torso.rotation.z = Math.sin(t * 0.6) * 0.03;
      p.legL.rotation.x = Math.sin(t * 0.6) * 0.03;
      p.legR.rotation.x = Math.sin(t * 0.6 + Math.PI) * 0.03;
    }
  }

  G.buildFarmer = buildFarmer;
  G.animateFarmer = animateFarmer;
})();
