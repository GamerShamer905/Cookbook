// Small helpers every mockup shares: finding recipes, scaling quantities, remembering ticks,
// and a hash router (#r-<slug> opens a recipe, anything else is the list).
(function () {
  "use strict";
  var R = window.RECIPES, COURSES = window.COURSES;
  var FR = [[0, ""], [1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [1 / 2, "½"], [2 / 3, "⅔"], [3 / 4, "¾"], [1, ""]];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function nice(n) {
    if (n >= 100) return String(Math.round(n / 5) * 5);
    if (n >= 20) return String(Math.round(n));
    if (n >= 5) return String(Math.round(n * 2) / 2).replace(".5", "½");
    var whole = Math.floor(n), rest = n - whole, best = FR[0];
    FR.forEach(function (f) { if (Math.abs(f[0] - rest) < Math.abs(best[0] - rest)) best = f; });
    if (Math.abs(best[0] - rest) > 0.06) return String(Math.round(n * 10) / 10);
    if (best[0] === 1) return String(whole + 1);
    return whole ? whole + best[1] : best[1] || "0";
  }
  function time(m) {
    if (!m) return "0 min";
    var h = Math.floor(m / 60), r = m % 60;
    return (h ? h + " hr" : "") + (h && r ? " " : "") + (r ? r + " min" : "");
  }
  // Quantity text for an ingredient at a given factor: "225 g", "1½", "2 tsp".
  function qty(ing, f) {
    var n = ing[0] * (f || 1), u = ing[1];
    var num = nice(n);
    if (!u) return num;
    var tight = /^(g|kg|ml)$/.test(u);
    return num + (tight ? "" : " ") + u;
  }
  function find(q, course) {
    var words = (q || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
    return R.filter(function (r) {
      if (course && r.course !== course) return false;
      var hay = (r.title + " " + r.course + " " + r.cuisine + " " +
        r.ingredients.map(function (i) { return i.h || i[2]; }).join(" ")).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) !== -1; });
    });
  }
  function get(slug) { return R.find(function (r) { return r.slug === slug; }); }
  function surprise(not) {
    var pool = R.filter(function (r) { return r.slug !== not; });
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function state(slug) {
    var s = null;
    try { s = JSON.parse(localStorage.getItem("cbmock:" + slug)); } catch (e) {}
    return s || { ticks: [], steps: [] };
  }
  function save(slug, s) { try { localStorage.setItem("cbmock:" + slug, JSON.stringify(s)); } catch (e) {} }
  function toggle(list, i) {
    var at = list.indexOf(i);
    if (at === -1) list.push(i); else list.splice(at, 1);
    return at === -1;
  }
  function counts() {
    var c = {};
    COURSES.forEach(function (k) { c[k] = 0; });
    R.forEach(function (r) { c[r.course]++; });
    return c;
  }
  // Calls show(recipe|null) now and on every hash change.
  function route(show) {
    function go() {
      var m = location.hash.match(/^#r-(.+)$/);
      show(m ? get(m[1]) || null : null);
    }
    window.addEventListener("hashchange", go);
    go();
  }
  // Index of ingredient rows that aren't subheadings, so ticks survive re-renders.
  function items(r) {
    var out = [], i = 0;
    r.ingredients.forEach(function (ing) { out.push(ing.h ? { h: ing.h } : { ing: ing, i: i++ }); });
    return out;
  }
  // Wires a rendered recipe: [data-tick=i] checkboxes, [data-step=i] buttons, [data-q=j] quantity
  // spans (j indexes r.ingredients), [data-more]/[data-less] or input[data-serves-input] for servings,
  // [data-serves] outputs, [data-reset]. Hooks in o: onTick, onStep, onScale. Returns the state.
  function wire(root, r, o) {
    o = o || {};
    var st = state(r.slug), n = r.serves;
    function $$(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
    function mark(b, on) { b.classList.toggle("done", on); b.setAttribute("aria-pressed", on ? "true" : "false"); }
    $$("[data-tick]").forEach(function (cb) {
      var i = +cb.dataset.tick;
      cb.checked = st.ticks.indexOf(i) !== -1;
      cb.addEventListener("change", function () {
        if (cb.checked !== (st.ticks.indexOf(i) !== -1)) toggle(st.ticks, i);
        save(r.slug, st);
        if (o.onTick) o.onTick(i, cb.checked, st);
      });
    });
    $$("[data-step]").forEach(function (b) {
      var i = +b.dataset.step;
      mark(b, st.steps.indexOf(i) !== -1);
      b.addEventListener("click", function () {
        var on = toggle(st.steps, i);
        save(r.slug, st); mark(b, on);
        if (o.onStep) o.onStep(i, on, st);
      });
    });
    function scale() {
      var f = n / r.serves;
      $$("[data-q]").forEach(function (el) {
        el.textContent = qty(r.ingredients[+el.dataset.q], f);
        el.classList.toggle("scaled", f !== 1);
      });
      $$("[data-serves]").forEach(function (el) { el.textContent = n; });
      $$("input[data-serves-input]").forEach(function (el) { el.value = n; });
      if (o.onScale) o.onScale(n, f);
    }
    var max = Math.max(12, r.serves * 4);
    $$("[data-more]").forEach(function (b) { b.addEventListener("click", function () { n = Math.min(max, n + 1); scale(); }); });
    $$("[data-less]").forEach(function (b) { b.addEventListener("click", function () { n = Math.max(1, n - 1); scale(); }); });
    $$("input[data-serves-input]").forEach(function (el) {
      el.min = 1; el.max = max; el.value = n;
      el.addEventListener("input", function () { n = Math.max(1, Math.min(max, +el.value || 1)); scale(); });
    });
    $$("[data-reset]").forEach(function (b) {
      b.addEventListener("click", function () {
        st.ticks = []; st.steps = []; save(r.slug, st);
        $$("[data-tick]").forEach(function (cb) { cb.checked = false; });
        $$("[data-step]").forEach(function (s) { mark(s, false); });
        if (o.onReset) o.onReset(st);
      });
    });
    scale();
    return st;
  }

  window.K = {
    wire: wire,
    recipes: R, courses: COURSES, esc: esc, nice: nice, time: time, qty: qty, find: find, get: get,
    surprise: surprise, state: state, save: save, toggle: toggle, counts: counts, route: route, items: items,
    total: function (r) { return r.prep + r.cook; },
    reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
})();
