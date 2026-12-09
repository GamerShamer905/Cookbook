// Kitchen Timer: tap a time in a recipe's method ("bake for 45 minutes") to start a countdown in
// its own window. Several can run at once. They keep counting when you go to another page (each
// one is saved as the moment it ends), show the time left on the taskbar and in the tab title,
// and beep when they're done until you press OK.
(function () {
  "use strict";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var win = $("#timers"), list = $("#tm-list"), rowT = $("#tm-row");
  if (!win || !list || !rowT) return;
  var empty = $("#tm-empty"), say = $("#tm-say"), addForm = $("#tm-add");
  var KEY = "cookbook:timers";
  var baseTitle = document.title;

  var load = function () { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  var timers = load();
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(timers)); } catch (e) {} };
  var now = function () { return Date.now(); };
  var leftOf = function (t) { return t.paused != null ? t.paused : Math.max(0, t.end - now()); };
  var fmt = function (ms) {
    var s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(r).padStart(2, "0");
  };
  var words = function (ms) {
    var s = Math.ceil(ms / 1000), m = Math.floor(s / 60), r = s % 60;
    return (m ? m + " minute" + (m === 1 ? "" : "s") : "") + (m && r ? " " : "") + (r || !m ? r + " seconds" : "");
  };

  // ---- sound: a square-wave beep, like a PC speaker. The audio starts on a tap, as browsers require.
  var audio = null;
  var ear = function () {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audio) { try { audio = new AC(); } catch (e) { return null; } }
    if (audio.state === "suspended") audio.resume();
    return audio;
  };
  var beep = function () {
    var a = ear();
    if (!a || a.state !== "running") return;
    [0, 0.18, 0.36].forEach(function (at) {
      var o = a.createOscillator(), g = a.createGain();
      o.type = "square"; o.frequency.value = 1760;
      g.gain.setValueAtTime(0.0001, a.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.08, a.currentTime + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + at + 0.12);
      o.connect(g); g.connect(a.destination);
      o.start(a.currentTime + at); o.stop(a.currentTime + at + 0.14);
    });
  };
  document.addEventListener("pointerdown", ear, { once: true });

  // ---- drawing
  var rows = {};
  var rowFor = function (t) {
    if (rows[t.id]) return rows[t.id];
    var li = rowT.content.firstElementChild.cloneNode(true);
    li.dataset.id = t.id;
    $(".tm-label", li).textContent = t.label;
    var from = $(".tm-from", li);
    if (t.from) {
      var a = document.createElement(t.href ? "a" : "span");
      if (t.href) a.href = t.href;
      a.textContent = t.from;
      from.appendChild(a);
    } else from.remove();
    list.appendChild(li);
    rows[t.id] = li;
    return li;
  };
  var draw = function () {
    var ids = {};
    timers.forEach(function (t) {
      ids[t.id] = true;
      var li = rowFor(t), left = leftOf(t);
      li.classList.toggle("done", !!t.done);
      li.classList.toggle("paused", t.paused != null && !t.done);
      $(".tm-left", li).textContent = t.done ? "Done!" : fmt(left);
      $(".tm-bar span", li).style.width = (t.done ? 100 : 100 - Math.round(left / t.total * 100)) + "%";
      var pause = $('[data-tm="pause"]', li), cancel = $('[data-tm="cancel"]', li);
      pause.hidden = !!t.done;
      pause.textContent = t.paused != null ? "Resume" : "Pause";
      cancel.textContent = t.done ? "OK" : "Cancel";
      cancel.classList.toggle("default", !!t.done);
    });
    Object.keys(rows).forEach(function (id) { if (!ids[id]) { rows[id].remove(); delete rows[id]; } });
    empty.hidden = timers.length > 0;

    // The soonest running timer goes on the taskbar button and in the tab title.
    var running = timers.filter(function (t) { return !t.done && t.paused == null; })
      .sort(function (a, b) { return a.end - b.end; });
    var ringing = timers.some(function (t) { return t.done; });
    var task = $('.task[data-for="timers"] span');
    var label = ringing ? "Time's up!" : running.length ? fmt(leftOf(running[0])) : "Kitchen Timer";
    if (task) task.textContent = label;
    document.title = ringing ? "Time's up! · " + baseTitle : running.length ? "(" + fmt(leftOf(running[0])) + ") " + baseTitle : baseTitle;
    document.querySelectorAll(".timer-chip").forEach(function (c) {
      c.classList.toggle("running", timers.some(function (t) { return t.key === c.dataset.key && !t.done; }));
    });
  };

  // ---- the clock
  var lastBeep = 0, ringingSince = {};
  var tick = function () {
    var changed = false;
    timers.forEach(function (t) {
      if (!t.done && t.paused == null && t.end <= now()) {
        t.done = true; changed = true; ringingSince[t.id] = now();
        if (say) say.textContent = "Time's up: " + t.label + (t.from ? ", " + t.from : "") + ".";
        if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
        if (win.hidden || win.classList.contains("min")) window.cookbookWindows && window.cookbookWindows.open("timers");
      }
    });
    if (changed) save();
    // Ring every 1.5 seconds for up to two minutes, until OK is pressed.
    var ringing = timers.filter(function (t) { return t.done && now() - (ringingSince[t.id] || now()) < 120000; });
    if (ringing.length && now() - lastBeep > 1500) { lastBeep = now(); beep(); }
    draw();
  };

  // ---- actions
  var add = function (secs, label, from, href, key) {
    ear();
    var existing = key && timers.find(function (t) { return t.key === key && !t.done; });
    if (existing) { draw(); focusRow(existing); return; }
    var t = { id: String(now()) + Math.random().toString(36).slice(2, 6), key: key || "", label: label,
              from: from || "", href: href || "", total: secs * 1000, end: now() + secs * 1000 };
    timers.push(t); save(); draw();
    if (say) say.textContent = "Timer started: " + words(t.total) + (from ? ", " + from : "") + ".";
    focusRow(t);
  };
  var focusRow = function (t) {
    var li = rows[t.id];
    if (li) { li.scrollIntoView({ block: "nearest" }); }
  };
  list.addEventListener("click", function (e) {
    var b = e.target.closest("[data-tm]");
    if (!b) return;
    var t = timers.find(function (x) { return x.id === b.closest(".tm").dataset.id; });
    if (!t) return;
    ear();
    if (b.dataset.tm === "cancel") {
      timers = timers.filter(function (x) { return x !== t; });
      delete ringingSince[t.id];
    } else if (b.dataset.tm === "pause") {
      if (t.paused != null) { t.end = now() + t.paused; t.paused = null; }
      else { t.paused = leftOf(t); }
    } else if (b.dataset.tm === "plus") {
      if (t.done) { t.done = false; t.end = now() + 60000; t.total = 60000; delete ringingSince[t.id]; }
      else if (t.paused != null) { t.paused += 60000; t.total += 60000; }
      else { t.end += 60000; t.total += 60000; }
    }
    save(); draw();
  });
  if (addForm) addForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var m = Math.max(1, Math.min(600, parseInt($("#tm-min").value, 10) || 0));
    add(m * 60, m + " minute" + (m === 1 ? "" : "s"), "", "", "");
  });

  // A time in a recipe's method: the window opens from windows.js (data-open), the timer starts here.
  var fromChip = function (chip) {
    var step = chip.closest(".step"), steps = Array.prototype.slice.call(document.querySelectorAll(".step"));
    var n = step ? steps.indexOf(step) + 1 : 0;
    var art = chip.closest("[data-slug]"), h1 = art && $("h1", art);
    var label = (n ? "Step " + n + ": " : "") + chip.dataset.label;
    var key = (art ? art.dataset.slug : location.pathname) + ":" + n + ":" + chip.dataset.secs;
    chip.dataset.key = key;
    add(parseInt(chip.dataset.secs, 10), label, h1 ? h1.textContent.trim() : "", location.pathname, key);
  };
  document.querySelectorAll(".timer-chip").forEach(function (chip) {
    var step = chip.closest(".step"), steps = Array.prototype.slice.call(document.querySelectorAll(".step"));
    var art = chip.closest("[data-slug]");
    chip.dataset.key = (art ? art.dataset.slug : location.pathname) + ":" + (step ? steps.indexOf(step) + 1 : 0) + ":" + chip.dataset.secs;
    chip.addEventListener("click", function () { fromChip(chip); });
  });
  // Recipes open in a window of their own (an iframe) hand their timers to this page.
  window.cookbookTimers = {
    add: function (secs, label, from, href, key) {
      window.cookbookWindows && window.cookbookWindows.open("timers");
      add(secs, label, from, href, key);
    }
  };

  // Another tab started or stopped a timer.
  window.addEventListener("storage", function (e) { if (e.key === KEY) { timers = load(); draw(); } });
  // Timers that were already ringing when this page opened ring here too.
  timers.forEach(function (t) { if (t.done) ringingSince[t.id] = now(); });
  if (timers.length && win.hidden && window.cookbookWindows) {
    if (timers.some(function (t) { return t.done; })) window.cookbookWindows.open("timers");
  }
  draw();
  setInterval(tick, 250);
})();
