// Runs before the page paints, so dark mode never flashes white. The site follows the device's
// light or dark setting, live. The Light or dark button overrides it for this visit only
// (sessionStorage), and a change of the device setting clears the override.
(function () {
  var mq = window.matchMedia("(prefers-color-scheme: dark)");
  var saved = null;
  try { localStorage.removeItem("theme"); saved = sessionStorage.getItem("theme"); } catch (e) {}
  function set(dark) { document.documentElement.dataset.theme = dark ? "dark" : "light"; }
  set(saved ? saved === "dark" : mq.matches);
  function follow(e) {
    try { sessionStorage.removeItem("theme"); } catch (err) {}
    set(e.matches);
  }
  if (mq.addEventListener) mq.addEventListener("change", follow); else if (mq.addListener) mq.addListener(follow);
})();
// The headline ticker carries on from where it was on the last page instead of starting again:
// every page starts its 80-second crawl at the same point in a shared clock.
document.documentElement.style.setProperty("--crawl-at", -(Date.now() / 1000 % 80).toFixed(2) + "s");
