// world.js — GOBBLE RUN track/world generation (Builder A)
// Classic script, shares global G. Track runs toward -Z, x in [-4.5, 4.5], ground y=0.
(function () {
  'use strict';

  // ---------- seeded RNG (mulberry32) ----------
  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rngRange(rng, lo, hi) { return lo + rng() * (hi - lo); }
  function rngPick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }

  // ---------- helpers ----------
  function mat(color, rough, opts) {
    var m = new THREE.MeshStandardMaterial({
      color: color, roughness: rough === undefined ? 0.85 : rough,
      metalness: 0.0, flatShading: true
    });
    if (opts) { for (var k in opts) m[k] = opts[k]; }
    return m;
  }
  function box(w, h, d, color, y) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.castShadow = true; m.receiveShadow = true;
    if (y !== undefined) m.position.y = y;
    return m;
  }
  function cyl(rt, rb, h, color, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), mat(color));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function cone(r, h, color, seg) {
    var m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 10), mat(color));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function sphere(r, color, sx, sy, sz) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat(color));
    if (sx !== undefined) m.scale.set(sx, sy, sz);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  // ---------- canvas label texture ----------
  // opts: { bg, fg, font, w, h, border }
  function makeLabelTexture(text, opts) {
    opts = opts || {};
    var w = opts.w || 512, h = opts.h || 128;
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    x.fillStyle = opts.bg || '#ffffff';
    x.fillRect(0, 0, w, h);
    if (opts.border !== false) {
      x.strokeStyle = opts.borderColor || opts.fg || '#222222';
      x.lineWidth = Math.max(4, h * 0.06);
      x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, w - x.lineWidth, h - x.lineWidth);
    }
    x.fillStyle = opts.fg || '#222222';
    x.font = opts.font || ('bold ' + Math.floor(h * 0.55) + 'px Arial, sans-serif');
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    // shrink to fit
    var tw = x.measureText(text).width;
    if (tw > w * 0.9) {
      var size = Math.floor(h * 0.55 * (w * 0.9) / tw);
      x.font = 'bold ' + size + 'px Arial, sans-serif';
    }
    x.fillText(text, w / 2, h / 2 + 2);
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  // ---------- ground textures ----------
  function makeGroundTexture(stage) {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    var x = c.getContext('2d');
    if (stage === 1) {
      // grass: green with speckles + mow stripes
      x.fillStyle = '#5aa832'; x.fillRect(0, 0, 256, 256);
      x.fillStyle = 'rgba(255,255,255,0.06)';
      x.fillRect(0, 0, 128, 256);
      var rng = makeRng(1234);
      for (var i = 0; i < 900; i++) {
        x.fillStyle = rng() < 0.5 ? 'rgba(40,110,20,0.5)' : 'rgba(140,210,80,0.45)';
        x.fillRect(rng() * 256, rng() * 256, 2, 3 + rng() * 4);
      }
    } else if (stage === 2) {
      // barn wood planks
      x.fillStyle = '#8a5a2b'; x.fillRect(0, 0, 256, 256);
      var rng2 = makeRng(777);
      for (var p = 0; p < 4; p++) {
        var y0 = p * 64;
        x.fillStyle = p % 2 ? '#7d5026' : '#96652f';
        x.fillRect(0, y0, 256, 64);
        x.fillStyle = 'rgba(0,0,0,0.35)';
        x.fillRect(0, y0, 256, 3);
        for (var gI = 0; gI < 26; gI++) {
          x.fillStyle = 'rgba(60,35,10,0.25)';
          x.fillRect(rng2() * 256, y0 + 6 + rng2() * 52, 18 + rng2() * 40, 2);
        }
      }
    } else {
      // kitchen checker tile
      var s = 64;
      for (var ty = 0; ty < 4; ty++) for (var tx = 0; tx < 4; tx++) {
        x.fillStyle = (tx + ty) % 2 ? '#2b2b33' : '#f2ead8';
        x.fillRect(tx * s, ty * s, s, s);
      }
      x.strokeStyle = 'rgba(120,110,90,0.6)'; x.lineWidth = 2;
      for (var l = 0; l <= 4; l++) {
        x.beginPath(); x.moveTo(l * s, 0); x.lineTo(l * s, 256); x.stroke();
        x.beginPath(); x.moveTo(0, l * s); x.lineTo(256, l * s); x.stroke();
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  }

  // ---------- obstacle builders (return group, origin at ground center) ----------
  function buildFence(w) {
    var g = new THREE.Group();
    var wood = 0x9a6a35, woodDark = 0x7d5527;
    var postL = box(0.14, 0.95, 0.14, woodDark, 0.475); postL.position.x = -w / 2 + 0.07;
    var postR = box(0.14, 0.95, 0.14, woodDark, 0.475); postR.position.x = w / 2 - 0.07;
    g.add(postL, postR);
    var rail1 = box(w, 0.16, 0.07, wood, 0.72);
    var rail2 = box(w, 0.16, 0.07, wood, 0.38);
    g.add(rail1, rail2);
    // pickets
    var n = Math.max(3, Math.round(w / 0.45));
    for (var i = 0; i < n; i++) {
      var px = -w / 2 + (i + 0.5) * (w / n);
      var pk = box(0.11, 0.85, 0.06, wood, 0.45);
      pk.position.x = px;
      g.add(pk);
      var tip = cone(0.085, 0.12, wood, 4);
      tip.position.set(px, 0.93, 0); tip.rotation.y = Math.PI / 4;
      g.add(tip);
    }
    return g;
  }

  function buildHayBale(rng) {
    var g = new THREE.Group();
    var hay = 0xe3b93c, hayDark = 0xc99a2a;
    var body = cyl(0.55, 0.55, 1.15, hay, 14);
    body.rotation.z = Math.PI / 2; // lying on side, axis along X
    body.position.y = 0.55;
    g.add(body);
    // spiral bands
    [-0.35, 0, 0.35].forEach(function (ox) {
      var band = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 8, 20), mat(hayDark));
      band.position.set(ox, 0.55, 0);
      band.rotation.y = Math.PI / 2;
      band.castShadow = true;
      g.add(band);
    });
    // loose straw sticks
    for (var i = 0; i < 5; i++) {
      var st = box(0.5, 0.03, 0.03, hayDark, 0.03);
      st.position.set(rngRange(rng, -0.5, 0.5), 0.03, rngRange(rng, -0.7, 0.7));
      st.rotation.y = rng() * Math.PI;
      g.add(st);
    }
    return g;
  }

  function buildPuddle(rng) {
    var g = new THREE.Group();
    var water = new THREE.Mesh(
      new THREE.CircleGeometry(0.85, 20),
      new THREE.MeshStandardMaterial({
        color: 0x3f8fd2, roughness: 0.15, metalness: 0.1,
        transparent: true, opacity: 0.85
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.02;
    water.scale.set(1.25, 0.8, 1);
    water.receiveShadow = true;
    g.add(water);
    // mud rim
    var rim = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 1.05, 20),
      mat(0x6b4a26, 1.0)
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.012;
    rim.scale.set(1.25, 0.8, 1);
    rim.receiveShadow = true;
    g.add(rim);
    // sparkle dots
    for (var i = 0; i < 4; i++) {
      var sp = sphere(0.05, 0xbfe3ff, 1, 0.3, 1);
      sp.position.set(rngRange(rng, -0.7, 0.7), 0.04, rngRange(rng, -0.4, 0.4));
      g.add(sp);
    }
    return g;
  }

  function buildBarrel() {
    var g = new THREE.Group();
    var wood = 0x8a5a2b;
    var body = cyl(0.42, 0.42, 0.95, wood, 14);
    body.position.y = 0.475;
    // bulge via middle ring scale trick: add torus bands
    g.add(body);
    [0.18, 0.475, 0.78].forEach(function (y) {
      var band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 8, 20), mat(0x5a5a5a, 0.5));
      band.position.y = y; band.rotation.x = Math.PI / 2;
      band.castShadow = true;
      g.add(band);
    });
    var lid = cyl(0.40, 0.40, 0.05, 0xa5713d, 14);
    lid.position.y = 0.97;
    g.add(lid);
    return g;
  }

  function buildOven() {
    var g = new THREE.Group();
    var bodyM = box(1.5, 1.25, 1.1, 0xb03a2e, 0.625); // red oven body
    g.add(bodyM);
    var top = box(1.6, 0.10, 1.2, 0x7d2a20, 1.30);
    g.add(top);
    // glowing door (front, facing +Z toward incoming turkey)
    var doorMat = new THREE.MeshStandardMaterial({
      color: 0xff7b1c, emissive: 0xff5500, emissiveIntensity: 1.6, roughness: 0.4
    });
    var door = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.70), doorMat);
    door.position.set(0, 0.60, 0.56);
    g.add(door);
    var doorFrame = box(1.10, 0.85, 0.06, 0x3a3a3a, 0.60);
    doorFrame.position.z = 0.53;
    g.add(doorFrame);
    door.position.z = 0.57; // in front of frame
    // handle
    var handle = cyl(0.03, 0.03, 0.8, 0xcccccc, 8);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.02, 0.62);
    g.add(handle);
    // burners on top
    [-0.35, 0.35].forEach(function (ox) {
      var burn = cyl(0.20, 0.20, 0.04, 0x222222, 14);
      burn.position.set(ox, 1.37, 0);
      g.add(burn);
    });
    // chimney / pipe
    var chim = cyl(0.13, 0.16, 0.75, 0x8a8a8a, 10);
    chim.position.set(0.45, 1.70, -0.25);
    g.add(chim);
    var chimCap = cone(0.22, 0.18, 0x6b6b6b, 10);
    chimCap.position.set(0.45, 2.16, -0.25);
    g.add(chimCap);
    // warning label
    var lbl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.22),
      new THREE.MeshStandardMaterial({
        map: makeLabelTexture('HOT!', { bg: '#ffd23f', fg: '#8a1a00', w: 256, h: 72 }),
        roughness: 0.8
      })
    );
    lbl.position.set(0, 1.18, 0.56);
    g.add(lbl);
    g.userData.glowDoor = door;
    return g;
  }

  function buildKnife(rng) {
    var g = new THREE.Group();
    // giant carving knife stuck blade-down in floor, handle up
    var tilt = rngRange(rng, -0.18, 0.18);
    var inner = new THREE.Group();
    inner.rotation.z = tilt;
    inner.rotation.x = rngRange(rng, -0.10, 0.10);
    // blade: flattened box tapering (box + cone tip), silver
    var bladeMat = new THREE.MeshStandardMaterial({
      color: 0xd7dde3, roughness: 0.25, metalness: 0.75, flatShading: true
    });
    var blade = new THREE.Mesh(new THREE.BoxGeometry(0.30, 1.05, 0.05), bladeMat);
    blade.position.y = 0.55;
    blade.castShadow = true;
    inner.add(blade);
    var tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.35, 4), bladeMat);
    tip.scale.set(1, 1, 0.18);
    tip.rotation.x = Math.PI; // point down into floor
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 0.05;
    inner.add(tip);
    // edge highlight strip
    var edge = box(0.05, 0.95, 0.055, 0xf4f8fb, 0.55);
    edge.position.x = -0.13;
    inner.add(edge);
    // bolster + handle (dark wood)
    var bolster = box(0.34, 0.10, 0.09, 0x9aa5b1, 1.12);
    inner.add(bolster);
    var handle = box(0.16, 0.55, 0.10, 0x4a2f1a, 1.44);
    inner.add(handle);
    [1.30, 1.44, 1.58].forEach(function (y) {
      var rivet = cyl(0.022, 0.022, 0.12, 0xd9a441, 8);
      rivet.rotation.x = Math.PI / 2;
      rivet.position.y = y;
      inner.add(rivet);
    });
    var cap = box(0.18, 0.06, 0.11, 0xd9a441, 1.74);
    inner.add(cap);
    g.add(inner);
    // crack decal-ish: dark star lines on floor
    for (var i = 0; i < 4; i++) {
      var crack = box(0.5, 0.015, 0.05, 0x3a3a3a, 0.012);
      crack.rotation.y = (i / 4) * Math.PI + rng() * 0.4;
      g.add(crack);
    }
    return g;
  }

  function buildTable() {
    var g = new THREE.Group();
    var wood = 0xa5713d, woodDark = 0x7d5527;
    var top = box(2.2, 0.12, 1.1, wood, 0.92);
    g.add(top);
    // checkered tablecloth strip hanging front
    var cloth = box(2.24, 0.30, 0.04, 0xe23b3b, 0.76);
    cloth.position.z = 0.55;
    g.add(cloth);
    var clothTop = box(2.24, 0.04, 1.14, 0xffffff, 0.99);
    g.add(clothTop);
    [[-0.95, -0.42], [0.95, -0.42], [-0.95, 0.42], [0.95, 0.42]].forEach(function (xz) {
      var leg = box(0.12, 0.86, 0.12, woodDark, 0.43);
      leg.position.set(xz[0], 0.43, xz[1]);
      g.add(leg);
    });
    // plates + gravy boat on top (decor on obstacle)
    [-0.6, 0.1, 0.7].forEach(function (ox) {
      var plate = cyl(0.20, 0.15, 0.04, 0xffffff, 14);
      plate.position.set(ox, 1.03, rngPickOffset(ox));
      g.add(plate);
    });
    function rngPickOffset(v) { return v * 0.3; }
    var boat = sphere(0.14, 0xf2ead8, 1.3, 0.6, 0.8);
    boat.position.set(0.35, 1.08, -0.2);
    g.add(boat);
    return g;
  }

  function buildCorn() {
    var g = new THREE.Group();
    var cob = cyl(0.09, 0.075, 0.42, 0xf6c90e, 10);
    cob.position.y = 0.35;
    cob.rotation.z = 0.15;
    g.add(cob);
    // kernel bumps (tiny spheres, cheap)
    for (var i = 0; i < 8; i++) {
      var k = sphere(0.028, 0xffe066);
      var a = (i / 8) * Math.PI * 2;
      k.position.set(Math.cos(a) * 0.085, 0.22 + (i % 3) * 0.11, Math.sin(a) * 0.085);
      g.add(k);
    }
    // green husk leaves (cones fanned at base)
    for (var j = 0; j < 4; j++) {
      var leaf = cone(0.09, 0.38, 0x3f9e2e, 6);
      var la = (j / 4) * Math.PI * 2;
      leaf.position.set(Math.cos(la) * 0.10, 0.14, Math.sin(la) * 0.10);
      leaf.rotation.set(Math.sin(la) * 0.7, 0, -Math.cos(la) * 0.7);
      g.add(leaf);
    }
    var stem = cyl(0.03, 0.04, 0.14, 0x2e7d22, 8);
    stem.position.y = 0.06;
    g.add(stem);
    return g;
  }

  // Golden corn: bigger, glowing cob on a little pedestal of leaves.
  // Worth 100 points and a short speed boost (see game.js).
  function buildGoldenCorn() {
    var g = new THREE.Group();
    var glowMat = new THREE.MeshStandardMaterial({
      color: 0xffd23f, emissive: 0xffaa00, emissiveIntensity: 0.85,
      roughness: 0.35, metalness: 0.25, flatShading: true
    });
    var cob = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.55, 12), glowMat);
    cob.position.y = 0.48;
    cob.castShadow = true;
    g.add(cob);
    for (var i = 0; i < 10; i++) {
      var k = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), glowMat);
      var a = (i / 10) * Math.PI * 2;
      k.position.set(Math.cos(a) * 0.115, 0.32 + (i % 4) * 0.11, Math.sin(a) * 0.115);
      g.add(k);
    }
    // star sparkle on top
    var star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), glowMat);
    star.position.y = 0.88;
    g.add(star);
    // husk leaves, fanned wider than plain corn
    for (var j = 0; j < 5; j++) {
      var leaf = cone(0.11, 0.5, 0x3f9e2e, 6);
      var la = (j / 5) * Math.PI * 2;
      leaf.position.set(Math.cos(la) * 0.13, 0.16, Math.sin(la) * 0.13);
      leaf.rotation.set(Math.sin(la) * 0.85, 0, -Math.cos(la) * 0.85);
      g.add(leaf);
    }
    var stem = cyl(0.04, 0.05, 0.18, 0x2e7d22, 8);
    stem.position.y = 0.07;
    g.add(stem);
    g.userData.star = star;
    return g;
  }

  // Feather pickup: one big glowing feather that restores a lost feather.
  function buildFeatherPickup() {
    var g = new THREE.Group();
    var glowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4, emissive: 0xffc46b, emissiveIntensity: 0.7,
      roughness: 0.5, flatShading: true, side: THREE.DoubleSide
    });
    // vane: flattened, tapered box stack (wide middle, pointed tip)
    var vaneLow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.30, 0.03), glowMat);
    vaneLow.position.y = 0.35;
    vaneLow.castShadow = true;
    g.add(vaneLow);
    var vaneMid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.03), glowMat);
    vaneMid.position.y = 0.62;
    vaneMid.castShadow = true;
    g.add(vaneMid);
    var vaneTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.30, 4), glowMat);
    vaneTip.scale.z = 0.16;
    vaneTip.rotation.y = Math.PI / 4;
    vaneTip.position.y = 0.88;
    g.add(vaneTip);
    // shaft
    var shaft = cyl(0.018, 0.024, 0.95, 0xd9a441, 6);
    shaft.position.y = 0.48;
    g.add(shaft);
    // soft halo ring so it reads as a pickup from far away
    var halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.02, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.8 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.10;
    g.add(halo);
    g.userData.halo = halo;
    return g;
  }

  // ---------- decorative props ----------
  function buildTree(rng) {
    var g = new THREE.Group();
    var trunk = cyl(0.16, 0.24, 1.4, 0x6b421e, 8);
    trunk.position.y = 0.7;
    g.add(trunk);
    var greens = [0x2e8b2e, 0x3aa53a, 0xd9821a, 0xe3b93c]; // autumn mix
    var c1 = sphere(rngRange(rng, 0.9, 1.2), rngPick(rng, greens), 1, 0.9, 1);
    c1.position.y = 1.9;
    g.add(c1);
    var c2 = sphere(rngRange(rng, 0.6, 0.85), rngPick(rng, greens), 1, 0.9, 1);
    c2.position.set(rngRange(rng, -0.5, 0.5), 2.5, rngRange(rng, -0.4, 0.4));
    g.add(c2);
    return g;
  }

  function buildPumpkin(rng) {
    var g = new THREE.Group();
    var s = rngRange(rng, 0.75, 1.25);
    var body = sphere(0.30, 0xf08a24, 1, 0.78, 1);
    body.position.y = 0.22;
    g.add(body);
    // ribs (thin torus rings rotated) — cheap: vertical flattened spheres
    for (var i = 0; i < 5; i++) {
      var rib = sphere(0.29, 0xe07b1a, 0.35, 0.76, 0.35);
      var a = (i / 5) * Math.PI * 2;
      rib.position.set(Math.cos(a) * 0.16, 0.22, Math.sin(a) * 0.16);
      g.add(rib);
    }
    var stem = cyl(0.035, 0.05, 0.14, 0x2e7d22, 7);
    stem.position.y = 0.46;
    stem.rotation.z = 0.25;
    g.add(stem);
    g.scale.setScalar(s);
    return g;
  }

  function buildCrate() {
    var g = new THREE.Group();
    var body = box(0.8, 0.8, 0.8, 0xa5713d, 0.4);
    g.add(body);
    // cross slats
    [0.55, -0.55].forEach(function (off) {
      var slat = box(1.05, 0.14, 0.04, 0x7d5527, 0.4);
      slat.position.z = 0.42;
      slat.rotation.z = off;
      g.add(slat);
    });
    var frame = box(0.86, 0.10, 0.86, 0x7d5527, 0.82);
    g.add(frame);
    return g;
  }

  // Distant red barn + silo silhouette for the farmyard horizon (stage 1).
  function buildBarnBackdrop() {
    var g = new THREE.Group();
    var barn = box(16, 7, 10, 0xb03a2e, 3.5);
    g.add(barn);
    var roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 6.2, 4.2, 4), mat(0x6b421e));
    roof.scale.set(1.35, 1, 0.85);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 9.0;
    roof.castShadow = true;
    g.add(roof);
    var doorX = box(3.4, 4.2, 0.2, 0x7d2a20, 2.1);
    doorX.position.z = 5.05;
    g.add(doorX);
    var trim = box(3.8, 0.3, 0.24, 0xf2ead8, 4.3);
    trim.position.z = 5.05;
    g.add(trim);
    var silo = cyl(1.8, 1.8, 11, 0xb8c0c8, 14);
    silo.position.set(11, 5.5, 1);
    g.add(silo);
    var siloTop = cone(2.0, 1.8, 0x8a939c, 14);
    siloTop.position.set(11, 11.9, 1);
    g.add(siloTop);
    return g;
  }

  // Hanging barn lamp: cord + shade + glowing bulb (stages 2/3 dressing).
  function buildHangingLamp() {
    var g = new THREE.Group();
    var cord = cyl(0.02, 0.02, 1.1, 0x2b2b2b, 6);
    cord.position.y = 3.6;
    g.add(cord);
    var shade = cone(0.42, 0.35, 0x3a6ea5, 12);
    shade.position.y = 2.95;
    g.add(shade);
    var bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0xffe9a0, emissive: 0xffc46b, emissiveIntensity: 1.6, roughness: 0.4
      })
    );
    bulb.position.y = 2.82;
    g.add(bulb);
    g.userData.bulb = bulb;
    return g;
  }

  // Hanging copper pot for the kitchen (stage 3 dressing).
  function buildHangingPot(rng) {
    var g = new THREE.Group();
    var cord = cyl(0.015, 0.015, 0.9, 0x555555, 6);
    cord.position.y = 3.4;
    g.add(cord);
    var potMat = new THREE.MeshStandardMaterial({
      color: 0xb87333, roughness: 0.35, metalness: 0.6, flatShading: true
    });
    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.24, 0.38, 12), potMat);
    pot.position.y = 2.75;
    pot.castShadow = true;
    g.add(pot);
    var rim = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.025, 8, 18), potMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 2.94;
    g.add(rim);
    var handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 8, 14, Math.PI), potMat);
    handle.position.y = 2.94;
    g.add(handle);
    g.rotation.y = rng() * Math.PI;
    return g;
  }

  // Thanksgiving side counter with a pie and cranberry bowl (stage 3 decor).
  function buildPieCounter() {
    var g = new THREE.Group();
    var counter = box(2.4, 1.0, 0.9, 0x8a5a2b, 0.5);
    g.add(counter);
    var topSlab = box(2.55, 0.08, 1.05, 0xd8cfb8, 1.04);
    g.add(topSlab);
    // pie: crust + filling + lattice strips
    var pie = cyl(0.34, 0.28, 0.12, 0xd9a441, 14);
    pie.position.set(-0.6, 1.14, 0);
    g.add(pie);
    var filling = cyl(0.30, 0.30, 0.05, 0xb03a2e, 14);
    filling.position.set(-0.6, 1.21, 0);
    g.add(filling);
    [-0.12, 0, 0.12].forEach(function (ox) {
      var strip = box(0.06, 0.02, 0.55, 0xe8b85a, 1.25);
      strip.position.set(-0.6 + ox, 1.25, 0);
      g.add(strip);
    });
    // cranberry bowl
    var bowl = cyl(0.24, 0.15, 0.14, 0xf2ead8, 12);
    bowl.position.set(0.55, 1.15, 0.1);
    g.add(bowl);
    var berries = sphere(0.19, 0xa31621, 1, 0.45, 1);
    berries.position.set(0.55, 1.24, 0.1);
    g.add(berries);
    return g;
  }

  function buildFinishGate(stage) {
    var g = new THREE.Group();
    var postColor = stage === 3 ? 0x8a8a8a : 0x7d5527;
    [-4.9, 4.9].forEach(function (px) {
      var post = box(0.28, 3.4, 0.28, postColor, 1.7);
      post.position.x = px;
      g.add(post);
      var ball = sphere(0.22, 0xf6c90e);
      ball.position.set(px, 3.55, 0);
      g.add(ball);
      // bunting flag
      var flag = cone(0.18, 0.4, px < 0 ? 0xe23b3b : 0x2f5fb3, 4);
      flag.position.set(px, 3.05, 0);
      flag.rotation.z = Math.PI;
      g.add(flag);
    });
    var beam = box(10.1, 0.22, 0.22, postColor, 3.35);
    g.add(beam);
    // FINISH banner (double-sided)
    var bannerMat = new THREE.MeshStandardMaterial({
      map: makeLabelTexture('FINISH', { bg: '#222222', fg: '#ffd23f', w: 1024, h: 160, borderColor: '#ffd23f' }),
      side: THREE.DoubleSide, roughness: 0.8
    });
    var banner = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 1.05), bannerMat);
    banner.position.set(0, 2.70, 0);
    banner.castShadow = true;
    g.add(banner);
    // checker strip on ground at finish line
    var chk = document.createElement('canvas');
    chk.width = 128; chk.height = 32;
    var cx = chk.getContext('2d');
    for (var i = 0; i < 8; i++) for (var j = 0; j < 2; j++) {
      cx.fillStyle = (i + j) % 2 ? '#222222' : '#ffffff';
      cx.fillRect(i * 16, j * 16, 16, 16);
    }
    var chkTex = new THREE.CanvasTexture(chk);
    chkTex.wrapS = THREE.RepeatWrapping; chkTex.repeat.set(3, 1);
    var line = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 0.7),
      new THREE.MeshStandardMaterial({ map: chkTex, roughness: 0.9 })
    );
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.015;
    line.receiveShadow = true;
    g.add(line);
    return g;
  }

  function buildStartSign(stage) {
    var g = new THREE.Group();
    var names = { 1: 'FARMYARD', 2: 'THE BARN', 3: 'THE KITCHEN' };
    var sign = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.8, 0.12),
      new THREE.MeshStandardMaterial({
        map: makeLabelTexture(names[stage] || 'GO!', { bg: '#7d5527', fg: '#ffe9b0', w: 512, h: 128 }),
        roughness: 0.85
      })
    );
    sign.position.set(0, 2.4, 0);
    sign.castShadow = true;
    g.add(sign);
    [-1.3, 1.3].forEach(function (px) {
      var post = box(0.14, 2.4, 0.14, 0x5a3a1a, 1.2);
      post.position.x = px;
      g.add(post);
    });
    return g;
  }

  // ---------- main world builder ----------
  // stage 1|2|3, seed int. Returns { group, obstacles, pickups, hayZones, finishZ, length }
  function buildWorld(stage, seed) {
    stage = Math.max(1, Math.min(3, stage | 0 || 1));
    var rng = makeRng((seed | 0) * 2654435761 + stage * 97 + 11);
    var group = new THREE.Group();
    group.name = 'world-stage' + stage;

    var lengths = { 1: 560, 2: 620, 3: 680 };
    var length = lengths[stage];
    var finishZ = -length;
    var TRACK_HALF = 4.5;
    var GROUND_W = 26; // visual ground width (playable is [-4.5, 4.5])

    // --- ground ---
    var gTex = makeGroundTexture(stage);
    gTex.repeat.set(3, length / 8);
    var ground = new THREE.Mesh(
      new THREE.PlaneGeometry(GROUND_W, length + 80),
      new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -length / 2 + 10);
    ground.receiveShadow = true;
    group.add(ground);

    // center path tint strip (subtle lane guide)
    var pathColor = stage === 1 ? 0x7ec24a : (stage === 2 ? 0x9a6a35 : 0xe8dfc8);
    var path = new THREE.Mesh(
      new THREE.PlaneGeometry(9.4, length + 40),
      new THREE.MeshStandardMaterial({ color: pathColor, roughness: 1, transparent: true, opacity: 0.35 })
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.005, -length / 2 + 10);
    path.receiveShadow = true;
    group.add(path);

    // --- side fences / rails (continuous, both sides) ---
    var fenceColor = stage === 3 ? 0x9aa5b1 : 0x9a6a35;
    [-1, 1].forEach(function (side) {
      var fx = side * (TRACK_HALF + 0.45);
      // posts every 4 units
      for (var z = 8; z >= -length - 8; z -= 4) {
        var post = box(0.14, 0.85, 0.14, stage === 3 ? 0x7d858d : 0x7d5527, 0.425);
        post.position.set(fx, 0.425, z);
        group.add(post);
      }
      // two long rails (segments of 20 to keep geometry sane)
      for (var rz = 0; rz >= -length; rz -= 20) {
        [0.62, 0.32].forEach(function (ry) {
          var rail = box(0.07, 0.13, 20.2, fenceColor, ry);
          rail.position.set(fx, ry, rz - 10);
          group.add(rail);
        });
      }
    });

    // --- start sign + finish gate ---
    var startSign = buildStartSign(stage);
    startSign.position.set(0, 0, 6);
    group.add(startSign);
    var gate = buildFinishGate(stage);
    gate.position.set(0, 0, finishZ);
    group.add(gate);

    // --- obstacles + pickups + hay zones ---
    var obstacles = [];
    var pickups = [];
    var hayZones = [];

    // Stage tuning: spacing (min,max gap), obstacle pool with weights.
    var tuning = {
      1: { gapMin: 13, gapMax: 20, pool: [['fence', 3], ['hay', 3], ['puddle', 2], ['barrel', 2]] },
      2: { gapMin: 11, gapMax: 17, pool: [['fence', 2], ['hay', 2], ['puddle', 1], ['barrel', 2], ['oven', 3], ['knife', 2], ['table', 1]] },
      3: { gapMin: 9, gapMax: 14, pool: [['fence', 1], ['hay', 2], ['puddle', 1], ['barrel', 1], ['oven', 3], ['knife', 3], ['table', 2]] }
    }[stage];

    function pickType() {
      var total = 0;
      tuning.pool.forEach(function (e) { total += e[1]; });
      var r = rng() * total;
      for (var i = 0; i < tuning.pool.length; i++) {
        r -= tuning.pool[i][1];
        if (r <= 0) return tuning.pool[i][0];
      }
      return tuning.pool[0][0];
    }

    // Footprint + height per type (w = x-size, d = z-size, h = collision height)
    var dims = {
      fence: { w: 2.6, d: 0.5, h: 0.95, jumpable: true },
      hay: { w: 1.6, d: 1.2, h: 1.1, jumpable: true },
      puddle: { w: 2.1, d: 1.4, h: 0.06, jumpable: true },
      barrel: { w: 0.9, d: 0.9, h: 1.0, jumpable: true },
      oven: { w: 1.6, d: 1.2, h: 1.35, jumpable: false },
      knife: { w: 0.55, d: 0.55, h: 1.8, jumpable: false },
      table: { w: 2.3, d: 1.2, h: 1.0, jumpable: false }
    };

    function addObstacle(type, x, z) {
      var d = dims[type];
      var mesh;
      if (type === 'fence') mesh = buildFence(d.w);
      else if (type === 'hay') mesh = buildHayBale(rng);
      else if (type === 'puddle') mesh = buildPuddle(rng);
      else if (type === 'barrel') mesh = buildBarrel();
      else if (type === 'oven') mesh = buildOven();
      else if (type === 'knife') mesh = buildKnife(rng);
      else mesh = buildTable();
      mesh.position.set(x, 0, z);
      group.add(mesh);
      var entry = {
        mesh: mesh, type: type, x: x, z: z,
        w: d.w, d: d.d, h: d.h, jumpable: d.jumpable
      };
      obstacles.push(entry);
      if (type === 'hay') {
        hayZones.push({ x: x, z: z, r: 1.6 });
      }
      return entry;
    }

    function addCorn(x, z) {
      var mesh = buildCorn();
      mesh.position.set(x, 0, z);
      group.add(mesh);
      pickups.push({ mesh: mesh, x: x, z: z, taken: false, kind: 'corn', phase: rng() * 6.28 });
    }

    // Special pickups: 'goldcorn' (100 pts + speed boost) and 'feather'
    // (restores one feather). Placed sparingly, off the easy line.
    function addPickup(kind, x, z) {
      var mesh = kind === 'goldcorn' ? buildGoldenCorn() : buildFeatherPickup();
      mesh.position.set(x, 0, z);
      group.add(mesh);
      pickups.push({ mesh: mesh, x: x, z: z, taken: false, kind: kind, phase: rng() * 6.28 });
    }

    // Generate rows: keep at least one free lane gap per row so track is passable.
    var z = -22; // first obstacle row (safe start zone)
    var rowIdx = 0;
    while (z > finishZ + 18) {
      var type = pickType();
      // Lane-ish placement: x in [-3.6, 3.6]; sometimes a second obstacle same row (stages 2/3)
      var x1 = rngRange(rng, -3.6, 3.6);
      addObstacle(type, x1, z);
      var secondChance = stage === 1 ? 0.12 : (stage === 2 ? 0.30 : 0.45);
      if (rng() < secondChance) {
        var type2 = pickType();
        // place on opposite side, leaving a gap >= 2.2 units somewhere
        var x2 = x1 > 0 ? rngRange(rng, -3.6, x1 - 2.4) : rngRange(rng, x1 + 2.4, 3.6);
        x2 = Math.max(-3.6, Math.min(3.6, x2));
        if (Math.abs(x2 - x1) >= 2.2) addObstacle(type2, x2, z + rngRange(rng, -1.5, 1.5));
      }
      // corn: line of 3-5 between rows, or arc over jumpables
      var cornChance = 0.75;
      if (rng() < cornChance) {
        var cx = rngRange(rng, -3.4, 3.4);
        var n = 3 + Math.floor(rng() * 3);
        var cz = z - rngRange(rng, 4, 7);
        for (var ci = 0; ci < n; ci++) {
          addCorn(cx + Math.sin(ci * 0.9) * 0.3, cz - ci * 1.6);
        }
      }
      // occasional corn right behind a jumpable (reward the jump line)
      if (dims[type].jumpable && rng() < 0.4) {
        addCorn(x1, z - 2.2);
        addCorn(x1, z - 3.8);
      }
      z -= rngRange(rng, tuning.gapMin, tuning.gapMax);
      rowIdx++;
    }

    // Guaranteed hay hiding spots near start/mid/end (farmer search mechanic)
    [0.18, 0.5, 0.82].forEach(function (frac) {
      var hz = -length * frac;
      var hx = (rng() < 0.5 ? -1 : 1) * rngRange(rng, 2.6, 3.8);
      addObstacle('hay', hx, hz);
    });

    // Special pickups, placed off-centre so grabbing one costs a lane change.
    // Golden corn: 3 per stage. Feather: 2 per stage (one early, one late).
    [0.25, 0.55, 0.85].forEach(function (frac) {
      var gz = -length * frac + rngRange(rng, -6, 6);
      var gx = (rng() < 0.5 ? -1 : 1) * rngRange(rng, 2.2, 3.8);
      addPickup('goldcorn', gx, gz);
    });
    [0.35, 0.75].forEach(function (frac) {
      var fz = -length * frac + rngRange(rng, -6, 6);
      var fx = (rng() < 0.5 ? -1 : 1) * rngRange(rng, 1.8, 3.6);
      addPickup('feather', fx, fz);
    });

    // Sort obstacles by z (nearest first) for cheap collision scans
    obstacles.sort(function (a, b) { return b.z - a.z; });

    // --- decorative props (NOT obstacles): outside playable width ---
    var decoCount = Math.floor(length / 9);
    for (var di = 0; di < decoCount; di++) {
      var dz = -rng() * length;
      var side = rng() < 0.5 ? -1 : 1;
      var dx = side * rngRange(rng, 5.8, 11.5);
      var prop;
      var roll = rng();
      if (stage === 1) {
        prop = roll < 0.45 ? buildTree(rng) : (roll < 0.75 ? buildPumpkin(rng) : buildCrate());
      } else if (stage === 2) {
        prop = roll < 0.35 ? buildCrate() : (roll < 0.65 ? buildPumpkin(rng) : buildBarrel());
        if (roll >= 0.85) prop = buildHayBale(rng);
      } else {
        prop = roll < 0.4 ? buildCrate() : (roll < 0.7 ? buildPumpkin(rng) : buildBarrel());
      }
      prop.position.set(dx, 0, dz);
      prop.rotation.y = rng() * Math.PI * 2;
      group.add(prop);
    }
    // A few pumpkins/crates just inside fence edges (visual only, at |x|>4.7)
    for (var ei = 0; ei < Math.floor(length / 40); ei++) {
      var ez = -rng() * length;
      var ex = (rng() < 0.5 ? -1 : 1) * rngRange(rng, 4.75, 5.1);
      var ep = rng() < 0.5 ? buildPumpkin(rng) : buildCrate();
      ep.position.set(ex, 0, ez);
      ep.scale.multiplyScalar(0.8);
      group.add(ep);
    }

    // Stage 2/3: barn/kitchen side walls hint (low walls beyond fences)
    if (stage >= 2) {
      var wallColor = stage === 2 ? 0xa8442e : 0xd8cfb8;
      [-1, 1].forEach(function (side) {
        for (var wz = 0; wz >= -length; wz -= 24) {
          var wall = box(0.4, stage === 2 ? 3.2 : 2.6, 24.2, wallColor, (stage === 2 ? 3.2 : 2.6) / 2);
          wall.position.set(side * 12.5, (stage === 2 ? 3.2 : 2.6) / 2, wz - 12);
          group.add(wall);
        }
      });
    }

    // Stage dressing (visual identity per stage; all outside the run lane).
    // Swaying pieces are collected in `dressing` for the animate() hook.
    var dressing = [];
    if (stage === 1) {
      // red barn + silo on the horizon, one per ~180 units, alternating sides
      for (var bz = -140; bz > finishZ - 40; bz -= 180) {
        var barn = buildBarnBackdrop();
        var bside = (Math.floor(-bz / 180) % 2 === 0) ? -1 : 1;
        barn.position.set(bside * 26, 0, bz);
        barn.rotation.y = bside > 0 ? -0.35 : 0.35;
        group.add(barn);
      }
    } else {
      // hanging lamps down the middle of the barn/kitchen, gently swaying
      for (var lz = -16; lz > finishZ + 10; lz -= 22) {
        var lamp = buildHangingLamp();
        lamp.position.set(rngRange(rng, -2.5, 2.5), 0, lz);
        lamp.userData.phase = rng() * 6.28;
        group.add(lamp);
        dressing.push(lamp);
      }
      if (stage >= 3) {
        // copper pots + pie counters along the kitchen walls
        for (var pz = -24; pz > finishZ + 10; pz -= 26) {
          var pot = buildHangingPot(rng);
          pot.position.set((rng() < 0.5 ? -1 : 1) * rngRange(rng, 4.6, 5.6), 0, pz);
          pot.userData.phase = rng() * 6.28;
          group.add(pot);
          dressing.push(pot);
        }
        for (var cz = -34; cz > finishZ + 12; cz -= 44) {
          var counter = buildPieCounter();
          counter.position.set((rng() < 0.5 ? -1 : 1) * 6.4, 0, cz);
          counter.rotation.y = rng() < 0.5 ? 0 : Math.PI;
          group.add(counter);
        }
      }
    }

    // Falling leaves (stage 1) / warm dust motes (stages 2-3): a small Points
    // cloud that wraps around the turkey so the air itself feels alive.
    var moteCount = 110;
    var motePos = new Float32Array(moteCount * 3);
    var moteSeed = new Float32Array(moteCount * 2);
    for (var mi = 0; mi < moteCount; mi++) {
      motePos[mi * 3] = rngRange(rng, -9, 9);
      motePos[mi * 3 + 1] = rngRange(rng, 0.2, 5.5);
      motePos[mi * 3 + 2] = rngRange(rng, -30, 6);
      moteSeed[mi * 2] = rng() * 6.28;
      moteSeed[mi * 2 + 1] = rngRange(rng, 0.5, 1.4);
    }
    var moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    var moteMat = new THREE.PointsMaterial({
      color: stage === 1 ? 0xe8873a : 0xffe9a0,
      size: stage === 1 ? 0.16 : 0.09,
      transparent: true, opacity: 0.85, depthWrite: false
    });
    var motes = new THREE.Points(moteGeo, moteMat);
    motes.frustumCulled = false;
    group.add(motes);

    // Per-frame world life: pickups bob/spin, oven doors flicker, hanging
    // dressing sways, leaves/dust drift around the turkey. Called by game.js.
    function animateWorld(t, dt, turkeyZ) {
      for (var pi = 0; pi < pickups.length; pi++) {
        var p = pickups[pi];
        if (p.taken) continue;
        if (Math.abs(p.z - turkeyZ) > 60) continue; // cheap cull
        p.mesh.position.y = Math.sin(t * 2.2 + p.phase) * 0.06;
        if (p.kind !== 'corn') {
          p.mesh.rotation.y = t * 1.6 + p.phase;
          if (p.mesh.userData.star) p.mesh.userData.star.rotation.y = t * 3;
          if (p.mesh.userData.halo) {
            var hs = 1 + Math.sin(t * 3 + p.phase) * 0.12;
            p.mesh.userData.halo.scale.set(hs, hs, hs);
          }
        } else {
          p.mesh.rotation.y = Math.sin(t * 1.2 + p.phase) * 0.35;
        }
      }
      for (var oi = 0; oi < obstacles.length; oi++) {
        var o = obstacles[oi];
        if (o.type !== 'oven') continue;
        if (Math.abs(o.z - turkeyZ) > 60) continue;
        var door = o.mesh.userData && o.mesh.userData.glowDoor;
        if (door && door.material) {
          door.material.emissiveIntensity = 1.55 + Math.sin(t * 7 + o.z) * 0.3 + Math.sin(t * 13.7 + o.z * 2) * 0.15;
        }
      }
      for (var di2 = 0; di2 < dressing.length; di2++) {
        var d = dressing[di2];
        d.rotation.z = Math.sin(t * 0.9 + d.userData.phase) * 0.07;
        d.rotation.x = Math.cos(t * 0.7 + d.userData.phase) * 0.05;
      }
      // drift motes: fall + sway, wrap in a box around the turkey
      var arr = moteGeo.attributes.position.array;
      for (var k = 0; k < moteCount; k++) {
        var fall = moteSeed[k * 2 + 1];
        arr[k * 3 + 1] -= fall * dt * 0.55;
        arr[k * 3] += Math.sin(t * 1.3 + moteSeed[k * 2]) * dt * 0.35;
        arr[k * 3 + 2] += dt * 1.1; // drift toward camera slowly
        if (arr[k * 3 + 1] < 0.05) arr[k * 3 + 1] = 5.5;
        if (arr[k * 3 + 2] > turkeyZ + 8) arr[k * 3 + 2] = turkeyZ - 30;
        if (arr[k * 3 + 2] < turkeyZ - 32) arr[k * 3 + 2] = turkeyZ + 6;
      }
      moteGeo.attributes.position.needsUpdate = true;
    }

    return {
      group: group,
      obstacles: obstacles,
      pickups: pickups,
      hayZones: hayZones,
      finishZ: finishZ,
      length: length,
      animate: animateWorld
    };
  }

  // ---------- sky + lighting ----------
  function buildSky(scene, stage) {
    stage = Math.max(1, Math.min(3, stage | 0 || 1));
    var palettes = {
      1: { skyTop: 0x3a9ad9, skyBot: 0xbfe6ff, fog: 0xbfe6ff, sun: 0xfff2cc, hemiSky: 0xbfe6ff, hemiGnd: 0x6aa84f, amb: 0.55, sunI: 1.35 },
      2: { skyTop: 0xa8703a, skyBot: 0xffd98f, fog: 0xf0cd8e, sun: 0xffe2b0, hemiSky: 0xffe9c0, hemiGnd: 0x8a6234, amb: 0.72, sunI: 1.25 },
      3: { skyTop: 0xf2ead8, skyBot: 0xffffff, fog: 0xf5efe0, sun: 0xffffff, hemiSky: 0xffffff, hemiGnd: 0xcbbfa0, amb: 0.75, sunI: 1.0 }
    };
    var P = palettes[stage];

    // Remove previous sky/lights tagged by us (stage rebuild safety)
    var toRemove = [];
    scene.traverse(function (o) { if (o.userData && o.userData.gobbleSky) toRemove.push(o); });
    toRemove.forEach(function (o) { if (o.parent) o.parent.remove(o); });

    var skyGroup = new THREE.Group();
    skyGroup.userData.gobbleSky = true;

    // Gradient sky dome (BackSide sphere with vertex colors)
    var skyGeo = new THREE.SphereGeometry(400, 24, 16);
    var posAttr = skyGeo.attributes.position;
    var colors = [];
    var cTop = new THREE.Color(P.skyTop), cBot = new THREE.Color(P.skyBot);
    var tmp = new THREE.Color();
    for (var i = 0; i < posAttr.count; i++) {
      var y = posAttr.getY(i) / 400; // -1..1
      var f = Math.max(0, Math.min(1, y * 0.5 + 0.5));
      tmp.copy(cBot).lerp(cTop, Math.pow(f, 1.3));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    var sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false
    }));
    skyGroup.add(sky);

    // Sun disc + clouds (stage 1 mostly; cheap spheres)
    if (stage === 1) {
      var sunDisc = new THREE.Mesh(
        new THREE.CircleGeometry(18, 24),
        new THREE.MeshBasicMaterial({ color: 0xfff6b0, fog: false })
      );
      sunDisc.position.set(120, 150, -320);
      sunDisc.lookAt(0, 0, 0);
      skyGroup.add(sunDisc);
      var cloudRng = makeRng(42);
      for (var ci = 0; ci < 10; ci++) {
        var cloud = new THREE.Group();
        var cm = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
        for (var cj = 0; cj < 3; cj++) {
          var puff = new THREE.Mesh(new THREE.SphereGeometry(6 + cloudRng() * 6, 10, 8), cm);
          puff.position.set(cj * 8 - 8, cloudRng() * 2, 0);
          puff.scale.y = 0.55;
          cloud.add(puff);
        }
        cloud.position.set(cloudRng() * 300 - 150, 60 + cloudRng() * 50, -cloudRng() * 350);
        skyGroup.add(cloud);
      }
    }

    // Lights
    var hemi = new THREE.HemisphereLight(P.hemiSky, P.hemiGnd, P.amb);
    hemi.userData.gobbleSky = true;
    skyGroup.add(hemi);
    var amb = new THREE.AmbientLight(0xffffff, 0.25);
    amb.userData.gobbleSky = true;
    skyGroup.add(amb);

    var sun = new THREE.DirectionalLight(P.sun, P.sunI);
    sun.position.set(18, 30, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 120;
    sun.shadow.bias = -0.0006;
    sun.userData.gobbleSky = true;
    skyGroup.add(sun);
    skyGroup.add(sun.target);
    // Expose sun so game loop can follow the player (keep shadows near action)
    skyGroup.userData.sun = sun;
    skyGroup.userData.skyDome = sky;

    scene.add(skyGroup);
    scene.background = new THREE.Color(P.skyBot);
    scene.fog = new THREE.Fog(P.fog, 45, 160);
    return skyGroup;
  }

  G.makeRng = makeRng;
  G.buildWorld = buildWorld;
  G.buildSky = buildSky;
  G.makeLabelTexture = makeLabelTexture;
})();
