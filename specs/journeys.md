# Journeys

## Purpose

Mockups show screens one at a time, and a sitemap shows how the pages hang together. A **journey** sits between
the two. It shows the path a person can take through the **UI elements** they use (a form, a panel, a message, an
email, a whole page), the **processes** the system runs between them, and the **links** that join them,
including the branches a process takes when it succeeds or fails.

A journey is like a robustness diagram whose boundaries are screen elements. A UI element stands for something a
person sees and uses, not for how it looks: *the newsletter signup form* is one element whether it appears in a
footer, a page or a dialog. Each element is an artefact in its own right. It carries a description and
requirements, and mockups may later refer to it by its address ([Addresses](#addresses)). Elements are not part of
the mockup mechanism, and a journey doesn't depend on the design system.

A journey is drawn as a **canvas**: cards for UI elements and processes, set out on a grid where the author puts
them, with lines between them that the renderer routes automatically.

## Where a journey lives

A journey is written as a fenced code block in a Markdown file, with the info string `journey`:

````markdown
Some prose about the signup flow.

```journey
canvas newsletter-signup "Newsletter signup"
…
```
````

- One block holds one canvas, and the block is self-contained: everything the canvas shows, including each card's
  description and requirements, is written in the block.
- A Markdown file **may** hold several blocks, with any prose around them. The prose isn't part of the journey.
- Journey files sit anywhere in the project space outside `design-system/`, as mockups do. The canvas id is
  unique across the project space.

## Example

The newsletter signup. A person fills in a form and submits it. A process validates it, returning to the form
with errors, or sends a confirmation email and shows a message. The email has a link that goes to a process,
which ends in a success message or a failure message.

```journey
canvas newsletter-signup "Newsletter signup"
  intro: From the signup form to a confirmed subscription.

lane web "Website"
lane inbox "Email inbox"
lane system "System"

form signup "Newsletter signup" @ 0,0 in web
  desc: Collects an email address for the weekly newsletter.
  req: The email address is required.
  req: The person can subscribe without signing in.
  action subscribe "Subscribe"
    req: Disabled while the submission is being sent.

process validate "Validate signup" @ 1,0 in system
  desc: Checks the address and registers it as pending.
  req: Rejects addresses that are not valid email addresses.
  req: An address already subscribed is told so, not registered again.
  outcome ok "Valid" success
  outcome invalid "Errors" failure

message sent "Check your inbox" @ 2,0 in web
  desc: Tells the person a confirmation link has been sent, and to which address.

email confirmation "Confirmation email" @ 2,0 in inbox
  desc: Asks the person to confirm the subscription.
  req: The link expires after 48 hours.
  action confirm "Confirm subscription"

process activate "Confirm subscription" @ 3,0 in system
  outcome ok "Confirmed" success
  outcome bad "Expired or invalid" failure

message subscribed "You're subscribed" @ 4,0 in web
  desc: Confirms the subscription and says when the first issue arrives.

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

The block is line-based, like Mermaid. A line is a **declaration** (the canvas, a lane, a card or a link) or, when
indented under a declaration, one of its **properties**.

- Indentation is spaces. A property is indented further than the declaration it belongs to. A property can have
  properties of its own (an action's requirements), indented further again.
- `%%` starts a comment that runs to the end of the line. Blank lines are ignored.
- **Ids** are lowercase ASCII letters, digits and hyphens, starting with a letter. A card id is unique in its
  canvas; an action or outcome id is unique on its card.
- **Names** and **labels** are in double quotes. Inside them, `\"` is a quote and `\\` a backslash.
- A **text** property's value runs from after its `:` to the end of the line, and continues on following lines
  indented further than the property, joined with a single space. Text is plain: Markdown inside it is shown as
  written.
- Declarations may come in any order, except that the `canvas` line comes first. Links are usually written last.

### Canvas

```
canvas <id> "<name>"
  intro: <text>
  actions: rows | labels
```

| Part | Holds |
| --- | --- |
| `id`, `name` | The canvas's identity, unique in the project space, and its heading. |
| `intro` | Optional: a sentence or two on what the journey covers. |
| `actions` | Optional: how declared actions and outcomes are drawn ([Actions and outcomes](#actions-and-outcomes)). `rows` (the default) or `labels`. |

### Lanes

```
lane <id> "<name>"
```

Lanes are optional. They are horizontal bands, one per channel or place where steps happen (*Website*, *Email
inbox*, *Mobile app*, *System*), drawn top to bottom in the order they are declared. Once a canvas declares a lane,
every card **must** name one with `in`. A canvas with no lanes is one open grid.

### Cards

```
<kind> <id> "<name>" [@ <column>,<row>] [in <lane>]
  desc: <text>
  req [<req-id>]: <text>
  refs: <reference> [<reference> …]
  mockup: <reference> [<reference> …]
  action <id> "<label>"
    req [<req-id>]: <text>
  outcome <id> "<label>" [success | failure]
    req [<req-id>]: <text>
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
| `actor` | Actor | Optional: who starts the journey (*Visitor*, *Member*). |

| Part | Holds |
| --- | --- |
| `id`, `name` | The card's identity in the canvas, and its name as people would say it. |
| `@ <column>,<row>` | Where the card sits ([Placement](#placement)). Optional. |
| `in <lane>` | Its lane, when the canvas has lanes. |
| `desc` | One or two sentences: what the element is for, or what the process does. |
| `req` | A requirement, one per line, in the order they matter. An optional id (`req R2: …`) lets something outside refer to it; without one, a requirement is numbered by its position. |
| `refs` | Optional: what the card serves (use cases, tickets, requirements kept elsewhere), as [references](#references) separated by spaces. |
| `mockup` | Optional: the mockups that show this element, as [references](#references) separated by spaces. |
| `action` | Something the person does on a UI element: a button, a link, a submission. UI elements only. |
| `outcome` | A way a process can end, with `success` or `failure` where it is one of those. Processes only. |

Actions and outcomes **may** carry requirements of their own, indented under them. An actor has only `desc`.

### References

`refs` and `mockup` point at things outside the journey: a mockup file in the project space, or a record in another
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
- A path is the short form of `file:`. A journey kept in a project space can use paths; one that comes from or
  goes to another system uses ids, and is written the same way otherwise.
- What a system name stands for (how `kheel:` or `linear:` ids are looked up) is up to the tool that reads the
  journey. A reference whose system the tool doesn't know is shown as written.
- A reference has no spaces. An id with spaces in it is written in double quotes: `jira:"Signup flow"`.

### Links

```
<from>[.<port>] -> <to> [: <label>] [success | failure]
<from>[.<port>] ~> <to> [: <label>]
```

A link says that the journey can go from one card to another.

- `->` is a **step**: the person acts, or a process hands over to what comes next. `~>` is a **delivery**:
  something is sent now and reaches the person later, in another place (an email, a text, a notification).
- `<from>.<port>` names the action or outcome the link starts from. A link from a bare card id starts from the
  card itself.
- `: <label>` is optional text shown on the line, to the end of the line except for a trailing `success` or
  `failure`. A link from a port takes the port's label unless it gives its own.
- `success` or `failure` marks a link that isn't from an outcome. A link from an outcome takes the outcome's.
- A port **may** start more than one link (a valid signup both shows a message and sends an email), and a card may
  be reached by any number of links.

Links run one way, in the direction the journey moves. Going back by the browser's own controls isn't recorded.

### Actions and outcomes

Declaring actions and outcomes is optional. A journey can be written with links alone, with the action on the
line:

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

The canvas's `actions` setting says how declared ones are drawn. With `rows`, each action or outcome is a row on
its card, and its links leave from that row. With `labels`, cards show no rows, and each link from a port carries
the port's label on its line, as an undeclared action does. Labels written on links are always drawn on the line.

## Placement

Cards sit on a grid of columns and rows, counted from `0,0` at the top left. Columns run in the direction the
journey usually moves, left to right.

- `@ <column>,<row>` puts a card in a cell. Halves (`2.5`) are allowed, to set a card between two others.
- With lanes, the row counts from the top of the card's lane. Each lane is as tall as its tallest row needs, and
  at least one row.
- Two cards **must not** share a cell, or overlap at a half step, in the same lane.
- A card without `@` is placed by the renderer. It takes the first free cell one column right of the card that
  first links to it, in its lane, at the same row or the nearest free row below. A card nothing links to takes the
  first free cell in column 0. The renderer reports each card it placed, so that the author can pin it.

Every card is drawn in one cell, centred, and smaller than the cell, so there is always a gutter between
neighbouring cards. The renderer chooses the cell's size in pixels, the same for every canvas.

## Drawing

### Cards

- A UI element is a card with a small, generic sketch of its kind (form fields and a button for a form, an
  envelope header for an email, an icon and lines for a message), its name, and its kind. The sketch says what
  kind of element it is, not how it looks, and is the same for every element of that kind.
- With `actions: rows`, a card's actions are rows below its name, each showing its label.
- A process is a compact dark node with its name, and its outcomes as rows when they are drawn as rows.
- An actor is a figure with its name.
- A card with requirements shows how many it has.
- Lanes are bands with their names at the left.

### Lines

Lines are routed by the renderer. The author never places them.

- Lines run horizontally and vertically, with rounded corners, and through the gutters between cells, so they
  never cross a card.
- A line leaves from its port's row when it has one, otherwise from the side of the card facing where it goes, and
  arrives at the side of the target facing where it came from. A line going back (to an earlier column) leaves and
  arrives by the top or bottom and runs in the gutter above or below the cards between.
- Lines from one port share their first stretch and then fork.
- Lines are styled by what they are: a step is solid, a delivery is dashed, a success is green and a failure red.
  A line ends in an arrow.
- Labels sit on their line, on its longest straight stretch, clear of cards and other labels.
- The same block always draws the same canvas.

### Reading a canvas

- Choosing a card shows its details: kind, lane, description, requirements, actions or outcomes with their
  requirements, refs and mockups, and the cards it leads to and is reached from. Its lines are highlighted and the
  rest dimmed.
- The canvas has a look of its own, neutral and the same in every project, like the sitemap's. It does not take
  the application's design system, and it follows the reader's light or dark setting.

## Addresses

Every card, action and outcome has an address, so that a mockup, a document or another journey can refer to it:

| Address | Names |
| --- | --- |
| `<canvas>/<card>` | A card: `newsletter-signup/signup`. |
| `<canvas>/<card>.<port>` | An action or outcome: `newsletter-signup/signup.subscribe`. |
| `<canvas>/<card>#<n>` or `<canvas>/<card>#<req-id>` | A requirement, by position or id: `newsletter-signup/validate#2`. |

Renaming a card's name keeps its address. Changing its id changes the address, so an id **must not** change once
something refers to it.

## Checks

A journey **must** have:

- a `canvas` line first, with an id unique in the project space;
- unique card ids in the canvas, and unique action and outcome ids on each card;
- a known kind on every card, `action` only on UI elements and `outcome` only on processes;
- a lane on every card when the canvas has lanes, naming a declared lane, and none when it has none;
- no two cards in the same place ([Placement](#placement));
- every link naming cards, actions and outcomes that exist, with `->` or `~>`;
- no link both from an outcome and marked `success` or `failure` differently from it;
- every reference well-formed, and every path reference (`file:` or bare) an existing file of the project space.
  Ids in other systems are checked only where the tool knows that system.

These are reported, since each is usually a gap in the journey:

- a card nothing links to or from;
- a declared action or outcome that starts no link;
- a process with no link leaving it, or a process that only links to processes and never reaches a UI element;
- a link from an actor to anything but a UI element (a person reaches a process only through something they use);
- a delivery (`~>`) that doesn't reach an `email`, `sms` or `notification`;
- a card the renderer had to place.

## Grammar

```
journey     = canvas-decl { lane-decl | card-decl | link } ;
canvas-decl = "canvas" id name NL { INDENT ( "intro:" text | "actions:" ( "rows" | "labels" ) ) NL } ;
lane-decl   = "lane" id name NL ;
card-decl   = kind id name [ "@" coord "," coord ] [ "in" id ] NL { INDENT card-prop } ;
card-prop   = "desc:" text NL
            | "req" [ id ] ":" text NL
            | "refs:" reference { reference } NL
            | "mockup:" reference { reference } NL
            | "action" id label NL { INDENT INDENT req-line }
            | "outcome" id label [ tone ] NL { INDENT INDENT req-line } ;
req-line    = "req" [ id ] ":" text NL ;
link        = endpoint ( "->" | "~>" ) id [ ":" text ] [ tone ] NL ;
endpoint    = id [ "." id ] ;
kind        = "page" | "panel" | "form" | "dialog" | "message" | "email" | "sms" | "notification"
            | "process" | "actor" ;
tone        = "success" | "failure" ;
coord       = digit { digit } [ ".5" ] ;
id          = lower { lower | digit | "-" } ;
name        = label = '"' { char } '"' ;
reference   = [ system ":" ] ( token | '"' { char } '"' ) ;
system      = lower ( lower | digit | "-" ) { lower | digit | "-" } ;
```
