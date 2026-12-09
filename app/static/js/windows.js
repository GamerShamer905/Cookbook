// Windows that float over any page: the two games, recipes opened in a window of their own, and
// the browser itself once you make it smaller. Drag a window by its title bar, resize it from the
// grip in the corner, minimise it to the taskbar or maximise it. Open windows come back where you
// left them when you go to another page. Opening, minimising and restoring use the Windows 98
// zoom: a title bar flies between the icon or taskbar button and the window, and the window's
// body rolls down out of the title bar (closing and minimising roll it back up first).
(function () {
  "use strict";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var floats = $("#floats"), tasks = $("#tasks");
  if (!floats || !tasks) return;

  var still = matchMedia("(prefers-reduced-motion: reduce)");
  var roomy = matchMedia("(min-width: 760px) and (min-height: 560px)");
  var browser = $("#browser"), pageTask = $("#page-task"), taskbar = $(".taskbar");
  var KEY = "cookbook:windows";
  var saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) {}
  saved.w = saved.w || {};
  saved.stack = saved.stack || [];
  if (browser && saved.stack.indexOf("browser") < 0) saved.stack.unshift("browser");
  var save = function () { try { sessionStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} };

  var art = {}, artT = $("#win-icons");
  if (artT) $$("[data-i]", artT.content).forEach(function (s) { art[s.dataset.i] = s.firstElementChild; });
  var clone = function (n) { return art[n] ? art[n].cloneNode(true) : document.createTextNode(""); };

  var area = function () { return { w: document.documentElement.clientWidth, h: innerHeight - (taskbar ? taskbar.offsetHeight : 0) }; };
  var bar = function (el) { return $(".title-bar", el); };
  var rectOf = function (el) { return el ? el.getBoundingClientRect() : null; };

  // ---- the zoom: a title bar flies from one rectangle to another
  // With `fade` the bar also fades out on its way (closing with no icon to fly to).
  // Given a run `r`, the run owns the ghost so halt() can cancel it.
  var zoom = function (from, to, ms, fade, r) {
    return new Promise(function (done) {
      if (still.matches || !from || !to || !to.width || !from.width || !document.body.animate) { done(); return; }
      var g = document.createElement("div");
      g.className = "zoom-ghost";
      g.setAttribute("aria-hidden", "true");
      g.style.cssText = "left:" + to.left + "px;top:" + to.top + "px;width:" + to.width + "px;height:" + to.height + "px";
      document.body.appendChild(g);
      var a = g.animate([
        { transform: "translate(" + (from.left - to.left) + "px," + (from.top - to.top) + "px) scale(" + from.width / to.width + "," + from.height / to.height + ")", opacity: 1 },
        { transform: "none", opacity: fade ? 0 : 1 }
      ], { duration: ms || 240, easing: "cubic-bezier(0.3, 0, 0.2, 1)" });
      if (r) r.ghost = a;
      // A background tab can pause the animation; never leave a window waiting on it.
      var over = false, end = function () { if (over) return; over = true; g.remove(); done(); };
      a.onfinish = end; a.oncancel = end;
      setTimeout(end, (ms || 240) + 120);
    });
  };

  // ---- the roll: the body unrolls out of the title bar, or rolls back up into it. Reduced motion
  // swaps the movement for a short fade. One run per window, so a newer action can cancel it.
  var runs = new WeakMap();
  var halt = function (el) {
    var r = runs.get(el);
    if (!r) return;
    runs.delete(el);
    r.dead = true;
    if (r.a) r.a.cancel();
    if (r.ghost) {
      // Cancelling drops the transform at once; take the ghost off now rather than at the async cancel event.
      var gt = r.ghost.effect && r.ghost.effect.target;
      r.ghost.cancel();
      if (gt) gt.remove();
    }
    clearTimeout(r.timer);
    el.style.visibility = "";
    delete el.dataset.leaving;
  };
  var settle = function (el, r) {
    if (r.a) r.a.cancel();
    if (runs.get(el) === r) runs.delete(el);
  };
  // Resolves true when it ran to the end, false if something cancelled it.
  var roll = function (el, out, r) {
    return new Promise(function (done) {
      var box = rectOf(el), tb = rectOf(bar(el));
      if (!el.animate || !box || !tb || !box.height) { done(!r.dead); return; }
      var ms, a;
      if (still.matches) {
        ms = out ? 90 : 120;
        a = el.animate([{ opacity: out ? 1 : 0 }, { opacity: out ? 0 : 1 }], { duration: ms, easing: "ease-out", fill: out ? "forwards" : "none" });
      } else {
        var cut = "inset(0px 0px " + Math.max(0, box.bottom - tb.bottom) + "px 0px)", all = "inset(0px 0px 0px 0px)";
        ms = out ? 120 : 180;
        a = el.animate([{ clipPath: out ? all : cut }, { clipPath: out ? cut : all }], {
          duration: ms, easing: out ? "cubic-bezier(0.4, 0, 1, 1)" : "cubic-bezier(0.16, 1, 0.3, 1)", fill: out ? "forwards" : "none"
        });
      }
      r.a = a;
      // A background tab can pause the animation; never leave a window half-hidden.
      var end = function () { if (r.over) return; r.over = true; clearTimeout(r.timer); done(!r.dead); };
      a.onfinish = end; a.oncancel = end;
      r.timer = setTimeout(end, ms + 120);
    });
  };
  // Show a window only once its zoom lands, then unroll it.
  var arrive = function (el, from, ms) {
    halt(el);
    var r = { dead: false };
    runs.set(el, r);
    el.style.visibility = "hidden";
    return zoom(from, rectOf(bar(el)), ms, false, r).then(function () {
      if (r.dead) return;
      el.style.visibility = "";
      return roll(el, false, r).then(function () { settle(el, r); });
    });
  };

  // ---- the stack: which window is in front. A docked (maximised) browser is the backdrop and
  // stays under the floating windows; once restored down it stacks with them.
  var byId = function (id) { return id === "browser" ? browser : document.getElementById(id); };
  var floating = function () { return !!browser && browser.classList.contains("floating"); };
  var shown = function (id) { var el = byId(id); return !!el && !el.hidden && !el.classList.contains("min") && !el.dataset.leaving; };
  var open = function () { return saved.stack.filter(function (id) { return id !== "browser"; }).map(byId).filter(Boolean); };
  var activeId = null;
  var restack = function () {
    var z = 20;
    saved.stack.forEach(function (id) {
      var el = byId(id);
      if (!el) return;
      el.style.zIndex = id === "browser" && !floating() ? "" : z++;
    });
    var live = saved.stack.filter(shown);
    activeId = live.length ? live[live.length - 1] : (browser ? "browser" : null);
    // (A window rolling up is left alone: a class change would wake the games' observers.)
    $$(".win.float, #browser").forEach(function (el) { if (!el.dataset.leaving) el.classList.toggle("inactive", el.id !== activeId); });
    $$(".task", tasks).forEach(function (t) {
      var on = t === pageTask ? activeId === "browser" : t.dataset.for === activeId;
      t.classList.toggle("on", on);
      if (t.tagName === "BUTTON") t.setAttribute("aria-pressed", on ? "true" : "false");
    });
  };
  var front = function (id) {
    saved.stack = saved.stack.filter(function (x) { return x !== id; });
    saved.stack.push(id);
    restack(); save();
  };
  window.cookbookWindows = {
    active: function () { return activeId; },
    open: function (id) { var el = byId(id); if (el) show(el, null); }
  };

  // ---- geometry
  var clampGeo = function (g) {
    var a = area();
    g.w = Math.max(220, Math.min(g.w, a.w - 8));
    if (g.h) g.h = Math.max(140, Math.min(g.h, a.h - 8));
    g.x = Math.max(0, Math.min(g.x, a.w - g.w));
    g.y = Math.max(0, Math.min(g.y, a.h - 30));
    return g;
  };
  var apply = function (el, g) {
    if (!roomy.matches || el.classList.contains("max")) { el.style.left = el.style.top = el.style.width = el.style.height = ""; return; }
    g = clampGeo(g);
    el.style.left = g.x + "px"; el.style.top = g.y + "px"; el.style.width = g.w + "px";
    el.style.height = g.h ? g.h + "px" : "";
  };
  var defaultGeo = function (el) {
    var a = area(), n = open().filter(function (w) { return w !== el; }).length;
    var w = Math.min(+el.dataset.w || 360, a.w - 24), h = el.dataset.h ? Math.min(+el.dataset.h, a.h - 32) : 0;
    // Beside the windows already open (clear of the desktop icons) when there's room, else cascaded.
    var others = open().filter(function (o) { return o !== el && !o.hidden && !o.classList.contains("min"); });
    var left = others.reduce(function (m, o) { return Math.min(m, o.getBoundingClientRect().left); }, a.w);
    if (others.length && left - w - 16 >= 130) return { x: left - w - 16, y: 16, w: w, h: h };
    return { x: Math.max(12, a.w - w - 24 - n * 28), y: 16 + n * 28, w: w, h: h };
  };
  var geoOf = function (el) {
    var r = el.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  };

  // ---- taskbar buttons
  var taskFor = function (el) {
    var t = $('.task[data-for="' + el.id + '"]', tasks);
    if (t) return t;
    t = document.createElement("button");
    t.type = "button"; t.className = "task"; t.dataset.for = el.id;
    t.appendChild(clone(el.dataset.icon || "doc"));
    var s = document.createElement("span");
    s.textContent = $(".title-text", el).textContent;
    t.appendChild(s);
    t.title = s.textContent;
    t.addEventListener("click", function () {
      if (el.classList.contains("min") || el.dataset.leaving === "min") restore(el);
      else if (activeId === el.id) minimise(el);
      else front(el.id);
    });
    tasks.appendChild(t);
    return t;
  };

  // ---- open, close, minimise, maximise
  var show = function (el, from, quiet) {
    // Reopened while it was still rolling up: cancel that and carry on from there.
    var leave = el.dataset.leaving;
    if (leave && !quiet) {
      if (leave === "min") { restore(el); return; }
      halt(el);
      el.classList.remove("min", "max");
    }
    var first = el.hidden || leave === "close";
    if (first) {
      el.hidden = false;
      // Work out a place only on a screen big enough for floating windows.
      var g = saved.w[el.id] && saved.w[el.id].w ? saved.w[el.id] : roomy.matches ? defaultGeo(el) : {};
      saved.w[el.id] = Object.assign(saved.w[el.id] || {}, g);
      apply(el, g);
      if (saved.w[el.id].max) setMax(el, true);
      taskFor(el);
      el.dispatchEvent(new CustomEvent("win:open"));
      document.dispatchEvent(new CustomEvent("win:any"));
    }
    if (quiet) return;
    if (el.classList.contains("min")) { restore(el); return; }
    front(el.id);
    if (first) arrive(el, from);
  };
  var onScreen = function (r) { return !!r && r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; };
  // State changes at once (games pause); only the hiding waits for the body to roll up.
  var close = function (el) {
    if (el.dataset.leaving === "close") return;
    var unseen = el.style.visibility === "hidden";  // still zooming in: nothing to roll up
    halt(el);
    var id = el.id, recipe = el.classList.contains("recipe-win");
    var idle = unseen || el.hidden || el.classList.contains("min"), from = rectOf(bar(el));
    el.dataset.leaving = "close";
    var t = $('.task[data-for="' + id + '"]', tasks);
    if (t) t.remove();
    saved.stack = saved.stack.filter(function (x) { return x !== id; });
    var keep = saved.w[id] || {};
    delete saved.w[id];
    if (!recipe) saved.w[id] = { x: keep.x, y: keep.y, w: keep.w, h: keep.h, closed: true };
    el.dispatchEvent(new CustomEvent("win:close"));
    if (location.hash === "#" + id) history.replaceState(null, "", location.pathname + location.search);
    restack(); save();
    // A recipe reopened mid-roll gets a fresh window, not this dying one.
    if (recipe) el.id = id + "-closing";
    var r = { dead: false };
    var gone = function () {
      settle(el, r);
      delete el.dataset.leaving;
      el.classList.remove("min", "max");
      if (recipe) el.remove(); else el.hidden = true;
    };
    if (idle) { gone(); return; }
    runs.set(el, r);
    roll(el, true, r).then(function (ok) {
      if (!ok) return;
      gone();
      // Back to its icon if one is on screen, else the bar shrinks away where it was.
      var icon = recipe ? null : srcRect($('.desk-icon[data-open="' + id + '"]'));
      if (onScreen(icon)) zoom(from, icon, 160);
      else if (from && from.width) zoom(from, { left: from.left + from.width * 0.375, top: from.top, width: from.width / 4, height: from.height }, 160, true);
    });
  };
  var minimise = function (el) {
    if (el.dataset.leaving) return;
    var unseen = el.style.visibility === "hidden";  // still zooming in: nothing to roll up
    halt(el);
    var from = rectOf(bar(el)), t = $('.task[data-for="' + el.id + '"]', tasks);
    if (unseen) el.classList.add("min"); else el.dataset.leaving = "min";
    (saved.w[el.id] = saved.w[el.id] || {}).min = true;
    el.dispatchEvent(new CustomEvent("win:hide"));
    restack(); save();
    if (unseen) return;
    var r = { dead: false };
    runs.set(el, r);
    roll(el, true, r).then(function (ok) {
      if (!ok) return;
      settle(el, r);
      delete el.dataset.leaving;
      el.classList.add("min");
      zoom(from, rectOf(t), 200);
    });
  };
  var restore = function (el) {
    halt(el);
    el.classList.remove("min");
    if (saved.w[el.id]) saved.w[el.id].min = false;
    front(el.id);
    arrive(el, rectOf($('.task[data-for="' + el.id + '"]', tasks)));
  };
  var setMax = function (el, on) {
    el.classList.toggle("max", on);
    var b = $("[data-max]", el);
    if (b) {
      b.replaceChildren(clone(on ? "g-restore" : "g-max"));
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.setAttribute("aria-label", (on ? "Restore " : "Maximise ") + $(".title-text", el).textContent);
    }
    (saved.w[el.id] = saved.w[el.id] || {}).max = on;
    apply(el, saved.w[el.id]);
  };

  // ---- the browser: docked (maximised) by default; restore it down and it floats
  var floatBrowser = function (on, g) {
    if (!browser) return;
    if (on && !roomy.matches) on = false;
    browser.classList.toggle("floating", on);
    document.documentElement.classList.toggle("browser-floating", on);
    var b = $("[data-max]", browser);
    if (b) {
      b.replaceChildren(clone(on ? "g-max" : "g-restore"));
      b.setAttribute("aria-pressed", on ? "false" : "true");
      b.setAttribute("aria-label", (on ? "Maximise " : "Restore down ") + document.title.split(" · ").pop());
    }
    if (on) {
      var a = area();
      // Leave the desktop icons showing down the left when there's room for them.
      var lx = a.w >= 1100 ? 120 : 12;
      g = g || saved.browser || { x: lx, y: 12, w: Math.round(Math.min(a.w * 0.58, 980)), h: a.h - 24 };
      g = clampGeo(g);
      saved.browser = g;
      browser.style.left = g.x + "px"; browser.style.top = g.y + "px";
      browser.style.width = g.w + "px"; browser.style.height = g.h + "px";
      saved.browserFloat = true;
    } else {
      browser.style.left = browser.style.top = browser.style.width = browser.style.height = "";
      saved.browserFloat = false;
    }
    restack(); save();
  };

  // ---- dragging and resizing
  var wire = function (el) {
    if (el.dataset.wired) return;
    el.dataset.wired = "1";
    var isBrowser = el === browser;
    el.addEventListener("pointerdown", function () { var me = isBrowser ? "browser" : el.id; if (activeId !== me) front(me); }, true);
    var min = $("[data-min]", el), max = $("[data-max]", el), x = $("[data-close]", el);
    if (min) min.addEventListener("click", function () { minimise(el); });
    if (x) x.addEventListener("click", function () { close(el); });
    if (max) max.addEventListener("click", function () {
      if (isBrowser) floatBrowser(!floating());
      else setMax(el, !el.classList.contains("max"));
      save();
    });
    var tb = bar(el), drag = null;
    tb.addEventListener("dblclick", function (e) { if (!e.target.closest(".title-btns") && max) max.click(); });
    tb.addEventListener("pointerdown", function (e) {
      if (!roomy.matches || e.button !== 0 || e.target.closest(".title-btns")) return;
      if (isBrowser ? !floating() : el.classList.contains("max")) return;
      var r = el.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      tb.setPointerCapture(e.pointerId);
      el.classList.add("moving");
    });
    tb.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var a = area();
      el.style.left = Math.max(-el.offsetWidth + 80, Math.min(a.w - 80, e.clientX - drag.dx)) + "px";
      el.style.top = Math.max(0, Math.min(a.h - 26, e.clientY - drag.dy)) + "px";
    });
    var drop = function () {
      if (!drag) return;
      drag = null; el.classList.remove("moving");
      var g = geoOf(el);
      if (isBrowser) saved.browser = g;
      else { var s = saved.w[el.id] = saved.w[el.id] || {}; s.x = g.x; s.y = g.y; }
      save();
    };
    tb.addEventListener("pointerup", drop);
    tb.addEventListener("pointercancel", drop);

    var grip = $("[data-grip]", el), size = null;
    if (!grip) return;
    grip.addEventListener("pointerdown", function (e) {
      if (!roomy.matches || e.button !== 0) return;
      e.preventDefault();
      if (isBrowser && !floating()) {
        // Grabbing the grip of the docked browser restores it down, keeping its corner under the pointer.
        var r = el.getBoundingClientRect(), a = area();
        var top = Math.max(8, r.top), left = Math.max(8, r.left);
        floatBrowser(true, { x: left, y: top, w: r.right - left, h: Math.min(r.bottom, a.h - 8) - top });
      }
      if (!isBrowser && el.classList.contains("max")) return;
      var b = el.getBoundingClientRect();
      size = { x: e.clientX, y: e.clientY, w: b.width, h: b.height, l: b.left, t: b.top };
      grip.setPointerCapture(e.pointerId);
      el.classList.add("moving");
    });
    grip.addEventListener("pointermove", function (e) {
      if (!size) return;
      var a = area();
      el.style.width = Math.max(220, Math.min(a.w - size.l - 2, size.w + e.clientX - size.x)) + "px";
      el.style.height = Math.max(140, Math.min(a.h - size.t - 2, size.h + e.clientY - size.y)) + "px";
    });
    var done = function () {
      if (!size) return;
      size = null; el.classList.remove("moving");
      var g = geoOf(el);
      if (isBrowser) saved.browser = g;
      else saved.w[el.id] = Object.assign(saved.w[el.id] || {}, { w: g.w, h: g.h });
      save();
    };
    grip.addEventListener("pointerup", done);
    grip.addEventListener("pointercancel", done);
  };
  $$(".win.float", floats).forEach(wire);
  if (browser) wire(browser);

  // ---- recipes in a window of their own
  var recipeWin = function (slug, title) {
    var id = "rw-" + slug, el = document.getElementById(id);
    if (el) return el;
    var t = $("#recipe-win");
    el = t.content.firstElementChild.cloneNode(true);
    el.id = id;
    var h = $(".title-text", el);
    h.id = id + "-title"; h.textContent = title || "Recipe";
    el.setAttribute("aria-labelledby", h.id);
    $$(".tb", el).forEach(function (b) { b.setAttribute("aria-label", b.getAttribute("aria-label") + " " + h.textContent); });
    var f = $("iframe", el);
    f.title = h.textContent;
    f.src = "/r/" + encodeURIComponent(slug) + "?embed=1";
    f.addEventListener("load", function () {
      try {
        var name = f.contentDocument.querySelector("h1");
        if (name && name.textContent.trim() !== h.textContent) {
          h.textContent = f.title = name.textContent.trim();
          var task = $('.task[data-for="' + id + '"] span', tasks);
          if (task) task.textContent = h.textContent;
          saved.w[id] && (saved.w[id].title = h.textContent, save());
        }
      } catch (e) {}
    });
    floats.appendChild(el);
    wire(el);
    saved.w[id] = Object.assign(saved.w[id] || {}, { slug: slug, title: h.textContent });
    return el;
  };
  var openRecipe = function (slug, title, from) {
    if (!roomy.matches) { location.href = "/r/" + encodeURIComponent(slug); return; }
    show(recipeWin(slug, title), from);
  };
  // Clicking into a recipe window's page brings it to the front.
  addEventListener("blur", function () {
    setTimeout(function () {
      var f = document.activeElement;
      if (f && f.tagName === "IFRAME") { var w = f.closest(".float"); if (w && !w.dataset.leaving) front(w.id); }
    });
  });

  // ---- what opens windows
  var srcRect = function (el) { return rectOf(el && ($(".px", el) || el)); };
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0) return;
    var o = e.target.closest("[data-open]");
    if (o) {
      var w = document.getElementById(o.dataset.open);
      if (w) { e.preventDefault(); show(w, srcRect(o)); var s = $("#start"); if (s) s.open = false; }
      return;
    }
    var n = e.target.closest("[data-newwin]");
    if (n) {
      e.preventDefault();
      var slug = n.dataset.newwin, art = $("article[data-slug]");
      var title = slug ? ((n.closest("h3") || n).textContent || "").trim() : ($("h1", art) || {}).textContent;
      openRecipe(slug || (art && art.dataset.slug), (title || "").trim(), srcRect(n));
      $$("details.menu[open]").forEach(function (d) { d.open = false; });
      return;
    }
    // Shift-click on a recipe link opens it in a new window, the way Netscape did.
    var a = e.target.closest("a[href]");
    if (a && e.shiftKey && !e.metaKey && !e.ctrlKey && a.origin === location.origin && /^\/r\/[^/.]+$/.test(a.pathname)) {
      e.preventDefault();
      openRecipe(decodeURIComponent(a.pathname.slice(3)), a.textContent.trim(), srcRect(a));
      return;
    }
    // Opening the cookbook from the desktop: its title bar zooms out of the icon first.
    var c = e.target.closest("[data-cookbook]");
    if (c && !e.shiftKey && !e.metaKey && !e.ctrlKey && !browser && !still.matches) {
      e.preventDefault();
      var a2 = area(), wide = Math.min(1480, a2.w - (roomy.matches ? 32 : 12));
      var to = { left: (a2.w - wide) / 2, top: roomy.matches ? 24 : 6, width: wide, height: 26 };
      zoom(srcRect(c), to, 260).then(function () { location.href = c.href; });
      return;
    }
    var x = e.target.closest("[data-close-browser]");
    if (x && browser) {
      try { sessionStorage.setItem("cookbook:closed", JSON.stringify(rectOf(bar(browser)))); } catch (err) {}
    }
  });

  // ---- put things back as they were
  var restoreAll = function () {
    var ids = saved.stack.slice();
    ids.forEach(function (id) {
      if (id === "browser") return;
      var s = saved.w[id] || {}, el = document.getElementById(id);
      if (!el && s.slug) el = recipeWin(s.slug, s.title);
      if (!el || !el.hidden) return;
      // On a recipe, games and the news come back as taskbar buttons rather than over the method.
      var wasMin = s.min || (!!document.querySelector(".page-recipe") && el.matches(".game, .news-app"));
      show(el, null, true);
      if (wasMin) { el.classList.add("min"); el.dispatchEvent(new CustomEvent("win:hide")); }
    });
    if (browser && saved.browserFloat && roomy.matches) floatBrowser(true, saved.browser);
    restack(); save();
  };
  restoreAll();
  var fromHash = function () {
    var id = location.hash.slice(1), el = id && document.getElementById(id);
    if (el && el.classList.contains("float")) show(el, srcRect($('.desk-icon[data-open="' + id + '"]')));
  };
  fromHash();
  addEventListener("hashchange", fromHash);

  // Arriving on the desktop after closing the cookbook: its title bar shrinks into the icon.
  if (!browser) {
    var closed = null;
    try { closed = JSON.parse(sessionStorage.getItem("cookbook:closed")); sessionStorage.removeItem("cookbook:closed"); } catch (e) {}
    var icon = $(".desk [data-cookbook]");
    if (closed && icon) zoom(closed, srcRect(icon), 220);
  }

  roomy.addEventListener("change", function () {
    open().forEach(function (el) {
      var s = saved.w[el.id] = saved.w[el.id] || {};
      if (roomy.matches && !s.w) Object.assign(s, defaultGeo(el));
      apply(el, s);
    });
    // A small screen docks the browser for now, but remembers it was restored down.
    var keep = saved.browserFloat;
    if (browser) floatBrowser(roomy.matches && keep, saved.browser);
    saved.browserFloat = keep; save();
  });
  addEventListener("resize", function () {
    if (!roomy.matches) return;
    open().forEach(function (el) { if (saved.w[el.id]) apply(el, saved.w[el.id]); });
  });
})();
