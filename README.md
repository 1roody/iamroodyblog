# rxxdy

Personal site built with [Zola](https://www.getzola.org/) 0.23.6 and deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## Writing a post

Create `content/posts/<slug>.md`:

```markdown
+++
title = "Post title"
date = 2026-12-01
description = "one-line summary shown on the home page"

[taxonomies]
tags = ["tag-a", "tag-b"]

[extra]
subtitle = "Optional longer line under the title."
+++

Body in Markdown.
```

The home page lists posts automatically, newest first.

Extras available in posts:

- Code blocks with annotations: ```` ```js,linenos,linenostart=10,hl_lines=2,name=src/file.js ````
- Callouts: `> [!WARNING]`, `> [!NOTE]`, `> [!TIP]`
- Repository card: `{{ <repo name="owner/repo" langs="Go · Shell" /> }}` (defined in `templates/components.html`)

Content is processed by Tera, so literal `{{`, `{%` or `{#` in a post must be wrapped in `{% raw %}…{% endraw %}`.

## Local preview

```sh
zola serve   # http://127.0.0.1:1111, reloads on save
zola build   # writes the site to public/
```

## Layout

| Path | What |
|---|---|
| `zola.toml` | Site config |
| `content/` | Home section and posts |
| `templates/` | `base.html` (shell), `index.html` (home), `page.html` (post), `components.html` |
| `static/` | CSS, fonts, images, copied as-is |
| `highlight/rxxdy.json` | Code highlighting theme matching the site palette |
| `scripts/build-font-assets.py` | Rebuilds the font subset and outlined ASCII art |
