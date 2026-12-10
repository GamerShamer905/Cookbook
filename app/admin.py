"""/admin: sign in (the chef with ADMIN_PASSWORD, or an extra user), then add, edit and delete
recipes and photos, moderate comments, and (administrators and the chef) manage the extra users.

New users get a one-time invite link instead of a password: whoever adds them copies the link and
sends it, and the new user picks their own password on it. The same link resets a lost password.
"""

import hashlib
import re
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone

from flask import (Blueprint, Response, abort, current_app, flash, redirect, render_template,
                   request, session, url_for)
from werkzeug.security import check_password_hash, generate_password_hash

from . import db, media, security, text
from .security import need

bp = Blueprint("admin", __name__, url_prefix="/admin")

INVITE_DAYS = 7
PASSWORD_MIN = 10
USERNAME_RE = re.compile(r"^[a-z0-9][a-z0-9_.-]{1,31}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_dummy_hash: list[str] = []  # a hash to check against when there's no such user, so a miss takes as long as a hit


@bp.before_request
def admin_on():
    if not current_app.config["ADMIN_PASSWORD"]:
        abort(404)  # no chef password: no /admin, and no extra users either


def _check_password(row, password: str) -> bool:
    if not _dummy_hash:
        _dummy_hash.append(generate_password_hash(secrets.token_hex(16)))
    stored = row["password_hash"] if row is not None and row["password_hash"] else _dummy_hash[0]
    ok = check_password_hash(stored, password)
    return ok and row is not None and bool(row["password_hash"]) and bool(row["active"])


def _sign_in(row=None):
    """Starts a fresh session for the chef (no row) or for this user."""
    session.clear()
    session.permanent = True
    if row is None:
        session["admin"] = True
    else:
        session["uid"] = row["id"]
        session["gen"] = row["session_gen"]


@bp.route("/login", methods=["GET", "POST"])
def login():
    target = security.safe_next(request.values.get("next") or url_for("admin.home"))
    error = None
    name = security.CHEF
    if request.method == "POST":
        name = request.form.get("username", "").strip()[:254] or security.CHEF
        password = request.form.get("password", "")
        key = f"admin:{request.remote_addr}"
        if security.throttled(key):
            error = "Too many tries. Wait fifteen minutes, go and have a snack."
        elif name.lower() == security.CHEF:
            if security.same(password, current_app.config["ADMIN_PASSWORD"]):
                _sign_in()
                return redirect(target)
        else:
            row = db.find_login(name.lower())
            if _check_password(row, password):
                _sign_in(row)
                return redirect(target)
        if not error:
            security.record_failure(key)
            # The same words whether the user exists, is switched off or typed the wrong password.
            error = "Wrong user name or password."
    return render_template("admin/login.html", error=error, next=target, username=name), (401 if error else 200)


@bp.route("/logout", methods=["POST"])
def logout():
    session.clear()
    flash("Logged off. You're cook again.")
    return redirect(url_for("views.index"))


@bp.route("/")
@need("access")
def home():
    recipes = [r for r in db.all_recipes(pending=True) if security.can_see(r)]
    return render_template("admin/list.html", recipes=recipes, private=security.is_private(),
                           comments_on=db.get_setting("comments", "1") != "0",
                           comments=db.recent_comments(30) if security.can("admin") else [],
                           pending=db.pending_recipes() if security.can("admin") else [])


@bp.route("/comments", methods=["POST"])
@need("admin")
def comments_switch():
    on = request.form.get("comments") == "1"
    db.set_setting("comments", "1" if on else "0")
    flash("Comments are on." if on else "Comments are off. Old ones stay up; nobody can post new ones.")
    return redirect(url_for("admin.home"))


@bp.route("/comments/<int:comment_id>/delete", methods=["POST"])
@need("admin")
def delete_comment(comment_id):
    slug = db.delete_comment(comment_id)
    if slug is None:
        abort(404)
    flash("Comment deleted.", "comment" if request.form.get("back") == "recipe" else "message")
    back = request.form.get("back")
    return redirect(url_for("views.recipe", slug=slug) + "#comments" if back == "recipe" else url_for("admin.home"))


@bp.route("/visibility", methods=["POST"])
@need("chef")
def visibility():
    private = request.form.get("private") == "1"
    db.set_setting("private", "1" if private else "0")
    flash("The site is private now. Only signed-in users can see it." if private else "The site is public now.")
    return redirect(url_for("admin.home"))


def _save_photos(recipe_id: int) -> list[str]:
    errors = []
    for f in request.files.getlist("photos"):
        if not f or not f.filename:
            continue
        try:
            db.add_image(recipe_id, media.save_upload(f.stream, current_app.config["MEDIA_DIR"]))
        except media.BadImage as exc:
            errors.append(f"{f.filename}: {exc}")
    return errors


@bp.route("/new", methods=["GET", "POST"])
@need("recipes")
def new():
    if request.method == "POST":
        if request.form.get("markdown", "").strip():
            fields = text.parse_markdown(request.form["markdown"])
        else:
            fields = request.form.to_dict()
        try:
            made = db.create_recipe(fields, created_by=security.current_user()["id"],
                                    approved=not security.needs_approval())
        except ValueError as exc:
            flash(str(exc))
            return render_template("admin/edit.html", r=fields, images=[]), 400
        for err in _save_photos(made["id"]):
            flash(err)
        flash("Saved. An administrator will check it before it goes on the site." if security.needs_approval() else "Saved.")
        return redirect(url_for("admin.edit", slug=made["slug"]))
    return render_template("admin/edit.html", r={"course": "Mains"}, images=[])


def _editable(slug):
    """The recipe, if the signed-in user may change it: 404 if there's none, 403 if it isn't theirs."""
    r = db.get_recipe(slug, pending=True)
    if r is None:
        abort(404)
    if not security.can_edit(r):
        abort(403)
    return r


@bp.route("/edit/<slug>", methods=["GET", "POST"])
@need("recipes")
def edit(slug):
    r = _editable(slug)
    if request.method == "POST":
        try:
            # A change by someone whose recipes need approval (and who can't approve this one) takes the
            # recipe off the site until it's checked again.
            hold = security.needs_approval() and not security.can_approve(r)
            saved = db.update_recipe(r["id"], request.form.to_dict(), unapprove=hold)
        except ValueError as exc:
            flash(str(exc))
            return render_template("admin/edit.html", r=dict(r, **request.form.to_dict()), images=r["images"]), 400
        gone = db.remove_images(r["id"], set(request.form.getlist("remove")))
        db.delete_files(gone)
        for err in _save_photos(r["id"]):
            flash(err)
        cover = request.form.get("cover")
        if cover and cover not in gone:
            db.set_cover(r["id"], cover)
        flash("Saved. It's off the site until an administrator checks the change." if hold else "Saved.")
        return redirect(url_for("admin.edit", slug=saved["slug"]))
    return render_template("admin/edit.html", r=r, images=r["images"])


@bp.route("/delete/<slug>", methods=["POST"])
@need("recipes")
def delete(slug):
    r = _editable(slug)
    db.delete_files(db.delete_recipe(r["id"]))
    flash(f"Deleted {r['title']}.")
    return redirect(url_for("admin.home"))


@bp.route("/approve/<slug>", methods=["POST"])
@need("admin")
def approve(slug):
    r = db.get_recipe(slug, pending=True)
    if r is None:
        abort(404)
    if not security.can_approve(r):
        abort(403)  # an administrator's own recipe waits for the chef
    db.approve_recipe(r["id"])
    flash(f"{r['title']} is on the site now.")
    back = request.form.get("back")
    return redirect(url_for("views.recipe", slug=r["slug"]) if back == "recipe" else url_for("admin.home"))


@bp.route("/export.md")
@need("access")
def export_all():
    """Every recipe in one Markdown file. Each keeps its own front matter, so any one can be cut out
    and imported again."""
    recipes = [r for r in db.all_recipes(pending=True) if security.can_see(r)]
    body = "\n\n".join(text.to_markdown(r).rstrip() for r in recipes)
    return Response(body + "\n", mimetype="text/markdown",
                    headers={"Content-Disposition": f'attachment; filename="cookbook-{db.now()[:10]}.md"'})


@bp.route("/export/<slug>.md")
@need("access")
def export(slug):
    r = db.get_recipe(slug, pending=True)
    if r is None or not security.can_see(r):
        abort(404)
    return Response(text.to_markdown(r), mimetype="text/markdown",
                    headers={"Content-Disposition": f'attachment; filename="{r["slug"]}.md"'})


# ---- users: administrators and the chef add, change and remove the extra users ----

def _invite() -> tuple[str, str, str]:
    """A new one-time link: (token for the URL, its hash to keep, when it runs out)."""
    token = secrets.token_urlsafe(32)
    expires = (datetime.now(timezone.utc) + timedelta(days=INVITE_DAYS)).isoformat(timespec="seconds")
    return token, _hash(token), expires


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _users_page(status=200, **extra):
    return render_template("admin/users.html", users=db.all_users(), roles=db.ROLES,
                           invite_days=INVITE_DAYS, now_iso=db.now(), **extra), status


def _target(user_id: int) -> dict:
    """The user being changed. Nobody changes their own level, switches themselves off or removes
    themselves here; the chef isn't in the table at all, so can't be touched."""
    user = db.get_user(user_id)
    if user is None:
        abort(404)
    if user["id"] == security.current_user()["id"]:
        abort(403)
    return user


@bp.route("/users", methods=["GET", "POST"])
@need("admin")
def users():
    if request.method == "GET":
        return _users_page()
    form = {k: request.form.get(k, "").strip() for k in ("username", "email", "role", "auto_approve")}
    username, email, role = form["username"].lower(), form["email"].lower(), form["role"]
    auto_approve = form["auto_approve"] == "1"
    error = None
    if not USERNAME_RE.match(username):
        error = "A user name is 2 to 32 letters, digits, dots, dashes or underscores, starting with a letter or digit."
    elif username == security.CHEF:
        error = "\u201cchef\u201d is taken: it's the owner's account."
    elif len(email) > 254 or not EMAIL_RE.match(email):
        error = "That email doesn't look right."
    elif role not in db.ROLES:
        error = "Pick what this user can do."
    if not error:
        token, token_hash, expires = _invite()
        try:
            user_id = db.create_user(username, email, role, auto_approve, token_hash, expires)
        except sqlite3.IntegrityError:
            error = "That user name or email is already in use."
    if error:
        return _users_page(400, error=error, form=form)
    return _users_page(201, link={"user": db.get_user(user_id), "url": url_for("admin.welcome", token=token, _external=True)})


@bp.route("/users/<int:user_id>")
@need("admin")
def user(user_id):
    return render_template("admin/user.html", u=_target(user_id), roles=db.ROLES, invite_days=INVITE_DAYS,
                           now_iso=db.now())


@bp.route("/users/<int:user_id>/settings", methods=["POST"])
@need("admin")
def user_settings(user_id):
    """The user's level, and whether their recipes go on the site at once or wait for approval."""
    user = _target(user_id)
    role = request.form.get("role", "")
    if role not in db.ROLES:
        abort(400, "Pick one of the levels.")
    db.update_user(user["id"], role=role, auto_approve=1 if request.form.get("auto_approve") == "1" else 0)
    flash(f"Saved {user['username']}: {security.ROLE_NAMES[role]}, recipes "
          + ("go on the site at once." if request.form.get("auto_approve") == "1" else "wait for approval."))
    return redirect(url_for("admin.users"))


@bp.route("/users/<int:user_id>/active", methods=["POST"])
@need("admin")
def user_active(user_id):
    user = _target(user_id)
    on = request.form.get("active") == "1"
    db.update_user(user["id"], active=1 if on else 0)
    flash(f"{user['username']} can sign in again." if on else f"{user['username']} is switched off and signed out.")
    return redirect(url_for("admin.users"))


@bp.route("/users/<int:user_id>/link", methods=["POST"])
@need("admin")
def user_link(user_id):
    """A fresh link, for a lost password or an invite that ran out. Their old password stops working."""
    user = _target(user_id)
    token, token_hash, expires = _invite()
    db.update_user(user["id"], password_hash="", invite_hash=token_hash, invite_expires=expires)
    return _users_page(link={"user": db.get_user(user["id"]), "url": url_for("admin.welcome", token=token, _external=True),
                             "reset": True})


@bp.route("/users/<int:user_id>/remove", methods=["POST"])
@need("admin")
def user_remove(user_id):
    user = _target(user_id)
    db.delete_user(user["id"])
    flash(f"Removed {user['username']}. The recipes they added stay.")
    return redirect(url_for("admin.users"))


@bp.route("/welcome/<token>", methods=["GET", "POST"])
def welcome(token):
    """The invite link: the new user picks a password and is signed in."""
    row = db.user_by_invite(_hash(token)) if len(token) < 100 else None
    if row is None or not row["active"]:
        return render_template("error.html", code=404, heading="Link expired",
                               message="This link has run out or was already used. Ask for a new one."), 404
    error = None
    if request.method == "POST":
        password = request.form.get("password", "")
        if len(password) < PASSWORD_MIN or len(password) > 200:
            error = f"Use at least {PASSWORD_MIN} characters."
        elif password != request.form.get("confirm", ""):
            error = "The two passwords don't match."
        else:
            db.update_user(row["id"], password_hash=generate_password_hash(password),
                           invite_hash=None, invite_expires=None)
            _sign_in(db.find_login(row["username"]))
            flash(f"Welcome to the kitchen, {row['username']}.")
            return redirect(url_for("admin.home"))
    return render_template("admin/welcome.html", user=row, error=error, minimum=PASSWORD_MIN), (400 if error else 200)
