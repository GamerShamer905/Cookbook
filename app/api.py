"""The import API, for scripts/import_recipe.py. Every call needs "Authorization: Bearer <API_TOKEN>".
The token is the chef's: recipes it sends are live at once, and it sees those waiting for approval too.

POST   /api/recipes          multipart: recipe=<markdown text or file>, photos=<files...>
                             Creates the recipe, or replaces the one with the same title.
                             Sending photos replaces that recipe's photos; sending none keeps them.
GET    /api/recipes          list: [{title, slug, course, url}]
GET    /api/recipes/<slug>   the recipe as Markdown
DELETE /api/recipes/<slug>
"""

from flask import Blueprint, Response, abort, current_app, jsonify, request, url_for

from . import db, media, security, text

bp = Blueprint("api", __name__, url_prefix="/api")


@bp.before_request
def need_token():
    token = current_app.config["API_TOKEN"]
    if not token:
        abort(404)
    sent = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    if not sent or not security.same(sent, token):
        return jsonify(error="bad or missing token"), 401
    return None


@bp.errorhandler(404)
def nf(_e):
    return jsonify(error="not found"), 404


@bp.get("/recipes")
def listing():
    return jsonify([
        {"title": r["title"], "slug": r["slug"], "course": r["course"], "approved": bool(r["approved"]),
         "url": url_for("views.recipe", slug=r["slug"], _external=True)}
        for r in db.all_recipes(pending=True)
    ])


@bp.get("/recipes/<slug>")
def one(slug):
    r = db.get_recipe(slug, pending=True)
    if r is None:
        abort(404)
    return Response(text.to_markdown(r), mimetype="text/markdown")


@bp.post("/recipes")
def upsert():
    upload = request.files.get("recipe")
    source = upload.read().decode("utf-8") if upload else request.form.get("recipe", "")
    if not source.strip():
        return jsonify(error="send the recipe as Markdown in the 'recipe' field"), 400
    fields = text.parse_markdown(source)
    if not fields["title"]:
        return jsonify(error="the recipe has no title"), 400

    # Check the photos before touching the database.
    photos = [f for f in request.files.getlist("photos") if f and f.filename]
    saved, errors = [], []
    for f in photos:
        try:
            saved.append(media.save_upload(f.stream, current_app.config["MEDIA_DIR"]))
        except media.BadImage as exc:
            errors.append(f"{f.filename}: {exc}")
    if errors:
        db.delete_files(saved)
        return jsonify(error="some photos were refused", details=errors), 400

    existing = next((r for r in db.all_recipes(pending=True) if r["title"].lower() == fields["title"].lower()), None)
    try:
        if existing:
            made = db.update_recipe(existing["id"], fields)
            if saved:
                db.delete_files(db.remove_images(existing["id"]))
        else:
            made = db.create_recipe(fields)
    except ValueError as exc:
        db.delete_files(saved)
        return jsonify(error=str(exc)), 400
    for name in saved:
        db.add_image(made["id"], name)
    return jsonify(
        created=existing is None, slug=made["slug"], photos=len(saved),
        url=url_for("views.recipe", slug=made["slug"], _external=True),
    ), (201 if existing is None else 200)


@bp.delete("/recipes/<slug>")
def remove(slug):
    r = db.get_recipe(slug, pending=True)
    if r is None:
        abort(404)
    db.delete_files(db.delete_recipe(r["id"]))
    return jsonify(deleted=slug)
