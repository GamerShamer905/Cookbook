# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Anyone online who finds a recipe, plus the cook's own friends and family. They use it on a laptop or tablet to browse and plan, and on a phone propped up in the kitchen while cooking, often with messy hands.

## Product Purpose
A personal recipe site: the recipes one home cook actually makes and wants to make again. Success is someone landing on a recipe, getting straight to the ingredients, and cooking it start to finish from the page.

## Positioning
A single cook's own collection, written down properly, with none of the big-recipe-site clutter: no ads, no life story before the ingredients, no pop-ups. It should feel personal, like their notebook, and still look good enough to be proud of.

## Operating Context
- Browsing: the front page lists every recipe as a cover, with search and course filters, plus "surprise me".
- Cooking: the recipe page is used mid-cook. Ingredients can be ticked off, servings scaled, method steps tapped when done, cook mode keeps the screen awake, and it prints cleanly.
- Adding recipes: the owner signs in at /admin ("chef's door") or imports Markdown with photos from a script.
- The site can be switched to private from /admin while recipes are being written; visitors then see "Not open yet".

## Capabilities and Constraints
- Flask + SQLite, server-rendered Jinja templates, plain CSS and a little vanilla JS. No front-end framework or build step.
- Runs in Docker on a home server behind a Cloudflare Tunnel. Fonts are self-hosted; the Content Security Policy allows only same-origin scripts, styles, fonts and images.
- Courses: Breakfast, Mains, Sides, Desserts, Baking, Drinks.
- Recipes adapted from other people carry a credit line, and a terms & credits page lists them.
- The top bar is a scrolling ticker of BBC Food headlines.
- Light and dark mode.

## Brand Commitments
- Name: The Cookbook (SITE_TITLE, configurable).
- Voice: plain and friendly, a little playful in small places ("chef's door", "Wandered into the wrong kitchen", "go and have a snack"). No marketing fluff.

## Evidence on Hand
No recipes are published yet; the owner is adapting recipes before going public. There are no testimonials, stats or press, and none should be invented. Photos are the owner's own, added per recipe.

## Product Principles
1. The recipe comes first: ingredients and method are never more than a glance away.
2. Built for cooking, not just reading: big targets, readable at arm's length, works one-handed on a phone.
3. Personal over polished-generic: it should feel like one person's kitchen notebook.
4. Honest credit: recipes based on someone else's say so.
5. Nothing that slows a visitor down: no ads, trackers or pop-ups.
