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

<!-- impeccable:design-map -->
Name: The Cookbook
Colors: primary: title-navy #000080; secondary: tip #ffffe1; tertiary: error #8b0000; neutral: desk #008080; primary: title-blue #1084d0; primary: select #000080; primary: link #0000ee (+14 more in the sidecar)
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
- Window drop: 3px 4px 10px rgba(0,0,0,0.28)
- Etched (shade and hi 1px lines): group boxes, separators, toolbar rule.
Don't:
- Don't round corners (radios aside) or add soft shadows beyond the window drop; depth is the bevel.
- Don't use an icon font or emoji for icons.
- Don't set long reading text in the pixel face.
- Don't add colours outside the Win98 roles.
Do:
- Do put every new page inside a window from the window macro, on the teal desk.
- Do use the raised, sunken and pressed bevels for every surface state.
- Do draw new icons as text grids in app/icons.py with the existing palette.
- Do keep recipe text in Atkinson Hyperlegible at 17px or larger.
- Do keep motion to the Start menu unroll and the ticker crawl, both off under reduced motion.
Full: .impeccable/design-full.md (read a section when you need its detail)
