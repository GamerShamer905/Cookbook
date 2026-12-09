"""Search: one matcher for the front page (here, for links and pages loaded with ?q=) and the Search bar
(static/js/site.js mirrors it, from the index this module builds).

A search word matches a word in a recipe when that word starts with it, so "tom" finds tomatoes but
"ice" doesn't find sliced. Accents and case don't count (ragu finds Ragù), a plural finds the single
("eggs" finds egg), and a few spellings stand in for each other (yogurt and yoghurt). Every word has to
match somewhere. Recipes are ranked by where the words matched: title, then course or cuisine, then
ingredients, then the rest of the recipe. Only when nothing matches at all does a one-letter slip
count ("tika" finds tikka).
"""

import hashlib
import re
import unicodedata

from . import db, text

# Words that stand in for each other, as typed (after fold()).
ALIASES = [
    ["yoghurt", "yogurt"], ["chilli", "chili", "chile"], ["aubergine", "eggplant"],
    ["courgette", "zucchini"], ["coriander", "cilantro"], ["rocket", "arugula"],
    ["prawn", "shrimp"], ["potato", "spud", "tater"], ["mince", "ground"],
    ["chickpea", "garbanzo"], ["beetroot", "beet"], ["porridge", "oatmeal"],
    ["biscuit", "cookie"], ["caster", "superfine"], ["bicarbonate", "bicarb", "soda"],
]
_ALIAS = {w: group for group in ALIASES for w in group}

# Where a word matched, and what that's worth.
TITLE, META, INGREDIENT, BODY = 8, 4, 2, 1


def fold(s: str) -> str:
    """Lower case, no accents, words separated by single spaces: what both sides compare."""
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(ch for ch in s if not unicodedata.combining(ch)).lower()
    return " ".join(re.sub(r"[\W_]+", " ", s).split())


def query_words(q: str) -> list[str]:
    return fold(q).split()


def forms(word: str) -> list[str]:
    """The ways a search word may appear: itself, without a plural ending, and its stand-ins."""
    out = [word]
    if len(word) > 4 and word.endswith("es"):
        out.append(word[:-2])
    if len(word) > 3 and word.endswith("s"):
        out.append(word[:-1])
    for w in list(out):
        out += [a for a in _ALIAS.get(w, []) if a not in out]
    return out


def _near(a: str, b: str) -> bool:
    """One letter added, dropped, changed, or two swapped."""
    if a == b:
        return True
    la, lb = len(a), len(b)
    if abs(la - lb) > 1:
        return False
    if la == lb:
        diff = [i for i in range(la) if a[i] != b[i]]
        return len(diff) == 1 or (len(diff) == 2 and diff[1] == diff[0] + 1
                                   and a[diff[0]] == b[diff[1]] and a[diff[1]] == b[diff[0]])
    if la > lb:
        a, b = b, a
    return any(a == b[:i] + b[i + 1:] for i in range(len(b)))


def word_hits(word: str, hay: list[str], fuzzy: bool = False) -> bool:
    for f in forms(word):
        if any(h.startswith(f) for h in hay):
            return True
    if fuzzy and len(word) >= 4:
        return any(_near(word, h) or _near(word, h[:len(word)]) for h in hay)
    return False


def entry(r: dict) -> dict:
    """What the Search bar needs to know about one recipe."""
    ings = [text.plain(ln.strip()) for ln in (r["ingredients"] or "").splitlines()
            if ln.strip() and not ln.strip().startswith("#")]
    rest = " ".join(text.plain(r[k] or "") for k in ("intro", "tips", "method"))
    return {
        "slug": r["slug"], "title": r["title"], "course": r["course"],
        "ings": ings,
        "t": fold(r["title"]), "m": fold(f"{r['course']} {r['cuisine']}"),
        "i": fold(" ".join(ings)), "x": fold(rest),
    }


def score(e: dict, words: list[str], fuzzy: bool = False) -> int:
    """How well a recipe matches: 0 when some word isn't in it anywhere."""
    if not words:
        return 1
    fields = [(e["t"].split(), TITLE), (e["m"].split(), META), (e["i"].split(), INGREDIENT), (e["x"].split(), BODY)]
    total = 0
    for w in words:
        best = next((worth for hay, worth in fields if word_hits(w, hay, fuzzy)), 0)
        if not best:
            return 0
        total += best
    return total


def hit_line(e: dict, words: list[str], fuzzy: bool = False) -> str:
    """The first ingredient a search word is in, when the title doesn't already explain the match."""
    title = e["t"].split()
    for line in e["ings"]:
        hay = fold(line).split()
        if any(word_hits(w, hay, fuzzy) and not word_hits(w, title, fuzzy) for w in words):
            return line
    return ""


def rank(entries: list[dict], q: str) -> tuple[dict, bool]:
    """{slug: score} for the recipes that match, and whether only close matches were found."""
    words = query_words(q)
    scores = {e["slug"]: score(e, words) for e in entries}
    if words and not any(scores.values()):
        fuzzy = {e["slug"]: score(e, words, fuzzy=True) for e in entries}
        if any(fuzzy.values()):
            return {k: v for k, v in fuzzy.items() if v}, True
    return {k: v for k, v in scores.items() if v}, False


def version() -> str:
    """Changes whenever a recipe is added, edited or removed, so the index can be kept for a year."""
    row = db.get_db().execute("SELECT COUNT(*), MAX(updated_at), MAX(id) FROM recipes").fetchone()
    return hashlib.sha256(repr(tuple(row)).encode()).hexdigest()[:10]
