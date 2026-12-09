"""Browser caching, so going from page to page feels instant.

- Static files get a content fingerprint in their URL (?v=...), so the browser can keep them for a
  year and never ask again; a changed file gets a new URL. Fonts are linked from fonts.css without
  one, so they are kept for a month instead.
- Public pages may be reused for a minute, and served stale while the browser refreshes them in the
  background for ten more. Signed-in chefs, locked sites, POSTs, flashes and errors are never cached.
"""

import hashlib
import os

from flask import request, session

from . import security

YEAR = 60 * 60 * 24 * 365
MONTH = 60 * 60 * 24 * 30
PAGE = "private, max-age=60, stale-while-revalidate=600"
_hashes: dict[str, tuple[float, str]] = {}


def _fingerprint(static_dir: str, filename: str) -> str | None:
    path = os.path.join(static_dir, filename)
    try:
        mtime = os.stat(path).st_mtime
    except OSError:
        return None
    hit = _hashes.get(path)
    if hit and hit[0] == mtime:
        return hit[1]
    with open(path, "rb") as f:
        digest = hashlib.sha256(f.read()).hexdigest()[:10]
    _hashes[path] = (mtime, digest)
    return digest


def init_app(app):
    @app.url_defaults
    def static_version(endpoint, values):
        name = values.get("filename")
        # Fonts keep plain URLs: the preload links must match the url() in fonts.css exactly.
        if endpoint == "static" and name and not name.startswith("fonts/") and "v" not in values:
            v = _fingerprint(app.static_folder, name)
            if v:
                values["v"] = v

    @app.after_request
    def cache(resp):
        if request.endpoint == "static":
            if request.args.get("v"):
                resp.headers["Cache-Control"] = f"public, max-age={YEAR}, immutable"
            elif resp.status_code == 200:
                resp.headers["Cache-Control"] = f"public, max-age={MONTH if request.path.startswith('/static/fonts/') else 86400}"
            return resp
        if (
            request.method == "GET"
            and resp.status_code == 200
            and request.blueprint == "views"
            and resp.mimetype == "text/html"
            and "Cache-Control" not in resp.headers
            and not session.modified
            and not security.is_admin()
            and not app.config["SITE_PASSWORD"]
            and not security.is_private()
        ):
            resp.headers["Cache-Control"] = PAGE
            resp.vary.add("Cookie")
        return resp
