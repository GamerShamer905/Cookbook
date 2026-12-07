"""The public site: the front page, recipe pages, photos and the unlock page."""

import json
import random
from datetime import datetime, timedelta, timezone

from flask import (Blueprint, abort, current_app, redirect, render_template, request,
                   send_from_directory, session, url_for)

from . import db, media, security, text

bp = Blueprint("views", __name__)

COURSE_STYLE = {  # card colour and the doodle drawn on it
    "Breakfast": ("ochre", "egg"),
    "Mains": ("coral", "pot"),
    "Sides": ("olive", "carrot"),
    "Desserts": ("pink", "cake"),
    "Baking": ("mauve", "loaf"),
    "Drinks": ("blue", "mug"),
    "More": ("slate", "spoon"),
}
NEWS_DAYS = 30  # recipes added in this many days show in the ticker


def ticker() -> list[str]:
    """The ticker's items: "new: <title>" for recent recipes, newest first, or "no news".
    Repeated so the scrolling strip fills a wide screen."""
    if not security.is_unlocked():  # a locked site keeps its titles to itself
        return ["no news"] * 8
    cutoff = datetime.now(timezone.utc) - timedelta(days=NEWS_DAYS)
    items = []
    for r in sorted(db.all_recipes(), key=lambda r: r["created_at"], reverse=True)[:8]:
        try:
            added = datetime.fromisoformat(r["created_at"])
        except (TypeError, ValueError):
            continue
        if added.tzinfo is None:
            added = added.replace(tzinfo=timezone.utc)
        if added >= cutoff:
            items.append(f"new: {r['title'].lower()}")
    items = items or ["no news"]
    return items * -(-8 // len(items))


def decorate(r: dict) -> dict:
    colour, doodle = COURSE_STYLE.get(r["course"], COURSE_STYLE["More"])
    total = (text.minutes(r["prep"]) or 0) + (text.minutes(r["cook"]) or 0)
    return dict(r, colour=colour, doodle=doodle, number=f"{r['id']:03d}",
                total=text.fmt_minutes(total), added=_date(r["created_at"]))


def _date(iso: str) -> str:
    try:
        d = datetime.fromisoformat(iso)
    except (TypeError, ValueError):
        return ""
    return f"{d:%b} {d.day}, {d:%Y}"


def links_map(recipes) -> dict:
    return {r["title"].lower(): url_for("views.recipe", slug=r["slug"]) for r in recipes}


@bp.app_context_processor
def site():
    return {"site_title": current_app.config["SITE_TITLE"],
            "site_tagline": current_app.config["SITE_TAGLINE"],
            "ticker": ticker(), "courses": db.COURSES, "course_style": COURSE_STYLE,
            "locked": bool(current_app.config["SITE_PASSWORD"])}


@bp.route("/")
def index():
    recipes = [decorate(r) for r in db.all_recipes()]
    used = [c for c in db.COURSES if any(r["course"] == c for r in recipes)]
    latest = sorted(recipes, key=lambda r: r["created_at"], reverse=True)[:6]
    placeholders = 4 if not recipes else -len(recipes) % 4  # grey "coming soon" covers fill the row
    return render_template("index.html", recipes=recipes, used=used, latest=latest,
                           placeholders=placeholders)


@bp.route("/r/<slug>")
def recipe(slug):
    r = db.get_recipe(slug)
    if r is None:
        abort(404)
    r = decorate(r)
    everything = db.all_recipes()
    links = links_map(everything)
    more = [decorate(x) for x in everything if x["course"] == r["course"] and x["id"] != r["id"]]
    random.shuffle(more)
    return render_template(
        "recipe.html", r=r,
        intro=text.paragraphs(r["intro"], links),
        ingredients=text.items(r["ingredients"], "ingredients", links),
        method=text.items(r["method"], "method", links),
        tips=text.paragraphs(r["tips"], links),
        more=more[:3], jsonld=_jsonld(r),
    )


def _jsonld(r) -> str:
    data = {
        "@context": "https://schema.org", "@type": "Recipe", "name": r["title"],
        "recipeCategory": r["course"], "recipeCuisine": r["cuisine"] or None,
        "recipeYield": str(r["serves"]) if r["serves"] else None,
        "recipeIngredient": [ln.strip() for ln in r["ingredients"].splitlines()
                             if ln.strip() and not ln.strip().startswith("#")],
        "recipeInstructions": [{"@type": "HowToStep", "text": ln.strip()}
                               for ln in r["method"].splitlines()
                               if ln.strip() and not ln.strip().startswith("#")],
    }
    for key, field in (("prepTime", "prep"), ("cookTime", "cook")):
        m = text.minutes(r[field])
        if m:
            data[key] = f"PT{m}M"
    data = {k: v for k, v in data.items() if v}
    return json.dumps(data, ensure_ascii=False).replace("</", "<\\/")


@bp.route("/random")
def surprise():
    recipes = db.all_recipes()
    if not recipes:
        return redirect(url_for("views.index"))
    return redirect(url_for("views.recipe", slug=random.choice(recipes)["slug"]))


@bp.route("/media/<name>")
def photo(name):
    if not media.valid_name(name):
        abort(404)
    resp = send_from_directory(current_app.config["MEDIA_DIR"], name, max_age=60 * 60 * 24 * 30)
    if current_app.config["SITE_PASSWORD"]:
        resp.headers["Cache-Control"] = "private, max-age=2592000"
    return resp


@bp.route("/unlock", methods=["GET", "POST"])
def unlock():
    target = security.safe_next(request.values.get("next"))
    if security.is_unlocked():
        return redirect(target)
    error = None
    if request.method == "POST":
        key = f"unlock:{request.remote_addr}"
        if security.throttled(key):
            error = "Too many tries. Wait fifteen minutes, go and have a snack."
        elif security.same(request.form.get("code", ""), current_app.config["SITE_PASSWORD"]):
            session.clear()
            session.permanent = True
            session["unlocked"] = True
            return redirect(target)
        else:
            security.record_failure(key)
            error = "That's not the code."
    return render_template("unlock.html", error=error, next=target), (401 if error else 200)


@bp.route("/healthz")
def healthz():
    db.get_db().execute("SELECT 1")
    return {"ok": True}


@bp.app_errorhandler(404)
def not_found(_e):
    return render_template("error.html", code=404, message="Wandered into the wrong kitchen."), 404


@bp.app_errorhandler(400)
def bad_request(e):
    return render_template("error.html", code=400, message=e.description), 400


@bp.app_errorhandler(413)
def too_big(_e):
    return render_template("error.html", code=413, message="Those photos are too big together (80 MB max)."), 413
