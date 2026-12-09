// The Cookbook: theme toggle, Start menu, the browser (Search bar, Back, throbber), window buttons, clock,
// front-page search, and the recipe tools
// (ticked ingredients, done steps, servings scaler, cook mode, print).
(function () {
  "use strict";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  // ---- light / dark
  $$(".theme-toggle").forEach(function (b) {
    var show = function () { b.setAttribute("aria-pressed", document.documentElement.dataset.theme === "dark" ? "true" : "false"); };
    show();
    b.addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      var device = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      try {
        if (next === device) sessionStorage.removeItem("theme"); else sessionStorage.setItem("theme", next);
      } catch (e) {}
      show();
    });
    new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  });

  // ---- confirm before dangerous forms
  $$("form[data-confirm]").forEach(function (f) {
    f.addEventListener("submit", function (e) { if (!confirm(f.dataset.confirm)) e.preventDefault(); });
  });

  // ---- Start menu, and getting to the Search bar from anywhere ("/" or Start > Find)
  var startMenu = $("#start"), q = $("#q");
  var closeStart = function (refocus) {
    if (!startMenu || !startMenu.open) return;
    startMenu.open = false;
    if (refocus) $("summary", startMenu).focus();
  };
  var toSearch = function () {
    if (!q) { location.href = "/#q"; return; }
    closeStart(false);
    q.focus(); q.select();
  };
  if (startMenu) {
    document.addEventListener("click", function (e) { if (!startMenu.contains(e.target)) closeStart(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && startMenu.open) { closeStart(true); return; }
      var typing = /input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if (e.key === "/" && !typing) { e.preventDefault(); toSearch(); return; }
      if (startMenu.open && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && /^[a-z]$/i.test(e.key)) {
        var hit = $$("u", $(".start-menu", startMenu)).find(function (u) { return u.textContent.toLowerCase() === e.key.toLowerCase(); });
        var target = hit && hit.closest("a, button");
        if (target) { e.preventDefault(); target.click(); }
      }
    });
  }
  $$("[data-find]").forEach(function (a) {
    a.addEventListener("click", function (e) { if (q) { e.preventDefault(); toSearch(); } });
  });
  if (q && location.hash === "#q") q.focus();

  // ---- Back goes back when you came from this site, otherwise home; on the home page with
  // nowhere to go back to it greys out, the way a browser's does
  var fromHere = document.referrer && document.referrer.indexOf(location.origin + "/") === 0 && history.length > 1;
  $$("[data-back]").forEach(function (a) {
    if (!fromHere && $(".home")) {
      a.removeAttribute("href");
      a.setAttribute("aria-disabled", "true");
      a.classList.add("nb-off");
      return;
    }
    a.addEventListener("click", function (e) { if (fromHere) { e.preventDefault(); history.back(); } });
  });

  // ---- Forward and Reload. Forward greys out when the browser can tell there's nowhere to go.
  $$("[data-forward]").forEach(function (b) {
    if (window.navigation && "canGoForward" in navigation && !navigation.canGoForward) {
      b.disabled = true; b.classList.add("nb-off");
    }
    b.addEventListener("click", function () { history.forward(); });
  });
  $$("[data-reload]").forEach(function (b) { b.addEventListener("click", function () { location.reload(); }); });

  // ---- the menu bar: one menu open at a time; while one is open, pointing at another opens it
  var menus = $$("details.menu");
  var closeMenus = function (except) { menus.forEach(function (m) { if (m !== except) m.open = false; }); };
  menus.forEach(function (m) {
    m.addEventListener("toggle", function () { if (m.open) closeMenus(m); });
    $("summary", m).addEventListener("mouseenter", function () {
      if (menus.some(function (x) { return x.open; }) && !m.open) m.open = true;
    });
    m.addEventListener("click", function (e) { if (e.target.closest(".menu-list a, .menu-list button")) m.open = false; });
  });
  document.addEventListener("click", function (e) { if (!e.target.closest("details.menu")) closeMenus(null); });
  document.addEventListener("keydown", function (e) {
    var open = menus.find(function (m) { return m.open; });
    if (e.key === "Escape" && open) { open.open = false; $("summary", open).focus(); }
  });

  // ---- the status bar says where a link goes, and shows a page loading
  var statusMsg = $("#status-msg"), meter = $("#meter-fill"), idleMsg = statusMsg ? statusMsg.textContent : "";
  var say = function (t) { if (statusMsg) statusMsg.textContent = t || idleMsg; };
  document.addEventListener("mouseover", function (e) {
    var a = e.target.closest("a[href]");
    if (a && statusMsg) say(a.href);
  });
  document.addEventListener("mouseout", function (e) { if (e.target.closest("a[href]")) say(); });
  document.addEventListener("focusin", function (e) { if (e.target.matches("a[href]")) say(e.target.href); });
  document.addEventListener("focusout", function (e) { if (e.target.matches("a[href]")) say(); });

  // ---- the throbber: the cookbook flips open while a search runs
  var throbber = $("#throbber"), throbTimer = null;
  var busy = function () {
    if (!throbber) return;
    throbber.classList.add("busy");
    clearTimeout(throbTimer);
    throbTimer = setTimeout(function () { throbber.classList.remove("busy"); }, 650);
  };
  // Leaving for another page on this site: the throbber turns and the meter fills, like 1998.
  var loading = function (to) {
    if (!statusMsg) return;
    say("Contacting " + location.host + "... " + to);
    if (throbber) throbber.classList.add("busy");
    if (meter) { meter.style.transition = "none"; meter.style.width = "0"; meter.offsetWidth; meter.style.transition = ""; meter.style.width = "85%"; }
  };
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute("download") || a.hasAttribute("data-open")) return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
    loading(url.pathname);
  });
  $("#search-form") && $("#search-form").addEventListener("submit", function (e) { if (!e.defaultPrevented) loading("/?q=" + ($("#q") || {}).value); });
  window.addEventListener("pageshow", function () {
    say(); if (throbber) throbber.classList.remove("busy");
    if (meter) { meter.style.transition = "none"; meter.style.width = "0"; }
  });

  var wordsOf = function (s) { return s.toLowerCase().trim().split(/\s+/).filter(Boolean); };
  var escRe = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
  // Text with each search word wrapped in <mark>, built as DOM so nothing is parsed as HTML.
  var marked = function (el, text, words) {
    el.textContent = "";
    if (!words.length) { el.textContent = text; return; }
    var re = new RegExp("(" + words.map(escRe).join("|") + ")", "ig");
    text.split(re).forEach(function (part, i) {
      if (!part) return;
      if (i % 2) { var m = document.createElement("mark"); m.textContent = part; el.appendChild(m); }
      else el.appendChild(document.createTextNode(part));
    });
  };

  // ---- front page: the results filter as you type, and by course
  var results = $("#results");
  if (results && q && $(".home")) {
    var items = $$(".result", results), found = $("#found"), count = $("#count"), nothing = $("#nothing");
    var courseLinks = $$("#courses a");
    var course = (courseLinks.find(function (a) { return a.getAttribute("aria-current"); }) || { dataset: { course: "" } }).dataset.course;
    var plural = function (n) { return n + " recipe" + (n === 1 ? "" : "s"); };
    var run = function () {
      var words = wordsOf(q.value), shown = 0;
      items.forEach(function (li) {
        var ok = (!course || li.dataset.course === course) && words.every(function (w) { return li.dataset.search.indexOf(w) !== -1; });
        li.hidden = !ok;
        if (!ok) return;
        shown++;
        var hit = $(".hit", li), title = $("h3", li).textContent.toLowerCase(), line = "";
        if (words.length) {
          line = li.dataset.ings.split("\n").find(function (l) {
            var low = l.toLowerCase();
            return words.some(function (w) { return low.indexOf(w) !== -1 && title.indexOf(w) === -1; });
          }) || "";
        }
        hit.hidden = !line;
        if (line) marked($("span", hit), line, words);
      });
      if (items.length) {
        found.textContent = plural(shown) + (course ? " in " + course : "");
        if (words.length) { found.append(" with "); var b = document.createElement("b"); b.textContent = q.value.trim(); found.append(b); }
        else if (!course) found.append(", newest first");
      }
      if (count) count.textContent = plural(shown);
      if (nothing) {
        nothing.hidden = shown > 0 || !items.length;
        $("#widen").hidden = !course;
        $("#narrow").hidden = !!course;
        $("#widen-course").textContent = course;
        $("#widen-link").href = "/" + (q.value.trim() ? "?q=" + encodeURIComponent(q.value.trim()) : "");
      }
      var url = new URL(location.href);
      url.hash = "";
      if (q.value.trim()) url.searchParams.set("q", q.value.trim()); else url.searchParams.delete("q");
      if (course) url.searchParams.set("course", course); else url.searchParams.delete("course");
      history.replaceState(null, "", url);
    };
    q.addEventListener("input", function () { busy(); run(); });
    $("#search-form").addEventListener("submit", function (e) {
      e.preventDefault(); busy(); run();
      var first = items.find(function (li) { return !li.hidden; });
      if (first && wordsOf(q.value).length) $("h3 a", first).focus();
    });
    var pickCourse = function (c) {
      course = c;
      courseLinks.forEach(function (x) { if (x.dataset.course === c) x.setAttribute("aria-current", "true"); else x.removeAttribute("aria-current"); });
      busy(); run();
    };
    $("#widen-link").addEventListener("click", function (e) { e.preventDefault(); pickCourse(""); });
    courseLinks.forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        course = a.dataset.course;
        courseLinks.forEach(function (x) { if (x === a) x.setAttribute("aria-current", "true"); else x.removeAttribute("aria-current"); });
        busy(); run();
      });
    });
    if (q.value) run();
  }

  // ---- every other page: matching recipes drop down under the Search bar; Enter shows them all
  var suggest = $("#suggest");
  if (suggest && q && !$(".home")) {
    var rows = $$("li[data-search]", suggest), none = $(".none", suggest);
    var visible = function () { return rows.filter(function (li) { return !li.hidden; }); };
    var show = function () {
      var words = wordsOf(q.value), shown = 0;
      rows.forEach(function (li) {
        var ok = words.length && shown < 8 && words.every(function (w) { return li.dataset.search.indexOf(w) !== -1; });
        li.hidden = !ok;
        if (ok) shown++;
      });
      none.hidden = !words.length || shown > 0;
      suggest.hidden = !words.length;
    };
    q.addEventListener("input", function () { busy(); show(); });
    q.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" && visible().length) { e.preventDefault(); $("a", visible()[0]).focus(); }
      if (e.key === "Escape") { suggest.hidden = true; }
    });
    suggest.addEventListener("keydown", function (e) {
      var links = visible().map(function (li) { return $("a", li); }), i = links.indexOf(document.activeElement);
      if (e.key === "Escape") { suggest.hidden = true; q.focus(); return; }
      if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || i === -1) return;
      e.preventDefault();
      if (e.key === "ArrowUp" && i === 0) q.focus();
      else if (links[i + (e.key === "ArrowDown" ? 1 : -1)]) links[i + (e.key === "ArrowDown" ? 1 : -1)].focus();
    });
    document.addEventListener("click", function (e) { if (!e.target.closest(".loc-field")) suggest.hidden = true; });
  }

  // ---- taskbar clock
  var clock = $("#clock");
  if (clock) {
    var tick = function () {
      var d = new Date();
      clock.textContent = d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
    };
    tick(); setInterval(tick, 15000);
  }

  // ---- window buttons: minimise rolls a window up, maximise widens it
  $$("[data-win]").forEach(function (b) {
    var win = b.closest(".win");
    b.addEventListener("click", function () {
      if (b.dataset.win === "min") {
        var min = win.classList.toggle("min");
        b.setAttribute("aria-expanded", min ? "false" : "true");
      } else {
        var max = win.classList.toggle("max");
        b.setAttribute("aria-pressed", max ? "true" : "false");
      }
    });
  });

  // ---- recipe page
  var article = $("[data-slug]");
  if (!article) return;
  var key = "cookbook:" + article.dataset.slug;
  var state = store.get(key) || {};
  state.ticks = state.ticks || []; state.steps = state.steps || [];
  var save = function () { store.set(key, state); };

  var boxes = $$(".checklist input[type=checkbox]");
  boxes.forEach(function (box, i) {
    box.checked = state.ticks.indexOf(i) !== -1;
    box.addEventListener("change", function () {
      state.ticks = boxes.map(function (b, j) { return b.checked ? j : -1; }).filter(function (j) { return j >= 0; });
      save();
    });
  });

  var steps = $$(".step");
  var markCurrent = function () {
    var first = steps.find(function (s) { return !s.classList.contains("done"); });
    steps.forEach(function (s) { s.classList.toggle("current", s === first && document.body.classList.contains("cooking")); });
  };
  steps.forEach(function (step, i) {
    var isDone = state.steps.indexOf(i) !== -1;
    step.classList.toggle("done", isDone);
    step.setAttribute("aria-pressed", isDone ? "true" : "false");
    var toggle = function () {
      step.setAttribute("aria-pressed", step.classList.toggle("done") ? "true" : "false");
      state.steps = steps.map(function (s, j) { return s.classList.contains("done") ? j : -1; }).filter(function (j) { return j >= 0; });
      save(); markCurrent();
    };
    step.addEventListener("click", function (e) { if (!e.target.closest("a, button")) toggle(); });
    step.addEventListener("keydown", function (e) {
      if (e.target !== step) return;  // Enter on a timer or a link inside the step is theirs
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
  });

  var reset = $("[data-action=reset]");
  if (reset) reset.addEventListener("click", function () {
    boxes.forEach(function (b) { b.checked = false; });
    state.ticks = []; save();
  });

  // ---- servings scaler
  var FRACTIONS = [[0, ""], [1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [1 / 2, "½"], [2 / 3, "⅔"], [3 / 4, "¾"], [1, ""]];
  var nice = function (n) {
    if (n >= 20) return String(Math.round(n));
    if (n >= 5) return String(Math.round(n * 2) / 2).replace(".5", "½");
    var whole = Math.floor(n), rest = n - whole, best = FRACTIONS[0];
    FRACTIONS.forEach(function (f) { if (Math.abs(f[0] - rest) < Math.abs(best[0] - rest)) best = f; });
    if (Math.abs(best[0] - rest) > 0.05) return String(Math.round(n * 10) / 10);
    if (best[0] === 1) return String(whole + 1);
    return whole ? whole + best[1] : (best[1] || "0");
  };
  var scaler = $(".scaler");
  var qtys = $$(".qty");
  qtys.forEach(function (el) { el.dataset.orig = el.textContent; });
  if (scaler) {
    var base = parseInt(scaler.dataset.base, 10) || 0;
    var MULTS = [0.5, 1, 1.5, 2, 3, 4];
    var saved = state.serves;
    var current = saved && (base ? saved >= 1 && saved <= base * 8 : MULTS.indexOf(saved) !== -1) ? saved : base || 1;
    var out = $("output", scaler);
    var apply = function () {
      var factor = base ? current / base : current;
      out.textContent = base ? current : (factor === 0.5 ? "½" : factor) + "×";
      qtys.forEach(function (el) {
        if (factor === 1) { el.textContent = el.dataset.orig; el.classList.remove("scaled"); return; }
        var lo = parseFloat(el.dataset.qty) * factor;
        var hi = el.dataset.qtyHi ? parseFloat(el.dataset.qtyHi) * factor : null;
        el.textContent = nice(lo) + (hi ? "–" + nice(hi) : "");
        el.classList.add("scaled");
      });
    };
    if (current !== (base || 1)) apply();
    $$("button", scaler).forEach(function (b) {
      b.addEventListener("click", function () {
        var dir = parseInt(b.dataset.step, 10);
        if (base) current = Math.max(1, Math.min(base * 8, current + dir));
        else current = MULTS[Math.max(0, Math.min(MULTS.length - 1, MULTS.indexOf(current) + dir))];
        state.serves = current; save();
        apply();
      });
    });
  }

  // ---- comments: remember the name you post under, in this browser only
  var cmForm = $(".cm-form");
  if (cmForm) {
    var nameIn = $("input[name=name]", cmForm);
    if (nameIn && !nameIn.value) nameIn.value = store.get("cookbook:name") || "";
    cmForm.addEventListener("submit", function () { if (nameIn) store.set("cookbook:name", nameIn.value.trim()); });
  }

  // ---- temperatures: Celsius unless you've asked for Fahrenheit (remembered for every recipe)
  var temps = $$(".temp"), unitBtns = $$("[data-action=units]");
  if (temps.length) {
    var unit = store.get("cookbook:units") === "F" ? "F" : "C";
    var showUnits = function () {
      temps.forEach(function (t) { t.textContent = (unit === "F" ? t.dataset.f + "°F" : t.dataset.c + "°C"); });
      unitBtns.forEach(function (b) {
        b.hidden = false;
        b.setAttribute("aria-pressed", unit === "F" ? "true" : "false");
        b.title = unit === "F" ? "Showing Fahrenheit. Switch back to Celsius" : "Show temperatures in Fahrenheit";
      });
    };
    showUnits();
    unitBtns.forEach(function (b) { b.addEventListener("click", function () {
      unit = unit === "F" ? "C" : "F";
      store.set("cookbook:units", unit);
      showUnits();
    }); });
  }

  // ---- timers in a recipe opened in a window of its own: the Kitchen Timer lives on the page around it
  if (document.body.classList.contains("embedded")) {
    $$(".timer-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        var host = null;
        try { host = window.parent !== window && window.parent.cookbookTimers; } catch (e) {}
        var step = chip.closest(".step"), n = step ? steps.indexOf(step) + 1 : 0;
        var label = (n ? "Step " + n + ": " : "") + chip.dataset.label;
        var title = ($("h1", article) || {}).textContent || "";
        if (host) host.add(parseInt(chip.dataset.secs, 10), label, title.trim(), location.pathname, article.dataset.slug + ":" + n + ":" + chip.dataset.secs);
      });
    });
  }

  // ---- cook mode: bigger text, highlight the next step, keep the screen on
  var lock = null;
  var cookBtns = $$("[data-action=cook]");
  var cookLabel = function (screen) {
    var on = document.body.classList.contains("cooking");
    cookBtns.forEach(function (b) {
      var s = b.classList.contains("nb") && $("span", b);
      if (s) s.textContent = on ? "Exit cook" : "Cook mode";
      b.title = on && screen ? screen : "";
    });
    if (statusMsg) { idleMsg = on && screen ? screen : "Document: Done"; say(); }
  };
  var wake = function () {
    if (!document.body.classList.contains("cooking")) return;
    if (!("wakeLock" in navigator)) { cookLabel("Cook mode: the screen may sleep"); return; }
    navigator.wakeLock.request("screen")
      .then(function (l) { lock = l; cookLabel("Cook mode: the screen stays on"); })
      .catch(function () { cookLabel("Cook mode: the screen may sleep"); });
  };
  cookBtns.forEach(function (cookBtn) { cookBtn.addEventListener("click", function () {
    var on = document.body.classList.toggle("cooking");
    cookBtns.forEach(function (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); });
    cookLabel("");
    if (on) { wake(); $("#the-recipe").scrollIntoView(); }
    else if (lock) { lock.release(); lock = null; }
    markCurrent();
  }); });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") wake(); });

  $$("[data-action=print]").forEach(function (b) { b.addEventListener("click", function () { window.print(); }); });
})();
