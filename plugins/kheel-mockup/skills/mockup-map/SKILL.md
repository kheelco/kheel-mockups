---
name: mockup-map
description: Creates or revises an interaction map, the UI elements, processes and branching outcomes of a flow, written as a block in Markdown. Use when asked to map a flow, its paths or its options.
---

# mockup-map — map how a person moves through UI elements

Mockups show screens one at a time, and a sitemap shows how the pages hang together. An **interaction map** sits
between the two. It shows the **UI elements** a person uses (a form, a panel, a message, an email, a whole page),
the **processes** the system runs between them, and the **links** that join them, including the branches a
process takes when it succeeds or fails. It is like a robustness diagram whose boundaries are screen elements.

Use it when the user asks to map a flow or an interaction: "create a map for a login flow that includes 2FA (if
activated)", "map the registration flows, including validation", "for this use case, map the user interaction,
and give options if there's more than one way". To build a screen, use `mockup-create`; for the application's
pages as a whole, use `mockup-sitemap`. To draw a map as an image, use `mockup-map-image`; to publish maps as a
page people can click through, use `mockup-map-publish`.

What a map is, and isn't:

- It maps **what can be reached from what**, not one person's experience: it is not a user journey, and has no
  feelings, goals or stages. Every branch a person or the system can take belongs on it.
- A UI element stands for something a person sees and uses, not for how it looks: *the signup form* is one
  element whether it appears in a footer, a page or a dialog. Each element carries a description, its key content
  and its requirements, so that a mockup made later knows what it must show.
- The map is independent of the design system and of mockups. Mockups may refer to its elements; it may list
  the mockups that show an element.

## 1. Gather what the flow must cover

1. Find the project space (the folder holding `design-system/` and the mockups), if there is one. Maps live in
   Markdown files anywhere outside `design-system/`: in the folder of the area they cover, or in `maps/` at the
   project space's root. Without a project space, save where the user asks, or in a scratch folder.
2. If a map of this flow exists, read it and revise it, keeping its map id, card ids and item ids, since other
   things refer to them.
3. Read what the user points to: a use case, a brief, requirements, the application's source, existing mockups or
   the sitemap. Note the requirement and use-case numbers in the project's own terms, for `refs` and `req`.
4. Note what the ask leaves open (whether a step exists, what happens on an error) for your report; don't invent
   policy. Where the usual answer is clear (an invalid form shows its errors on the form), use it and say so.

## 2. Work out the flow

Go through the flow as the person meets it, then as the system handles it:

- **Where it starts.** The UI element the person starts from (a page, a link in an email). An `actor` card is
  optional, for a map with more than one kind of person.
- **Each UI element** the person sees, with its key content: the fields they fill in, the information they read,
  the lists they browse, and the actions they can take.
- **Each process** the system runs between elements: validates, saves, sends, decides. Give every process its
  **outcomes**. A process that can fail has a `failure` outcome, and every outcome leads somewhere.
- **Conditions on an element.** What must hold before an element shows (signed in, a member, the record found),
  data it retrieves, and branches it takes instead of showing are written on the element itself as `needs`,
  `loads` and `when` ([Conditions](#conditions)), each with a link to where the person goes.
- **Decisions between steps** are processes. "2FA if activated" is a process *Check two-factor setting* with
  outcomes *On* and *Off*, each leading on; an optional step is a branch, not a footnote. A check many elements
  share can be a process in front of them, rather than a `needs` on each.
- **Deliveries.** What is sent and reaches the person later, elsewhere (an email, a text, a notification), is a
  delivery (`~>`) to an `email`, `sms` or `notification` card, usually in its own lane.
- **Recovery.** Where the person goes after each failure: back to the form with errors, to a message with a way
  out, to support. A failure with nowhere to go is a gap.

**Sub-flows.** A sub-flow that stands on its own and is reached from more than one place (resetting a password,
verifying an email address, paying, inviting someone) gets its own map, and appears in the others as one `flow`
card (see *Sub-maps* below). Split one out when it would crowd the map, or when another map already has it; if
it doesn't have a map yet, write it in the same file. Don't leave a sub-flow as a dead-end page standing for it.

Then look for **missing flows**, which is much of a map's value. For each element and process ask:

- Can it fail, time out or be refused (wrong password, expired link, locked account, no permission, nothing
  found)? Where does the person go then?
- Is there more than one way in (a link in an email, a direct address, from another flow) or out (cancel, skip,
  sign out, give up halfway)?
- Is the person signed in, and does the flow differ for someone who isn't, or who already has an account?
- Does a list have an empty state? Does a form keep what was entered after an error?
- Does a delivery have a path for when it never arrives (send again)?

Add what is clearly part of the flow. List the rest as open questions in your report; don't add a branch the
product may not have without saying so.

**Options.** When the flow could reasonably work in more than one way (verify the email before or after the
account is created; 2FA by app or by text), or the user asks for options, write each as its own map in the same
Markdown file: ids `<base>-a`, `<base>-b`, names starting *Option A:*, *Option B:*, with a short paragraph above
each saying how it differs, and a recommendation after them. Keep the cards they share identical, with the same
ids, so the maps compare cleanly.

## 3. Write the block

A map is a fenced block with the info string `interaction-map`, one map per block, with any prose around it. A
file may hold several. Everything the canvas shows is in the block. For example:

````markdown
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
  req: An address already subscribed is told so, not registered again.
  outcome ok "Valid" success
  outcome invalid "Errors" failure

message sent "Check your inbox" @ 2,0 in web
  info address "The address it was sent to"

email confirmation "Confirmation email" @ 2,0 in inbox
  req: The link expires after 48 hours.
  action confirm "Confirm subscription"

process activate "Confirm subscription" @ 3,0 in system
  outcome ok "Confirmed" success
  outcome bad "Expired or invalid" failure

message subscribed "You're subscribed" @ 4,0 in web
message failed "Link expired or invalid" @ 4,1 in web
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
````

### The language

The block is line-based. A line is a **declaration** (the map, a lane, a card or a link) or, indented under one,
a **property**; a property may have properties of its own, indented further. Indent with two spaces a level.

- `%%` starts a comment to the end of the line. Blank lines are ignored.
- **Ids** are lowercase letters, digits and hyphens, starting with a letter. Card ids are unique in the map; the
  ids of everything on a card (including inside its lists and groups) are unique on that card.
- **Names** and **labels** are in double quotes (`\"` for a quote). A **text** value runs to the end of the line,
  and continues on following lines indented further. Text is plain, not Markdown.
- The `map` line comes first; the rest may come in any order. Write lanes, then cards, then links.

**Map.** `map <id> "<name>"`, with optional properties: `intro: <text>`; `actions: rows | labels` (declared
actions and outcomes drawn as rows on their cards, the default, or as labels on their lines); `content: key | all
| hidden` (how much content cards draw); `source: <reference>` (the record in another system it is kept in). The
map id is unique in the project space.

**Lanes.** `lane <id> "<name>"`: optional horizontal bands, one per channel or place (*Website*, *Email inbox*,
*Mobile app*, *System*), top to bottom in the order declared. Once there is one, every card names its lane with
`in <lane>`.

**Cards.** `<kind> <id> "<name>" [@ <column>,<row>] [in <lane>]`. The kinds:

| Kind | For |
| --- | --- |
| `page` | A whole page or screen. |
| `panel` | A part of a page that stands on its own: a summary, a list, a sidebar. |
| `form` | Something the person fills in and submits. |
| `dialog` | A surface opened over another. |
| `message` | A notice, confirmation or error the person reads. |
| `email`, `sms`, `notification` | Something the person receives. |
| `process` | Something the system does: validates, saves, sends, decides. |
| `flow` | Another map, drawn as one card: a sub-flow mapped on its own. |
| `actor` | Optional: who starts the map. Has only `desc`. |

The first eight are UI elements. A card's properties, all optional, in this order:

| Property | Holds |
| --- | --- |
| `desc: <text>` | One or two sentences: what the element is for, or what the process does. |
| `req [<id>]: <text>` | A requirement, one per line, most important first. `req R2: …` gives it an id others can cite; otherwise it is numbered by position. |
| `refs: <reference>…` | What the card serves: use cases, tickets, requirements kept elsewhere. |
| `mockup: <reference>…` | The mockups that show this element. |
| `source: <reference>` | The record in another system the card is kept in. |
| `map: <map-id>` | The map a `flow` card stands for. Required on flows, and only there. |
| `entry` | Marks where the map starts when a flow card in another map leads into it. |
| `exit <exit-id>` | Marks a card where the map ends and hands back, naming that way out. |
| `needs`, `loads`, `when` | Conditions taken before the element shows (below). UI elements only. |
| `field`, `info`, `list`, `group` | Content (below). UI elements only. |
| `action <id> "<label>"` | Something the person does: a button, a link, a submission. UI elements only. |
| `outcome <id> "<label>" [success\|failure]` | A way a process or a flow can end. Processes and flows only. |

Conditions, content items, actions and outcomes may carry `req` lines of their own, indented under them.

### Conditions

A UI element can say what must hold before it shows, and where the person goes when it doesn't:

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

- `needs <id> "<label>"`: must be true for the element to show; its link is where the person goes when it isn't.
- `loads <id> "<label>"`: data the element retrieves; its link is where they go when it can't be retrieved.
- `when <id> "<label>"`: a branch; its link is where they go when it is true.

They are taken in the order written: the first `needs` not met, `loads` that fails or `when` that is true sends the
person along its link; otherwise the element shows. Labels are plain text. Each is a port, linked like an action,
with an id unique on the card. Links from `needs` and `loads` are failures; a `when` link has no tone unless it
gives one. They are written first among the card's items and drawn as tinted rows at the top of its content, with
`actions: rows` or `labels`.

**Content** is the key content, not every label on the screen: enough that a reader knows what the element is for
and a mockup knows what it must show. State every item, however many; the card decides what to draw.

- `field <id> "<label>" [<type>] [required] [key]`: something the person enters. Types: `text` (default),
  `long-text`, `email`, `password`, `number`, `money`, `date`, `time`, `choice`, `multi-choice`, `toggle`,
  `file`, `search`.
- `info <id> "<label>" [<type>] [key]`: a key piece of information the person reads. Types: `text` (default),
  `number`, `money`, `date`, `time`, `status`, `image`, `link`.
- `list <id> "<label>" [table|gallery|list] [key]`: a collection. Indented under it: what each item shows
  (`field`s and `info`s, a table's columns), what can be done to one item (`action`s), and `empty: <text>`.
- `group <id> "<label>" [key]`: related fields and infos under one label, as a section of a long form. Indented
  under it: `field`s and `info`s.
- `key` marks what matters most. With `content: key` (the default) a card draws its `key` items if any are
  marked, otherwise all its content if it has five items or fewer, or the first four; one summary row (*+7 more
  fields*) stands for the rest. A group is drawn as one row with a count unless it, or something in it, is
  `key`. Actions and outcomes are always drawn. Mark `key` on long forms rather than leaving fields out.

**References** (`refs`, `mockup`, `source`) are either `<system>:<id>` (an id in another system: `kheel:mk_8Q2c`,
`linear:ABC-142`; the system name is at least two characters) or a path relative to the Markdown file
(`file:mockups/home.xml`, or just `mockups/home.xml`). No spaces; quote an id that has them
(`jira:"Signup flow"`).

**Links.** `<from>[.<port>] -> <to> [: <label>] [success|failure]` is a step: the person acts, or a process hands
over. `<from>[.<port>] ~> <to> [: <label>]` is a delivery, reaching the person later elsewhere. The port is an
action, outcome or condition on the `from` card (including an action inside a list); a link from a port takes its label and
tone unless it gives its own. `success`/`failure` marks a link that isn't from an outcome. Links run one way, in
the direction people move; going back with the browser isn't recorded. Declaring actions is optional: a map can
put them on the lines alone (`signup -> validate : Subscribe`).

### Sub-maps

A `flow` card stands for another map, so a map can show a sub-flow without drawing its steps:

```
flow reset "Reset a forgotten password" @ 1,1 in web
  map: password-reset
  outcome changed "Password changed" success

signin.forgot -> reset
reset.changed -> signin : sign in with the new password
```

- `map:` is the sub-map's id (a bare value here is a map id, not a path), `file:<path>#<map-id>` for a map in a
  given file, or an id in another system (`kheel:dg_41Fz`).
- In the sub-map, mark the card it starts at with `entry` (otherwise it starts at its first card), and each card
  it ends on with `exit <exit-id>`. Give the flow card one `outcome` per exit, with the same id, and link each
  outcome on in the parent map. A flow card with no outcomes stands for a map that doesn't hand back.
- Write the outcomes on the flow card even though the sub-map has the exits: each block stays self-contained,
  and the check compares the two.
- Maps may stand for each other (sign-in and password reset do). The check reports it, but it is allowed.

### Placing cards

Cards sit on a grid of columns and rows from `0,0` at the top left; lines are routed automatically between them.

- Columns run the way people move, left to right: start at column 0 and give each step the next column.
- Put the success path on row 0 and failures and alternatives on the rows below it. A line back to an earlier
  column is fine; it leaves from the card's left side.
- With lanes, rows count from the top of each lane, so a process in the *System* lane can share a column with the
  element it serves. Put a delivery's card in the column after what sends it.
- `@ 2.5,0` sets a card between two columns. Two cards in one lane must not share a cell or overlap at a half.
- A card without `@` is placed for you, one column right of the card that first links to it. Pin every card in a
  finished map; leave positions out only for a quick sketch.

## 4. Check it

Run the check from this skill's folder (it needs Node 18 or later):

```sh
node <skill>/scripts/map-check.mjs <file.md | folder>…
```

It reports, with file and line, what doesn't parse and what breaks the rules (duplicate ids, a link to a card or
port that doesn't exist, two cards in one place, a lane missing, a path reference to a file that doesn't exist, a
map id used twice, a flow card with an outcome its sub-map has no exit for), and exits 1 if there are any.
Give it the whole project space (a folder) so that flow cards find the maps they stand for. Fix every error. It also reports **gaps**, as warnings: a card
nothing links to or from, an action or outcome that starts no link, a condition with nowhere to go, a process that never reaches a UI element, a
delivery that doesn't reach an email, text or notification, a form with no field, a card it had to place, a
flow card whose map isn't found, a sub-map exit the flow card has no outcome for. Each
is usually a missing flow: fix it, or say in your report why it stands. `--json` prints the maps as data instead.

To look at a map, draw it with `mockup-map-image` if that skill is installed, and look at the picture: the check
tests structure, not whether the layout reads well.

## 5. Report

Say where the map is, what it covers, the gaps you closed, the questions left open (as a short list), and for
options which you recommend and why. Offer to draw it (`mockup-map-image`) or publish it as a page
(`mockup-map-publish`).

## The map as data

Tools that edit maps on a canvas, or move them to and from another system, hold a map as data rather than text:
`assets/interaction-map.js` in this skill reads (`parse`), checks (`check`), writes back (`toText`) and draws
(`render`) the format, in Node or a browser. Text and data convert both ways without loss; `toText` writes the
block in a canonical form (two-space indents, defaults left out, properties in the order above), so a map written
back by a tool may be laid out differently from the original but means the same.
