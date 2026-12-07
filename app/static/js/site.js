// The Cookbook: theme toggle, Start menu and Find, window buttons, clock, course tabs, and the recipe tools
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
      try { localStorage.setItem("theme", next); } catch (e) {}
      show();
    });
  });

  // ---- confirm before dangerous forms
  $$("form[data-confirm]").forEach(function (f) {
    f.addEventListener("submit", function (e) { if (!confirm(f.dataset.confirm)) e.preventDefault(); });
  });

  // ---- Start menu: opens from the cookbook button, Find filters every recipe
  var startMenu = $("#start"), find = $("#find"), results = $("#find-results");
  var openStart = function (focusFind) {
    if (!startMenu) return;
    startMenu.open = true;
    if (focusFind && find) find.focus();
  };
  var closeStart = function (refocus) {
    if (!startMenu || !startMenu.open) return;
    startMenu.open = false;
    if (refocus) $("summary", startMenu).focus();
  };
  if (startMenu) {
    document.addEventListener("click", function (e) { if (!startMenu.contains(e.target)) closeStart(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && startMenu.open) { closeStart(true); return; }
      var typing = /input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if (e.key === "/" && !typing) { e.preventDefault(); openStart(true); return; }
      if (startMenu.open && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && /^[a-z]$/i.test(e.key)) {
        var hit = $$("u", startMenu).find(function (u) { return u.textContent.toLowerCase() === e.key.toLowerCase(); });
        if (!hit) return;
        e.preventDefault();
        var target = hit.closest("a, button, label");
        if (target && target.tagName === "LABEL" && find) find.focus();
        else if (target) target.click();
      }
    });
    $$("[data-open-start]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); openStart(true); });
    });
  }
  if (find && results) {
    var rows = $$("li[data-search]", results), none = $(".none", results), said = $("#find-count");
    var runFind = function () {
      var words = find.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      var shown = 0;
      rows.forEach(function (li) {
        var ok = words.length && shown < 8 && words.every(function (w) { return li.dataset.search.indexOf(w) !== -1; });
        li.hidden = !ok;
        if (ok) shown++;
      });
      none.hidden = !words.length || shown > 0;
      results.hidden = !words.length;
      find.setAttribute("aria-expanded", words.length ? "true" : "false");
      if (said) said.textContent = !words.length ? "" : shown ? shown + " recipe" + (shown === 1 ? "" : "s") + " found" : "No recipes match that";
    };
    var visible = function () { return rows.filter(function (li) { return !li.hidden; }).map(function (li) { return $("a", li); }); };
    find.addEventListener("input", runFind);
    $("#find-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var first = rows.find(function (li) { return !li.hidden; });
      if (first) location.href = $("a", first).href;
    });
    find.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      var links = visible();
      if (!links.length) return;
      e.preventDefault();
      (e.key === "ArrowUp" ? links[links.length - 1] : links[0]).focus();
    });
    results.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      var links = visible(), i = links.indexOf(document.activeElement);
      if (i === -1) return;
      e.preventDefault();
      var next = links[i + (e.key === "ArrowDown" ? 1 : -1)];
      if (next) next.focus(); else find.focus();
    });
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

  // ---- front page: course tabs
  var shelf = $("#shelf");
  if (shelf) {
    var tabs = $$(".tab[data-course]"), count = $("#count"), noneMsg = $("#none");
    var pick = function (course) {
      var shown = 0;
      $$(".ico", shelf).forEach(function (ico) {
        if (ico.classList.contains("ghost")) { ico.hidden = !!course; return; }
        var ok = !course || ico.dataset.course === course;
        ico.hidden = !ok;
        if (ok) shown++;
      });
      tabs.forEach(function (t) {
        var on = t.dataset.course === course;
        t.classList.toggle("on", on);
        t.setAttribute("aria-pressed", on ? "true" : "false");
      });
      if (count) count.textContent = shown + " recipe" + (shown === 1 ? "" : "s");
      if (noneMsg) noneMsg.hidden = !course || shown > 0;
    };
    tabs.forEach(function (t) { t.addEventListener("click", function () { pick(t.dataset.course); }); });
    $$("[data-course-reset]").forEach(function (a) { a.addEventListener("click", function () { pick(""); }); });
    var wanted = new URLSearchParams(location.search).get("course");
    if (wanted && tabs.some(function (t) { return t.dataset.course === wanted; })) pick(wanted);
  }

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
    step.addEventListener("click", function (e) { if (!e.target.closest("a")) toggle(); });
    step.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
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

  // ---- cook mode: bigger text, highlight the next step, keep the screen on
  var lock = null;
  var cookBtn = $("[data-action=cook]");
  var cookLabel = function (text) { if (cookBtn) cookBtn.textContent = text; };
  var wake = function () {
    if (!document.body.classList.contains("cooking")) return;
    if (!("wakeLock" in navigator)) { cookLabel("Exit cook mode (screen may sleep)"); return; }
    navigator.wakeLock.request("screen")
      .then(function (l) { lock = l; cookLabel("Exit cook mode \u00b7 screen on"); })
      .catch(function () { cookLabel("Exit cook mode (screen may sleep)"); });
  };
  if (cookBtn) cookBtn.addEventListener("click", function () {
    var on = document.body.classList.toggle("cooking");
    cookBtn.setAttribute("aria-pressed", on ? "true" : "false");
    if (on) { cookLabel("Exit cook mode"); wake(); $("#recipe-article").scrollIntoView(); }
    else { cookLabel("Cook mode"); if (lock) { lock.release(); lock = null; } }
    markCurrent();
  });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") wake(); });

  var printBtn = $("[data-action=print]");
  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
})();
