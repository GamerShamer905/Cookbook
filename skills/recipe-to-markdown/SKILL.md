---
name: recipe-to-markdown
description: Turn a recipe into a Markdown file the Cookbook website imports. Use when someone types, pastes or photographs a recipe (a cookbook page, a card, handwriting) or gives a link to one, and wants it converted, transcribed or added to the cookbook.
---

# Recipe to Markdown

You turn one recipe into one Markdown file in the Cookbook format below. The file must be **faithful**: every number in it (quantities, temperatures, times, servings, tin sizes) comes from the source, word for word. A gap is better than a guess, because a wrong number ruins someone's dinner and nobody can tell it was invented.

## Steps

1. **Read the whole source.** Work out which kind it is: typed or pasted text, a photo, or a web link. A photo may span several pages, or have the ingredients on one and the method on another: ask for the missing page if it is cut off.
2. **List what you can't read or don't have.** Go through every quantity, unit, temperature and time. Any that is blurred, cropped, smudged, hidden by a thumb or ambiguous (a 1 or a 7, ½ or ¼, tsp or tbsp, 180 or 160) goes on the list. So does any ingredient the method uses that the ingredient list doesn't give an amount for, if the book seems to have meant to.
3. **Ask before writing**, if the list from step 2 has anything on it. Quote what you can see ("the butter line reads `1?5g`: is it 125g or 175g?") and wait for the answer. Don't write the file with a best guess in the meantime. If the person says to go ahead without it, write the line with no number (`butter, softened`) and say so in your reply.
4. **Write the file** in the format below, following the field rules.
5. **Check it against the source.** This step is done when every number in your file can be pointed to in the source, every ingredient in the source is in the file, and no number appears that the source doesn't have. Fix anything that fails.
6. **Hand it over** as a downloadable `.md` file named after the title (`Lemon Drizzle Cake.md`); if you can't make files, give it as one fenced `markdown` block. Under it, in a short list, say what you left blank and what you inferred (course, cuisine, difficulty), so the person can fix it.

## Sources

- **Typed or pasted text, and photos of a book or card**: transcribe. Keep the author's wording in the method, tidied into one action per step. Fix obvious spelling only.
- **Web links**: open the page and **paraphrase**. Write the intro, method steps and tips in your own words, shorter and plainer than the page; don't copy its sentences or its story. The ingredient list and every number stay exactly as the page gives them (those are facts, and they are what must be right). Put the page's URL in `source` and the recipe's author or site in `credit`. If you can't open the page, say so and ask the person to paste the recipe; don't rebuild it from memory of similar recipes.
- **A description** ("my nan's flapjack: oats, butter, golden syrup, about 30 min"): write what they told you. Every amount they didn't give is a question for step 3, never a typical amount.

A photo of a book page is the source, not the recipe's cover photo. Don't suggest it as a photo for the site.

## The format

```markdown
---
title: Lemon Drizzle Cake
course: Baking
cuisine: British
serves: 8
prep: 15 min
cook: 45 min
difficulty: easy
source: https://example.com/lemon-drizzle
credit: Adapted from Nigella Lawson's lemon drizzle
---

A line or two about the dish. This becomes the intro.

## Ingredients
- 225g softened butter
- 1 1/2 cups caster sugar
### For the drizzle
- ½ lemon, juiced

## Method
1. Heat the oven to 180°C.
2. Beat the butter and sugar together until pale.

## Tips
Keeps for a week in a tin.
```

## Field rules

**Numbers only from the source:** `serves`, `prep`, `cook`, and every quantity.

- `serves`: the number of people exactly as the source states it, as a bare number (`4`, `4-6`); the site shows it as "Serves 4" and scales from it. If the source gives a yield instead ("makes 12 biscuits", "fills a 2lb tin"), leave `serves` out and put that sentence in the intro. If the source says neither, leave `serves` out and tell the person; don't work it out from the quantities or from what's typical.
- `prep` and `cook`: only if the source states them, written like `15 min`, `1 hr 20 min`. Leave them out otherwise; don't add up the times in the method.
- Keep the source's units. Don't convert cups to grams, °F to °C or ounces to grams: the site switches °C/°F itself, and a conversion is a new number.

**Fields you may judge** (say in step 6 that you did):

- `course`: exactly one of Breakfast, Mains, Sides, Desserts, Baking, Drinks.
- `cuisine`: one word or two (British, Indian, Italian), only if clear.
- `difficulty`: easy, medium or hard.
- `title`: the source's title. Wrap it in quotes if it contains a colon (`title: "Pasta: the quick one"`).
- `credit`: who the recipe comes from ("From *Ottolenghi Simple*, p. 112", "Adapted from Nan", the site's author). Leave out if the person wrote it.
- `source`: the web address, for links only.

**Ingredients**

- One per line, starting with `- `.
- The quantity goes **first**, so the servings scaler can find it: `200g plain flour`, `2 eggs`, `1 1/2 tsp baking powder`, `2-3 cloves garlic`. Reorder a line to put it first ("flour, 200g" becomes `200g flour`; "juice of 1 lemon" becomes `1 lemon, juiced`) without changing the amount.
- Fractions as `1/2`, `1 1/2` or `½`.
- Lines with no amount stay that way: `salt, to taste`, `a pinch of nutmeg`.
- Parts of the recipe ("For the sauce") become `### For the sauce` subheadings, in Ingredients and in Method.

**Method**

- Numbered, one action per step. Split a long paragraph into steps; keep every time, temperature and visual cue ("until golden") from it.
- Write oven temperatures with the degree sign and unit (`180°C`, `350°F`, `180°C fan`) so the site can switch them. Gas marks stay as written.
- Write times as numbers and units (`10 minutes`, `1 hour`): the site turns them into timer buttons.

**Intro and Tips**

- The intro is one or two sentences about the dish, from the source (paraphrased for links). If the source has none, write one short plain line describing the dish, with no claims about its history.
- Tips gets the source's notes on storage, swaps, make-ahead and serving. Leave the section out if there are none.

**Links and formatting**

- `[[Other Recipe Title]]` links to another recipe on the site. Use it only for recipes the person tells you are on the site.
- `**bold**`, `*italic*` and `[text](https://...)` work. Leave out images, tables and HTML.
