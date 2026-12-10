# Changelog

Each release of kheel-mockups, newest first. The release workflow uses a version's section as its release notes
(see [README.md](README.md#releasing)).

## Unreleased

- **Conditions on a UI element in interaction maps.** A UI element can now say what must hold before it shows, and
  where the person goes when it doesn't, on the element itself: `needs signed-in "Signed in"` (must be true),
  `loads document "Document"` (data it retrieves) and `when can-edit "Can edit"` (a branch), taken in the order
  written. Each is a port with its own link; links from `needs` and `loads` are failures. They are drawn as the
  card's first rows, tinted, with a glyph for their kind, listed in a card's details, and checked: a condition on a
  process, flow or actor is an error, and one with nowhere to go is a gap. The renderer is 0.4.0.
- **Where a card's own links leave it.** `geometry(map)` now gives each card's `edge`: where a link from the card
  itself (not from an action, outcome or condition) leaves it, to a later column, the same column and an earlier
  one, so an editor can put its handle there without copying the renderer's rules.
- **Reading a card with many items is quicker.** The parser keeps a card's item ids in a set, so a card with
  thousands of items no longer takes time growing with their square.
- **Interaction maps.** A new kind of diagram between mockups and sitemaps: the UI elements a person uses (forms,
  pages, panels, messages, emails), the processes the system runs between them, and the links that join them,
  including the branches a process takes when it succeeds or fails. A map is a fenced `interaction-map` block in
  Markdown, like Mermaid, with every card's description, key content (fields, information, lists and groups) and
  requirements written in it, cards placed on a grid where you put them, and lines drawn for you. A sub-flow
  mapped on its own (resetting a password, say) appears in other maps as one `flow` card, whose outcomes are the
  sub-map's exits. Three new
  skills work with them:
  - `mockup-map` writes or revises a map from a request ("map the login flow, with 2FA if it's on"), looks for
    missing flows (failures with nowhere to go, empty lists, links that never arrive), offers maps of
    alternatives as options, and checks maps with `scripts/map-check.mjs`.
  - `mockup-map-publish` turns one or more maps into one self-contained interactive page, published as a private
    artifact or kept as a file: click a card for everything on it, its requirements and where it leads.
  - `mockup-map-image` draws maps as SVG, or PNG, images.
- **Interaction maps in editors and applications.** The renderer, `interaction-map.js`, now says where it draws
  everything (`geometry(map)`: each card's box and cell, each action's and outcome's row, each lane and line), so an
  editor can draw its handles over the canvas and turn a point into a cell, and takes a theme given as colours
  (`render(map, { theme: { bg: '#fff', accent: '#2F5BB7', font: 'Geist, sans-serif' } })`), so an application
  can draw maps in its own colours.
- **A tutorial for interaction maps.** `tutorial/maps.md` maps signing in and registering for the tutorial's Shelf
  app: finding and closing gaps, splitting password reset into a sub-map, comparing two ways of registering, and
  drawing and publishing the maps, with pictures of each step.
- **Cards at a half step, and lines along the edge, are drawn whole.** A card placed between cells (`@ 1.5,0`, or dropped there in an
  editor) was cut off at the canvas's right or bottom edge, because the canvas ended half a cell short of it. The
  canvas, and each lane, now runs to the cell such a card reaches. A line routed along the canvas's right or
  bottom edge (to a card below in the last column, say) was cut off too; the canvas now grows to hold it. The
  renderer moves to 0.3.1.

## 0.18.0

- **Sitemaps.** A new skill, `mockup-sitemap`, draws every page of an application as one interactive page kept in the
  project space (`sitemap.html`), showing how people move through it rather than how it is wired up: pages grouped
  as people reach them (public pages, home, the workspace's navigation, staff sections), each with its status (exists
  today, proposed, to follow), who can reach it, what it serves, its tabs and its mockups. Choosing a page draws
  arrows to the pages it leads to and from the pages and menus it is reached from (a top bar's menus are recorded as
  menus). Every sitemap has the same clean, neutral look, whatever the application's design; its data is one JSON
  block, and `scripts/sitemap-check.mjs` checks it (ids, links, menus, statuses, roles, mockups). Open questions the
  structure raises are reported to you rather than drawn on the map.
- **A tutorial.** `tutorial/README.md` walks through every skill in a Claude Code session in the cloud, from adding
  the plugin to publishing mockups and adding a component of your own, with screenshots of each step.
- **Tools at the far end of a tab strip.** The JUI design system's `jui-tab-navigator` gains a `tools` slot for a
  selector, a button or a count at the strip's far end (the foot of a vertical strip), with a menu they open
  dropping over the page, and describes hidden tab groups: pages that are tabs of the navigator but not drawn,
  reached from the tools. Bring it in with `mockup-init-jui`'s update.
- **Buttons with options.** `jui-button` gains options (`jui-button-option`: a label, an optional code or icon and
  a line), opened from the whole button or, with `split`, from a chevron beside its action. The JUI design system's
  version moves to 0.4.0.
- **A credit card icon.** The JUI design system's icons gain `credit-card`, for pages about payment, with its
  FontAwesome equivalent in the `jui-icon` mapping. Bring it in with `mockup-init-jui`'s update.

## 0.17.0

- **Publish one folder of mockups, with what it needs.** `mockup-publish` stages the folders you name and now
  brings in, file by file, what their mockups need from elsewhere: sections they include (a shared app shell),
  dialogs they open, state files and images. So "publish the mockups in billing" publishes billing and works,
  without the agent adding whole folders to make it work or publishing everything. The catalogue lists only the
  named folders' mockups. Links to mockups outside the published set are listed for you rather than followed;
  `--follow-links` stages them too, one step. The script also stops when the staged copy is over the artifact's
  255-file limit.

## 0.16.0

- **The JUI multi-check pill holds one value, as in JUI.** `jui-multi-check-control` (2.0.0) and its mapping
  described a pill of options any of which could be on, holding a list; JUI's MultiCheckControl switches one on at a
  time and holds one value. They now say so, and the mapping puts the label on the side JUI does. A mockup with
  several options on should become a checkbox `jui-selection-group-control`, a `jui-multi-selection-control`, or a
  component of the project's own. The JUI design system's version moves to 0.3.0. Bring it in with
  `mockup-init-jui`'s update.

## 0.15.3

- **Tall dialogs scroll their body only.** A centred dialog taller than the window is held to the window's height,
  whether opened over a page or shown on its own, and a `jui-modal-dialog` (1.2.2) shrinks with it, so only its body
  scrolls between the fixed header and footer, as in JUI; before this the whole dialog scrolled, header and footer
  with it. A dialog whose design system can't scroll its body still scrolls as a whole. Bring the viewer (0.11.2) in
  with `mockup-init`'s or `mockup-init-jui`'s update, and the dialog with `mockup-init-jui`'s.

## 0.15.2

- **Side-panel dialogs scroll their body only.** A `slider` `jui-modal-dialog` (1.2.1) longer than the window now
  scrolls its body between the fixed header and footer, as in JUI, instead of scrolling the whole panel. Bring it in
  with `mockup-init-jui`'s update.
- **Side panels never fill the window.** The viewer (0.11.1) keeps at least 48px of the page showing to the left of
  a `placement="right"` dialog, as a centred dialog keeps its margin, so a wide panel on a narrow window still
  reads as a panel over the page. Bring it in with `mockup-init`'s or `mockup-init-jui`'s update.

## 0.15.1

- **Listings scroll within a split panel.** `jui-split-panel` (1.0.1) lets its main area shrink below its content,
  so a gallery or table under a toolbar in a vertical split panel scrolls within the height left rather than
  scrolling the page around it. Bring it in with `mockup-init-jui`'s update.

## 0.15.0

- **An action link in a selector.** `jui-selection-control` (1.2.0) takes an `action` slot: the action link JUI
  shows at the foot of a selector's menu, below a rule, for an act on the list such as `+ Add customer`. Bring it in
  with `mockup-init-jui`'s update.
- **Side-panel dialogs.** A dialog mockup takes `placement="right"` to be drawn as a side panel: against the
  window's right edge at its full height, over the scrim, at its `width`, whether opened from another mockup or
  shown on its own. The viewer (0.11.0) warns about any other value, or about `placement` on a page or section. In
  the JUI design system a `slider` `jui-modal-dialog` (1.2.0) is drawn this way, its content filling the panel. Bring the viewer in with
  `mockup-init`'s or `mockup-init-jui`'s update.
- **JUI tables and galleries scroll within the screen.** `jui-table` and `jui-gallery` (1.2.0) page by
  infinite scrolling, as in JUI, which only works when their height is bounded: unbounded, JUI loads every page of
  the store at once. They now take the height of their container, or with `grow` the height left in a column, and
  scroll within it under a fixed header. They also gain a fixed `height` and `scrollable="false"`.
  `jui-tab-navigator` (2.0.0) gains `root`, to fill the window, and fits the active tab's content to its body, and
  `jui-title-panel` (2.0.0) passes its height on to its content; both are major versions because a long title
  panel in a tab navigator is now cut to the body unless `scrollable`, as in JUI. The JUI design system's version
  moves to 0.2.0. The examples show the arrangement. Bring them in
  with `mockup-init-jui`'s update.
- **A rich text editor in the JUI design system.** `jui-formatted-text-editor` represents jui-text's
  `FormattedTextEditor`: an editing area with a toolbar, whose tools come from a preset (`all`, JUI's default set,
  or `markdown`: bold, italic, strikethrough, the two lists and link) or from the `toolbar` slot, one
  `jui-editor-tool` each. It shows JUI's toolbar positions (above, apart, on focus, below, floating over a
  selection) and its seamless variant. `jui-ftext` represents the `FText` fragment, which shows formatted text
  read-only in compact or document spacing. The content of both is plain HTML (`p`, headings, lists, quotes, code,
  links). These are the first components from jui-text rather than jui-ui; the mappings say how to add the module.
  Nine icons were added for the editor's tools. Bring them in with `mockup-init-jui`'s update.

## 0.14.0

- **Floating dropdown menus in the JUI design system.** `jui-selection-control`, `jui-multi-selection-control`,
  `jui-calendar-control` and `jui-text-search-control` (1.1.1) float their open menu over the page beneath the
  control, at least as wide as it, as JUI does, instead of drawing it in the flow: opening one in a toolbar no
  longer makes the toolbar taller or moves the other controls. Bring them in with `mockup-init-jui`'s update.
- **A "done" signal in the viewer** (runtime 0.10.0). When a page has rendered — includes, components, icons and
  link checks all finished — the viewer sets `<html data-mockup="ready">` and lists its warnings in
  `window.mockup.warnings`, beside the `[mockup]` console lines, so a script can check mockups without fixed
  waits ([specs/rendering.md](specs/rendering.md#checking-from-a-script)). Update the viewer with `mockup-init`.
- **A check script in `mockup-create`**, `scripts/mockup-check.mjs`: serves the project space (or uses a given
  address), opens every mockup in one Playwright browser, waits for the done signal, prints each mockup's warnings,
  saves screenshots and exits non-zero on any warning. It gives the viewer the design system as one in-memory
  `_bundle.json`, so a page load is a handful of requests rather than a hundred. `mockup-create`'s *Check* step,
  its checklist, `mockup-explore`'s check and the initialisation skills' confirmation now point to it, and warn
  that a rendered mockup's text is in shadow DOM, so it looks empty to a script.
- **`mockup-init-jui` updates the whole JUI part of a design system.** Its update step now compares `tokens.md`,
  `behaviours.md`, `CHANGELOG.md` and the template's icons with the project's copies, as well as the `jui-*`
  components and mappings: it adds what is missing (with manifest rows and icon names) and offers to replace what
  differs, never touching the project's own files or `extensions/`
  ([specs/project-space.md](specs/project-space.md#the-jui-design-system)).
- **Components may be grouped in folders.** A design system's components may sit one folder down in
  `components/` (`components/<group>/<tag>.md`), found through the manifest's links; tags stay unique across
  folders, and the viewer warns about a tag listed twice. The JUI design system's components are now in
  `components/jui/`, and `mockup-init-jui`'s update offers to move an existing project's there; a project's own
  components stay directly in `components/` ([specs/components.md](specs/components.md#file)).
- **Shared page frames through includes.** `mockup-create` (and the format, [specs/mockups.md](specs/mockups.md#includes))
  now suggest putting a frame several pages share — an app shell's header, a side navigation — in `<include>`d
  sections rather than copying it into each page or generating pages by script.

## 0.13.0

- **Kheel Mockup Preview**, a VS Code extension that shows a mockup beside the editor and reloads it as files in
  the project space change, whether saved in the editor or written by an agent. It serves the project space itself
  and shows the project space's own viewer ([specs/previewing.md](specs/previewing.md)).
- One version for the whole project, in `VERSION`, released as a GitHub release carrying the skill zips and the
  extension.
