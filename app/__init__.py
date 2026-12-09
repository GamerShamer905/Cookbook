"""Foodscape: a small Flask app for a home kitchen's recipes.

Everything it keeps lives in one data folder (COOKBOOK_DATA, /data in Docker):
cookbook.db (SQLite), images/ (resized photos) and secret_key.
"""

import os
import secrets
from pathlib import Path

from flask import Flask, request
from flask.sessions import SecureCookieSessionInterface


class _Sessions(SecureCookieSessionInterface):
    """COOKIE_SECURE=auto (the default): mark the login cookie Secure whenever the visit is over HTTPS."""

    def get_cookie_secure(self, app):
        mode = app.config["COOKIE_SECURE"]
        return request.is_secure if mode == "auto" else mode == "1"


def _secret_key(data_dir: Path) -> str:
    """SECRET_KEY from the environment, else one made once and kept in the data folder."""
    if os.environ.get("SECRET_KEY"):
        return os.environ["SECRET_KEY"]
    path = data_dir / "secret_key"
    if not path.exists():
        tmp = data_dir / f".secret_key.{os.getpid()}"
        tmp.write_text(secrets.token_hex(32))
        try:
            os.link(tmp, path)  # atomic: if another worker got there first, theirs wins
        except FileExistsError:
            pass
        finally:
            tmp.unlink(missing_ok=True)
    return path.read_text().strip()


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__)
    env = os.environ.get
    app.config.update(
        DATA_DIR=env("COOKBOOK_DATA", "data"),
        SITE_TITLE=env("SITE_TITLE", "Foodscape"),
        SITE_TAGLINE=env("SITE_TAGLINE", "A kitchen notebook"),
        SITE_PASSWORD=env("SITE_PASSWORD", ""),  # set it to lock the whole site behind a code
        NEWS_URL=env("NEWS_URL", "https://www.bbc.com/news/topics/ck58x1wp59nt"),  # ticker headlines; empty = none
        ADMIN_PASSWORD=env("ADMIN_PASSWORD", ""),  # set it to turn on /admin
        API_TOKEN=env("API_TOKEN", ""),  # set it to turn on the import API
        MAX_CONTENT_LENGTH=80 * 1024 * 1024,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        COOKIE_SECURE=env("COOKIE_SECURE", "auto"),  # auto, 1 or 0
        TRUST_PROXY=env("TRUST_PROXY", "1"),  # 1: believe X-Forwarded-* from one proxy in front
        PERMANENT_SESSION_LIFETIME=60 * 60 * 24 * 90,
    )
    if test_config:
        app.config.update(test_config)

    data_dir = Path(app.config["DATA_DIR"]).resolve()
    data_dir.mkdir(parents=True, exist_ok=True)
    app.config["DATABASE"] = str(data_dir / "cookbook.db")
    app.config["MEDIA_DIR"] = str(data_dir / "images")
    Path(app.config["MEDIA_DIR"]).mkdir(exist_ok=True)
    app.secret_key = app.config.get("SECRET_KEY") or _secret_key(data_dir)

    app.session_interface = _Sessions()
    if str(app.config["TRUST_PROXY"]) == "1":
        # Behind Cloudflare Tunnel, Caddy or nginx: take the visitor's address and https from the
        # proxy's headers, so the login throttle counts each visitor, not the proxy, and links use https.
        from werkzeug.middleware.proxy_fix import ProxyFix

        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    from . import admin, api, caching, db, exports, icons, security, views

    app.jinja_env.globals["icon"] = icons.icon
    app.jinja_env.globals["icon_symbol"] = icons.symbol
    db.init_app(app)
    caching.init_app(app)  # before security, so its no-store on locked pages is seen and kept
    security.init_app(app)
    app.register_blueprint(views.bp)
    app.register_blueprint(admin.bp)
    app.register_blueprint(api.bp)
    app.register_blueprint(exports.bp)
    return app
