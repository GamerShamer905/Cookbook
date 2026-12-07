---
version: 1
slug: "app-templates-base-html"
primary_target: "app/templates/base.html"
related_targets: ["app/static/css/site.css","app/templates/index.html","app/templates/recipe.html"]
---

# The Cookbook: whole site (front page, recipe pages, dialogs, admin)

Mode: Operate (front page browsing and the admin) and Read (recipe pages, used mid-cook). Code-led build.
Audience and job: home cooks, friends and family, on a laptop or a phone propped up in the kitchen. Find a recipe, get to the ingredients, cook it from the page. The owner adds recipes in /admin.
Constraints: Flask + Jinja + plain CSS/JS, self-hosted fonts, same-origin CSP, light and dark mode, print styles, cook mode, servings scaler, tickable ingredients, tap-to-finish steps, BBC headline ticker with article links, private mode.

## Direction contract

THESIS: The cookbook is a Windows 98 desktop. Every page is a window on a teal desktop, the Start button is a pixel cookbook, and recipes are folders. It refuses the category default of a recipe-blog card grid with a hero photo.

OWN-WORLD: Teal #008080 desktop, #c0c0c0 face with two-pixel bevels (white and #dfdfdf highlights, #808080 and #0a0a0a shadows), navy-to-#1084d0 title bars with white bold pixel titles and drawn min/max/close buttons, white sunken fields, Win98 checkboxes, group boxes with legends, #ffffe1 tooltip-yellow note panes, yellow pixel folders, navy selection. Pixelify Sans for chrome; Atkinson Hyperlegible for recipe text. Night mode: dark teal desk, charcoal faces, same title bars.

STORY: A visitor lands on a desktop, sees the welcome window ("Recipes I love, and want to share with you."), opens the Recipes explorer or the Start menu to search, opens a folder, and cooks from a maximised recipe window. Clicking the "cook" user in the tray switches user to "chef" (admin sign-in).

FIRST VIEWPORT: Desktop. Top left a Welcome window with The Cookbook title and intro; beside it a news.txt Notepad window with linked BBC headlines; below, the Recipes explorer (address bar C:\Cookbook\Recipes, course filter buttons, large folder icons, status bar with object count). Taskbar fixed at the bottom: pixel-cookbook Start button, task button for the current page, scrolling headline marquee, tray with theme toggle, the cook/chef user and a clock. Primary action: Start menu search and opening a folder.

FORM: Windows 98 desktop, pinned by the user. seed: none (pinned) "retro desktop" then "heavily inspired by windows 98 please", Start menu "from the bottom left like the windows logo on windows 98 but its a pixel art cookbook", admin "by clicking on the user which is default named cook, and switching to chef".

Signature interaction: the Start menu unrolls upward from the Start button (clip reveal), with a vertical navy banner, a Find box that filters every recipe live, course entries, Surprise me, Terms & credits, and Log Off cook / Switch to chef.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
