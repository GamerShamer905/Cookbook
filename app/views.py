"""The public site: the front page, recipe pages, photos and the unlock page."""

import json
import random
import re
from datetime import datetime

from flask import (Blueprint, abort, current_app, flash, redirect, render_template, request,
                   send_from_directory, session, url_for)

from . import db, icons, media, news, search, security, text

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

def ticker() -> list[dict]:
    """BBC headlines for the taskbar ticker and Food News: [{"title", "url", "summary", "date"}],
    or one "no news" item."""
    return news.headlines(current_app.config["NEWS_URL"]) or [{"title": "no news", "url": ""}]


def search_url() -> str | None:
    """The Search bar's index, versioned so the browser keeps it until a recipe changes. None while
    the site is locked to this visitor."""
    if not security.is_unlocked():
        return None
    return url_for("views.search_index", v=search.version())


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
            "ticker": ticker(), "search_url": search_url(),
            "used_courses": db.used_courses() if security.is_unlocked() else [],
            "news_page": current_app.config["NEWS_URL"] or "https://www.bbc.co.uk/news",
            "courses": db.COURSES, "course_style": COURSE_STYLE,
            "locked": bool(current_app.config["SITE_PASSWORD"]) or security.is_private()}


@bp.route("/")
def index():
    q = request.args.get("q", "").strip()[:80]
    course = request.args.get("course", "")
    everything = sorted(db.all_recipes(), key=lambda r: r["created_at"], reverse=True)
    used = [c for c in db.COURSES if any(r["course"] == c for r in everything)]
    course = course if course in used else ""
    entries = {r["slug"]: search.entry(r) for r in everything}
    scores, fuzzy = search.rank(list(entries.values()), q)
    words = search.query_words(q)
    recipes = []
    for order, r in enumerate(everything):
        r = listed(r)
        r["order"] = order
        r["score"] = scores.get(r["slug"], 0)
        r["hidden"] = not r["score"] or bool(course and r["course"] != course)
        r["hit"] = search.hit_line(entries[r["slug"]], words, fuzzy) if words and not r["hidden"] else ""
        recipes.append(r)
    recipes.sort(key=lambda r: (r["hidden"], -r["score"], r["order"]))  # best matches first, then newest
    shown = sum(1 for r in recipes if not r["hidden"])
    return render_template("index.html", recipes=recipes, used=used, q=q, course=course, shown=shown,
                           fuzzy=fuzzy and shown > 0)


@bp.route("/search.json")
def search_index():
    """Every recipe's searchable words, for the Search bar. Kept for a year under a versioned URL."""
    resp = current_app.response_class(
        json.dumps([search.entry(r) for r in db.all_recipes()], ensure_ascii=False, separators=(",", ":")),
        mimetype="application/json")
    public = not current_app.config["SITE_PASSWORD"] and not security.is_private()
    if public and request.args.get("v") == search.version():
        resp.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    elif public:
        resp.headers["Cache-Control"] = "no-cache"
    return resp


def listed(r: dict) -> dict:
    """A recipe as a search result: what to show, and what to search."""
    r = decorate(r)
    first = next((p.strip() for p in re.split(r"\n\s*\n", r["intro"] or "") if p.strip()), "")
    blurb = text.plain(first)
    if len(blurb) > 150:
        blurb = blurb[:150].rsplit(" ", 1)[0] + "..."
    return dict(r, blurb=blurb)


@bp.route("/r/<slug>")
def recipe(slug):
    r = db.get_recipe(slug, pending=True)
    if r is None or not security.can_see(r):
        abort(404)
    r = decorate(r)
    everything = db.all_recipes()
    links = links_map(everything)
    more = [listed(x) for x in everything if x["course"] == r["course"] and x["id"] != r["id"]]
    random.shuffle(more)
    return render_template(
        "recipe.html", r=r,
        intro=text.paragraphs(r["intro"], links),
        ingredients=text.items(r["ingredients"], "ingredients", links),
        method=text.items(r["method"], "method", links),
        tips=text.paragraphs(r["tips"], links),
        more=more[:3], jsonld=_jsonld(r),
        embed=request.args.get("embed") == "1",
        comments=[dict(c, when=_date(c["created_at"]), paras=text.comment_paras(c["body"]))
                  for c in db.comments_for(r["id"])],
        comments_on=comments_open() and bool(r["approved"]),
        draft=session.pop("comment_draft", None),
    )


# ---- comments: anyone can leave one; the chef can delete them or turn comments off in /admin

COMMENT_MAX, NAME_MAX, COMMENTS_PER_15_MIN = 1500, 40, 5


def comments_open() -> bool:
    return db.get_setting("comments", "1") != "0"


@bp.route("/r/<slug>/comment", methods=["POST"])
def comment(slug):
    r = db.get_recipe(slug)
    if r is None:
        abort(404)
    back = url_for("views.recipe", slug=slug) + "#comments"
    name = " ".join(request.form.get("name", "").split())[:NAME_MAX] or "Anonymous"
    body = request.form.get("body", "").strip().replace("\r\n", "\n")
    if request.form.get("website"):  # the hidden field only robots fill in: look done, save nothing
        return redirect(back)
    if not comments_open():
        flash("Comments are switched off at the moment.", "comment")
        return redirect(back)
    error = None
    key = f"comment:{request.remote_addr}"
    if len(body) < 2:
        error = "Write something first."
    elif len(body) > COMMENT_MAX:
        error = f"That's a bit long. Keep it under {COMMENT_MAX} characters."
    elif len(re.findall(r"https?://|www\.", body)) > 2:
        error = "Too many links. Comments can have two at most."
    elif security.throttled(key, COMMENTS_PER_15_MIN):
        error = "You've posted a lot just now. Wait fifteen minutes, go and have a snack."
    if error:
        flash(error, "comment")
        session["comment_draft"] = {"name": name if name != "Anonymous" else "", "body": body[:COMMENT_MAX]}
        return redirect(back)
    security.record_failure(key)  # counts towards the limit above
    db.add_comment(r["id"], name, body)
    flash("Thanks! Your comment is up.", "comment")
    return redirect(back)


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


@bp.route("/desktop")
def desktop():
    """What's left when you close the cookbook: the desktop, with two games."""
    return render_template("desktop.html")


@bp.route("/boring_legal_stuff.html")
def terms():
    credited = [r for r in db.all_recipes() if r.get("credit")]
    return render_template("boring_legal_stuff.html", credited=credited,
                           news_url=current_app.config["NEWS_URL"] or "https://www.bbc.co.uk/news")


@bp.route("/icons.svg")
def icon_sprite():
    """All the pixel icons in one file; pages point into it, and the browser keeps it for a year."""
    doc, version = icons.sprite()
    resp = current_app.response_class(doc, mimetype="image/svg+xml")
    if request.args.get("v") == version:
        resp.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    else:
        resp.headers["Cache-Control"] = "public, max-age=3600"
    return resp


@bp.route("/terms")
def old_terms():
    """The terms used to live here."""
    return redirect(url_for("views.terms"), 301)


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
    if current_app.config["SITE_PASSWORD"] or security.is_private():
        resp.headers["Cache-Control"] = "private, max-age=2592000"
    return resp


@bp.route("/unlock", methods=["GET", "POST"])
def unlock():
    target = security.safe_next(request.values.get("next"))
    if security.is_unlocked():
        return redirect(target)
    if security.is_private():
        return render_template("unlock.html", private=True, next=target), 403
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
    return render_template("error.html", code=404, heading="Not in the cookbook",
                           message="Wandered into the wrong kitchen: there's nothing at this address. "
                                   "The recipe may have been renamed. Search for it, "
                                   "or go back to the recipes.", find=True), 404


@bp.app_errorhandler(403)
def forbidden(_e):
    return render_template("error.html", code=403, heading="Not for your account",
                           message="Your account can't do that. Ask the chef if you need it."), 403


@bp.app_errorhandler(400)
def bad_request(e):
    return render_template("error.html", code=400, message=e.description), 400


@bp.app_errorhandler(413)
def too_big(_e):
    return render_template("error.html", code=413, message="Those photos are too big together (80 MB max)."), 413
