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

  // ---- recipe editor: pasted Markdown carries its own title, so the Title box isn't needed then
  var pasteBox = $("details.paste textarea[name=markdown]"), titleBox = $("form.editor input[name=title]");
  if (pasteBox && titleBox) {
    var titleNeeded = function () { titleBox.required = !pasteBox.value.trim(); };
    pasteBox.addEventListener("input", titleNeeded);
    titleNeeded();
  }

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
  // Where the browser can't tell (no Navigation API), the toolbar button goes rather than sit there dead.
  $$("[data-forward]").forEach(function (b) {
    var knows = window.navigation && "canGoForward" in navigation;
    if (!knows && b.classList.contains("nb")) { b.hidden = true; return; }
    if (knows && !navigation.canGoForward) {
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

  // ---- search: the same matcher as app/search.py, so the page and a link with ?q= agree.
  // A word matches the start of a word in the recipe; accents and case don't count; a plural finds
  // the single; a few spellings stand in for each other. A one-letter slip counts only when nothing
  // matches at all. Ranked by where the words matched: title, course or cuisine, ingredients, the rest.
  var ALIASES = [
    ["yoghurt", "yogurt"], ["chilli", "chili", "chile"], ["aubergine", "eggplant"],
    ["courgette", "zucchini"], ["coriander", "cilantro"], ["rocket", "arugula"],
    ["prawn", "shrimp"], ["potato", "spud", "tater"], ["mince", "ground"],
    ["chickpea", "garbanzo"], ["beetroot", "beet"], ["porridge", "oatmeal"],
    ["biscuit", "cookie"], ["caster", "superfine"], ["bicarbonate", "bicarb", "soda"]
  ];
  var alias = {};
  ALIASES.forEach(function (g) { g.forEach(function (w) { alias[w] = g; }); });
  var fold = function (s) {
    return (s || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  };
  var wordsOf = function (s) { return fold(s).split(" ").filter(Boolean); };
  var forms = function (w) {
    var out = [w];
    if (w.length > 4 && /es$/.test(w)) out.push(w.slice(0, -2));
    if (w.length > 3 && /s$/.test(w)) out.push(w.slice(0, -1));
    out.slice().forEach(function (f) { (alias[f] || []).forEach(function (a) { if (out.indexOf(a) < 0) out.push(a); }); });
    return out;
  };
  var near = function (a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    if (a.length === b.length) {
      var d = [];
      for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) d.push(i);
      return d.length === 1 || (d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]);
    }
    if (a.length > b.length) { var t = a; a = b; b = t; }
    for (var j = 0; j < b.length; j++) if (a === b.slice(0, j) + b.slice(j + 1)) return true;
    return false;
  };
  var wordHits = function (w, hay, fuzzy) {
    var fs = forms(w);
    if (hay.some(function (h) { return fs.some(function (f) { return h.indexOf(f) === 0; }); })) return true;
    return !!fuzzy && w.length >= 4 && hay.some(function (h) { return near(w, h) || near(w, h.slice(0, w.length)); });
  };
  var WORTH = [["t", 8], ["m", 4], ["i", 2], ["x", 1]];
  var score = function (e, words, fuzzy) {
    if (!words.length) return 1;
    if (!e.split) { e.split = {}; WORTH.forEach(function (f) { e.split[f[0]] = e[f[0]].split(" "); }); }
    var total = 0;
    for (var i = 0; i < words.length; i++) {
      var best = 0;
      for (var k = 0; k < WORTH.length && !best; k++) if (wordHits(words[i], e.split[WORTH[k][0]], fuzzy)) best = WORTH[k][1];
      if (!best) return 0;
      total += best;
    }
    return total;
  };
  // {slug: score} for the recipes that match, and whether they're only close matches.
  var rank = function (entries, words) {
    var pass = function (fuzzy) {
      var out = {}, any = false;
      entries.forEach(function (e) { var n = score(e, words, fuzzy); if (n) { out[e.slug] = n; any = true; } });
      return any ? out : null;
    };
    var strict = pass(false);
    if (strict || !words.length) return { scores: strict || {}, fuzzy: false };
    var close = pass(true);
    return { scores: close || {}, fuzzy: !!close };
  };
  var hitLine = function (e, words, fuzzy) {
    var title = e.t.split(" ");
    return e.ings.find(function (line) {
      var hay = wordsOf(line);
      return words.some(function (w) { return wordHits(w, hay, fuzzy) && !wordHits(w, title, fuzzy); });
    }) || "";
  };
  // A line with each matching word wrapped in <mark>, built as DOM so nothing is parsed as HTML.
  var marked = function (el, text, words, fuzzy) {
    el.textContent = "";
    text.split(/(\s+)/).forEach(function (part) {
      var w = wordsOf(part);
      if (w.length && words.some(function (q) { return wordHits(q, w, fuzzy); })) {
        var m = document.createElement("mark"); m.textContent = part; el.appendChild(m);
      } else el.appendChild(document.createTextNode(part));
    });
  };
  // The index of every recipe's words: fetched once, kept by the browser until a recipe changes.
  var indexP = null;
  var loadIndex = function () {
    if (!indexP) {
      indexP = q && q.dataset.index
        ? fetch(q.dataset.index, { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
        : Promise.resolve(null);
    }
    return indexP;
  };
  // Screen readers hear the count once typing pauses, not after every key.
  var sayTimer = null, searchSay = $("#search-say");
  var announce = function (t) {
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { if (searchSay) searchSay.textContent = t; }, 700);
  };
  var plural = function (n) { return n + " recipe" + (n === 1 ? "" : "s"); };

  // ---- front page: the results filter and reorder as you type, and filter by course
  var results = $("#results");
  if (results && q && $(".home")) {
    var items = $$(".result", results), found = $("#found"), count = $("#count"), nothing = $("#nothing");
    var courseLinks = $$("#courses a"), byslug = null;
    var course = (courseLinks.find(function (a) { return a.getAttribute("aria-current"); }) || { dataset: { course: "" } }).dataset.course;
    var run = function () {
      if (!byslug) return;
      var words = wordsOf(q.value), r = rank(Object.keys(byslug).map(function (k) { return byslug[k]; }), words), shown = 0;
      items.forEach(function (li) {
        var e = byslug[li.dataset.slug], n = r.scores[li.dataset.slug] || 0;
        var ok = !!e && !!n && (!course || li.dataset.course === course);
        li.hidden = !ok;
        li.dataset.score = ok ? n : 0;
        if (!ok) return;
        shown++;
        var hit = $(".hit", li), line = words.length ? hitLine(e, words, r.fuzzy) : "";
        hit.hidden = !line;
        if (line) marked($("span", hit), line, words, r.fuzzy);
      });
      // Best matches first, then newest; with nothing typed, newest first.
      items.slice().sort(function (a, b) {
        return (words.length ? b.dataset.score - a.dataset.score : 0) || a.dataset.order - b.dataset.order;
      }).forEach(function (li) { results.appendChild(li); });
      var summary = plural(shown) + (course ? " in " + course : "");
      if (items.length) {
        found.textContent = summary;
        if (words.length) { found.append(r.fuzzy ? " like " : " with "); var b = document.createElement("b"); b.textContent = q.value.trim(); found.append(b); }
        else if (!course) found.append(", newest first");
      }
      announce(found.textContent);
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
    loadIndex().then(function (list) {
      if (!list) return;  // no index (offline?): the form and course links still work as plain links
      byslug = {};
      list.forEach(function (e) { byslug[e.slug] = e; });
      if (q.value) run();
    });
    q.setAttribute("aria-controls", "results");
    q.addEventListener("input", function () { busy(); run(); });
    $("#search-form").addEventListener("submit", function (e) {
      if (!byslug) return;
      e.preventDefault(); busy(); run();
      var first = items.find(function (li) { return !li.hidden; });
      if (first && wordsOf(q.value).length) $("h3 a", first).focus();
    });
    var pickCourse = function (c) {
      course = c;
      courseLinks.forEach(function (x) { if (x.dataset.course === c) x.setAttribute("aria-current", "true"); else x.removeAttribute("aria-current"); });
      busy(); run();
    };
    $("#widen-link").addEventListener("click", function (e) { if (byslug) { e.preventDefault(); pickCourse(""); } });
    courseLinks.forEach(function (a) {
      a.addEventListener("click", function (e) { if (byslug) { e.preventDefault(); pickCourse(a.dataset.course); } });
    });
  }

  // ---- every other page: a combobox. Matching recipes drop down under the Search bar; the arrows
  // move through them while typing carries on; Enter opens the one picked, or shows every result.
  var suggest = $("#suggest");
  if (suggest && q && q.dataset.index && !$(".home")) {
    var icon = $("#suggest-icon"), active = -1, options = [], entries = null;
    q.setAttribute("role", "combobox");
    q.setAttribute("aria-autocomplete", "list");
    q.setAttribute("aria-controls", "suggest");
    q.setAttribute("aria-expanded", "false");
    var close = function () {
      suggest.hidden = true; active = -1;
      q.setAttribute("aria-expanded", "false"); q.removeAttribute("aria-activedescendant");
    };
    var pick = function (i) {
      active = i;
      options.forEach(function (o, j) { o.classList.toggle("active", j === i); o.setAttribute("aria-selected", j === i ? "true" : "false"); });
      if (i < 0) { q.removeAttribute("aria-activedescendant"); return; }
      q.setAttribute("aria-activedescendant", options[i].id);
      options[i].scrollIntoView({ block: "nearest" });
    };
    var option = function (href, title, small, i) {
      var li = document.createElement("li");
      li.setAttribute("role", "option"); li.id = "sg-" + i; li.dataset.href = href;
      if (icon) li.appendChild(icon.content.firstElementChild.cloneNode(true));
      var t = document.createElement("span"); t.textContent = title; li.appendChild(t);
      if (small) { var s = document.createElement("small"); s.textContent = small; li.appendChild(s); }
      return li;
    };
    var show = function () {
      if (!entries) return;
      var words = wordsOf(q.value);
      if (words.join("").length < 2) { close(); return; }
      var r = rank(entries, words);
      var hits = entries.filter(function (e) { return r.scores[e.slug]; })
        .sort(function (a, b) { return r.scores[b.slug] - r.scores[a.slug] || a.title.localeCompare(b.title); });
      suggest.textContent = ""; options = [];
      hits.slice(0, 8).forEach(function (e, i) { options.push(option("/r/" + encodeURIComponent(e.slug), e.title, e.course, i)); });
      if (hits.length) {
        var all = option("/?q=" + encodeURIComponent(q.value.trim()), hits.length > 8 ? "Show all " + hits.length + " recipes" : "Show them on the front page", "", options.length);
        all.classList.add("all");
        options.push(all);
      }
      options.forEach(function (o) { suggest.appendChild(o); });
      if (!hits.length) {
        var none = document.createElement("li");
        none.className = "none"; none.setAttribute("role", "presentation");
        none.textContent = "No recipe has that in it. Try one word, like an ingredient.";
        suggest.appendChild(none);
      }
      suggest.hidden = false; q.setAttribute("aria-expanded", "true"); pick(-1);
      announce(hits.length ? plural(hits.length) + (r.fuzzy ? " like that" : "") + ". Arrow down to choose." : "No recipe has that in it.");
    };
    var go = function (o) { location.href = o.dataset.href; };
    q.addEventListener("focus", function () { loadIndex(); });
    q.addEventListener("input", function () {
      busy();
      if (entries) show();
      else loadIndex().then(function (list) { entries = list || []; show(); });
    });
    q.addEventListener("keydown", function (e) {
      var open = !suggest.hidden && options.length;
      if (e.key === "ArrowDown" && open) { e.preventDefault(); pick(Math.min(active + 1, options.length - 1)); }
      else if (e.key === "ArrowUp" && open) { e.preventDefault(); pick(active - 1); }
      else if (e.key === "Enter" && open && active >= 0) { e.preventDefault(); go(options[active]); }
      else if (e.key === "Escape" && !suggest.hidden) { e.preventDefault(); close(); }
      else if (e.key === "Tab") close();
    });
    suggest.addEventListener("mousedown", function (e) { e.preventDefault(); });  // keep the caret in the field
    suggest.addEventListener("click", function (e) { var o = e.target.closest("[role=option]"); if (o) go(o); });
    document.addEventListener("click", function (e) { if (!e.target.closest(".loc-field")) close(); });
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
  // The step's number is its done button (for keyboards and screen readers); a tap anywhere else on the
  // step does the same, except on the timers and links inside it.
  steps.forEach(function (step, i) {
    var num = $(".num", step), isDone = state.steps.indexOf(i) !== -1;
    step.classList.toggle("done", isDone);
    num.setAttribute("aria-pressed", isDone ? "true" : "false");
    var toggle = function () {
      num.setAttribute("aria-pressed", step.classList.toggle("done") ? "true" : "false");
      state.steps = steps.map(function (s, j) { return s.classList.contains("done") ? j : -1; }).filter(function (j) { return j >= 0; });
      save(); markCurrent();
    };
    num.addEventListener("click", toggle);
    step.addEventListener("click", function (e) {
      if (e.target.closest("a, button") || String(window.getSelection() || "")) return;  // selecting text isn't a tap
      toggle();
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
  // While cooking, a bar above the taskbar keeps the way out, and the jumps between the lists, in reach.
  var cookbar = $(".cookbar");
  cookBtns.forEach(function (cookBtn) { cookBtn.addEventListener("click", function () {
    var on = document.body.classList.toggle("cooking");
    cookBtns.forEach(function (b) { if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", on ? "true" : "false"); });
    if (cookbar) cookbar.hidden = !on;
    cookLabel("");
    markCurrent();
    if (on) { wake(); $("#the-recipe").scrollIntoView(); }
    else {
      if (lock) { lock.release(); lock = null; }
      if (cookbar && cookbar.contains(cookBtn)) $(".navbar [data-action=cook]").focus();
    }
  }); });
  var nextLink = $("[data-next-step]");
  if (nextLink) nextLink.addEventListener("click", function (e) {
    var next = steps.find(function (s) { return !s.classList.contains("done"); });
    if (!next) return;
    e.preventDefault();
    next.scrollIntoView({ block: "center" });
    $(".num", next).focus({ preventScroll: true });
  });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") wake(); });

  $$("[data-action=print]").forEach(function (b) { b.addEventListener("click", function () { window.print(); }); });

  // ---- a secret: reload the page five times in a row (each within 20 seconds of the last) and
  // Pantry Island loads. After that it has a place in the Start menu.
  var island = $("#island-item");
  if (island && window.top === window) {
    var playIsland = function () {
      closeStart(false);
      if (window.pantryIsland) { window.pantryIsland.open(); return; }
      var sc = document.createElement("script");
      sc.src = island.dataset.src;
      document.body.appendChild(sc);
    };
    var reveal = function () { island.hidden = false; };
    if (store.get("cookbook:island-found")) reveal();
    document.addEventListener("island:found", reveal);
    $("button", island).addEventListener("click", playIsland);
    var nav = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
    var RKEY = "cookbook:reloads", now = Date.now(), seen = {};
    try { seen = JSON.parse(sessionStorage.getItem(RKEY)) || {}; } catch (e) {}
    var count = nav && nav.type === "reload" && now - (seen.t || 0) < 20000 ? (seen.n || 0) + 1 : 0;
    if (count >= 5) { count = 0; playIsland(); }
    try { sessionStorage.setItem(RKEY, JSON.stringify({ n: count, t: now })); } catch (e) {}
  }
})();
