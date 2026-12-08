"""Headlines for the ticker and the news reader, from a BBC News topic page (NEWS_URL).

Fetched in a background thread at most every 30 minutes, so a page never waits on the BBC.
If the fetch fails or finds nothing, the ticker says "no news" and the reader is empty."""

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
DESCRIPTION = re.compile(r'<p[^>]*data-testid="card-description"[^>]*>(.*?)</p>', re.S)
DATE = re.compile(r'<span[^>]*data-testid="card-metadata-lastupdated"[^>]*>(.*?)</span>', re.S)

_lock = threading.Lock()
_cache = {"at": 0.0, "headlines": [], "busy": False}


def _text(fragment: str) -> str:
    return " ".join(html.unescape(TAG.sub("", fragment)).split())


def parse(page: str, base: str = "https://www.bbc.co.uk", limit: int = 20) -> list[dict]:
    """[{"title", "url", "summary", "date"}] for each headline card, in page order, without repeats.
    A card's link is the last <a href> opened before its headline; its summary and date are the
    card-description and card-metadata-lastupdated inside the card (up to the next card's link)."""
    cards = []
    for m in HEADLINE.finditer(page):
        before = page[max(0, m.start() - 6000):m.start()]
        links = list(LINK.finditer(before))
        start, url = m.start(), ""
        if links and "</a>" not in before[links[-1].end():]:
            url = urljoin(base, html.unescape(links[-1].group(1)))
            start = max(0, m.start() - 6000) + links[-1].start()
        cards.append((m, start, url))
    seen, out = set(), []
    for n, (m, start, url) in enumerate(cards):
        title = _text(m.group(1))
        if not title or title in seen:
            continue
        end = cards[n + 1][1] if n + 1 < len(cards) else m.end() + 6000
        card = page[start:max(end, m.end())]
        summary = DESCRIPTION.search(card)
        date = DATE.search(card)
        if not url.startswith(("https://www.bbc.co.uk/", "https://www.bbc.com/")):
            url = ""
        seen.add(title)
        out.append({"title": title, "url": url,
                    "summary": _text(summary.group(1)) if summary else "",
                    "date": _text(date.group(1)) if date else ""})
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
