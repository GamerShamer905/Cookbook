# The Cookbook

A small recipe website for a home server. Each recipe gets a book-cover card on the front page and a textbook-style page with:

- ingredients you can tick off;
- a servings scaler;
- method steps you tap when they're done;
- a cook mode that keeps the screen awake;
- a clean printout.

It runs on Flask with SQLite. Everything it stores (the database and the photos) lives in one Docker volume.

## Run it on the server

GitHub Actions builds the image on every push to `main`, for `amd64` and `arm64`, and publishes it as `ghcr.io/gamershamer905/cookbook:latest`. The package is private, so the server needs a GHCR login: a GitHub token with `read:packages`.

### With Portainer

1. Make the settings file on any computer with a copy of this repo: run `scripts/make-env.sh`. It writes `.env` with random secrets and prints the admin password.
2. In Portainer, go to **Stacks**, then **Add stack**. Choose **Repository**, with URL `https://github.com/GamerShamer905/Cookbook` and compose path `compose.yaml`. You can also choose **Web editor** and paste `compose.yaml` in.
3. Under **Environment variables**, click **Load variables from .env file** and pick that `.env`.
4. Deploy. The site is at `http://<server>:8080`. To use another port, change `PORT` in the stack's variables and redeploy.

To update by hand, open the stack, click **Pull and redeploy** and turn on **Re-pull image**. If the stack comes from the repository, turn on **GitOps updates** with **Re-pull image**. Portainer then redeploys by itself after every push.

The data lives in the `cookbook_cookbook-data` volume, so redeploying never loses recipes. Keep `SECRET_KEY` the same between deploys, or everyone gets signed out.

### With plain Docker Compose

```sh
git clone https://github.com/GamerShamer905/Cookbook.git && cd Cookbook
scripts/make-env.sh
docker login ghcr.io          # once, with a token that has read:packages
docker compose up -d
```

To update: `docker compose pull && docker compose up -d`. To build the image on the server instead of pulling it: `docker build -t ghcr.io/gamershamer905/cookbook:latest . && docker compose up -d`.

### Putting it on the internet

The site is public by default: anyone who can reach it can read the recipes. Only `/admin` and the API need a password or token.

To reach it from outside your home, put it behind something that adds HTTPS, for example:

- a Cloudflare Tunnel, which needs no port forwarding;
- Caddy or nginx, with ports 80 and 443 forwarded to the server.

Nothing else to set: by default the app trusts the proxy in front of it for the visitor's address and HTTPS (`TRUST_PROXY=1`), and marks the login cookie secure whenever the visit is HTTPS (`COOKIE_SECURE=auto`).

To hide the site while you work on it, sign in to `/admin` and flip the **site: public / private** switch. While it's private, only you (signed in) can see it; everyone else gets a "Not open yet" page.

To share it with a code instead, set `SITE_PASSWORD`. Every page, photo included, will then ask for that code.

The ticker at the top shows headlines from the BBC page in `NEWS_URL` (by default, the BBC's food topic), refreshed every 30 minutes. Set `NEWS_URL` to empty to turn it off.

## Adding recipes

There are three ways:

1. **On the site.** Open `/admin` (the "chef's door" link in the footer) and sign in with `ADMIN_PASSWORD`. Fill in the form, or paste a whole recipe as Markdown. Photos can be added, removed or made the cover there.
2. **From a computer.** Use `scripts/import_recipe.py`, which needs only Python. Put this in `.import.env` next to `compose.yaml`:
   ```
   COOKBOOK_URL=http://homeserver:8080
   COOKBOOK_TOKEN=<API_TOKEN from the server's .env>
   ```
   then run:
   ```sh
   scripts/import_recipe.py "Lemon Drizzle.md" lemon-1.jpg lemon-2.jpg
   scripts/import_recipe.py --list
   scripts/import_recipe.py --delete lemon-drizzle
   ```
   The first photo becomes the cover. Sending a recipe with a title that already exists updates that recipe.
3. **Through the API** (`app/api.py`). Send `POST /api/recipes` with `Authorization: Bearer <API_TOKEN>`.

### The recipe format

```markdown
---
title: Lemon Drizzle Cake
course: Baking        # Breakfast, Mains, Sides, Desserts, Baking or Drinks
cuisine: British
serves: 8
prep: 15 min
cook: 45 min
difficulty: easy
source: https://example.com/lemon-drizzle
credit: Adapted from Nigella Lawson's lemon drizzle   # who it came from; optional
---

A line or two about it. This becomes the intro.

## Ingredients
- 225g softened butter
- 1 1/2 cups caster sugar
### For the drizzle
- ½ lemon, juiced

## Method
1. Heat the oven to 180°C.
2. Beat the butter and sugar. Serve with [[Lemon Curd]].

## Tips
Keeps for a week in a tin.
```

How the format works:

- A quantity at the start of an ingredient (`200g`, `1 1/2`, `½`, `2-3`) changes when someone uses the servings scaler.
- A `### Heading` inside Ingredients or Method becomes a subheading.
- `[[Other Recipe]]` links to that recipe by its title.
- Text can use `**bold**`, `*italic*` and `[link](https://...)`.

Photos are resized (2000px and 800px) and re-saved as JPEG. That strips their metadata, so a phone's GPS location never ends up on the site.

## Other users

The chef is the owner: you log on to `/admin` with the user name `chef` and `ADMIN_PASSWORD`. Nobody else can change or remove that account.

To let other people in, open **Users** in `/admin` and add each one with a user name, an email and a level:

- **Access:** they can log on and see the site, even while it's private, but can't change anything.
- **Recipe adding:** they can also add recipes, and edit or delete the ones they added.
- **Administrator:** they can also edit every recipe, approve recipes, run comments and manage the other users. Only the chef can make the site public or private.

Adding someone gives you a one-time link. Send it to them yourself: the site sends no email. They open it, pick their own password (10 characters or more), and from then on they log on with their user name or email. The link works for 7 days. If they lose their password, or the link runs out, open their **Properties...** and make a new link. Properties is also where you change their level, switch them off or remove them. Any change takes effect on their next click.

A recipe added or changed by anyone but the chef waits for approval and stays off the public site until then. It shows under **Waiting for approval** in `/admin`, where an administrator or the chef can approve it. Administrators can't approve their own recipes, so those wait for the chef. To let someone's recipes go on the site at once, tick **Their recipes go on the site at once, without approval** for them.

Recipes sent with the import script or the API are the chef's, so they go on the site at once.

## Backups

All the data is in the `cookbook-data` volume. To copy it out:

```sh
docker run --rm -v cookbook_cookbook-data:/data -v "$PWD":/backup alpine tar czf /backup/cookbook-backup.tgz -C /data .
```

To get one recipe as Markdown, open it and use **Save .md** (or File > Save as Markdown); it downloads from `/r/<slug>.md` with the photos linked from the site. File > Export cookbook for Obsidian (`/export/obsidian.zip`) downloads every recipe as an Obsidian vault: an index note, one note per recipe with working `[[links]]` between them, and the photos in a `Photos` folder.

## Developing

```sh
uv venv --python 3.13 .venv && uv pip install -r requirements.txt pytest
.venv/bin/pytest -q
COOKBOOK_DATA=./data ADMIN_PASSWORD=pw API_TOKEN=tok .venv/bin/flask --app app run --debug
```

| Path | What it is |
| --- | --- |
| `app/views.py` | The public pages |
| `app/admin.py` | `/admin` |
| `app/api.py` | The import API |
| `app/db.py` | SQLite |
| `app/text.py` | The recipe format, quantities and inline formatting |
| `app/media.py` | Photos |
| `app/security.py` | The lock, the login, CSRF and security headers |
| `app/templates/` | The pages |
| `app/static/` | CSS, JS and the self-hosted fonts |

The fonts are Pixelify Sans and Atkinson Hyperlegible, both under the SIL Open Font License. The look is a nod to Windows 98: a teal desktop, grey bevelled windows and a Start menu with a pixel cookbook for search. The pixel icons are drawn in `app/icons.py`.
