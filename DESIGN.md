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

<!-- impeccable:design-map -->
Name: The Cookbook
Colors: primary: title-navy #000080; secondary: tip #ffffe1; tertiary: error #8b0000; neutral: desk #008080; primary: title-blue #0f78c0; primary: select #000080; primary: link #0000ee (+14 more in the sidecar)
Fonts: Pixelify Sans (display, headline, title, window-title, label); Atkinson Hyperlegible (lede, body)
Spacing: xs 4px, sm 8px, md 12px, lg 16px, xl 20px
Radius: none 0px
North Star: "The Kitchen Desktop"
Rules:
- The System Palette Rule. New colour enters only as a Win98 role (face, field, selection, tooltip, folder).
- The Two Voices Rule. Pixel type for anything you click or that names a window; Atkinson for anything you read while cooking.
- The Four-Line Bevel Rule. A surface is raised, sunken or pressed, and says so with the four-colour bevel.
Elevation:
- Raised: inset -1px -1px dark, inset 1px 1px hi, inset -2px -2px shade, inset 2px 2px lite
- Sunken: inset -1px -1px hi, inset 1px 1px shade, inset -2px -2px lite, inset 2px 2px dark
- Pressed: inset -1px -1px hi, inset 1px 1px dark, inset -2px -2px lite, inset 2px 2px shade
- Window drop (`--drop`): 3px 4px 10px rgba(0,0,0,0.28) by day, 3px 4px 14px rgba(0,0,0,0.55) at night
- Etched (shade and hi 1px lines): group boxes, separators, toolbar rule.
Don't:
- Don't round corners (radios aside) or add soft shadows beyond the window drop; depth is the bevel.
- Don't use an icon font or emoji for icons.
- Don't set long reading text in the pixel face.
- Don't add colours outside the Win98 roles.
Do:
- Do put every new page inside the browser window (the browser macro), on the teal desk; apps open as floating windows (_apps.html).
- Do use the raised, sunken and pressed bevels for every surface state.
- Do draw new icons as text grids in app/icons.py with the existing palette.
- Do keep recipe text in Atkinson Hyperlegible at 17px or larger.
- Do show digits in Atkinson even inside pixel text (the "Pixel Digits" face does it): times, quantities and step numbers must read at a glance. Ligatures stay off everywhere.
- Do keep title-bar text at 4.5:1 or better along the whole gradient, inactive windows included.
- Do give message boxes (the window macro with cls "dialog") only a close button.
- Do search through app/search.py and its mirror in site.js together: word starts, no accents, plurals, a few UK/US spellings, one-letter slips only when nothing else matches.
- Do size controls for fingers on touch screens (about 40px), keep phones to one column, and follow the device's light or dark setting.
- Do keep motion to the set in the full text (window zoom, menu slide, a quick page crossfade, Start unroll, ticker crawl), all calmed under reduced motion.
Full: .impeccable/design-full.md (read a section when you need its detail)

## Pantry Island (the secret game)

Reload any page five times in a row (each within 20 seconds; counted in `site.js`) and `app/static/js/island.js` loads (it pulls in the five challenges from `island-games.js`): a full-screen console game, five original food-themed challenges in retro styles (run and gun, vertical shooter, brick breaker, road-and-river crossing, maze chase) around an island hub. Once found, it gets a Start menu entry.

It is the one place the Win98 rules do not apply, on purpose: it is a different machine switching on. Inside the overlay:
- Everything is drawn on a 320x180 canvas, scaled by whole numbers from 2x up, `image-rendering: pixelated`, with faint scanlines.
- Its own two bitmap fonts (5x7 for words, 3x5 for small print, in `island.js`), never Pixelify or Atkinson on the canvas. Titles use banded lettering with a double outline and a drop. Key names follow the device: Z/X on a keyboard, A/B on the touch pad.
- Its own console palette (the `C` table in `island.js`), built as light-to-dark ramps for shading; the site's Win98 colours stay outside.
- The art is detailed, not flat: sprites carry a 1px ink outline and two or three shades, things cast soft shadows, backgrounds are dithered and layered for parallax, and the island's ground is painted pixel by pixel (grass, sand, a raised earth edge, a sea that deepens away from shore, moving foam). Interface panels are framed (ink rim, cream bevel, navy, wood or plum field) and keys show as keycaps.
- Motion: the CRT power-on (a white line opening into the picture) when it opens, the reverse when it closes; reduced motion skips both. Scenes change with a pixel-bar curtain, not a cross-fade.
- Smoothness comes first: the clock snaps to the screen's refresh rate, game pixels are whole device pixels, and moving sprites are built from one rounded position. Nothing may wobble by a pixel unless it means to.
- Impact (the `juice()` kit in `island-games.js`): freeze frames scaled to the size of the hit (1 to 4 frames for small hits, 14 or more for big moments), a short directional kick of the camera, shakes only for big events, score pops that leap and settle, debris with weight that bounces and rests, and sound effects whose pitch climbs with a combo. Reduced motion drops kicks and shakes and caps flashes at a quarter strength.
- Light (the `light` map in `island-games.js`): each challenge has a mood (late sun in the jungle, a storm with lightning, a fire-lit oven, a lantern-lit night market, a lamp-lit pantry). A smooth half-resolution light map multiplies over the world, with an additive bloom for anything past full brightness. It is never dithered, because a dither under a moving light crawls. What the player steers and what glows on its own (the spatula, the meatball, shots, sparks, embers) is drawn over the light, so it never washes out; the HUD is never lit.
- The touch pad (coarse pointers only) sits under the picture upright and over its edges sideways; square, unrounded buttons.
Progress lives in localStorage (`cookbook:island`).
