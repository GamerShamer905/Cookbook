"""The lock (an optional code for the whole site), private mode, sign-in and levels, CSRF and login throttling.

Who can sign in:
- the chef, the site's owner, with ADMIN_PASSWORD. Not in the database, so nobody can change them.
- extra users the chef (or an administrator) adds in /admin/users, each at one level:
  access (sign in and see the site, even while it's private), recipes (also add recipes and edit
  their own) or admin (all recipes, comments and the other users, but never the chef).
Every protected view checks the level with @need(...) on the server; templates only hide buttons.
"""

import hmac
import secrets
import time
from collections import defaultdict, deque
from functools import wraps

from flask import abort, current_app, g, redirect, request, session, url_for

from . import db

OPEN_ENDPOINTS = {"static", "views.unlock", "views.healthz", "views.icon_sprite", "admin.login", "admin.welcome"}

LEVELS = {"access": 1, "recipes": 2, "admin": 3, "chef": 4}
ROLE_NAMES = {"access": "Access", "recipes": "Recipe adding", "admin": "Administrator", "chef": "Chef (owner)"}
CHEF = "chef"


def same(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


def current_user() -> dict | None:
    """Whoever is signed in: {id, username, role, level}; id is None for the chef. Looked up once per
    request, so a user who is removed, disabled or given a new password is signed out at once."""
    if "user" in g:
        return g.user
    user = None
    if current_app.config["ADMIN_PASSWORD"]:
        if session.get("admin"):
            user = {"id": None, "username": CHEF, "role": "chef", "auto_approve": True}
        elif session.get("uid"):
            row = db.get_user(session["uid"])
            if row and row["active"] and row["has_password"] and row["session_gen"] == session.get("gen"):
                user = {"id": row["id"], "username": row["username"], "role": row["role"],
                        "auto_approve": bool(row["auto_approve"])}
    if user:
        user["level"] = LEVELS[user["role"]]
        user["role_name"] = ROLE_NAMES[user["role"]]
    g.user = user
    return user


def can(role: str) -> bool:
    """Is someone signed in at this level or higher?"""
    user = current_user()
    return bool(user) and user["level"] >= LEVELS[role]


def is_admin() -> bool:
    """Signed in at all (any level). Kept under its old name for the templates and caching."""
    return current_user() is not None


def can_edit(recipe) -> bool:
    """Administrators and the chef edit any recipe; recipe adders only the ones they added."""
    user = current_user()
    if not user:
        return False
    if user["level"] >= LEVELS["admin"]:
        return True
    return user["role"] == "recipes" and recipe.get("created_by") is not None and recipe["created_by"] == user["id"]


def needs_approval() -> bool:
    """Do the signed-in user's new recipes (and edits) wait for an administrator? Everyone's but the
    chef's do, unless their account is set to publish without approval."""
    user = current_user()
    if not user or user["role"] == "chef":
        return False
    return not user["auto_approve"]


def can_approve(recipe) -> bool:
    """Administrators approve other people's recipes; only the chef approves an administrator's own."""
    user = current_user()
    if not user or user["level"] < LEVELS["admin"]:
        return False
    return user["role"] == "chef" or recipe.get("created_by") != user["id"]


def can_see(recipe) -> bool:
    """A live recipe, or one waiting that this user added or may approve."""
    return bool(recipe["approved"]) or can_edit(recipe) or can("admin")


def is_private() -> bool:
    """Private mode, switched in /admin: only signed-in users see the site."""
    return db.get_setting("private") == "1"


def is_unlocked() -> bool:
    if current_user():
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


def need(role: str):
    """Only for users at this level or higher: others are sent to sign in, or refused (403)."""

    def deco(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            if not current_app.config["ADMIN_PASSWORD"]:
                abort(404)
            if not current_user():
                return redirect(url_for("admin.login", next=request.full_path.rstrip("?")))
            if not can(role):
                abort(403)
            return view(*args, **kwargs)

        return wrapper

    return deco


admin_required = need("access")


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
    app.jinja_env.globals.update(csrf_token=csrf_token, is_admin=is_admin, current_user=current_user,
                                 can=can, can_edit=can_edit, can_approve=can_approve, role_names=ROLE_NAMES)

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
