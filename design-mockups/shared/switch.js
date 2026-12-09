// A small bar in the bottom-left corner of every mockup for moving between the twelve designs.
// It lives in a shadow root so each page's own CSS can't restyle it.
(function () {
  "use strict";
  var PAGES = [
    ["01-seed-packets.html", "Seed packets"],
    ["02-index-cards.html", "Index cards"],
    ["03-exercise-book.html", "Exercise book"],
    ["04-pack-label.html", "Pack label"],
    ["05-chalkboard.html", "Specials board"],
    ["06-paperbacks.html", "Paperbacks"],
    ["07-transit-map.html", "Line map"],
    ["08-tab-manual.html", "Tabbed manual"],
    ["09-cooking-score.html", "Cooking score"],
    ["10-title-wall.html", "Tonight"],
    ["11-catalogue.html", "Catalogue"],
    ["12-specimen.html", "Specimen"],
  ];
  var file = location.pathname.split("/").pop();
  var at = PAGES.findIndex(function (p) { return p[0] === file; });
  if (at === -1) at = PAGES.findIndex(function (p) { return document.title.slice(-p[1].length) === p[1]; });
  if (at === -1) return;
  var prev = PAGES[(at + PAGES.length - 1) % PAGES.length], next = PAGES[(at + 1) % PAGES.length];

  var host = document.createElement("div");
  host.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:2147483000;";
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    "<style>" +
    "nav{display:flex;align-items:stretch;height:38px;border-radius:19px;background:#161616;color:#fff;" +
    "font:500 13px/1 ui-sans-serif,-apple-system,'Segoe UI',sans-serif;box-shadow:0 0 0 1px #ffffff3d,0 6px 18px -6px #0008;overflow:hidden}" +
    "a{display:flex;align-items:center;gap:8px;padding:0 13px;color:inherit;text-decoration:none}" +
    "a:hover{background:#333}a:focus-visible{outline:2px solid #ffd54a;outline-offset:-2px}" +
    ".all{border-inline:1px solid #ffffff2b}.n{color:#bdbdbd;font-variant-numeric:tabular-nums}" +
    "svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    "@media print{nav{display:none}}" +
    "</style>" +
    '<nav aria-label="Mockups">' +
    '<a href="' + prev[0] + '" aria-label="Previous design: ' + prev[1] + '" title="' + prev[1] + '"><svg viewBox="0 0 16 16"><path d="M10 3 5 8l5 5"/></svg></a>' +
    '<a class="all" href="index.html">All designs <span class="n">' + (at + 1) + "/" + PAGES.length + "</span></a>" +
    '<a href="' + next[0] + '" aria-label="Next design: ' + next[1] + '" title="' + next[1] + '"><svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5"/></svg></a>' +
    "</nav>";
  // Room at the end of the page so the bar never sits on the last line.
  var room = document.createElement("div");
  room.setAttribute("aria-hidden", "true");
  room.style.cssText = "height:66px;clear:both;";
  document.body.appendChild(room);
  document.body.appendChild(host);
})();
