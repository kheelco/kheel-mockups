---
name: mockup-map-image
description: Draws interaction maps from Markdown as SVG or PNG images, as Mermaid and PlantUML do for their diagrams. Use when asked for an image, picture or export of a map, or to embed one in a document.
---

# mockup-map-image — interaction maps as images

An interaction map is a fenced block (info string `interaction-map`) in a Markdown file: cards for the UI elements
a person uses and the processes between them, joined by links. This skill draws each map as an image, the way
Mermaid and PlantUML turn their blocks into pictures: an **SVG** always, and a **PNG** on request.

To write or revise a map, use `mockup-map`; for an interactive page people can click through, `mockup-map-publish`.

`scripts/map-image.mjs` in this skill's folder draws the images, with `assets/interaction-map.js` (the renderer).
It needs Node 18 or later; PNGs also need Playwright with Chromium. Below, `<skill>` is this skill's folder.

## Draw

```sh
node <skill>/scripts/map-image.mjs <file.md>… [--out <folder>] [--map <id>] [--png] [--theme light|dark]
```

- Each map in the files becomes `<map-id>.svg`, written beside its Markdown file, or in `--out`. A file that
  isn't Markdown is read as one block.
- `--map <id>` draws only that map.
- `--png` also writes `<map-id>.png` at twice the size, for slides and documents that don't take SVG. Without
  Playwright it says so, and the SVGs are still written. Install it with `npm install playwright` and
  `npx playwright install chromium` only if the user wants PNGs.
- `--theme dark` draws on a dark background; the default is light.
- A map with errors isn't drawn: the script prints the first error and exits 1. Fix the map (with `mockup-map`,
  whose check reports every error with its line) and draw again.

## Use the images

- **Look at them** before handing them over: the layout follows the cards' positions in the block, and lines
  that bunch or cross usually mean a card wants moving (its `@ column,row`).
- **In Markdown**, put the image beside the block it was drawn from, so readers without a renderer see the map:
  `![Newsletter signup](newsletter-signup.svg)`. Keep the block as the source; redraw the image after changing it,
  since the image is a snapshot.
- A `flow` card, which stands for another map, is drawn as a stack of cards naming that map; draw that map too
  if the reader needs its steps.
- The SVG is self-contained (its styles are inside it, scoped to the map), so it can be embedded inline in HTML,
  opened in a browser or placed in a design tool. It draws in system fonts.
- What a card draws follows the map's `content` setting: by default its key content with a summary row for the
  rest, which an image can't expand. For every field on the canvas, set `content: all` in the block, or publish
  the map as a page instead, where a card's details list everything.
