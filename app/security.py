"""The lock (an optional code for the whole site), private mode, the admin login, CSRF and login throttling."""

import hmac
import secrets
import time
from collections import defaultdict, deque
from functools import wraps

from flask import abort, current_app, redirect, request, session, url_for

from . import db

OPEN_ENDPOINTS = {"static", "views.unlock", "views.healthz", "views.icon_sprite", "admin.login"}


def same(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


def is_admin() -> bool:
    return bool(session.get("admin")) and bool(current_app.config["ADMIN_PASSWORD"])


def is_private() -> bool:
    """Private mode, switched in /admin: only the signed-in admin sees the site."""
    return db.get_setting("private") == "1"


def is_unlocked() -> bool:
    if is_admin():
        return True
    if is_private():
        return False
    return not current_app.config["SITE_PASSWORD"] or bool(session.get("unlocked"))


def safe_next(target: str | None) -> str:
    if target and target.startswith("/") and not target.startswith("//") and "\\" not in target:
        return target
    return url_for("views.index")


def csrf_token() -> str:
    if "csrf" not in session:
        session["csrf"] = secrets.token_urlsafe(24)
    return session["csrf"]


def admin_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if not current_app.config["ADMIN_PASSWORD"]:
            abort(404)
        if not is_admin():
            return redirect(url_for("admin.login", next=request.full_path))
        return view(*args, **kwargs)

    return wrapper


# ---- a small per-IP throttle for the password forms ----
_attempts: dict[str, deque] = defaultdict(deque)
WINDOW, LIMIT = 15 * 60, 10


def throttled(key: str, limit: int = LIMIT) -> bool:
    q = _attempts[key]
    cutoff = time.monotonic() - WINDOW
    while q and q[0] < cutoff:
        q.popleft()
    return len(q) >= limit


def record_failure(key: str):
    _attempts[key].append(time.monotonic())


def init_app(app):
    app.jinja_env.globals.update(csrf_token=csrf_token, is_admin=is_admin)

    @app.before_request
    def guard():
        if request.blueprint == "api":
            return None  # the API checks its own token
        if request.method == "POST":
            sent = request.form.get("csrf", "")
            if not sent or not same(sent, session.get("csrf", "")):
                abort(400, "This form expired. Go back, reload the page and try again.")
        if request.endpoint in OPEN_ENDPOINTS or request.endpoint is None:
            return None
        if not is_unlocked():
            return redirect(url_for("views.unlock", next=request.full_path.rstrip("?")))
        return None

    @app.after_request
    def headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "same-origin")
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")  # recipes open in windows on the site itself
        resp.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
            "script-src 'self' 'inline-speculation-rules'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'",
        )
        locked = request.endpoint != "static" and (current_app.config["SITE_PASSWORD"] or is_private())
        if locked or request.blueprint == "admin":
            resp.headers.setdefault("Cache-Control", "private, no-store")
        return resp
