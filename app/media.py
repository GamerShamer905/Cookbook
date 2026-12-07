"""Photos: checked, turned upright, resized and saved as JPEG without metadata.

Re-encoding drops EXIF, so a phone photo's GPS location never reaches the site.
Each photo is saved twice: <name>.jpg (up to 2000px) and <name>-sm.jpg (up to 800px, for cards).
"""

import re
import secrets
from pathlib import Path

from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 60_000_000  # refuse decompression bombs
ALLOWED = {"JPEG", "PNG", "WEBP", "GIF", "MPO"}
NAME_RE = re.compile(r"^[0-9a-f]{16}(-sm)?\.jpg$")


class BadImage(ValueError):
    pass


def save_upload(stream, media_dir: str) -> str:
    try:
        img = Image.open(stream)
        if img.format not in ALLOWED:
            raise BadImage(f"Not a photo I can use ({img.format}). Use JPEG, PNG or WebP.")
        img.load()
    except BadImage:
        raise
    except Exception as exc:  # Pillow raises many kinds
        raise BadImage("That file isn't an image I can read.") from exc

    img = ImageOps.exif_transpose(img)
    if img.mode != "RGB":
        background = Image.new("RGB", img.size, (255, 255, 255))
        rgba = img.convert("RGBA")
        background.paste(rgba, mask=rgba.split()[-1])
        img = background

    name = secrets.token_hex(8)
    media = Path(media_dir)
    for suffix, size, quality in (("", 2000, 86), ("-sm", 800, 82)):
        copy = img.copy()
        copy.thumbnail((size, size), Image.LANCZOS)
        copy.save(media / f"{name}{suffix}.jpg", "JPEG", quality=quality, optimize=True, progressive=True)
    return f"{name}.jpg"


def valid_name(name: str) -> bool:
    return bool(NAME_RE.match(name))
