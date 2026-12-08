---
version: 1
slug: "app-templates-base-html"
primary_target: "app/templates/base.html"
related_targets: ["app/static/css/site.css","app/templates/index.html","app/templates/recipe.html","app/templates/desktop.html","app/templates/_win.html"]
---

# The Cookbook: whole site (front page, recipe pages, dialogs, admin)

Mode: Operate (front page browsing and the admin) and Read (recipe pages, used mid-cook). Code-led build.
Audience and job: home cooks, friends and family, on a laptop or a phone propped up in the kitchen. Find a recipe, get to the ingredients, cook it from the page. The owner adds recipes in /admin.
Constraints: Flask + Jinja + plain CSS/JS, self-hosted fonts, same-origin CSP, light and dark mode, print styles, cook mode, servings scaler, tickable ingredients, tap-to-finish steps, BBC headline ticker with article links, private mode.

## Direction contract

THESIS: The cookbook is a Windows 98 desktop. Every page is a window on a teal desktop, the Start button is a pixel cookbook, and recipes are folders. It refuses the category default of a recipe-blog card grid with a hero photo.

OWN-WORLD: Teal #008080 desktop, #c0c0c0 face with two-pixel bevels (white and #dfdfdf highlights, #808080 and #0a0a0a shadows), navy-to-#1084d0 title bars with white bold pixel titles and drawn min/max/close buttons, white sunken fields, Win98 checkboxes, group boxes with legends, #ffffe1 tooltip-yellow note panes, yellow pixel folders, navy selection. Pixelify Sans for chrome; Atkinson Hyperlegible for recipe text. Night mode: dark teal desk, charcoal faces, same title bars.

STORY: A visitor lands in a late-90s browser window on the teal desktop: The Cookbook heading, "Recipes I love, and want to share with you.", the courses as links and every recipe as a search result. They type in the Search bar (where the address would be) and the list narrows as they type, then they open a recipe and cook from it. Back returns them to their results. File saves a recipe as Markdown or the whole cookbook as an Obsidian vault. Closing the browser leaves the desktop, where Chilli Sweeper and Noodle Snake open as windows. Clicking the "cook" user in the tray switches user to "chef" (admin sign-in).

FIRST VIEWPORT: One browser window, full height. Title bar (close goes to the desktop); a menu bar (File, View, Go, Bookmarks, Help); a flat toolbar (Back, Forward, Reload, Home, Surprise, plus Cook mode, Print, Save .md, Edit on recipes); the Search bar with Go; the bookmarks bar of courses; a navy throbber with the pixel cookbook; then the white page: heading, lede, course links, count line and results (thumbnail, title link, facts, blurb, matched ingredient). Status bar under it with a message cell and a progress meter. Taskbar fixed at the bottom: pixel-cookbook Start button, task button, headline marquee, tray with theme toggle, the cook/chef user and a clock. Primary action: the Search bar. 2026-12-08 redesign: simplified after the user found the multi-window desktop unintuitive and asked for Netscape-style search; the welcome, news.txt, explorer and recently-added windows, desktop icons, C:\ paths and the Start menu Find box were removed. Then windows: the games and extra recipe windows float over any page, resize from a grip, minimise to taskbar buttons and come back on the next page; the browser restores down to float beside them. Motion: the Win98 window zoom, sliding menus, and pages painting into the browser in bands. Earlier the same day: the browser got a menu bar, bookmarks bar, Forward, Reload and a status meter; closing it shows a desktop with two food-themed games; the window fills tall screens, goes two-column on wide ones, and shows the desktop icons beside it from 1800px.

FORM: Windows 98 desktop, pinned by the user. seed: none (pinned) "retro desktop" then "heavily inspired by windows 98 please", Start menu "from the bottom left like the windows logo on windows 98 but its a pixel art cookbook", admin "by clicking on the user which is default named cook, and switching to chef". Browser pinned 2026-12-08: "redesign the page with simplicity in mind along with searching the website in an netscape esque interface". Desktop pinned 2026-12-08: "close the cookbook window and it just shows a windows 98 esque home screen with minesweeper and snake but like old style" (built as our own Chilli Sweeper and Noodle Snake).

Signature interaction: type in the Search bar (where a browser's address would be); the results narrow as you type, a matched ingredient is marked in folder yellow, and the cookbook throbber flips open while it searches. On other pages a dropdown suggests matching recipes and Enter opens the full results.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
