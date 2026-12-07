"""Headlines for the ticker, from a BBC News topic page (NEWS_URL).

Fetched in a background thread at most every 30 minutes, so a page never waits on the BBC.
If the fetch fails or finds nothing, the ticker says "no news"."""

import html
import re
import threading
import time
import urllib.request

REFRESH = 30 * 60
HEADLINE = re.compile(r'<h2[^>]*data-testid="card-headline"[^>]*>(.*?)</h2>', re.S)
TAG = re.compile(r"<[^>]+>")

_lock = threading.Lock()
_cache = {"at": 0.0, "headlines": [], "busy": False}


def parse(page: str, limit: int = 10) -> list[str]:
    seen, out = set(), []
    for raw in HEADLINE.findall(page):
        text = " ".join(html.unescape(TAG.sub("", raw)).split())
        if text and text not in seen:
            seen.add(text)
            out.append(text)
    return out[:limit]


def _fetch(url: str):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (cookbook ticker)"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            headlines = parse(resp.read(2_000_000).decode("utf-8", "replace"))
    except Exception:
        headlines = None
    with _lock:
        if headlines:
            _cache["headlines"] = headlines
        _cache["at"] = time.monotonic()
        _cache["busy"] = False


def headlines(url: str) -> list[str]:
    """The cached headlines; starts a refresh in the background when they're old."""
    if not url:
        return []
    with _lock:
        stale = time.monotonic() - _cache["at"] > REFRESH or not _cache["at"]
        if stale and not _cache["busy"]:
            _cache["busy"] = True
            threading.Thread(target=_fetch, args=(url,), daemon=True).start()
        return list(_cache["headlines"])
