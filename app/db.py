"""SQLite: one file, no server. Recipes, their photos, comments, settings and the extra users."""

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
CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  username       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email          TEXT NOT NULL UNIQUE COLLATE NOCASE,
  role           TEXT NOT NULL CHECK (role IN ('access', 'recipes', 'admin')),
  password_hash  TEXT NOT NULL DEFAULT '',
  active         INTEGER NOT NULL DEFAULT 1,
  auto_approve   INTEGER NOT NULL DEFAULT 0,
  session_gen    INTEGER NOT NULL DEFAULT 0,
  invite_hash    TEXT,
  invite_expires TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);
"""
# The chef (the owner, who signs in with ADMIN_PASSWORD) is not in the users table: nobody can
# edit or remove them from here. Each extra user has one of these levels, lowest first.
ROLES = ["access", "recipes", "admin"]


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
        # Columns added after the first release. Only ever added, never dropped or rewritten, so
        # an existing database keeps everything; a worker that loses the race just skips it.
        for name, decl in [
            ("credit", "TEXT NOT NULL DEFAULT ''"),
            # who added it: a user's id, or NULL for the chef and the import API
            ("created_by", "INTEGER REFERENCES users(id) ON DELETE SET NULL"),
            # 0 while a user's recipe waits for an administrator; everything already there is live
            ("approved", "INTEGER NOT NULL DEFAULT 1"),
        ]:
            if name not in cols:
                try:
                    conn.execute(f"ALTER TABLE recipes ADD COLUMN {name} {decl}")
                except sqlite3.OperationalError as exc:
                    if "duplicate column" not in str(exc):
                        raise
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

def all_recipes(pending: bool = False):
    """The live recipes; with pending=True, also those waiting for approval (for /admin and the API)."""
    db = get_db()
    where = "" if pending else "WHERE approved = 1 "
    rows = db.execute(f"SELECT * FROM recipes {where}ORDER BY title COLLATE NOCASE").fetchall()
    covers = {
        r["recipe_id"]: r["filename"]
        for r in db.execute(
            "SELECT recipe_id, filename FROM images i WHERE position = "
            "(SELECT MIN(position) FROM images WHERE recipe_id = i.recipe_id)"
        )
    }
    return [dict(r, cover=covers.get(r["id"])) for r in rows]


def used_courses() -> list[str]:
    """The courses that have at least one live recipe, in menu order."""
    used = {r[0] for r in get_db().execute("SELECT DISTINCT course FROM recipes WHERE approved = 1")}
    return [c for c in COURSES if c in used]


def get_recipe(slug: str, pending: bool = False):
    """A live recipe by slug; with pending=True, also one waiting for approval."""
    row = get_db().execute("SELECT * FROM recipes WHERE slug = ?", (slug,)).fetchone()
    if row is None or not (row["approved"] or pending):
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


def create_recipe(data: dict, created_by: int | None = None, approved: bool = True) -> dict:
    data = clean(data)
    db = get_db()
    slug = unique_slug(data["title"])
    stamp = now()
    cols = ", ".join(FIELDS)
    marks = ", ".join("?" for _ in FIELDS)
    cur = db.execute(
        f"INSERT INTO recipes (slug, {cols}, created_by, approved, created_at, updated_at) "
        f"VALUES (?, {marks}, ?, ?, ?, ?)",
        (slug, *[data[k] for k in FIELDS], created_by, int(approved), stamp, stamp),
    )
    db.commit()
    return {"id": cur.lastrowid, "slug": slug}


def update_recipe(recipe_id: int, data: dict, unapprove: bool = False) -> dict:
    """Saves the fields; unapprove=True sends the recipe back to wait for approval."""
    data = clean(data)
    db = get_db()
    slug = unique_slug(data["title"], exclude_id=recipe_id)
    sets = ", ".join(f"{k} = ?" for k in FIELDS)
    hold = ", approved = 0" if unapprove else ""
    db.execute(
        f"UPDATE recipes SET slug = ?, {sets}{hold}, updated_at = ? WHERE id = ?",
        (slug, *[data[k] for k in FIELDS], now(), recipe_id),
    )
    db.commit()
    return {"id": recipe_id, "slug": slug}


def approve_recipe(recipe_id: int):
    db = get_db()
    db.execute("UPDATE recipes SET approved = 1, updated_at = ? WHERE id = ?", (now(), recipe_id))
    db.commit()


def pending_recipes() -> list[dict]:
    """Recipes waiting for approval, oldest first, with who added them."""
    rows = get_db().execute(
        "SELECT r.id, r.slug, r.title, r.course, r.created_by, r.updated_at, u.username AS author "
        "FROM recipes r LEFT JOIN users u ON u.id = r.created_by WHERE r.approved = 0 "
        "ORDER BY r.updated_at, r.id").fetchall()
    return [dict(r) for r in rows]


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


# ---- users (everyone but the chef) ----

USER_COLS = "id, username, email, role, active, auto_approve, session_gen, invite_expires, password_hash != '' AS has_password, created_at"


def all_users() -> list[dict]:
    rows = get_db().execute(f"SELECT {USER_COLS} FROM users ORDER BY username COLLATE NOCASE").fetchall()
    return [dict(r) for r in rows]


def get_user(user_id: int) -> dict | None:
    row = get_db().execute(f"SELECT {USER_COLS} FROM users WHERE id = ?", (user_id,)).fetchone()
    return dict(row) if row else None


def find_login(name: str):
    """The user signing in by user name or email, with their password hash; None if there's none."""
    return get_db().execute("SELECT * FROM users WHERE username = ? OR email = ?", (name, name)).fetchone()


def user_by_invite(invite_hash: str):
    return get_db().execute("SELECT * FROM users WHERE invite_hash = ? AND invite_expires > ?",
                            (invite_hash, now())).fetchone()


def create_user(username: str, email: str, role: str, auto_approve: bool, invite_hash: str,
                invite_expires: str) -> int:
    db = get_db()
    stamp = now()
    cur = db.execute(
        "INSERT INTO users (username, email, role, auto_approve, invite_hash, invite_expires, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (username, email, role, int(auto_approve), invite_hash, invite_expires, stamp, stamp))
    db.commit()
    return cur.lastrowid


def update_user(user_id: int, **fields):
    """Sets the given columns. Changing the password or the invite also signs the user out everywhere."""
    allowed = {"role", "active", "auto_approve", "password_hash", "invite_hash", "invite_expires"}
    if not fields or set(fields) - allowed:
        raise ValueError("unknown user field")
    sets = ", ".join(f"{k} = ?" for k in fields)
    bump = ", session_gen = session_gen + 1" if {"password_hash", "invite_hash", "active"} & set(fields) else ""
    db = get_db()
    db.execute(f"UPDATE users SET {sets}{bump}, updated_at = ? WHERE id = ?", (*fields.values(), now(), user_id))
    db.commit()


def delete_user(user_id: int):
    db = get_db()
    db.execute("DELETE FROM users WHERE id = ?", (user_id,))  # their recipes stay, owned by the chef
    db.commit()
