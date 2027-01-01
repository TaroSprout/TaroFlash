---
name: scout
description: Clear one patch of a Notion epic's fog in conversation, so `/build` has something to build. It picks the related undecided questions that one idea would settle and talk can answer now, opens with a rough shape to react to, redraws it as you talk, agrees which system each piece belongs to, plays the result back for sign-off, and writes it to the epic. One patch a run, never a list of decisions, and no code. Trigger on `/scout <epic>`, `/scout <epic> <patch>`, "clear the fog on <epic>", "what's still foggy in <epic>". `/scout` brings the topic and has an end where `/jam <epic>` is open-ended and you bring the topic; `/build <epic>` wins when the epic already has something buildable, and `/architect` for an ideal-shape audit or greenfield design. User-invoked only.
disable-model-invocation: true
argument-hint: '<epic> [<patch>]'
arguments:
  - name: epic
    description: The Epic Board epic, by name or URL, whose fog gets cleared. Required.
  - name: patch
    description: The foggy part to talk about, in your own words. Without it, the skill picks the patch that blocks the most work among those talk can settle.
lastUpdated: 2027-01-01T00:00:00Z
---

## Args

- **`<epic>`**: a leading URL, or the longest run of leading words that names an epic. →
  [Resolve the epic](../epic/core.md#resolve-the-epic).
- **`<patch>`**: everything after the epic. → [Fog](../epic/read.md#fog) says what a patch is.

## Pick a patch

1. **[Start the job](../job/core.md#start).** This job never [claims](../job/core.md#claim), so it
   stays read-only and makes no worktree, build record, or PR.
2. **Close merged builds** by dispatching [the epic agent](../epic/core.md#the-epic-agent), and wait
   for it.
3. **Dispatch one subagent** with [`patch.md`](./patch.md) verbatim, filling only `<epic-url>`,
   `<base>`, `<patch>` — as the user gave it, or `none` — and `<taken>` — one line per area another
   job touches, or `none`. Never mention a later step to it.
4. **When it found no patch**, give the [ready-to-try line](../epic/core.md#ready-to-try), pass on
   its reason and what the user can do about it, have the epic agent move any misfiled bullet it
   reported, then end the run. Otherwise hold misfiled bullets for the next dispatch.
5. **Name the session** after the patch, per [Claim](../job/core.md#claim), with `scout` as its kind.

## Open

**Start with the [ready-to-try line](../epic/core.md#ready-to-try)**, once a run.

**When the patch the user asked for isn't under `Talk`, say first what it waits on, or that they put
it off.**

**Open with the patch, not its questions**: what this part of the feature is, what is already fixed
around it, the user's own undecided ideas about the same things, named as theirs, and what is murky, in
a few lines. Then give one rough shape to react to that builds on those ideas or says why it doesn't,
and say nothing about fog that touches none of the same things.

## Talk

- **Every message moves the whole shape forward**: take what the user said and redraw the shape with
  it.
  - Bad: `Next question: does the stall restock daily or weekly?`
  - Good: `So the stall is a treat, not a shop: three things, gone by morning. Right feel?`
- **Make the small calls yourself** and mention each in passing.
- **Ask at most one question a message**, and only when the shape hinges on it.
- **Never list the open decisions or say how many are left.**
- **Hold a side question for `Fog` without comment**, unless the patch can't settle without it or the
  user asked it, which [gets an answer](../job/core.md#what-the-user-says).
- **When the patch grows too big for one sitting, split it**: keep the half you are on, and hold the
  other for `Fog`.
- **Send a question about how something looks or moves to a mock, never settle it in chat**: name the
  mock needed, and settle the rest of the patch.
- **Leave a neighbour's part to its own epic** per [Ownership](../epic/read.md#ownership).
- **Ask the pick subagent for anything about the epic or the code its summary doesn't hold.**
- **When a new idea comes up, have the pick subagent gather for it before you answer on it.**

## Too deep

When the user says the patch can't be settled yet:

1. **Send the epic agent** each question that is too deep, with what it waits on, and anything already
   agreed. Ask what it waits on when the user hasn't said, unless they are putting it
   off. Wait for the agent.
2. **Offer another patch**, telling the pick subagent what moved and asking it to pick again with
   `<patch>` as `none`. On a yes, rename the session after it and [open](#open) it. On a no, or when none is
   left, end the run as [Write it up](#write-it-up) does.

## Settle the homes

Once the shape holds, propose where each piece of the patch lives, and talk it through:

- **A home is three things**: the system that owns the piece, whether that system exists already or is
  new, and what the piece must not know about.
- **Settle a home whenever two builds could reasonably put the piece in different places.**
- **Leave file names, types, internals, and the order of work to `/build`.**
- **Say it in plain product terms, never technical ones.**
  - Bad: `Paging state goes in a composable the box scene injects.`
  - Good: `The box turns its own pages. A card never knows which page it's on.`

## Play it back

When the shape and its homes hold, describe the whole patch in one short paragraph, then each home in
one line, and [stop](../job/core.md#stops) for a yes. Anything else is more talk, then another playback.

## Write it up

1. **Send the approved patch to the epic** per
   [Keep the epic in sync](../epic/core.md#keep-the-epic-in-sync): how it hangs together, each
   piece's home, each decision, each `Fog` question it clears, and each question you held, marked as
   open.
2. **Relay the agent's edits**, leaving out what it added to `Fog`, and ask the user to check each new
   item that waits on them, naming its tab. Never check one yourself.
3. **End the run.** Rename the session with `scouted` in place of `scout` as its kind, such as
   `EPIC-88 scouted: box row`, which tells other jobs the patch is free. There is nothing to
   [close](../job/core.md#close), and the next patch is a new run.

When the user ends the run before the playback, send only what they agreed to and the questions you
held, then end it the same way.
