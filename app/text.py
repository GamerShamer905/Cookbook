"""Recipe text: the import format, and turning stored text into safe HTML.

Stored form (and what the admin textareas take):
  ingredients / method: one item per line; a line starting with "#" is a subheading.
  intro / tips: paragraphs separated by blank lines.
Inline: **bold**, *italic*, [text](https://...) and [[Other Recipe]] links.
"""

import re
from fractions import Fraction

import yaml
from markupsafe import Markup, escape


# ---------------------------------------------------------------- inline markup

_LINK = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]")
_URL = re.compile(r"\[([^\]]+)\]\((https?://[^\s)]+)\)")
_BOLD = re.compile(r"\*\*(.+?)\*\*")
_ITAL = re.compile(r"(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])")


def inline(text: str, links: dict | None = None) -> Markup:
    """Escape, then apply the small set of inline formatting. links: lower(title) -> url."""
    html = str(escape(text))
    links = links or {}

    def wiki(m):
        target, label = m.group(1).strip(), (m.group(2) or m.group(1)).strip()
        url = links.get(target.lower())
        if url:
            return f'<a class="xref" href="{escape(url)}">{label}</a>'
        return f'<span class="xref-missing">{label}</span>'

    html = _LINK.sub(wiki, html)
    html = _URL.sub(r'<a href="\2" rel="noopener" target="_blank">\1</a>', html)
    html = _BOLD.sub(r"<strong>\1</strong>", html)
    html = _ITAL.sub(r"<em>\1</em>", html)
    return Markup(html)


def plain(text: str) -> str:
    """Inline markup removed: [[Recipe]] and [text](url) keep their words, ** and * go."""
    text = _LINK.sub(lambda m: (m.group(2) or m.group(1)).strip(), text or "")
    text = _URL.sub(r"\1", text)
    return re.sub(r"\*\*?(.+?)\*\*?", r"\1", text).strip()


def paragraphs(text: str, links=None) -> list[Markup]:
    paras = [p.strip() for p in re.split(r"\n\s*\n", text or "") if p.strip()]
    out = []
    for p in paras:
        lines = [re.sub(r"^[-*]\s+", "", ln.strip()) for ln in p.splitlines()]
        out.append(enrich(Markup("<br>").join(inline(ln, links) for ln in lines)))
    return out


def comment_paras(body: str) -> list[Markup]:
    """A visitor's comment: escaped plain text, paragraphs and line breaks kept, nothing else."""
    out = []
    for p in re.split(r"\n\s*\n", body or ""):
        p = p.strip()
        if p:
            out.append(Markup("<br>").join(escape(ln) for ln in p.splitlines()))
    return out


# ---------------------------------------------------------------- temperatures and timers
# Both run on already-escaped HTML, on the text between tags only, so a URL or an attribute is
# never touched.

_TAG = re.compile(r"(<[^>]+>)")
_TEMP = re.compile(r"(?<![\d.,])(\d{2,3})(?:\s?(?:°|º)\s?|\s?degrees\s?)?([CF])\b(?!['’]?\w)")
_WORDNUM = {"a": 1, "an": 1, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "ten": 10, "half an": 0.5}
_NUMW = r"(\d+(?:[.,]\d+)?|½|half an|an|a|one|two|three|four|five|ten)"
_DUR = re.compile(
    rf"(?<![\w.]){_NUMW}(?:\s?(?:-|–|to)\s?(\d+(?:[.,]\d+)?))?\s?(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b"
    r"(?:\s?(?:and\s)?(\d+)\s?(minutes?|mins?))?",
    re.I,
)


def _oven_f(c: float) -> int:
    """Celsius to the Fahrenheit a recipe would print: 180 -> 350, 200 -> 400, 170 -> 340."""
    f = c * 9 / 5 + 32
    q = round(f / 25) * 25
    return q if c >= 100 and abs(q - f) <= 8 else round(f / 5) * 5


def _oven_c(f: float) -> int:
    """Fahrenheit to Celsius the same way: 350 -> 180, 425 -> 220, 375 -> 190."""
    c = (f - 32) * 5 / 9
    q = round(c / 10) * 10
    return q if abs(q - c) <= 4 else round(c / 5) * 5


def _temp(m) -> str:
    n, unit = int(m.group(1)), m.group(2)
    c, f = (n, _oven_f(n)) if unit == "C" else (_oven_c(n), n)
    if not (20 <= c <= 300):  # not an oven or a pan: "50 C" in a sentence is more likely a typo than a temperature
        return m.group(0)
    return (f'<span class="temp" data-c="{c}" data-f="{f}" data-src="{unit}" '
            f'title="{c}°C / {f}°F">{c}°C</span>')


def _amount(word: str) -> float | None:
    w = word.lower().replace(",", ".")
    if w in _WORDNUM:
        return _WORDNUM[w]
    if w == "½":
        return 0.5
    try:
        return float(w)
    except ValueError:
        return None


def _timer(m) -> str:
    lo = _amount(m.group(1))
    if lo is None:
        return m.group(0)
    unit = m.group(3).lower()
    per = 3600 if unit.startswith("h") else 1 if unit.startswith("s") else 60
    secs = lo * per
    if m.group(4):  # "1 hour 20 minutes"
        secs += int(m.group(4)) * 60
    secs = int(round(secs))
    if not 5 <= secs <= 24 * 3600:
        return m.group(0)
    shown = m.group(0)
    return (f'<button type="button" class="timer-chip" data-open="timers" data-secs="{secs}" '
            f'data-label="{shown}" aria-label="Start a timer for {shown}">'
            '<svg class="px" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-timer"></use></svg>'
            f'{shown}</button>')


def enrich(html: Markup, timers: bool = False) -> Markup:
    """Temperatures become switchable °C/°F spans; with timers, durations become timer buttons."""
    parts = _TAG.split(str(html))
    for i in range(0, len(parts), 2):  # even items are text, odd ones are tags
        t = _TEMP.sub(_temp, parts[i])
        if timers:
            t = _DUR.sub(_timer, t)
        parts[i] = t
    return Markup("".join(parts))


# ---------------------------------------------------------------- quantities

_VULGAR = {"½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅛": "1/8",
           "⅜": "3/8", "⅝": "5/8", "⅞": "7/8", "⅕": "1/5", "⅙": "1/6"}
_NUM = r"(?:\d+(?:[.,]\d+)?(?:\s*(?:\d+/\d+|[½⅓⅔¼¾⅛⅜⅝⅞⅕⅙]))?|\d+/\d+|[½⅓⅔¼¾⅛⅜⅝⅞⅕⅙])"
_QTY = re.compile(rf"^({_NUM})(?:\s*(?:-|–|to)\s*({_NUM}))?(?=\s|[a-zA-Z]|$)")


def to_number(s: str) -> float | None:
    s = s.strip().replace(",", ".")
    for ch, frac in _VULGAR.items():
        s = s.replace(ch, f" {frac}")
    total = 0.0
    try:
        for part in s.split():
            total += float(Fraction(part))
    except (ValueError, ZeroDivisionError):
        return None
    return total


def split_quantity(line: str):
    """'1 1/2 cups flour' -> (1.5, None, '1 1/2', ' cups flour'). No quantity -> None."""
    m = _QTY.match(line)
    if not m:
        return None
    lo = to_number(m.group(1))
    hi = to_number(m.group(2)) if m.group(2) else None
    if lo is None:
        return None
    return lo, hi, m.group(0), line[m.end():]


def ingredient_html(line: str, links=None) -> Markup:
    q = split_quantity(line)
    if not q:
        return inline(line, links)
    lo, hi, shown, rest = q
    attrs = f'data-qty="{lo:g}"' + (f' data-qty-hi="{hi:g}"' if hi is not None else "")
    return Markup(f'<span class="qty" {attrs}>{escape(shown)}</span>') + inline(rest, links)


def items(text: str, kind: str, links=None) -> list[dict]:
    """Stored lines -> [{'head': str} | {'html': Markup}]."""
    out = []
    for raw in (text or "").splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith("#"):
            out.append({"head": line.lstrip("#").strip()})
        elif kind == "ingredients":
            out.append({"html": enrich(ingredient_html(line, links))})
        else:
            out.append({"html": enrich(inline(line, links), timers=kind == "method")})
    return out


def minutes(value: str) -> int | None:
    """'1 hr 20 min' -> 80, '45 minutes' -> 45, '1.5 hours' -> 90."""
    v = (value or "").lower()
    if not v:
        return None
    total, found = 0.0, False
    for num, unit in re.findall(r"(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b", v):
        total += float(num) * (60 if unit.startswith("h") else 1)
        found = True
    if not found and re.fullmatch(r"\d+", v.strip()):
        return int(v)
    return round(total) if found else None


def fmt_minutes(total: int | None) -> str:
    if not total:
        return ""
    h, m = divmod(total, 60)
    return f"{h} hr {m} min" if h and m else f"{h} hr" if h else f"{m} min"


# ---------------------------------------------------------------- import format

_FRONT = re.compile(r"^---\s*\n(.*?)\n---\s*\n?", re.S)
_SECTIONS = {
    "ingredients": "ingredients", "ingredient": "ingredients",
    "method": "method", "steps": "method", "instructions": "method", "directions": "method",
    "tips": "tips", "notes": "tips", "tips & notes": "tips",
}


def _section_name(heading: str) -> str | None:
    words = re.sub(r"[^a-z& ]", "", heading.lower()).strip()
    return _SECTIONS.get(words)


def parse_markdown(text: str) -> dict:
    """A recipe written as Markdown (frontmatter + ## Ingredients / ## Method / ## Tips) -> fields.

    Anything before the first section is the intro. "### Heading" inside a section is a subheading.
    "- [ ] ", "- " and "1. " prefixes are dropped. Image embeds and the "# Title" line are ignored.
    """
    data: dict = {}
    m = _FRONT.match(text)
    if m:
        data = yaml.safe_load(m.group(1)) or {}
        if not isinstance(data, dict):
            data = {}
        text = text[m.end():]

    buckets = {"intro": [], "ingredients": [], "method": [], "tips": []}
    current = "intro"
    for raw in text.splitlines():
        line = raw.rstrip()
        s = line.strip()
        if re.match(r"^!\[\[.*\]\]$|^!\[.*\]\(.*\)$", s):
            continue  # photos travel separately
        if s.startswith("# ") and current == "intro" and not data.get("title"):
            data["title"] = s[2:].strip()
            continue
        if s.startswith("# "):
            continue
        h2 = re.match(r"^##\s+(.*)", s)
        if h2 and not s.startswith("###"):
            name = _section_name(h2.group(1))
            if name:
                current = name
                continue
            if current == "intro":  # an unknown "## Something" before the sections: keep as text
                buckets["intro"].append(f"**{h2.group(1).strip()}**")
                continue
            current = "tips"  # e.g. "## Links" or "## Storage" at the end: treat as notes
            buckets["tips"].append(f"**{h2.group(1).strip()}**")
            continue
        if current in ("ingredients", "method"):
            h3 = re.match(r"^#{3,}\s+(.*)", s)
            if h3:
                buckets[current].append("# " + h3.group(1).strip())
                continue
            s = re.sub(r"^(?:[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+)", "", s)
            if s:
                buckets[current].append(s)
        else:
            if s.startswith(">"):
                s = s.lstrip("> ").strip()
            buckets[current].append(re.sub(r"^#{3,}\s+(.*)", r"**\1**", s))

    def block(lines):
        return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()

    fields = {k: str(data.get(k) or "").strip() for k in
              ("title", "course", "cuisine", "serves", "prep", "cook", "difficulty", "source", "credit")}
    fields["intro"] = block(buckets["intro"]) or str(data.get("intro") or "").strip()
    fields["ingredients"] = "\n".join(buckets["ingredients"])
    fields["method"] = "\n".join(buckets["method"])
    fields["tips"] = block(buckets["tips"])
    return fields


def to_markdown(r: dict, extra: dict | None = None, top: str = "") -> str:
    """The inverse of parse_markdown, for export and backups.

    extra adds frontmatter keys after the recipe's own (parse_markdown ignores unknown keys);
    top goes straight after the frontmatter, for example a photo embed.
    """
    front = {k: r.get(k) for k in ("title", "course", "cuisine", "serves", "prep", "cook",
                                    "difficulty", "source", "credit") if r.get(k)}
    front.update(extra or {})
    out = ["---", yaml.safe_dump(front, sort_keys=False, allow_unicode=True).strip(), "---", ""]
    if top:
        out += [top, ""]
    if r.get("intro"):
        out += [r["intro"], ""]

    def listing(text, numbered):
        n, lines = 0, []
        for ln in (text or "").splitlines():
            ln = ln.strip()
            if not ln:
                continue
            if ln.startswith("#"):
                lines += ["", "### " + ln.lstrip("#").strip()]
            else:
                n += 1
                lines.append(f"{n}. {ln}" if numbered else f"- [ ] {ln}")
        return lines

    out += ["## Ingredients", *listing(r.get("ingredients"), False), "",
            "## Method", *listing(r.get("method"), True), ""]
    if r.get("tips"):
        out += ["## Tips", r["tips"], ""]
    return "\n".join(out)
