"""Taking recipes away: one recipe as Markdown, or the whole site as an Obsidian vault.

Both use the import format from the README, so a file can go straight back in. The vault is a zip
with an index note, one note per recipe and the photos, and [[links]] between recipes keep working.
"""

import io
import re
import zipfile

from flask import Blueprint, Response, abort, current_app, request, send_file, url_for

from . import db, security, text

bp = Blueprint("exports", __name__)

_BAD = re.compile(r'[\\/:*?"<>|#^\[\]]')


def note_name(title: str, slug: str) -> str:
    """A file name Obsidian accepts, kept as close to the title as possible."""
    return re.sub(r"\s+", " ", _BAD.sub("", title)).strip(" .") or slug


def _photo(name: str, external: bool = True) -> str:
    return url_for("views.photo", name=name, _external=external)


@bp.route("/r/<slug>.md")
def recipe_md(slug):
    r = db.get_recipe(slug, pending=True)
    if r is None or not security.can_see(r):
        abort(404)
    page = url_for("views.recipe", slug=slug, _external=True)
    photos = "\n".join(f"![{r['title']}]({_photo(img)})" for img in r["images"])
    body = text.to_markdown(r, extra={"url": page}, top=photos)
    return Response(body, mimetype="text/markdown",
                    headers={"Content-Disposition": f'attachment; filename="{note_name(r["title"], slug)}.md"'})


def _relink(body: str, names: dict) -> str:
    """[[Title]] -> [[File name|Title]] where the file name had to lose characters."""
    def swap(m):
        target, label = m.group(1).strip(), (m.group(2) or m.group(1)).strip()
        name = names.get(target.lower())
        if not name or name == target:
            return m.group(0)
        return f"[[{name}|{label}]]"
    return text._LINK.sub(swap, body)


# The last zip built, kept until a recipe changes, so repeated downloads don't rebuild it.
_built = {"key": None, "data": b""}


@bp.route("/export/obsidian.zip")
def obsidian():
    site = current_app.config["SITE_TITLE"]
    root = note_name(site, "Cookbook")
    everything = [db.get_recipe(r["slug"]) for r in db.all_recipes()]
    key = (site, current_app.config["MEDIA_DIR"], tuple((r["slug"], r["updated_at"], tuple(r["images"])) for r in everything))
    if _built["key"] == key:
        return _zip(_built["data"], root)
    names = {r["title"].lower(): note_name(r["title"], r["slug"]) for r in everything}
    media = current_app.config["MEDIA_DIR"]

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        by_course = {}
        for r in everything:
            name = names[r["title"].lower()]
            by_course.setdefault(r["course"], []).append(name)
            files = []
            for i, img in enumerate(r["images"], 1):
                fname = f"{r['slug']}-{i}.jpg"
                try:
                    z.write(f"{media}/{img}", f"{root}/Photos/{fname}", compress_type=zipfile.ZIP_STORED)
                except FileNotFoundError:
                    continue
                files.append(fname)
            extra = {"url": url_for("views.recipe", slug=r["slug"], _external=True),
                     "tags": ["recipe", "course/" + r["course"].lower()]}
            top = f"![[{files[0]}]]" if files else ""
            body = _relink(text.to_markdown(r, extra=extra, top=top), names)
            if len(files) > 1:
                body += "## Photos\n" + "\n".join(f"![[{f}]]" for f in files[1:]) + "\n\n"
            body += f"Part of [[{root}]] · {r['course']}\n"
            z.writestr(f"{root}/Recipes/{name}.md", body)

        index = [f"# {site}", "", "Recipes I love, and want to share with you.", "",
                 f"Exported from {request.host_url.rstrip('/')}. Every recipe is in Recipes, photos are in Photos.", ""]
        for course in db.COURSES:
            if course in by_course:
                index += [f"## {course}", *[f"- [[{n}]]" for n in sorted(by_course[course], key=str.lower)], ""]
        if not everything:
            index += ["No recipes yet.", ""]
        z.writestr(f"{root}/{root}.md", "\n".join(index))
    buf.seek(0)
    _built.update(key=key, data=buf.getvalue())
    return _zip(_built["data"], root)


def _zip(data: bytes, root: str):
    resp = send_file(io.BytesIO(data), mimetype="application/zip", as_attachment=True, download_name=f"{root}.zip")
    resp.headers["Cache-Control"] = "private, max-age=300"
    return resp
