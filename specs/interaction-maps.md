# Interaction maps

## Purpose

Mockups show screens one at a time, and a sitemap shows how the pages hang together. An **interaction map** sits
between the two. It shows the **UI elements** a person uses (a form, a panel, a message, an email, a whole page),
the **processes** the system runs between them, and the **links** that join them, including the branches a
process takes when it succeeds or fails.

An interaction map is like a robustness diagram whose boundaries are screen elements. It is not a user journey:
it doesn't follow one person through their experience, their feelings or their goals. It maps what can be
reached from what. A UI element stands for something a person sees and uses, not for how it looks: *the
newsletter signup form* is one element whether it appears in a footer, a page or a dialog. Each element is an
artefact in its own right. It carries a description, its key content and its requirements, and mockups may later
refer to it by its address ([Addresses](#addresses)). Elements are not part of the mockup mechanism, and an
interaction map doesn't depend on the design system.

An interaction map is drawn as a **canvas**: cards for UI elements and processes, set out on a grid where the
author puts them, with lines between them that the renderer routes automatically.

## Where an interaction map lives

An interaction map is written as a fenced code block in a Markdown file, with the info string `interaction-map`:

````markdown
Some prose about the signup flow.

```interaction-map
map newsletter-signup "Newsletter signup"
…
```
````

- One block holds one map, and the block is self-contained: everything the canvas shows, including each card's
  description, content and requirements, is written in the block.
- A Markdown file **may** hold several blocks, with any prose around them. The prose isn't part of the map.
- Files holding maps sit anywhere in the project space outside `design-system/`, as mockups do. The map's id is
  unique across the project space.
- The block is the map written as text. The same map can also be held as data, by an editor or by another system,
  and converted to and from the block without loss ([The map as data](#the-map-as-data)).

## Example

The newsletter signup. A person fills in a form and submits it. A process validates it, returning to the form
with errors, or sends a confirmation email and shows a message. The email has a link that goes to a process,
which ends in a success message or a failure message.

```interaction-map
map newsletter-signup "Newsletter signup"
  intro: From the signup form to a confirmed subscription.

lane web "Website"
lane inbox "Email inbox"
lane system "System"

form signup "Newsletter signup" @ 0,0 in web
  desc: Collects an email address for the weekly newsletter.
  req: The person can subscribe without signing in.
  field email "Email address" email required
  field topics "Topics" multi-choice
  action subscribe "Subscribe"
    req: Disabled while the submission is being sent.

process validate "Validate signup" @ 1,0 in system
  desc: Checks the address and registers it as pending.
  req: Rejects addresses that are not valid email addresses.
  req: An address already subscribed is told so, not registered again.
  outcome ok "Valid" success
  outcome invalid "Errors" failure

message sent "Check your inbox" @ 2,0 in web
  desc: Tells the person a confirmation link has been sent.
  info address "The address it was sent to"

email confirmation "Confirmation email" @ 2,0 in inbox
  desc: Asks the person to confirm the subscription.
  req: The link expires after 48 hours.
  info topics "The topics chosen"
  action confirm "Confirm subscription"

process activate "Confirm subscription" @ 3,0 in system
  outcome ok "Confirmed" success
  outcome bad "Expired or invalid" failure

message subscribed "You're subscribed" @ 4,0 in web
  info first-issue "When the first issue arrives" date

message failed "Link expired or invalid" @ 4,1 in web
  desc: Explains that the link can't be used and offers to sign up again.
  action again "Sign up again"

signup.subscribe -> validate
validate.invalid -> signup : errors shown on the form
validate.ok -> sent
validate.ok ~> confirmation
confirmation.confirm -> activate
activate.ok -> subscribed
activate.bad -> failed
failed.again -> signup
```

## The language

The block is line-based, like Mermaid. A line is a **declaration** (the map, a lane, a card or a link) or, when
indented under a declaration, one of its **properties**.

- Indentation is spaces. A property is indented further than the declaration it belongs to. A property can have
  properties of its own (an action's requirements, a list's columns), indented further again.
- `%%` starts a comment that runs to the end of the line. Blank lines are ignored.
- **Ids** are lowercase ASCII letters, digits and hyphens, starting with a letter. A card id is unique in its map.
  The ids of everything on a card (its conditions, content, actions and outcomes, including what is inside its lists) are
  unique on that card.
- **Names** and **labels** are in double quotes. Inside them, `\"` is a quote and `\\` a backslash.
- A **text** property's value runs from after its `:` to the end of the line, and continues on following lines
  indented further than the property, joined with a single space. Text is plain: Markdown inside it is shown as
  written.
- Declarations may come in any order, except that the `map` line comes first. Links are usually written last.

### Map

```
map <id> "<name>"
  intro: <text>
  actions: rows | labels
  content: key | all | hidden
  source: <reference>
```

| Part | Holds |
| --- | --- |
| `id`, `name` | The map's identity, unique in the project space, and its heading. |
| `intro` | Optional: a sentence or two on what the map covers. |
| `actions` | Optional: how declared actions and outcomes are drawn ([Actions and outcomes](#actions-and-outcomes)). `rows` (the default) or `labels`. |
| `source` | Optional: the record in another system this map comes from or is kept in, as a [reference](#references) (`kheel:dg_41Fz`). Tools that pull a map from that system and push it back use it. It doesn't change the drawing. |
| `content` | Optional: how much of their content cards draw ([What a card shows](#what-a-card-shows)). `key` (the default) draws the key content and a summary of the rest, `all` draws everything, and `hidden` draws none, for a compact overview. Content not drawn is still listed in a card's details. |

### Lanes

```
lane <id> "<name>"
```

Lanes are optional. They are horizontal bands, one per channel or place where steps happen (*Website*, *Email
inbox*, *Mobile app*, *System*), drawn top to bottom in the order they are declared. Once a map declares a lane,
every card **must** name one with `in`. A map with no lanes is one open grid.

### Cards

```
<kind> <id> "<name>" [@ <column>,<row>] [in <lane>]
  desc: <text>
  req [<req-id>]: <text>
  refs: <reference> [<reference> …]
  mockup: <reference> [<reference> …]
  source: <reference>
  map: <map-id> | <reference>
  entry
  exit <exit-id>
  needs <id> "<label>"
  loads <id> "<label>"
  when <id> "<label>"
  field <id> "<label>" [<type>] [required] [key]
  info <id> "<label>" [<type>] [key]
  list <id> "<label>" [table | gallery | list] [key]
  group <id> "<label>" [key]
  action <id> "<label>"
  outcome <id> "<label>" [success | failure]
```

The **kind** says what the card stands for.

| Kind | Is | For |
| --- | --- | --- |
| `page` | UI element | A whole page or screen. |
| `panel` | UI element | A part of a page that stands on its own: a summary, a list, a sidebar. |
| `form` | UI element | Something the person fills in and submits. |
| `dialog` | UI element | A surface opened over another. |
| `message` | UI element | A notice, confirmation or error the person reads. |
| `email` | UI element | An email the person receives. |
| `sms` | UI element | A text message the person receives. |
| `notification` | UI element | A push or in-app notification. |
| `process` | Process | Something the system does between UI elements: validates, saves, sends, decides. |
| `flow` | Flow | Another map, drawn as one card: a sub-flow such as resetting a password, mapped on its own ([Sub-maps](#sub-maps)). |
| `actor` | Actor | Optional: who starts the map (*Visitor*, *Member*). |

| Part | Holds |
| --- | --- |
| `id`, `name` | The card's identity in the map, and its name as people would say it. |
| `@ <column>,<row>` | Where the card sits ([Placement](#placement)). Optional. |
| `in <lane>` | Its lane, when the map has lanes. |
| `desc` | One or two sentences: what the element is for, or what the process does. |
| `req` | A requirement, one per line, in the order they matter. An optional id (`req R2: …`) lets something outside refer to it; without one, a requirement is numbered by its position. |
| `refs` | Optional: what the card serves (use cases, tickets, requirements kept elsewhere), as [references](#references) separated by spaces. |
| `mockup` | Optional: the mockups that show this element, as [references](#references) separated by spaces. |
| `source` | Optional: the record in another system this card comes from or is kept in ([Cards kept elsewhere](#cards-kept-elsewhere)). |
| `map` | The map a `flow` card stands for: a map id in the project space, or a reference with its system (`file:auth.md#password-reset`, `kheel:dg_41Fz`). Flow cards only, and required on them. |
| `entry` | Marks a card where the map starts when another map's flow card leads into it ([Sub-maps](#sub-maps)). |
| `exit <exit-id>` | Marks a card where the map ends and hands back to a map whose flow card stands for it, naming that way out. |
| `needs`, `loads`, `when` | What must be true, or retrieved, before the element shows, and where the person goes otherwise ([Conditions](#conditions)). UI elements only. |
| `field`, `info`, `list`, `group` | The element's content ([Content](#content)). UI elements only. |
| `action` | Something the person does on a UI element: a button, a link, a submission. UI elements only. |
| `outcome` | A way a process or a flow can end, with `success` or `failure` where it is one of those. Processes and flows only. |

Conditions, content, actions and outcomes **may** carry requirements of their own, indented under them. An actor
has only `desc`, and is never an entry or an exit.

### Conditions

A UI element **may** state what must hold before it shows, and where the person goes when it doesn't, on the
element itself:

```
page reader "Document, read only" @ 1,0 in app
  needs signed-in "Signed in"
  needs member "Member of the space"
  loads document "Document"
  when can-edit "Can edit"
  action comment "Comment"

reader.signed-in -> signin : not signed in
reader.member -> no-access : not a member
reader.document -> not-found : missing
reader.can-edit -> editor : shown instead
```

- `needs <id> "<label>"`: something that must be true for the element to show. Its link is where the person goes
  when it isn't.
- `loads <id> "<label>"`: data the element retrieves. Its link is where the person goes when it can't be
  retrieved.
- `when <id> "<label>"`: a branch. Its link is where the person goes when it is true.

They are taken in the order written, before the element shows: the first `needs` not met, `loads` that fails or
`when` that is true sends the person along its link; otherwise the element shows. A label is plain text, not an
expression. Each condition is a port, linked as an action is, and its id is one of the card's. A link from a
`needs` or a `loads` is a failure, as a link from a failure outcome is; a link from a `when` has no tone unless it
gives one. A condition shared by many elements (signed in) is written on each element the map shows it on, or
mapped as a process in front of them.

### Content

A UI element's content says what it is about, without saying how it looks: the fields a person fills in, the key
pieces of information they read, and the lists they browse. Content is optional, and it is the key content, not
every label on the screen: enough that someone reading the map knows what the element is for and a mockup knows
what it must show.

```
field <id> "<label>" [<type>] [required] [key]
info <id> "<label>" [<type>] [key]
list <id> "<label>" [table | gallery | list] [key]
  field | info | action …
  empty: <text>
group <id> "<label>" [key]
  field | info …
```

Every content item is stated, however many there are. Which of them a card draws is decided separately
([What a card shows](#what-a-card-shows)), so a long form can be written in full without crowding the canvas.

- A **field** is something the person enters or chooses. Its type is one of `text`, `long-text`, `email`,
  `password`, `number`, `money`, `date`, `time`, `choice`, `multi-choice`, `toggle`, `file` or `search`, and is
  `text` when left out. `required` marks a field that must be filled in.
- An **info** is a key piece of information the person reads: a price, a status, a date, a total. Its type is one
  of `text`, `number`, `money`, `date`, `time`, `status`, `image` or `link`, and is `text` when left out.
- A **list** is a collection of items: search results, a gallery of photos, the rows of a table. Its form is
  `table`, `gallery` or `list` (the default). Indented under it are what each item shows (its `field`s and
  `info`s, which are a table's columns) and what can be done to each item (its `action`s). `empty:` says what is
  shown when the list has no items.
- A **group** gathers related fields and infos under one label (*Postal address*, *Experience*), as a section of a
  long form does. Indented under it are its `field`s and `info`s.
- `key` marks the content that matters most, which the card draws when there is too much to draw it all.
- An action inside a list is done to one item (*Open*, *Remove*). An action on the card is done to the element as
  a whole (*Add job*, *Export*). Either can start a link.
- Content and actions are drawn in the order they are written, so a form reads top to bottom as its fields and
  then its button.

For example, a list of jobs:

```
panel jobs "Jobs" @ 1,0
  desc: Every job the dispatcher can see, newest first.
  field filter "Search jobs" search
  list results "Jobs" table
    info customer "Customer"
    info due "Due" date
    info status "Status" status
    action open "Open job"
    empty: No jobs match the search.
  action add "New job"
```

### What a card shows

With the map's `content` at `key`, the default, a card draws:

- the items marked `key`, if any of its content is marked;
- otherwise, all of its content if it has five items or fewer, and its first four items if it has more;
- one summary row in place of everything it leaves out, counting what is left out: *+7 more fields*, *+5 fields,
  2 infos*.

A list or a group counts as one item. A group is drawn as one row, with its label and how many fields and infos it
holds (*Postal address · 5 fields*), unless it is marked `key`, when its contents are drawn under it, or one of its
contents is marked `key`, when that is drawn under it and the rest are counted. A list's columns follow the same
rule as a card's content, counting only the list's fields and infos. Actions are always drawn, as are outcomes and
conditions, whatever is left out around them.

With `content: all` every card draws everything, and with `content: hidden` none draws any content. Either way, a
card's details list all of its content, its requirement count covers all of it, and every item keeps its address.

For example, a long application form, of which the card draws the two key fields, the group holding the CV, and
one row for the rest:

```
form application "Job application" @ 1,0
  group about "About you"
    field name "Full name" required
    field email "Email address" email required
    field phone "Phone" text
    field address "Postal address" long-text
  group experience "Experience"
    field role "Current role"
    field employer "Current employer"
    field cv "CV" file required key
  field cover "Cover letter" long-text key
  field salary "Salary expectation" money
  field start "Earliest start date" date
  field consent "Privacy consent" toggle required key
  action submit "Submit application"
```

### References

`refs` and `mockup` point at things outside the map: a mockup file in the project space, or a record in another
system (a ticket, a requirement, a mockup kept somewhere else). Both are written the same way, as a **reference**:
a path, or an id with the system it belongs to.

| Form | Is | Example |
| --- | --- | --- |
| `<system>:<id>` | An id in the named system. | `kheel:mk_8Q2c`, `linear:ABC-142`, `uc:UC-12` |
| `file:<path>` | A path, relative to the Markdown file. | `file:mockups/home.xml` |
| `<path>` | The same as `file:<path>`. | `mockups/home.xml`, `../signup.xml` |

- A reference that starts with a system name and a colon is an id. The system name is lowercase letters, digits
  and hyphens, at least two characters long, so that a Windows drive letter isn't taken for a system. `file` is
  the system for paths.
- A path is the short form of `file:`. A map kept in a project space can use paths; one that comes from or goes
  to another system uses ids, and is written the same way otherwise.
- What a system name stands for (how `kheel:` or `linear:` ids are looked up) is up to the tool that reads the
  map. A reference whose system the tool doesn't know is shown as written.
- A reference has no spaces. An id with spaces in it is written in double quotes: `jira:"Signup flow"`.

### Links

```
<from>[.<port>] -> <to> [: <label>] [success | failure]
<from>[.<port>] ~> <to> [: <label>]
```

A link says that a person, or the system, can go from one card to another.

- `->` is a **step**: the person acts, or a process hands over to what comes next. `~>` is a **delivery**:
  something is sent now and reaches the person later, in another place (an email, a text, a notification).
- `<from>.<port>` names the action, outcome or condition the link starts from, including an action inside a list. A link
  from a bare card id starts from the card itself.
- `: <label>` is optional text shown on the line, to the end of the line except for a trailing `success` or
  `failure`. A link from a port takes the port's label unless it gives its own.
- `success` or `failure` marks a link that isn't from an outcome. A link from an outcome takes the outcome's, and
  a link from a `needs` or `loads` condition is a failure.
- A port **may** start more than one link (a valid signup both shows a message and sends an email), and a card may
  be reached by any number of links.

Links run one way, in the direction people move. Going back by the browser's own controls isn't recorded.

### Actions and outcomes

Declaring actions and outcomes is optional. A map can be written with links alone, with the action on the line:

```
signup -> validate : Subscribe
validate -> signup : errors failure
```

or with the actions declared on the cards, where they can carry requirements:

```
form signup "Newsletter signup" @ 0,0
  action subscribe "Subscribe"
signup.subscribe -> validate
```

The map's `actions` setting says how declared ones are drawn. With `rows`, each action or outcome is a row on its
card, and its links leave from that row. With `labels`, cards show no rows for them, and each link from a port
carries the port's label on its line, as an undeclared action does. Labels written on links are always drawn on
the line. Conditions are rows with either setting.

### Sub-maps

A sub-flow that stands on its own (resetting a password, verifying an email address, paying) can be mapped once
and shown in other maps as a single **flow** card, rather than drawn out again in each.

```
flow reset "Reset a forgotten password" @ 1,1 in web
  map: password-reset
  outcome changed "Password changed" success

signin.forgot -> reset
reset.changed -> signin : sign in with the new password
```

- `map:` names the map the card stands for. A bare value is a map id in the project space (unlike other
  references, where a bare value is a path). `file:<path>#<map-id>` names a map in a given file, and an id with
  another system's name (`kheel:dg_41Fz`) a map kept there.
- The flow card's **outcomes** are the sub-map's ways out, so the map holding it shows what happens afterwards
  without drawing the steps. In the sub-map, each card the flow ends on carries `exit <exit-id>`, and the flow
  card has one outcome for each exit, with the same id. Several cards may share an exit id when they end the flow
  the same way. A flow card with no outcomes stands for a map that doesn't hand back.
- A link into a flow card enters the sub-map at its card marked `entry`, or at its first card when none is
  marked. (Naming one of several entries from the link is a possible extension.)
- A flow card is self-contained like any other card: its outcomes are written on it, not read from the sub-map.
  The checks compare the two ([Checks](#checks)).
- Maps may stand for each other, as sign-in and password reset do. Each is drawn on its own; nothing is
  expanded in place.

A flow card is drawn as a stack of cards, with the map it stands for under its name and its outcomes as rows. A
card marked `entry` or `exit` carries a small badge. On an interactive canvas, the flow card's details link to
the sub-map when it is on the same page.

## Placement

Cards sit on a grid of columns and rows, counted from `0,0` at the top left. Columns run in the direction people
usually move, left to right.

- `@ <column>,<row>` puts a card in a cell. Halves (`2.5`) are allowed, to set a card between two others.
- With lanes, the row counts from the top of the card's lane. Each lane is as tall as its tallest row needs, and
  at least one row.
- Two cards **must not** share a cell, or overlap at a half step, in the same lane.
- A card without `@` is placed by the renderer. It takes the first free cell one column right of the card that
  first links to it, in its lane, at the same row or the nearest free row below. A card nothing links to takes the
  first free cell in column 0. The renderer reports each card it placed, so that the author can pin it.

Every card is drawn in one cell, centred, and smaller than the cell, so there is always a gutter between
neighbouring cards. Cards are one width. A row is as tall as its tallest card, so a card with a lot of content
makes its row taller rather than wider. The renderer chooses the sizes in pixels, the same for every map.
The canvas, and each lane, is as many columns and rows as its cards reach: a card at a half step reaches into
the cell after it, so it is always drawn whole. Where a line, or its label, is routed along the right or bottom
edge, the canvas grows past the cells to hold it.

## Drawing

### Cards

- A UI element is a card with a small, generic sketch of its kind (form fields and a button for a form, an
  envelope header for an email, an icon and lines for a message), its name, and its kind. The sketch says what
  kind of element it is, not how it looks, and is the same for every element of that kind.
- Below the name are its conditions, first, as rows tinted in the accent's soft colour, each with a glyph for its
  kind in the accent (a tick in a circle for `needs`, a cylinder for `loads`, a diamond for `when`) and its label;
  then the content it draws ([What a card shows](#what-a-card-shows)) and, with `actions: rows`,
  its actions, as rows in the order they are written. A field shows a small input with its label, marked when
  required. An info shows its label. A list shows its label and a small table, grid or list sign, with its items'
  content and actions indented beneath it. A group shows its label and how much it holds. A summary row is
  quieter than the rest.
- A process is a compact dark node with its name, and its outcomes as rows when they are drawn as rows.
- An actor is a figure with its name.
- A card with requirements shows how many it has, counting those on its conditions, content, actions and outcomes.
- Lanes are bands with their names at the left.

### Lines

Lines are routed by the renderer. The author never places them.

- Lines run horizontally and vertically, with rounded corners, and through the gutters between cells, so they
  never cross a card.
- A line leaves from the side of its card facing where it goes: the right side for a card in a later column or the
  same column, the left side for a card in an earlier column. A line from a port leaves from that side of the port's
  row. It arrives at the side of the target facing where it came from. A line going back (to an earlier column)
  runs in the gutters above or below the cards between.
- Lines from one port share their first stretch and then fork.
- Lines are styled by what they are: a step is solid, a delivery is dashed, a success is green and a failure red.
  A line ends in an arrow.
- Labels sit on their line, on its longest straight stretch, clear of cards and other labels.
- The same block always draws the same canvas.

### Reading a canvas

- Choosing a card shows its details: kind, lane, description, requirements, its conditions in order with where
  each leads, content, actions or outcomes with
  their requirements, refs and mockups, and the cards it leads to and is reached from. Its lines are highlighted
  and the rest dimmed.
- The canvas has a look of its own, neutral and the same in every project, like the sitemap's. It does not take
  the application's design system, and it follows the reader's light or dark setting. An application that shows
  maps among its own screens may give the canvas its own colours and font (the renderer's `theme` given as values
  for its colour variables, each over the light look's); everything else about the drawing stays the same.

### Outputs

One map, drawn by one renderer, is presented in three ways. Each draws the same canvas from the same block or data.

| Output | Is | For |
| --- | --- | --- |
| Image | A still drawing: SVG, or PNG made from it. It carries its own styles and needs nothing else to show, as a Mermaid or PlantUML diagram does. | Documents, tickets, slides, anywhere that shows pictures. |
| Interactive canvas | The canvas in a page, where choosing a card shows its details and highlights its links ([Reading a canvas](#reading-a-canvas)). | Reading and reviewing a map. |
| Page of maps | A single self-contained page holding one or more maps, each as an interactive canvas, with a way to move between them. | Sharing maps with people who don't have the project space: a published artifact. |

An image shows the content a card draws ([What a card shows](#what-a-card-shows)). The canvas and the page also
list all of a card's content in its details.

## The map as data

The block is one way of writing a map. An editor, or another system, holds the same map as data, and the two
convert both ways without loss: everything the block can say has a place in the data, and nothing in the data is
left out of the block. Only comments and how lines are laid out are not carried over.

The data is JSON, shaped like the block:

```json
{
  "map": "newsletter-signup", "name": "Newsletter signup", "intro": "…",
  "actions": "rows", "content": "key", "source": null,
  "lanes": [ { "id": "web", "name": "Website" } ],
  "cards": [
    {
      "kind": "form", "id": "signup", "name": "Newsletter signup",
      "at": { "column": 0, "row": 0 }, "lane": "web",
      "desc": "Collects an email address for the weekly newsletter.",
      "reqs": [ { "id": null, "text": "The person can subscribe without signing in." } ],
      "refs": [], "mockups": [], "source": null, "entry": false, "exit": null,
      "items": [
        { "type": "field", "id": "email", "label": "Email address", "fieldType": "email",
          "required": true, "key": false, "reqs": [] },
        { "type": "action", "id": "subscribe", "label": "Subscribe", "reqs": [ … ] }
      ]
    }
  ],
  "links": [
    { "from": "signup", "port": "subscribe", "arrow": "step", "to": "validate", "label": null, "tone": null }
  ]
}
```

- Cards, items, lanes and links keep the order they are written in, and the block is written back in that order.
- Item properties: a field has `fieldType` and `required`; an info has `infoType`; a list has `form` (`table`,
  `gallery` or `list`), `empty` and its contents in `items`; a group has its contents in `items`; an outcome has
  `tone`; a condition is `{ "type": "condition", "kind": "needs" | "loads" | "when", "id", "label", "reqs" }`. Every content item has `key`. A type or form left out of the block is its default in the data.
- A flow card also has `target`, the value of its `map:`.
- `at` is `null` for a card the renderer places. `arrow` is `step` for `->` and `delivery` for `~>`.
- Requirements are numbered by their position in `reqs`, so moving one changes the address of those after it
  unless it has an id.

### Writing a map back

A tool that changes a map (an editor, or a tool that pulls a map from another system) writes the block in one
form, so that a change shows as a small difference:

- the `map` line and its properties, then the lanes, then the cards, then the links, each in the order the data
  holds them, with a blank line between cards;
- two spaces for each level of indentation;
- a card's properties in the order `desc`, `req`, `refs`, `mockup`, `source`, `map`, `entry`, `exit`, then its
  conditions in their order, then its content, actions and outcomes in their own order;
- each text on one line, and settings left out where they have their default value.

It changes only what was changed, and keeps the order of everything else. A `%%` comment on the line before a
declaration is kept with that declaration; other comments may be lost.

### Editing on a canvas

An editor works on the data and shows it as the canvas, so that what the editor shows is what the renderer draws.

- Dragging a card moves it to the nearest free cell, or half cell, and writes its `@`. A card can't be dropped
  where another card is.
- Drawing from a card, or from one of its actions, outcomes or conditions, to another card makes a link from it.
- Changing a card's name, description, requirements or content changes the data, and the block written back.
- Ids are made from names when things are created and don't change after, whatever the name becomes
  ([Addresses](#addresses)).
- To draw its handles over the canvas (a selected card's outline, its ports, a line being drawn) and to turn a
  point into a cell, an editor asks the renderer where it put everything: the canvas's size, the width of a
  column and the height of a row, the lane header's width, each lane's top, height and rows, each card's box,
  cell and lane (and whether the renderer placed it), each action's, outcome's and condition's row on its card,
  where the card's own links (from no port) leave it (to a later column, the same column and an earlier one), and
  each line's points and label. These are the renderer's own pixels, so they always match what it draws.

## Cards kept elsewhere

A map is self-contained: every card is written in full in its block. A card can still come from another system,
where it is kept so that several maps, or several mockups, can use it. Its `source` names that record. A tool that
pulls the map from the system fills the card in from the record, and one that pushes the map back sends the card's
changes to the record.

Placing a shared card in a map without writing it out is a planned extension, reserved now so that nothing written
today conflicts with it:

```
use <reference> [as <id>] [@ <column>,<row>] [in <lane>]
```

`use` places the card kept at `<reference>`, under the id `<id>` in this map (the record's own id when left out).
Its kind, name, content and requirements come from the record; the map says only where it sits and how it is
linked. Renderers that don't support `use` yet report it and draw a placeholder card.

## Addresses

Every card, and everything on it, has an address, so that a mockup, a document or another map can refer to it:

| Address | Names |
| --- | --- |
| `<map>/<card>` | A card: `newsletter-signup/signup`. |
| `<map>/<card>.<item>` | A field, info, list, group, action or outcome on the card, including one inside a list or group: `newsletter-signup/signup.email`, `newsletter-signup/signup.subscribe`. |
| `<map>/<card>#<n>`, `<map>/<card>.<item>#<n>` | A requirement, by position or by its id in place of `<n>`: `newsletter-signup/validate#2`. |

A card with a `source` also has that reference as an address outside the map, which stays the same in every map
that uses it.

Renaming a card's name or an item's label keeps its address. Changing an id changes the address, so an id **must
not** change once something refers to it.

## Checks

An interaction map **must** have:

- a `map` line first, with an id unique in the project space;
- unique card ids in the map, and unique ids for everything on each card;
- a known kind on every card; content, `action` and conditions only on UI elements, `outcome` only on processes and flows,
  `map` only on flows and on every flow, and no `entry` or `exit` on an actor;
- for a flow card whose map is among the maps checked, every outcome naming one of that map's exits;
- a known type on every field and info, and a known form on every list; only `field`, `info`, `action`, `req` and
  `empty` inside a list, and only `field`, `info` and `req` inside a group;
- a lane on every card when the map has lanes, naming a declared lane, and none when it has none;
- no two cards in the same place ([Placement](#placement));
- every link naming cards, actions, outcomes and conditions that exist, with `->` or `~>`;
- no link both from an outcome and marked `success` or `failure` differently from it, nor from a `needs` or
  `loads` condition and marked `success`;
- every reference well-formed, and every path reference (`file:` or bare) an existing file of the project space.
  Ids in other systems are checked only where the tool knows that system.

These are reported, since each is usually a gap in the map:

- a card nothing links to or from;
- a declared action or outcome that starts no link, and a condition with nowhere to go (when it isn't met, can't
  be retrieved, or is true);
- a process with no link leaving it, or a process that only links to processes and never reaches a UI element;
- a link from an actor to anything but a UI element (a person reaches a process only through something they use);
- a delivery (`~>`) that doesn't reach an `email`, `sms` or `notification`;
- a `form` with no field, or a list or group with nothing inside it;
- a card the renderer had to place;
- a flow card whose map (a map id or `file:` reference) isn't among the maps checked, and an exit of a sub-map
  that the flow card standing for it has no outcome for;
- maps whose flow cards lead back to the map holding them (allowed, but reported).

## Grammar

```
map         = map-decl { lane-decl | card-decl | use-decl | link } ;
use-decl    = "use" reference [ "as" id ] [ "@" coord "," coord ] [ "in" id ] NL ;   (reserved)
map-decl    = "map" id name NL { INDENT map-prop NL } ;
map-prop    = "intro:" text | "actions:" ( "rows" | "labels" ) | "content:" ( "key" | "all" | "hidden" )
            | "source:" reference ;
lane-decl   = "lane" id name NL ;
card-decl   = kind id name [ "@" coord "," coord ] [ "in" id ] NL { INDENT card-prop } ;
card-prop   = "desc:" text NL
            | req-line
            | "refs:" reference { reference } NL
            | "mockup:" reference { reference } NL
            | "source:" reference NL
            | "map:" ( id | reference ) NL
            | "entry" NL
            | "exit" id NL
            | ( "needs" | "loads" | "when" ) id label NL { INDENT INDENT req-line }
            | field | info | action
            | "list" id label [ "table" | "gallery" | "list" ] [ "key" ] NL
                { INDENT INDENT ( field | info | action | req-line | "empty:" text NL ) }
            | "group" id label [ "key" ] NL { INDENT INDENT ( field | info | req-line ) }
            | "outcome" id label [ tone ] NL { INDENT INDENT req-line } ;
field       = "field" id label [ field-type ] [ "required" ] [ "key" ] NL { INDENT req-line } ;
info        = "info" id label [ info-type ] [ "key" ] NL { INDENT req-line } ;
action      = "action" id label NL { INDENT req-line } ;
req-line    = "req" [ id ] ":" text NL ;
link        = endpoint ( "->" | "~>" ) id [ ":" text ] [ tone ] NL ;
endpoint    = id [ "." id ] ;
kind        = "page" | "panel" | "form" | "dialog" | "message" | "email" | "sms" | "notification"
            | "process" | "flow" | "actor" ;
field-type  = "text" | "long-text" | "email" | "password" | "number" | "money" | "date" | "time"
            | "choice" | "multi-choice" | "toggle" | "file" | "search" ;
info-type   = "text" | "number" | "money" | "date" | "time" | "status" | "image" | "link" ;
tone        = "success" | "failure" ;
coord       = digit { digit } [ ".5" ] ;
id          = lower { lower | digit | "-" } ;
name        = label = '"' { char } '"' ;
reference   = [ system ":" ] ( token | '"' { char } '"' ) ;
system      = lower ( lower | digit | "-" ) { lower | digit | "-" } ;
```

`INDENT` means one level deeper than the line above it; the grammar shows the nesting, and the rules in
[The language](#the-language) say how far each level is indented.
