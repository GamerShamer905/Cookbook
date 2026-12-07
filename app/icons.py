"""Pixel-art icons, drawn as text grids and turned into crisp inline SVG.

Each icon is a list of rows; each character is one pixel. "." is transparent and the
other letters map to colours in PALETTE. "K" is the outline: it becomes currentColor on
the small window-button glyphs (names starting "g-") so they follow the theme.
"""

from markupsafe import Markup, escape

PALETTE = {
    "K": "#000000", "W": "#ffffff", "G": "#c0c0c0", "g": "#808080",
    "R": "#c8322b", "D": "#7a1c14", "Y": "#f6d34a", "L": "#fff3b0", "d": "#c8a00e",
    "O": "#8a6a00", "B": "#1084d0", "N": "#000080", "S": "#e9b48a", "s": "#c98a5e",
    "P": "#f2a2b8", "E": "#3a9a4a",
}

ICONS = {
    # The Start button: a red cookbook with a fork on the cover.
    "cookbook": [
        "................",
        ".KKKKKKKKKKKK...",
        ".KDDRRRRRRRRKW..",
        ".KDDRRYRYRYRKWK.",
        ".KDDRRYRYRYRKWK.",
        ".KDDRRYRYRYRKWK.",
        ".KDDRRYYYYYRKWK.",
        ".KDDRRRRYRRRKWK.",
        ".KDDRRRRYRRRKWK.",
        ".KDDRRRRYRRRKWK.",
        ".KDDRRRRYRRRKWK.",
        ".KDDRRRRRRRRKWK.",
        ".KDDRRRRRRRRKWK.",
        ".KKKKKKKKKKKKWK.",
        "..KWWWWWWWWWWWK.",
        "...KKKKKKKKKKKK.",
    ],
    "folder": [
        "................",
        ".KKKKK..........",
        "KLLLLLK.........",
        "KLYYYYLKKKKKKKK.",
        "KLYYYYYYYYYYYYdK",
        "KKKKKKKKKKKKKKdK",
        "KLLLLLLLLLLLLLdK",
        "KLYYYYYYYYYYYYdK",
        "KLYYYYYYYYYYYYdK",
        "KLYYYYYYYYYYYYdK",
        "KLYYYYYYYYYYYYdK",
        "KLYYYYYYYYYYYYdK",
        "KLYYYYYYYYYYYYdK",
        "KdddddddddddddOK",
        "KKKKKKKKKKKKKKKK",
        "................",
    ],
    "folder-empty": [
        "................",
        ".ggggg..........",
        "g.....g.........",
        "g......ggggggggg",
        "g..............g",
        "gggggggggggggggg",
        "g..............g",
        "g..............g",
        "g..............g",
        "g..............g",
        "g..............g",
        "g..............g",
        "g..............g",
        "g..............g",
        "gggggggggggggggg",
        "................",
    ],
    "notepad": [
        "..K.K.K.K.K.....",
        ".KgKgKgKgKgKK...",
        ".KWWWWWWWWWWK...",
        ".KWBBBBBBBBWK...",
        ".KWWWWWWWWWWK...",
        ".KWBBBBBBBBWK...",
        ".KWWWWWWWWWWK...",
        ".KWBBBBBBBBWK...",
        ".KWWWWWWWWWWK...",
        ".KWBBBBBWWWWK...",
        ".KWWWWWWWWWWK...",
        ".KWBBBBBBBBWK...",
        ".KWWWWWWWWWWK...",
        ".KKKKKKKKKKKK...",
        "................",
        "................",
    ],
    "doc": [
        "..KKKKKKK.......",
        "..KWWWWWKK......",
        "..KWWWWWKWK.....",
        "..KWWWWWKKKK....",
        "..KWBBBBWWWK....",
        "..KWWWWWWWWK....",
        "..KWBBBBBBWK....",
        "..KWWWWWWWWK....",
        "..KWBBBBBBWK....",
        "..KWWWWWWWWK....",
        "..KWBBBBBWWK....",
        "..KWWWWWWWWK....",
        "..KWBBBBBBWK....",
        "..KWWWWWWWWK....",
        "..KKKKKKKKKK....",
        "................",
    ],
    "cook": [
        "................",
        "................",
        "......KKKK......",
        ".....KSSSSK.....",
        ".....KSSSSK.....",
        ".....KSSSSK.....",
        "......KSSK......",
        "....KKKKKKKK....",
        "...KBBBBBBBBK...",
        "..KBBBBBBBBBBK..",
        "..KBBBBBBBBBBK..",
        "..KBBBBBBBBBBK..",
        "..KBBBBBBBBBBK..",
        "..KKKKKKKKKKKK..",
        "................",
        "................",
    ],
    "chef": [
        ".....KKKKKK.....",
        "....KWWWWWWK....",
        "....KWWWWWWK....",
        ".....KWWWWK.....",
        ".....KSSSSK.....",
        ".....KSSSSK.....",
        "......KSSK......",
        "....KKKKKKKK....",
        "...KWWWWWWWWK...",
        "..KWWWKWWKWWWK..",
        "..KWWWWWWWWWWK..",
        "..KWWWKWWKWWWK..",
        "..KWWWWWWWWWWK..",
        "..KKKKKKKKKKKK..",
        "................",
        "................",
    ],
    "contrast": [
        "................",
        ".....KKKKKK.....",
        "...KKWWWKKKKK...",
        "..KWWWWWKKKKKK..",
        "..KWWWWWKKKKKK..",
        ".KWWWWWWKKKKKKK.",
        ".KWWWWWWKKKKKKK.",
        ".KWWWWWWKKKKKKK.",
        ".KWWWWWWKKKKKKK.",
        ".KWWWWWWKKKKKKK.",
        ".KWWWWWWKKKKKKK.",
        "..KWWWWWKKKKKK..",
        "..KWWWWWKKKKKK..",
        "...KKWWWKKKKK...",
        ".....KKKKKK.....",
        "................",
    ],
    "find": [
        "................",
        "....KKKK........",
        "...KWWWWK.......",
        "..KWWBWWWK......",
        "..KWBWWWWK......",
        "..KWWWWWWK......",
        "..KWWWWWWK......",
        "...KWWWWK.......",
        "....KKKKKK......",
        ".........KK.....",
        "..........KK....",
        "...........KK...",
        "............KK..",
        ".............K..",
        "................",
        "................",
    ],
    "dice": [
        "................",
        "..KKKKKKKKKKKK..",
        "..KWWWWWWWWWWK..",
        "..KWKKWWWWWWWK..",
        "..KWKKWWWWWWWK..",
        "..KWWWWKKWWWWK..",
        "..KWWWWKKWWWWK..",
        "..KWWWWWWWKKWK..",
        "..KWWWWWWWKKWK..",
        "..KWWWWWWWWWWK..",
        "..KKKKKKKKKKKK..",
        "...gggggggggggg.",
        "................",
        "................",
        "................",
        "................",
    ],
    "bulb": [
        "................",
        ".....KKKKKK.....",
        "....KYYYYYYK....",
        "...KYYLLYYYYK...",
        "...KYLLYYYYYK...",
        "...KYYYYYYYYK...",
        "...KYYYYYYYYK...",
        "....KYYYYYYK....",
        ".....KYYYYK.....",
        ".....KgggggK....",
        ".....KGGGGGK....",
        ".....KgggggK....",
        "......KKKKK.....",
        "................",
        "................",
        "................",
    ],
    "error": [
        ".....KKKKKK.....",
        "...KKRRRRRRKK...",
        "..KRRRRRRRRRRK..",
        ".KRRWRRRRRRWRRK.",
        ".KRWWWRRRRWWWRK.",
        "KRRRWWWRRWWWRRRK",
        "KRRRRWWWWWWRRRRK",
        "KRRRRRWWWWRRRRRK",
        "KRRRRRWWWWRRRRRK",
        "KRRRRWWWWWWRRRRK",
        "KRRRWWWRRWWWRRRK",
        ".KRWWWRRRRWWWRK.",
        ".KRRWRRRRRRWRRK.",
        "..KRRRRRRRRRRK..",
        "...KKRRRRRRKK...",
        ".....KKKKKK.....",
    ],
    "info": [
        ".....KKKKKK.....",
        "...KKBBBBBBKK...",
        "..KBBBBBBBBBBK..",
        ".KBBBBBWWBBBBBK.",
        ".KBBBBBWWBBBBBK.",
        "KBBBBBBBBBBBBBBK",
        "KBBBBBWWWBBBBBBK",
        "KBBBBBBWWBBBBBBK",
        "KBBBBBBWWBBBBBBK",
        "KBBBBBBWWBBBBBBK",
        "KBBBBBBWWBBBBBBK",
        ".KBBBBWWWWBBBBK.",
        ".KBBBBBBBBBBBBK.",
        "..KBBBBBBBBBBK..",
        "...KKBBBBBBKK...",
        ".....KKKKKK.....",
    ],
    "key": [
        "................",
        "................",
        "................",
        "..KKKK..........",
        ".KYYYYK.........",
        "KYYKKYYK........",
        "KYK..KYKKKKKKKK.",
        "KYK..KYYYYYYYYYK",
        "KYYKKYYKKKKKYKYK",
        ".KYYYYK.....KKK.",
        "..KKKK..........",
        "................",
        "................",
        "................",
        "................",
        "................",
    ],
    "camera": [
        "................",
        "................",
        ".....KKKK.......",
        "..KKKggggKKKKK..",
        ".KGGGGGGGGGGGGK.",
        ".KGGGKKKKKGGRGK.",
        ".KGGKBBBBBKGGGK.",
        ".KGKBBWBBBBKGGK.",
        ".KGKBBBBBBBKGGK.",
        ".KGKBBBBBBBKGGK.",
        ".KGGKBBBBBKGGGK.",
        ".KGGGKKKKKGGGGK.",
        ".KKKKKKKKKKKKKK.",
        "................",
        "................",
        "................",
    ],
    # Title-bar glyphs (currentColor, so they follow the theme).
    "g-min": [
        "........",
        "........",
        "........",
        "........",
        "........",
        "KKKKKK..",
        "KKKKKK..",
    ],
    "g-max": [
        "KKKKKKKKK",
        "KKKKKKKKK",
        "K.......K",
        "K.......K",
        "K.......K",
        "K.......K",
        "KKKKKKKKK",
    ],
    "g-close": [
        "KK....KK",
        ".KK..KK.",
        "..KKKK..",
        "...KK...",
        "..KKKK..",
        ".KK..KK.",
        "KK....KK",
    ],
    "g-up": [
        "...K...",
        "..KKK..",
        ".KKKKK.",
        "KKKKKKK",
    ],
    "g-down": [
        "KKKKKKK",
        ".KKKKK.",
        "..KKK..",
        "...K...",
    ],
}


def _svg(name: str) -> str:
    rows = ICONS[name]
    w, h = max(len(r) for r in rows), len(rows)
    glyph = name.startswith("g-")
    parts = []
    for y, row in enumerate(rows):
        x = 0
        while x < len(row):
            c = row[x]
            if c == ".":
                x += 1
                continue
            run = 1
            while x + run < len(row) and row[x + run] == c:
                run += 1
            fill = "currentColor" if glyph and c == "K" else PALETTE[c]
            parts.append(f'<rect x="{x}" y="{y}" width="{run}" height="1" fill="{fill}"/>')
            x += run
    return w, h, "".join(parts)


_CACHE: dict = {}


def icon(name: str, size: int = 16, label: str | None = None, cls: str = "") -> Markup:
    """An icon as inline SVG, `size` px wide. Decorative unless a label is given."""
    if name not in _CACHE:
        _CACHE[name] = _svg(name)
    w, h, body = _CACHE[name]
    height = round(size * h / w)
    a11y = f'role="img" aria-label="{escape(label)}"' if label else 'aria-hidden="true" focusable="false"'
    return Markup(
        f'<svg class="px {escape(cls)}" width="{size}" height="{height}" viewBox="0 0 {w} {h}" '
        f'shape-rendering="crispEdges" {a11y}>{body}</svg>'
    )
