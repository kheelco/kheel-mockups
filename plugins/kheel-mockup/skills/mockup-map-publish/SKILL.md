---
name: mockup-map-publish
description: Publishes one or more interaction maps as a single interactive page, as a private claude.ai artifact or an HTML file, or updates one. Use when asked to publish, share or present maps.
---

# mockup-map-publish — interaction maps as a page people can click through

An interaction map is a fenced block (info string `interaction-map`) in a Markdown file: cards for the UI elements
a person uses and the processes between them, joined by links. This skill turns one or more maps into **one
self-contained HTML page**: each map drawn as a canvas, a list to switch between maps, and for the card someone
clicks, its description, all of its content (including what the card doesn't draw), its requirements, its
references and where it leads and is reached from. The page also shows each map's checks and, on request, its
text. It needs no server and no other file, so it can be published as an artifact, attached, or opened from disk.

To write or revise a map, use `mockup-map`; for a picture of one, `mockup-map-image`.

`scripts/map-page.mjs` in this skill's folder builds the page, with `assets/interaction-map.js` (the renderer)
inlined. It needs Node 18 or later. Below, `<skill>` is this skill's folder and `<scratchpad>` a temporary folder.

## Steps

1. **Find the maps.** Take the files and maps the user names. If they name an area or a flow, find the Markdown
   files holding ```interaction-map blocks for it (search the project space for `interaction-map`). Maps given as
   options (*Option A*, *Option B*) go on one page together, so they can be compared. Include the maps that their
   `flow` cards stand for (a card's `map:` names one), so readers can follow a sub-flow from its card.

2. **Build the page:**

   ```sh
   node <skill>/scripts/map-page.mjs <file.md>… --out <scratchpad>/maps-<name>.html --title "<title>"
   ```

   - Every map in the files is included, in order; `--map <id>` (repeatable) includes only those.
   - `--title` sets the page heading (default: the map's name, or *Interaction maps*).
   - `--theme light|dark|auto` (default `auto`, following the reader's system).
   - It prints each map with ✓, or ✗ and its first error, and exits 1 if any map has errors. The page is still
     written and shows them, but fix the map (with `mockup-map`) before publishing rather than publish errors.
   - A map id used twice, or a `--map` id that isn't found, stops it.

3. **Look at it** if you can: open the page in a browser, or screenshot it with Playwright, and click a card.

4. **Publish.**
   - **As an artifact** (Claude, when the user wants a link): publish the built HTML file with the artifact tool,
     as a new private artifact with a short title (the page title) and a one-sentence description naming the
     maps. To **update** one, republish to the same artifact (find it in `PUBLISHED.md`, or the artifact list)
     from its current version.
   - **As a file**: save the page where the user asks (beside the maps, say `maps/<name>.html`), or attach it.
     Since the page carries a snapshot of the maps, don't commit it unless the user asks; rebuild it after the
     maps change.
   - In a project space, record a published artifact in `PUBLISHED.md` at its root (create it if needed: a short
     intro and a table, *Published | Files | Artifact*), with a row naming the maps, their files and the link.

5. **Report** the link or the file, and the maps it holds. Mention any warnings the page shows (gaps in a map),
   since readers will see them too.

## What the page holds

- The maps' text, exactly as written in their blocks, and the renderer. Prose around the blocks isn't included.
- A map opens directly with `#<map-id>` added to the page's address.
- A flow card's details link to the map it stands for when that map is on the page, and the page checks each
  flow card's outcomes against that map's exits.
- Cards are drawn as on the canvas everywhere else: the same renderer draws images and pages, so a map looks the
  same in both.
- Path references (`mockup: mockups/home.xml`) are shown as written; the page doesn't link to the files, which
  aren't published with it.
