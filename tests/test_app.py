import io
import re

import pytest
from PIL import Image

from app import create_app, news, text

RECIPE_MD = """---
title: Lemon Drizzle Cake
course: baking
serves: 8 slices
prep: 15 min
cook: 45 min
---

# Lemon Drizzle Cake

![[lemon-drizzle-cake-1.jpg]]

The best cake. Uses [[Lemon Curd]].

## 🧂 Ingredients
- [ ] 225g softened butter
- [ ] 1 1/2 cups sugar
### For the drizzle
- [ ] ½ lemon, juiced
- [ ] 2-3 tbsp icing sugar

## 🔥 Method
1. Heat the oven to 180°C.
2. Beat the **butter** and sugar.

## 💡 Tips
Keeps for a week.

## 🔗 Links
Part of the [[Cookbook]]
"""


def jpeg(color=(200, 120, 40), size=(64, 48)):
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, "JPEG")
    buf.seek(0)
    return buf


@pytest.fixture
def app(tmp_path):
    return create_app({"DATA_DIR": str(tmp_path), "SECRET_KEY": "test", "ADMIN_PASSWORD": "pw",
                       "API_TOKEN": "tok", "SITE_PASSWORD": "", "NEWS_URL": ""})


@pytest.fixture
def client(app):
    return app.test_client()


def csrf(client, url):
    html = client.get(url).get_data(as_text=True)
    return re.search(r'name="csrf" value="([^"]+)"', html).group(1)


def api_post(client, md=RECIPE_MD, photos=(), token="tok"):
    data = {"recipe": md, "photos": [(p, f"p{i}.jpg") for i, p in enumerate(photos)]}
    return client.post("/api/recipes", data=data, content_type="multipart/form-data",
                       headers={"Authorization": f"Bearer {token}"})


# ---- text

def test_parse_markdown_sections():
    f = text.parse_markdown(RECIPE_MD)
    assert f["title"] == "Lemon Drizzle Cake"
    assert f["course"] == "baking"
    assert f["intro"] == "The best cake. Uses [[Lemon Curd]]."
    assert f["ingredients"].splitlines() == [
        "225g softened butter", "1 1/2 cups sugar", "# For the drizzle",
        "½ lemon, juiced", "2-3 tbsp icing sugar"]
    assert f["method"].splitlines() == ["Heat the oven to 180°C.", "Beat the **butter** and sugar."]
    assert "Keeps for a week." in f["tips"]


def test_round_trip():
    f = text.parse_markdown(RECIPE_MD)
    again = text.parse_markdown(text.to_markdown(f))
    for k in ("title", "ingredients", "method", "intro"):
        assert again[k] == f[k]


@pytest.mark.parametrize("line,lo,hi", [
    ("225g butter", 225, None), ("1 1/2 cups sugar", 1.5, None), ("½ lemon", 0.5, None),
    ("1½ tsp salt", 1.5, None), ("2-3 tbsp icing sugar", 2, 3), ("0.5 kg potatoes", 0.5, None),
    ("3/4 cup milk", 0.75, None), ("2 to 3 eggs", 2, 3),
])
def test_quantities(line, lo, hi):
    q = text.split_quantity(line)
    assert q and q[0] == pytest.approx(lo) and (q[1] == pytest.approx(hi) if hi else q[1] is None)


def test_no_quantity():
    assert text.split_quantity("Salt, to taste") is None


def test_inline_escapes_html():
    out = str(text.inline('<script>alert(1)</script> **hi** [x](javascript:alert(1))'))
    assert "<script>" not in out and "<strong>hi</strong>" in out and "javascript:" in out and "href" not in out


def test_minutes():
    assert text.minutes("1 hr 20 min") == 80
    assert text.minutes("45 minutes") == 45
    assert text.minutes("1.5 hours") == 90
    assert text.fmt_minutes(80) == "1 hr 20 min"


# ---- site

def test_empty_front_page(client):
    html = client.get("/").get_data(as_text=True)
    assert "coming soon" in html and "0 recipes" in html


def test_api_needs_token(client):
    assert api_post(client, token="nope").status_code == 401
    assert client.get("/api/recipes").status_code == 401


def test_import_and_view(client):
    r = api_post(client, photos=[jpeg(), jpeg((10, 200, 30))])
    assert r.status_code == 201, r.get_json()
    body = r.get_json()
    assert body["slug"] == "lemon-drizzle-cake" and body["photos"] == 2

    page = client.get("/r/lemon-drizzle-cake").get_data(as_text=True)
    assert "Lemon Drizzle Cake" in page
    assert 'data-qty="1.5"' in page and 'data-qty-hi="3"' in page
    assert "For the drizzle" in page
    assert "<strong>butter</strong>" in page
    assert 'class="xref-missing">Lemon Curd' in page
    assert "Baking" in page  # course normalised
    assert '"@type": "Recipe"' in page

    home = client.get("/").get_data(as_text=True)
    assert "/r/lemon-drizzle-cake" in home

    cover = re.search(r'/media/([0-9a-f]{16}-sm\.jpg)', home).group(1)
    img = client.get(f"/media/{cover}")
    assert img.status_code == 200 and img.mimetype == "image/jpeg"


def test_import_replaces_by_title(client):
    api_post(client, photos=[jpeg()])
    r = api_post(client, md=RECIPE_MD.replace("serves: 8 slices", "serves: 12"))
    assert r.status_code == 200 and r.get_json()["created"] is False
    page = client.get("/r/lemon-drizzle-cake").get_data(as_text=True)
    assert 'data-base="12"' in page
    assert "/media/" in page  # photos kept when none were sent


def test_bad_photo_refused(client):
    r = api_post(client, photos=[io.BytesIO(b"not an image")])
    assert r.status_code == 400
    assert client.get("/r/lemon-drizzle-cake").status_code == 404


def test_photos_lose_exif(client, app):
    buf = io.BytesIO()
    exif = Image.Exif()
    exif[0x8825] = {2: (51.0, 30.0, 0.0)}  # GPS
    Image.new("RGB", (40, 40)).save(buf, "JPEG", exif=exif)
    buf.seek(0)
    api_post(client, photos=[buf])
    from pathlib import Path
    for f in Path(app.config["MEDIA_DIR"]).glob("*.jpg"):
        assert not Image.open(f).getexif()


def test_media_name_checked(client):
    assert client.get("/media/..%2Fcookbook.db").status_code == 404
    assert client.get("/media/secret_key").status_code == 404


def test_wikilinks_between_recipes(client):
    api_post(client)
    api_post(client, md="---\ntitle: Lemon Curd\ncourse: Sides\n---\n## Ingredients\n- 2 lemons\n## Method\n1. Stir.")
    page = client.get("/r/lemon-drizzle-cake").get_data(as_text=True)
    assert '<a class="xref" href="/r/lemon-curd">Lemon Curd</a>' in page


def test_random(client):
    assert client.get("/random").status_code == 302


# ---- admin

def test_admin_login_and_edit(client):
    assert client.get("/admin/").status_code == 302
    token = csrf(client, "/admin/login")
    assert client.post("/admin/login", data={"password": "bad", "csrf": token}).status_code == 401
    r = client.post("/admin/login", data={"password": "pw", "csrf": token})
    assert r.status_code == 302

    token = csrf(client, "/admin/new")
    r = client.post("/admin/new", data={
        "csrf": token, "title": "Toast", "course": "Breakfast", "serves": "2",
        "ingredients": "2 slices bread", "method": "Toast it.",
        "photos": [(jpeg(), "t.jpg")]}, content_type="multipart/form-data")
    assert r.status_code == 302
    assert "Toast" in client.get("/").get_data(as_text=True)
    assert client.get("/admin/export/toast.md").get_data(as_text=True).startswith("---")

    token = csrf(client, "/admin/edit/toast")
    client.post("/admin/delete/toast", data={"csrf": token})
    assert client.get("/r/toast").status_code == 404


def test_post_without_csrf_refused(client):
    assert client.post("/admin/login", data={"password": "pw"}).status_code == 400


def test_admin_off_without_password(tmp_path):
    c = create_app({"DATA_DIR": str(tmp_path), "SECRET_KEY": "x", "ADMIN_PASSWORD": ""}).test_client()
    assert c.get("/admin/").status_code == 404
    assert c.get("/admin/login").status_code == 404


def test_open_redirect_blocked(client):
    token = csrf(client, "/admin/login")
    r = client.post("/admin/login", data={"password": "pw", "csrf": token, "next": "//evil.example"})
    assert r.headers["Location"] in ("/", "http://localhost/")


# ---- lock

def test_site_lock(tmp_path):
    app = create_app({"DATA_DIR": str(tmp_path), "SECRET_KEY": "x", "SITE_PASSWORD": "open sesame",
                      "NEWS_URL": ""})
    c = app.test_client()
    r = c.get("/")
    assert r.status_code == 302 and "/unlock" in r.headers["Location"]
    assert c.get("/static/css/site.css").status_code == 200
    token = csrf(c, "/unlock")
    assert c.post("/unlock", data={"code": "wrong", "csrf": token}).status_code == 401
    c.post("/unlock", data={"code": "open sesame", "csrf": token})
    assert c.get("/").status_code == 200


def test_https_behind_proxy_secure_cookie(client):
    """Behind a tunnel: X-Forwarded-Proto https makes the login cookie Secure; plain http doesn't."""
    token = csrf(client, "/admin/login")
    r = client.post("/admin/login", data={"password": "pw", "csrf": token},
                    headers={"X-Forwarded-Proto": "https", "X-Forwarded-For": "203.0.113.9"})
    assert "Secure" in r.headers["Set-Cookie"]
    r = client.get("/admin/login")
    assert "Secure" not in r.headers.get("Set-Cookie", "Secure-absent")


def test_ticker_headlines_or_no_news(client):
    assert "no news" in client.get("/").get_data(as_text=True)
    page = ('<a href="/news/articles/abc"><span data-testid="card-metadata-lastupdated">30 Nov 2026</span>'
            '<h2 data-testid="card-headline" class="x">Baker revives lost loaf</h2>'
            '<p data-testid="card-description">Two weeks and three <b>attempts</b>.</p></a>'
            '<a href="https://evil.example/x"><h2 data-testid="card-headline">MasterChef progress &#x27;incredible&#x27;</h2></a>'
            '<h2 data-testid="card-headline">Baker revives lost loaf</h2>')
    assert news.parse(page) == [
        {"title": "Baker revives lost loaf", "url": "https://www.bbc.co.uk/news/articles/abc",
         "summary": "Two weeks and three attempts.", "date": "30 Nov 2026"},
        {"title": "MasterChef progress 'incredible'", "url": "", "summary": "", "date": ""},
    ]


def test_food_news_reader(client, monkeypatch):
    html = client.get("/desktop").get_data(as_text=True)
    assert "food_<wbr>news.exe" in html and "No headlines right now." in html
    monkeypatch.setattr(news, "headlines", lambda url: [
        {"title": "Baker revives lost loaf", "url": "https://www.bbc.co.uk/news/articles/abc",
         "summary": "Two weeks & three attempts.", "date": "30 Nov 2026"}])
    html = client.get("/").get_data(as_text=True)
    assert 'id="news"' in html and 'role="listbox"' in html
    assert 'data-summary="Two weeks &amp; three attempts."' in html
    assert 'href="https://www.bbc.co.uk/news/articles/abc" target="_blank" rel="noopener">' in html


def test_desktop_files_and_terms(client):
    html = client.get("/desktop").get_data(as_text=True)
    for name in ("chilli_<wbr>sweeper.exe", "noodle_<wbr>snake.exe", "terms.html"):
        assert name in html
    terms = client.get("/terms").get_data(as_text=True)
    assert "terms.html - " in terms and "Dubai, United Arab Emirates" in terms and "pseudonym" in terms


def login(client):
    token = csrf(client, "/admin/login")
    client.post("/admin/login", data={"password": "pw", "csrf": token})


def test_private_switch(client, app):
    assert api_post(client).status_code in (200, 201)
    login(client)
    assert "The site is <b>public</b>" in client.get("/admin/").get_data(as_text=True)
    client.post("/admin/visibility", data={"private": "1", "csrf": csrf(client, "/admin/")})
    assert "The site is <b>private</b>" in client.get("/admin/").get_data(as_text=True)
    assert client.get("/").status_code == 200  # the admin still sees everything

    visitor = app.test_client()
    r = visitor.get("/r/lemon-drizzle-cake")
    assert r.status_code == 302 and "/unlock" in r.headers["Location"]
    r = visitor.get("/unlock")
    assert r.status_code == 403 and "Not open yet" in r.get_data(as_text=True)
    assert "Lemon Drizzle" not in r.get_data(as_text=True)

    client.post("/admin/visibility", data={"private": "0", "csrf": csrf(client, "/admin/")})
    assert visitor.get("/r/lemon-drizzle-cake").status_code == 200


def test_credit_field_and_terms_page(client):
    md = RECIPE_MD.replace("cook: 45 min\n", "cook: 45 min\ncredit: Adapted from Nigella Lawson\n")
    assert api_post(client, md=md).status_code in (200, 201)
    assert "credit → Adapted from Nigella Lawson" in client.get("/r/lemon-drizzle-cake").get_data(as_text=True)
    html = client.get("/terms").get_data(as_text=True)
    assert "Lemon Drizzle Cake" in html and "Adapted from Nigella Lawson" in html
    assert "<u>T</u>erms &amp; credits" in client.get("/").get_data(as_text=True)


def test_search_from_the_front_page(client):
    assert api_post(client).status_code in (200, 201)
    html = client.get("/?q=lemon").get_data(as_text=True)
    assert "1 recipe with <b>lemon</b>" in html and 'value="lemon"' in html
    html = client.get("/?q=caviar").get_data(as_text=True)
    assert "0 recipes with <b>caviar</b>" in html and 'id="nothing" hidden' not in html
    assert "1 recipe in Baking" in client.get("/?course=Baking").get_data(as_text=True)
    assert "0 recipes in Mains" not in client.get("/?course=Mains").get_data(as_text=True)  # unused course: show all


def test_start_menu_and_user_switch(client, app):
    assert api_post(client).status_code in (200, 201)
    html = app.test_client().get("/").get_data(as_text=True)
    assert 'id="q"' in html and 'data-search="lemon drizzle cake' in html and "<u>F</u>ind a recipe" in html
    assert ">cook</span>" in html and "Switch to <u>c</u>hef" in html
    login(client)
    html = client.get("/").get_data(as_text=True)
    assert ">chef</span>" in html and "Log Off chef" in html


# ---- exports

def test_recipe_markdown_export(client):
    assert api_post(client, photos=[jpeg()]).status_code in (200, 201)
    r = client.get("/r/lemon-drizzle-cake.md")
    assert r.status_code == 200 and r.mimetype == "text/markdown"
    body = r.get_data(as_text=True)
    assert 'filename="Lemon Drizzle Cake.md"' in r.headers["Content-Disposition"]
    assert "url: http://localhost/r/lemon-drizzle-cake" in body and "![Lemon Drizzle Cake](http://localhost/media/" in body
    back = text.parse_markdown(body)
    assert back["title"] == "Lemon Drizzle Cake" and "225g softened butter" in back["ingredients"]
    assert client.get("/r/nope.md").status_code == 404


def test_obsidian_export(client):
    import io, zipfile
    assert api_post(client, photos=[jpeg(), jpeg()]).status_code in (200, 201)
    curd = RECIPE_MD.replace("Lemon Drizzle Cake", "Lemon Curd? Quick").replace("Uses [[Lemon Curd]]", "For [[Lemon Drizzle Cake]], or more [[Lemon Curd? Quick]]")
    assert api_post(client, md=curd).status_code in (200, 201)
    r = client.get("/export/obsidian.zip")
    assert r.status_code == 200
    z = zipfile.ZipFile(io.BytesIO(r.data))
    names = z.namelist()
    assert "The Cookbook/The Cookbook.md" in names
    assert "The Cookbook/Photos/lemon-drizzle-cake-1.jpg" in names and "The Cookbook/Photos/lemon-drizzle-cake-2.jpg" in names
    cake = z.read("The Cookbook/Recipes/Lemon Drizzle Cake.md").decode()
    assert "![[lemon-drizzle-cake-1.jpg]]" in cake and "![[lemon-drizzle-cake-2.jpg]]" in cake
    assert "[[Lemon Curd Quick|Lemon Curd]]" not in cake  # no such recipe title, left alone
    assert "[[Lemon Curd]]" in cake and "Part of [[The Cookbook]]" in cake
    assert "The Cookbook/Recipes/Lemon Curd Quick.md" in names  # "?" can't be in a file name
    curd_note = z.read("The Cookbook/Recipes/Lemon Curd Quick.md").decode()
    assert "[[Lemon Drizzle Cake]]" in curd_note and "[[Lemon Curd Quick|Lemon Curd? Quick]]" in curd_note
    index = z.read("The Cookbook/The Cookbook.md").decode()
    assert "- [[Lemon Curd Quick]]" in index and "- [[Lemon Drizzle Cake]]" in index


def test_closing_the_cookbook_shows_the_desktop(client):
    home = client.get("/").get_data(as_text=True)
    assert 'href="/desktop"' in home and "Close The Cookbook" in home
    r = client.get("/desktop")
    assert r.status_code == 200
    page = r.get_data(as_text=True)
    for bit in ('id="sweeper"', 'id="snake"', 'data-open="sweeper"', 'data-open="snake"', "js/games.js", "/export/obsidian.zip"):
        assert bit in page


def test_recipe_opens_in_a_window_of_its_own(client):
    assert api_post(client).status_code in (200, 201)
    page = client.get("/").get_data(as_text=True)
    assert 'data-newwin="lemon-drizzle-cake"' in page and 'id="floats"' in page and "js/windows.js" in page
    r = client.get("/r/lemon-drizzle-cake?embed=1")
    framed = r.get_data(as_text=True)
    assert r.status_code == 200 and "embed-view" in framed and '<base target="_top">' in framed
    assert 'class="taskbar"' not in framed and 'id="floats"' not in framed
    assert r.headers["X-Frame-Options"] == "SAMEORIGIN"
    assert "frame-ancestors 'self'" in r.headers["Content-Security-Policy"]


def test_obsidian_export_is_reused_until_a_recipe_changes(client):
    assert api_post(client).status_code in (200, 201)
    a = client.get("/export/obsidian.zip")
    b = client.get("/export/obsidian.zip")
    assert a.status_code == b.status_code == 200 and a.data == b.data
    assert "private" in a.headers["Cache-Control"]
def test_export_all_recipes(client, app):
    assert app.test_client().get("/admin/export.md").status_code in (302, 401, 403)  # chef only
    api_post(client)
    api_post(client, md="---\ntitle: Lemon Curd\ncourse: Sides\n---\n## Ingredients\n- 2 lemons\n## Method\n1. Stir.")
    login(client)
    assert "Export all (.md)" in client.get("/admin/").get_data(as_text=True)
    r = client.get("/admin/export.md")
    assert r.status_code == 200 and r.mimetype == "text/markdown"
    assert re.match(r'attachment; filename="cookbook-\d{4}-\d{2}-\d{2}\.md"', r.headers["Content-Disposition"])
    body = r.get_data(as_text=True)
    # Both recipes, in title order, each one re-importable on its own.
    assert body.index("title: Lemon Curd") < body.index("title: Lemon Drizzle Cake")
    chunks = re.split(r"\n\n(?=---\n)", body)
    assert [text.parse_markdown(c)["title"] for c in chunks] == ["Lemon Curd", "Lemon Drizzle Cake"]
