"""SQLite: one file, no server. Recipes and their photos."""

import re
import sqlite3
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

from flask import current_app, g

COURSES = ["Breakfast", "Mains", "Sides", "Desserts", "Baking", "Drinks", "More"]
FIELDS = [
    "title", "course", "cuisine", "serves", "prep", "cook", "difficulty",
    "source", "credit", "intro", "ingredients", "method", "tips",
]

SCHEMA = """
CREATE TABLE IF NOT EXISTS recipes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  course      TEXT NOT NULL DEFAULT 'More',
  cuisine     TEXT NOT NULL DEFAULT '',
  serves      INTEGER,
  prep        TEXT NOT NULL DEFAULT '',
  cook        TEXT NOT NULL DEFAULT '',
  difficulty  TEXT NOT NULL DEFAULT '',
  source      TEXT NOT NULL DEFAULT '',
  credit      TEXT NOT NULL DEFAULT '',
  intro       TEXT NOT NULL DEFAULT '',
  ingredients TEXT NOT NULL DEFAULT '',
  method      TEXT NOT NULL DEFAULT '',
  tips        TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS images (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  filename  TEXT NOT NULL UNIQUE,
  position  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS images_recipe ON images(recipe_id, position);
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  recipe_id  INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS comments_recipe ON comments(recipe_id, created_at);
"""


def connect(path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(path, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        g.db = connect(current_app.config["DATABASE"])
    return g.db


def close_db(_exc=None):
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


def init_app(app):
    with connect(app.config["DATABASE"]) as conn:
        conn.executescript(SCHEMA)
        cols = {row[1] for row in conn.execute("PRAGMA table_info(recipes)")}
        if "credit" not in cols:  # databases made before recipes had credits
            conn.execute("ALTER TABLE recipes ADD COLUMN credit TEXT NOT NULL DEFAULT ''")
    app.teardown_appcontext(close_db)


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    text = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return text[:80].strip("-") or "recipe"


def normalise_course(value) -> str:
    v = str(value or "").strip().lower()
    return next((c for c in COURSES if c.lower() == v), "More")


def clean(data: dict) -> dict:
    """Only known fields, trimmed, with a valid course and a whole-number serves."""
    out = {k: str(data.get(k) or "").strip() for k in FIELDS}
    out["course"] = normalise_course(out["course"])
    m = re.search(r"\d+", out["serves"])
    out["serves"] = int(m.group()) if m else None
    if not out["title"]:
        raise ValueError("A recipe needs a title.")
    return out


# ---- settings ----

def get_setting(key: str, default: str = "") -> str:
    row = get_db().execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    return row["value"] if row else default


def set_setting(key: str, value: str):
    db = get_db()
    db.execute("INSERT INTO settings (key, value) VALUES (?, ?) "
               "ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, value))
    db.commit()


# ---- comments ----

def comments_for(recipe_id: int) -> list[dict]:
    rows = get_db().execute(
        "SELECT * FROM comments WHERE recipe_id = ? ORDER BY created_at, id", (recipe_id,)).fetchall()
    return [dict(r) for r in rows]


def add_comment(recipe_id: int, name: str, body: str) -> int:
    db = get_db()
    cur = db.execute("INSERT INTO comments (recipe_id, name, body, created_at) VALUES (?, ?, ?, ?)",
                     (recipe_id, name, body, now()))
    db.commit()
    return cur.lastrowid


def delete_comment(comment_id: int) -> str | None:
    """Removes a comment; returns its recipe's slug, or None if there was no such comment."""
    db = get_db()
    row = db.execute("SELECT r.slug FROM comments c JOIN recipes r ON r.id = c.recipe_id WHERE c.id = ?",
                     (comment_id,)).fetchone()
    if row is None:
        return None
    db.execute("DELETE FROM comments WHERE id = ?", (comment_id,))
    db.commit()
    return row["slug"]


def recent_comments(limit: int = 20) -> list[dict]:
    rows = get_db().execute(
        "SELECT c.*, r.title, r.slug FROM comments c JOIN recipes r ON r.id = c.recipe_id "
        "ORDER BY c.created_at DESC, c.id DESC LIMIT ?", (limit,)).fetchall()
    return [dict(r) for r in rows]


# ---- reading ----

def all_recipes():
    db = get_db()
    rows = db.execute("SELECT * FROM recipes ORDER BY title COLLATE NOCASE").fetchall()
    covers = {
        r["recipe_id"]: r["filename"]
        for r in db.execute(
            "SELECT recipe_id, filename FROM images i WHERE position = "
            "(SELECT MIN(position) FROM images WHERE recipe_id = i.recipe_id)"
        )
    }
    return [dict(r, cover=covers.get(r["id"])) for r in rows]


def used_courses() -> list[str]:
    """The courses that have at least one recipe, in menu order."""
    used = {r[0] for r in get_db().execute("SELECT DISTINCT course FROM recipes")}
    return [c for c in COURSES if c in used]


def get_recipe(slug: str):
    row = get_db().execute("SELECT * FROM recipes WHERE slug = ?", (slug,)).fetchone()
    if row is None:
        return None
    recipe = dict(row)
    recipe["images"] = [r["filename"] for r in get_db().execute(
        "SELECT filename FROM images WHERE recipe_id = ? ORDER BY position, id", (row["id"],))]
    recipe["cover"] = recipe["images"][0] if recipe["images"] else None
    return recipe


# ---- writing ----

def unique_slug(title: str, exclude_id=None) -> str:
    base = slugify(title)
    slug, n = base, 2
    while True:
        row = get_db().execute("SELECT id FROM recipes WHERE slug = ?", (slug,)).fetchone()
        if row is None or row["id"] == exclude_id:
            return slug
        slug, n = f"{base}-{n}", n + 1


def create_recipe(data: dict) -> dict:
    data = clean(data)
    db = get_db()
    slug = unique_slug(data["title"])
    stamp = now()
    cols = ", ".join(FIELDS)
    marks = ", ".join("?" for _ in FIELDS)
    cur = db.execute(
        f"INSERT INTO recipes (slug, {cols}, created_at, updated_at) VALUES (?, {marks}, ?, ?)",
        (slug, *[data[k] for k in FIELDS], stamp, stamp),
    )
    db.commit()
    return {"id": cur.lastrowid, "slug": slug}


def update_recipe(recipe_id: int, data: dict) -> dict:
    data = clean(data)
    db = get_db()
    slug = unique_slug(data["title"], exclude_id=recipe_id)
    sets = ", ".join(f"{k} = ?" for k in FIELDS)
    db.execute(
        f"UPDATE recipes SET slug = ?, {sets}, updated_at = ? WHERE id = ?",
        (slug, *[data[k] for k in FIELDS], now(), recipe_id),
    )
    db.commit()
    return {"id": recipe_id, "slug": slug}


def add_image(recipe_id: int, filename: str):
    db = get_db()
    pos = db.execute(
        "SELECT COALESCE(MAX(position), -1) + 1 FROM images WHERE recipe_id = ?", (recipe_id,)
    ).fetchone()[0]
    db.execute("INSERT INTO images (recipe_id, filename, position) VALUES (?, ?, ?)",
               (recipe_id, filename, pos))
    db.commit()


def set_cover(recipe_id: int, filename: str):
    db = get_db()
    db.execute("UPDATE images SET position = position + 1 WHERE recipe_id = ?", (recipe_id,))
    db.execute("UPDATE images SET position = 0 WHERE recipe_id = ? AND filename = ?",
               (recipe_id, filename))
    db.commit()


def remove_images(recipe_id: int, filenames=None) -> list[str]:
    """Remove some (or all) of a recipe's photos; returns the file names removed."""
    db = get_db()
    rows = db.execute("SELECT filename FROM images WHERE recipe_id = ?", (recipe_id,)).fetchall()
    names = [r["filename"] for r in rows if filenames is None or r["filename"] in filenames]
    db.executemany("DELETE FROM images WHERE filename = ?", [(n,) for n in names])
    db.commit()
    return names


def delete_recipe(recipe_id: int) -> list[str]:
    names = remove_images(recipe_id)
    get_db().execute("DELETE FROM recipes WHERE id = ?", (recipe_id,))
    get_db().commit()
    return names


def delete_files(names):
    media = Path(current_app.config["MEDIA_DIR"])
    for n in names:
        for f in (n, n.replace(".jpg", "-sm.jpg")):
            (media / f).unlink(missing_ok=True)
