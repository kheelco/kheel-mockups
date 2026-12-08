# Tutorial: interaction maps for signing in and registering

Mockups show screens one at a time. An **interaction map** shows how a person moves between them: the UI elements
they use (a form, a page, a message, an email), the processes the system runs in between, and where each process
goes when it succeeds or fails. This tutorial maps how people sign in to **Shelf**, the office book-lending app from
the [mockups tutorial](README.md), and how they register. Along the way you find the gaps in a flow, split a
sub-flow out into a map of its own, compare two ways of registering, and publish the maps as a page your team can
click through.

On the way you use the three map skills in the `kheel-mockup` plugin:

| Step | What you do | Skill |
| --- | --- | --- |
| [1](#1-map-the-sign-in-flow) | Map signing in, with two-factor authentication for accounts that have it on | `mockup-map` |
| [2](#2-close-the-gaps) | Find the dead ends and close them | `mockup-map` |
| [3](#3-split-out-a-sub-flow) | Move password reset into a map of its own | `mockup-map` |
| [4](#4-compare-options-for-registering) | Map two ways of registering, and pick one | `mockup-map` |
| [5](#5-draw-images-with-mockup-map-image) | Draw the maps as images for a document | `mockup-map-image` |
| [6](#6-publish-with-mockup-map-publish) | Publish them as one interactive page | `mockup-map-publish` |

The prompts below are the ones to type, and the pictures show what came back. Your maps won't match exactly, and
that's fine: the steps are the same.

> **Allow about 30 minutes.** Each step builds on the one before, but you can stop after any of them.

## Before you start

You need a Claude Code session in the cloud with the `kheel-mockup` plugin, as set up in steps
[1 to 3 of the mockups tutorial](README.md#1-create-a-repository). Maps don't need a design system, so you can
start here without doing the rest of that tutorial. If you did it, the maps go beside the mockups in
`mockups/maps/`.

Check the map skills are there:

> Which interaction map skills do you have?

Claude should list `mockup-map`, `mockup-map-publish` and `mockup-map-image`.

**What a map is, and isn't.** A map shows what can be reached from what, including every failure and way out.
It isn't a user journey, so it has no feelings, goals or stages. A UI element stands for what a person sees and
uses, not for how it looks: *the sign-in form* is one element whether it's a page or a dialog. Each element
carries its key content and its requirements, so a mockup made from it later knows what it must show.

## 1. Map the sign-in flow

> Create a map for signing in to Shelf, including two-factor authentication if the account has it turned on.
> Members use an authenticator app, and can use a recovery code if they've lost it. Put it in `mockups/maps`.

Claude uses **`mockup-map`**. It works through the flow as the person meets it, then as the system handles it:

- the **UI elements**, each with its key content (*Sign in* has the email, password and *Keep me signed in*
  fields, and two actions);
- the **processes** between them (*Check credentials*, *Verify code*), each with its **outcomes**, including the
  failures;
- **conditions** such as "two-factor if it's turned on", which become a process with an outcome for each answer
  (*Two-factor on?* is either *On* or *Off*);
- **deliveries**, meaning things that reach the person later somewhere else (the *Account locked* email);
- **recovery**, meaning where the person goes after each failure.

The map is a fenced block in a Markdown file, `mockups/maps/sign-in.md`, with any prose you like around it. It
is line-based, like Mermaid. Each card is written out in full, and placed on a grid with `@ column,row`. Links
are written last. Here is part of it:

````markdown
```interaction-map
map sign-in "Sign in"
  intro: Signing in with an email and password, then a code from an authenticator app for accounts that have two-factor on.

lane web "Website"
lane inbox "Email inbox"
lane system "System"

form signin "Sign in" @ 0,0 in web
  desc: The sign-in page.
  req: The same error is shown whether the email or the password is wrong.
  field email "Email address" email required
  field password "Password" password required
  field remember "Keep me signed in" toggle
  action submit "Sign in"
  action forgot "Forgot your password?"

process check "Check credentials" @ 1,0 in system
  desc: Checks the email and password, and counts failed attempts.
  req: Five failed attempts in 15 minutes lock the account for 15 minutes.
  outcome ok "Correct" success
  outcome wrong "Wrong email or password" failure
  outcome locked "Locked" failure

process twofa "Two-factor on?" @ 2,0 in system
  outcome on "On"
  outcome off "Off"
…
signin.submit -> check
check.wrong -> signin : error shown on the form
check.locked -> locked
check.locked ~> alert
check.ok -> twofa
twofa.off -> home
twofa.on -> code
…
```
````

- **Lanes** are optional bands, one for each place where steps happen (the website, the email inbox, the
  system).
- **Cards** are written as `<kind> <id> "<name>"`. The kinds are page, panel, form, dialog, message, email, sms
  and notification for UI elements, plus process, flow (step 3) and actor.
- **Links** are written as `from.action -> to`. Use `~>` for a delivery, and add `: label` to put text on the
  line. A link from a `failure` outcome is drawn in red, and one from a `success` outcome in green.

Ask to see it:

> Draw the map and send me the picture.

![The first draft of the sign-in map](images/maps-01-sign-in-draft.png)

Steps run left to right, the success path is along the top of each lane, and failures loop back or drop below it.
The renderer draws the lines itself, so you only place the cards.

## 2. Close the gaps

Claude checked the map before showing it to you. The skill includes a check script:

```
node <mockup-map>/scripts/map-check.mjs mockups/maps

✓ mockups/maps/sign-in.md — sign-in: 0 errors, 3 warnings
  warning mockups/maps/sign-in.md: signin.forgot starts no link.
  warning mockups/maps/sign-in.md: locked.reset starts no link.
  warning mockups/maps/sign-in.md: alert.reset starts no link.
1 map, 0 errors, 3 warnings
```

**Errors** break the rules, for example two cards with the same id, a link to a card that doesn't exist, or two
cards in one place. Claude fixes these before it shows you anything. **Warnings** are gaps, and each one is
usually a missing flow. In this draft, *Forgot your password?* and both *Reset your password* actions lead
nowhere. The check also reports a card nothing links to, a process that never reaches anything the person sees,
and a delivery that doesn't arrive as an email, text or notification.

The skill also looks for gaps that a script can't find, and asks about them. Can this step fail, time out or be
refused? Where does the person go then? Is there another way in or out? Does a delivery need a *Send it again*?
Claude adds what is clearly part of the flow, and lists the rest as questions for you. It doesn't invent policy:
the five-attempt lockout is in the map because the prompt or a requirement said so, or because Claude asked.

Password reset is a flow in its own right, so the next step closes all three gaps at once.

## 3. Split out a sub-flow

Password reset is reached from three places in this map. It will be reached from others too, such as the profile
page. Rather than draw it here, give it a map of its own, and show it in the sign-in map as one card:

> Close those gaps. Map password reset as its own flow in the same file, and show it in the sign-in map as a
> sub-map. After a reset the person should come back to sign in.

Claude adds a **flow** card. A flow card stands for another map, much as a process stands for something the
system does:

```
flow reset "Reset a forgotten password" @ 1,1 in web
  desc: Getting a reset link by email and choosing a new password, mapped on its own.
  map: password-reset
  outcome changed "Password changed" success

signin.forgot -> reset
locked.reset -> reset
alert.reset -> reset
reset.changed -> signin : sign in with the new password
```

The flow card's **outcomes** are the sub-map's ways out. In the new `password-reset` map, the card the person
starts at is marked `entry`, and the card the flow ends on is marked `exit changed`:

```
form request "Request a reset" @ 0,0
  entry
  …
message changed "Password changed" @ 5,1
  desc: Confirms the change and signs the person out everywhere else.
  exit changed
```

The outcomes are written on the flow card as well as in the sub-map, so each map stays self-contained and can
be read on its own. The check compares the two across files. An outcome with no matching exit is an error, and
an exit with no matching outcome is a warning:

```
✗ flow cards: 1 error, 0 warnings
  error   sign-in: flow reset has outcome "gave-up", but map password-reset has no exit "gave-up".
```

The sign-in map now has no dead ends. The flow card is drawn as a stack of cards, named after the map it stands
for:

![The sign-in map, with password reset as a flow card](images/maps-02-sign-in.png)

And password reset is a map of its own, with its `entry` and `exit` badges:

![The password reset map](images/maps-02-password-reset.png)

Split a sub-flow out when it's reached from more than one place, or when it would crowd the map. Paying,
verifying an email address and inviting someone are other typical examples.

## 4. Compare options for registering

Some flows can reasonably work more than one way. Ask for options, and the skill writes each one as its own map,
so you can compare them:

> Create a map for registering for Shelf, including validation. Anyone with a company email address can register.
> If there's more than one sensible way to do it, give me options.

Claude writes `mockups/maps/registration.md` with two maps. Each has a paragraph saying how it differs, and the
file ends with a recommendation. The cards the two options share keep the same ids, so they compare cleanly,
and *Already registered? Sign in* in both is a flow card for the sign-in map.

**Option A: verify the email first.** The person gives only their address and sets up the account from the link in
the email. Nobody has an account until the address is proven.

![Option A: the account is set up from the verification email](images/maps-03-registration-a.png)

**Option B: create the account, verify later.** The person fills in everything and is signed in at once, but a
*Verified?* check stops them borrowing a book until they've clicked the link.

![Option B: the account exists at once, and borrowing waits for verification](images/maps-03-registration-b.png)

Validation shows up as requirements on the fields (`req: Must be an address at the company's domain.`) and as
failure outcomes that loop back to the form with their errors. The recommendation is Option A for an office
library: every account belongs to someone with a company address, and nobody is left with a half-working
account. Reply with your choice:

> Go with option A. Remove option B.

## 5. Draw images with mockup-map-image

For a document, a ticket or a slide, you want a picture:

> Draw the sign-in and registration maps as PNGs.

Claude uses **`mockup-map-image`**, which turns every map in the files into an image, much as Mermaid or PlantUML
does:

```
node <mockup-map-image>/scripts/map-image.mjs mockups/maps/sign-in.md mockups/maps/registration.md --png

✓ mockups/maps/sign-in.svg
✓ mockups/maps/password-reset.svg
✓ mockups/maps/registration-a.svg
✓ mockups/maps/sign-in.png
✓ mockups/maps/password-reset.png
✓ mockups/maps/registration-a.png
```

The **SVG** is always written. It is self-contained, so it can be inlined in HTML or opened in a browser. The
**PNG** is drawn at twice the size. `--theme dark` draws on a dark background, and `--map <id>` draws a single
map. A map with errors isn't drawn. All the pictures in this tutorial came from this script.

In Markdown, put the image beside the block it was drawn from, so readers who can't render the block still see
the map: `![Sign in](sign-in.svg)`. The block is the source and the image is a snapshot, so redraw the image after
changing the map.

## 6. Publish with mockup-map-publish

Images can't show everything. A card draws its key content and a summary of the rest, and an image can't open a
card's details. For your team, publish the maps:

> Publish the sign-in and registration maps as one page.

Claude uses **`mockup-map-publish`**. Its script builds **one self-contained HTML page**, with the renderer and the
maps inside it:

```
node <mockup-map-publish>/scripts/map-page.mjs mockups/maps/sign-in.md mockups/maps/registration.md \
  --out <scratch>/maps-shelf.html --title "Shelf: signing in and registering"

✓ mockups/maps/sign-in.md — sign-in
✓ mockups/maps/sign-in.md — password-reset
✓ mockups/maps/registration.md — registration-a
✓ <scratch>/maps-shelf.html (3 maps, 62 KB)
```

It publishes the page as a **private claude.ai artifact** and gives you the link, and records it in
`mockups/PUBLISHED.md` so that the next publish updates the same page. Choose a map from the row at the top.
Click a card to highlight its links and list everything on it: its description, every field (including those the
card doesn't draw), its requirements, and where it leads and is reached from. On a flow card, the details link to
the map it stands for:

![The published page: the sign-in map, with the flow card's details](images/maps-05-page-sign-in.png)

Following the link opens the password reset map on the same page. Each map also has its own address (`#password-reset`):

![The password reset map on the published page, with a form's fields and requirements](images/maps-05-page-reset.png)

The **Checks** panel shows the same warnings as the check script, so reviewers can see any gap that's been left
open on purpose. **Show text** shows the map's block. When the maps change, ask Claude to republish them.

## What's next

- **Map your own flows.** These kinds of requests work well: "map the checkout, including payment failures";
  "for this use case, map the user interaction, and give options if there's more than one way"; "what's missing
  from this map?"
- **Mock up the elements.** A card says what a screen must show, so it's a good brief:
  "Mock up the *Set up your account* form from the registration map". Add `mockup: ../shelf/setup.xml` to the
  card, and the map links to the mockup.
- **Refer to an element from elsewhere.** Every card, field and requirement has an address, such as
  `registration-a/setup.password` or `sign-in/check#1`, which a mockup's specification or a ticket can cite.
- **Show the pages as a whole** with `mockup-sitemap`, which draws every page of the application and how they link
  together. A map zooms in on one flow, and a sitemap shows the whole application.

The format is described in full in the `mockup-map` skill's `SKILL.md`.
