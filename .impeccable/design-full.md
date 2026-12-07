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
  title-blue: "#1084d0"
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
  desk-night: "#0d2a2c"
  face-night: "#3a3b42"
  field-night: "#1c1d22"
  ink-night: "#eceef3"
  tip-night: "#3b3820"
  link-night: "#8fb8ff"
  accent-night: "#6fb0ff"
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

Every page is a window on a teal Windows 98 desktop. Recipes are yellow folders, the Start button is a red pixel cookbook, and the taskbar carries a BBC headline marquee, a theme toggle, the cook/chef user and a clock. The chrome is grey, bevelled and square; the reading text inside it is plain and large, because people cook from these pages at arm's length.

Two typefaces split the work: a pixel face for everything that is the computer (titles, menus, buttons, labels) and a hyperlegible sans for everything that is the recipe (intro, ingredients, method, tips). Night mode keeps the same windows and navy title bars on a dark teal desk with charcoal faces.

**Key Characteristics:**
- Teal desk, grey bevelled windows, navy-to-blue title bars with min/max/close.
- Four-colour two-pixel bevels for every raised, sunken and pressed surface.
- No rounded corners anywhere except radio buttons.
- Pixel-art icons drawn as text grids and rendered as crisp inline SVG.
- Pixel type for chrome, Atkinson Hyperlegible for recipe text.

## Colors

A strict Windows 98 system palette: teal, silver grey, navy, with tooltip yellow and folder yellow as the only warm notes.

### Primary
- **Title Navy** (title-navy) fading to **Title Blue** (title-blue): every window title bar, left to right; the Start menu banner runs the same gradient bottom to top.
- **Selection Navy** (select): hover and focus fill for icons, menu items, find results and the current cook-mode step, always with white text.

### Secondary
- **Folder Yellow** (folder): the folder icons, the "Cookbook" word in the Start banner, and the highlight behind scaled quantities.
- **Tooltip Yellow** (tip): note panes (recipe tips) and flash messages, edged with a 1px dark line.

### Neutral
- **Desktop Teal** (desk): the page background. Desktop icon labels sit on it in white.
- **Button Face** (face): windows, buttons, tabs, taskbar.
- **Bevel greys** (bevel-hi, bevel-lite, bevel-shade, bevel-dark): only ever used inside the bevel shadows.
- **Field White** (field): inputs, sunken panes, explorer views, lists.
- **Ink / Muted / Done**: text, secondary text, and struck-through ticked items.
- Course dots use fixed swatches: ochre #e0a526, coral #e0603a, olive #6f9a3a, pink #e07aa0, mauve #9a6ac0, blue #3a7ad0, slate #7a8290.

Night values swap the same token names (desk, face, field, ink, tip, link, accent and the bevel greys); title bars and selection stay navy.

**The System Palette Rule.** New colour enters only as a Win98 role (face, field, selection, tooltip, folder). No brand gradients, no tinted cards.

## Typography

**Chrome Font:** Pixelify Sans (falling back to MS Sans Serif, Tahoma)
**Reading Font:** Atkinson Hyperlegible (falling back to Verdana)

**Character:** The pixel face makes the computer feel like 1998; the reading face keeps a recipe legible on a phone propped by the hob. Font smoothing is turned off for the pixel look.

### Hierarchy
- **Display** (700, clamp 32-52px, 1.02): the recipe title. The Welcome heading uses the same role at clamp 30-44px.
- **Headline** (700, 26-28px): dialog headings and document titles.
- **Title** (700, 20px): section heads such as Ingredients and Method.
- **Window title** (700, 15px, +0.02em): title bars only, truncated with an ellipsis.
- **Lede** (400, 21px, 1.35): the welcome line.
- **Body** (400, 18px, 1.55, max 62ch): intro, ingredients, method. Tips 17px; documents 17px/1.6 at 72ch.
- **Label** (400, 15px): buttons, tabs, menus, status bars, form labels. Base chrome text is 16px/1.4.

**The Two Voices Rule.** Pixel type for anything you click or that names a window; Atkinson for anything you read while cooking. Never set ingredient or method text in the pixel face.

## Layout

The desktop is a centred column (max 1240px; 920px mid, 560px for dialogs) on a 13-column grid: a 92px column of desktop icons plus 12 columns for windows (Welcome spans 7, news.txt 5, explorers 12). Gaps are 20px. The taskbar is fixed at the bottom (44px, 48px on phones) and the body pads for it.

The recipe window splits 7:5 (text, photo) on top and 5:7 (ingredients, method) below. Cook mode hides the photo, intro, tips, gallery and ticker, and raises ingredient and step text to 22px.

Breakpoints: at 1000px desktop icons hide and every window goes full width, photo first. At 640px the welcome stacks, explorers show three icons per row, the task button, clock and ticker leave the taskbar, and the serving spinner arrows grow to 36x24px.

Print drops the taskbar, toolbars, photos and all bevels, leaving black text on white.

## Elevation & Depth

Depth is bevels, not shadows. Every surface is raised, sunken or pressed using four inset 1px lines: light on the top-left, dark on the bottom-right (reversed for sunken). Windows and the Start menu add one soft drop shadow so they sit above the desk.

### Shadow Vocabulary
- **Raised** (`inset -1px -1px dark, inset 1px 1px hi, inset -2px -2px shade, inset 2px 2px lite`): windows, buttons, title-bar buttons, table headers, step numbers.
- **Sunken** (`inset -1px -1px hi, inset 1px 1px shade, inset -2px -2px lite, inset 2px 2px dark`): fields, panes, photo frames, find results.
- **Pressed** (`inset -1px -1px hi, inset 1px 1px dark, inset -2px -2px lite, inset 2px 2px shade`): active buttons, status-bar cells, the tray, done step numbers.
- **Window drop** (`3px 4px 10px rgba(0,0,0,0.28)`): windows only; the Start menu uses 0.35.
- **Etched** (shade and hi 1px lines): group boxes, separators, toolbar rule.

**The Four-Line Bevel Rule.** A surface is raised, sunken or pressed, and says so with the four-colour bevel. Toggled-on buttons add the 2px grey-and-white checker fill.

## Shapes

Everything is square (0px). The only curves are radio buttons. Icons are pixel grids with `shape-rendering: crispEdges` and `image-rendering: pixelated`, drawn in a fixed 16-colour palette with a black outline; the title-bar glyphs draw their outline in currentColor so they follow the theme.

## Components

### Windows
Built from one macro: a title bar (16px icon, title, minimise, maximise, close) and a body padded 12px. Minimise collapses the body; maximise spans the full grid. Close is a link back when there is somewhere to go, otherwise a greyed button. Dialogs are narrow windows with a 40px icon beside the message and OK/Cancel at the bottom right.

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
- **Start menu:** unrolls upward from the Start button (0.26s clip reveal), with a vertical navy banner, a live Find box, course entries, Surprise me, Terms & credits and Switch to chef. Items are 17px pixel type with 28px icons and navy hover.
- **Taskbar:** Start, a pressed task button for the current page, the headline marquee (80s crawl, paused on hover), and the tray.
- **Explorer:** address bar with a C:\ path, course tabs, large folder icons with navy-highlighted labels, and a status bar with the count.

### Recipe parts
- **Checklist:** each ingredient is a full-width 18px label with a Win98 checkbox; ticked items strike through in the done grey.
- **Steps:** a raised numbered square beside each step; tapping marks it done (pressed number, struck text). In cook mode the current step fills navy.
- **Note pane:** tooltip-yellow box with a 1px dark edge and a 32px bulb icon.
- **Serving spinner:** sunken output with stacked raised up/down arrows; scaled quantities get a folder-yellow highlight.

## Do's and Don'ts

### Do:
- **Do** put every new page inside a window from the window macro, on the teal desk.
- **Do** use the raised, sunken and pressed bevels for every surface state.
- **Do** draw new icons as text grids in app/icons.py with the existing palette.
- **Do** keep recipe text in Atkinson Hyperlegible at 17px or larger.
- **Do** keep motion to the Start menu unroll and the ticker crawl, both off under reduced motion.

### Don't:
- **Don't** round corners (radios aside) or add soft shadows beyond the window drop; depth is the bevel.
- **Don't** use an icon font or emoji for icons.
- **Don't** set long reading text in the pixel face.
- **Don't** add colours outside the Win98 roles.
