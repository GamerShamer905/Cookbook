// Pantry Island, a secret. Reload a page five times in a row (site.js counts) and the screen
// switches off and back on as a little island with five challenges in retro styles. This file is
// the engine, the art kit, the island, and the title, dialog and result screens; the five
// challenges live in island-games.js, loaded first. Everything is drawn on a 320x180 canvas:
// sprites are drawn as letter grids and outlined, the island's ground is painted pixel by pixel
// once (with four frames of moving sea), and text uses two bitmap fonts made here.
(function () {
  "use strict";
  if (window.pantryIsland) { window.pantryIsland.open(); return; }
  var me = document.currentScript;

  var W = 320, H = 180, STEP = 1000 / 60;
  var still = matchMedia("(prefers-reduced-motion: reduce)");
  var coarse = matchMedia("(pointer: coarse)");

  // ---- palette: ramps, light to dark, for shading
  var C = {
    ink: "#1a1020", night: "#1a1c3a", navy: "#253064", navy2: "#33427e", navy3: "#4a5ca0",
    white: "#fff8e8", cream: "#f6e2b0", silver: "#c2c3c7", grey: "#8b8698", slate: "#5f574f",
    red: "#e83b3b", wine: "#9c2232", orange: "#f6913d", yellow: "#ffd541", amber: "#ffb43c", gold: "#c98a1e",
    skin: "#f7c19b", tan: "#e0956a", brown: "#9a5a2e", bark: "#5a3420", bark2: "#3a2116", wood: "#b87a44", wood2: "#d9a066",
    lime: "#a8e05c", grass3: "#7acc4a", green: "#5bb83c", leaf: "#3a8a34", jungle: "#1f5c2e", moss: "#123d26",
    foam: "#e8fbff", aqua: "#8eeae0", shallow: "#46c6d2", sea: "#2b9ad2", mid: "#2274c4", deep: "#1b55a2", abyss: "#163e80",
    sand: "#f2d58c", sand2: "#e0bb6c", wet: "#c99f5a", cliff: "#8a5530", cliff2: "#5e3620",
    purple: "#8b52c8", lilac: "#b07ae8", plum: "#55306e", pink: "#ff7aa8", rose: "#c84a7a", sky: "#86c8ff", sky2: "#c4e6ff",
    stone: "#b8ad9c", stone2: "#938878", stone3: "#d6ccba", path: "#d9b47c", path2: "#c49a62", path3: "#e8cc96"
  };
  var INK = {
    k: C.ink, w: C.white, a: C.silver, A: C.grey, s: C.skin, t: C.tan, n: C.pink, R: C.wine, r: C.red, o: C.orange,
    y: C.yellow, Y: C.amber, O: C.gold, c: C.cream, b: C.brown, h: C.bark, z: C.bark2, i: C.wood, I: C.wood2,
    d: C.sand, D: C.sand2, g: C.green, G: C.leaf, j: C.jungle, m: C.moss, l: C.lime, e: C.sea, E: C.deep, f: C.foam,
    q: C.aqua, u: C.sky, p: C.purple, P: C.plum, L: C.navy, N: C.navy2, x: C.slate, v: C.lilac
  };

  // ---- small maths
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[(Math.random() * a.length) | 0]; };
  var hash = function (x, y) {
    var h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  var vnoise = function (x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var bayer = function (x, y) { return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; };
  var hits = function (a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; };
  var clear = function (o) { for (var k in o) delete o[k]; };
  var rgbCache = {};
  var rgb = function (hex) {
    if (rgbCache[hex]) return rgbCache[hex];
    var n = parseInt(hex.slice(1), 16);
    return (rgbCache[hex] = [n >> 16, (n >> 8) & 255, n & 255]);
  };

  // ---- drawing on the current context (paint() swaps it for an offscreen one)
  var ctx;
  var mk = function (w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  var rect = function (x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  var dot = function (x, y, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  var ellipse = function (cx, cy, rx, ry, col) {
    ctx.fillStyle = col;
    for (var dy = -ry; dy <= ry; dy++) {
      var dx = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.0001))));
      ctx.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1);
    }
  };
  var disc = function (cx, cy, r, col) { ellipse(cx, cy, r, r, col); };
  var shadow = function (cx, cy, rx, ry, a) {
    ctx.globalAlpha = a || 0.3;
    ellipse(cx, cy, rx, ry || Math.max(1, Math.round(rx / 2.6)), C.ink);
    ctx.globalAlpha = 1;
  };
  var alpha = function (a) { ctx.globalAlpha = a; };
  var img = function (c, x, y) { ctx.drawImage(c, Math.round(x), Math.round(y)); };
  var flipOf = function (c) {
    var f = mk(c.width, c.height), g = f.getContext("2d");
    g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
    return f;
  };
  // A 1px outline around every solid pixel: what makes small sprites read.
  var outline = function (src, col) {
    var w = src.width, h = src.height, c = mk(w + 2, h + 2), g = c.getContext("2d");
    var sd = src.getContext("2d").getImageData(0, 0, w, h).data, im = g.createImageData(w + 2, h + 2), d = im.data, v = rgb(col || C.ink);
    var on = function (x, y) { return x >= 0 && y >= 0 && x < w && y < h && sd[(y * w + x) * 4 + 3] > 100; };
    for (var y = -1; y <= h; y++) for (var x = -1; x <= w; x++) {
      if (on(x, y)) continue;
      if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) {
        var i = ((y + 1) * (w + 2) + x + 1) * 4;
        d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    g.drawImage(src, 1, 1);
    c.ox = 1;
    return c;
  };
  var finish = function (c, ol) {
    var out = ol === false ? c : outline(c, ol);
    if (ol === false) out.ox = 0;
    out.flip = flipOf(out);
    out.flip.ox = out.ox;
    return out;
  };
  // Draw with the usual helpers into a new canvas.
  var paint = function (w, h, fn, ol) {
    var c = mk(w, h), prev = ctx;
    ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    fn();
    ctx = prev;
    return finish(c, ol);
  };
  // Pixel by pixel: fn(x, y) gives a colour or nothing.
  var pixels = function (w, h, fn) {
    var c = mk(w, h), g = c.getContext("2d"), im = g.createImageData(w, h), d = im.data;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var col = fn(x, y);
      if (!col) continue;
      var v = rgb(col), i = (y * w + x) * 4;
      d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    c.ox = 0;
    return c;
  };
  // A vertical gradient, dithered between neighbouring colours.
  var gradient = function (w, h, cols) {
    return pixels(w, h, function (x, y) {
      var t = (y / Math.max(1, h - 1)) * (cols.length - 1), i = Math.floor(t), f = t - i;
      if (i >= cols.length - 1) return cols[cols.length - 1];
      return bayer(x, y) < f ? cols[i + 1] : cols[i];
    });
  };
  var sprite = function (rows, map, ol) {
    var m = Object.assign({}, INK, map || {}), w = 0, h = rows.length;
    rows.forEach(function (r) { w = Math.max(w, r.length); });
    var c = mk(w, h), g = c.getContext("2d");
    rows.forEach(function (row, y) {
      for (var x = 0; x < row.length; x++) {
        var ch = row[x];
        if (!ch || ch === "." || ch === " ") continue;
        g.fillStyle = m[ch] || C.ink;
        g.fillRect(x, y, 1, 1);
      }
    });
    return finish(c, ol === undefined ? C.ink : ol);
  };
  var put = function (spr, x, y, flip) {
    var o = spr.ox || 0;
    ctx.drawImage(flip ? spr.flip : spr, Math.round(x) - o, Math.round(y) - o);
  };
  var putScaled = function (spr, x, y, s, flip) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(s, s);
    put(spr, 0, 0, flip);
    ctx.restore();
  };

  // ---- two bitmap fonts: 5x7 for words, 3x5 for small print. Proportional.
  var BIG = {
    A: "01110 10001 10001 11111 10001 10001 10001", B: "11110 10001 10001 11110 10001 10001 11110",
    C: "01110 10001 10000 10000 10000 10001 01110", D: "11100 10010 10001 10001 10001 10010 11100",
    E: "11111 10000 10000 11110 10000 10000 11111", F: "11111 10000 10000 11110 10000 10000 10000",
    G: "01110 10001 10000 10111 10001 10001 01111", H: "10001 10001 10001 11111 10001 10001 10001",
    I: "01110 00100 00100 00100 00100 00100 01110", J: "00111 00010 00010 00010 00010 10010 01100",
    K: "10001 10010 10100 11000 10100 10010 10001", L: "10000 10000 10000 10000 10000 10000 11111",
    M: "10001 11011 10101 10101 10001 10001 10001", N: "10001 10001 11001 10101 10011 10001 10001",
    O: "01110 10001 10001 10001 10001 10001 01110", P: "11110 10001 10001 11110 10000 10000 10000",
    Q: "01110 10001 10001 10001 10101 10010 01101", R: "11110 10001 10001 11110 10100 10010 10001",
    S: "01111 10000 10000 01110 00001 00001 11110", T: "11111 00100 00100 00100 00100 00100 00100",
    U: "10001 10001 10001 10001 10001 10001 01110", V: "10001 10001 10001 10001 10001 01010 00100",
    W: "10001 10001 10001 10101 10101 10101 01010", X: "10001 10001 01010 00100 01010 10001 10001",
    Y: "10001 10001 10001 01010 00100 00100 00100", Z: "11111 00001 00010 00100 01000 10000 11111",
    0: "01110 10001 10011 10101 11001 10001 01110", 1: "00100 01100 00100 00100 00100 00100 01110",
    2: "01110 10001 00001 00010 00100 01000 11111", 3: "11111 00010 00100 00010 00001 10001 01110",
    4: "00010 00110 01010 10010 11111 00010 00010", 5: "11111 10000 11110 00001 00001 10001 01110",
    6: "00110 01000 10000 11110 10001 10001 01110", 7: "11111 00001 00010 00100 01000 01000 01000",
    8: "01110 10001 10001 01110 10001 10001 01110", 9: "01110 10001 10001 01111 00001 00010 01100",
    ".": "00000 00000 00000 00000 00000 00000 00100", ",": "00000 00000 00000 00000 00000 00100 01000",
    "!": "00100 00100 00100 00100 00100 00000 00100", "?": "01110 10001 00001 00010 00100 00000 00100",
    ":": "00000 00100 00000 00000 00000 00100 00000", "-": "00000 00000 00000 01110 00000 00000 00000",
    "'": "00100 00100 00000 00000 00000 00000 00000", "/": "00001 00010 00010 00100 01000 01000 10000",
    "+": "00000 00100 00100 11111 00100 00100 00000", "(": "00010 00100 01000 01000 01000 00100 00010",
    ")": "01000 00100 00010 00010 00010 00100 01000", ">": "01000 00100 00010 00001 00010 00100 01000",
    "<": "00010 00100 01000 10000 01000 00100 00010", "&": "01100 10010 10100 01000 10101 10010 01101",
    "=": "00000 00000 11111 00000 11111 00000 00000", "%": "11000 11001 00010 00100 01000 10011 00011"
  };
  var SMALL = {
    A: "010 101 111 101 101", B: "110 101 110 101 110", C: "011 100 100 100 011", D: "110 101 101 101 110",
    E: "111 100 110 100 111", F: "111 100 110 100 100", G: "011 100 101 101 011", H: "101 101 111 101 101",
    I: "111 010 010 010 111", J: "001 001 001 101 010", K: "101 101 110 101 101", L: "100 100 100 100 111",
    M: "101 111 111 101 101", N: "110 101 101 101 101", O: "010 101 101 101 010", P: "110 101 110 100 100",
    Q: "010 101 101 110 011", R: "110 101 110 101 101", S: "011 100 010 001 110", T: "111 010 010 010 010",
    U: "101 101 101 101 111", V: "101 101 101 010 010", W: "101 101 111 111 101", X: "101 101 010 101 101",
    Y: "101 101 010 010 010", Z: "111 001 010 100 111",
    0: "111 101 101 101 111", 1: "010 110 010 010 111", 2: "110 001 010 100 111", 3: "111 001 011 001 111",
    4: "101 101 111 001 001", 5: "111 100 110 001 110", 6: "011 100 111 101 111", 7: "111 001 010 010 010",
    8: "111 101 111 101 111", 9: "111 101 111 001 110",
    ".": "000 000 000 000 010", ",": "000 000 000 010 100", "!": "010 010 010 000 010", "?": "111 001 011 000 010",
    ":": "000 010 000 010 000", "-": "000 000 111 000 000", "'": "010 010 000 000 000", "/": "001 001 010 100 100",
    "+": "000 010 111 010 000", "(": "001 010 010 010 001", ")": "100 010 010 010 100", ">": "100 110 111 110 100",
    "<": "001 011 111 011 001", "=": "000 111 000 111 000", "%": "101 001 010 100 101", "&": "010 101 010 101 011"
  };
  var parseFont = function (src, h, sp) {
    var f = { h: h, sp: sp, g: {} };
    Object.keys(src).forEach(function (ch) {
      var rows = src[ch].split(" "), min = 9, max = -1, px = [];
      rows.forEach(function (r) { for (var x = 0; x < r.length; x++) if (r[x] === "1") { min = Math.min(min, x); max = Math.max(max, x); } });
      rows.forEach(function (r, y) { for (var x = 0; x < r.length; x++) if (r[x] === "1") px.push([x - min, y]); });
      f.g[ch] = { w: max - min + 1, px: px };
    });
    return f;
  };
  var FONTS = { big: parseFont(BIG, 7, 3), small: parseFont(SMALL, 5, 2) };
  var measure = function (s, font, sc) {
    var F = FONTS[font || "big"], w = 0;
    s = String(s).toUpperCase();
    for (var i = 0; i < s.length; i++) { var g = F.g[s[i]]; w += (g ? g.w : F.sp) + 1; }
    return Math.max(0, (w - 1) * (sc || 1));
  };
  var textCache = {}, textCount = 0;
  var textImg = function (s, col, font, sc, ol, sh) {
    var key = s + "|" + col + "|" + font + "|" + sc + "|" + ol + "|" + sh;
    if (textCache[key]) return textCache[key];
    if (++textCount > 700) { textCache = {}; textCount = 0; }
    var F = FONTS[font], tw = measure(s, font, sc), pad = ol ? 1 : 0, sd = sh ? sc : 0;
    var c = mk(Math.max(1, tw + pad * 2 + sd), F.h * sc + pad * 2 + sd), g = c.getContext("2d");
    var draw = function (ox, oy, colr) {
      g.fillStyle = colr;
      var x = ox;
      for (var i = 0; i < s.length; i++) {
        var gl = F.g[s[i]];
        if (!gl) { x += (F.sp + 1) * sc; continue; }
        for (var p = 0; p < gl.px.length; p++) g.fillRect(x + gl.px[p][0] * sc, oy + gl.px[p][1] * sc, sc, sc);
        x += (gl.w + 1) * sc;
      }
    };
    if (sh) draw(pad + sc, pad + sc, sh);
    if (ol) for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) if (dx || dy) draw(pad + dx, pad + dy, ol);
    draw(pad, pad, col);
    c.pad = pad; c.tw = tw;
    textCache[key] = c;
    return c;
  };
  // Name the keys you actually have: Z and X on a keyboard, A and B on the touch pad.
  var keys = function (s) {
    if (!coarse.matches) return s;
    return s.replace(/ +ESC LEAVE/g, "").replace(/ +M SOUND/g, "").replace(/ARROWS OR MOUSE/g, "PAD OR DRAG")
      .replace(/ARROWS/g, "PAD").replace(/\bZ\b/g, "A").replace(/\bX\b/g, "B").replace(/ OR ENTER/g, "");
  };
  // text(s, x, y, colour, {font, scale, align, outline, shadow})
  var text = function (s, x, y, col, o) {
    o = o || {};
    s = keys(String(s).toUpperCase());
    var img2 = textImg(s, col, o.font || "big", o.scale || 1, o.outline === true ? C.ink : o.outline || "", o.shadow === true ? C.ink : o.shadow || "");
    if (o.align === "c") x -= img2.tw / 2; else if (o.align === "r") x -= img2.tw;
    ctx.drawImage(img2, Math.round(x) - img2.pad, Math.round(y) - img2.pad);
    return img2.tw;
  };
  var wrap = function (s, max) {
    var out = [], line = "";
    s.split(" ").forEach(function (w) {
      var next = line ? line + " " + w : w;
      if (measure(next, "big", 1) > max && line) { out.push(line); line = w; } else line = next;
    });
    if (line) out.push(line);
    return out;
  };
  // Banded lettering for big titles: a lit top, a warm middle, a deep base, then a 2px outline and a drop.
  var logoCache = {};
  var logo = function (s, bands, sc, drop) {
    var key = s + bands.join() + sc + drop;
    if (logoCache[key]) return logoCache[key];
    var base = textImg(s, "#ffffff", "big", sc, "", "");
    var c = mk(base.width, base.height), g = c.getContext("2d");
    g.drawImage(base, 0, 0);
    g.globalCompositeOperation = "source-atop";
    var bh = base.height / bands.length;
    bands.forEach(function (b, i) { g.fillStyle = b; g.fillRect(0, Math.round(i * bh), c.width, Math.ceil(bh)); });
    var o = outline(outline(c, C.ink), C.ink);
    var out = mk(o.width + sc, o.height + sc), go = out.getContext("2d");
    if (drop) {
      var sh = mk(o.width, o.height), gs2 = sh.getContext("2d");
      gs2.drawImage(o, 0, 0); gs2.globalCompositeOperation = "source-in"; gs2.fillStyle = drop; gs2.fillRect(0, 0, o.width, o.height);
      go.drawImage(sh, sc, sc);
    }
    go.drawImage(o, 0, 0);
    logoCache[key] = out;
    return out;
  };
  var drawLogo = function (s, x, y, bands, sc, drop) {
    var l = logo(keys(s.toUpperCase()), bands, sc, drop);
    ctx.drawImage(l, Math.round(x - l.width / 2), Math.round(y));
    return l;
  };

  // ---- interface pieces
  // A framed panel: dark rim, a cream bevel, a navy (or wood, or plum) field with its own light and shade.
  var panel = function (x, y, w, h, kind) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    var wood = kind === "wood", plum = kind === "plum";
    var fill = wood ? C.wood : plum ? C.plum : C.navy, hi = wood ? C.wood2 : plum ? C.purple : C.navy2, lo = wood ? C.brown : plum ? "#3c2050" : "#1c2450";
    rect(x + 1, y, w - 2, h, C.ink); rect(x, y + 1, w, h - 2, C.ink);
    rect(x + 1, y + 1, w - 2, h - 2, wood ? C.bark : C.cream);
    rect(x + 2, y + 2, w - 4, h - 4, C.ink);
    rect(x + 3, y + 3, w - 6, h - 6, fill);
    rect(x + 3, y + 3, w - 6, 1, hi); rect(x + 3, y + 3, 1, h - 6, hi);
    rect(x + 3, y + h - 4, w - 6, 1, lo); rect(x + w - 4, y + 3, 1, h - 6, lo);
    if (wood) for (var gy = y + 6; gy < y + h - 5; gy += 4) for (var gx = x + 5; gx < x + w - 6; gx += 2) if (hash(gx, gy) < 0.35) dot(gx, gy, C.brown);
    [[x + 2, y + 2], [x + w - 3, y + 2], [x + 2, y + h - 3], [x + w - 3, y + h - 3]].forEach(function (p) { dot(p[0], p[1], wood ? C.amber : C.gold); });
  };
  var keycap = function (label, x, y) {
    label = keys(String(label).toUpperCase());
    var w = Math.max(9, measure(label, "small", 1) + 6);
    rect(x + 1, y, w - 2, 10, C.ink); rect(x, y + 1, w, 8, C.ink);
    rect(x + 1, y + 1, w - 2, 7, C.cream); rect(x + 1, y + 7, w - 2, 2, C.sand2); rect(x + 1, y + 1, w - 2, 1, C.white);
    text(label, x + w / 2, y + 2, C.ink, { font: "small", align: "c" });
    return w;
  };
  // "[Z] play   [X] later": keycaps followed by what they do. Keys a touch pad lacks are left out.
  var prompts = function (list, x, y, col, align) {
    var parts = list.map(function (p) { return { k: keys(String(p[0]).toUpperCase()), t: p[1] }; })
      .filter(function (p) { return !(coarse.matches && (p.k === "ESC" || p.k === "M")); });
    var total = 0;
    parts.forEach(function (p, i) { total += Math.max(9, measure(p.k, "small", 1) + 6) + 3 + measure(keys(p.t.toUpperCase()), "big", 1) + (i < parts.length - 1 ? 10 : 0); });
    var cx = align === "r" ? x - total : align === "c" ? x - total / 2 : x;
    parts.forEach(function (p) {
      cx += keycap(p.k, cx, y - 1) + 3;
      cx += text(p.t, cx, y, col || C.white, { outline: true }) + 10;
    });
  };
  var ribbon = function (cx, y, label, col, dark) {
    var w = measure(keys(label.toUpperCase()), "big", 1) + 16;
    var x = Math.round(cx - w / 2);
    rect(x - 6, y + 3, 8, 10, dark); rect(x + w - 2, y + 3, 8, 10, dark);
    rect(x - 7, y + 4, 1, 8, C.ink); rect(x + w + 6, y + 4, 1, 8, C.ink);
    rect(x - 6, y + 2, 6, 1, C.ink); rect(x - 6, y + 13, 6, 1, C.ink); rect(x + w, y + 2, 6, 1, C.ink); rect(x + w, y + 13, 6, 1, C.ink);
    rect(x - 5, y + 7, 2, 2, C.ink); rect(x + w + 3, y + 7, 2, 2, C.ink);
    rect(x, y, w, 12, C.ink); rect(x + 1, y + 1, w - 2, 10, col); rect(x + 1, y + 1, w - 2, 1, "rgba(255,255,255,0.35)"); rect(x + 1, y + 9, w - 2, 2, dark);
    text(label, cx, y + 3, C.white, { align: "c", outline: C.ink });
  };

  // ---- sound: square-wave blips made on the spot
  var ac = null, muted = false, lastSfx = {}, pm = 1;
  try { muted = localStorage.getItem("cookbook:island-mute") === "1"; } catch (e) {}
  var audio = function () {
    if (ac || muted) return ac;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
    return ac;
  };
  var tone = function (f1, f2, dur, type, vol, when) {
    var t = ac.currentTime + (when || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(f1 * pm, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2 * pm), t + dur);
    g.gain.setValueAtTime(vol || 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  };
  // White noise with a falling envelope; a low-pass makes it a rumble rather than a hiss.
  var noise = function (dur, vol, lp, when) {
    var n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = ac.createBufferSource(), g = ac.createGain(), out = g;
    g.gain.value = vol || 0.12;
    s.buffer = b; s.connect(g);
    if (lp) { var f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp * pm; g.connect(f); out = f; }
    out.connect(ac.destination); s.start(ac.currentTime + (when || 0));
  };
  var SFX = {
    shoot: function () { tone(880, 330, 0.05, "square", 0.025); },
    jump: function () { tone(260, 620, 0.12, "square", 0.04); },
    hit: function () { tone(220, 50, 0.2, "sawtooth", 0.06); noise(0.12, 0.08); },
    boom: function () { noise(0.4, 0.16); tone(120, 30, 0.35, "triangle", 0.12); },
    pop: function () { tone(660, 990, 0.06, "square", 0.04); },
    coin: function () { tone(988, 988, 0.06, "square", 0.04); tone(1319, 1319, 0.12, "square", 0.04, 0.06); },
    power: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, f, 0.07, "square", 0.04, i * 0.06); }); },
    blip: function () { tone(1200, 1200, 0.03, "square", 0.02); },
    select: function () { tone(440, 880, 0.08, "square", 0.04); },
    hop: function () { tone(500, 800, 0.05, "triangle", 0.06); },
    bounce: function () { tone(330, 330, 0.04, "square", 0.04); },
    brick: function () { tone(740, 520, 0.05, "square", 0.04); },
    eat: function () { tone(400, 600, 0.03, "triangle", 0.05); },
    win: function () { [523, 659, 784, 659, 784, 1047].forEach(function (f, i) { tone(f, f, 0.12, "square", 0.045, i * 0.11); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, f * 0.97, 0.16, "triangle", 0.08, i * 0.15); }); },
    talk: function () { tone(700 + Math.random() * 200, 600, 0.02, "square", 0.015); },
    crunch: function () { noise(0.07, 0.07, 2600); tone(520, 260, 0.05, "square", 0.03); },
    sizzle: function () { noise(0.22, 0.035, 5200); },
    thunder: function () { noise(1.1, 0.2, 420); noise(0.5, 0.1, 900, 0.12); },
    splash: function () { noise(0.25, 0.1, 1800); tone(300, 90, 0.18, "sine", 0.06); },
    squish: function () { tone(180, 60, 0.16, "sawtooth", 0.06); noise(0.1, 0.06, 1200); },
    land: function () { tone(140, 70, 0.06, "triangle", 0.06); },
    clear: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, f, 0.09, "square", 0.04, i * 0.05); }); noise(0.4, 0.05, 6000, 0.2); }
  };
  // Pitch is a multiplier, so a combo can climb a scale: 1, 1.06, 1.12...
  var sfx = function (name, pitch) {
    if (muted || !ac) return;
    var now = performance.now(), key = name + (pitch ? (pitch * 100 | 0) : "");
    if (lastSfx[key] && now - lastSfx[key] < 45) return;
    lastSfx[key] = now;
    pm = pitch || 1;
    try { SFX[name](); } catch (e) {}
    pm = 1;
  };

  // ---- particles, shared by every scene
  var burst = function (list, x, y, n, cols, sp) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = Math.random() * (sp || 1.6);
      list.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 14 + ((Math.random() * 22) | 0), col: cols[i % cols.length] });
    }
  };
  var puff = function (list, x, y, n, col) {
    for (var i = 0; i < n; i++) list.push({ x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: rnd(-0.4, 0.4), vy: rnd(-0.6, -0.1), life: 20 + ((Math.random() * 16) | 0), col: col, r: 3 });
  };
  var stepParts = function (list) {
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      p.x += p.vx; p.y += p.vy; p.vy += p.g || 0;
      if (--p.life <= 0) list.splice(i, 1);
    }
  };
  var drawParts = function (list, ox, oy) {
    ox = ox || 0; oy = oy || 0;
    list.forEach(function (p) {
      if (p.r) { var r = Math.max(1, Math.round(p.r * Math.min(1, p.life / 16))); disc(p.x - ox, p.y - oy, r, p.col); return; }
      var s = p.life > 12 ? 2 : 1;
      rect(p.x - ox, p.y - oy, s, s, p.col);
    });
  };

  // ---- saving
  var SAVE = "cookbook:island";
  var save = { won: {}, best: {}, ended: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE)) || {}); } catch (e) {}
  var persist = function () { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} };

  // ---- input: held keys, and keys pressed since the last step. Both objects are kept (and shared
  // with the challenges), only emptied.
  var held = {}, hit = {}, pointer = { x: -1, on: false };
  var KEYMAP = {
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
    KeyZ: "a", KeyJ: "a", Space: "a", KeyX: "b", KeyK: "b", Enter: "start", KeyP: "start", Escape: "back", KeyM: "mute"
  };
  var press = function (a) { if (!held[a]) hit[a] = true; held[a] = true; audio(); if (ac && ac.state === "suspended") ac.resume(); };
  var lift = function (a) { held[a] = false; };

  // ===================================================================================
  // Art: people, things, emblems
  // ===================================================================================
  var ART = null;
  // The chef and the champions share a 12x16 body; hats and colours change.
  var HEAD_CHEF = ["....wwww....", "...wwwwwa...", "..wwwwwwwa..", "..wwwwwwwa..", "..aaaaaaaa.."];
  var FACE = ["..ssssssst..", "..ssksskst..", "..snssssnt..", "...ssRRst..."];
  var BACK = ["..hhhhhhhh..", "..hhhhhhhh..", "..hhhhhhhh..", "...hhhhhh..."];
  var BODY = ["..BBBBBBBb..", ".sBBBXXBBbs.", ".sBBBBBBBbs.", "..BBBBBBBb.."];
  var BODY_BACK = ["..BBBBBBBb..", ".sBBBBBBBbs.", ".sBBBBBBBbs.", "..BBBBBBBb.."];
  var LEGS = [["..LLLLLLLL..", "..LLL..LLL..", "..kkk..kkk.."], ["..LLLLLLLL..", "..LLL...LL..", "..kkk...kk.."], ["..LLLLLLLL..", "..LL...LLL..", "..kk...kkk.."]];
  var SIDE_FACE = ["..hhsssss...", "..hhssskss..", "..hhssssnst.", "...hsssRs..."];
  var SIDE_BODY = ["...BBBBBb...", "...BBBXXb...", "...BBBBBss..", "...BBBBBb..."];
  var SIDE_LEGS = [["...LLLLLL...", "...LL..LL...", "...kk..kk..."], ["...LLLLLL...", "..LL....LL..", "..kk....kk.."], ["...LLLLLL...", "....LLLL....", "....kkkk...."]];
  var person = function (head, map) {
    var m = Object.assign({ B: C.white, b: C.silver, X: C.red, L: C.navy, h: C.bark }, map);
    var out = { down: [], up: [], side: [], blink: null };
    for (var f = 0; f < 3; f++) {
      out.down.push(sprite(head.concat(FACE, BODY, LEGS[f]), m));
      out.up.push(sprite(head.concat(BACK, BODY_BACK, LEGS[f]), m));
      out.side.push(sprite(head.concat(SIDE_FACE, SIDE_BODY, SIDE_LEGS[f]), m));
    }
    out.blink = sprite(head.concat(["..ssssssst..", "..sstsstst..", "..snssssnt..", "...ssRRst..."], BODY, LEGS[0]), m);
    return out;
  };

  var buildArt = function () {
    var A = {};
    A.chef = person(HEAD_CHEF, {});
    A.gold = person(HEAD_CHEF, { w: C.yellow, a: C.amber, s: C.amber, t: C.gold, B: C.yellow, b: C.gold, X: C.amber, L: C.gold, k: C.gold, R: C.gold, n: C.amber, h: C.gold });
    A.champs = {
      jungle: person(["............", "...GGGGGG...", "..GGgggGGG..", ".jGGGGGGGGj.", "..jjjjjjjj.."], { B: C.leaf, b: C.jungle, X: C.orange, L: C.bark, s: C.tan, t: C.brown }),
      storm: person(["............", "...bbbbbb...", "..bbbbbbbb..", "..bffbbffb..", "..bbbbbbbb.."], { B: C.brown, b: C.bark, X: C.red, L: C.navy }),
      oven: person([".....aa.....", "....aAAa....", "..aaaaaaaa..", "..aAaaaaAa..", "..aaaaaaaa.."], { B: C.wine, b: C.rose, X: C.white, L: C.ink }),
      dash: person([".....cc.....", "...cDccDc...", "..cccccccc..", "..cccccccc..", "..ccccccDc.."], { s: C.cream, t: C.sand2, B: C.red, b: C.wine, X: C.yellow, L: C.cream }),
      maze: person(["....ll......", "..gggggggg..", ".gggggggggG.", "..GGGGGGGG..", "............"], { B: C.purple, b: C.plum, X: C.lime, L: C.plum })
    };
    A.bubble = sprite(["..wwwww..", ".wwwrwww.", ".wwwrwww.", ".wwwrwww.", ".wwwwwww.", ".wwwrwww.", "..wwwww..", "...ww....", "...w....."]);

    // Trophies: a polished cup, or a dull outline of one still to win.
    var cup = function (on) {
      var b = on ? [C.yellow, C.amber, C.gold, C.white, C.brown] : [C.slate, C.slate, C.bark2, C.grey, C.bark2];
      return paint(13, 14, function () {
        rect(0, 1, 2, 1, b[1]); rect(0, 2, 1, 3, b[1]); rect(1, 5, 2, 1, b[1]);
        rect(11, 1, 2, 1, b[2]); rect(12, 2, 1, 3, b[2]); rect(10, 5, 2, 1, b[2]);
        var widths = [9, 9, 9, 9, 7, 5, 3];
        widths.forEach(function (wd, r) { var x0 = 2 + (9 - wd) / 2; rect(x0, r, wd, 1, b[0]); if (r > 0 && r < 5) { rect(x0, r, 2, 1, b[3]); rect(x0 + wd - 2, r, 2, 1, b[2]); } });
        rect(2, 0, 9, 1, b[1]);
        rect(5, 7, 3, 2, b[1]); rect(3, 9, 7, 2, b[0]); rect(3, 9, 7, 1, b[3]);
        rect(2, 11, 9, 3, b[4]); rect(4, 12, 5, 1, on ? C.amber : C.slate);
      }, C.ink);
    };
    A.cup = cup(true); A.noCup = cup(false);
    A.miniCup = sprite(["y.yYy.y", "yyywyyy", ".yywYy.", "..yYy..", "...O...", "..OOO..", ".bbbbb."]);
    A.miniNo = sprite(["x.xxx.x", "xxxxxxx", ".xxxxx.", "..xxx..", "...x...", "..xxx..", ".zzzzz."]);

    // Emblems for the five stalls.
    A.emblem = {
      jungle: paint(12, 12, function () {
        for (var i = 0; i < 9; i++) { rect(2 + i, 9 - i, 2, 2, i % 2 ? C.green : C.leaf); dot(3 + i, 8 - i, C.lime); }
        for (i = 1; i < 8; i += 2) { rect(1 + i, 6 - i, 1, 3, C.leaf); rect(4 + i, 10 - i, 3, 1, C.jungle); }
        rect(1, 10, 2, 2, C.brown);
      }, C.ink),
      storm: sprite(["....g....", "...ggG...", "...rRr...", "..rwrrr..", "..rwrrr..", ".rrrrrrr.", "rrRrrrRrr", "rR.rrr.Rr", "...yoy..."]),
      oven: paint(12, 12, function () {
        ellipse(6, 8, 5, 4, C.red); ellipse(6, 7, 3, 4, C.orange); ellipse(6, 7, 1, 2, C.yellow);
        rect(5, 1, 2, 3, C.orange); rect(2, 3, 2, 3, C.red); rect(8, 2, 2, 3, C.red); dot(6, 0, C.yellow);
      }, C.ink),
      dash: sprite(["....cc....", "..cwcDc...", ".cccccccc.", "cckcccckcc", "cncccccncc", "ccccRRcccc", ".DDDDDDDD."]),
      maze: paint(13, 9, function () {
        ellipse(6, 4, 6, 3, C.leaf); ellipse(6, 3, 5, 2, C.green);
        [2, 5, 8].forEach(function (x) { disc(x + 1, 4, 1, C.lime); dot(x, 3, C.white); });
        rect(11, 1, 2, 1, C.leaf); dot(12, 0, C.leaf);
      }, C.ink)
    };

    // Trees, bushes, rocks.
    var palm = function (lean, sway) {
      return paint(28, 34, function () {
        var bx = 13;
        for (var i = 0; i <= 21; i++) {
          var k = i / 21, x = Math.round(bx + lean * Math.pow(k, 1.6) * 5), y = 33 - i;
          rect(x, y, 3, 1, C.wood); dot(x, y, C.wood2); dot(x + 2, y, C.brown);
          if (i % 3 === 0) { rect(x, y, 3, 1, C.brown); dot(x + 2, y, C.bark); }
        }
        var cx = Math.round(bx + 1 + lean * 5), cy = 12;
        var fronds = [[-3.2, 9, 1], [-2.75, 11, 0], [-2.25, 10, 1], [-1.65, 8, 0], [-1.0, 10, 1], [-0.5, 11, 0], [0.05, 9, 1]];
        fronds.forEach(function (fd) {
          var a = fd[0] + sway * 0.07, L = fd[1];
          for (var s = 1; s <= L; s++) {
            var px = cx + Math.cos(a) * s, py = cy + Math.sin(a) * s * 0.8 + s * s * 0.05;
            rect(px, py, 2, 2, fd[2] ? C.leaf : C.green);
            dot(px, py, C.lime);
            if (s > 2 && s % 2 === 0) { dot(px - Math.sin(a), py + 2, C.jungle); dot(px + 1, py + 2, C.leaf); }
          }
        });
        disc(cx - 1, cy + 2, 1, C.brown); disc(cx + 2, cy + 2, 1, C.bark); disc(cx, cy + 3, 1, C.brown); dot(cx - 2, cy + 1, C.wood2);
      }, C.ink);
    };
    A.palms = [[palm(-0.5, 0), palm(-0.5, 1)], [palm(0.3, 0), palm(0.3, 1)], [palm(0.6, 0), palm(0.6, 1)]];
    var tree = function (seed, fruit) {
      return paint(26, 30, function () {
        rect(11, 19, 4, 10, C.bark); rect(11, 19, 1, 10, C.brown); rect(9, 28, 8, 1, C.bark); dot(8, 28, C.bark);
        var blobs = [[13, 13, 9], [6, 15, 6], [20, 15, 6], [9, 8, 6], [17, 8, 6], [13, 5, 5]];
        blobs.forEach(function (b) { disc(b[0], b[1] + 1, b[2], C.moss); });
        blobs.forEach(function (b) { disc(b[0], b[1], b[2] - 1, C.jungle); });
        blobs.forEach(function (b) { disc(b[0] - 1, b[1] - 1, b[2] - 2, C.leaf); });
        blobs.forEach(function (b) { if (b[2] > 4) disc(b[0] - 2, b[1] - 2, b[2] - 4, C.green); });
        for (var i = 0; i < 14; i++) { var hx = 4 + hash(seed, i) * 18, hy = 2 + hash(i, seed) * 14; dot(hx, hy, C.lime); }
        if (fruit) for (i = 0; i < 4; i++) { var fx = 6 + hash(seed + 5, i) * 14, fy = 10 + hash(i, seed + 5) * 9; rect(fx, fy, 2, 2, fruit); dot(fx, fy, C.white); }
      }, C.ink);
    };
    A.trees = [tree(1, null), tree(2, C.red), tree(3, null), tree(4, C.orange)];
    A.bush = [paint(14, 9, function () {
      disc(4, 5, 3, C.jungle); disc(9, 5, 4, C.jungle); disc(4, 4, 2, C.leaf); disc(9, 4, 3, C.leaf); disc(8, 3, 1, C.green); dot(3, 3, C.lime); dot(10, 2, C.lime);
    }, C.ink), paint(14, 9, function () {
      disc(5, 5, 4, C.jungle); disc(10, 5, 3, C.jungle); disc(5, 4, 3, C.leaf); disc(10, 4, 2, C.leaf); dot(4, 3, C.lime);
      dot(3, 5, C.pink); dot(8, 4, C.pink); dot(11, 6, C.white);
    }, C.ink)];
    A.rock = [paint(12, 8, function () {
      ellipse(6, 4, 5, 3, C.stone2); ellipse(5, 3, 4, 2, C.stone); rect(3, 2, 3, 1, C.stone3); rect(2, 7, 9, 1, C.slate);
    }, C.ink), paint(9, 7, function () {
      ellipse(4, 4, 4, 2, C.stone2); ellipse(4, 3, 3, 2, C.stone); dot(3, 2, C.stone3); dot(4, 2, C.stone3);
    }, C.ink)];
    A.crate = paint(10, 10, function () {
      rect(0, 0, 10, 10, C.wood); rect(0, 0, 10, 1, C.wood2); rect(0, 9, 10, 1, C.brown); rect(0, 0, 1, 10, C.wood2); rect(9, 0, 1, 10, C.brown);
      for (var i = 1; i < 9; i++) { dot(i, i, C.brown); dot(9 - i, i, C.brown); }
      rect(0, 4, 10, 1, C.brown);
    }, C.ink);
    A.barrel = paint(9, 11, function () {
      ellipse(4, 5, 4, 5, C.wood); rect(1, 1, 7, 9, C.wood); rect(1, 1, 2, 9, C.wood2); rect(6, 1, 2, 9, C.brown);
      rect(0, 2, 9, 1, C.slate); rect(0, 8, 9, 1, C.slate); ellipse(4, 1, 3, 1, C.bark);
    }, C.ink);
    A.lamp = paint(7, 22, function () {
      rect(3, 6, 1, 15, C.slate); rect(2, 20, 3, 2, C.slate); rect(1, 0, 5, 1, C.slate); rect(1, 1, 5, 5, C.amber); rect(2, 2, 3, 3, C.yellow); rect(1, 6, 5, 1, C.slate); dot(3, 2, C.white);
    }, C.ink);
    A.sign = paint(16, 14, function () {
      rect(2, 6, 2, 8, C.brown); rect(12, 6, 2, 8, C.brown);
      rect(0, 0, 16, 8, C.wood); rect(0, 0, 16, 1, C.wood2); rect(0, 7, 16, 1, C.brown);
      rect(3, 3, 4, 1, C.bark); rect(9, 3, 4, 1, C.bark); rect(3, 5, 7, 1, C.bark);
    }, C.ink);

    // The boat you came on.
    A.boat = paint(30, 28, function () {
      rect(14, 0, 2, 20, C.bark);
      for (var y = 1; y < 17; y++) { var w2 = Math.round((y / 17) * 12); rect(16, y, w2, 1, y % 5 === 0 ? C.cream : C.white); rect(16, y, 1, 1, C.silver); }
      rect(16, 6, 9, 2, C.red);
      for (var r = 0; r < 7; r++) { var inset = Math.max(0, r - 3); rect(2 + inset, 19 + r, 26 - inset * 2, 1, r < 2 ? C.wood2 : r < 4 ? C.wood : C.brown); }
      rect(2, 19, 26, 1, C.cream); rect(4, 22, 22, 1, C.bark);
    }, C.ink);

    // Monument: a stone plinth for the five trophies.
    A.plinth = paint(44, 14, function () {
      rect(0, 6, 44, 8, C.stone2); rect(0, 6, 44, 2, C.stone3); rect(0, 13, 44, 1, C.slate);
      for (var i = 0; i < 5; i++) { rect(2 + i * 8 + 1, 0, 7, 7, C.stone); rect(3 + i * 8, 0, 7, 1, C.stone3); rect(3 + i * 8, 6, 7, 1, C.stone2); }
      for (var x = 2; x < 42; x += 6) dot(x, 10, C.stone);
    }, C.ink);

    A.stall = {};
    STALLS.forEach(function (s) { A.stall[s.id] = paint(48, 46, function () { HOUSE[s.id](A); }, C.ink); });
    return A;
  };

  // The five stall buildings, drawn into 48x46 (door centred at the bottom, its sill at y 46).
  var HOUSE = {
    jungle: function () {
      var x, y;
      [7, 17, 30, 40].forEach(function (px) { rect(px, 32, 2, 14, C.bark); dot(px, 32, C.brown); });
      rect(20, 36, 1, 10, C.brown); rect(27, 36, 1, 10, C.brown);
      for (y = 38; y < 46; y += 3) rect(20, y, 8, 1, C.wood);
      rect(3, 32, 42, 4, C.wood); rect(3, 32, 42, 1, C.wood2); rect(3, 35, 42, 1, C.bark);
      for (x = 6; x < 44; x += 5) rect(x, 33, 1, 2, C.brown);
      for (x = 7; x < 41; x += 3) {
        rect(x, 17, 3, 15, C.sand2); rect(x, 17, 1, 15, C.sand); dot(x + 2, 17, C.wet); rect(x + 2, 18, 1, 14, C.wet);
        for (y = 19 + ((x / 3) % 2) * 2; y < 32; y += 5) rect(x, y, 3, 1, C.wet);
      }
      rect(18, 21, 12, 11, C.bark2); rect(19, 22, 10, 10, C.ink); rect(18, 21, 12, 1, C.brown);
      rect(9, 20, 7, 6, C.bark2); rect(10, 21, 5, 4, C.amber); rect(12, 21, 1, 4, C.bark2); rect(10, 22, 5, 1, C.bark2); dot(10, 21, C.yellow);
      rect(33, 20, 7, 6, C.bark2); rect(34, 21, 5, 4, C.amber); rect(36, 21, 1, 4, C.bark2); dot(34, 21, C.yellow);
      for (y = 2; y <= 18; y++) {
        var k = (y - 2) / 16, half = Math.round(9 + k * 15);
        for (x = 24 - half; x < 24 + half; x++) {
          var st = (x * 7 + y * 3) % 5, col = (y - 2) % 4 === 0 ? C.green : st === 0 ? C.jungle : st < 3 ? C.leaf : C.green;
          if ((y - 2) % 4 === 1 && hash(x, y) < 0.3) col = C.lime;
          dot(x, y, col);
        }
      }
      for (x = 0; x < 48; x++) { var len = 1 + ((hash(x, 7) * 3) | 0); rect(x, 19, 1, len, x % 3 ? C.leaf : C.jungle); }
      rect(14, 0, 20, 3, C.jungle); rect(16, 0, 16, 1, C.leaf);
      rect(14, 1, 2, 3, C.wood); rect(32, 1, 2, 3, C.wood);
    },
    storm: function () {
      var x, y;
      rect(1, 18, 46, 28, C.silver);
      for (x = 1; x < 47; x += 3) { rect(x, 18, 1, 28, C.grey); dot(x + 1, 18, C.white); }
      for (y = 2; y <= 20; y++) {
        var dy = (20 - y) / 19, half = Math.round(24 * Math.sqrt(Math.max(0, 1 - dy * dy)));
        for (x = 24 - half; x < 24 + half; x++) {
          var rib = x % 4, col = rib === 0 ? C.grey : rib === 1 ? C.white : C.silver;
          if (y >= 9 && y <= 11) col = rib === 0 ? C.wine : C.red;
          dot(x, y, col);
        }
      }
      rect(9, 26, 30, 20, C.ink); rect(10, 27, 28, 19, "#262040");
      for (x = 9; x < 39; x += 4) { rect(x, 23, 2, 3, C.yellow); rect(x + 2, 23, 2, 3, C.ink); }
      ellipse(24, 41, 7, 5, C.red); rect(17, 41, 15, 5, C.red); ellipse(23, 39, 3, 2, "#ff7a6a"); rect(23, 33, 2, 13, C.grey); dot(24, 41, C.silver);
      rect(14, 42, 6, 2, C.wine); rect(29, 42, 6, 2, C.wine);
      rect(3, 29, 5, 5, C.ink); rect(4, 30, 3, 3, C.sky); dot(4, 30, C.white);
      rect(40, 29, 5, 5, C.ink); rect(41, 30, 3, 3, C.sky); dot(41, 30, C.white);
    },
    oven: function () {
      var x, y;
      rect(1, 30, 46, 16, C.stone2);
      for (y = 30; y < 46; y += 4) for (x = 1 + ((y / 4) % 2) * 4; x < 47; x += 8) { rect(x, y, 7, 3, C.stone); rect(x, y, 7, 1, C.stone3); }
      for (y = 4; y < 31; y++) {
        var dy = (31 - y) / 26, half = Math.round(21 * Math.sqrt(Math.max(0, 1 - dy * dy)));
        for (x = 24 - half; x < 24 + half; x++) {
          var row = Math.floor((y - 4) / 3), off = row % 2 ? 3 : 0;
          var mortar = (y - 4) % 3 === 2 || (x + off) % 6 === 5;
          var lit = (x - 24) / 21 + (31 - y) / 40;
          var col = lit < -0.2 ? "#ff7a5a" : lit < 0.35 ? C.red : C.wine;
          dot(x, y, mortar ? "#6e2420" : col);
        }
      }
      for (y = 16; y < 31; y++) { var d2 = (31 - y) / 15, h2 = Math.round(10 * Math.sqrt(Math.max(0, 1 - d2 * d2))); rect(24 - h2, y, h2 * 2, 1, C.bark2); }
      for (y = 15; y < 31; y += 2) { var d3 = (31 - y) / 16, h3 = Math.round(11 * Math.sqrt(Math.max(0, 1 - d3 * d3))); dot(24 - h3, y, C.stone3); dot(23 + h3, y, C.stone2); }
      rect(31, 0, 7, 9, C.stone2); rect(31, 0, 7, 2, C.stone3); rect(30, 0, 9, 1, C.slate); rect(32, 3, 1, 5, C.stone);
      for (var i = 0; i < 6; i++) { var lx = 2 + (i % 3) * 4, ly = 41 - Math.floor(i / 3) * 4; disc(lx, ly, 2, C.wood); dot(lx, ly, C.bark); dot(lx - 1, ly - 1, C.wood2); }
      rect(42, 24, 1, 16, C.wood); ellipse(42, 22, 3, 4, C.wood2);
    },
    dash: function () {
      var x, y;
      var tier = function (x0, x1, y0, y1) {
        rect(x0, y0, x1 - x0, y1 - y0, C.sand2);
        for (y = y0 + 2; y < y1 - 2; y++) for (x = x0; x < x1; x++) if ((x + y) % 4 === 0 || (x - y + 400) % 4 === 0) dot(x, y, C.wet);
        rect(x0, y0, x1 - x0, 2, C.sand); rect(x0, y1 - 2, x1 - x0, 2, C.wood);
        rect(x0, y0, 2, y1 - y0, C.wood2); rect(x1 - 2, y0, 2, y1 - y0, C.wet);
      };
      tier(1, 47, 31, 46); tier(4, 44, 19, 32); tier(7, 41, 9, 20);
      for (y = 2; y < 10; y++) { var half = Math.round(17 * Math.sqrt(Math.max(0, 1 - Math.pow((10 - y) / 8, 2)))); rect(24 - half, y, half * 2, 1, y < 5 ? C.sand : C.sand2); dot(24 - half, y, C.wood2); }
      rect(21, 0, 6, 3, C.wood); rect(21, 0, 6, 1, C.wood2);
      rect(18, 35, 12, 11, C.bark2); rect(19, 36, 10, 10, C.ink); ellipse(24, 36, 6, 3, C.bark2); ellipse(24, 37, 5, 2, C.ink);
      [[3, 20], [42, 20]].forEach(function (p) { rect(p[0] + 1, p[1] - 3, 1, 3, C.bark); ellipse(p[0] + 1, p[1] + 3, 3, 4, C.red); rect(p[0] - 1, p[1] + 1, 5, 1, C.wine); rect(p[0], p[1] + 2, 1, 3, C.orange); rect(p[0] - 1, p[1] + 7, 5, 1, C.gold); });
    },
    maze: function () {
      var x, y;
      rect(6, 12, 36, 34, C.purple);
      for (y = 14; y < 46; y += 4) rect(6, y, 36, 1, C.plum);
      rect(6, 12, 2, 34, C.lilac); rect(40, 12, 2, 34, C.plum);
      for (y = 0; y < 14; y++) {
        var half = Math.round(8 + y * 1.3);
        for (x = 24 - half; x < 24 + half; x++) dot(x, y, (y % 3 === 0) ? "#3c2050" : (x + y) % 4 < 2 ? C.plum : "#6a3c88");
      }
      rect(0, 13, 48, 1, C.ink);
      [[14, 22], [34, 22]].forEach(function (p) {
        disc(p[0], p[1], 5, C.cream); disc(p[0], p[1], 4, C.bark2);
        rect(p[0] - 3, p[1] - 1, 2, 4, C.red); rect(p[0], p[1] - 2, 2, 5, C.yellow); rect(p[0] + 2, p[1], 1, 3, C.lime);
        rect(p[0] - 3, p[1] + 2, 7, 1, C.wood);
      });
      rect(16, 29, 16, 17, C.wood); rect(16, 29, 16, 1, C.wood2); rect(23, 29, 2, 17, C.brown);
      rect(18, 31, 4, 6, C.brown); rect(26, 31, 4, 6, C.brown); rect(18, 39, 4, 5, C.brown); rect(26, 39, 4, 5, C.brown);
      dot(22, 38, C.yellow); dot(25, 38, C.yellow);
      [[0, 32], [42, 32]].forEach(function (p) {
        rect(p[0], p[1], 6, 1, C.wood); rect(p[0] + 1, p[1] - 4, 2, 4, C.lime); rect(p[0] + 3, p[1] - 3, 2, 3, C.orange);
        rect(p[0], p[1] + 6, 6, 1, C.wood); rect(p[0] + 1, p[1] + 2, 3, 4, C.red); dot(p[0] + 1, p[1] + 2, C.white);
      });
    }
  };

  // ===================================================================================
  // The stalls and their champions
  // ===================================================================================
  var STALLS = [
    { id: "jungle", name: "Jungle Run", style: "run and gun", x: 12, y: 17, who: "Ranger Chive",
      hello: "The jungle is crawling with rotten veg. Run right, blast your way through and topple the Pineapple Fort at the end.",
      help: [["arrows", "move and aim"], ["Z", "jump"], ["X", "hold to fire"]], tip: "Down + Z drops through a ledge. Shoot the flying jar for a spread." },
    { id: "storm", name: "Spice Storm", style: "sky shooter", x: 46, y: 13, who: "Ace Paprika",
      hello: "A storm of flying snacks is blowing in. Shoot it down and sink the Teapot at its eye. It gets wilder the better you do.",
      help: [["arrows", "fly"], ["X", "hold for chip weapon"]], tip: "Your peppers fire on their own. Grab number chips for fan, laser or garlic." },
    { id: "oven", name: "Brick Oven", style: "brick breaker", x: 32, y: 11, who: "Nonna Crust",
      hello: "Somebody bricked up my oven! Bounce the meatball off your spatula and break every last brick.",
      help: [["arrows", "move the spatula"], ["Z", "launch"]], tip: "The mouse works too. Catch L, M and S: long spatula, more balls, slow." },
    { id: "dash", name: "Dumpling Dash", style: "road and river", x: 50, y: 29, who: "Bao",
      hello: "Five dumplings need to get home. Hop them over the road, then ride the chopsticks and tofu across the soy river.",
      help: [["arrows", "hop"]], tip: "Dodge the carts, ride the floats, and watch for tofu that sinks." },
    { id: "maze", name: "Pantry Maze", style: "maze chase", x: 15, y: 29, who: "Professor Pea",
      hello: "My pantry is full of peas and pesky flies. Eat every pea. Find a chilli and the flies will run from you for a while.",
      help: [["arrows", "steer"]], tip: "A chilli turns the flies blue for a while: eat them then." }
  ];
  var STALL = {};
  STALLS.forEach(function (s, i) { s.i = i; STALL[s.id] = s; });
  var wins = function () { return STALLS.filter(function (s) { return save.won[s.id]; }).length; };

  // ===================================================================================
  // The screen
  // ===================================================================================
  var root, canvas, live, prevFocus, raf = 0, isOpen = false, last = 0, acc = 0, tick = 0;
  var scene = null, nextScene = null, fadeT = 0, FADE = 22, toastMsg = "", toastT = 0;
  var say = function (s) { if (live) { live.textContent = ""; setTimeout(function () { live.textContent = s; }, 60); } };
  var toast = function (s) { toastMsg = s; toastT = 100; };
  var go = function (s) {
    if (!scene) { scene = s; if (s.enter) s.enter(); return; }
    nextScene = s; fadeT = FADE;
  };

  var build = function () {
    root = document.createElement("div");
    root.className = "island";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Pantry Island, a secret game");
    root.tabIndex = -1;
    root.innerHTML =
      '<div class="isl-screen"><canvas width="' + W + '" height="' + H + '" aria-label="Pantry Island. Use the arrow keys, Z and X."></canvas></div>' +
      '<button type="button" class="isl-leave">Leave island</button>' +
      '<div class="isl-pad" aria-hidden="true">' +
        '<div class="isl-dpad"><span data-d="up"></span><span data-d="left"></span><span data-d="right"></span><span data-d="down"></span></div>' +
        '<div class="isl-mid"><button type="button" tabindex="-1" data-k="start">Start</button><button type="button" tabindex="-1" data-k="mute">Sound</button></div>' +
        '<div class="isl-ab"><button type="button" tabindex="-1" data-k="b">B</button><button type="button" tabindex="-1" data-k="a">A</button></div>' +
      '</div>' +
      '<p class="isl-turn" aria-hidden="true">Turn your phone sideways for a bigger screen.</p>' +
      '<p class="sr-only" aria-live="polite"></p>';
    canvas = root.querySelector("canvas");
    ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    live = root.querySelector("[aria-live]");
    root.querySelector(".isl-leave").addEventListener("click", close);

    var dpad = root.querySelector(".isl-dpad"), dpadId = null;
    var aim = function (e) {
      var r = dpad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), dead = r.width * 0.14;
      var want = { left: dx < -dead, right: dx > dead, up: dy < -dead, down: dy > dead };
      if (Math.abs(dx) > Math.abs(dy) * 2.2) want.up = want.down = false;
      if (Math.abs(dy) > Math.abs(dx) * 2.2) want.left = want.right = false;
      ["left", "right", "up", "down"].forEach(function (d) { if (want[d]) press(d); else lift(d); });
      dpad.querySelectorAll("[data-d]").forEach(function (s) { s.classList.toggle("on", !!want[s.dataset.d]); });
    };
    var dpadEnd = function (e) {
      if (e.pointerId !== dpadId) return;
      dpadId = null;
      ["left", "right", "up", "down"].forEach(lift);
      dpad.querySelectorAll("[data-d]").forEach(function (s) { s.classList.remove("on"); });
    };
    dpad.addEventListener("pointerdown", function (e) { e.preventDefault(); dpadId = e.pointerId; dpad.setPointerCapture(e.pointerId); aim(e); });
    dpad.addEventListener("pointermove", function (e) { if (e.pointerId === dpadId) aim(e); });
    dpad.addEventListener("pointerup", dpadEnd);
    dpad.addEventListener("pointercancel", dpadEnd);
    root.querySelectorAll("[data-k]").forEach(function (b) {
      var k = b.dataset.k;
      b.addEventListener("pointerdown", function (e) { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add("on"); press(k); });
      var up = function () { b.classList.remove("on"); lift(k); };
      b.addEventListener("pointerup", up);
      b.addEventListener("pointercancel", up);
      b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });
    var toCanvas = function (e) { var r = canvas.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; };
    canvas.addEventListener("pointermove", function (e) { pointer.x = toCanvas(e); pointer.on = true; });
    canvas.addEventListener("pointerdown", function (e) { pointer.x = toCanvas(e); pointer.on = true; hit.tap = true; audio(); if (ac && ac.state === "suspended") ac.resume(); });
    canvas.addEventListener("pointerleave", function () { pointer.on = false; });
  };

  var fit = function () {
    if (!root) return;
    var pad = root.querySelector(".isl-pad"), portrait = innerHeight > innerWidth;
    var padH = coarse.matches && portrait ? pad.offsetHeight + 60 : 0;
    var top = coarse.matches ? 52 : 0;
    // Scale in device pixels, so every game pixel is the same whole number of screen
    // pixels. At 125% or 150% Windows scaling a whole CSS scale is not, and moving
    // sprites shimmer as their columns alternate between 3 and 4 pixels wide.
    var dpr = window.devicePixelRatio || 1;
    var s = Math.min(innerWidth / W, (innerHeight - padH - top) / H) * dpr;
    if (s >= 2) s = Math.floor(s);
    canvas.style.width = (W * s / dpr) + "px";
    canvas.style.height = (H * s / dpr) + "px";
  };

  var onKey = function (e) {
    if (!isOpen) return;
    var a = KEYMAP[e.code];
    if (!a) return;
    if ((e.code === "Enter" || e.code === "Space") && e.target && e.target.closest && e.target.closest(".isl-leave")) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "keydown") { if (!e.repeat || !held[a]) press(a); }
    else lift(a);
  };

  // A steady clock. Raw frame times wobble around the screen's refresh rate, and a plain
  // accumulator turns that wobble into frames with no update followed by frames with two:
  // the stutter you see on anything that moves fast. So snap each frame time to the refresh
  // rate it is clearly aiming for, smooth it over a few frames, and let an update through
  // when the accumulator is within a hair of a whole step.
  var RATES = [STEP / 2, STEP, STEP * 2], dts = [STEP, STEP, STEP, STEP], drew = false;
  var frame = function (t) {
    if (!isOpen) return;
    raf = requestAnimationFrame(frame);
    var dt = last ? t - last : STEP;
    last = t;
    if (dt <= 0 || dt > 250) { dt = STEP; acc = 0; }
    for (var r = 0; r < RATES.length; r++) if (Math.abs(dt - RATES[r]) < 1) { dt = RATES[r]; break; }
    dts.shift(); dts.push(dt);
    acc += (dts[0] + dts[1] + dts[2] + dts[3]) / 4;
    var n = 0;
    while (acc >= STEP - 0.3 && n < 5) { acc -= STEP; update(); n++; }
    if (n === 5 || acc < -STEP) acc = 0;
    // Nothing moved, so the canvas already shows this frame.
    if (n || !drew) { render(); drew = true; }
  };
  var update = function () {
    tick++;
    if (hit.mute) {
      muted = !muted;
      try { localStorage.setItem("cookbook:island-mute", muted ? "1" : "0"); } catch (e) {}
      if (!muted) audio();
      toast(muted ? "Sound off" : "Sound on");
    }
    if (fadeT > 0) {
      fadeT--;
      if (fadeT === FADE >> 1 && nextScene) { scene = nextScene; nextScene = null; if (scene.enter) scene.enter(); }
    } else if (scene) scene.update();
    if (toastT) toastT--;
    clear(hit);
  };
  var render = function () {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    if (scene) scene.draw();
    ctx.globalAlpha = 1;
    if (fadeT > 0) {
      // An iris of pixel bars closing in from both sides.
      var half = FADE >> 1, k = 1 - Math.abs(fadeT - half) / half;
      for (var y = 0; y < H; y += 6) {
        var w = Math.ceil((W / 2 + 6) * Math.min(1, k * 1.25 - ((y / H) * 0.25)));
        if (w > 0) { rect(0, y, w, 6, C.ink); rect(W - w, y, w, 6, C.ink); }
      }
    }
    if (toastT) {
      var tw = measure(toastMsg, "big", 1) + 16, ty = toastT > 90 ? -14 + (100 - toastT) * 1.8 : 4;
      panel(W / 2 - tw / 2, ty, tw, 15);
      text(toastMsg, W / 2, ty + 4, C.yellow, { align: "c" });
    }
  };

  var open = function () {
    if (isOpen) return;
    if (!root) build();
    if (!ART) ART = buildArt();
    prevFocus = document.activeElement;
    document.body.appendChild(root);
    root.classList.remove("off");
    void root.offsetWidth;
    root.classList.add("on");
    document.documentElement.classList.add("island-open");
    isOpen = true; clear(held); clear(hit); last = 0; acc = 0; drew = false; scene = null; fadeT = 0;
    try { localStorage.setItem("cookbook:island-found", "1"); } catch (e) {}
    document.dispatchEvent(new CustomEvent("island:found"));
    fit();
    root.focus({ preventScroll: true });
    go(titleScene());
    raf = requestAnimationFrame(frame);
  };
  var close = function () {
    if (!isOpen) return;
    isOpen = false;
    cancelAnimationFrame(raf);
    clear(held);
    if (ac && ac.state === "running") ac.suspend();
    root.classList.remove("on");
    root.classList.add("off");
    setTimeout(function () {
      if (isOpen) return;
      root.remove();
      document.documentElement.classList.remove("island-open");
      if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
    }, still.matches ? 0 : 460);
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
  window.addEventListener("resize", fit);
  window.addEventListener("blur", function () { clear(held); });
  document.addEventListener("visibilitychange", function () { if (document.hidden && isOpen && scene && scene.pause) scene.pause(); });

  // ===================================================================================
  // Title
  // ===================================================================================
  var TITLE = null;
  var titleArt = function () {
    if (TITLE) return TITLE;
    var A = {};
    A.sky = gradient(W, 104, ["#24173f", "#3a1f5a", "#5c2a72", "#8c3a7c", "#c44e72", "#ee7a5a", "#ffad5c", "#ffd27a"]);
    A.sea = gradient(W, 76, ["#5a3a7a", "#3a3a86", "#24479a", "#1b55a2", "#163e80", "#122f66"]);
    var cloud = function (w, h, seed) {
      return pixels(w, h, function (x, y) {
        var n = 0;
        for (var i = 0; i < 5; i++) {
          var cx = w * (0.15 + hash(seed, i) * 0.7), cy = h * 0.65, r = h * (0.35 + hash(i, seed) * 0.35);
          var d = Math.hypot((x - cx) / 1.4, y - cy) / r;
          n = Math.max(n, 1 - d);
        }
        if (y > h * 0.82 || n <= 0) return null;
        var lit = 1 - y / h;
        if (n < 0.12) return bayer(x, y) < 0.5 ? "#7a3a78" : null;
        return lit > 0.62 ? "#ffd0a0" : lit > 0.45 ? "#f49a8a" : lit > 0.3 ? "#c46a8a" : "#8a4a86";
      });
    };
    A.clouds = [cloud(90, 26, 3), cloud(70, 20, 9), cloud(110, 30, 17)];
    // The island on the horizon: plateau, palms, three huts, a lit rim.
    A.isle = paint(200, 44, function () {
      for (var x = 0; x < 200; x++) {
        var h = Math.max(0, 22 - Math.pow((x - 100) / 46, 2) * 22 + Math.sin(x * 0.18) * 1.5 + (vnoise(x * 0.08, 1) - 0.5) * 4);
        if (h <= 0) continue;
        rect(x, 44 - h, 1, h, "#2a1838");
        dot(x, 44 - h, "#ff9a6a");
        if (h > 3) dot(x, 45 - h, "#c45a6a");
      }
      var hut = function (x, w, h2) { rect(x, 28 - h2, w, h2, "#2a1838"); for (var r = 0; r < 6; r++) rect(x - 3 + r, 28 - h2 - r, w + 6 - r * 2, 1, "#2a1838"); dot(x + 2, 31 - h2, C.amber); dot(x + w - 3, 31 - h2, C.amber); };
      hut(70, 12, 6); hut(118, 14, 8); disc(96, 18, 8, "#2a1838");
      [[56, 20, -1], [140, 18, 1], [86, 14, 0.5]].forEach(function (p) {
        for (var i = 0; i < 16; i++) rect(p[0] + p[2] * i * 0.25, p[1] + 10 - i, 2, 1, "#2a1838");
        var cx = p[0] + p[2] * 4, cy = p[1] - 6;
        [-3, -2.4, -1.7, -1, -0.4, 0.2].forEach(function (a) { for (var s = 1; s < 9; s++) rect(cx + Math.cos(a) * s, cy + Math.sin(a) * s * 0.8 + s * s * 0.06, 2, 1, "#2a1838"); });
      });
    }, false);
    A.bird = [sprite(["k...k", ".k.k.", "..k.."], {}, false), sprite([".....", "kk.kk", "..k.."], {}, false)];
    return (TITLE = A);
  };
  var titleScene = function () {
    var t = 0, A = titleArt();
    return {
      enter: function () { say("Pantry Island. A secret game with five retro challenges. Press Z or Enter to start. Escape leaves."); },
      update: function () {
        t++;
        if (t > 20 && (hit.a || hit.start || hit.tap)) { sfx("select"); go(hubScene()); }
        if (hit.back || hit.b) close();
      },
      draw: function () {
        ctx.drawImage(A.sky, 0, 0);
        // The sun: a glowing disc sinking into the sea.
        alpha(0.25); disc(160, 100, 40, "#ffd27a"); alpha(0.35); disc(160, 100, 32, "#ffe6a0"); alpha(1);
        disc(160, 100, 24, "#ffe08a"); disc(158, 98, 20, "#fff0b8");
        A.clouds.forEach(function (c, i) { var cx = ((i * 140 + t * (0.08 + i * 0.03)) % (W + 140)) - 120; ctx.drawImage(c, Math.round(cx), 18 + i * 22); });
        ctx.drawImage(A.sea, 0, 104);
        // Sun on the water: broken strokes that shimmer.
        for (var y = 106; y < H; y += 2) {
          var k = (y - 104) / 76, w = 46 - k * 26 + Math.sin(y * 0.7 + t * 0.08) * 6;
          for (var x = -w; x < w; x += 6) if (hash(Math.round(x + t * 0.1) >> 2, y) < 0.6) rect(160 + x + Math.sin(y + t * 0.05) * 3, y, 4, 1, k < 0.3 ? "#ffe08a" : k < 0.6 ? "#ffb070" : "#e07a6a");
        }
        for (var i = 0; i < 14; i++) { var wy = 110 + ((i * 37) % 66), wx = (i * 83 + t * (0.15 + (i % 3) * 0.08)) % (W + 30) - 15; rect(wx, wy, 6 + (i % 4) * 2, 1, "#5a6ab8"); }
        ctx.drawImage(A.isle, 60, 62);
        rect(0, 104, W, 1, "#ffb070");
        for (i = 0; i < 4; i++) { var bx = (i * 70 + t * 0.35) % (W + 40) - 20, by = 40 + i * 9 + Math.sin(t * 0.03 + i) * 4; put(A.bird[((t >> 3) + i) % 2], bx, by); }
        // Lettering.
        var bob = Math.round(Math.sin(t * 0.05) * 2);
        drawLogo("Pantry", 160, 10 + bob, ["#fff8e8", "#ffe6a0", "#ffd541", "#ffb43c", "#f6913d", "#e8603b", "#c84a3a"], 4, "#3a1f5a");
        drawLogo("Island", 160, 44 + bob, ["#c4f0ff", "#8eeae0", "#46c6d2", "#2b9ad2", "#2274c4", "#1b55a2", "#163e80"], 4, "#24173f");
        ribbon(160, 84, "five retro challenges", C.red, C.wine);
        if ((t >> 5) % 2 === 0 || t < 30) prompts([["Z", "start"]], 160, 126, C.white, "c");
        // Trophies won so far.
        var n = wins();
        STALLS.forEach(function (s, j) { put(save.won[s.id] ? ART.miniCup : ART.miniNo, 136 + j * 10, 144); });
        text(n ? n + " of 5 won" : "win all five", 160, 155, n ? C.yellow : C.cream, { font: "small", align: "c", outline: true });
        prompts([["arrows", "move"], ["X", "back"], ["M", "sound"], ["Esc", "leave"]], 160, 168, C.cream, "c");
      }
    };
  };

  // ===================================================================================
  // The island
  // ===================================================================================
  var MW = 64, MH = 40, PW = MW * 8, PH = MH * 8;
  var T = { DEEP: 0, SAND: 2, GRASS: 3, PATH: 4, PALM: 5, TREE: 6, ROCK: 7, BUSH: 8, PLAZA: 9, HOUSE: 10, DOOR: 11, DOCK: 12, MONU: 13 };
  var SOLID = {}; [T.DEEP, T.PALM, T.TREE, T.ROCK, T.BUSH, T.HOUSE, T.MONU].forEach(function (t) { SOLID[t] = true; });
  var islandF = function (x, y) {
    var dx = (x - 32) / 27.5, dy = (y - 20) / 15.8;
    return dx * dx + dy * dy + 0.07 * Math.sin(x * 0.45 + 1) + 0.06 * Math.cos(y * 0.6 + x * 0.21) + 0.04 * Math.sin((x + y) * 0.9) + (vnoise(x * 0.35, y * 0.35) - 0.5) * 0.12;
  };
  var map = [], blockers = {}, things = [], dockTop = 30, dockEnd = 36, JUNGLE = function (x, y) { return x < 24 && y > 7 && y < 29; };
  (function makeIsland() {
    var x, y;
    for (y = 0; y < MH; y++) { map[y] = []; for (x = 0; x < MW; x++) map[y][x] = islandF(x + 0.5, y + 0.5) < 0.95 ? T.GRASS : T.DEEP; }
    var keep = {};
    var mark = function (x, y, r) { for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) keep[(x + i) + "," + (y + j)] = true; };
    var set = function (x, y, t) { if (x >= 0 && y >= 0 && x < MW && y < MH) map[y][x] = t; };
    for (y = 17; y <= 23; y++) for (x = 28; x <= 36; x++) { set(x, y, T.PLAZA); mark(x, y, 1); }
    for (x = 30; x <= 34; x++) set(x, 20, T.MONU);
    STALLS.forEach(function (s) {
      var cx = 32, cy = 20, sy = s.y > cy ? 1 : -1, sx = s.x > cx ? 1 : -1;
      for (y = cy; ; y += sy) { if (map[y][cx] !== T.PLAZA && map[y][cx] !== T.MONU) set(cx, y, T.PATH); mark(cx, y, 1); if (y === s.y) break; }
      for (x = cx; ; x += sx) { if (map[s.y][x] !== T.PLAZA && map[s.y][x] !== T.MONU) set(x, s.y, T.PATH); mark(x, s.y, 1); if (x === s.x) break; }
      for (y = s.y - 4; y <= s.y - 1; y++) for (x = s.x - 2; x <= s.x + 2; x++) { set(x, y, T.HOUSE); mark(x, y, 1); }
      set(s.x, s.y - 1, T.DOOR);
      s.nx = s.x + (s.x < 32 ? -3 : 3); s.ny = s.y;
      if (map[s.ny][s.nx] !== T.PATH) set(s.nx, s.ny, T.GRASS);
      blockers[s.nx + "," + s.ny] = s;
      mark(s.nx, s.ny, 1);
      // A crate and a barrel by the other side of the door.
      var px = s.x + (s.x < 32 ? 3 : -3);
      if (map[s.y][px] === T.GRASS) { blockers[px + "," + s.y] = "prop"; things.push({ k: "barrel", x: px, y: s.y }); mark(px, s.y, 0); }
      if (map[s.y - 1][px] === T.GRASS) { blockers[px + "," + (s.y - 1)] = "prop"; things.push({ k: "crate", x: px, y: s.y - 1 }); }
    });
    [[28, 17], [36, 17], [28, 23], [36, 23]].forEach(function (p) { blockers[p[0] + "," + p[1]] = "prop"; things.push({ k: "lamp", x: p[0], y: p[1] }); });
    // The jetty: the path runs to the shore and the planks run out over the sea.
    var planks = 0;
    for (y = 24; y < MH && planks < 4; y++) {
      if (map[y][32] === T.DEEP) { if (!planks) dockTop = y; set(32, y, T.DOCK); planks++; }
      else set(32, y, T.PATH);
      mark(32, y, 1);
      dockEnd = y;
    }
    things.push({ k: "sign", x: 33, y: 25 }); blockers["33,25"] = "sign";
    for (y = 0; y < MH; y++) for (x = 0; x < MW; x++) {
      if (keep[x + "," + y] || map[y][x] !== T.GRASS) continue;
      var h = hash(x, y), f = islandF(x + 0.5, y + 0.5), beach = f > 0.8;
      if (JUNGLE(x, y) && !beach) {
        if (h < 0.34) { map[y][x] = T.TREE; things.push({ k: "tree", x: x, y: y, v: (hash(y, x) * 4) | 0 }); }
        else if (h < 0.42) { map[y][x] = T.BUSH; things.push({ k: "bush", x: x, y: y, v: 0 }); }
      } else if (beach) {
        if (h < 0.06) { map[y][x] = T.ROCK; things.push({ k: "rock", x: x, y: y, v: h < 0.03 ? 0 : 1 }); }
        else if (h > 0.9) { map[y][x] = T.PALM; things.push({ k: "palm", x: x, y: y, v: (hash(y, x) * 3) | 0 }); }
      } else {
        if (h < 0.06) { map[y][x] = T.PALM; things.push({ k: "palm", x: x, y: y, v: (hash(y, x) * 3) | 0 }); }
        else if (h < 0.1) { map[y][x] = T.BUSH; things.push({ k: "bush", x: x, y: y, v: (hash(x, y * 3) * 2) | 0 }); }
        else if (h < 0.12) { map[y][x] = T.TREE; things.push({ k: "tree", x: x, y: y, v: (hash(y, x) * 4) | 0 }); }
      }
    }
  })();
  var tileAt = function (tx, ty) { return tx < 0 || ty < 0 || tx >= MW || ty >= MH ? T.DEEP : map[ty][tx]; };

  // The ground, painted pixel by pixel: a raised grassy plateau with an earth edge, sand, and a sea
  // that gets deeper away from the shore. Four frames move the foam and the swell.
  var GROUND = null;
  var paintGround = function () {
    var N = PW * PH, cls = new Uint8Array(N), x, y, i;
    // 0 water, 1 sand, 2 grass, 3 path, 4 plaza, 5 dock
    for (y = 0; y < PH; y++) for (x = 0; x < PW; x++) {
      i = y * PW + x;
      var tx = x >> 3, ty = y >> 3, t = map[ty][tx], f = islandF(x / 8, y / 8);
      var beachT = 0.82 + (vnoise(x / 36, y / 36) - 0.5) * 0.14;
      if (t === T.PLAZA || t === T.MONU) cls[i] = 4;
      else if (t === T.DOCK) cls[i] = 5;
      else if (t === T.PATH || t === T.DOOR) {
        var lx = x & 7, ly = y & 7, edge = false;
        var pathy = function (q) { return q === T.PATH || q === T.PLAZA || q === T.DOOR || q === T.DOCK || q === T.MONU; };
        if (lx === 0 && !pathy(tileAt(tx - 1, ty))) edge = true;
        if (lx === 7 && !pathy(tileAt(tx + 1, ty))) edge = true;
        if (ly === 0 && !pathy(tileAt(tx, ty - 1)) && tileAt(tx, ty - 1) !== T.HOUSE) edge = true;
        if (ly === 7 && !pathy(tileAt(tx, ty + 1))) edge = true;
        cls[i] = edge && hash(x, y) < 0.45 ? (f > beachT ? 1 : 2) : 3;
      } else if (f >= 1) cls[i] = 0;
      else if (f > beachT) cls[i] = 1;
      else cls[i] = 2;
    }
    var plateau = function (x, y) { if (x < 0 || y < 0 || x >= PW || y >= PH) return false; var c = cls[y * PW + x]; return c === 2 || c === 3 || c === 4; };
    // Distance to land for the sea, and to the sea for the sand.
    var dist = function (src) {
      var d = new Float32Array(N), FAR = 1e6;
      for (i = 0; i < N; i++) d[i] = src(i) ? 0 : FAR;
      for (y = 0; y < PH; y++) for (x = 0; x < PW; x++) {
        i = y * PW + x; if (!d[i]) continue;
        var v = d[i];
        if (x > 0) v = Math.min(v, d[i - 1] + 1);
        if (y > 0) { v = Math.min(v, d[i - PW] + 1); if (x > 0) v = Math.min(v, d[i - PW - 1] + 1.41); if (x < PW - 1) v = Math.min(v, d[i - PW + 1] + 1.41); }
        d[i] = v;
      }
      for (y = PH - 1; y >= 0; y--) for (x = PW - 1; x >= 0; x--) {
        i = y * PW + x; if (!d[i]) continue;
        var u = d[i];
        if (x < PW - 1) u = Math.min(u, d[i + 1] + 1);
        if (y < PH - 1) { u = Math.min(u, d[i + PW] + 1); if (x < PW - 1) u = Math.min(u, d[i + PW + 1] + 1.41); if (x > 0) u = Math.min(u, d[i + PW - 1] + 1.41); }
        d[i] = u;
      }
      return d;
    };
    var toLand = dist(function (j) { return cls[j] !== 0 && cls[j] !== 5; });
    var toSea = dist(function (j) { return cls[j] === 0 || cls[j] === 5; });
    var base = new Uint8ClampedArray(N * 4), isWater = new Uint8Array(N);
    var setc = function (j, col) { var v = rgb(col); base[j * 4] = v[0]; base[j * 4 + 1] = v[1]; base[j * 4 + 2] = v[2]; base[j * 4 + 3] = 255; };
    for (y = 0; y < PH; y++) for (x = 0; x < PW; x++) {
      i = y * PW + x;
      var c = cls[i], b = bayer(x, y), col = null;
      // The plateau's edge: an earth face below grass, stone steps under a path.
      if (!plateau(x, y)) {
        var k = 0;
        for (var up = 1; up <= 4; up++) if (plateau(x, y - up)) { k = up; break; }
        if (k) {
          var above = cls[(y - k) * PW + x], pathAbove = above === 3 || above === 4;
          if (pathAbove) col = k % 2 ? C.stone3 : C.stone2;
          else col = k === 1 ? (hash(x, y) < 0.5 ? C.jungle : C.leaf) : k === 2 ? (hash(x, 3) < 0.3 ? C.cliff2 : C.cliff) : k === 3 ? C.cliff : C.cliff2;
          if (!pathAbove && k > 1 && hash(x, 11) < 0.12) col = C.moss;
          setc(i, col);
          if (c === 0) isWater[i] = 2;
          continue;
        }
      }
      if (c === 0 || c === 5) { isWater[i] = 1; continue; }
      if (c === 1) {
        var ds = toSea[i];
        col = ds < 2.2 ? C.wet : ds < 4 ? (b < 0.5 ? C.wet : C.sand2) : (vnoise(x / 9, y / 9) + b * 0.4 > 1.05 ? C.sand2 : C.sand);
        var hh = hash(x * 3, y * 7);
        if (hh < 0.012) col = C.white; else if (hh < 0.02) col = C.sand2;
      } else if (c === 2) {
        var v = vnoise(x / 22, y / 22) * 0.62 + vnoise(x / 7 + 40, y / 7) * 0.38 + (b - 0.5) * 0.24;
        if (JUNGLE(x >> 3, y >> 3)) v -= 0.18;
        col = v < 0.3 ? C.jungle : v < 0.44 ? C.leaf : v < 0.68 ? C.green : C.grass3;
      } else if (c === 3) {
        var pv = vnoise(x / 5, y / 5) + (b - 0.5) * 0.5;
        col = pv < 0.35 ? C.path2 : pv > 0.75 ? C.path3 : C.path;
        if (hash(x, y * 3) < 0.025) col = hash(y, x) < 0.5 ? C.stone2 : C.stone3;
      } else if (c === 4) {
        var cy = y >> 2, ox = (cy & 1) * 2, sx = (x + ox) >> 2;
        if (((x + ox) & 3) === 3 || (y & 3) === 3) col = C.stone2;
        else { var sh = hash(sx, cy); col = sh < 0.3 ? C.stone3 : sh < 0.8 ? C.stone : "#c4b9a6"; if (((x + ox) & 3) === 0 && (y & 3) === 0) col = "#e4dccc"; }
      }
      setc(i, col);
    }
    // Grass tufts and meadow flowers.
    for (y = 3; y < PH - 1; y++) for (x = 1; x < PW - 1; x++) {
      i = y * PW + x;
      if (cls[i] !== 2 || isWater[i] || cls[i - PW] !== 2 || cls[i - PW * 2] !== 2) continue;
      var h1 = hash(x * 5, y * 3);
      if (h1 < 0.011) { setc(i, C.jungle); setc(i - PW - 1, C.leaf); setc(i - PW + 1, C.leaf); setc(i - PW * 2, C.grass3); }
      else if (h1 < 0.017 && vnoise(x / 30 + 50, y / 30) > 0.58 && !JUNGLE(x >> 3, y >> 3)) {
        var fc = [C.yellow, C.pink, C.white, C.lilac][(hash(y, x) * 4) | 0];
        setc(i - 1, fc); setc(i + 1, fc); setc(i - PW, fc); setc(i + PW, C.leaf); setc(i, C.yellow);
      }
    }
    // Four frames of sea.
    var frames = [];
    for (var fr = 0; fr < 4; fr++) {
      var data = new Uint8ClampedArray(base);
      for (y = 0; y < PH; y++) for (x = 0; x < PW; x++) {
        i = y * PW + x;
        if (isWater[i] !== 1) continue;
        var dl = toLand[i], bb = bayer(x, y), col2;
        var foamW = 1.2 + ((vnoise(x / 6 + fr * 0.7, y / 6) * 2.2) | 0) * 0.6;
        var ring = (dl - fr * 1.6 + 40) % 10;
        if (dl <= foamW) col2 = C.foam;
        else if (dl < 26 && ring < 1 && vnoise(x * 0.12 + fr, y * 0.12) > 0.42) col2 = dl < 9 ? C.foam : C.aqua;
        else {
          var depth = dl / 7 + (vnoise(x / 30, y / 30) - 0.5) * 1.2, lv = Math.floor(depth), fx = depth - lv;
          var ramp = [C.aqua, C.shallow, C.sea, C.mid, C.deep, C.abyss];
          lv = clamp(lv, 0, ramp.length - 1);
          col2 = (bb < fx && lv < ramp.length - 1) ? ramp[lv + 1] : ramp[lv];
          if (dl > 8 && hash(x * 13 + fr * 101, y * 7) < 0.0018) col2 = C.white;
        }
        var v2 = rgb(col2); data[i * 4] = v2[0]; data[i * 4 + 1] = v2[1]; data[i * 4 + 2] = v2[2]; data[i * 4 + 3] = 255;
      }
      // The jetty's planks over the sea.
      for (y = dockTop * 8; y < (dockEnd + 1) * 8; y++) for (x = 32 * 8; x < 33 * 8; x++) {
        i = y * PW + x;
        var lx2 = x & 7, col3 = lx2 === 0 || lx2 === 7 ? C.bark : (y & 3) === 3 ? C.brown : hash(x, y) < 0.2 ? C.wood2 : C.wood;
        var v3 = rgb(col3); data[i * 4] = v3[0]; data[i * 4 + 1] = v3[1]; data[i * 4 + 2] = v3[2]; data[i * 4 + 3] = 255;
      }
      var cvs = mk(PW, PH);
      cvs.getContext("2d").putImageData(new ImageData(data, PW, PH), 0, 0);
      frames.push(cvs);
    }
    // Soft cloud shadows that drift across.
    var cloudShadow = pixels(96, 44, function (x2, y2) {
      var d = Math.hypot((x2 - 48) / 48, (y2 - 22) / 22) + (vnoise(x2 / 10, y2 / 10) - 0.5) * 0.5;
      return d < 0.9 && bayer(x2, y2) < Math.min(0.75, (0.9 - d) * 2.2) ? C.ink : null;
    });
    return { frames: frames, cloud: cloudShadow };
  };

  var drawThing = function (o, cx, cy, t) {
    var X = o.x * 8 - cx, Y = o.y * 8 - cy;
    if (X < -40 || X > W + 40 || Y < -40 || Y > H + 40) return;
    if (o.k === "palm") { shadow(X + 6, Y + 7, 6, 2); put(ART.palms[o.v][((t >> 5) + o.x) % 2], X - 9, Y - 24); }
    else if (o.k === "tree") { shadow(X + 4, Y + 7, 9, 3); put(ART.trees[o.v], X - 9, Y - 21); }
    else if (o.k === "bush") { shadow(X + 4, Y + 7, 6, 2); put(ART.bush[o.v], X - 3, Y - 1); }
    else if (o.k === "rock") { put(ART.rock[o.v], X - 1, Y + 1); }
    else if (o.k === "crate") { shadow(X + 4, Y + 8, 5, 2); put(ART.crate, X - 1, Y - 2); }
    else if (o.k === "barrel") { shadow(X + 4, Y + 8, 5, 2); put(ART.barrel, X, Y - 3); }
    else if (o.k === "lamp") {
      shadow(X + 4, Y + 7, 4, 1); put(ART.lamp, X + 1, Y - 14);
      if ((t >> 4) % 3) { alpha(0.18); disc(X + 4, Y - 11, 6, C.yellow); alpha(1); }
    }
    else if (o.k === "sign") { shadow(X + 6, Y + 7, 6, 2); put(ART.sign, X - 2, Y - 6); }
  };

  var drawStall = function (s, cx, cy, t, hot) {
    var X = s.x * 8 + 4 - 24 - cx, Y = s.y * 8 - 46 - cy, im = ART.stall[s.id];
    if (X < -60 || X > W + 10 || Y < -60 || Y > H + 10) return;
    shadow(X + 25, Y + 45, 25, 4, 0.25);
    put(im, X, Y);
    // Living details: fire, torches, the windsock.
    if (s.id === "oven") {
      for (var f = 0; f < 7; f++) {
        var fh = 3 + Math.abs(Math.sin(t * 0.2 + f * 1.3)) * 6, fx = X + 17 + f * 2;
        rect(fx, Y + 31 - fh + 2, 2, fh, f % 2 ? C.orange : C.red);
        rect(fx, Y + 31 - fh * 0.5 + 2, 1, fh * 0.5, C.yellow);
      }
      alpha(0.25 + Math.sin(t * 0.1) * 0.08); ellipse(X + 25, Y + 34, 14, 6, C.orange); alpha(1);
    }
    if (s.id === "jungle") {
      [[X + 4, Y + 20], [X + 45, Y + 20]].forEach(function (p, i) {
        rect(p[0], p[1], 2, 12, C.bark); rect(p[0] - 1, p[1] - 1, 4, 2, C.slate);
        var fl = (t >> 2) + i;
        rect(p[0] - 1 + (fl % 2), p[1] - 5, 3, 4, C.orange); rect(p[0] + (fl % 2), p[1] - 4, 1, 3, C.yellow); dot(p[0] + (fl % 3 ? 0 : 1), p[1] - 7, C.red);
      });
    }
    if (s.id === "storm") {
      var wx = X + 49, wy = Y + 6;
      rect(wx, wy, 1, 20, C.grey); rect(wx - 1, wy + 19, 3, 1, C.slate);
      for (var w2 = 0; w2 < 4; w2++) rect(wx + 1 + w2 * 2, wy + 1 + Math.round(Math.sin(t * 0.15 + w2) * 1 + w2 * 0.4), 2, 3 - (w2 > 2 ? 1 : 0), w2 % 2 ? C.white : C.orange);
    }
    // The emblem on a hanging board, with a cup once the trophy is won.
    var ex = X + 18, ey = Y + (s.id === "storm" ? 13 : s.id === "jungle" ? 8 : s.id === "dash" ? 21 : s.id === "maze" ? 14 : 8);
    if (s.id === "oven") ex = X + 4;
    rect(ex + 6, ey - 3, 1, 3, C.bark);
    rect(ex - 1, ey - 1, 15, 15, C.ink); rect(ex, ey, 13, 13, C.cream); rect(ex, ey + 12, 13, 1, C.sand2);
    var em = ART.emblem[s.id];
    put(em, ex + 7 - Math.round((em.width - 2) / 2), ey + 7 - Math.round((em.height - 2) / 2));
    if (save.won[s.id]) put(ART.miniCup, ex + 10, ey - 5);
    if (hot) { alpha(0.5 + Math.sin(t * 0.2) * 0.3); rect(ex - 2, ey - 2, 17, 1, C.yellow); rect(ex - 2, ey + 14, 17, 1, C.yellow); rect(ex - 2, ey - 2, 1, 17, C.yellow); rect(ex + 14, ey - 2, 1, 17, C.yellow); alpha(1); }
  };

  var hubScene = function (fromId) {
    if (!GROUND) GROUND = paintGround();
    var p = { x: 32 * 8 + 4, y: (dockTop - 1) * 8 + 6, dir: "up", step: 0, moving: false };
    if (fromId) { var s0 = STALL[fromId]; p.x = s0.x * 8 + 4; p.y = s0.y * 8 + 7; p.dir = "down"; }
    var lastTile = Math.floor(p.x / 8) + "," + Math.floor((p.y - 1) / 8);
    var talk = null, cam = { x: 0, y: 0 }, t = 0, fx = [], near = null;
    var cheer = wins() === 5 && !save.ended ? 360 : 0, sparks = [];
    var gulls = [0, 1, 2].map(function (i) { return { x: 60 + i * 180, y: 40 + i * 70, s: i % 2 ? -0.35 : 0.4, h: 26 + i * 6 }; });
    var flutters = [0, 1, 2, 3, 4].map(function (i) { return { x: 180 + i * 50, y: 120 + (i % 3) * 30, ph: i * 1.7, c: [C.white, C.yellow, C.pink, C.sky, C.white][i] }; });
    var clouds = [0, 1, 2].map(function (i) { return { x: i * 200, y: 30 + i * 90, s: 0.12 + i * 0.03 }; });
    var splashes = [];

    var free = function (x, y) {
      var pts = [[x - 3, y - 3], [x + 2, y - 3], [x - 3, y - 1], [x + 2, y - 1]];
      return pts.every(function (q) {
        var tx = Math.floor(q[0] / 8), ty = Math.floor(q[1] / 8);
        return !SOLID[tileAt(tx, ty)] && !blockers[tx + "," + ty];
      });
    };
    var startTalk = function (s, kind) {
      var lines;
      if (kind === "monument") {
        var n = wins();
        lines = n === 5 ? "All five trophies shine on the monument. You are the Island Champion! Come back and beat your best scores any time."
          : "The monument holds five trophies. " + n + " of 5 won so far. Beat a champion's challenge to put their trophy here.";
        talk = { who: "Monument", lines: wrap(lines, 236), n: 0, stall: null };
      } else if (kind === "sign") {
        talk = { who: "Signpost", lines: wrap("Welcome to Pantry Island! Five champions, five challenges. Walk into a stall or talk to its champion to play.", 236), n: 0, stall: null };
      } else {
        lines = save.won[s.id] ? "You beat me already! Your best is " + (save.best[s.id] || 0) + ". Fancy another go?" : s.hello;
        talk = { who: s.who, lines: wrap(lines, 236), n: 0, stall: s };
      }
      talk.total = talk.lines.join("").length;
      sfx("select");
      say(talk.who + ": " + talk.lines.join(" ") + (talk.stall ? " Press Z to play, X for later." : ""));
    };

    return {
      enter: function () { say(fromId ? "Back on the island." : "Pantry Island. Walk to a stall and talk to its champion to play. Five trophies to win."); },
      update: function () {
        t++;
        gulls.forEach(function (g) { g.x += g.s; if (g.x > PW + 30) g.x = -30; if (g.x < -30) g.x = PW + 30; });
        clouds.forEach(function (c) { c.x += c.s; if (c.x > PW + 100) { c.x = -100; c.y = rnd(0, PH - 40); } });
        flutters.forEach(function (b) { b.ph += 0.05; b.x += Math.cos(b.ph * 0.7) * 0.4; b.y += Math.sin(b.ph * 1.3) * 0.3; });
        if (t % 40 === 0) {
          var sx = cam.x + rnd(0, W), sy = cam.y + rnd(0, H);
          if (tileAt(Math.floor(sx / 8), Math.floor(sy / 8)) === T.DEEP && islandF(sx / 8, sy / 8) > 1.25) splashes.push({ x: sx, y: sy, life: 40 });
        }
        splashes = splashes.filter(function (q) { return --q.life > 0; });
        // Smoke from the oven, steam from the dumpling house.
        if (t % 9 === 0) { var o = STALL.oven; puff(fx, o.x * 8 + 4 + 10, o.y * 8 - 46, 1, "rgba(220,220,230,0.6)"); }
        if (t % 13 === 0) { var d = STALL.dash; puff(fx, d.x * 8 + 4 + rnd(-6, 6), d.y * 8 - 46, 1, "rgba(255,255,255,0.7)"); }
        fx.forEach(function (q) { if (q.r) q.vx += 0.01; });
        stepParts(fx);
        if (cheer) {
          cheer--;
          if (cheer % 16 === 0) { burst(sparks, 32 * 8 + 4 + rnd(-50, 50), 20 * 8 - rnd(20, 60), 28, [C.yellow, C.pink, C.white, C.lime, C.aqua], 2); sfx("pop"); }
          sparks.forEach(function (q) { q.g = 0.03; });
          stepParts(sparks);
          if (!cheer || hit.a || hit.start) { cheer = 0; save.ended = true; persist(); }
          return;
        }
        if (talk) {
          if (talk.n < talk.total) { talk.n += 1.6; if (t % 4 === 0) sfx("talk"); }
          if (hit.a || hit.start || hit.tap) {
            if (talk.n < talk.total) talk.n = talk.total;
            else if (talk.stall) { sfx("select"); go(playScene(talk.stall.id)); }
            else talk = null;
          } else if (hit.b || hit.back) talk = null;
          return;
        }
        if (hit.back) { close(); return; }
        var dx = (held.right ? 1 : 0) - (held.left ? 1 : 0), dy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
        var sp = dx && dy ? 0.85 : 1.2;
        p.moving = !!(dx || dy);
        if (dx && free(p.x + dx * sp, p.y)) p.x += dx * sp;
        if (dy && free(p.x, p.y + dy * sp)) p.y += dy * sp;
        if (dy) p.dir = dy < 0 ? "up" : "down";
        if (dx && !dy) p.dir = dx < 0 ? "left" : "right";
        if (p.moving) { p.step++; if (p.step % 14 === 0) puff(fx, p.x, p.y - 1, 1, "rgba(230,210,170,0.7)"); }
        var tx = Math.floor(p.x / 8), ty = Math.floor((p.y - 1) / 8), key = tx + "," + ty;
        if (key !== lastTile) {
          lastTile = key;
          if (tileAt(tx, ty) === T.DOOR) { var s = STALLS.filter(function (q) { return q.x === tx && q.y - 1 === ty; })[0]; if (s) startTalk(s); }
        }
        near = null;
        STALLS.forEach(function (q) { if (Math.abs(q.x * 8 + 4 - p.x) < 44 && Math.abs(q.y * 8 - p.y) < 40) near = q; });
        if (hit.a || hit.tap) {
          var f = { up: [0, -10], down: [0, 7], left: [-8, -2], right: [8, -2] }[p.dir];
          var fxT = Math.floor((p.x + f[0]) / 8), fyT = Math.floor((p.y + f[1]) / 8), who = blockers[fxT + "," + fyT];
          if (who && who.id) startTalk(who);
          else if (who === "sign") startTalk(null, "sign");
          else if (tileAt(fxT, fyT) === T.MONU) startTalk(null, "monument");
        }
      },
      draw: function () {
        cam.x = clamp(Math.round(p.x - W / 2), 0, PW - W);
        cam.y = clamp(Math.round(p.y - H / 2 - 8), 0, PH - H);
        ctx.drawImage(GROUND.frames[(t >> 4) % 4], -cam.x, -cam.y);
        splashes.forEach(function (q) {
          var k = 1 - q.life / 40, X = q.x - cam.x, Y = q.y - cam.y;
          if (k < 0.3) { rect(X - 1, Y - 3 + k * 6, 2, 3, C.sky); dot(X, Y - 5 + k * 8, C.foam); }
          alpha(1 - k); ellipse(X, Y, 2 + k * 8, 1 + k * 3, C.foam); ellipse(X, Y, 1 + k * 7, k * 2, C.sea); alpha(1);
        });
        var list = [];
        things.forEach(function (o) { list.push({ y: o.y * 8 + 7, f: function () { drawThing(o, cam.x, cam.y, t); } }); });
        STALLS.forEach(function (s) {
          list.push({ y: s.y * 8 - 1, f: function () { drawStall(s, cam.x, cam.y, t, near === s && !talk); } });
          list.push({ y: s.ny * 8 + 7, f: function () {
            var X = s.nx * 8 - 2 - cam.x, Y = s.ny * 8 - 9 - cam.y, ch = ART.champs[s.id];
            shadow(X + 6, Y + 16, 5, 2);
            var blink = (t + s.i * 50) % 180 < 6;
            put(blink ? ch.blink : ch.down[0], X, Y + ((t >> 5) % 2));
            if (near === s && !talk) put(ART.bubble, X + 2, Y - 13 + Math.round(Math.sin(t * 0.15) * 1.5));
          } });
        });
        list.push({ y: 20 * 8 + 7, f: function () {
          var X = 30 * 8 - 2 - cam.x, Y = 20 * 8 - 4 - cam.y;
          shadow(X + 22, Y + 13, 24, 3);
          put(ART.plinth, X, Y);
          STALLS.forEach(function (s, i) {
            var won = save.won[s.id], cx2 = X + 3 + i * 8;
            put(won ? ART.miniCup : ART.miniNo, cx2, Y - 7);
            if (won && ((t + i * 17) % 70) < 5) { dot(cx2 + 1, Y - 6, C.white); dot(cx2 + 2, Y - 8, C.white); }
          });
          if (wins() === 5) {
            shadow(X + 22, Y - 1, 5, 1);
            put(ART.gold.down[0], X + 16, Y - 26);
            if ((t >> 3) % 6 === 0) { dot(X + 19, Y - 24, C.white); dot(X + 26, Y - 18, C.white); }
          }
        } });
        list.push({ y: dockEnd * 8 + 14, f: function () {
          var X = 33 * 8 + 1 - cam.x, Y = dockEnd * 8 - 14 - cam.y + Math.round(Math.sin(t * 0.05));
          alpha(0.5); ellipse(X + 15, Y + 27, 16, 2, C.foam); alpha(1);
          put(ART.boat, X, Y);
        } });
        list.push({ y: p.y, f: function () {
          var face = p.dir === "left" || p.dir === "right" ? "side" : p.dir;
          var fr = p.moving ? [1, 0, 2, 0][(p.step >> 3) % 4] : 0;
          shadow(p.x - cam.x, p.y - cam.y, 5, 2);
          put(ART.chef[face][fr], p.x - 6 - cam.x, p.y - 16 - cam.y - (p.moving && fr ? 1 : 0), p.dir === "left");
        } });
        list.sort(function (a, b) { return a.y - b.y; }).forEach(function (o) { o.f(); });
        drawParts(fx, cam.x, cam.y);
        flutters.forEach(function (b) {
          var X = b.x - cam.x, Y = b.y - cam.y, up = (t >> 2) % 2;
          dot(X, Y, C.ink); rect(X - 2, Y - (up ? 1 : 0), 2, 1 + up, b.c); rect(X + 1, Y - (up ? 1 : 0), 2, 1 + up, b.c);
        });
        gulls.forEach(function (g) {
          var X = g.x - cam.x, Y = g.y - cam.y + Math.sin(t * 0.04 + g.x * 0.01) * 4, up = (t >> 3) % 2;
          alpha(0.25); rect(X + 4, Y + g.h, 5, 1, C.ink); alpha(1);
          rect(X, Y + (up ? 0 : 2), 3, 1, C.white); rect(X + 3, Y + 1, 2, 2, C.white); dot(X + 5, Y + 2, C.orange); rect(X + 5, Y + (up ? 0 : 2), 3, 1, C.white);
          dot(X, Y + (up ? 0 : 2), C.grey); dot(X + 7, Y + (up ? 0 : 2), C.grey);
        });
        alpha(0.14);
        clouds.forEach(function (c) { ctx.drawImage(GROUND.cloud, Math.round(c.x - cam.x), Math.round(c.y - cam.y)); });
        alpha(1);
        drawParts(sparks, cam.x, cam.y);

        // HUD: the trophy plaque, the stall you're near, and what the keys do.
        if (!cheer) {
          panel(3, 3, 62, 19, "wood");
          STALLS.forEach(function (s, i) { put(save.won[s.id] ? ART.miniCup : ART.miniNo, 9 + i * 11, 9); });
        }
        if (near && !talk && !cheer) {
          var bw = Math.max(measure(near.name, "big", 2), measure(near.style, "small", 1)) + 22;
          panel(W / 2 - bw / 2, 4, bw, 30, "plum");
          text(near.name, W / 2, 10, C.yellow, { scale: 2, align: "c", shadow: C.ink });
          text(near.style, W / 2, 26, C.cream, { font: "small", align: "c" });
        }
        if (!talk && !cheer) prompts([["Z", "talk"], ["Esc", "leave"]], W - 4, H - 11, C.white, "r");
        if (cheer) {
          var cy2 = 34 + Math.round(Math.sin(t * 0.08) * 2);
          panel(36, cy2 - 8, 248, 50, "plum");
          var l = drawLogo("Island Champion!", W / 2, cy2 - 2, [C.white, C.yellow, C.amber, C.orange], 2, C.wine);
          text("all five trophies won. the island is yours.", W / 2, cy2 + l.height + 2, C.cream, { font: "small", align: "c" });
        }
        if (talk) {
          var bx = 6, bh = 54, byy = H - bh - 4, hasP = !!talk.stall;
          panel(bx, byy, W - 12, bh);
          var tx0 = bx + 10;
          if (hasP) {
            panel(bx + 5, byy + 5, 34, 44, "wood");
            rect(bx + 8, byy + 8, 28, 38, C.sky); rect(bx + 8, byy + 34, 28, 12, C.green); rect(bx + 8, byy + 34, 28, 1, C.grass3);
            putScaled(ART.champs[talk.stall.id].down[0], bx + 10, byy + 8, 2);
            tx0 = bx + 46;
          }
          var nw = measure(talk.who, "big", 1) + 14;
          panel(tx0 - 4, byy - 9, nw, 15, "plum");
          text(talk.who, tx0 + 3, byy - 4, C.yellow);
          var left = Math.floor(talk.n);
          talk.lines.forEach(function (ln, i) {
            var show = ln.slice(0, Math.max(0, left));
            left -= ln.length;
            if (show) text(show, tx0, byy + 9 + i * 10, C.white, { shadow: C.ink });
          });
          if (talk.n >= talk.total) {
            if (talk.stall) prompts([["Z", "play"], ["X", "later"]], W - 14, byy + bh - 13, C.yellow, "r");
            else prompts([["Z", "ok"]], W - 14, byy + bh - 13, C.yellow, "r");
          }
        }
      }
    };
  };

  // ===================================================================================
  // Playing a challenge: the ready card, pausing, and the result
  // ===================================================================================
  var playScene = function (id) {
    var s = STALL[id], g = GAMES[id](), state = "ready", sel = 0, t = 0, ended = false;
    return {
      enter: function () { say(s.name + ", " + s.style + ". " + s.help.map(function (h) { return h[0] + " " + h[1]; }).join(". ") + ". " + s.tip + " Press Z to begin."); },
      pause: function () { if (state === "play") { state = "pause"; sel = 0; } },
      update: function () {
        t++;
        if (state === "ready") {
          if (t > 15 && (hit.a || hit.start || hit.tap)) { state = "play"; sfx("select"); }
          else if (hit.b || hit.back) go(hubScene(id));
          return;
        }
        if (state === "pause") {
          if (hit.up || hit.down) { sel = 1 - sel; sfx("blip"); }
          if (hit.a || hit.start) { if (sel === 0) state = "play"; else go(hubScene(id)); }
          else if (hit.b) state = "play";
          else if (hit.back) go(hubScene(id));
          return;
        }
        if (hit.start || hit.back) { state = "pause"; sel = 0; sfx("blip"); say("Paused."); return; }
        g.update();
        if (g.over && !ended) { ended = true; go(resultScene(id, g.won, g.score)); }
      },
      draw: function () {
        g.draw();
        alpha(1);
        if (state === "ready") {
          alpha(0.55); rect(0, 0, W, H, C.ink); alpha(1);
          var py = 18 + Math.max(0, 20 - t * 2);
          panel(20, py, 280, 144);
          panel(28, py + 10, 42, 54, "wood");
          rect(31, py + 13, 36, 48, C.sky); rect(31, py + 45, 36, 16, C.green); rect(31, py + 45, 36, 1, C.grass3);
          putScaled(ART.champs[id].down[0], 36, py + 15, 2);
          text(s.who, 49, py + 68, C.cream, { font: "small", align: "c" });
          var em = ART.emblem[id];
          put(em, 276 - em.width / 2, py + 12);
          drawLogo(s.name, 170, py + 10, [C.white, C.yellow, C.amber, C.orange], 2, C.wine);
          ribbon(170, py + 34, s.style, C.red, C.wine);
          s.help.forEach(function (h, i) { prompts([h], 84, py + 58 + i * 13, C.white, "l"); });
          wrap(s.tip, 200).forEach(function (ln, i) { text(ln, 84, py + 60 + s.help.length * 13 + i * 8, C.cream, { font: "small" }); });
          if (save.best[id]) text("best " + save.best[id], 288, py + 120, C.lime, { font: "small", align: "r" });
          if ((t >> 4) % 2 === 0 || t < 20) prompts([["Z", "start"], ["X", "back"]], 160, py + 126, C.yellow, "c");
        } else if (state === "pause") {
          alpha(0.6); rect(0, 0, W, H, C.ink); alpha(1);
          panel(92, 46, 136, 84);
          drawLogo("Paused", W / 2, 56, [C.white, C.yellow, C.amber], 2, C.wine);
          ["carry on", "back to island"].forEach(function (o, i) {
            var yy = 88 + i * 16;
            if (sel === i) { rect(104, yy - 4, 112, 15, C.navy2); put(ART.miniCup, 108, yy - 1); }
            text(o, 122, yy, sel === i ? C.white : C.silver);
          });
        }
      }
    };
  };

  var resultScene = function (id, won, score) {
    var s = STALL[id], first = won && !save.won[id], best = save.best[id] || 0, t = 0, stars = [], confetti = [];
    var newBest = score > best;
    if (newBest) save.best[id] = score;
    if (won) save.won[id] = true;
    persist();
    var bg = gradient(W, H, won ? ["#141433", "#1a1c3a", "#253064", "#3a2a6a"] : ["#1a0c14", "#2a0f1c", "#3c1424", "#2a0f1c"]);
    for (var i = 0; i < 50; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, s: rnd(0.1, 0.6), tw: Math.random() * 6 });
    return {
      enter: function () {
        sfx(won ? "win" : "lose");
        say(won ? s.name + " cleared! Score " + score + (first ? ". You won " + s.who + "'s trophy." : ".") + " Press Z to go back to the island."
                : "Game over. Score " + score + ". Press Z to try again, X for the island.");
      },
      update: function () {
        t++;
        stars.forEach(function (q) { q.y += q.s; if (q.y > H) { q.y = 0; q.x = Math.random() * W; } });
        if (won && t % 3 === 0 && t < 240) confetti.push({ x: rnd(0, W), y: -4, vx: rnd(-0.4, 0.4), vy: rnd(0.6, 1.4), life: 200, col: pick([C.yellow, C.pink, C.aqua, C.lime, C.white, C.orange]) });
        stepParts(confetti);
        if (t < 40) return;
        if (hit.a || hit.start || hit.tap) go(won ? hubScene(id) : playScene(id));
        else if (hit.b || hit.back) go(hubScene(id));
      },
      draw: function () {
        ctx.drawImage(bg, 0, 0);
        stars.forEach(function (q) { var on = ((t * 0.1 + q.tw) | 0) % 5; if (on) dot(q.x, q.y, q.s > 0.4 ? C.white : C.navy3); });
        confetti.forEach(function (p) { rect(p.x, p.y, 2, (t + p.x) % 8 < 4 ? 2 : 1, p.col); });
        if (won) {
          drawLogo("Clear!", W / 2, 8, [C.white, C.yellow, C.amber, C.orange, C.red], 4, C.wine);
          var b = Math.round(Math.abs(Math.sin(t * 0.07)) * 5);
          alpha(0.28);
          for (var ry = 0; ry < 12; ry++) { var ra = t * 0.012 + ry * Math.PI / 6; for (var rr = 12; rr < 46; rr += 2) { var rw = 1 + rr / 12; rect(W / 2 + Math.cos(ra) * rr - rw / 2, 66 + Math.sin(ra) * rr * 0.8 - rw / 2, rw, rw, ry % 2 ? C.amber : C.yellow); } }
          alpha(1);
          putScaled(ART.cup, W / 2 - 15, 50 - b, 2);
          for (var k = 0; k < 4; k++) { var a = t * 0.05 + k * 1.57, sx = W / 2 + Math.cos(a) * 32, sy = 66 + Math.sin(a) * 16; rect(sx - 1, sy, 3, 1, C.white); rect(sx, sy - 1, 1, 3, C.white); }
          text(first ? s.who + "'s trophy is yours" : s.name + " beaten again", W / 2, 90, C.cream, { align: "c", outline: true });
        } else {
          drawLogo("Game over", W / 2, 20, [C.white, C.pink, C.red, C.wine], 4, C.ink);
          put(ART.emblem[id], W / 2 - 6, 64);
          text(s.name, W / 2, 84, C.silver, { align: "c", outline: true });
        }
        panel(88, 102, 144, 40);
        text("score", 102, 111, C.silver, { font: "small" });
        text(String(score), 218, 109, C.white, { scale: 2, align: "r", shadow: C.ink });
        text(newBest ? "new best!" : "best " + Math.max(best, score), 102, 128, newBest ? C.lime : C.cream, { font: "small" });
        if (t >= 40 && ((t >> 4) % 2 === 0 || t < 70)) prompts(won ? [["Z", "back to the island"]] : [["Z", "try again"], ["X", "island"]], W / 2, 156, C.yellow, "c");
      }
    };
  };

  // ===================================================================================
  // Start: load the five challenges, then switch the screen on.
  // ===================================================================================
  var GAMES = {};
  var play = function (id) { if (!GAMES[id]) return; open(); scene = null; go(playScene(id)); };
  window.pantryIsland = { open: open, close: close, play: play };
  var start = function () {
    var kit = {
      W: W, H: H, C: C, held: held, hit: hit, pointer: pointer,
      rect: rect, dot: dot, disc: disc, ellipse: ellipse, shadow: shadow, alpha: alpha, img: img, sprite: sprite, paint: paint, pixels: pixels,
      gradient: gradient, outline: outline, put: put, putScaled: putScaled, text: text, measure: measure, panel: panel, keycap: keycap,
      prompts: prompts, drawLogo: drawLogo, burst: burst, puff: puff, stepParts: stepParts, drawParts: drawParts, sfx: sfx, toast: toast, say: say,
      clamp: clamp, rnd: rnd, pick: pick, hash: hash, vnoise: vnoise, bayer: bayer, hits: hits, mk: mk,
      still: function () { return still.matches; },
      ctx: function () { return ctx; }, art: function () { if (!ART) ART = buildArt(); return ART; }
    };
    GAMES = window.pantryIslandGames(kit);
    open();
  };
  if (window.pantryIslandGames) setTimeout(start, 0);
  else {
    var gs = document.createElement("script");
    gs.src = (me && me.src ? me.src : "/static/js/island.js").replace(/island\.js(\?.*)?$/, "island-games.js$1");
    gs.onload = start;
    document.body.appendChild(gs);
  }
})();
