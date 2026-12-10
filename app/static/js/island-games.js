// Pantry Island's five challenges, loaded by island.js before the screen switches on. Each one is a
// factory that returns { update, draw, score, over, won }. The drawing kit, the palette and the
// shared art come from island.js; each challenge paints its own backgrounds and sprites once, the
// first time it is played.
window.pantryIslandGames = function (K) {
  "use strict";
  var W = K.W, H = K.H, C = K.C, held = K.held, hit = K.hit, pointer = K.pointer;
  var rect = K.rect, dot = K.dot, disc = K.disc, ellipse = K.ellipse, shadow = K.shadow, alpha = K.alpha, img = K.img;
  var sprite = K.sprite, paint = K.paint, pixels = K.pixels, gradient = K.gradient, put = K.put, text = K.text, measure = K.measure, panel = K.panel;
  var drawLogo = K.drawLogo, burst = K.burst, stepParts = K.stepParts, drawParts = K.drawParts, sfx = K.sfx, toast = K.toast, say = K.say;
  var clamp = K.clamp, rnd = K.rnd, pick = K.pick, hash = K.hash, vnoise = K.vnoise, bayer = K.bayer, hits = K.hits;
  var X = K.ctx, mk = K.mk, TAU = Math.PI * 2;
  var SOY = "#4a2c18", SOY2 = "#6c4428", SOY3 = "#2e1a0e", ROAD = "#3a3a46";
  var once = function (fn) { var v = null; return function () { return v || (v = fn()); }; };
  // Draw a strip of a tile image repeated across w pixels.
  var tile = function (im, x, y, w) {
    for (var k = 0; k < w; k += im.width) {
      var cw = Math.min(im.width, w - k);
      X().drawImage(im, 0, 0, cw, im.height, Math.round(x + k), Math.round(y), cw, im.height);
    }
  };
  // A labelled number in a navy panel.
  var stat = function (label, value, x, y, w, col) {
    panel(x, y, w, 26);
    text(label, x + w / 2, y + 6, C.silver, { font: "small", align: "c" });
    text(String(value), x + w / 2, y + 14, col || C.white, { align: "c", shadow: C.ink });
  };

  // ===================================================================================
  // Juice: what makes a hit feel like a hit. Freeze frames, camera kicks, flashes,
  // rising score pops and debris with weight. Every challenge makes its own.
  // Reduced motion keeps the freezes and pops but drops kicks, shakes and big flashes.
  // ===================================================================================
  var calm = function () { return !!(K.still && K.still()); };
  var juice = function () {
    var J = { hold: 0, kx: 0, ky: 0, shT: 0, shN: 1, shM: 0, flT: 0, flN: 1, flC: C.white, flA: 0.5, pops: [], bits: [], t: 0 };
    J.freeze = function (n) { J.hold = Math.max(J.hold, n); };
    J.kick = function (dx, dy) { if (calm()) return; J.kx = clamp(J.kx + dx, -4, 4); J.ky = clamp(J.ky + dy, -4, 4); };
    J.shake = function (n, m) { if (calm()) return; if (n >= J.shT) { J.shT = J.shN = n; J.shM = m || 2; } };
    J.flash = function (col, n, a) { J.flC = col; J.flA = calm() ? Math.min(0.25, a || 0.5) : (a || 0.5); J.flT = J.flN = n; };
    // A number that leaps up out of the hit and settles.
    J.pop = function (x, y, s, col, big) { J.pops.push({ x: x, y: y, s: String(s), col: col || C.white, t: 0, big: !!big }); if (J.pops.length > 14) J.pops.shift(); };
    // Debris with gravity. o.floor(x, y) gives the ground under a piece (or null: it falls away);
    // o.fn(piece) runs every frame and returns true to remove it.
    J.debris = function (x, y, n, cols, o) {
      o = o || {};
      for (var i = 0; i < n; i++) {
        J.bits.push({ x: x + rnd(-2, 2), y: y + rnd(-2, 2), vx: rnd(-1, 1) * (o.sp || 1.3) + (o.vx || 0), vy: rnd(-2.4, -0.5) * (o.up || 1) + (o.vy || 0),
                      col: cols[i % cols.length], s: Math.random() < (o.big || 0.35) ? 2 : 1, life: (o.life || 150) + ((Math.random() * 40) | 0),
                      g: o.g || 0.14, floor: o.floor, fn: o.fn, rest: false, ox: 0 });
      }
      if (J.bits.length > 260) J.bits.splice(0, J.bits.length - 260);
    };
    // Returns true while frozen: the caller skips its own update.
    J.step = function () {
      J.t++;
      if (J.flT) J.flT--;
      if (J.shT) J.shT--;
      J.kx *= 0.62; J.ky *= 0.62;
      if (Math.abs(J.kx) < 0.35) J.kx = 0;
      if (Math.abs(J.ky) < 0.35) J.ky = 0;
      J.pops.forEach(function (p) { p.t++; });
      J.pops = J.pops.filter(function (p) { return p.t < 48; });
      if (J.hold) { J.hold--; return true; }
      for (var i = J.bits.length - 1; i >= 0; i--) {
        var b = J.bits[i];
        if (!b.rest) {
          b.vy = Math.min(4, b.vy + b.g); b.x += b.vx; b.y += b.vy;
          var fl = b.floor ? b.floor(b.x, b.y) : null;
          if (fl !== null && fl !== undefined && b.vy > 0 && b.y >= fl) {
            b.y = fl; b.vy *= -0.42; b.vx *= 0.65;
            if (Math.abs(b.vy) < 0.5) { b.vy = 0; b.rest = true; }
          }
        }
        if ((b.fn && b.fn(b)) || --b.life <= 0 || b.y > H + 20) J.bits.splice(i, 1);
      }
      return false;
    };
    J.offset = function () {
      var sx = 0, sy = 0;
      if (J.shT) { var m = Math.ceil(J.shM * J.shT / J.shN); sx = (J.shT % 2 ? m : -m); sy = ((J.shT >> 1) % 2 ? m : -m) >> 1; }
      return [Math.round(J.kx) + sx, Math.round(J.ky) + sy];
    };
    J.begin = function () { var o = J.offset(); X().save(); X().translate(o[0], o[1]); };
    J.end = function () { X().restore(); };
    J.drawBits = function (ox, oy) {
      ox = ox || 0; oy = oy || 0;
      J.bits.forEach(function (b) { if (b.life > 24 || (b.life >> 2) % 2) rect(b.x - ox, b.y - oy, b.s, b.s, b.col); });
    };
    J.drawPops = function (ox, oy) {
      ox = ox || 0; oy = oy || 0;
      J.pops.forEach(function (p) {
        var k = Math.min(1, p.t / 22), rise = 16 * (1 - Math.pow(1 - k, 3));
        if (p.t > 38 && (p.t >> 1) % 2) return;
        var sc = p.big && p.t < 6 ? 2 : 1;
        text(p.s, p.x - ox, p.y - oy - rise - (sc - 1) * 4, p.col, { font: p.big ? "big" : "small", align: "c", outline: true, scale: sc });
      });
    };
    J.overlay = function () { if (J.flT) { alpha(J.flA * J.flT / J.flN); rect(0, 0, W, H, J.flC); alpha(1); } };
    return J;
  };

  // ===================================================================================
  // Light: a half-resolution light map, smoothly scaled up and multiplied over the scene. Light
  // past full brightness spills into a second, additive pass: the bloom around flames, muzzle
  // flashes and lightning. It is deliberately not dithered: a dither pattern under a moving
  // light crawls, and crawling pixels read as jitter.
  // ===================================================================================
  var LW2 = 160, LH2 = 90, LN = LW2 * LH2;
  var LR = new Float32Array(LN), LG = new Float32Array(LN), LB = new Float32Array(LN);
  var lightMul = null, lightAdd = null, lightMulD = null, lightAddD = null;
  var light = {
    ox: 0, oy: 0,
    begin: function (r, g, b, ox, oy) {
      LR.fill(r); LG.fill(g); LB.fill(b);
      light.ox = ox || 0; light.oy = oy || 0;
    },
    // A round light at screen (x, y), radius rad, colour [r, g, b] in 0..1, strength k.
    add: function (x, y, rad, col, k) {
      if (k <= 0 || rad <= 0) return;
      var cx = (x + light.ox) / 2, cy = (y + light.oy) / 2, rr = rad / 2, r2 = rr * rr;
      var x0 = Math.max(0, Math.floor(cx - rr)), x1 = Math.min(LW2 - 1, Math.ceil(cx + rr));
      var y0 = Math.max(0, Math.floor(cy - rr)), y1 = Math.min(LH2 - 1, Math.ceil(cy + rr));
      var cr = col[0] * k, cg = col[1] * k, cb = col[2] * k;
      for (var yy = y0; yy <= y1; yy++) {
        var dy = yy + 0.5 - cy, row = yy * LW2;
        for (var xx = x0; xx <= x1; xx++) {
          var dx = xx + 0.5 - cx, d = (dx * dx + dy * dy) / r2;
          if (d >= 1) continue;
          var f = (1 - d) * (1 - d), i = row + xx;
          LR[i] += cr * f; LG[i] += cg * f; LB[i] += cb * f;
        }
      }
    },
    // A soft horizontal band of light, for a fire bed or a strip of lanterns.
    band: function (x0, x1, y, h, col, k) {
      for (var x = x0; x <= x1; x += 12) light.add(x, y, h, col, k);
    },
    render: function (bloom) {
      if (!lightMul) {
        lightMul = mk(LW2, LH2); lightAdd = mk(LW2, LH2);
        lightMulD = lightMul.getContext("2d").createImageData(LW2, LH2);
        lightAddD = lightAdd.getContext("2d").createImageData(LW2, LH2);
      }
      var m = lightMulD.data, a = lightAddD.data, any = false, bl = bloom === undefined ? 0.7 : bloom;
      for (var i = 0; i < LN; i++) {
        var j = i * 4, r = LR[i], g = LG[i], b = LB[i];
        m[j] = r * 255; m[j + 1] = g * 255; m[j + 2] = b * 255; m[j + 3] = 255;
        var er = r > 1 ? (r - 1) * bl : 0, eg = g > 1 ? (g - 1) * bl : 0, eb = b > 1 ? (b - 1) * bl : 0;
        a[j] = er * 255; a[j + 1] = eg * 255; a[j + 2] = eb * 255; a[j + 3] = 255;
        if (er > 0.01 || eg > 0.01 || eb > 0.01) any = true;
      }
      lightMul.getContext("2d").putImageData(lightMulD, 0, 0);
      var c = X();
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = true;
      c.globalCompositeOperation = "multiply";
      c.drawImage(lightMul, 0, 0, W, H);
      if (any) {
        lightAdd.getContext("2d").putImageData(lightAddD, 0, 0);
        c.globalCompositeOperation = "lighter";
        c.drawImage(lightAdd, 0, 0, W, H);
      }
      c.restore();
    }
  };
  var warm = [1, 0.62, 0.28], fireCol = [1, 0.45, 0.12], gold = [1, 0.85, 0.45], cool = [0.45, 0.7, 1], white = [1, 1, 1], pinkL = [1, 0.45, 0.75], redL = [1, 0.25, 0.15], greenL = [0.55, 1, 0.4];

  // Heat haze: rows of an area slide a pixel left or right on a slow wave. Off for reduced motion.
  var hazeCv = null;
  var haze = function (x, y, w, h, t, amp) {
    if (calm()) return;
    var c = X();
    if (!hazeCv) hazeCv = mk(W, H);
    var g = hazeCv.getContext("2d");
    g.clearRect(0, 0, w, h);
    g.drawImage(c.canvas, x, y, w, h, 0, 0, w, h);
    for (var r = 0; r < h; r++) {
      var o = Math.round(Math.sin((y + r) * 0.55 + t * 0.16) * amp * (r / h));
      if (o) c.drawImage(hazeCv, 0, r, w, 1, x + o, y + r, w, 1);
    }
  };

  // ===================================================================================
  // 1. Jungle Run: run and gun
  // ===================================================================================
  var jungleArt = once(function () {
    var A = {};
    A.sky = gradient(W, 130, ["#3c9ad8", "#5cb4e6", "#82caee", "#aadcee", "#d0ecea", "#e8f4dc"]);
    // Two misty ridges, repeating every 640px.
    var ridge = function (x, k) { var a = x / 640 * TAU; return 28 + 11 * Math.sin(a * 2 + k) + 7 * Math.sin(a * 5 + 1 + k) + 3 * Math.sin(a * 13 + 2 * k); };
    A.far = pixels(640, 90, function (x, y) {
      var top1 = 90 - ridge(x, 0) - 26, top2 = 90 - ridge(x + 200, 3);
      if (y >= top2) { if (y - top2 < 1) return "#8cc4b4"; return bayer(x, y) < (y - top2) / 40 ? "#4a8a78" : "#5c9c88"; }
      if (y >= top1) { if (y - top1 < 1) return "#c4e4dc"; return bayer(x, y) < 0.25 + (y - top1) / 110 ? "#8cbcb0" : "#a4d0c4"; }
      return null;
    });
    // The jungle behind the path: trunks, vines, a canopy of round crowns, ferns.
    A.mid = paint(320, 112, function () {
      var i, wv, x;
      for (i = 0; i < 9; i++) {
        x = i * 36 + hash(i, 1) * 20;
        for (wv = -320; wv <= 320; wv += 320) {
          rect(x + wv, 30, 6, 82, "#1e3a28"); rect(x + wv + 1, 30, 1, 82, "#2c5034"); rect(x + wv + 4, 30, 1, 82, "#16301f");
          for (var r = 40; r < 110; r += 9) dot(x + wv + 2 + (r % 3), r, "#2c5034");
          rect(x + wv + 9, 16, 1, 40 + hash(i, 5) * 34, "#2a6a3a");
          dot(x + wv + 8, 40 + hash(i, 5) * 20, "#4a9a4a");
        }
      }
      var blobs = [];
      for (i = 0; i < 28; i++) blobs.push([hash(i, 7) * 320, 8 + hash(i, 8) * 40, 10 + hash(i, 9) * 12]);
      [["#163c26", 2, 0], ["#22603a", 0, 1], ["#30784a", -2, 3], ["#44925a", -4, 7]].forEach(function (L) {
        blobs.forEach(function (b) { if (b[2] - L[2] < 2) return; for (wv = -320; wv <= 320; wv += 320) disc(b[0] + wv + L[1], b[1] + L[1], b[2] - L[2], L[0]); });
      });
      blobs.forEach(function (b, j) { for (var q = 0; q < 6; q++) { var a = -2.4 + hash(j, q) * 1.4, d = b[2] * (0.3 + hash(q, j) * 0.4); for (wv = -320; wv <= 320; wv += 320) dot(b[0] + wv + Math.cos(a) * d - 4, b[1] + Math.sin(a) * d - 4, "#6ab46a"); } });
      rect(0, 98, 320, 14, "#163c26");
      for (x = 0; x < 320; x += 2) { var fh = 6 + hash(x, 13) * 12; rect(x, 104 - fh, 2, fh + 8, x % 4 ? "#22603a" : "#1a4c2e"); if (hash(x, 14) > 0.7) dot(x, 104 - fh, "#44925a"); }
    }, false);
    // Leaves hanging over the top of the screen.
    A.top = paint(320, 34, function () {
      for (var wv = -320; wv <= 320; wv += 320) for (var i = 0; i < 16; i++) {
        var x = hash(i, 21) * 320 + wv, r = 6 + hash(i, 22) * 9, vl = 8 + hash(i, 23) * 16;
        rect(x + 3, r - 3, 1, vl, C.jungle); dot(x + 2, r + vl - 6, C.leaf); dot(x + 4, r + vl - 3, C.leaf); dot(x + 3, r + vl - 3, C.green);
        disc(x, -2, r + 2, C.moss); disc(x - 1, -3, r, C.jungle); disc(x - 3, -5, r - 3, C.leaf); if (r > 9) disc(x - 5, -6, r - 7, C.green);
      }
    }, false);
    // Earth under the path: grass, a dark band, buried stones, deeper colours further down.
    A.dirt = pixels(128, 24, function (x, y) {
      if (y === 0) return hash(x, 1) < 0.5 ? C.lime : C.grass3;
      if (y === 1) return hash(x, 2) < 0.25 ? C.grass3 : C.green;
      if (y === 2) return C.leaf;
      if (y === 3) return hash(x, 3) < 0.5 ? C.leaf : C.jungle;
      var st = vnoise(x / 4.5 + 7, y / 3);
      if (st > 0.76) return vnoise(x / 4.5 + 7, (y - 1) / 3) <= 0.76 ? C.stone3 : C.stone2;
      if (st > 0.71) return C.slate;
      var d = (y - 4) / 20 + (bayer(x, y) - 0.5) * 0.35;
      if (hash(x * 3, y) < 0.04) return C.wood;
      return d < 0.22 ? C.brown : d < 0.52 ? C.cliff : d < 0.78 ? C.cliff2 : C.bark2;
    });
    A.broc = [
      sprite(["...GgGg....", "..GglgGgG..", ".GgllgGglG.", ".gGgGgGgGgG", ".jGgGgGgGj.", "..jjGjjGj..", "....lll....", "...lklkl...", "...llRll...", "..Gllllll..", "...llll....", "...l..l....", "..jj..jj..."]),
      sprite(["...GgGg....", "..GglgGgG..", ".GgllgGglG.", ".gGgGgGgGgG", ".jGgGgGgGj.", "..jjGjjGj..", "....lll....", "...lklkl...", "...llRll...", "..Gllllll..", "...llll....", "....ll.....", "...jjjj...."])
    ];
    A.onion = sprite(["....gG.....", ".....g.....", "...pppvp...", "..pvppppP..", ".pvpppppPP.", ".pvwkppwkP.", ".pvppppppP.", "..pvpRRpP..", "...pppPP...", "....PPP...."]);
    A.stump = sprite(["..hhhhhhhh..", ".hbibibibih.", ".hbbbbbbbbh.", "hhbbhbbhbbhh"]);
    A.jar = sprite(["...aaaaaa...", "...AAAAAA...", "..rrrrrrrr..", "..rwrrrrRr..", "..rwryyrRr..", "..rrryyrRr..", "..rrrrrrRr..", "...RRRRRR..."]);
    A.spread = paint(11, 11, function () { disc(5, 5, 5, C.wine); disc(5, 5, 4, C.red); disc(4, 4, 2, "#ff7a6a"); text("s", 4, 3, C.yellow, { font: "small" }); });
    A.hat = sprite(["..www..", ".wwwwwa", ".wwwwwa", ".aaaaaa"]);
    A.prone = sprite(["...........www..", "..........wwwwa.", "kkLLLLLBBBBssaa.", "kkLLLLLBBBBsksa.", "..LLLLLBBBBssss.", "........bbbb...."], { B: C.white, b: C.silver, L: C.navy });
    A.ball = [0, 1, 2, 3].map(function (k) {
      return paint(11, 11, function () {
        var a = k * Math.PI / 2;
        disc(5, 5, 5, C.navy);
        disc(5 + Math.cos(a) * 2.5, 5 + Math.sin(a) * 2.5, 3, C.white);
        disc(5 - Math.cos(a) * 2, 5 - Math.sin(a) * 2, 2, C.skin);
        dot(5 + Math.cos(a + 1.6) * 3, 5 + Math.sin(a + 1.6) * 3, C.red);
      });
    });
    // The Pineapple Fort: a scaled body with a battlement, a face looking left and a gate.
    A.fort = paint(56, 94, function () {
      var cx = 28, x, y;
      for (y = 0; y < 94; y++) {
        var k = (y - 47) / 49, half = Math.round(27 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(k), 2.6))));
        for (x = cx - half; x < cx + half; x++) {
          var u = (x + y * 0.9) / 8, v = (x - y * 0.9 + 200) / 8, fu = u - Math.floor(u), fv = v - Math.floor(v);
          var lit = (x - cx) / Math.max(1, half), col;
          if (fu < 0.14 || fv < 0.14) col = lit > 0.35 ? C.brown : C.gold;
          else if (Math.abs(fu - 0.57) < 0.12 && Math.abs(fv - 0.57) < 0.12) col = lit > 0.3 ? C.bark2 : C.bark;
          else if (fu < 0.32 && fv < 0.32 && lit < 0.3) col = "#fff0a0";
          else col = lit < -0.5 ? "#ffe680" : lit < 0 ? C.yellow : lit < 0.5 ? C.amber : C.orange;
          dot(x, y, col);
        }
      }
      for (x = 2; x < 54; x += 8) { rect(x, 9, 5, 6, C.wood); rect(x, 9, 5, 1, C.wood2); rect(x + 4, 9, 1, 6, C.brown); }
      rect(1, 15, 54, 6, C.wood); rect(1, 15, 54, 1, C.wood2); rect(1, 20, 54, 1, C.bark);
      for (x = 4; x < 54; x += 7) dot(x, 17, C.slate);
      ellipse(12, 26, 5, 3, C.bark2); ellipse(28, 26, 5, 3, C.bark2);
      rect(6, 21, 10, 2, C.bark2); rect(23, 22, 10, 2, C.bark2); dot(15, 23, C.bark2); dot(23, 21, C.bark2);
      rect(18, 70, 20, 24, C.ink); rect(19, 71, 18, 23, C.bark2);
      for (x = 21; x < 37; x += 4) rect(x, 71, 1, 23, C.bark);
      rect(19, 76, 18, 2, C.slate); rect(19, 86, 18, 2, C.slate); dot(33, 82, C.yellow);
      ellipse(28, 70, 10, 3, C.ink);
    });
    A.crown = paint(64, 42, function () {
      [[-2.7, 22, 1], [-0.45, 22, 1], [-2.3, 28, 0], [-0.85, 28, 0], [-1.9, 34, 1], [-1.25, 34, 1], [-1.75, 28, 2], [-1.4, 28, 2], [-1.57, 40, 0]].forEach(function (l) {
        for (var s = 0; s < l[1]; s++) {
          var w = Math.max(1, Math.round((1 - s / l[1]) * 5)), x = 32 + Math.cos(l[0]) * s, y = 41 + Math.sin(l[0]) * s;
          rect(x - w / 2, y, w, 2, l[2] === 1 ? C.leaf : l[2] === 2 ? C.grass3 : C.green);
          dot(x - w / 2, y, C.lime);
          if (w > 2) dot(x + w / 2 - 1, y + 1, C.jungle);
        }
      });
    });
    return A;
  });

  var jungleGame = function () {
    var A = jungleArt(), ART = K.art(), J = juice();
    var G = { score: 0, over: false, won: false };
    var glows = [], chainT = 0, chain = 0, ft = 0;
    var glow = function (x, y, r, col, k, life) { glows.push({ x: x, y: y, r: r, col: col, k: k, life: life, max: life }); if (glows.length > 24) glows.shift(); };
    var LW = 2560, GY = 156;
    var grounds = [[0, 700], [748, 1180], [1232, 1700], [1752, LW]];
    var ledges = [[250, 124, 64], [400, 104, 56], [540, 124, 72], [800, 114, 80], [960, 98, 56], [1080, 124, 64],
                  [1290, 112, 72], [1430, 94, 64], [1580, 120, 72], [1800, 112, 80], [1960, 98, 56], [2120, 120, 64]];
    var P = { x: 40, y: GY, vx: 0, vy: 0, ground: true, face: 1, inv: 60, lives: 3, gun: "N", cool: 0, prone: false, drop: 0, dead: 0, run: 0, flash: 0 };
    var camX = 0, shots = [], foes = [], bad = [], parts = [], items = [], boss = null, spawnT = 90, endT = 0, warn = 0, t = 0;
    [[430, 104], [990, 98], [1460, 94], [1640, GY], [1990, 98], [2240, GY]].forEach(function (q) {
      foes.push({ k: "tur", x: q[0], y: q[1], w: 10, h: 10, hp: 4, cool: 60 + rnd(0, 60), flash: 0 });
    });
    var jars = [520, 1500];

    var groundAt = function (x) { return grounds.some(function (g) { return x >= g[0] && x <= g[1]; }); };
    // The surface a falling crumb would land on: the nearest ledge below it, or the ground.
    var landAt = function (x, y) {
      var best = null;
      for (var i = 0; i < ledges.length; i++) { var l = ledges[i]; if (x >= l[0] && x <= l[0] + l[2] && y <= l[1] + 2 && (best === null || l[1] < best)) best = l[1]; }
      if (best === null && groundAt(x) && y <= GY + 2) best = GY;
      return best === null ? null : best - 1;
    };
    var floorAt = function (x, y0, y1, drop) {
      if (y0 <= GY + 0.01 && y1 >= GY && groundAt(x)) return GY;
      if (!drop) for (var i = 0; i < ledges.length; i++) {
        var l = ledges[i];
        if (x >= l[0] && x <= l[0] + l[2] && y0 <= l[1] + 0.01 && y1 >= l[1]) return l[1];
      }
      return null;
    };
    var body = function () {
      if (P.prone) return { x: P.x - 5, y: P.y - 4, w: 10, h: 4 };
      if (!P.ground) return { x: P.x - 3, y: P.y - 9, w: 6, h: 8 };
      return { x: P.x - 3, y: P.y - 11, w: 6, h: 11 };
    };
    var hurt = function () {
      if (P.inv > 0 || P.dead || endT) return;
      P.lives--; P.gun = "N";
      burst(parts, P.x, P.y - 6, 18, [C.white, C.red, C.yellow]);
      sfx("hit");
      J.freeze(7); J.shake(14, 2); J.flash(C.red, 10, 0.3);
      if (P.lives <= 0) { endT = 80; P.dead = 999; return; }
      P.dead = 40;
    };
    var respawn = function () {
      var x = Math.max(camX + 40, Math.min(P.x, camX + 120));
      while (!groundAt(x) && x < camX + W) x += 8;
      P.x = x; P.y = -10; P.vy = 0; P.vx = 0; P.inv = 120; P.ground = false; P.dead = 0;
    };
    var aim = function () {
      var ax = 0, ay = 0, L = held.left, R = held.right;
      if (held.up) { ay = -1; ax = L || R ? P.face : 0; }
      else if (held.down && !P.ground) { ay = 1; ax = L || R ? P.face : 0; }
      else if (held.down && P.ground && (L || R)) { ay = 1; ax = P.face; }
      else ax = P.face;
      return Math.atan2(ay, ax);
    };
    var fire = function () {
      var a = aim();
      var ox = P.prone ? P.x + P.face * 9 : P.x + Math.cos(a) * 9, oy = P.prone ? P.y - 3 : P.y - 8 + Math.sin(a) * 9;
      var spread = P.gun === "S" ? [-0.32, -0.16, 0, 0.16, 0.32] : [0];
      spread.forEach(function (d) { shots.push({ x: ox, y: oy, vx: Math.cos(a + d) * 4, vy: Math.sin(a + d) * 4, s: P.gun === "S" }); });
      P.flash = 3;
      // A spent pea pod kicks out of the breech and rattles to the ground.
      J.debris(P.x - P.face * 2, P.y - 9, 1, [C.lime], { sp: 0.4, up: 1, vx: -P.face * 0.9, floor: landAt, life: 90, big: 0 });
      sfx("shoot", 0.92 + Math.random() * 0.16);
    };
    var kill = function (f, pts) {
      f.dead = true;
      chain = chainT > 0 ? chain + 1 : 1; chainT = 90;
      pts = Math.round(pts * (1 + (chain - 1) * 0.5)); G.score += pts;
      var cx = f.x + (f.k === "tur" ? 0 : f.w / 2), cy = f.y + (f.k === "tur" ? -6 : f.h / 2);
      var cols = f.k === "tur" ? [C.purple, C.lilac, C.white, C.plum] : f.k === "jar" ? [C.red, C.wine, C.silver] : [C.lime, C.green, C.leaf, C.grass3];
      burst(parts, cx, cy, 8, [C.white, cols[0]]);
      J.debris(cx, cy, f.k === "tur" ? 12 : 8, cols, { sp: 1.4, up: 1.1, floor: landAt, life: 220 });
      glow(cx, cy, 46, f.k === "tur" ? pinkL : gold, 1, 12);
      J.pop(cx, f.y - 4, chain > 1 ? "+" + pts + " x" + chain : "+" + pts, chain > 2 ? C.yellow : C.white, chain > 1);
      J.freeze(f.k === "tur" ? 4 : 2);
      J.kick(Math.sign(cx - P.x), 0);
      sfx("pop", 1 + Math.min(chain, 8) * 0.07);
      sfx("crunch");
    };

    G.update = function () {
      ft++;
      glows.forEach(function (g) { g.life--; });
      glows = glows.filter(function (g) { return g.life > 0; });
      if (J.step()) return;
      t++;
      if (chainT) chainT--;
      if (endT) { endT--; stepParts(parts); if (!endT) { G.over = true; } return; }
      if (P.dead) { P.dead--; if (!P.dead) respawn(); }
      else {
        if (P.inv) P.inv--;
        if (P.flash) P.flash--;
        var L = held.left, R = held.right, D = held.down;
        P.prone = P.ground && D && !L && !R;
        P.vx = P.prone ? 0 : (R ? 1.3 : 0) - (L ? 1.3 : 0);
        if (L) P.face = -1; if (R) P.face = 1;
        if (P.vx) P.run++;
        if (hit.a && P.ground) {
          if (D && P.y < GY - 1) { P.drop = 14; P.ground = false; }
          else { P.vy = -4.6; P.ground = false; sfx("jump"); }
        }
        if (P.drop) P.drop--;
        P.vy = Math.min(5, P.vy + 0.22);
        var ny = P.y + P.vy, nx = clamp(P.x + P.vx, camX + 4, (boss && !boss.dead ? boss.x - 8 : LW - 8));
        if (P.vy >= 0) {
          var top = floorAt(nx, P.y, ny, P.drop > 0), fall = P.vy, was = P.ground;
          if (top !== null) {
            ny = top; P.vy = 0; P.ground = true;
            // Landing from a real fall: dust both ways and a thud.
            if (!was && fall > 2.6) { K.puff(parts, nx - 3, top - 1, 2, C.sand); K.puff(parts, nx + 3, top - 1, 2, C.sand); sfx("land"); if (fall > 4) J.kick(0, 1); }
          } else P.ground = false;
        } else P.ground = false;
        P.x = nx; P.y = ny;
        if (P.y > H + 30) { hurt(); if (P.dead) P.dead = 30; }
        if (P.cool) P.cool--;
        if (held.b && !P.cool) { fire(); P.cool = P.gun === "S" ? 14 : 9; }
      }
      camX = clamp(Math.max(camX, P.x - 130), 0, LW - W);
      if (!boss && camX >= LW - W) { boss = { x: LW - 70, y: 62, w: 54, h: GY - 62, hp: 48, cool: 60, hurt: 0, dying: 0 }; warn = 100; sfx("boom"); }
      if (!boss && --spawnT <= 0) {
        spawnT = 70 + rnd(0, 70);
        var fromLeft = Math.random() < 0.2 && camX > 40, sx = fromLeft ? camX - 8 : camX + W + 8;
        foes.push({ k: "run", x: sx, y: groundAt(sx) ? GY - 10 : 40, w: 6, h: 10, vx: fromLeft ? 0.9 : -0.9, vy: 0, hp: 1, anim: 0 });
      }
      jars = jars.filter(function (jx) {
        if (camX + W > jx) { foes.push({ k: "jar", x: camX - 10, y: 40, y0: 40, w: 10, h: 8, hp: 1, ph: 0 }); return false; }
        return true;
      });
      foes.forEach(function (f) {
        if (f.flash) f.flash--;
        if (f.k === "run") {
          f.anim++;
          f.vy = Math.min(5, f.vy + 0.22);
          var fy = f.y + f.vy, top = floorAt(f.x + 3, f.y + f.h, fy + f.h, false);
          if (top !== null && f.vy >= 0) { fy = top - f.h; f.vy = 0; if (Math.random() < 0.006) f.vy = -3.6; }
          f.y = fy; f.x += f.vx;
          if (f.y > H + 20 || f.x < camX - 30 || f.x > camX + W + 40) f.dead = true;
        } else if (f.k === "tur") {
          var on = f.x - camX > 10 && f.x - camX < W - 10;
          if (on && !P.dead && --f.cool <= 0) {
            f.cool = 95 + rnd(0, 30);
            var a = Math.atan2(P.y - 6 - (f.y - 9), P.x - f.x);
            bad.push({ x: f.x + Math.cos(a) * 8, y: f.y - 9 + Math.sin(a) * 8, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5 });
          }
          f.box = { x: f.x - 5, y: f.y - 14, w: 10, h: 14 };
        } else if (f.k === "jar") {
          f.ph++; f.x += 1.1; f.y = f.y0 + Math.sin(f.ph * 0.06) * 14;
          if (f.x > camX + W + 20) f.dead = true;
        }
      });
      if (boss && !boss.dead) {
        if (boss.dying) {
          boss.dying--;
          if (boss.dying % 6 === 0) {
            var ex = boss.x + rnd(0, boss.w), ey = boss.y + rnd(0, boss.h);
            burst(parts, ex, ey, 14, [C.yellow, C.orange, C.white, C.red], 2);
            J.debris(ex, ey, 6, [C.gold, C.amber, C.brown, C.yellow], { sp: 2, up: 1.4, floor: landAt, life: 260 });
            glow(ex, ey, 70, fireCol, 1.4, 14);
            J.shake(8, 2);
            sfx("boom", 0.8 + Math.random() * 0.4);
          }
          if (!boss.dying) { boss.dead = true; G.won = true; G.score += 5000 + P.lives * 1000; endT = 70; J.freeze(24); J.flash(C.white, 24, 0.45); J.shake(20, 3); sfx("clear"); }
        } else {
          if (boss.hurt) boss.hurt--;
          if (--boss.cool <= 0) {
            boss.cool = boss.hp < 24 ? 50 : 75;
            [[boss.x - 14, 84], [boss.x - 14, 128]].forEach(function (c) {
              bad.push({ x: c[0], y: c[1], vx: -rnd(1, 2.4), vy: -rnd(1.6, 3.2), g: 0.07, big: true });
              burst(parts, c[0], c[1], 5, [C.grey, C.silver]);
              glow(c[0] - 16, c[1], 50, gold, 1.2, 8);
            });
            J.shake(6, 1);
            if (Math.random() < 0.5) foes.push({ k: "run", x: boss.x - 4, y: GY - 10, w: 6, h: 10, vx: -1, vy: 0, hp: 1, anim: 0 });
            sfx("boom");
          }
        }
      }
      if (warn) warn--;
      shots.forEach(function (s) {
        s.x += s.vx; s.y += s.vy;
        if (s.x < camX - 8 || s.x > camX + W + 8 || s.y < -8 || s.y > H + 8) s.dead = true;
        var sb = { x: s.x - 1, y: s.y - 1, w: 3, h: 3 };
        foes.forEach(function (f) {
          if (s.dead || f.dead) return;
          if (hits(sb, f.box || f)) {
            s.dead = true;
            f.flash = 4;
            if (f.k === "run") f.x += Math.sign(s.vx) * 2;
            glow(s.x, s.y, 18, white, 0.6, 4);
            if (--f.hp <= 0) {
              if (f.k === "jar") { items.push({ x: f.x, y: f.y, vy: -2 }); kill(f, 300); }
              else kill(f, f.k === "tur" ? 300 : 100);
            } else sfx("bounce");
          }
        });
        if (!s.dead && boss && !boss.dead && !boss.dying) {
          var core = { x: boss.x + 4, y: 96, w: 18, h: 16 };
          if (hits(sb, core)) {
            s.dead = true; boss.hp--; boss.hurt = 6; G.score += 20; sfx("bounce", 0.8 + (48 - boss.hp) / 80);
            burst(parts, s.x, s.y, 4, [C.yellow, C.white]);
            J.debris(s.x, s.y, 2, [C.gold, C.amber], { sp: 1, up: 0.8, vx: -0.8, floor: landAt, life: 160 });
            J.kick(1, 0);
            if (boss.hp <= 0) { boss.dying = 120; J.freeze(18); J.flash(C.white, 14, 0.4); say("The Pineapple Fort is falling!"); }
          } else if (hits(sb, boss)) { s.dead = true; burst(parts, s.x, s.y, 2, [C.gold]); }
        }
      });
      shots = shots.filter(function (s) { return !s.dead; });
      foes = foes.filter(function (f) { return !f.dead; });
      var me = body();
      bad.forEach(function (b) {
        b.x += b.vx; b.y += b.vy; b.vy += b.g || 0;
        if (b.x < camX - 10 || b.x > camX + W + 10 || b.y > H + 10 || b.y < -40) b.dead = true;
        if (!P.dead && !P.inv && hits({ x: b.x - 1, y: b.y - 1, w: 3, h: 3 }, me)) { b.dead = true; hurt(); }
      });
      bad = bad.filter(function (b) { return !b.dead; });
      if (!P.dead && !P.inv) foes.forEach(function (f) { if (f.k !== "jar" && hits(f.box || f, me)) hurt(); });
      items.forEach(function (it) {
        it.vy = Math.min(3, it.vy + 0.12);
        var iy = it.y + it.vy, top = floorAt(it.x + 4, it.y + 8, iy + 8, false);
        if (top !== null && it.vy > 0) { iy = top - 8; it.vy = 0; }
        it.y = iy;
        if (!P.dead && hits({ x: it.x, y: it.y, w: 9, h: 8 }, me)) { it.dead = true; P.gun = "S"; G.score += 500; sfx("power"); toast("Spread pepper!"); }
        if (it.y > H + 10) it.dead = true;
      });
      items = items.filter(function (i) { return !i.dead; });
      stepParts(parts);
    };

    var drawLedge = function (l) {
      var lx = Math.round(l[0] - camX), ly = l[1], lw = l[2], i;
      if (lx > W || lx + lw < 0) return;
      rect(lx + 3, ly + 6, 1, 10, C.bark2); rect(lx + lw - 4, ly + 6, 1, 10, C.bark2);
      rect(lx - 1, ly - 1, lw + 2, 7, C.ink);
      rect(lx, ly, lw, 5, C.wood); rect(lx, ly, lw, 1, C.wood2); rect(lx, ly + 4, lw, 1, C.brown);
      for (i = 7; i < lw - 2; i += 8) { rect(lx + i, ly + 1, 1, 4, C.brown); dot(lx + i - 3, ly + 2, C.bark); dot(lx + i - 5, ly + 3, C.wood2); }
      for (i = 1; i < lw; i += 2) { var hv = hash(l[0] + i, 4); if (hv > 0.55) dot(lx + i, ly - 1, hv > 0.85 ? C.lime : C.green); }
      for (i = 2; i < lw - 1; i += 3) { var vh = hash(l[0], i); if (vh > 0.55) { rect(lx + i, ly + 6, 1, 2 + vh * 9, C.leaf); if (vh > 0.8) dot(lx + i + 1, ly + 7 + vh * 6, C.lime); } }
    };
    var drawGround = function (g) {
      var gx = Math.round(g[0] - camX), gw = g[1] - g[0];
      if (gx > W || gx + gw < 0) return;
      var from = Math.max(0, -gx - 128), from32 = from - (from % 128);
      tile(A.dirt, gx + from32, GY, Math.min(gw - from32, W - gx - from32 + 128));
      rect(gx + from32, GY + 24, Math.min(gw - from32, W + 32), H - GY - 24, C.bark2);
      for (var i = Math.max(0, -gx - 4); i < Math.min(gw, W - gx + 4); i += 3) {
        var h = hash(g[0] + i, 5);
        if (h > 0.6) dot(gx + i, GY - 1, h > 0.85 ? C.lime : C.grass3);
        if (h > 0.9) { rect(gx + i, GY - 3, 1, 2, C.green); dot(gx + i + 1, GY - 2, C.green); }
        if (h > 0.975) { dot(gx + i, GY - 4, hash(i, g[0]) > 0.5 ? C.yellow : C.pink); }
      }
      if (g[0] > 0) { rect(gx, GY + 2, 2, H - GY, C.bark2); rect(gx, GY, 2, 3, C.leaf); }
      if (g[1] < LW) { rect(gx + gw - 2, GY + 2, 2, H - GY, C.bark2); rect(gx + gw - 2, GY, 2, 3, C.leaf); }
    };

    G.draw = function () {
      var o = J.offset();
      J.begin();
      img(A.sky, 0, 0); rect(0, 130, W, 50, "#d4ead6");
      alpha(0.5); disc(250, 26, 18, "#fff8d0"); alpha(1); disc(250, 26, 11, "#fffbe8");
      var fx0 = -(Math.round(camX * 0.1) % 640); img(A.far, fx0, 42); img(A.far, fx0 + 640, 42);
      var mx = -(Math.round(camX * 0.35) % 320); img(A.mid, mx, 48); img(A.mid, mx + 320, 48);
      // Shafts of late sun slanting down through the canopy, breathing slowly.
      for (var sb = 0; sb < 4; sb++) {
        var bx0 = ((sb * 97 + 40 - camX * 0.35) % 400 + 400) % 400 - 40, ba = 0.07 + Math.sin(ft * 0.012 + sb * 1.7) * 0.035;
        alpha(ba);
        for (var yy = 40; yy < 156; yy += 2) rect(bx0 + (yy - 40) * 0.45, yy, 10 + sb % 2 * 6, 2, "#fff2c0");
      }
      alpha(1);
      // Water in the pits.
      rect(0, 156, W, 10, "#163c26"); rect(0, 158, W, 1, "#1e4a30"); rect(0, 166, W, 14, C.deep); rect(0, 166, W, 2, C.sea);
      for (var x = 0; x < W; x += 9) { var wx = x + ((t >> 2) + (x >> 3) * 3) % 9; rect(wx, 168 + ((x >> 3) % 3) * 3, 4, 1, (x >> 3) % 2 ? C.foam : C.shallow); }
      grounds.forEach(drawGround);
      ledges.forEach(drawLedge);
      // The fort.
      if (boss && !boss.dead) {
        var shake = boss.dying ? Math.round(rnd(-1, 1)) : 0, bx = Math.round(boss.x - camX) + shake, by = boss.y;
        shadow(bx + 28, GY, 30, 3, 0.3);
        put(A.crown, bx - 4 + Math.round(Math.sin(t * 0.05)), by - 40);
        put(A.fort, bx, by);
        var glow = boss.cool < 15 ? C.white : (t >> 3) % 2 ? C.red : C.orange;
        [[12, 26], [28, 26]].forEach(function (e) { rect(bx + e[0] - 3, by + e[1] - 1, 5, 3, glow); dot(bx + e[0] - 2, by + e[1], C.yellow); });
        var cx0 = bx + 4, cy0 = 96;
        rect(cx0 - 1, cy0 - 1, 20, 18, C.ink); rect(cx0, cy0, 18, 16, C.bark2);
        for (var i = 0; i < 18; i += 4) { rect(cx0 + i, cy0, 2, 3, C.cream); rect(cx0 + i + 2, cy0 + 13, 2, 3, C.cream); }
        var pulse = boss.hurt ? C.white : (t >> 3) % 2 ? C.red : C.orange;
        alpha(0.45); disc(cx0 + 9, cy0 + 8, 7, pulse); alpha(1);
        disc(cx0 + 9, cy0 + 8, 4, pulse); disc(cx0 + 8, cy0 + 7, 1, C.yellow);
        [84, 128].forEach(function (cy) {
          var rec = boss.cool > 70 ? 2 : 0;
          rect(bx - 15 + rec, cy - 5, 18, 10, C.ink); rect(bx - 14 + rec, cy - 4, 16, 8, C.slate); rect(bx - 14 + rec, cy - 4, 16, 2, C.grey);
          rect(bx - 17 + rec, cy - 6, 4, 12, C.ink); rect(bx - 16 + rec, cy - 5, 2, 10, C.grey); rect(bx - 6 + rec, cy - 4, 1, 8, C.bark2);
          dot(bx - 15 + rec, cy - 4, C.silver);
        });
        if (boss.hurt) { alpha(0.5); rect(cx0, cy0, 18, 16, C.white); alpha(1); }
      }
      // Foes.
      foes.forEach(function (f) {
        var fx = Math.round(f.x - camX);
        if (fx < -30 || fx > W + 30) return;
        if (f.k === "run") { shadow(fx + 3, f.y + f.h, 4, 1, 0.25); put(A.broc[(f.anim >> 3) % 2], fx - 2, f.y - 3, f.vx > 0); }
        else if (f.k === "tur") {
          put(A.stump, fx - 6, f.y - 4);
          var a = Math.atan2(P.y - 6 - (f.y - 9), P.x - f.x);
          for (var g = 3; g < 10; g++) rect(fx + Math.cos(a) * g - 1.5, f.y - 9 + Math.sin(a) * g - 1.5, 3, 3, C.ink);
          for (g = 3; g < 9; g++) dot(fx + Math.cos(a) * g, f.y - 9 + Math.sin(a) * g, g > 6 ? C.grey : C.slate);
          put(A.onion, fx - 5, f.y - 14);
          if (f.flash) { alpha(0.7); disc(fx, f.y - 9, 5, C.white); alpha(1); }
        } else if (f.k === "jar") {
          var flap = (t >> 2) % 2;
          rect(fx - 4, f.y + 1 + flap * 2, 4, 2, C.white); rect(fx - 5, f.y + flap * 2, 2, 1, C.silver);
          rect(fx + 10, f.y + 1 + flap * 2, 4, 2, C.white); rect(fx + 13, f.y + flap * 2, 2, 1, C.silver);
          put(A.jar, fx - 1, f.y);
        }
      });
      items.forEach(function (it) { var ix = it.x - camX; shadow(ix + 4, it.y + 9, 4, 1); put(A.spread, ix - 1, it.y - 3 + ((t >> 4) % 2)); });
      J.drawBits(camX);
      // The chef.
      if (!P.dead && !(P.inv && (t >> 2) % 2)) {
        var px = Math.round(P.x - camX);
        if (P.ground) shadow(px, P.y, 5, 1, 0.3);
        if (P.prone) {
          put(A.prone, px - 8, P.y - 6, P.face < 0);
          rect(px + (P.face > 0 ? 4 : -12), P.y - 5, 9, 3, C.ink); rect(px + (P.face > 0 ? 5 : -11), P.y - 4, 7, 1, C.slate); dot(px + (P.face > 0 ? 11 : -11), P.y - 4, C.red);
        } else if (!P.ground && P.vy < 2.5 && P.drop === 0) put(A.ball[(t >> 2) % 4], px - 5, P.y - 12);
        else {
          var fr = P.ground && P.vx ? [1, 0, 2, 0][(P.run >> 3) % 4] : 0;
          put(ART.chef.side[fr], px - 6, P.y - 16 - (fr ? 1 : 0), P.face < 0);
          var a3 = aim(), gx0 = px, gy0 = P.y - 8;
          for (var q = 1; q < 9; q++) rect(gx0 + Math.cos(a3) * q - 1, gy0 + Math.sin(a3) * q - 1, 3, 3, C.ink);
          for (q = 1; q < 9; q++) dot(gx0 + Math.cos(a3) * q, gy0 + Math.sin(a3) * q, q > 6 ? C.red : q > 3 ? C.grey : C.slate);
          if (P.flash) { var tx = gx0 + Math.cos(a3) * 10, ty = gy0 + Math.sin(a3) * 10; disc(tx, ty, 2, C.yellow); dot(tx, ty, C.white); }
        }
      }
      var tx0 = -(Math.round(camX * 1.15) % 320); img(A.top, tx0, 0); img(A.top, tx0 + 320, 0);
      J.end();
      // Late-afternoon shade, lit up by every shot, flash and blast.
      light.begin(1, 0.875, 0.875, o[0], o[1]);
      if (P.flash && !P.dead) light.add(P.x - camX + P.face * 10, P.y - 8, 26, gold, 0.75);
      if (boss && !boss.dead) light.add(boss.x - camX + 13, 104, 44, redL, 0.7 + Math.sin(ft * 0.2) * 0.2 + (boss.hurt ? 0.6 : 0));
      items.forEach(function (it) { light.add(it.x - camX + 4, it.y + 2, 20, redL, 0.7); });
      glows.forEach(function (g) { light.add(g.x - camX, g.y, g.r, g.col, g.k * g.life / g.max); });
      light.render(0.35);
      J.begin();
      shots.forEach(function (s) {
        var sx = Math.round(s.x - camX), sy = Math.round(s.y);
        if (s.s) { rect(sx - 2, sy - 2, 5, 5, C.ink); rect(sx - 1, sy - 1, 3, 3, C.red); dot(sx, sy, C.yellow); }
        else { rect(sx - 2, sy - 1, 4, 3, C.ink); rect(sx - 1, sy, 2, 1, C.yellow); dot(sx - Math.sign(s.vx) * 2, sy, C.amber); }
      });
      bad.forEach(function (b) {
        var bx2 = Math.round(b.x - camX), by2 = Math.round(b.y);
        if (b.big) { disc(bx2, by2, 3, C.ink); disc(bx2, by2, 2, C.slate); dot(bx2 - 1, by2 - 1, C.silver); }
        else { disc(bx2, by2, 2, C.ink); rect(bx2 - 1, by2 - 1, 2, 2, (t >> 2) % 2 ? C.pink : C.lilac); }
      });
      drawParts(parts, camX);
      J.drawPops(camX);
      J.end();
      // HUD
      panel(2, 2, 34 + 9 * 3, 19, "wood");
      for (var l = 0; l < 3; l++) { if (l < P.lives) put(A.hat, 8 + l * 9, 9); else { alpha(0.35); put(A.hat, 8 + l * 9, 9); alpha(1); } }
      if (P.gun === "S") put(A.spread, 36, 6);
      var sw = measure(String(G.score), "big", 1) + 18;
      panel(W - sw - 2, 2, sw, 19);
      text(String(G.score), W - 11, 8, C.white, { align: "r", shadow: C.ink });
      var prog = clamp(camX / (LW - W), 0, 1);
      rect(100, 8, 122, 7, C.ink); rect(101, 9, 120, 5, C.bark2); rect(101, 9, 120 * prog, 5, C.grass3); rect(101, 9, 120 * prog, 1, C.lime);
      put(A.hat, 98 + 120 * prog, 3);
      rect(222, 3, 1, 12, C.ink); rect(223, 3, 6, 4, C.red); rect(223, 3, 6, 1, "#ff7a6a");
      if (boss && !boss.dead) {
        panel(W - 98, 22, 96, 17);
        text("fort", W - 92, 28, C.yellow, { font: "small" });
        rect(W - 74, 27, 66, 6, C.ink); rect(W - 73, 28, 64 * Math.max(0, boss.hp) / 48, 4, C.red); rect(W - 73, 28, 64 * Math.max(0, boss.hp) / 48, 1, "#ff7a6a");
      }
      if (warn && (warn >> 3) % 2) drawLogo("Fort ahead!", W / 2, 44, [C.white, C.pink, C.red, C.wine], 2, C.ink);
      J.overlay();
    };
    return G;
  };

  // ===================================================================================
  // 2. Spice Storm: vertical shooter. The storm gets fiercer the faster you clear it.
  // ===================================================================================
  var stormArt = once(function () {
    var A = {};
    A.sea = pixels(160, 240, function (x, y) {
      var a = y / 240 * TAU;
      var n = 0.5 + 0.22 * Math.sin(a * 2 + x * 0.045) + 0.16 * Math.sin(a * 5 + x * 0.09 + 1.3) + 0.1 * Math.sin(a * 9 - x * 0.13 + 2) + (bayer(x, y) - 0.5) * 0.16;
      return n < 0.3 ? C.abyss : n < 0.47 ? C.deep : n < 0.66 ? C.mid : C.sea;
    });
    A.isles = [9, 12, 16].map(function (r, k) {
      var s = r * 2 + 12;
      return paint(s, s, function () {
        var c = s / 2;
        alpha(0.6); ellipse(c, c + 1, r + 5, r + 4, C.foam); alpha(1);
        ellipse(c, c + 1, r + 3, r + 2, C.shallow); ellipse(c, c + 1, r + 2, r + 1, C.aqua);
        disc(c, c, r, C.sand2); disc(c - 1, c - 1, r - 1, C.sand);
        disc(c + 1, c, r - 3, C.jungle); disc(c, c - 1, r - 4, C.leaf); disc(c - 2, c - 3, Math.max(1, r - 7), C.green);
        for (var i = 0; i < r * 2; i++) { var aa = i * 2.4, rr = (r - 5) * hash(i, k); dot(c + Math.cos(aa) * rr, c + Math.sin(aa) * rr, i % 3 ? C.grass3 : C.jungle); }
        var px = c + 2, py = c - 2;
        [0, 1.25, 2.5, 3.75, 5].forEach(function (a) { for (var q = 1; q < 7; q++) rect(px + Math.cos(a) * q, py + Math.sin(a) * q, 2, 1, q < 4 ? C.leaf : C.grass3); });
        disc(px, py, 1, C.brown);
      }, false);
    });
    var cloudShape = function (k) {
      return function (x, y) {
        var n = 0;
        for (var i = 0; i < 5; i++) { var cx = 8 + i * 8 + hash(i, k) * 4, cy = 13 - Math.sin(i / 4 * Math.PI) * 4, r = 6 + Math.sin(i / 4 * Math.PI) * 4; n = Math.max(n, 1 - Math.hypot(x - cx, (y - cy) * 1.2) / r); }
        return n;
      };
    };
    A.clouds = [0, 1].map(function (k) {
      var f = cloudShape(k);
      return {
        lit: pixels(48, 22, function (x, y) { var n = f(x, y); if (n <= 0) return null; var lit = -(x - 24) / 48 - (y - 11) / 22; return n < 0.15 ? C.sky2 : lit > 0.2 ? C.white : lit > -0.2 ? "#eaf2ff" : C.sky2; }),
        dark: pixels(48, 22, function (x, y) { return f(x, y) > 0 ? C.ink : null; })
      };
    });
    A.ship = sprite([".......G.......", "......gGg......", "......rrr......", ".....rwrrR.....", ".....rwrrR.....", "....rrwrrrR....", "...yrrwrrrRy...", "..yYrrrrrrRYy..", ".yYYrrrrrrRYYy.", "yYYOrrrrrrROYYy", "OOO.rrRRrrR.OOO", ".....rRRRR.....", "......RRR......"]);
    A.donut = paint(11, 11, function () {
      disc(5, 5, 5, C.tan); disc(5, 5, 4, C.wood2); ellipse(5, 4, 4, 3, C.pink); rect(2, 2, 2, 1, "#ffc0d8");
      X().clearRect(4, 4, 3, 3);
      dot(2, 4, C.yellow); dot(7, 2, C.sky); dot(8, 5, C.white); dot(4, 2, C.lime); dot(6, 7, C.wood);
    });
    A.sushi = sprite(["..oowmmooo..", ".oowommooow.", "oowoommoowoo", "wwwwwmmwwwww", "wawwwmmwwaww", "wwwwwmmwwwaw", "awwwwmmwwwwa", ".wwawmmwaww."]);
    A.cup = paint(15, 12, function () {
      rect(1, 1, 11, 8, C.white); rect(2, 9, 9, 1, C.white); rect(3, 10, 7, 1, C.silver);
      rect(2, 1, 9, 1, C.bark); rect(2, 2, 9, 1, C.brown);
      rect(1, 4, 11, 2, C.pink); rect(1, 6, 11, 1, C.rose);
      rect(9, 3, 2, 6, C.silver); rect(2, 3, 1, 3, "#ffffff");
      rect(12, 3, 2, 1, C.white); rect(13, 4, 1, 3, C.white); rect(12, 7, 2, 1, C.white);
      rect(0, 10, 13, 2, C.silver); rect(0, 10, 13, 1, C.white);
    });
    A.jelly = [0, 1].map(function (k) {
      return paint(16, 13, function () {
        ellipse(8, 7, 7 + k, 5 - k, C.green); ellipse(7, 6, 6 + k, 4 - k, C.lime); rect(1 - k, 9, 14 + k * 2, 3, C.green); rect(1 - k, 11, 14 + k * 2, 1, C.leaf);
        rect(4, 4, 2, 2, C.white); dot(6, 3, C.white); dot(6, 7, C.ink); dot(10, 7, C.ink); rect(7, 9, 3, 1, C.leaf);
      });
    });
    A.jelly2 = paint(8, 7, function () { ellipse(4, 3, 4, 3, C.green); ellipse(3, 3, 3, 2, C.lime); dot(2, 2, C.white); dot(3, 4, C.ink); dot(5, 4, C.ink); });
    A.teapot = paint(66, 46, function () {
      var x, y;
      for (var i = 0; i < 12; i++) rect(52 + i, 26 - i * 1.1, 4, 4, i < 8 ? C.silver : C.white);
      rect(61, 12, 4, 3, C.grey);
      for (var a = 0; a < 22; a++) { var an = Math.PI * 0.5 + a / 21 * Math.PI; rect(10 + Math.cos(an) * 8, 26 + Math.sin(an) * 9, 3, 3, a < 11 ? C.white : C.silver); }
      for (y = 10; y <= 42; y++) for (x = 8; x <= 56; x++) {
        var dx = (x - 32) / 24, dy = (y - 26) / 16;
        if (dx * dx + dy * dy > 1) continue;
        var lit = dx * 0.8 + dy * 0.6, col = lit < -0.45 ? "#ffffff" : lit < 0.25 ? C.white : lit < 0.6 ? C.silver : C.grey;
        if (y >= 22 && y <= 29) {
          col = lit < 0.4 ? C.sea : C.deep;
          if ((y === 25 || y === 26) && (x + (y === 25 ? 0 : 2)) % 5 === 0) col = C.foam;
          if (y === 22 || y === 29) col = C.navy;
        }
        dot(x, y, col);
      }
      ellipse(32, 10, 13, 4, C.silver); ellipse(31, 9, 12, 3, C.white); rect(24, 8, 6, 1, "#ffffff");
      disc(32, 4, 3, C.red); disc(31, 3, 1, "#ff7a6a"); rect(31, 6, 3, 2, C.wine);
      rect(20, 42, 24, 3, C.grey); rect(20, 42, 24, 1, C.silver);
    });
    A.side = pixels(80, H, function (x, y) { return (x + y) % 6 === 0 ? C.navy : bayer(x, y) < 0.2 ? "#1c2048" : C.night; });
    return A;
  });

  var stormGame = function () {
    var A = stormArt(), J = juice();
    var G = { score: 0, over: false, won: false };
    var FX = 80, FW = 160, FR = FX + FW, BOSS_AT = 5000;
    var glows = [], ft = 0, bolt = null, boltT = 0, boltCool = 240;
    var rain = []; for (var ri = 0; ri < 46; ri++) rain.push({ x: FX + Math.random() * (FW + 40), y: Math.random() * H, v: 4 + Math.random() * 2.5 });
    var glow = function (x, y, r, col, k, life) { glows.push({ x: x, y: y, r: r, col: col, k: k, life: life, max: life }); if (glows.length > 28) glows.shift(); };
    // A jagged bolt from the top of the sky to somewhere on the sea.
    var strike = function () {
      var x = rnd(FX + 20, FR - 20), y = 0, pts = [[x, 0]];
      while (y < 150) { y += rnd(10, 22); x = clamp(x + rnd(-16, 16), FX + 4, FR - 4); pts.push([x, y]); }
      bolt = pts; boltT = 14; boltCool = Math.max(150, 420 - heat * 40) + rnd(0, 240);
      if (!calm()) J.flash(C.white, 6, 0.28);
      sfx("thunder", rnd(0.8, 1.1));
    };
    var P = { x: 160, y: 150, lives: 3, pow: 1, chip: 0, lv: 0, cool: 0, sc: 0, inv: 90, dead: 0, bank: 0 };
    var t = 0, shots = [], foes = [], bad = [], items = [], parts = [], boss = null, heat = 1, recent = [], kills = 0, nextWave = 60, warn = 0, endT = 0, laser = false, orbs = 0;
    var isles = [0, 1, 2].map(function (i) { return { x: FX + 20 + i * 55, y: i * 70 - 60, k: i }; });
    var clouds = [0, 1, 2].map(function (i) { return { x: FX + i * 55 - 10, y: i * 70 - 20, k: i % 2 }; });
    var waves = ["swoop", "dive", "cup", "swoop", "jelly", "dive"];

    var spawn = function () {
      var kind = pick(heat > 3 ? waves.concat(["jelly", "dive"]) : waves), i, x;
      if (kind === "swoop") { var cx = rnd(FX + 40, FR - 40); for (i = 0; i < 5; i++) foes.push({ k: "don", x: cx, y: -10 - i * 14, cx: cx, ph: i * 0.5, hp: 1, w: 9, h: 9, amp: rnd(25, 40) }); }
      if (kind === "dive") for (i = 0; i < 2 + (heat > 4 ? 1 : 0); i++) foes.push({ k: "sushi", x: rnd(FX + 10, FR - 20), y: -10 - i * 18, hp: 2, w: 10, h: 6, st: 0, wait: 30 + i * 10 });
      if (kind === "cup") { x = rnd(FX + 14, FR - 24); foes.push({ k: "cup", x: x, y: -14, hp: 5, w: 12, h: 10, cool: 50 }); }
      if (kind === "jelly") foes.push({ k: "jel", x: rnd(FX + 20, FR - 30), y: -14, hp: 8, w: 14, h: 12, ph: 0 });
    };
    var hurt = function () {
      if (P.inv || P.dead || endT) return;
      P.lives--; P.pow = Math.max(1, P.pow - 1); heat = Math.max(1, heat - 3);
      burst(parts, P.x, P.y, 24, [C.red, C.orange, C.yellow, C.white], 2);
      glow(P.x, P.y, 80, fireCol, 1.4, 20);
      J.freeze(8); J.shake(14, 2); J.flash(C.red, 10, 0.3);
      sfx("boom");
      if (P.lives <= 0) { P.dead = 999; endT = 90; return; }
      P.dead = 50;
    };
    var killFoe = function (f) {
      f.dead = true; kills++; recent.push(t);
      var pts = { don: 100, sushi: 150, cup: 300, jel: 400, jel2: 80 }[f.k] || 100;
      G.score += pts;
      var cx = f.x + f.w / 2, cy = f.y + f.h / 2, cols = f.k === "don" ? [C.pink, C.wood2, C.white] : f.k === "sushi" ? [C.orange, C.white, C.moss] : f.k === "cup" ? [C.white, C.pink, C.silver] : [C.lime, C.green, C.white];
      burst(parts, cx, cy, 12, cols);
      // Bits tumble down toward the sea, seen from above: a slow drift, no bounce.
      J.debris(cx, cy, 6, cols, { sp: 1.2, up: 0.5, g: 0.06, life: 40 });
      glow(cx, cy, f.k === "cup" || f.k === "jel" ? 56 : 36, f.k === "jel" ? greenL : gold, 1.1, 10);
      J.pop(cx, f.y, "+" + pts, f.k === "cup" || f.k === "jel" ? C.yellow : C.white, f.k === "cup" || f.k === "jel");
      if (f.k === "cup" || f.k === "jel") { J.freeze(3); J.kick(0, -1); }
      sfx("pop", 0.9 + Math.min(recent.length, 12) * 0.04);
      if (f.k === "jel") [-1, 1].forEach(function (d) { foes.push({ k: "jel2", x: f.x + 3, y: f.y, vx: d * 0.9, hp: 2, w: 7, h: 6, ph: 0 }); });
      if (kills % 9 === 0) items.push({ x: f.x, y: f.y, kind: P.pow < 3 && kills % 18 === 9 ? "P" : String(1 + ((Math.random() * 3) | 0)) });
    };
    var damage = function (f, n) {
      f.hp -= n; f.flash = 3;
      if (f.hp <= 0 && !f.dead) killFoe(f);
    };

    G.update = function () {
      ft++;
      glows.forEach(function (g) { g.life--; });
      glows = glows.filter(function (g) { return g.life > 0; });
      rain.forEach(function (r) { r.y += r.v; r.x -= r.v * 0.25; if (r.y > H) { r.y = -6; r.x = FX + Math.random() * (FW + 40); } });
      if (boltT) boltT--;
      if (J.step()) return;
      t++;
      if (--boltCool <= 0) strike();
      if (endT) { endT--; stepParts(parts); if (!endT) G.over = true; return; }
      recent = recent.filter(function (k) { return t - k < 300; });
      heat = clamp(Math.max(heat - 0.002, 1 + Math.floor(recent.length / 4)), 1, 8);
      isles.forEach(function (s) { s.y += 0.5; if (s.y > H + 30) { s.y = -50; s.x = rnd(FX - 6, FR - 30); s.k = (Math.random() * 3) | 0; } });
      clouds.forEach(function (c) { c.y += 1.3; if (c.y > H + 20) { c.y = -40; c.x = rnd(FX - 20, FR - 30); } });
      laser = false; orbs = 0;
      if (P.dead) { P.dead--; if (!P.dead) { P.x = 160; P.y = 150; P.inv = 120; } }
      else {
        if (P.inv) P.inv--;
        var dx = (held.right ? 1 : 0) - (held.left ? 1 : 0), dy = (held.down ? 1 : 0) - (held.up ? 1 : 0), sp = dx && dy ? 1.35 : 1.9;
        P.bank = dx;
        P.x = clamp(P.x + dx * sp, FX + 7, FR - 7); P.y = clamp(P.y + dy * sp, 10, H - 8);
        if (--P.cool <= 0) {
          P.cool = 7;
          if (P.pow === 1) shots.push({ x: P.x, y: P.y - 7, vx: 0, vy: -5 });
          if (P.pow >= 2) { shots.push({ x: P.x - 3, y: P.y - 6, vx: 0, vy: -5 }); shots.push({ x: P.x + 3, y: P.y - 6, vx: 0, vy: -5 }); }
          if (P.pow === 3) { shots.push({ x: P.x, y: P.y - 7, vx: -0.8, vy: -4.8 }); shots.push({ x: P.x, y: P.y - 7, vx: 0.8, vy: -4.8 }); }
          if (t % 14 === 0) sfx("shoot");
        }
        if (held.b && P.chip) {
          if (P.chip === 1 && --P.sc <= 0) {
            P.sc = 18; var n = 3 + P.lv * 2;
            for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.22; shots.push({ x: P.x, y: P.y - 4, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, f: true }); }
            sfx("shoot");
          }
          if (P.chip === 2) laser = true;
          if (P.chip === 3) orbs = 1 + P.lv;
        }
      }
      if (!boss && t < BOSS_AT && t >= nextWave) { spawn(); nextWave = t + Math.max(34, 110 - heat * 10); }
      if (!boss && t >= BOSS_AT && !foes.length) { boss = { x: 160, y: -40, w: 56, h: 34, hp: 140, vx: 0.6, cool: 80, ring: 160 }; warn = 110; sfx("boom"); }
      foes.forEach(function (f) {
        if (f.flash) f.flash--;
        if (f.k === "don") { f.y += 1.1; f.x = f.cx + Math.sin(f.y * 0.045 + f.ph) * f.amp - 4; }
        else if (f.k === "sushi") {
          if (f.st === 0) { f.y += 1.4; if (f.y > 24) f.st = 1; }
          else if (f.st === 1) { if (--f.wait <= 0) { var a = Math.atan2(P.y - f.y, P.x - f.x - 5); f.vx = Math.cos(a) * 2.6; f.vy = Math.sin(a) * 2.6; f.st = 2; } }
          else { f.x += f.vx; f.y += f.vy; }
        } else if (f.k === "cup") {
          f.y += 0.5;
          if (f.y > 0 && f.y < 120 && !P.dead && --f.cool <= 0) {
            f.cool = Math.max(40, 80 - heat * 5);
            var a2 = Math.atan2(P.y - f.y, P.x - f.x - 6);
            bad.push({ x: f.x + 6, y: f.y + 4, vx: Math.cos(a2) * 1.6, vy: Math.sin(a2) * 1.6 });
          }
        } else if (f.k === "jel") { f.ph++; f.y += 0.55; f.x += Math.sin(f.ph * 0.05) * 0.6; }
        else if (f.k === "jel2") { f.ph++; f.y += 1; f.x += f.vx; }
        if (f.y > H + 16 || f.x < FX - 30 || f.x > FR + 30) f.dead = true;
      });
      if (boss && !boss.dead) {
        if (boss.dying) {
          boss.dying--;
          if (boss.dying % 6 === 0) {
            var ex = boss.x - 28 + rnd(0, 56), ey = boss.y + rnd(0, 34);
            burst(parts, ex, ey, 16, [C.yellow, C.orange, C.white], 2.2);
            J.debris(ex, ey, 5, [C.white, C.silver, C.sea], { sp: 1.6, up: 0.6, g: 0.06, life: 50 });
            glow(ex, ey, 70, fireCol, 1.4, 14);
            J.shake(8, 2);
            sfx("boom", 0.8 + Math.random() * 0.4);
          }
          if (!boss.dying) { boss.dead = true; G.won = true; G.score += 10000 + P.lives * 1000; endT = 80; J.freeze(24); J.flash(C.white, 24, 0.45); J.shake(20, 3); sfx("clear"); }
        } else {
          if (boss.flash) boss.flash--;
          if (boss.y < 22) boss.y += 0.5;
          else {
            boss.x += boss.vx; if (boss.x < FX + 32 || boss.x > FR - 32) boss.vx *= -1;
            var angry = boss.hp < 70;
            if (--boss.cool <= 0) {
              boss.cool = angry ? 34 : 50;
              var a3 = Math.atan2(P.y - (boss.y + 24), P.x - (boss.x + 30));
              for (var k = -1; k <= 1; k++) bad.push({ x: boss.x + 30, y: boss.y + 10, vx: Math.cos(a3 + k * 0.18) * 1.8, vy: Math.sin(a3 + k * 0.18) * 1.8 });
              sfx("shoot");
            }
            if (--boss.ring <= 0) {
              boss.ring = angry ? 110 : 160;
              for (var r = 0; r < 12; r++) { var a4 = r / 12 * Math.PI * 2 + t * 0.1; bad.push({ x: boss.x, y: boss.y + 4, vx: Math.cos(a4) * 1.3, vy: Math.sin(a4) * 1.3 }); }
              glow(boss.x, boss.y + 4, 70, pinkL, 1.2, 12);
              J.shake(8, 1);
              sfx("boom");
            }
          }
        }
      }
      if (warn) warn--;
      var bossBox = boss && !boss.dead && !boss.dying && boss.y >= 0 ? { x: boss.x - 28, y: boss.y, w: 56, h: 34 } : null;
      shots.forEach(function (s) {
        s.x += s.vx; s.y += s.vy;
        if (s.y < -6 || s.x < FX - 4 || s.x > FR + 4) s.dead = true;
        var sb = { x: s.x - 1, y: s.y - 2, w: 3, h: 4 };
        for (var i = 0; i < foes.length && !s.dead; i++) if (!foes[i].dead && hits(sb, foes[i])) { s.dead = true; damage(foes[i], 1); }
        if (!s.dead && bossBox && hits(sb, bossBox)) {
          s.dead = true; boss.hp--; boss.flash = 3; G.score += 10;
          if (t % 4 === 0) J.debris(s.x, s.y, 1, [C.white, C.silver], { sp: 1, up: 0.4, g: 0.05, life: 30 });
          if (boss.hp <= 0) { boss.dying = 130; J.freeze(18); J.flash(C.white, 14, 0.4); say("The Teapot is going down!"); }
        }
      });
      if (laser) {
        var lb = { x: P.x - 1 - P.lv, y: 0, w: 3 + P.lv * 2, h: P.y - 6 };
        foes.forEach(function (f) { if (!f.dead && hits(lb, f)) damage(f, 0.2 + P.lv * 0.06); });
        if (bossBox && hits(lb, bossBox)) { boss.hp -= 0.12 + P.lv * 0.04; boss.flash = 2; if (boss.hp <= 0) { boss.dying = 130; } }
        if (t % 6 === 0) sfx("blip");
      }
      if (orbs) {
        for (var o = 0; o < orbs + 1; o++) {
          var oa = t * 0.12 + o / (orbs + 1) * Math.PI * 2, ob = { x: P.x + Math.cos(oa) * 14 - 3, y: P.y + Math.sin(oa) * 14 - 3, w: 6, h: 6 };
          foes.forEach(function (f) { if (!f.dead && hits(ob, f)) damage(f, 0.5); });
          bad.forEach(function (b) { if (hits(ob, { x: b.x - 1, y: b.y - 1, w: 3, h: 3 })) b.dead = true; });
        }
      }
      shots = shots.filter(function (s) { return !s.dead; });
      foes = foes.filter(function (f) { return !f.dead; });
      var me = { x: P.x - 1, y: P.y - 1, w: 3, h: 3 };
      bad.forEach(function (b) {
        b.x += b.vx; b.y += b.vy;
        if (b.y > H + 4 || b.y < -6 || b.x < FX - 4 || b.x > FR + 4) b.dead = true;
        if (!P.dead && !P.inv && hits({ x: b.x - 1, y: b.y - 1, w: 2, h: 2 }, me)) { b.dead = true; hurt(); }
      });
      bad = bad.filter(function (b) { return !b.dead; });
      if (!P.dead && !P.inv) foes.forEach(function (f) { if (hits(me, f)) { hurt(); damage(f, 99); } });
      if (!P.dead && !P.inv && bossBox && hits(me, bossBox)) hurt();
      items.forEach(function (it) {
        it.y += 0.7;
        if (it.y > H) it.dead = true;
        if (!P.dead && hits({ x: P.x - 5, y: P.y - 6, w: 10, h: 12 }, { x: it.x, y: it.y, w: 9, h: 9 })) {
          it.dead = true; G.score += 200; sfx("power");
          if (it.kind === "P") { P.pow = Math.min(3, P.pow + 1); toast("Shot up!"); }
          else { var n2 = +it.kind; if (P.chip === n2) P.lv = Math.min(3, P.lv + 1); else { P.chip = n2; P.lv = 1; } toast(["", "Fan", "Laser", "Garlic"][n2] + " lv " + P.lv + ": hold X"); }
        }
      });
      items = items.filter(function (i) { return !i.dead; });
      stepParts(parts);
    };

    G.draw = function () {
      X().save();
      X().beginPath(); X().rect(FX, 0, FW, H); X().clip();
      var sy = Math.round((t * 0.5) % 240);
      img(A.sea, FX, sy - 240); img(A.sea, FX, sy);
      for (var i = 0; i < 40; i++) {
        var wy = (hash(i, 1) * (H + 20) + t * 0.5) % (H + 20) - 10, wx = FX + hash(i, 2) * (FW - 8), ph = ((t >> 4) + i) % 4;
        if (ph === 3) continue;
        rect(wx, wy, 3 + ph * 2, 1, ph === 0 ? C.shallow : C.foam); dot(wx + 1 + ph, wy - 1, C.foam);
      }
      var o = J.offset();
      J.begin();
      isles.forEach(function (s) { img(A.isles[s.k], s.x, s.y); });
      clouds.forEach(function (c) { alpha(0.18); img(A.clouds[c.k].dark, c.x + 14, c.y + 26); alpha(1); });
      foes.forEach(function (f) {
        var fx = Math.round(f.x), fy = Math.round(f.y);
        shadow(fx + f.w / 2 + 6, fy + f.h + 10, f.w / 2, 2, 0.18);
        if (f.k === "don") put(A.donut, fx - 1, fy - 1);
        else if (f.k === "sushi") put(A.sushi, fx - 1, fy - 1, f.vx > 0);
        else if (f.k === "cup") put(A.cup, fx - 1, fy - 1);
        else if (f.k === "jel") put(A.jelly[(f.ph >> 4) % 2], fx - 1, fy - 1);
        else put(A.jelly2, fx, fy);
        if (f.flash) { alpha(0.75); rect(fx, fy, f.w, f.h, C.white); alpha(1); }
      });
      if (boss && !boss.dead) {
        var bx = Math.round(boss.x) - 33, by = Math.round(boss.y) - 9, fl = boss.flash || (boss.dying && (t >> 2) % 2);
        shadow(boss.x + 10, boss.y + 52, 24, 4, 0.2);
        put(A.teapot, bx, by);
        var eye = boss.cool < 12 ? C.white : C.red;
        [[24, 17], [38, 17]].forEach(function (e) { rect(bx + e[0], by + e[1], 5, 3, C.ink); rect(bx + e[0] + 1, by + e[1] + 1, 3, 1, eye); });
        rect(bx + 22, by + 14, 7, 1, C.ink); rect(bx + 37, by + 14, 7, 1, C.ink);
        if (boss.cool < 12) { alpha(0.6); disc(bx + 64, by + 12, 3, C.white); alpha(1); }
        if (fl) { alpha(0.6); ellipse(bx + 33, by + 27, 24, 16, C.white); alpha(1); }
      }
      items.forEach(function (it) {
        var flash = (t >> 3) % 2, ix = Math.round(it.x), iy = Math.round(it.y);
        rect(ix - 1, iy, 11, 9, C.ink); rect(ix, iy - 1, 9, 11, C.ink);
        rect(ix, iy, 9, 9, it.kind === "P" ? C.red : C.navy2); rect(ix + 1, iy + 1, 7, 7, flash ? C.yellow : C.orange); dot(ix + 1, iy + 1, C.white);
        text(it.kind, ix + 3, iy + 2, C.ink, { font: "small" });
      });
      if (laser) {
        var lw = 3 + P.lv * 2, lx = P.x - Math.floor(lw / 2);
        alpha(0.5); rect(lx - 2, 0, lw + 4, P.y - 6, C.sky); alpha(1);
        rect(lx, 0, lw, P.y - 6, (t >> 1) % 2 ? C.white : C.foam);
        disc(P.x, P.y - 7, 3, C.white);
      }
      if (!P.dead && !(P.inv && (t >> 2) % 2)) {
        shadow(P.x + 8, P.y + 14, 6, 2, 0.2);
        var fl2 = (t >> 1) % 2;
        rect(P.x - 2, P.y + 6, 2, 2 + fl2 * 2, C.orange); rect(P.x + 1, P.y + 6, 2, 2 + (1 - fl2) * 2, C.orange);
        dot(P.x - 1, P.y + 6, C.yellow); dot(P.x + 1, P.y + 6, C.yellow);
        put(A.ship, P.x - 7 + P.bank, P.y - 6);
        for (var o = 0; o < orbs + (orbs ? 1 : 0); o++) {
          var oa = t * 0.12 + o / (orbs + 1) * Math.PI * 2, ox = P.x + Math.cos(oa) * 14, oy = P.y + Math.sin(oa) * 14;
          disc(ox, oy, 4, C.ink); disc(ox, oy, 3, C.cream); disc(ox - 1, oy - 1, 1, C.white); rect(ox, oy - 4, 1, 2, C.lime);
        }
      }
      J.drawBits();
      clouds.forEach(function (c) { alpha(0.85); img(A.clouds[c.k].lit, c.x, c.y); alpha(1); });
      J.end();
      // A storm-dark sea, lit by the ship's engines, every shot and every blast, and now and then
      // by lightning that turns the whole field white.
      var lit = boltT > 10 || (boltT > 4 && boltT < 7) ? 1 : 0;
      if (lit) light.begin(1.25, 1.25, 1.4, o[0], o[1]); else light.begin(0.62, 0.66, 0.86, o[0], o[1]);
      if (!P.dead) light.add(P.x, P.y + 8, 30, fireCol, 0.9 + ((ft >> 1) % 2) * 0.15);
      shots.slice(0, 16).forEach(function (s) { light.add(s.x, s.y, 12, s.f ? warm : redL, 0.55); });
      bad.forEach(function (b) { light.add(b.x, b.y, 14, pinkL, 0.75); });
      if (laser) for (var ly = P.y - 10; ly > -10; ly -= 16) light.add(P.x, ly, 28 + P.lv * 4, cool, 0.9);
      if (orbs) for (var oo = 0; oo < orbs + 1; oo++) { var oa2 = t * 0.12 + oo / (orbs + 1) * Math.PI * 2; light.add(P.x + Math.cos(oa2) * 14, P.y + Math.sin(oa2) * 14, 16, gold, 0.6); }
      items.forEach(function (it) { light.add(it.x + 4, it.y + 4, 22, gold, 0.8); });
      if (boss && !boss.dead) light.add(boss.x, boss.y + 9, 40, redL, boss.cool < 12 ? 1 : 0.45);
      glows.forEach(function (g) { light.add(g.x, g.y, g.r, g.col, g.k * g.life / g.max); });
      light.render(0.6);
      J.begin();
      // Rain, slanting with the wind.
      alpha(0.4);
      rain.forEach(function (r) { rect(r.x, r.y, 1, 3, C.foam); dot(r.x - 1, r.y + 3, C.foam); });
      alpha(1);
      if (bolt && boltT && (boltT > 9 || (boltT > 3 && boltT < 7))) {
        for (var bi = 1; bi < bolt.length; bi++) {
          var a0 = bolt[bi - 1], a1 = bolt[bi], steps = Math.ceil(Math.abs(a1[1] - a0[1]));
          for (var st = 0; st <= steps; st++) { var bx3 = a0[0] + (a1[0] - a0[0]) * st / steps, by3 = a0[1] + (a1[1] - a0[1]) * st / steps; rect(bx3 - 1, by3, 3, 1, C.sky); dot(bx3, by3, C.white); }
        }
      }
      shots.forEach(function (s) {
        var sx = Math.round(s.x), sy2 = Math.round(s.y);
        if (s.f) { disc(sx, sy2, 2, C.ink); dot(sx, sy2, C.orange); dot(sx - 1, sy2, C.amber); }
        else { rect(sx - 2, sy2 - 3, 4, 6, C.ink); rect(sx - 1, sy2 - 2, 2, 4, C.red); rect(sx - 1, sy2 - 2, 2, 1, C.yellow); }
      });
      bad.forEach(function (b) { var bx2 = Math.round(b.x), by2 = Math.round(b.y); disc(bx2, by2, 2, C.ink); rect(bx2 - 1, by2 - 1, 2, 2, (t >> 2) % 2 ? C.pink : C.white); });
      drawParts(parts);
      J.drawPops();
      J.end();
      if (warn && (warn >> 3) % 2) drawLogo("Warning", W / 2, 66, [C.white, C.pink, C.red, C.wine], 3, C.ink);
      J.overlay();
      X().restore();
      // Side panels.
      img(A.side, 0, 0); img(A.side, FR, 0);
      rect(FX - 3, 0, 3, H, C.ink); rect(FX - 2, 0, 1, H, C.cream); rect(FR, 0, 3, H, C.ink); rect(FR + 1, 0, 1, H, C.cream);
      drawLogo("Spice", 40, 4, [C.white, C.yellow, C.amber, C.orange], 2, C.wine);
      drawLogo("Storm", 40, 24, [C.white, C.yellow, C.amber, C.orange], 2, C.wine);
      stat("score", G.score, 4, 48, 72);
      stat("storm lv", Math.floor(heat), 4, 78, 72, heat > 4 ? C.red : C.white);
      var left = Math.max(0, BOSS_AT - t);
      stat(boss ? "eye of storm" : "eye in", boss ? "teapot!" : Math.ceil(left / 60), 4, 108, 72, boss ? C.red : C.aqua);
      if (boss && !boss.dead) { rect(8, 140, 64, 6, C.ink); rect(9, 141, 62 * Math.max(0, boss.hp) / 140, 4, C.red); rect(9, 141, 62 * Math.max(0, boss.hp) / 140, 1, "#ff7a6a"); }
      panel(FR + 4, 4, 72, 30);
      text("lives", FR + 40, 9, C.silver, { font: "small", align: "c" });
      for (var l = 0; l < P.lives; l++) X().drawImage(A.ship, FR + 13 + l * 18, 16, 15, 13);
      panel(FR + 4, 38, 72, 26);
      text("shot", FR + 40, 43, C.silver, { font: "small", align: "c" });
      for (var q = 0; q < 3; q++) { rect(FR + 15 + q * 17, 51, 15, 6, C.ink); rect(FR + 16 + q * 17, 52, 13, 4, q < P.pow ? C.red : C.slate); if (q < P.pow) rect(FR + 16 + q * 17, 52, 13, 1, "#ff7a6a"); }
      panel(FR + 4, 68, 72, 56);
      text("chip: hold x", FR + 40, 73, C.silver, { font: "small", align: "c" });
      if (P.chip) {
        text(String(P.chip), FR + 40, 82, C.yellow, { scale: 3, align: "c", shadow: C.wine });
        text(["", "fan", "laser", "garlic"][P.chip], FR + 40, 106, C.white, { align: "c" });
        for (q = 0; q < 3; q++) { rect(FR + 20 + q * 14, 116, 12, 4, q < P.lv ? C.yellow : C.slate); }
      } else text("none yet", FR + 40, 92, C.grey, { font: "small", align: "c" });
    };
    return G;
  };

  // ===================================================================================
  // 3. Brick Oven: brick breaker
  // ===================================================================================
  var BRICKS = { crust: ["#7a4a30", "#9c6a44", "#4a2a18"], tomato: [C.red, "#ff7a6a", C.wine], cheese: [C.orange, C.amber, "#b85a20"],
                 yolk: [C.yellow, "#fff0a0", C.gold], basil: [C.green, C.lime, C.leaf], mozz: [C.cream, C.white, C.sand2], dough: ["#f0c890", "#fbe2b8", "#c89a60"] };
  var ovenArt = once(function () {
    var A = {};
    A.bg = pixels(W, H, function (x, y) {
      var row = Math.floor(y / 6), off = (row % 2) * 8, bx = (x + off) % 16, by = y % 6, id = Math.floor((x + off) / 16);
      var dark = Math.min(1, Math.hypot(x - 160, (y - 170) * 1.4) / 240);
      if (bx === 15 || by === 5) return bayer(x, y) < dark ? "#241008" : "#3c1c14";
      var h = hash(id, row), base = h < 0.33 ? ["#a8503a", "#8c3a28", "#6a2a1c"] : h < 0.66 ? ["#b85c40", "#9a4630", "#74321f"] : ["#984632", "#7c3424", "#5a2418"];
      var col = by === 0 || bx === 0 ? base[0] : (bx === 14 || by === 4) ? base[2] : base[1];
      if (hash(x * 7, y * 3) < 0.05) col = base[2];
      if (bayer(x, y) < dark * 0.85) col = col === base[0] ? base[1] : base[2];
      return col;
    });
    A.inside = gradient(240, 162, ["#0a0404", "#100606", "#160806", "#200a06", "#2e0e08", "#44160a", "#5c200c"]);
    A.rim = paint(W, H, function () {
      var stone = function (x, y, w, h, k) { rect(x, y, w, h, C.ink); rect(x + 1, y + 1, w - 2, h - 2, k % 2 ? C.stone2 : C.stone); rect(x + 1, y + 1, w - 2, 1, C.stone3); rect(x + 1, y + h - 2, w - 2, 1, C.slate); if (hash(x, y) < 0.5) dot(x + 3, y + 4, C.stone3); };
      for (var y = 14, k = 0; y < H; y += 8, k++) { stone(30, y, 11, 9, k); stone(279, y, 11, 9, k + 1); }
    }, false);
    A.bricks = {};
    Object.keys(BRICKS).forEach(function (k) {
      var d = BRICKS[k];
      var one = function (cracked) {
        return paint(19, 7, function () {
          rect(0, 0, 19, 7, d[0]); rect(0, 0, 19, 1, d[1]); rect(0, 0, 1, 7, d[1]); rect(0, 6, 19, 1, d[2]); rect(18, 0, 1, 7, d[2]);
          for (var i = 0; i < 9; i++) dot(2 + hash(i, k.length) * 15, 1 + hash(k.length, i) * 5, i % 2 ? d[2] : d[1]);
          if (k === "crust") for (i = 0; i < 4; i++) dot(3 + i * 4, 2 + (i % 2) * 2, C.cream);
          if (k === "basil") { rect(5, 2, 4, 2, C.leaf); dot(6, 2, C.lime); rect(12, 3, 3, 2, C.leaf); }
          if (k === "tomato") { disc(6, 3, 1, "#ff9a8a"); disc(13, 3, 1, "#ff9a8a"); }
          if (k === "cheese") { dot(5, 3, "#b85a20"); dot(11, 2, "#b85a20"); dot(14, 4, "#b85a20"); }
          if (cracked) [[6, 1], [7, 2], [8, 2], [9, 3], [10, 4], [10, 5], [11, 3], [12, 3], [13, 2]].forEach(function (p) { dot(p[0], p[1], C.ink); });
        }, false);
      };
      A.bricks[k] = [one(false), one(true)];
    });
    A.ball = paint(7, 7, function () { disc(3, 3, 3, C.brown); disc(2, 2, 2, C.wood); dot(2, 1, C.wood2); dot(1, 2, C.wood2); dot(4, 4, C.bark); dot(5, 2, C.bark); dot(1, 4, C.bark); });
    A.life = paint(5, 5, function () { disc(2, 2, 2, C.brown); dot(1, 1, C.wood2); });
    return A;
  });

  var ovenGame = function () {
    var A = ovenArt(), J = juice();
    var G = { score: 0, over: false, won: false };
    var L = 40, R = 280, TOP = 18, PY = 166;
    var pad = { x: 160, v: 0, w: 34, long: 0, dip: 0 }, lives = 3, balls = [], drops = [], parts = [], speed = 2.2, t = 0, endT = 0, stuck = true, stuckT = 0, slow = 0;
    var bricks = [], glows = [], splats = [], ft = 0, combo = 0, bestCombo = 0, fireBoost = 0, lastSizzle = 0, cleared = false;
    [["crust", 2], ["tomato", 1], ["cheese", 1], ["yolk", 1], ["basil", 1], ["mozz", 1], ["dough", 1]].forEach(function (r, ry) {
      for (var cx = 0; cx < 12; cx++) {
        if (ry === 0 && (cx === 0 || cx === 11)) continue;
        bricks.push({ x: L + cx * 20, y: 30 + ry * 8, w: 19, h: 7, kind: r[0], col: BRICKS[r[0]][0], hp: r[1], max: r[1], ry: ry, bake: 0, wob: 0 });
      }
    });
    var newBall = function () { balls = [{ x: pad.x, y: PY - 3, vx: 0, vy: 0, r: 2, sq: 0, ax: "y", sauce: null, trail: [] }]; stuck = true; stuckT = 0; };
    newBall();
    var glow = function (x, y, r, col, k, life) { glows.push({ x: x, y: y, r: r, col: col, k: k, life: life, max: life }); if (glows.length > 24) glows.shift(); };
    var launch = function () {
      stuck = false;
      var a = rnd(-0.5, 0.5);
      balls[0].vx = Math.sin(a) * speed; balls[0].vy = -Math.cos(a) * speed;
      balls[0].sq = 5; balls[0].ax = "y";
      J.kick(0, 1);
      K.puff(parts, pad.x, PY - 2, 4, C.silver);
      sfx("bounce", 1.2);
    };
    var setSpeed = function (b, s) { var m = Math.hypot(b.vx, b.vy) || 1; b.vx = b.vx / m * s; b.vy = b.vy / m * s; };
    // A crumb or a cinder landing in the fire: a spark, a flash of light, a hiss.
    var ember = function (x) {
      parts.push({ x: x, y: H - 9, vx: rnd(-0.3, 0.3), vy: rnd(-1.5, -0.6), life: 12 + ((Math.random() * 12) | 0), col: pick([C.yellow, C.orange, C.white]) });
      glow(x, H - 8, 18, fireCol, 0.5, 8);
      fireBoost = Math.min(1, fireBoost + 0.04);
      if (t - lastSizzle > 9) { sfx("sizzle", rnd(0.8, 1.3)); lastSizzle = t; }
    };
    // Crumbs bounce off the spatula and the oven walls, and burn up in the fire.
    var crumb = function (b) {
      var half = pad.w / 2;
      if (b.vy > 0 && b.y >= PY - 1 && b.y <= PY + 3 && b.x >= pad.x - half && b.x <= pad.x + half) { b.y = PY - 1; b.vy = -Math.abs(b.vy) * 0.5 - 0.4; b.vx = b.vx * 0.6 + pad.v * 0.25 + rnd(-0.3, 0.3); }
      if (b.x < L + 1) { b.x = L + 1; b.vx = Math.abs(b.vx) * 0.5; }
      if (b.x > R - 2) { b.x = R - 2; b.vx = -Math.abs(b.vx) * 0.5; }
      if (b.y > H - 9) { ember(b.x); return true; }
      return false;
    };
    var wallHit = function (b, side) {
      b.sq = 4; b.ax = "x";
      if (b.sauce && b.sauce.n > 0) {
        b.sauce.n--;
        splats.push({ x: side < 0 ? L - 1 : R, y: Math.round(b.y), col: b.sauce.col, dark: b.sauce.dark, side: side, t: 0, seed: (Math.random() * 1000) | 0 });
        if (splats.length > 26) splats.shift();
        sfx("squish", 1.6);
      } else sfx("bounce", 0.85);
    };
    var smash = function (k, b) {
      var cx = k.x + k.w / 2, cy = k.y + k.h / 2, burnt = k.bake > 0.85;
      combo++; bestCombo = Math.max(bestCombo, combo);
      var pts = Math.round(k.max * 50 * (burnt ? 0.5 : 1) * (1 + (combo - 1) * 0.25));
      G.score += pts;
      var shade = BRICKS[k.kind];
      J.debris(cx, cy, 9, [shade[0], shade[1], shade[2], burnt ? C.ink : shade[0]], { sp: 1.2, up: 0.8, vx: b.vx * 0.25, fn: crumb, life: 400 });
      burst(parts, cx, cy, 5, [C.white, shade[1]]);
      glow(cx, cy, 44, [1, 0.78, 0.5], 0.9, 12);
      J.pop(cx, k.y, combo > 2 ? "+" + pts + " x" + combo : burnt ? "burnt +" + pts : "+" + pts, combo > 5 ? C.yellow : combo > 2 ? C.amber : burnt ? C.grey : C.cream, combo > 2);
      J.freeze(combo > 6 ? 4 : combo > 3 ? 3 : 2);
      if (combo > 2) J.kick(Math.sign(b.vx), Math.sign(b.vy));
      if (k.kind !== "crust" && k.kind !== "dough" && k.kind !== "mozz") b.sauce = { col: shade[0], dark: shade[2], n: 2 };
      speed = Math.min(3.8, speed + 0.03);
      if (Math.random() < 0.12) drops.push({ x: k.x + 4, y: k.y, kind: pick(["L", "M", "S", "L", "M"]), t: 0 });
      sfx("brick", 1 + Math.min(combo, 14) * 0.06);
      sfx("crunch", 0.9 + Math.random() * 0.3);
    };

    G.update = function () {
      // Light and fire keep moving through freeze frames, so a freeze reads as impact, not lag.
      glows.forEach(function (g) { g.life--; });
      glows = glows.filter(function (g) { return g.life > 0; });
      fireBoost *= 0.97;
      ft++;
      if (J.step()) return;
      t++;
      splats.forEach(function (s) { if (s.t < 90) s.t++; });
      // The oven bakes: lower rows sit nearer the fire and brown first. A burnt brick is worth half.
      bricks.forEach(function (k) {
        if (k.hp <= 0) return;
        if (k.wob) k.wob--;
        k.bake = Math.min(1, k.bake + (0.35 + k.ry * 0.12) / 5400);
        if (k.bake > 0.85 && Math.random() < 0.004) K.puff(parts, k.x + rnd(3, 16), k.y, 1, C.slate);
      });
      if (endT) { endT--; stepParts(parts); if (!endT) G.over = true; return; }
      if (pad.long) pad.long--;
      if (slow) slow--;
      var pw = pad.long ? 52 : 34;
      pad.w += (pw - pad.w) * 0.2;
      if (Math.abs(pw - pad.w) < 0.5) pad.w = pw;
      if (pad.dip) pad.dip--;
      // Keys ramp up to a whole 4px a frame in even steps, so the spatula glides at a
      // constant pace instead of lurching 3px, 4px, 3px.
      var dx = (held.right ? 1 : 0) - (held.left ? 1 : 0), x0 = pad.x;
      if (dx) { pad.v = clamp(pad.v + dx * 0.8, -4, 4); pad.x += pad.v; }
      else {
        pad.v = pad.v > 0 ? Math.max(0, pad.v - 1.6) : Math.min(0, pad.v + 1.6);
        pad.x += pad.v;
        if (pointer.on && pointer.x >= 0) {
          var gap = pointer.x - pad.x;
          pad.x = Math.abs(gap) < 0.5 ? Math.round(pointer.x) : pad.x + gap * 0.45;
        }
      }
      var px0 = pad.x;
      pad.x = clamp(pad.x, L + pad.w / 2, R - pad.w / 2);
      if (pad.x !== px0) pad.v = 0;
      pad.lean = pad.x - x0;
      if (stuck) {
        balls[0].x = Math.round(pad.x); balls[0].y = PY - 3; balls[0].trail = [];
        stuckT++;
        if (hit.a || hit.tap || stuckT > 240) launch();
      } else {
        var sp = slow ? Math.min(speed, 2.2) : speed;
        balls.forEach(function (b) {
          var steps = 3;
          setSpeed(b, sp);
          if (b.sq) b.sq--;
          // Where it was drawn the last two frames: a trail that sits on its real path.
          b.trail = [[Math.round(b.x), Math.round(b.y)]].concat((b.trail || []).slice(0, 1));
          for (var s = 0; s < steps && !b.dead; s++) {
            var px = b.x, py = b.y;
            b.x += b.vx / steps; b.y += b.vy / steps;
            if (b.x < L + 2) { b.x = L + 2; b.vx = Math.abs(b.vx); wallHit(b, -1); }
            if (b.x > R - 2) { b.x = R - 2; b.vx = -Math.abs(b.vx); wallHit(b, 1); }
            if (b.y < TOP + 2) { b.y = TOP + 2; b.vy = Math.abs(b.vy); b.sq = 4; b.ax = "y"; sfx("bounce", 0.8); }
            if (b.vy > 0 && py <= PY - 2 && b.y >= PY - 2 && Math.abs(b.x - pad.x) <= pad.w / 2 + 2) {
              var off = clamp((b.x - pad.x) / (pad.w / 2), -1, 1), a = off * 1.05;
              b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; b.y = PY - 2;
              b.sq = 5; b.ax = "y";
              pad.dip = 6;
              if (combo > 2) J.pop(pad.x, PY - 8, combo + " combo", C.aqua);
              combo = 0;
              burst(parts, b.x, PY - 1, 4, [C.white, C.silver]);
              glow(b.x, PY - 2, 26, white, 0.5, 6);
              sfx("bounce", 0.9 + Math.abs(off) * 0.45);
            }
            if (b.y > H + 4) { b.dead = true; break; }
            for (var i = 0; i < bricks.length; i++) {
              var k = bricks[i];
              if (k.hp <= 0) continue;
              if (b.x + 2 > k.x && b.x - 2 < k.x + k.w && b.y + 2 > k.y && b.y - 2 < k.y + k.h) {
                if (px + 2 <= k.x || px - 2 >= k.x + k.w) { b.vx = -b.vx; b.ax = "x"; } else { b.vy = -b.vy; b.ax = "y"; }
                b.x = px; b.y = py; b.sq = 4;
                // A burnt crust has gone brittle and breaks in one go.
                k.hp -= k.bake > 0.85 ? k.hp : 1;
                if (k.hp <= 0) smash(k, b);
                else { k.wob = 5; J.debris(k.x + k.w / 2, k.y + k.h, 3, [BRICKS[k.kind][2], C.cream], { sp: 0.8, up: 0.3, fn: crumb, life: 300 }); sfx("bounce", 0.7); J.freeze(1); }
                break;
              }
            }
          }
        });
        balls = balls.filter(function (b) { return !b.dead; });
        if (!balls.length) {
          // Into the fire: a roar of flame, a hard shake, a beat of stillness.
          lives--; combo = 0;
          fireBoost = 1;
          for (var e = 0; e < 18; e++) parts.push({ x: rnd(L + 10, R - 10), y: H - 6, vx: rnd(-0.5, 0.5), vy: rnd(-2.4, -0.8), life: 18 + ((Math.random() * 18) | 0), col: pick([C.yellow, C.orange, C.white, C.red]) });
          glow(160, H, 140, fireCol, 0.55, 30);
          J.shake(16, 3); J.freeze(8);
          sfx("hit"); sfx("sizzle", 0.6);
          if (lives <= 0) { endT = 70; G.won = false; return; }
          speed = Math.max(2.2, speed - 0.4); pad.long = 0; newBall();
        }
      }
      drops.forEach(function (d) {
        d.y += 1; d.t++;
        if (d.y > PY - 6 && d.y < PY + 3 && Math.abs(d.x + 5 - pad.x) < pad.w / 2 + 5) {
          d.dead = true; G.score += 100; sfx("power");
          var name = { L: "long spatula", S: "slow", M: "more meatballs" }[d.kind];
          J.pop(pad.x, PY - 10, name, C.lime, true);
          glow(pad.x, PY, 60, d.kind === "L" ? cool : d.kind === "M" ? redL : greenL, 1, 18);
          J.kick(0, 2);
          if (d.kind === "L") pad.long = 900;
          if (d.kind === "S") { slow = 600; balls.forEach(function (b) { setSpeed(b, 2); }); }
          if (d.kind === "M" && !stuck) { var b0 = balls[0]; [-0.6, 0.6].forEach(function (a) { balls.push({ x: b0.x, y: b0.y, vx: Math.sin(a) * speed, vy: -Math.cos(a) * speed, r: 2, sq: 0, ax: "y", trail: [] }); }); }
        }
        if (d.y > H) d.dead = true;
      });
      drops = drops.filter(function (d) { return !d.dead; });
      if (!cleared && !bricks.some(function (k) { return k.hp > 0; })) {
        // The last brick: a long held frame, a white flash, every crumb still falling.
        cleared = true; G.won = true; G.score += lives * 1000 + bestCombo * 100; endT = 90;
        J.freeze(26); J.flash(C.white, 22, 0.45); J.shake(10, 2);
        glow(160, 90, 260, gold, 1.4, 40);
        sfx("clear");
      }
      stepParts(parts);
    };

    var drawFire = function (back) {
      var boost = fireBoost * 16;
      for (var x = L + (back ? 0 : 2); x < R - 2; x += 4) {
        var n = Math.abs(Math.sin(x * 0.31 + ft * (back ? 0.09 : 0.15))) * 7 + Math.abs(Math.sin(x * 0.11 - ft * 0.07)) * 5 + Math.abs(Math.sin(x * 0.53 + ft * 0.23)) * 3;
        var fh = Math.round((back ? 10 : 4) + n + boost * Math.abs(Math.sin(x * 0.2 + ft * 0.3)));
        if (back) { rect(x, H - fh, 4, fh, "#6a1606"); rect(x + 1, H - fh - 2, 2, 2, "#6a1606"); continue; }
        rect(x + 1, H - fh - 2, 2, 2, C.red);
        rect(x, H - fh, 4, fh, C.red);
        rect(x + 1, H - Math.round(fh * 0.72), 2, Math.round(fh * 0.72), C.orange);
        rect(x + 1, H - Math.round(fh * 0.4), 2, Math.round(fh * 0.4), C.yellow);
        rect(x, H - 2, 4, 2, "#fff0a0");
      }
    };
    var drawSplat = function (s) {
      var x = s.side < 0 ? s.x - 6 : s.x + 1, y = s.y - 2, i;
      for (i = 0; i < 9; i++) {
        var hx = hash(s.seed, i), hy = hash(i, s.seed);
        dot(x + Math.round(hx * 6), y + Math.round(hy * 5), i % 3 ? s.col : s.dark);
      }
      rect(x + 2, y + 1, 3, 3, s.col);
      // The drip runs down the stone and stops.
      var dl = Math.round(Math.min(1, s.t / 90) * (3 + hash(s.seed, 9) * 6));
      if (dl) { rect(x + 3, y + 4, 1, dl, s.col); dot(x + 3, y + 4 + dl, s.dark); }
    };
    var drawBrick = function (k) {
      var y = k.y + (k.wob > 2 ? 1 : 0);
      img(A.bricks[k.kind][k.max === 2 && k.hp === 1 ? 1 : 0], k.x, y);
      if (k.bake > 0.25) {
        alpha(Math.min(0.55, (k.bake - 0.25) * 0.8)); rect(k.x, y, k.w, k.h, "#3a1406"); alpha(1);
        if (k.bake > 0.6) for (var i = 0; i < 4; i++) if (hash(k.x + i, k.y) < (k.bake - 0.6) * 2.2) dot(k.x + 2 + hash(i, k.x) * 15, y + 1 + hash(k.y, i) * 5, k.bake > 0.85 ? C.ink : C.bark2);
        if (k.bake > 0.85) rect(k.x, y + k.h - 1, k.w, 1, C.ink);
      }
    };
    var drawBall = function (b, cx) {
      var bx = stuck ? cx : Math.round(b.x), by = Math.round(b.y), w = 7, h = 7;
      if (b.sq) { if (b.ax === "y") { w = 9; h = 5; } else { w = 5; h = 9; } }
      else if (!stuck) { if (Math.abs(b.vy) > Math.abs(b.vx) * 1.6) { w = 6; h = 8; } else if (Math.abs(b.vx) > Math.abs(b.vy) * 1.6) { w = 8; h = 6; } }
      X().drawImage(A.ball, bx - (w >> 1), by - (h >> 1), w, h);
    };

    G.draw = function () {
      var o = J.offset();
      J.begin();
      img(A.bg, 0, 0);
      img(A.inside, L, TOP);
      drawFire(true);
      drawFire(false);
      J.end();
      // Heat haze over the fire and the dark behind it, under everything that moves.
      haze(L + 2, 128, R - L - 4, H - 128, ft, 1);
      J.begin();
      bricks.forEach(function (k) { if (k.hp > 0) drawBrick(k); });
      img(A.rim, 0, 0);
      splats.forEach(drawSplat);
      drops.forEach(function (d) {
        var dx = Math.round(d.x), dy = Math.round(d.y), col = d.kind === "L" ? C.sky : d.kind === "M" ? C.red : C.green, wob = (d.t >> 3) % 2;
        rect(dx - 1, dy - 1, 13, 9, C.ink); rect(dx, dy, 11, 7, col); rect(dx, dy, 11, 1, C.white); rect(dx, dy + 6, 11, 1, C.ink);
        if (wob) rect(dx + 1, dy + 1, 2, 5, C.white);
        text(d.kind, dx + 6, dy + 1, C.white, { font: "small", align: "c", outline: C.ink });
      });
      J.drawBits();
      J.end();

      // Light: a dim, warm oven lit from below by the fire, by the meatball and by every break.
      light.begin(0.68, 0.54, 0.5, o[0], o[1]);
      var fl = 0.34 + Math.sin(ft * 0.21) * 0.04 + Math.sin(ft * 0.13 + 1) * 0.03 + fireBoost * 0.22;
      light.band(L, R, H + 10, 54, fireCol, fl);
      light.add(160, 10, 150, [0.5, 0.42, 0.34], 0.35);
      balls.forEach(function (b) { light.add(b.x, b.y, 40, warm, 0.45 + (b.sq ? 0.35 : 0)); });
      drops.forEach(function (d) { light.add(d.x + 5, d.y + 3, 22, d.kind === "L" ? cool : d.kind === "M" ? redL : greenL, 0.7); });
      glows.forEach(function (g) { light.add(g.x, g.y, g.r, g.col, g.k * g.life / g.max); });
      light.render(0.35);

      // The spatula and the meatball sit over the light, so the two things you watch never wash
      // out against the fire; the fire's glow is painted into the blade's underside instead.
      J.begin();
      // The spatula: a slotted steel blade on a wooden handle. Round its centre once and build
      // everything from that, so it moves as one solid piece. At speed the blade leans: the
      // trailing half sits a pixel lower.
      var pw = Math.round(pad.w), cx = Math.round(pad.x), px = cx - (pw >> 1), py = PY + (pad.dip > 3 ? 1 : 0);
      var lean = Math.abs(pad.lean || 0) >= 2.4 ? Math.sign(pad.lean) : 0;
      rect(cx - 3, py + 4, 6, 12, C.ink); rect(cx - 2, py + 5, 4, 11, C.wood); rect(cx - 2, py + 5, 1, 11, C.wood2); rect(cx + 1, py + 9, 1, 7, C.orange); dot(cx, py + 8, C.silver); dot(cx, py + 12, C.silver);
      var half = pw >> 1;
      [[px, half, lean > 0 ? 1 : 0], [px + half, pw - half, lean < 0 ? 1 : 0]].forEach(function (s) {
        rect(s[0] - 1, py - 1 + s[2], s[1] + 2, 7, C.ink);
      });
      [[px, half, lean > 0 ? 1 : 0], [px + half, pw - half, lean < 0 ? 1 : 0]].forEach(function (s) {
        var yy = py + s[2];
        rect(s[0], yy, s[1], 5, C.silver); rect(s[0], yy, s[1], 1, C.white); rect(s[0], yy + 3, s[1], 1, C.grey); rect(s[0], yy + 4, s[1], 1, "#e07a3a");
      });
      for (var i = 6; i < pw - 5; i += 6) rect(px + i, py + 2 + ((i < half) ? (lean > 0 ? 1 : 0) : (lean < 0 ? 1 : 0)), 3, 1, C.slate);
      balls.forEach(function (b) {
        if (!stuck && b.trail) b.trail.forEach(function (p, j) { alpha(j ? 0.22 : 0.42); disc(p[0], p[1], 2 - j, C.orange); });
        alpha(1);
      });
      balls.forEach(function (b) { drawBall(b, cx); });
      // What glows on its own goes on top as well: embers, sparks and the trail.
      for (var e = 0; e < 14; e++) {
        var ey = H - ((ft * (0.5 + hash(e, 2) * 0.4) + e * 37) % 130), ex = L + (hash(e, 3) * 230 + Math.sin(ft * 0.05 + e) * 6);
        if (ey > TOP + 4) dot(ex, ey, ey > 130 ? C.yellow : ey > 80 ? C.orange : C.red);
      }
      drawParts(parts);
      J.drawPops();
      J.end();

      // The top bar.
      panel(-3, -3, W + 6, 20, "wood");
      text("brick oven", 8, 5, C.cream, { shadow: C.bark2 });
      text(String(G.score), W / 2, 5, C.white, { align: "c", shadow: C.bark2 });
      if (combo > 1) text("x" + combo, W / 2 + measure(String(G.score), "big", 1) / 2 + 6, 6, combo > 5 ? C.yellow : C.amber, { font: "small", shadow: C.bark2 });
      for (i = 0; i < lives; i++) put(A.life, W - 14 - i * 9, 5);
      if (slow) text("slow", W - 50, 5, C.lime, { font: "small" });
      if (stuck && !endT && (t >> 4) % 2 === 0) K.prompts([["Z", "launch"]], W / 2, 140, C.cream, "c");
      J.overlay();
    };
    return G;
  };

  // ===================================================================================
  // 4. Dumpling Dash: hop over the road and across the river
  // ===================================================================================
  var dashArt = once(function () {
    var A = {};
    A.bg = paint(W, H, function () {
      var x, y, i;
      for (y = 0; y < 20; y++) for (x = 0; x < W; x++) { var v = vnoise(x / 6, y / 6) + (bayer(x, y) - 0.5) * 0.3; dot(x, y, v < 0.35 ? C.leaf : v < 0.7 ? C.green : C.grass3); }
      for (i = 0; i < 50; i++) { var fx = hash(i, 1) * W, fy = 2 + hash(i, 2) * 12; dot(fx, fy, [C.yellow, C.pink, C.white][i % 3]); dot(fx, fy + 1, C.leaf); }
      for (y = 20; y < 84; y++) for (x = 0; x < W; x++) {
        var d = Math.abs((y - 52) / 32), n = d + (vnoise(x / 26, y / 4) - 0.5) * 0.5 + (bayer(x, y) - 0.5) * 0.18, gl = vnoise(x / 34 + 5, y / 2.5);
        dot(x, y, gl > 0.78 && y > 24 ? (gl > 0.86 ? "#b08058" : "#8a5a36") : n < 0.35 ? SOY2 : n < 0.75 ? SOY : SOY3);
      }
      for (x = 0; x < W; x++) { var e = 18 + Math.round(hash(x, 3) * 2); rect(x, e, 1, 22 - e, C.cliff); dot(x, e, C.jungle); dot(x, 22, C.cliff2); }
      rect(0, 84, W, 16, C.wood);
      for (y = 85; y < 99; y++) for (x = 0; x < W; x++) { if (vnoise(x / 30, y * 1.6) > 0.62) dot(x, y, C.wood2); else if (vnoise(x / 24 + 9, y * 1.3) > 0.7) dot(x, y, C.brown); }
      rect(0, 84, W, 1, C.wood2); rect(0, 99, W, 1, C.bark); rect(0, 100, W, 1, C.bark2);
      for (i = 0; i < 9; i++) rect(hash(i, 5) * W, 88 + hash(i, 6) * 8, 5 + hash(i, 7) * 7, 1, C.brown);
      for (y = 101; y < 164; y++) for (x = 0; x < W; x++) { var r = hash(x, y); dot(x, y, r < 0.08 ? "#4a4a56" : r < 0.14 ? "#2c2c36" : ROAD); }
      rect(0, 101, W, 2, C.stone2); rect(0, 101, W, 1, C.stone3);
      for (var lr = 7; lr <= 9; lr++) for (x = 4; x < W; x += 20) rect(x, 4 + lr * 16 - 1, 10, 2, "#d8d4c4");
      rect(0, 162, W, 2, C.stone2);
      for (y = 164; y < H; y++) for (x = 0; x < W; x++) { var gx = x % 16, gy = (y - 164) % 16; dot(x, y, gx === 15 || gy === 15 ? C.stone2 : gx === 0 || gy === 0 ? C.stone3 : hash((x / 16) | 0, 9) < 0.5 ? C.stone : "#c4b9a6"); }
    }, false);
    A.steamer = paint(16, 12, function () {
      rect(0, 3, 16, 8, C.wood); rect(0, 3, 16, 1, C.wood2);
      for (var x = 1; x < 16; x += 3) rect(x, 4, 1, 7, C.brown);
      rect(0, 7, 16, 1, C.wood2); rect(1, 11, 14, 1, C.brown);
      ellipse(8, 3, 8, 2, C.wood2); ellipse(8, 3, 6, 1, C.bark2);
    });
    A.dump = sprite(["....wcw.....", "...cDcDc....", "..cwcDcwc...", ".cwccccccD..", ".cwckcckcD..", "cwcnccccncD.", "ccccccRccDD.", ".DcccccccDD.", "..DDDDDDDD.."]);
    A.dumpHop = sprite(["....wcw.....", "...cDcDc....", "..cwcDcwc...", ".cwckcckcD..", ".cwcnccncD..", ".ccccRcccD..", ".DcccccccD..", "..DDDDDDD..."]);
    A.cart = paint(32, 14, function () {
      for (var x = 0; x < 32; x++) rect(x, 0, 1, 3, ((x >> 2) % 2) === 0 ? C.red : C.white);
      for (x = 0; x < 32; x += 4) disc(x + 2, 3, 1, ((x >> 2) % 2) === 0 ? C.red : C.white);
      rect(2, 4, 1, 3, C.slate); rect(29, 4, 1, 3, C.slate);
      rect(6, 5, 4, 2, C.yellow); rect(12, 5, 4, 2, C.orange); rect(18, 5, 4, 2, C.cream); dot(7, 5, C.white);
      rect(1, 7, 30, 4, C.wood); rect(1, 7, 30, 1, C.wood2); rect(1, 10, 30, 1, C.brown);
      disc(6, 12, 2, C.ink); dot(6, 12, C.silver); disc(25, 12, 2, C.ink); dot(25, 12, C.silver);
    });
    var scoot = function (col) {
      return paint(16, 14, function () {
        disc(3, 11, 2, C.ink); dot(3, 11, C.silver); disc(12, 11, 2, C.ink); dot(12, 11, C.silver);
        rect(3, 8, 11, 3, col); rect(3, 8, 11, 1, C.white);
        rect(12, 3, 1, 5, C.slate); rect(11, 3, 3, 1, C.slate);
        rect(5, 4, 4, 4, C.navy); rect(5, 4, 1, 4, C.navy2);
        disc(7, 2, 2, col); dot(6, 1, C.white); rect(8, 2, 2, 1, C.sky);
        rect(9, 5, 3, 1, C.skin); dot(14, 8, C.yellow);
      });
    };
    A.scoot = {}; A.scoot[C.yellow] = scoot(C.yellow); A.scoot[C.pink] = scoot(C.pink);
    A.van = paint(48, 14, function () {
      rect(1, 1, 46, 10, C.sky); rect(1, 1, 46, 1, C.sky2); rect(1, 10, 46, 1, C.mid);
      rect(38, 2, 8, 4, C.foam); rect(39, 2, 3, 1, C.white); rect(36, 1, 1, 10, C.mid);
      rect(4, 3, 30, 6, C.white); text("noodles", 19, 4, C.red, { font: "small", align: "c" });
      disc(9, 12, 2, C.ink); dot(9, 12, C.silver); disc(39, 12, 2, C.ink); dot(39, 12, C.silver);
      dot(47, 7, C.yellow); dot(0, 7, C.red);
    });
    var tofu = function (dark) {
      return paint(14, 12, function () {
        rect(0, 2, 14, 10, dark ? C.sand2 : C.cream); rect(0, 0, 14, 3, dark ? C.cream : C.white);
        rect(0, 11, 14, 1, dark ? C.wet : C.sand2); rect(13, 2, 1, 10, dark ? C.wet : C.sand2);
        dot(3, 5, C.sand2); dot(8, 7, C.sand2); dot(5, 9, C.sand2); dot(10, 4, C.sand2); dot(4, 1, C.cream);
      });
    };
    A.tofu = [tofu(false), tofu(true)];
    return A;
  });

  var dashGame = function () {
    var A = dashArt(), J = juice();
    var G = { score: 0, over: false, won: false };
    var CELL = 16, TOP = 4, TIME = 40 * 60;
    var glows = [], rings = [], ft = 0, streak = 0;
    var glow = function (x, y, r, col, k, life) { glows.push({ x: x, y: y, r: r, col: col, k: k, life: life, max: life }); if (glows.length > 20) glows.shift(); };
    var LANTERNS = [16, 56, 96, 136, 176, 216, 256, 296];
    var LCOL = [C.red, C.orange, C.red, C.yellow, C.red, C.orange, C.red, C.pink];
    var rowY = function (r) { return TOP + r * CELL; };
    var lanes = [
      { r: 9, kind: "cart", sp: 0.55, len: 2, xs: [0, 120, 230], col: C.red },
      { r: 8, kind: "scoot", sp: -1.0, len: 1, xs: [20, 110, 200, 280], col: C.yellow },
      { r: 7, kind: "van", sp: 0.45, len: 3, xs: [30, 210], col: C.sky },
      { r: 6, kind: "scoot", sp: -1.5, len: 1, xs: [0, 120, 230], col: C.pink },
      { r: 4, kind: "stick", sp: 0.5, len: 4, xs: [0, 130, 250] },
      { r: 3, kind: "tofu", sp: -0.7, len: 3, xs: [10, 130, 250] },
      { r: 2, kind: "stick", sp: 0.9, len: 3, xs: [20, 150, 270] },
      { r: 1, kind: "tofu", sp: -0.55, len: 2, xs: [40, 150, 250] }
    ];
    lanes.forEach(function (l) { l.objs = l.xs.map(function (x, i) { return { x: x, dive: l.kind === "tofu" && i === 0, ph: i * 60 }; }); l.period = W + l.len * CELL; });
    var bowls = [2, 6, 10, 14, 18].map(function (c) { return { c: c, full: false }; });
    var P, lives = 4, time = TIME, parts = [], endT = 0, t = 0, deadT = 0, deadKind = "", steam = [];
    var reset = function () { P = { c: 10, r: 10, x: 10 * CELL, y: rowY(10), hop: 0, fx: 0, fy: 0, tx: 0, ty: 0, best: 10, face: "up" }; time = TIME; };
    reset();
    var under = function (o) { if (!o.dive) return false; var k = (t + o.ph) % 300; return k > 200 && k < 260; };
    var sinking = function (o) { if (!o.dive) return false; var k = (t + o.ph) % 300; return (k > 170 && k <= 200) || (k >= 260 && k < 280); };
    var laneOf = function (r) { return lanes.filter(function (l) { return l.r === r; })[0]; };
    var die = function (kind) {
      if (deadT || endT) return;
      deadT = 60; deadKind = kind; lives--; streak = 0;
      burst(parts, P.x + 8, P.y + 8, 10, kind === "splash" ? [SOY2, C.foam, C.white] : [C.cream, C.white, C.sand2]);
      if (kind === "splash") {
        J.debris(P.x + 8, P.y + 8, 12, [C.foam, SOY2, "#8c5c38", C.white], { sp: 1.2, up: 1.3, life: 26 });
        rings.push({ x: P.x + 8, y: P.y + 10, t: 0 }); rings.push({ x: P.x + 8, y: P.y + 10, t: -8 });
        J.freeze(6); J.shake(8, 1); sfx("splash");
      } else {
        var fy = P.y + 14;
        J.debris(P.x + 8, P.y + 8, 10, [C.cream, C.white, C.sand2, C.green], { sp: 1.6, up: 1, floor: function () { return fy; }, life: 200 });
        J.freeze(10); J.shake(12, 2); J.flash(C.white, 6, 0.3); sfx("squish");
      }
    };
    var land = function () {
      if (P.r === 0) {
        var bowl = bowls.filter(function (b) { return !b.full && Math.abs(P.x + 8 - (b.c * CELL + 8)) < 9; })[0];
        if (!bowl) { die("bonk"); return; }
        streak++;
        var pts = Math.round((50 + Math.floor(time / 60) * 2) * (1 + (streak - 1) * 0.5));
        bowl.full = true; G.score += pts; sfx("coin", 1 + (streak - 1) * 0.12);
        burst(parts, bowl.c * CELL + 8, 10, 14, [C.yellow, C.white, C.cream]);
        glow(bowl.c * CELL + 8, 10, 70, gold, 1.4, 24);
        J.pop(bowl.c * CELL + 8, 14, streak > 1 ? "+" + pts + " x" + streak : "+" + pts, C.yellow, true);
        J.freeze(6); J.flash(C.yellow, 10, 0.22);
        if (bowls.every(function (b) { return b.full; })) { G.won = true; G.score += 1000 + lives * 500; endT = 70; J.freeze(20); J.flash(C.white, 20, 0.4); sfx("clear"); sfx("win"); return; }
        say(bowls.filter(function (b) { return b.full; }).length + " of 5 dumplings home.");
        reset();
      }
    };

    G.update = function () {
      ft++;
      glows.forEach(function (g) { g.life--; });
      glows = glows.filter(function (g) { return g.life > 0; });
      rings.forEach(function (r) { r.t++; });
      rings = rings.filter(function (r) { return r.t < 30; });
      if (P.land) P.land--;
      if (J.step()) return;
      t++;
      if (t % 10 === 0) bowls.forEach(function (b) { if (b.full) steam.push({ x: b.c * CELL + 4 + rnd(0, 8), y: 6, life: 30 }); });
      steam.forEach(function (s) { s.y -= 0.25; s.x += Math.sin(s.life * 0.3) * 0.2; s.life--; });
      steam = steam.filter(function (s) { return s.life > 0; });
      if (endT) { endT--; stepParts(parts); if (!endT) G.over = true; return; }
      lanes.forEach(function (l) {
        l.objs.forEach(function (o) {
          o.x += l.sp;
          if (l.sp > 0 && o.x > W) o.x -= l.period;
          if (l.sp < 0 && o.x < -l.len * CELL) o.x += l.period;
        });
      });
      stepParts(parts);
      if (deadT) {
        deadT--;
        if (!deadT) { if (lives <= 0) { endT = 30; G.won = false; } else reset(); }
        return;
      }
      if (--time <= 0) { die("bonk"); return; }
      if (P.hop) {
        P.hop--;
        var k = 1 - P.hop / 6;
        P.x = P.fx + (P.tx - P.fx) * k; P.y = P.fy + (P.ty - P.fy) * k - Math.sin(k * Math.PI) * 4;
        if (!P.hop) {
          P.x = P.tx; P.y = P.ty; P.land = 6;
          // On the water a ring spreads out; on the road a little dust.
          if (P.r >= 1 && P.r <= 4) { rings.push({ x: P.x + 8, y: P.y + 11, t: 0 }); sfx("land", 1.4); }
          else if (P.r >= 5) K.puff(parts, P.x + 8, P.y + 13, 2, C.silver);
          land();
        }
      } else {
        var d = hit.up ? [0, -1, "up"] : hit.down ? [0, 1, "down"] : hit.left ? [-1, 0, "left"] : hit.right ? [1, 0, "right"] : null;
        if (d) {
          var nc = Math.round(P.x / CELL) + d[0], nr = P.r + d[1];
          if (nr >= 0 && nr <= 10 && nc >= 0 && nc <= 19) {
            P.face = d[2]; P.r = nr; P.hop = 6; P.fx = P.x; P.fy = P.y; P.tx = nc * CELL; P.ty = rowY(nr);
            if (d[0] === 0) P.tx = P.x;
            // The hop climbs a scale as you near the steamers.
            sfx("hop", 1 + (10 - nr) * 0.05);
            if (nr < P.best) { P.best = nr; G.score += 10; }
          }
        }
      }
      var lane = laneOf(P.r);
      if (lane && !P.hop) {
        var cx = P.x + 8;
        if (lane.r <= 4) {
          var ride = lane.objs.filter(function (o) { return cx >= o.x - 2 && cx <= o.x + lane.len * CELL + 2 && !under(o); })[0];
          if (!ride) { die("splash"); return; }
          P.x += lane.sp;
          if (P.x < -6 || P.x > W - 10) { die("splash"); return; }
        } else {
          var hitCar = lane.objs.some(function (o) { return P.x + 13 > o.x + 1 && P.x + 3 < o.x + lane.len * CELL - 1; });
          if (hitCar) die("squish");
        }
      } else if (lane && P.hop && lane.r >= 6) {
        if (lane.objs.some(function (o) { return P.x + 13 > o.x + 1 && P.x + 3 < o.x + lane.len * CELL - 1; }) && P.hop < 3) die("squish");
      }
    };

    var sticks = function (x, y, w) {
      [[3, 0], [9, 3]].forEach(function (s) {
        var x0 = x + s[1], ww = w - s[1];
        rect(x0 - 1, y + s[0] - 1, ww + 2, 5, C.ink);
        rect(x0, y + s[0], ww, 3, C.wood2); rect(x0, y + s[0], ww, 1, C.cream); rect(x0, y + s[0] + 2, ww, 1, C.wood);
        rect(x + w - 8, y + s[0], 8, 3, C.red); rect(x + w - 8, y + s[0], 8, 1, "#ff7a6a"); rect(x + w - 9, y + s[0], 1, 3, C.wine);
      });
    };

    // A dumpling squashed or stretched, standing on its base.
    var squash = function (spr, x, y, flip, dw, dh) {
      var o = spr.ox || 0, w = spr.width + dw, h = spr.height + dh;
      X().drawImage(flip ? spr.flip : spr, Math.round(x - o - dw / 2), Math.round(y - o - dh), w, h);
    };
    G.draw = function () {
      var o = J.offset();
      J.begin();
      img(A.bg, 0, 0);
      // Lantern light lying on the soy river, broken up by the current.
      LANTERNS.forEach(function (lx, i) {
        for (var ry2 = 60; ry2 < 83; ry2 += 2) {
          var off = Math.round(Math.sin(ry2 * 0.7 + ft * 0.09 + i) * 2), w2 = 2 + ((ry2 + (ft >> 3) + i) % 3);
          if ((ry2 + i + (ft >> 4)) % 5 === 0) continue;
          alpha(0.18 + (ry2 - 60) / 23 * 0.22); rect(lx + off - (w2 >> 1), ry2, w2, 1, LCOL[i] === C.pink ? C.pink : C.amber); alpha(1);
        }
      });
      // River sparkle and ripples.
      for (var i = 0; i < 60; i++) {
        var rx = (hash(i, 4) * W + t * (i % 2 ? 0.3 : -0.3) + W * 4) % W, ry = rowY(1) + 2 + hash(i, 5) * 60, ph = ((t >> 3) + i) % 6;
        if (ph < 4) { rect(rx, ry, 3 + ph, 1, ph < 2 ? SOY2 : "#8c5c38"); if (ph === 1) dot(rx + 1, ry - 1, "#b08060"); }
      }
      bowls.forEach(function (b) {
        var bx = b.c * CELL;
        shadow(bx + 8, 19, 8, 1, 0.3);
        if (b.full) put(A.dump, bx + 2, 1);
        put(A.steamer, bx, 7);
        if (!b.full && (t >> 4) % 2) { rect(bx + 6, 1, 4, 1, C.yellow); dot(bx + 7, 0, C.yellow); dot(bx + 8, 2, C.yellow); }
      });
      steam.forEach(function (s) { alpha(s.life / 40); disc(s.x, s.y, 1 + (30 - s.life) / 12, C.white); alpha(1); });
      lanes.forEach(function (l) {
        var y = rowY(l.r);
        l.objs.forEach(function (o) {
          var x = Math.round(o.x), w = l.len * CELL;
          if (x > W + 4 || x + w < -4) return;
          if (l.kind === "stick") {
            rect(x - 2, y + 13, w + 4, 1, SOY2);
            sticks(x, y, w);
          } else if (l.kind === "tofu") {
            if (under(o)) { for (var j = 0; j < l.len; j++) { rect(x + j * CELL + 3, y + 7, 10, 1, "#8c5c38"); dot(x + j * CELL + 7, y + 6 + ((t >> 3) % 2), C.cream); } return; }
            var sink = sinking(o) && (t >> 2) % 2;
            for (j = 0; j < l.len; j++) {
              rect(x + j * CELL, y + 13, 16, 1, "#8c5c38");
              put(A.tofu[sink ? 1 : 0], x + j * CELL + 1, y + 2 + (sink ? 2 : 0));
            }
          } else {
            var right = l.sp > 0;
            shadow(x + w / 2, y + 14, w / 2, 1, 0.35);
            if (l.kind === "scoot") put(A.scoot[l.col], x, y + 1, !right);
            else if (l.kind === "cart") put(A.cart, x, y + 1, !right);
            else put(A.van, x, y + 1, !right);
            if ((t >> 2) % 2 && l.kind !== "van") { alpha(0.5); rect(right ? x - 4 : x + w + 1, y + 11, 3, 1, C.silver); alpha(1); }
          }
        });
      });
      rings.forEach(function (r) {
        if (r.t < 0) return;
        var k = r.t / 30, rx2 = 3 + k * 10, ry3 = 1 + k * 3;
        alpha(0.7 * (1 - k));
        for (var a = 0; a < 20; a++) dot(r.x + Math.cos(a / 20 * TAU) * rx2, r.y + Math.sin(a / 20 * TAU) * ry3, C.foam);
        alpha(1);
      });
      if (!deadT && !endT) {
        shadow(P.x + 8, P.y + 14, 5, 1, 0.35);
        // Stretch tall as it leaves the ground, squash wide as it lands.
        var dw = 0, dh = 0;
        if (P.hop > 3) { dw = -2; dh = 2; } else if (P.land > 3) { dw = 3; dh = -2; } else if (P.land) { dw = 1; dh = -1; }
        var spr = P.hop ? A.dumpHop : A.dump;
        squash(spr, P.x + 2, P.y + 4 - (P.hop ? 1 : 0), P.face === "left", dw, dh);
      } else if (deadT && deadKind !== "splash" && (deadT >> 2) % 2) { rect(P.x + 1, P.y + 11, 14, 3, C.ink); rect(P.x + 2, P.y + 11, 12, 2, C.cream); dot(P.x + 5, P.y + 11, C.ink); dot(P.x + 10, P.y + 11, C.ink); }
      else if (deadT && deadKind === "splash") { var k = 1 - deadT / 60; alpha(1 - k); ellipse(P.x + 8, P.y + 9, 3 + k * 8, 1 + k * 3, C.foam); alpha(1); }
      J.drawBits();
      // Paper lanterns strung along the counter, swaying.
      rect(0, 85, W, 1, C.bark2);
      LANTERNS.forEach(function (lx, i) {
        var sw = Math.round(Math.sin(ft * 0.04 + i * 1.3)), c = LCOL[i];
        rect(lx + sw - 3, 86, 7, 1, C.ink);
        rect(lx + sw - 4, 87, 9, 7, C.ink); rect(lx + sw - 3, 87, 7, 7, c);
        rect(lx + sw - 3, 89, 7, 1, C.wine); rect(lx + sw - 3, 92, 7, 1, C.wine); rect(lx + sw - 2, 88, 1, 5, "#fff0a0");
        rect(lx + sw - 1, 94, 3, 1, C.gold); dot(lx + sw, 95, C.gold);
      });
      J.end();
      // Evening on the market street: lanterns, steamers, headlights and tail lights.
      light.begin(0.5, 0.48, 0.74, o[0], o[1]);
      LANTERNS.forEach(function (lx, i) { light.add(lx, 90, 46, LCOL[i] === C.pink ? pinkL : warm, 0.85 + Math.sin(ft * 0.11 + i * 2) * 0.06); });
      bowls.forEach(function (b) { light.add(b.c * CELL + 8, 10, b.full ? 40 : 26, gold, b.full ? 0.9 : 0.45); });
      lanes.forEach(function (l) {
        if (l.r < 6) return;
        var y = rowY(l.r) + 8, right = l.sp > 0, w = l.len * CELL;
        l.objs.forEach(function (ob) {
          var x = ob.x, front = right ? x + w : x;
          if (front < -40 || front > W + 40) return;
          for (var hl = 0; hl < 3; hl++) light.add(front + (right ? 1 : -1) * (6 + hl * 12), y + 2, 18 + hl * 6, [1, 0.95, 0.75], 0.7 - hl * 0.18);
          light.add(right ? x - 2 : x + w + 2, y + 2, 12, redL, 0.6);
        });
      });
      if (!deadT && !endT) light.add(P.x + 8, P.y + 9, 26, warm, 0.4);
      glows.forEach(function (g) { light.add(g.x, g.y, g.r, g.col, g.k * g.life / g.max); });
      light.render(0.5);
      J.begin();
      lanes.forEach(function (l) {
        if (l.r < 6) return;
        var y = rowY(l.r), right = l.sp > 0, w = l.len * CELL;
        l.objs.forEach(function (ob) { var x = Math.round(ob.x), hx = right ? x + w - 1 : x; if (hx > -4 && hx < W + 4) { dot(hx, y + 8, "#fff8d0"); dot(right ? x : x + w - 1, y + 8, C.red); } });
      });
      drawParts(parts);
      J.drawPops();
      J.end();
      // HUD on the pavement.
      var hy = rowY(10) + 1;
      panel(2, hy, 54, 15, "wood");
      for (i = 0; i < 4; i++) { if (i < lives) put(A.dump, 6 + i * 12, hy + 3); }
      panel(60, hy, 74, 15);
      text(String(G.score), 128, hy + 4, C.white, { align: "r" });
      text("score", 66, hy + 5, C.silver, { font: "small" });
      panel(W - 120, hy, 118, 15);
      text("time", W - 114, hy + 5, C.silver, { font: "small" });
      var tw = 84 * time / TIME;
      rect(W - 94, hy + 5, 86, 6, C.ink); rect(W - 93, hy + 6, tw, 4, time < 600 ? C.red : C.grass3); rect(W - 93, hy + 6, tw, 1, time < 600 ? "#ff7a6a" : C.lime);
      J.overlay();
    };
    return G;
  };

  // ===================================================================================
  // 5. Pantry Maze: maze chase
  // ===================================================================================
  var MAZE = [
    "#####################",
    "#.........#.........#",
    "#.##.####.#.####.##.#",
    "#o##.####.#.####.##o#",
    "#...................#",
    "#.##.#.#######.#.##.#",
    "#....#....#....#....#",
    "####.####.#.####.####",
    "####.#    .    #.####",
    "####.# ##---## #.####",
    "     . #     # .     ",
    "####.# ####### #.####",
    "####.#    .    #.####",
    "####.#.#######.#.####",
    "#.........#.........#",
    "#o#..###.....###..#o#",
    "#.#.#...#####...#.#.#",
    "#...................#",
    "#####################"
  ];
  var COLS = 21, ROWS = 19, TS = 8, OX = 76, OY = 22;
  var mazeArt = once(function () {
    var A = {};
    var wall = function (c, r) { if (r < 0 || r >= ROWS) return true; if (c < 0 || c >= COLS) return r !== 10; return MAZE[r][c] === "#"; };
    A.bg = paint(W, H, function () {
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) dot(x, y, ((x + y) % 12 === 0 || (x - y + 600) % 12 === 0) ? "#3a2050" : bayer(x, y) < 0.3 ? "#2c1840" : "#30193f");
      var shelf = function (x0, y0, w) {
        for (var jx = x0 + 3; jx < x0 + w - 8; jx += 11) {
          var k = hash(jx, y0), jh = 8 + ((k * 4) | 0), col = [C.red, C.yellow, C.green, C.orange, C.purple][(k * 5) | 0];
          rect(jx - 1, y0 - jh - 3, 9, jh + 3, C.ink); rect(jx, y0 - jh, 7, jh, C.sky2);
          rect(jx + 1, y0 - jh + 3, 5, jh - 3, col); rect(jx, y0 - jh - 2, 7, 2, C.silver);
          rect(jx + 1, y0 - jh + 1, 1, jh - 2, C.white); rect(jx + 1, y0 - jh + 5, 5, 3, C.cream);
        }
        rect(x0, y0, w, 3, C.wood); rect(x0, y0, w, 1, C.wood2); rect(x0, y0 + 3, w, 1, C.bark2);
      };
      [70, 120, 166].forEach(function (y) { shelf(2, y, 70); shelf(248, y, 70); });
      var x0 = OX, y0 = OY;
      rect(x0 - 2, y0 - 2, COLS * TS + 4, ROWS * TS + 4, C.ink);
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
        var px = x0 + c * TS, py = y0 + r * TS;
        if (wall(c, r)) {
          rect(px, py, 8, 8, C.bark);
          for (var gx = 0; gx < 8; gx++) if (hash(px + gx, py >> 2) < 0.3) dot(px + gx, py + 3 + ((gx + r) % 3), C.bark2);
          if (!wall(c, r - 1)) { rect(px, py, 8, 2, C.wood); rect(px, py, 8, 1, C.wood2); }
          if (!wall(c, r + 1)) { rect(px, py + 6, 8, 2, C.bark2); rect(px, py + 7, 8, 1, C.ink); }
          if (!wall(c - 1, r)) rect(px, py, 1, 8, C.brown);
          if (!wall(c + 1, r)) rect(px + 7, py, 1, 8, C.bark2);
        } else rect(px, py, 8, 8, (c + r) % 2 ? "#1c1226" : "#22182e");
      }
    }, false);
    var fly = function (col, dark) {
      var m = { X: col, Z: dark };
      return [
        sprite(["..f....f..", ".fqf..fqf.", "..fXXXXf..", ".XXwkXwkX.", ".XXXXXXXX.", ".XZXXXXZX.", "..XZXXZX..", "...Z..Z..."], m),
        sprite(["..........", "f........f", "qfXXXXXXfq", ".XXwkXwkX.", ".XXXXXXXX.", ".XZXXXXZX.", "..XZXXZX..", "..Z....Z.."], m)
      ];
    };
    A.looks = [fly(C.red, C.wine), fly(C.pink, C.rose), fly("#28c8c8", "#1a8a8a"), fly(C.orange, "#b85a20")];
    A.scared = fly(C.mid, C.deep); A.pale = fly(C.white, C.silver);
    A.chilli = sprite(["....G..", "...GG..", "..rrr..", ".rwrr..", ".rrrR..", "rrrR...", "rrR....", "rR....."]);
    A.life = paint(7, 7, function () { disc(3, 3, 3, C.orange); disc(2, 2, 1, C.amber); dot(4, 1, C.cream); });
    return A;
  });

  var mazeGame = function () {
    var A = mazeArt(), J = juice();
    var G = { score: 0, over: false, won: false };
    var glows = [], ft = 0, waka = 0, breath = [];
    var glow = function (x, y, r, col, k, life) { glows.push({ x: x, y: y, r: r, col: col, k: k, life: life, max: life }); if (glows.length > 20) glows.shift(); };
    var grid = MAZE.map(function (r) { return r.split(""); });
    var peas = 0;
    grid.forEach(function (r) { r.forEach(function (c) { if (c === "." || c === "o") peas++; }); });
    var cell = function (c, r) { if (c < 0 || c >= COLS) return r === 10 ? " " : "#"; return grid[r] ? grid[r][c] : "#"; };
    var open = function (c, r, door) { var ch = cell(c, r); return ch !== "#" && (door || ch !== "-"); };
    var DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]];
    var me, flies, lives = 3, t = 0, fright = 0, chain = 0, mode = 0, modeT = 0, deadT = 0, endT = 0, startT = 90, parts = [];
    var CORNERS = [[19, 0], [1, 0], [19, 18], [1, 18]];
    var reset = function () {
      me = { x: 10 * TS, y: 14 * TS, d: [0, 0], want: [-1, 0], acc: 0, mouth: 0, face: [1, 0] };
      flies = [0, 1, 2, 3].map(function (i) {
        return { i: i, x: (i === 0 ? 10 : 8 + i) * TS, y: (i === 0 ? 8 : 10) * TS, d: [i % 2 ? 1 : -1, 0], acc: 0, st: i === 0 ? "out" : "home", wait: [0, 120, 360, 600][i], fr: false };
      });
      fright = 0; startT = 90; modeT = 0; mode = 0;
    };
    reset();
    var aligned = function (e) { return e.x % TS === 0 && e.y % TS === 0; };
    var wrapX = function (e) { if (e.x < -TS) e.x = COLS * TS; else if (e.x > COLS * TS) e.x = -TS; };
    var stepMe = function () {
      if (held.up) me.want = [0, -1]; else if (held.down) me.want = [0, 1]; else if (held.left) me.want = [-1, 0]; else if (held.right) me.want = [1, 0];
      if (me.want[0] === -me.d[0] && me.want[1] === -me.d[1]) me.d = me.want;
      if (aligned(me)) {
        var c = me.x / TS, r = me.y / TS;
        var ch = cell(c, r);
        if (ch === "." || ch === "o") {
          grid[r][c] = " "; peas--;
          G.score += ch === "o" ? 50 : 10;
          if (ch === "o") {
            fright = 420; chain = 0; flies.forEach(function (f) { if (f.st === "out") { f.fr = true; f.d = [-f.d[0], -f.d[1]]; } });
            glow(OX + me.x + 4, OY + me.y + 4, 110, redL, 1.5, 30);
            J.freeze(5); J.shake(8, 1); J.flash(C.red, 12, 0.25);
            sfx("power");
          } else {
            // The two-note munch: high, low, high, low.
            waka++; sfx("eat", waka % 2 ? 1.3 : 1);
            if (waka % 5 === 0) J.debris(OX + me.x + 4, OY + me.y + 4, 2, [C.lime, C.green], { sp: 0.7, up: 0.5, g: 0.08, life: 14 });
          }
          if (!peas) { G.won = true; G.score += lives * 1000; endT = 90; J.freeze(24); J.flash(C.white, 22, 0.4); sfx("clear"); sfx("win"); }
        }
        if (open(c + me.want[0], r + me.want[1])) me.d = me.want;
        if (!open(c + me.d[0], r + me.d[1])) me.d = [0, 0];
      }
      me.x += me.d[0]; me.y += me.d[1];
      wrapX(me);
      if (me.d[0] || me.d[1]) { me.mouth++; me.face = me.d; }
    };
    var target = function (f) {
      var pc = Math.round(me.x / TS), pr = Math.round(me.y / TS);
      if (mode === 0) return CORNERS[f.i];
      if (f.i === 0) return [pc, pr];
      if (f.i === 1) return [pc + me.d[0] * 4, pr + me.d[1] * 4];
      if (f.i === 2) return [pc - me.d[0] * 2, pr - me.d[1] * 2 + 3];
      var far = Math.hypot(f.x / TS - pc, f.y / TS - pr) > 7;
      return far ? [pc, pr] : CORNERS[3];
    };
    var stepFly = function (f) {
      if (f.st === "home") {
        f.y = 10 * TS + Math.round(Math.sin(t * 0.15 + f.i) * 2);
        if (--f.wait <= 0 && !startT) { f.st = "leave"; f.y = 10 * TS; }
        return;
      }
      if (f.st === "leave") {
        if (f.x !== 10 * TS) f.x += f.x < 10 * TS ? 1 : -1;
        else if (f.y > 8 * TS) f.y -= 1;
        else { f.st = "out"; f.d = [-1, 0]; f.fr = false; }
        return;
      }
      if (f.st === "eyes" && aligned(f) && f.x === 10 * TS && f.y === 8 * TS) f.st = "in";
      if (f.st === "in") {
        f.y += 2;
        if (f.y >= 10 * TS) { f.y = 10 * TS; f.st = "leave"; f.fr = false; }
        return;
      }
      if (aligned(f)) {
        var c = f.x / TS, r = f.y / TS, best = null, bestD = 1e9;
        var tgt = f.st === "eyes" ? [10, 8] : target(f);
        var opts = DIRS.filter(function (d) { return !(d[0] === -f.d[0] && d[1] === -f.d[1]) && open(c + d[0], r + d[1]); });
        if (!opts.length) opts = [[-f.d[0], -f.d[1]]];
        if (f.fr && f.st === "out") best = pick(opts);
        else opts.forEach(function (d) { var dd = Math.pow(c + d[0] - tgt[0], 2) + Math.pow(r + d[1] - tgt[1], 2); if (dd < bestD) { bestD = dd; best = d; } });
        f.d = best;
      }
      f.x += f.d[0]; f.y += f.d[1];
      wrapX(f);
    };

    G.update = function () {
      ft++;
      glows.forEach(function (g) { g.life--; });
      glows = glows.filter(function (g) { return g.life > 0; });
      if (J.step()) return;
      t++;
      breath.forEach(function (b) { b.x += b.vx; b.y += b.vy; b.life--; });
      breath = breath.filter(function (b) { return b.life > 0; });
      // Fired up on a chilli, the bun breathes little flames.
      if (fright && t % 3 === 0 && (me.d[0] || me.d[1])) breath.push({ x: OX + me.x + 4 + me.face[0] * 5, y: OY + me.y + 4 + me.face[1] * 5, vx: me.face[0] * 0.6 + rnd(-0.2, 0.2), vy: me.face[1] * 0.6 - 0.2, life: 12 });
      if (endT) { endT--; stepParts(parts); if (!endT) G.over = true; return; }
      stepParts(parts);
      if (deadT) { deadT--; if (!deadT) { if (lives <= 0) { endT = 20; G.won = false; } else reset(); } return; }
      if (startT) { startT--; return; }
      if (fright) { fright--; if (!fright) flies.forEach(function (f) { f.fr = false; }); }
      else if (++modeT > (mode === 0 ? 420 : 1200)) { mode = 1 - mode; modeT = 0; flies.forEach(function (f) { if (f.st === "out") f.d = [-f.d[0], -f.d[1]]; }); }
      me.acc += 0.95;
      while (me.acc >= 1) { me.acc--; stepMe(); if (endT) return; }
      flies.forEach(function (f) {
        var sp = f.st === "eyes" ? 2 : f.st === "home" || f.st === "leave" || f.st === "in" ? 0.6 : f.fr ? 0.5 : (Math.abs(f.y / TS - 10) < 1 && (f.x < 4 * TS || f.x > 16 * TS)) ? 0.45 : 0.85 + Math.min(0.1, (1 - peas / 190) * 0.1);
        f.acc += sp;
        while (f.acc >= 1) { f.acc--; stepFly(f); }
        if (f.st !== "out") return;
        if (Math.abs(f.x - me.x) < 6 && Math.abs(f.y - me.y) < 6) {
          if (f.fr) {
            chain++; var pts = 100 * Math.pow(2, chain); G.score += pts;
            J.pop(OX + f.x + 4, OY + f.y, String(pts), C.aqua, true);
            J.debris(OX + f.x + 4, OY + f.y + 4, 6, [C.mid, C.white, C.deep], { sp: 1.2, up: 0.8, g: 0.1, life: 22 });
            glow(OX + f.x + 4, OY + f.y + 4, 50, cool, 1.3, 16);
            // The classic beat: everything stops while the score sinks in.
            J.freeze(14);
            f.st = "eyes"; f.fr = false; sfx("coin", 1 + chain * 0.12);
          } else {
            lives--; deadT = 80; sfx("lose");
            J.freeze(16); J.shake(12, 2);
            burst(parts, OX + me.x + 4, OY + me.y + 4, 20, [C.orange, C.yellow, C.white]);
            J.debris(OX + me.x + 4, OY + me.y + 4, 10, [C.orange, C.amber, C.cream], { sp: 1.4, up: 1, g: 0.1, life: 30 });
          }
        }
      });
    };

    var muncher = function (cx, cy, mouth, ang) {
      var opn = Math.abs(Math.sin(mouth * 0.25)) * 0.8;
      for (var yy = -5; yy <= 5; yy++) for (var xx = -5; xx <= 5; xx++) {
        var d2 = xx * xx + yy * yy;
        if (d2 > 26) continue;
        var a = Math.atan2(yy, xx) - ang; a = Math.atan2(Math.sin(a), Math.cos(a));
        if (Math.abs(a) < opn && d2 > 1) continue;
        var col = d2 > 17 ? C.ink : (xx + yy) < -3 ? C.amber : (xx + yy) > 3 ? "#c86a20" : C.orange;
        if (d2 <= 17 && d2 > 12 && xx + yy < -2) col = "#ffd27a";
        dot(cx + xx, cy + yy, col);
      }
      [[-1, -3], [2, -2]].forEach(function (s) {
        var a2 = Math.atan2(s[1], s[0]) - ang; a2 = Math.atan2(Math.sin(a2), Math.cos(a2));
        if (Math.abs(a2) >= opn) dot(cx + s[0], cy + s[1], C.cream);
      });
    };

    G.draw = function () {
      var o = J.offset();
      J.begin();
      img(A.bg, 0, 0);
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
        var ch = grid[r][c], x = OX + c * TS, y = OY + r * TS;
        if (ch === "-") { rect(x, y + 3, TS, 2, C.pink); dot(x + (t >> 3) % 8, y + 3, C.white); }
        else if (ch === ".") { rect(x + 3, y + 3, 2, 2, C.lime); dot(x + 3, y + 3, "#e0ffb0"); dot(x + 4, y + 4, C.green); }
        else if (ch === "o") { if ((t >> 4) % 2 === 0) put(A.chilli, x, y); else put(A.chilli, x, y + 1); }
      }
      if (!deadT || (deadT > 40 && (deadT >> 2) % 2)) {
        var face = me.d[0] || me.d[1] ? me.d : me.face;
        muncher(OX + me.x + 4, OY + me.y + 4, me.mouth, Math.atan2(face[1], face[0]));
      }
      flies.forEach(function (f) {
        var x = OX + f.x - 1, y = OY + f.y, fr = (t >> 2) % 2;
        if (x < OX - 8 || x > OX + COLS * TS) return;
        if (f.st === "eyes") {
          rect(x + 2, y + 2, 3, 3, C.ink); rect(x + 5, y + 2, 3, 3, C.ink); dot(x + 3, y + 3, C.white); dot(x + 6, y + 3, C.white);
          dot(x + 3 + f.d[0], y + 3 + f.d[1], C.navy); dot(x + 6 + f.d[0], y + 3 + f.d[1], C.navy);
          return;
        }
        var spr = f.fr ? (fright < 120 && (t >> 3) % 2 ? A.pale : A.scared) : A.looks[f.i];
        put(spr[fr], x, y);
      });
      J.drawBits();
      // The trays that hide the tunnel.
      rect(OX - 10, OY + 10 * TS - 2, 10, TS + 4, C.ink); rect(OX + COLS * TS, OY + 10 * TS - 2, 10, TS + 4, C.ink);
      // Two oil lamps hanging over the shelves.
      [36, 284].forEach(function (lx) { rect(lx, 50, 1, 6, C.ink); rect(lx - 3, 56, 7, 2, C.gold); rect(lx - 2, 58, 5, 5, C.amber); rect(lx - 1, 59, 2, 3, "#fff0a0"); rect(lx - 3, 63, 7, 1, C.gold); });
      J.end();
      // A dark pantry: the bun carries its own warm light, the lamps flicker, chillies smoulder.
      light.begin(0.42, 0.38, 0.6, o[0], o[1]);
      var mx = OX + me.x + 4, my = OY + me.y + 4;
      if (!deadT || deadT > 40) light.add(mx, my, 64, warm, 1 + (fright ? 0.3 : 0));
      [36, 284].forEach(function (lx, i) { light.add(lx, 60, 76, warm, 0.8 + Math.sin(ft * 0.23 + i * 3) * 0.05 + (hash(ft >> 2, i) > 0.92 ? -0.15 : 0)); });
      for (var r2 = 0; r2 < ROWS; r2++) for (var c2 = 0; c2 < COLS; c2++) if (grid[r2][c2] === "o") light.add(OX + c2 * TS + 4, OY + r2 * TS + 4, 26, redL, 0.7 + Math.sin(ft * 0.1 + c2) * 0.2);
      light.add(OX + 10.5 * TS, OY + 9 * TS + 4, 22, pinkL, 0.6);
      flies.forEach(function (f) {
        if (f.st === "home" || f.st === "in") return;
        var fx = OX + f.x + 4, fy = OY + f.y + 4;
        light.add(fx, fy, f.fr ? 22 : 16, f.fr ? cool : f.st === "eyes" ? white : [[1, 0.3, 0.3], [1, 0.5, 0.8], [0.3, 1, 1], [1, 0.6, 0.3]][f.i], f.fr ? 0.7 : 0.4);
      });
      glows.forEach(function (g) { light.add(g.x, g.y, g.r, g.col, g.k * g.life / g.max); });
      light.render(0.5);
      J.begin();
      breath.forEach(function (b) { rect(b.x, b.y, b.life > 6 ? 2 : 1, b.life > 6 ? 2 : 1, b.life > 8 ? C.yellow : b.life > 4 ? C.orange : C.red); });
      drawParts(parts);
      J.drawPops();
      J.end();
      drawLogo("Pantry Maze", W / 2, 2, [C.white, C.lime, C.grass3, C.green], 2, C.moss);
      stat("score", G.score, 4, 24, 68);
      stat("peas left", peas, 4, 74, 68, C.lime);
      panel(248, 24, 68, 26);
      text("lives", 282, 30, C.silver, { font: "small", align: "c" });
      for (var i = 0; i < lives; i++) put(A.life, 266 + i * 10, 38);
      if (fright) {
        panel(248, 74, 68, 26);
        text("flies flee!", 282, 80, C.aqua, { font: "small", align: "c" });
        rect(256, 90, 52, 4, C.ink); rect(257, 91, 50 * fright / 420, 2, C.aqua);
      }
      if (startT) text("ready!", OX + 10.5 * TS, OY + 12 * TS + 1, C.yellow, { align: "c", outline: true });
      J.overlay();
    };
    return G;
  };

  return { jungle: jungleGame, storm: stormGame, oven: ovenGame, dash: dashGame, maze: mazeGame };
};
