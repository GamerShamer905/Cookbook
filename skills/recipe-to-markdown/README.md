# recipe-to-markdown

A skill that turns a recipe (typed, pasted, a photo of a book page, or a web link) into a Markdown file the Cookbook imports. The instructions are all in [`SKILL.md`](SKILL.md); it works the same in Claude, ChatGPT and Codex.

The finished file goes into the site through `/admin` (paste it in) or `scripts/import_recipe.py`.

## Install

**Claude Code**: this repo already has it (`.claude/skills/recipe-to-markdown` links here). For every project, copy the folder to `~/.claude/skills/`.

**Claude (claude.ai and the desktop app)**: zip the folder, then add it under Settings, Capabilities, Skills.

```sh
cd skills && zip -r recipe-to-markdown.zip recipe-to-markdown
```

**Codex**: copy the folder into `~/.codex/skills/` (or `.agents/skills/` in a repo).

**ChatGPT**: if your plan has Skills, upload the same zip. Otherwise make a Project (or a custom GPT) and paste everything in `SKILL.md` below the `---` block into its instructions.

## Use

Say what you have: "add this to the cookbook" with a photo, a paste, a description or a link. It asks about anything it can't read before writing the file, and leaves out servings and times the recipe doesn't state.
