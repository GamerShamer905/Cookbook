#!/usr/bin/env python3
"""Send a recipe (a Markdown file) and its photos to the cookbook.

    scripts/import_recipe.py recipe.md photo-1.jpg photo-2.jpg
    scripts/import_recipe.py --list
    scripts/import_recipe.py --delete <slug>

The first photo is the cover. Sending a recipe whose title already exists replaces it
(and, if you send photos, its photos). Needs only Python's standard library.

Where to send it: COOKBOOK_URL and COOKBOOK_TOKEN from the environment, or from a
.import.env file next to this repo's compose.yaml:
    COOKBOOK_URL=http://homeserver:8080
    COOKBOOK_TOKEN=<the API_TOKEN from the server's .env>
"""

import argparse
import json
import mimetypes
import os
import secrets
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def settings():
    conf = {}
    f = ROOT / ".import.env"
    if f.exists():
        for line in f.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                conf[k.strip()] = v.strip()
    url = os.environ.get("COOKBOOK_URL") or conf.get("COOKBOOK_URL")
    token = os.environ.get("COOKBOOK_TOKEN") or conf.get("COOKBOOK_TOKEN")
    if not url or not token:
        sys.exit("Set COOKBOOK_URL and COOKBOOK_TOKEN (environment or .import.env).")
    return url.rstrip("/"), token


def call(method, path, body=None, content_type=None):
    url, token = settings()
    req = urllib.request.Request(url + path, data=body, method=method)
    req.add_header("Authorization", f"Bearer {token}")
    if content_type:
        req.add_header("Content-Type", content_type)
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            return resp.status, resp.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def multipart(fields, files):
    boundary = "----cookbook" + secrets.token_hex(12)
    out = bytearray()
    for name, value in fields:
        out += f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n'.encode()
        out += value.encode() + b"\r\n"
    for name, path in files:
        ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        out += (f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"; '
                f'filename="{path.name}"\r\nContent-Type: {ctype}\r\n\r\n').encode()
        out += path.read_bytes() + b"\r\n"
    out += f"--{boundary}--\r\n".encode()
    return bytes(out), f"multipart/form-data; boundary={boundary}"


def main():
    p = argparse.ArgumentParser(description="Send a recipe to the cookbook.")
    p.add_argument("recipe", nargs="?", type=Path, help="the recipe, as Markdown")
    p.add_argument("photos", nargs="*", type=Path, help="photos; the first is the cover")
    p.add_argument("--list", action="store_true", help="list the recipes on the site")
    p.add_argument("--delete", metavar="SLUG", help="delete a recipe")
    a = p.parse_args()

    if a.list:
        status, text = call("GET", "/api/recipes")
        if status != 200:
            sys.exit(f"{status}: {text}")
        for r in json.loads(text):
            print(f"{r['course']:<10} {r['title']}  ({r['url']})")
        return
    if a.delete:
        status, text = call("DELETE", f"/api/recipes/{a.delete}")
        print(status, text)
        sys.exit(0 if status == 200 else 1)
    if not a.recipe:
        p.error("give a recipe file, or --list")

    missing = [str(x) for x in [a.recipe, *a.photos] if not x.is_file()]
    if missing:
        sys.exit("Not found: " + ", ".join(missing))
    body, ctype = multipart([("recipe", a.recipe.read_text(encoding="utf-8"))],
                            [("photos", ph) for ph in a.photos])
    status, text = call("POST", "/api/recipes", body, ctype)
    if status not in (200, 201):
        sys.exit(f"Refused ({status}): {text}")
    r = json.loads(text)
    print(f"{'Added' if r['created'] else 'Updated'}: {r['url']}  ({r['photos']} photo(s))")


if __name__ == "__main__":
    main()
