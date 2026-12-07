// The Cookbook: theme toggle, front-page search and filters, and the recipe page tools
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
    b.addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  });

  // ---- confirm before dangerous forms
  $$("form[data-confirm]").forEach(function (f) {
    f.addEventListener("submit", function (e) { if (!confirm(f.dataset.confirm)) e.preventDefault(); });
  });

  // ---- front page: search + course chips
  var shelf = $("#shelf"), q = $("#q");
  if (shelf && q) {
    var course = "";
    var filter = function () {
      var words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      var shown = 0;
      $$(".cover", shelf).forEach(function (card) {
        if (card.classList.contains("c-soon")) { card.hidden = !!(words.length || course); return; }
        var hay = card.dataset.search || "";
        var ok = (!course || card.dataset.course === course) && words.every(function (w) { return hay.indexOf(w) !== -1; });
        card.hidden = !ok;
        if (ok) shown++;
      });
      $("#none").hidden = shown > 0;
    };
    q.addEventListener("input", filter);
    $$(".chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        $$(".chip").forEach(function (c) { c.classList.remove("on"); });
        chip.classList.add("on");
        course = chip.dataset.course;
        filter();
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && document.activeElement !== q && !/input|textarea/i.test(document.activeElement.tagName)) {
        e.preventDefault(); q.focus();
      }
    });
  }

  // ---- recipe page
  var article = $("article[data-slug]");
  if (!article) return;
  var key = "cookbook:" + article.dataset.slug;
  var state = store.get(key) || { ticks: [], steps: [] };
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
    step.classList.toggle("done", state.steps.indexOf(i) !== -1);
    var toggle = function () {
      step.classList.toggle("done");
      state.steps = steps.map(function (s, j) { return s.classList.contains("done") ? j : -1; }).filter(function (j) { return j >= 0; });
      save(); markCurrent();
    };
    step.addEventListener("click", function (e) { if (!e.target.closest("a")) toggle(); });
    step.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
  });

  var reset = $("[data-action=reset]");
  if (reset) reset.addEventListener("click", function () {
    boxes.forEach(function (b) { b.checked = false; });
    steps.forEach(function (s) { s.classList.remove("done"); });
    state = { ticks: [], steps: [] }; save(); markCurrent();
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
    var current = base || 1;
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
    $$("button", scaler).forEach(function (b) {
      b.addEventListener("click", function () {
        var dir = parseInt(b.dataset.step, 10);
        if (base) current = Math.max(1, Math.min(base * 8, current + dir));
        else current = MULTS[Math.max(0, Math.min(MULTS.length - 1, MULTS.indexOf(current) + dir))];
        apply();
      });
    });
  }

  // ---- cook mode: bigger text, highlight the next step, keep the screen on
  var lock = null;
  var cookBtn = $("[data-action=cook]");
  var wake = function () {
    if (!("wakeLock" in navigator) || !document.body.classList.contains("cooking")) return;
    navigator.wakeLock.request("screen").then(function (l) { lock = l; }).catch(function () {});
  };
  if (cookBtn) cookBtn.addEventListener("click", function () {
    var on = document.body.classList.toggle("cooking");
    cookBtn.setAttribute("aria-pressed", on ? "true" : "false");
    if (on) { wake(); $("#the-recipe").scrollIntoView(); }
    else if (lock) { lock.release(); lock = null; }
    markCurrent();
  });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") wake(); });

  var printBtn = $("[data-action=print]");
  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
})();
