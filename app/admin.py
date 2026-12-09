"""/admin: sign in with ADMIN_PASSWORD, then add, edit and delete recipes and photos."""

from flask import (Blueprint, Response, abort, current_app, flash, redirect, render_template,
                   request, session, url_for)

from . import db, media, security, text

bp = Blueprint("admin", __name__, url_prefix="/admin")


@bp.route("/login", methods=["GET", "POST"])
def login():
    if not current_app.config["ADMIN_PASSWORD"]:
        abort(404)
    target = security.safe_next(request.values.get("next") or url_for("admin.home"))
    error = None
    if request.method == "POST":
        key = f"admin:{request.remote_addr}"
        if security.throttled(key):
            error = "Too many tries. Wait fifteen minutes, go and have a snack."
        elif security.same(request.form.get("password", ""), current_app.config["ADMIN_PASSWORD"]):
            session.clear()
            session.permanent = True
            session["admin"] = True
            return redirect(target)
        else:
            security.record_failure(key)
            error = "Wrong password."
    return render_template("admin/login.html", error=error, next=target), (401 if error else 200)


@bp.route("/logout", methods=["POST"])
def logout():
    session.clear()
    flash("Logged off. You're cook again.")
    return redirect(url_for("views.index"))


@bp.route("/")
@security.admin_required
def home():
    return render_template("admin/list.html", recipes=db.all_recipes(), private=security.is_private(),
                           comments_on=db.get_setting("comments", "1") != "0",
                           comments=db.recent_comments(30))


@bp.route("/comments", methods=["POST"])
@security.admin_required
def comments_switch():
    on = request.form.get("comments") == "1"
    db.set_setting("comments", "1" if on else "0")
    flash("Comments are on." if on else "Comments are off. Old ones stay up; nobody can post new ones.")
    return redirect(url_for("admin.home"))


@bp.route("/comments/<int:comment_id>/delete", methods=["POST"])
@security.admin_required
def delete_comment(comment_id):
    slug = db.delete_comment(comment_id)
    if slug is None:
        abort(404)
    flash("Comment deleted.", "comment" if request.form.get("back") == "recipe" else "message")
    back = request.form.get("back")
    return redirect(url_for("views.recipe", slug=slug) + "#comments" if back == "recipe" else url_for("admin.home"))


@bp.route("/visibility", methods=["POST"])
@security.admin_required
def visibility():
    private = request.form.get("private") == "1"
    db.set_setting("private", "1" if private else "0")
    flash("The site is private now. Only you can see it." if private else "The site is public now.")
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
@security.admin_required
def new():
    if request.method == "POST":
        if request.form.get("markdown", "").strip():
            fields = text.parse_markdown(request.form["markdown"])
        else:
            fields = request.form.to_dict()
        try:
            made = db.create_recipe(fields)
        except ValueError as exc:
            flash(str(exc))
            return render_template("admin/edit.html", r=fields, images=[]), 400
        for err in _save_photos(made["id"]):
            flash(err)
        flash("Saved.")
        return redirect(url_for("admin.edit", slug=made["slug"]))
    return render_template("admin/edit.html", r={"course": "Mains"}, images=[])


@bp.route("/edit/<slug>", methods=["GET", "POST"])
@security.admin_required
def edit(slug):
    r = db.get_recipe(slug)
    if r is None:
        abort(404)
    if request.method == "POST":
        try:
            saved = db.update_recipe(r["id"], request.form.to_dict())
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
        flash("Saved.")
        return redirect(url_for("admin.edit", slug=saved["slug"]))
    return render_template("admin/edit.html", r=r, images=r["images"])


@bp.route("/delete/<slug>", methods=["POST"])
@security.admin_required
def delete(slug):
    r = db.get_recipe(slug)
    if r is None:
        abort(404)
    db.delete_files(db.delete_recipe(r["id"]))
    flash(f"Deleted {r['title']}.")
    return redirect(url_for("admin.home"))


@bp.route("/export.md")
@security.admin_required
def export_all():
    """Every recipe in one Markdown file. Each keeps its own front matter, so any one can be cut out
    and imported again."""
    body = "\n\n".join(text.to_markdown(r).rstrip() for r in db.all_recipes())
    return Response(body + "\n", mimetype="text/markdown",
                    headers={"Content-Disposition": f'attachment; filename="cookbook-{db.now()[:10]}.md"'})


@bp.route("/export/<slug>.md")
@security.admin_required
def export(slug):
    r = db.get_recipe(slug)
    if r is None:
        abort(404)
    return Response(text.to_markdown(r), mimetype="text/markdown",
                    headers={"Content-Disposition": f'attachment; filename="{r["slug"]}.md"'})
