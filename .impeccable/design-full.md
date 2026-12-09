---
name: The Cookbook
description: One cook's recipes, served as a Windows 98 desktop.
colors:
  desk: "#008080"
  desk-ink: "#ffffff"
  face: "#c0c0c0"
  bevel-hi: "#ffffff"
  bevel-lite: "#dfdfdf"
  bevel-shade: "#808080"
  bevel-dark: "#0a0a0a"
  field: "#ffffff"
  ink: "#000000"
  ink-soft: "#2b2b2b"
  muted: "#4a4a4a"
  done: "#5c5c5c"
  title-navy: "#000080"
  title-blue: "#0f78c0"
  title-ink: "#ffffff"
  select: "#000080"
  select-ink: "#ffffff"
  tip: "#ffffe1"
  tip-ink: "#000000"
  link: "#0000ee"
  visited: "#551a8b"
  folder: "#f6d34a"
  accent: "#000080"
  error: "#8b0000"
  desk-night: "#0e5556"
  face-night: "#45464c"
  field-night: "#1c1d21"
  ink-night: "#eef0f4"
  tip-night: "#3d3514"
  link-night: "#9cc2ff"
  accent-night: "#7fb6ff"
typography:
  display:
    fontFamily: "Pixelify Sans, MS Sans Serif, Tahoma, system-ui, sans-serif"
    fontSize: "clamp(32px, 4.4vw, 52px)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Pixelify Sans, MS Sans Serif, Tahoma, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.1
  title:
    fontFamily: "Pixelify Sans, MS Sans Serif, Tahoma, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.1
  window-title:
    fontFamily: "Pixelify Sans, MS Sans Serif, Tahoma, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.02em"
  lede:
    fontFamily: "Atkinson Hyperlegible, Verdana, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 400
    lineHeight: 1.35
  body:
    fontFamily: "Atkinson Hyperlegible, Verdana, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Pixelify Sans, MS Sans Serif, Tahoma, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1
rounded:
  none: "0px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  window:
    backgroundColor: "{colors.face}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "3px"
  title-bar:
    backgroundColor: "{colors.title-navy}"
    textColor: "{colors.title-ink}"
    typography: "{typography.window-title}"
    height: "26px"
  button:
    backgroundColor: "{colors.face}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 14px"
    height: "30px"
  field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "6px 8px"
    height: "30px"
  note-pane:
    backgroundColor: "{colors.tip}"
    textColor: "{colors.tip-ink}"
    padding: "14px 16px"
  menu-item-hover:
    backgroundColor: "{colors.select}"
    textColor: "{colors.select-ink}"
  taskbar:
    backgroundColor: "{colors.face}"
    height: "44px"
---

# Design System: The Cookbook

## Overview

**Creative North Star: "The Kitchen Desktop"**

Every page is a window on a teal Windows 98 desktop. The front page and recipe pages open in one late-90s web browser window: flat toolbar buttons, a Search bar where the address would be, a navy throbber with the pixel cookbook, the page itself on white, and a status bar. The Start button is a red pixel cookbook, and the taskbar carries a BBC headline marquee, a theme toggle, the cook/chef user and a clock. The chrome is grey, bevelled and square; the reading text inside it is plain and large, because people cook from these pages at arm's length.

Two typefaces split the work: a pixel face for everything that is the computer (titles, menus, buttons, labels) and a hyperlegible sans for everything that is the recipe (intro, ingredients, method, tips). Night mode keeps the same three planes as the day (teal desk, grey window chrome, the page), each a clear step apart, with navy title bars.

**Key Characteristics:**
- Teal desk, grey bevelled windows, navy-to-blue title bars.
- One browser window per public page, so search is always in the same place.
- Four-colour two-pixel bevels for every raised, sunken and pressed surface.
- No rounded corners anywhere except radio buttons.
- Pixel-art icons drawn as text grids and rendered as crisp inline SVG.
- Pixel type for chrome, Atkinson Hyperlegible for recipe text.

## Colors

A strict Windows 98 system palette: teal, silver grey, navy, with tooltip yellow and folder yellow as the only warm notes.

### Primary
- **Title Navy** (title-navy) fading to **Title Blue** (title-blue): every window title bar, left to right; the Start menu banner runs the same gradient bottom to top.
- **Selection Navy** (select): hover and focus fill for menu items, search suggestions and the current cook-mode step, always with white text. The throbber box is navy too.

### Secondary
- **Folder Yellow** (folder): the folder icons, the "Cookbook" word in the Start banner, the highlight behind scaled quantities, and the `mark` on matched search words.
- **Tooltip Yellow** (tip): note panes (recipe tips), the no-results note and flash messages, edged with a 1px dark line.

### Neutral
- **Desktop Teal** (desk): the page background around the windows.
- **Button Face** (face): windows, buttons, tabs, taskbar.
- **Bevel greys** (bevel-hi, bevel-lite, bevel-shade, bevel-dark): only ever used inside the bevel shadows.
- **Field White** (field): inputs, sunken panes, lists, and the browser's page area.
- **Ink / Muted / Done**: text, secondary text, and struck-through ticked items.
- Course dots use fixed swatches: ochre #e0a526, coral #e0603a, olive #6f9a3a, pink #e07aa0, mauve #9a6ac0, blue #3a7ad0, slate #7a8290.

Night values swap the same token names (desk, face, field, ink, tip, link, accent and the bevel greys). The desk stays a real teal (#0e5556), not near-black, so windows read as windows against it; the face (#45464c) sits a step above the page field (#1c1d21); the bevel highlight (#8b8d97) is bright enough that raised and sunken still show. Title bars brighten slightly (#0b2a8f to #2b8ad8) and inactive ones go mid-grey. Tooltip panes are dark amber with their own amber edge (`tip-edge`), since a black edge vanishes at night. The site follows the device's light or dark setting, and switches live when it changes; the Light or dark toggle overrides it for the current visit only.

**The System Palette Rule.** New colour enters only as a Win98 role (face, field, selection, tooltip, folder). No brand gradients, no tinted cards.

## Typography

**Chrome Font:** Pixelify Sans (falling back to MS Sans Serif, Tahoma)
**Reading Font:** Atkinson Hyperlegible (falling back to Verdana)

**Character:** The pixel face makes the computer feel like 1998; the reading face keeps a recipe legible on a phone propped by the hob. Font smoothing is turned off for the pixel look.

### Hierarchy
- **Display** (700, clamp 32-52px, 1.02): the recipe title, and The Cookbook heading on the front page (clamp 34-52px).
- **Headline** (700, 26-28px): dialog headings and document titles.
- **Title** (700, 20px): section heads such as Ingredients and Method.
- **Window title** (700, 15px, +0.02em): title bars only, truncated with an ellipsis.
- **Lede** (400, 20px, 1.4): the front-page line under the heading.
- **Result title** (700, 21px pixel): each recipe in a results list, as a blue underlined link. Facts under it are 15px pixel in muted; the blurb is 17px Atkinson.
- **Body** (400, 18px, 1.55, max 62ch): intro, ingredients, method. Tips 17px; documents 17px/1.6 at 72ch.
- **Label** (400, 15px): buttons, tabs, menus, status bars, form labels. Base chrome text is 16px/1.4.

**The Two Voices Rule.** Pixel type for anything you click or that names a window; Atkinson for anything you read while cooking. Never set ingredient or method text in the pixel face.

## Layout

The desktop is a centred column (max 1240px; 920px mid, 560px for dialogs). Public pages hold a single browser window, max 1480px, that fills the screen height above the taskbar so the status bar sits at the bottom on tall and portrait monitors. From 1800px wide the desktop icons show down the left beside it. The taskbar is fixed at the bottom (44px, 48px on phones) and the body pads for it.

The front page is one column: heading and lede, a count line, then results (112px thumbnail, then title, facts, blurb and the matched ingredient). The page area is a size container: from 1100px wide the results go to two columns and the page pads 48px; from 1300px the recipe card splits 4:7. The recipe page splits 7:5 (text, photo) on top and 5:7 (ingredients, method) below, with More photos and More of the course as sections at the end. Cook mode hides the photo, intro, tips, those sections and the ticker, and raises ingredient and step text to 22px.

Across devices:
- **Phones (up to 640px):** one column everywhere. Menus open as full-width panels under the menu bar, and floating windows become sheets.
- **Tablets:** ingredients and method stay side by side until the page area is narrower than 640px, so a tablet propped up in the kitchen shows both.
- **Short screens (a phone on its side, under 560px tall):** the snake board is sized by height so all of it shows. On touch screens the steering pad sits beside the board.
- **Touch screens (coarse pointer):** the same controls, sized for fingers at about 40px and up. Title-bar buttons are 30x26 in a 32px bar, the servings control is one row of 44px buttons, menu items 44px tall, and buttons, chips, the search field, tray buttons and headline rows grow to match.
- **Notched phones:** the taskbar clears the home indicator and rounded corners (`viewport-fit=cover` with safe-area insets).

Breakpoints: at 1000px the recipe goes to one column, photo after the facts and no taller than 340px. At 760px the desktop's windows stop floating and stack in the page. At 640px the throbber sits beside the toolbar only and the Search bar and bookmarks take the full width (the Search label becomes the icon), Forward and Reload leave the toolbar (they stay in the Go and View menus), toolbar buttons shrink to 50px, thumbnails to 84px, the task button, clock and ticker leave the taskbar, and the serving spinner arrows grow to 36x24px.

Print drops the taskbar, the title bar, menu bar and browser chrome, photos and all bevels, leaving black text on white.

## Elevation & Depth

Depth is bevels, not shadows. Every surface is raised, sunken or pressed using four inset 1px lines: light on the top-left, dark on the bottom-right (reversed for sunken). Windows and the Start menu add one soft drop shadow so they sit above the desk.

### Shadow Vocabulary
- **Raised** (`inset -1px -1px dark, inset 1px 1px hi, inset -2px -2px shade, inset 2px 2px lite`): windows, buttons, title-bar buttons, table headers, step numbers.
- **Sunken** (`inset -1px -1px hi, inset 1px 1px shade, inset -2px -2px lite, inset 2px 2px dark`): fields, panes, photo frames, the browser page area and the throbber box.
- **Pressed** (`inset -1px -1px hi, inset 1px 1px dark, inset -2px -2px lite, inset 2px 2px shade`): active buttons, status-bar cells, the tray, done step numbers.
- **Window drop** (`--drop`: `3px 4px 10px rgba(0,0,0,0.28)` by day, `3px 4px 14px rgba(0,0,0,0.55)` at night): windows, the Start menu and open menus.
- **Etched** (shade and hi 1px lines): group boxes, separators, toolbar rule, toolbar grips.
- **Flat toolbar** (1px hi/shade): browser toolbar buttons are flat until hover, rise with a thin 1px bevel, and press with the reverse.

**The Four-Line Bevel Rule.** A surface is raised, sunken or pressed, and says so with the four-colour bevel. Toggled-on buttons add the 2px grey-and-white checker fill.

## Shapes

Everything is square (0px). The only curves are radio buttons. Icons are pixel grids with `shape-rendering: crispEdges` and `image-rendering: pixelated`, drawn in a fixed 16-colour palette with a black outline; the title-bar glyphs draw their outline in currentColor so they follow the theme.

## Components

### Windows
Built from one macro: a title bar (16px icon, title, minimise, maximise, close) and a body padded 12px. Minimise collapses the body; maximise spans the full grid. Close is a link back when there is somewhere to go, otherwise a greyed button. Dialogs are narrow windows with a 40px icon beside the message and OK/Cancel at the bottom right.

### Browser
The `browser` macro in `_win.html` wraps the front page and recipe pages. Its title bar has restore down and close. Close goes to the desktop. Docked (the default) the browser fills the column and the page scrolls; restore down, or drag the size grip in the status bar, and it floats like any other window with its page scrolling inside it, leaving the desktop icons showing down the left.
- **Menu bar:** File (Save as Markdown on recipes, Export cookbook for Obsidian, Print, Close), View (Reload, Light or dark, Cook mode), Go (Back, Forward, Home, Surprise me), Bookmarks (all recipes and each course) and Help (Terms & credits, Take a break). Win98 menus: `details` elements, one open at a time, hover moves between open menus, Escape closes. The open title presses in; the list is raised with the window drop and navy hover rows, 16px icons.
- **Toolbar:** Back, Forward, Reload, Home, Surprise, then the page's own buttons after an etched separator (Cook mode, Print, Save .md, Edit). Forward greys out when there is nothing to go forward to. 24px icons over 14px pixel labels, flat until hover. Back goes back when you came from this site, otherwise home; on the front page with nowhere to go back to, it greys out like a browser's. On phones, recipe pages drop Surprise from the toolbar (it's in the Start menu) so Edit still fits.
- **Search bar:** where the address would be. `Search:` label, a 34px field in Atkinson 17px, and Go. On the front page it filters the results as you type and keeps `?q=` in the URL; if a course is picked and nothing matches, the note offers "Search every course"; on other pages a dropdown lists up to eight matching recipes, and Enter opens the full results.
- **Bookmarks bar:** under the Search bar, behind a grip: All (folder icon) and each course with its colour dot, as small flat buttons. The current course is bold, pressed and checker-filled. Links keep the search words.
- **Throbber:** a 64px navy box with the pixel cookbook. It flips between closed and open (0.3s, two frames) while a search runs, off under reduced motion. It links home.
- **Status bar:** a message cell ("Document: Done"; the address of a hovered link; "Contacting host..." while a page loads), a segmented navy progress meter that fills while loading, then the count on the front page or the recipe number and credit or source on recipe pages.

### Floating windows
The games and recipes opened in a window of their own float over any page (`_apps.html`, `windows.js`). Drag by the title bar, resize from the grip in the bottom-right corner, double-click the title bar to maximise, minimise to the taskbar. The window in front has the navy title bar; the others go grey. Each open window gets a taskbar button (pressed when it's in front; click to minimise or restore). Windows come back where they were on the next page (sessionStorage), and the sweeper board carries on. A recipe opens in a window from the small new-window button after each result title, File > Open in new window, or shift-click on any recipe link; the window frames the page at `/r/<slug>?embed=1`. Under 760px wide or 560px tall, windows become sheets over the page and recipes open normally.

### Desktop and games
Closing the browser goes to `/desktop`: the teal desk with 48px icons down the left, named like files (The Cookbook, chilli_sweeper.exe, noodle_snake.exe, food_news.exe, Cookbook for Obsidian.zip, terms.html) with white labels that select navy, and a tooltip-yellow balloon in the bottom right saying the cookbook is closed. The games open as floating windows (see above), from the desktop, the Start menu or any page, and their contents scale with the window.
- **Chilli Sweeper:** a sunken grid of 24px raised tiles (9x9 with 10 chillies, or 16x16 with 40). Opened tiles go flat on the field colour with numbers in the classic blues, greens and reds; flags and chillies are the pixel icons; the chilli you hit turns red. Sunken counters for chillies left and seconds. The first tile is always safe. Right-click or hold to flag; arrows and F work from the keyboard.
- **Noodle Snake:** a fresh game counts down 3, 2, 1 in a raised box; food grows in over two ticks, a bite leaves crumbs and a bulge travels down the noodle, and a crash dims the noodle twice with a red mark where it hit. Nothing flashes or strobes. A pixelated 320x240 canvas that fills the window's width: the board is a fixed dark pan (#1c2126, faint dot grid) in both themes, the noodle one continuous strand of solid yellow (#f2c14e) with a light highlight, and 4x4-pixel food (tomato, egg, carrot, mushroom). Arrow keys or WASD, Space to pause, swipe, or the on-screen pad on touch screens. The best score is kept in the browser.
- **Food News:** a two-pane reader for the BBC food headlines (up to 20, refreshed every half hour): a listbox of headlines with dates on the left, navy when selected; the chosen story's headline, date and summary on the right, with a button out to the BBC. Arrow keys move through it and Enter opens a story. It stacks when the window is narrow. It opens from its desktop icon, the Start menu, or the newspaper button at the head of the taskbar ticker.

### Buttons
- **Shape:** square, min 30px tall, min 84px wide, raised.
- **Default:** the dialog's main action carries an extra 1px dark ring.
- **Active / toggled:** pressed bevel; toggled adds the checker fill.
- **Focus:** 1px dotted ink outline inset 5px.

### Inputs / Fields
- **Style:** white sunken field, 30px min height, no border or radius.
- **Focus:** dotted outline inset inside the field.
- **Checkboxes and radios:** 18px sunken boxes with a drawn check or dot.
- **Group boxes:** etched border with a legend sitting on the face colour.

### Navigation
- **Start menu:** unrolls upward from the Start button (0.26s clip reveal), with a vertical navy banner, Find a recipe (which jumps to the Search bar), All recipes, course entries, Surprise me, Terms & credits and Switch to chef. Items are 17px pixel type with 28px icons and navy hover. `/` also jumps to the Search bar from anywhere.
- **Taskbar:** Start, task buttons (the page, then each open window; the one in front is pressed), the headline marquee (80s crawl, paused only while a headline link is hovered or focused), and the tray.
- **Courses:** live in the browser's bookmarks bar and Bookmarks menu (see Browser). They work as links without JavaScript.
- **Results:** one row per recipe, divided by a 1px lite rule. The thumbnail is the cover, or a folder icon on the face grey. When a search word is only in the ingredients, the row adds "Uses ..." with the word marked in folder yellow.

### Recipe parts
- **Checklist:** each ingredient is a full-width 18px label with a Win98 checkbox; ticked items strike through in the done grey.
- **Steps:** a raised numbered square beside each step; tapping marks it done (pressed number, struck text). In cook mode the current step fills navy.
- **Note pane:** tooltip-yellow box with a 1px dark edge and a 32px bulb icon.
- **Serving spinner:** sunken output with stacked raised up/down arrows; scaled quantities get a folder-yellow highlight.

## Do's and Don'ts

### Do:
- **Do** put every new page inside a window from the window macro, on the teal desk; public pages that list or show recipes use the browser macro.
- **Do** use the raised, sunken and pressed bevels for every surface state.
- **Do** draw new icons as text grids in app/icons.py with the existing palette.
- **Do** keep recipe text in Atkinson Hyperlegible at 17px or larger.
- **Do** keep motion to the Win98 set: the window zoom (a navy title bar flying from an icon or taskbar button to the window in 240ms, then the body rolling down out of it in 180ms; closing rolls it up in 120ms and the bar flies back to its icon or shrinks away in 160ms; minimising rolls up, then the bar flies to the taskbar in 200ms), menus sliding out of what opened them (Start 220ms up, browser menus 160ms down, closing instantly), a new page crossfading into the browser (old page out in 120ms, new in over 160ms, as a view transition; the chrome, taskbar and open windows stay still, and pages are prefetched on hover so the swap is near-instant), the ticker crawl (which keeps its place from page to page), the throbber and the status meter. Under reduced motion the zoom, roll and slides go: windows fade in over 120ms and out over 90ms, and a page change is a 120ms fade.
- **Do** keep new games food-themed and our own, drawn with the pixel icons and bevels.

### Don't:
- **Don't** round corners (radios aside) or add soft shadows beyond the window drop; depth is the bevel.
- **Don't** use an icon font or emoji for icons.
- **Don't** set long reading text in the pixel face.
- **Don't** add colours outside the Win98 roles.
- **Don't** add window buttons, paths or panes that look clickable but do nothing useful.
