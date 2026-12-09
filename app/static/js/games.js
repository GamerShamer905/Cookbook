// Two games and a news reader that open as windows over any page (windows.js moves and sizes them).
// Chilli Sweeper: uncover the kitchen floor without touching a chilli.
// Noodle Snake: steer a noodle to the food without hitting the edge or itself.
// Food News: a reader for the BBC food headlines in the taskbar.
(function () {
  "use strict";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var still = matchMedia("(prefers-reduced-motion: reduce)");
  var touchy = matchMedia("(pointer: coarse)");

  // ---------------------------------------------------------------- Chilli Sweeper
  (function () {
    var win = $("#sweeper"), grid = $("#sw-grid"), leftEl = $("#sw-left"), timeEl = $("#sw-time"), msg = $("#sw-msg");
    if (!grid) return;
    var SIZES = { easy: { w: 9, h: 9, n: 10 }, big: { w: 16, h: 16, n: 40 } };
    var KEY = "cookbook:sweeper";
    var sizeKey, size, cells, started, over, flags, opened, timer, secs, focusAt = 0;
    var HINT = " Uncover every tile without touching one. " + (matchMedia("(pointer: coarse)").matches
      ? "Press and hold a tile to flag a chilli." : "Right-click or press F to flag a chilli.");

    var around = function (i) {
      var x = i % size.w, y = Math.floor(i / size.w), out = [];
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        var nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < size.w && ny < size.h) out.push(ny * size.w + nx);
      }
      return out;
    };
    var label = function (c, i) {
      var where = "Row " + (Math.floor(i / size.w) + 1) + ", column " + (i % size.w + 1) + ": ";
      if (c.open) return where + (c.chilli ? "chilli" : c.n ? c.n + " chilli" + (c.n > 1 ? "es" : "") + " next to it" : "clear");
      return where + (c.flag ? "flagged" : "covered");
    };
    var ART = {}, artT = $("#sw-art");
    if (artT) $$("[data-art]", artT.content).forEach(function (s) { ART[s.dataset.art] = s.firstElementChild; });
    var paint = function (i) {
      var c = cells[i], b = c.el;
      b.className = "sw-cell" + (c.open ? " open" + (c.n && !c.chilli ? " n" + c.n : "") : "") + (c.flag ? " flag" : "") + (c.boom ? " boom" : "");
      b.textContent = c.open && !c.chilli && c.n ? c.n : "";
      var art = c.open && c.chilli ? "chilli" : c.flag ? "flag" : "";
      if (art && ART[art]) b.appendChild(ART[art].cloneNode(true));
      b.setAttribute("aria-label", label(c, i));
    };
    var tick = function () { secs = Math.min(999, secs + 1); timeEl.textContent = secs; };
    var stop = function () { clearInterval(timer); timer = null; };
    var go = function () { if (started && !over && !timer && !win.hidden && !win.classList.contains("min")) timer = setInterval(tick, 1000); };
    var build = function (key) {
      stop();
      sizeKey = key; size = SIZES[key];
      $$("input[name=sw-size]").forEach(function (r) { r.checked = r.value === key; });
      cells = []; started = false; over = false; flags = 0; opened = 0; secs = 0; focusAt = 0;
      grid.style.setProperty("--w", size.w);
      grid.textContent = "";
      for (var i = 0; i < size.w * size.h; i++) {
        var b = document.createElement("button");
        b.type = "button";
        b.dataset.i = i;
        b.tabIndex = i === 0 ? 0 : -1;
        grid.appendChild(b);
        cells.push({ el: b, chilli: false, open: false, flag: false, boom: false, n: 0 });
      }
    };
    var newGame = function () {
      build(($("input[name=sw-size]:checked") || { value: "easy" }).value);
      cells.forEach(function (c, i) { paint(i); });
      leftEl.textContent = size.n; timeEl.textContent = 0;
      msg.textContent = (size.n === 10 ? "Ten" : "Forty") + " chillies are hiding on the floor." + HINT;
      // The big kitchen needs a wider window to keep the tiles a usable size.
      if (sizeKey === "big" && !win.hidden && win.style.width && parseInt(win.style.width, 10) < 440) win.style.width = "440px";
    };
    var count = function () { cells.forEach(function (c, i) { c.n = around(i).filter(function (j) { return cells[j].chilli; }).length; }); };
    var plant = function (safe) {
      var keepClear = around(safe).concat(safe), spots = [];
      for (var i = 0; i < cells.length; i++) if (keepClear.indexOf(i) === -1) spots.push(i);
      for (var k = 0; k < size.n; k++) cells[spots.splice(Math.floor(Math.random() * spots.length), 1)[0]].chilli = true;
      count();
    };
    var finish = function (won, hit) {
      over = true; stop();
      cells.forEach(function (c, i) {
        if (c.chilli) { if (won) c.flag = true; else if (!c.flag) c.open = true; }
        paint(i);
      });
      if (won) { flags = size.n; leftEl.textContent = 0; msg.textContent = "Every chilli found in " + secs + " seconds. Nicely done."; }
      else { cells[hit].boom = true; paint(hit); msg.textContent = "Too hot! That one was a chilli. Press New game to try again."; }
    };
    var reveal = function (i) {
      var c = cells[i];
      if (over || c.open || c.flag) return;
      if (!started) { started = true; plant(i); go(); }
      if (c.chilli) { c.open = true; finish(false, i); return; }
      var todo = [i];
      while (todo.length) {
        var j = todo.pop(), d = cells[j];
        if (d.open || d.flag) continue;
        d.open = true; opened++; paint(j);
        if (!d.n) around(j).forEach(function (k) { if (!cells[k].open) todo.push(k); });
      }
      if (opened === cells.length - size.n) finish(true);
    };
    // Pressing an uncovered number whose chillies are all flagged uncovers the rest around it.
    var chord = function (i) {
      var c = cells[i];
      if (!c.open || !c.n || over) return;
      var near = around(i);
      if (near.filter(function (j) { return cells[j].flag; }).length !== c.n) return;
      near.forEach(reveal);
    };
    var flag = function (i) {
      var c = cells[i];
      if (over || c.open) return;
      c.flag = !c.flag; flags += c.flag ? 1 : -1;
      leftEl.textContent = size.n - flags;
      paint(i);
    };
    var act = function (i) { if (cells[i].open) chord(i); else reveal(i); };

    // A long press flags on touch screens. Android also fires contextmenu on a long press,
    // so only a mouse's right-click flags through contextmenu.
    var held = null, heldFired = false, lastType = "mouse";
    grid.addEventListener("click", function (e) {
      var b = e.target.closest(".sw-cell");
      if (!b) return;
      if (heldFired) { heldFired = false; return; }
      act(+b.dataset.i);
    });
    grid.addEventListener("contextmenu", function (e) {
      var b = e.target.closest(".sw-cell");
      if (!b) return;
      e.preventDefault();
      if (lastType !== "mouse") return;
      flag(+b.dataset.i);
    });
    grid.addEventListener("pointerdown", function (e) {
      lastType = e.pointerType || "mouse"; heldFired = false;
      var b = e.target.closest(".sw-cell");
      if (!b || lastType === "mouse") return;
      held = setTimeout(function () { heldFired = true; flag(+b.dataset.i); if (navigator.vibrate) navigator.vibrate(20); }, 450);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (t) { grid.addEventListener(t, function () { clearTimeout(held); }); });
    grid.addEventListener("keydown", function (e) {
      var b = e.target.closest(".sw-cell");
      if (!b) return;
      var i = +b.dataset.i, x = i % size.w, y = Math.floor(i / size.w), to = null;
      if (e.key === "ArrowLeft" && x > 0) to = i - 1;
      if (e.key === "ArrowRight" && x < size.w - 1) to = i + 1;
      if (e.key === "ArrowUp" && y > 0) to = i - size.w;
      if (e.key === "ArrowDown" && y < size.h - 1) to = i + size.w;
      if (to !== null) {
        e.preventDefault();
        cells[focusAt].el.tabIndex = -1; focusAt = to; cells[to].el.tabIndex = 0; cells[to].el.focus();
      } else if (e.key === "f" || e.key === "F") { e.preventDefault(); flag(i); }
    });
    grid.addEventListener("focusin", function (e) {
      var b = e.target.closest(".sw-cell");
      if (b) { cells[focusAt].el.tabIndex = -1; focusAt = +b.dataset.i; b.tabIndex = 0; }
    });
    $("#sw-new").addEventListener("click", newGame);
    $$("input[name=sw-size]").forEach(function (r) { r.addEventListener("change", newGame); });
    win.addEventListener("win:close", stop);
    win.addEventListener("win:hide", stop);
    win.addEventListener("win:open", go);
    new MutationObserver(function () { if (win.hidden || win.classList.contains("min")) stop(); else go(); })
      .observe(win, { attributes: true, attributeFilter: ["class", "hidden"] });

    // The board carries on from page to page.
    addEventListener("pagehide", function () {
      try {
        sessionStorage.setItem(KEY, JSON.stringify({
          size: sizeKey, started: started, over: over, secs: secs, msg: msg.textContent,
          cells: cells.map(function (c) { return (c.chilli ? 1 : 0) | (c.open ? 2 : 0) | (c.flag ? 4 : 0) | (c.boom ? 8 : 0); })
        }));
      } catch (e) {}
    });
    var back = null;
    try { back = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
    if (back && SIZES[back.size] && back.cells && back.cells.length === SIZES[back.size].w * SIZES[back.size].h) {
      build(back.size);
      back.cells.forEach(function (v, i) { var c = cells[i]; c.chilli = !!(v & 1); c.open = !!(v & 2); c.flag = !!(v & 4); c.boom = !!(v & 8); });
      count();
      started = back.started; over = back.over; secs = back.secs || 0;
      flags = cells.filter(function (c) { return c.flag; }).length;
      opened = cells.filter(function (c) { return c.open && !c.chilli; }).length;
      cells.forEach(function (c, i) { paint(i); });
      leftEl.textContent = size.n - flags; timeEl.textContent = secs; msg.textContent = back.msg || "";
      go();
    } else newGame();
  })();

  // ---------------------------------------------------------------- Noodle Snake
  (function () {
    var win = $("#snake"), canvas = $("#sn-board"), goBtn = $("#sn-go"), msg = $("#sn-msg"), scoreEl = $("#sn-score");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var COLS = 20, ROWS = 15, C = 16;
    var KEY = "cookbook:snake-best";
    var best = 0;
    try { best = parseInt(localStorage.getItem(KEY), 10) || 0; } catch (e) {}
    $("#sn-best").textContent = best;
    var say = {
      ready: function () { return touchy.matches ? "Swipe on the board or use the arrows below to steer the noodle to the food. Don't hit the edge or your own tail." : "Steer the noodle to the food with the arrow keys or WASD. Space pauses. Don't hit the edge or your own tail."; },
      playing: function () { return touchy.matches ? "Swipe or use the arrows to steer." : "Arrow keys or WASD to steer. Space pauses."; },
      paused: function () { return touchy.matches ? "Paused. Press Carry on." : "Paused. Press Space or Carry on."; },
      again: function () { return touchy.matches ? "Press Play again." : "Press Play again, or an arrow key."; },
    };
    msg.textContent = say.ready();
    var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    // Food, as 4x4 pixel sprites drawn at 4px a pixel: a tomato, an egg, a carrot, a mushroom.
    var FOODS = [
      { pal: { r: "#c8322b", g: "#3a9a4a", w: "#ffffff" }, px: [".g..", "rrrr", "rwrr", ".rr."] },
      { pal: { w: "#fbf6e6", k: "#c8a00e" }, px: [".ww.", "wwww", "wwkw", ".ww."] },
      { pal: { o: "#e0803a", g: "#3a9a4a" }, px: ["..gg", ".oo.", "oo..", "o..."] },
      { pal: { b: "#c98a5e", w: "#fbf6e6" }, px: ["bbbb", "bwbb", ".ww.", ".ww."] },
    ];
    // The board is the same dark pan in light and dark mode, so the noodle and the food always
    // stand out from it. The noodle is one steady colour: stripes flickered as it moved.
    var BOARD = "#1c2126", DOTS = "#2b323a", NOODLE = "#f2c14e", NOODLE_HI = "#ffe08a", EYE = "#1c2126", MARK = "#ff6b5e";
    var snake, dir, queue, food, kind, score, speed, timer, state = "ready";
    // Animation state, counted in game ticks: food blinks in, a bite leaves crumbs, and each
    // swallowed bite travels down the noodle as a bulge.
    var born = 9, crumbs = null, bulges = [], blink = null, count = null, hidden = false, hit = null;
    var css = function (v, fb) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fb; };

    var place = function () {
      var free = [];
      for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
        if (!snake.some(function (s) { return s[0] === x && s[1] === y; })) free.push([x, y]);
      }
      food = free[Math.floor(Math.random() * free.length)];
      kind = FOODS[Math.floor(Math.random() * FOODS.length)];
      born = 0;
    };
    // A food sprite in its cell. `p` is the size of one sprite pixel (4 = full size; new food grows
    // in from 2); `spread` scatters the pixels outwards as crumbs.
    var sprite = function (k, at, spread, p) {
      p = p || 4;
      var o = (16 - p * 4) / 2;
      k.px.forEach(function (row, py) {
        row.split("").forEach(function (ch, px) {
          if (ch === ".") return;
          var ox = spread ? Math.round((px - 1.5) * spread) : 0, oy = spread ? Math.round((py - 1.5) * spread) : 0;
          ctx.fillStyle = k.pal[ch]; ctx.fillRect(at[0] * C + o + px * p + ox, at[1] * C + o + py * p + oy, spread ? 3 : p, spread ? 3 : p);
        });
      });
    };
    var draw = function () {
      var ink = css("--ink", "#000");
      ctx.fillStyle = BOARD; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = DOTS;
      for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) ctx.fillRect(x * C + 7, y * C + 7, 2, 2);
      // New food grows in over its first two ticks (full size at once under reduced motion).
      if (food) sprite(kind, food, 0, still.matches || born > 1 ? 4 : born ? 3 : 2);
      if (crumbs && !still.matches) sprite(crumbs.kind, crumbs.at, crumbs.t * 3);
      // The noodle: one continuous strand, each cell joined to the next. After a crash it dims
      // instead of vanishing, so nothing strobes.
      ctx.globalAlpha = hidden ? 0.35 : 1;
      snake.forEach(function (s, i) {
        var fat = bulges.indexOf(i) > -1 ? 2 : 0, x0 = s[0] * C, y0 = s[1] * C;
        ctx.fillStyle = NOODLE;
        ctx.fillRect(x0 + 3 - fat, y0 + 3 - fat, C - 6 + fat * 2, C - 6 + fat * 2);
        var n = snake[i + 1];
        if (n) {
          var dx = n[0] - s[0], dy = n[1] - s[1];
          if (dx) ctx.fillRect(x0 + (dx > 0 ? C - 3 : -3), y0 + 3, 6, C - 6);
          if (dy) ctx.fillRect(x0 + 3, y0 + (dy > 0 ? C - 3 : -3), C - 6, 6);
        }
        ctx.fillStyle = NOODLE_HI;
        ctx.fillRect(x0 + 4 - fat, y0 + 4 - fat, 3, 2);
      });
      {
        var h = snake[0];
        ctx.fillStyle = EYE;
        var ex = dir[0] ? (dir[0] > 0 ? 10 : 4) : 4, ey = dir[1] ? (dir[1] > 0 ? 10 : 4) : 4;
        ctx.fillRect(h[0] * C + ex, h[1] * C + ey, 2, 2);
        ctx.fillRect(h[0] * C + (dir[0] ? ex : 10), h[1] * C + (dir[1] ? ey : 10), 2, 2);
      }
      ctx.globalAlpha = 1;
      // Where it crashed: a red mark on the edge or the knot.
      if (hit) {
        ctx.fillStyle = MARK;
        var hx = Math.max(0, Math.min(COLS - 1, hit[0])), hy = Math.max(0, Math.min(ROWS - 1, hit[1]));
        ctx.fillRect(hx * C + 2, hy * C + 2, C - 4, 3); ctx.fillRect(hx * C + 2, hy * C + C - 5, C - 4, 3);
        ctx.fillRect(hx * C + 2, hy * C + 2, 3, C - 4); ctx.fillRect(hx * C + C - 5, hy * C + 2, 3, C - 4);
      }
      // The countdown before a game: a big pixel numeral in a raised box.
      if (count) {
        var bx = canvas.width / 2 - 28, by = canvas.height / 2 - 30;
        ctx.fillStyle = css("--face", "#c0c0c0"); ctx.fillRect(bx, by, 56, 60);
        ctx.fillStyle = css("--hi", "#fff"); ctx.fillRect(bx, by, 56, 2); ctx.fillRect(bx, by, 2, 60);
        ctx.fillStyle = css("--shade", "#808080"); ctx.fillRect(bx, by + 58, 56, 2); ctx.fillRect(bx + 54, by, 2, 60);
        ctx.fillStyle = ink;
        ctx.font = "700 40px 'Pixelify Sans', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(count), canvas.width / 2, canvas.height / 2 + 2);
      }
    };
    var setScore = function (n) {
      score = n; scoreEl.textContent = n;
      var box = scoreEl.parentNode;
      if (n) { box.classList.remove("bump"); void box.offsetWidth; box.classList.add("bump"); }
    };
    var reset = function () {
      snake = [[6, 7], [5, 7], [4, 7]]; dir = DIRS.right; queue = []; speed = 150;
      crumbs = null; bulges = []; hidden = false; hit = null; clearInterval(blink); blink = null;
      setScore(0); place(); born = 9; draw();
    };
    var stop = function () { clearInterval(timer); timer = null; };
    var run = function () { stop(); timer = setInterval(step, speed); };
    var end = function (why, at) {
      stop(); state = "over"; goBtn.textContent = "Play again"; hit = at; bulges = [];
      if (score > best) { best = score; $("#sn-best").textContent = best; try { localStorage.setItem(KEY, best); } catch (e) {} }
      msg.textContent = why + " You ate " + score + ". " + say.again();
      // The noodle dims twice where it crashed (just the red mark under reduced motion).
      if (still.matches) { draw(); return; }
      var n = 0;
      blink = setInterval(function () {
        hidden = !hidden; draw();
        if (++n >= 4) { clearInterval(blink); blink = null; hidden = false; draw(); }
      }, 220);
    };
    var step = function () {
      if (queue.length) dir = queue.shift();
      born++;
      if (crumbs && ++crumbs.t > 2) crumbs = null;
      bulges = bulges.map(function (i) { return i + 1; }).filter(function (i) { return i < snake.length; });
      var h = [snake[0][0] + dir[0], snake[0][1] + dir[1]];
      if (h[0] < 0 || h[1] < 0 || h[0] >= COLS || h[1] >= ROWS) { end("The noodle went off the plate.", snake[0]); return; }
      var eats = h[0] === food[0] && h[1] === food[1];
      var body = eats ? snake : snake.slice(0, -1);
      if (body.some(function (s) { return s[0] === h[0] && s[1] === h[1]; })) { end("The noodle tied itself in a knot.", h); return; }
      snake.unshift(h);
      if (eats) {
        crumbs = { kind: kind, at: food, t: 1 };
        bulges.push(0);
        setScore(score + 1); place();
        if (speed > 70) { speed -= 4; run(); }
      } else snake.pop();
      draw();
    };
    // A fresh game counts down 3, 2, 1 so you can get your fingers on the keys.
    var countdown = function () {
      state = "counting"; goBtn.textContent = "Pause";
      msg.textContent = say.playing();
      count = 3; draw();
      timer = setInterval(function () {
        count--;
        if (count > 0) { draw(); return; }
        count = null; state = "playing"; run(); draw();
      }, 380);
    };
    var start = function () {
      if (state === "counting") return;
      if (state === "over" || state === "ready") { reset(); countdown(); return; }
      state = "playing"; goBtn.textContent = "Pause";
      msg.textContent = say.playing();
      run();
    };
    var pause = function (why) {
      if (state === "counting") { stop(); count = null; state = "ready"; goBtn.textContent = "Start"; msg.textContent = why || say.ready(); draw(); return; }
      if (state !== "playing") return;
      stop(); state = "paused"; goBtn.textContent = "Carry on";
      msg.textContent = why || say.paused();
    };
    var turn = function (name) {
      var d = DIRS[name], last = queue.length ? queue[queue.length - 1] : dir;
      if (state !== "playing" && state !== "counting") start();
      if (d[0] === -last[0] && d[1] === -last[1]) return;
      if (d[0] === last[0] && d[1] === last[1]) return;
      if (queue.length < 3) queue.push(d);
    };
    goBtn.addEventListener("click", function () { if (state === "playing" || state === "counting") pause(); else start(); });
    $$(".sn-pad [data-dir]").forEach(function (b) { b.addEventListener("click", function () { turn(b.dataset.dir); }); });
    var KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };
    // Keys steer the noodle only while Noodle Snake is the window in front and nothing else has focus.
    document.addEventListener("keydown", function (e) {
      if (win.hidden || win.classList.contains("min")) return;
      var wm = window.cookbookWindows, ae = document.activeElement;
      if (wm && wm.active() !== "snake") return;
      if (!(ae === document.body || ae === null || (win.contains(ae) && ae !== goBtn && !ae.closest(".title-btns")))) return;
      if (KEYS[e.key]) { e.preventDefault(); turn(KEYS[e.key]); }
      else if (e.key === " ") { e.preventDefault(); if (state === "playing" || state === "counting") pause(); else start(); }
    });
    var touch = null;
    canvas.addEventListener("touchstart", function (e) { touch = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
    canvas.addEventListener("touchend", function (e) {
      if (!touch) return;
      var dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
      touch = null;
    });
    win.addEventListener("win:close", function () { pause("Paused while the window was closed. " + say.paused().replace("Paused. ", "")); });
    win.addEventListener("win:hide", function () { pause("Paused while the window was minimised. " + say.paused().replace("Paused. ", "")); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); });
    new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    if (document.fonts) document.fonts.ready.then(draw);
    reset();
  })();

  // ---------------------------------------------------------------- Food News
  // A listbox of headlines: click or arrow keys to read one, Enter or double-click to open it.
  (function () {
    var list = $("#nr-list");
    if (!list) return;
    var items = $$("[role=option]", list), at = 0;
    var head = $("#nr-head"), meta = $("#nr-meta"), sum = $("#nr-sum"), go = $("#nr-go");
    var pick = function (i, focus) {
      i = Math.max(0, Math.min(items.length - 1, i));
      items[at].setAttribute("aria-selected", "false"); items[at].tabIndex = -1;
      at = i;
      var li = items[i];
      li.setAttribute("aria-selected", "true"); li.tabIndex = 0;
      if (focus) li.focus();
      li.scrollIntoView({ block: "nearest" });
      head.textContent = $(".nr-title", li).textContent;
      meta.textContent = "BBC News" + (li.dataset.date ? " \u00b7 " + li.dataset.date : "");
      sum.textContent = li.dataset.summary || "No summary for this one. The full story is on the BBC.";
      go.href = li.dataset.url;
    };
    var open = function () { window.open(items[at].dataset.url, "_blank", "noopener"); };
    list.addEventListener("click", function (e) { var li = e.target.closest("[role=option]"); if (li) pick(items.indexOf(li), true); });
    list.addEventListener("dblclick", function (e) { if (e.target.closest("[role=option]")) open(); });
    list.addEventListener("keydown", function (e) {
      var to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1, PageDown: at + 5, PageUp: at - 5 }[e.key];
      if (to !== undefined) { e.preventDefault(); pick(to, true); }
      else if (e.key === "Enter") { e.preventDefault(); open(); }
    });
  })();
})();
