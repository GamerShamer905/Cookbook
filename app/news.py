"""Headlines for the ticker, from a BBC News topic page (NEWS_URL).

Fetched in a background thread at most every 30 minutes, so a page never waits on the BBC.
If the fetch fails or finds nothing, the ticker says "no news"."""

import html
import re
import threading
import time
import urllib.request
from urllib.parse import urljoin

REFRESH = 30 * 60
HEADLINE = re.compile(r'<h2[^>]*data-testid="card-headline"[^>]*>(.*?)</h2>', re.S)
TAG = re.compile(r"<[^>]+>")
LINK = re.compile(r'<a\s[^>]*href="([^"]+)"')

_lock = threading.Lock()
_cache = {"at": 0.0, "headlines": [], "busy": False}


def parse(page: str, base: str = "https://www.bbc.co.uk", limit: int = 10) -> list[dict]:
    """[{"title": ..., "url": ...}] for each headline card, in page order, without repeats.
    A card's link is the last <a href> opened before its headline."""
    seen, out = set(), []
    for m in HEADLINE.finditer(page):
        title = " ".join(html.unescape(TAG.sub("", m.group(1))).split())
        if not title or title in seen:
            continue
        before = page[max(0, m.start() - 6000):m.start()]
        links = list(LINK.finditer(before))
        url = ""
        if links and "</a>" not in before[links[-1].end():]:
            url = urljoin(base, html.unescape(links[-1].group(1)))
        if not url.startswith(("https://www.bbc.co.uk/", "https://www.bbc.com/")):
            url = ""
        seen.add(title)
        out.append({"title": title, "url": url})
    return out[:limit]


def _fetch(url: str):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (cookbook ticker)"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            headlines = parse(resp.read(2_000_000).decode("utf-8", "replace"), base=url)
    except Exception:
        headlines = None
    with _lock:
        if headlines:
            _cache["headlines"] = headlines
        _cache["at"] = time.monotonic()
        _cache["busy"] = False


def headlines(url: str) -> list[dict]:
    """The cached headlines; starts a refresh in the background when they're old."""
    if not url:
        return []
    with _lock:
        stale = time.monotonic() - _cache["at"] > REFRESH or not _cache["at"]
        if stale and not _cache["busy"]:
            _cache["busy"] = True
            threading.Thread(target=_fetch, args=(url,), daemon=True).start()
        return list(_cache["headlines"])
