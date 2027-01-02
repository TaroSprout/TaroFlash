---
name: scout
description: Get the top of a Notion epic's `Next` ready to build, by talking through the undecided questions in an entry's way, or any foggy part you name. Open-ended: it starts with a real opinion, suggests entries when `Next` runs thin, and records each decision as it lands. No code. Trigger on `/scout <epic>`, `/scout <epic> <topic>`, "clear the fog on <epic>", "what's still foggy in <epic>". `/scout` picks what to talk about where `/jam <epic>` starts from your prompt and can change code; `/build <epic>` wins when the epic already has something buildable, and `/architect` for an ideal-shape audit or greenfield design. User-invoked only.
disable-model-invocation: true
argument-hint: '<epic> [<topic>]'
arguments:
  - name: epic
    description: The Epic Board epic, by name or URL, whose `Next` gets ready to build. Required.
  - name: topic
    description: The foggy part to talk about, in your own words. Without it, the skill starts from the first `Next` entry that talk can move closer to ready.
lastUpdated: 2027-01-01T00:00:00Z
---

Get the top of the epic's `Next` ready to build, by talking through the [topic](../epic/read.md#fog) of fog
in an entry's way, until `/build` could pick it up or what's left needs more than talk. How the
conversation gets there is up to you, and the user can wander off the entry.

## Args

- **`<epic>`**: a leading URL, or the longest run of leading words that names an epic. →
  [Resolve the epic](../epic/core.md#resolve-the-epic).
- **`<topic>`**: everything after the epic.

## Pick

- **[Start the job](../job/core.md#start).** It never [claims](../job/core.md#claim), so it makes no
  code change, worktree, build record, or PR.
- **[Check for merged builds](../epic/core.md#merged-builds) first, once a session**, leaving any close you
  dispatch in the background.
- **Dispatch one subagent** with [`topic.md`](./topic.md) verbatim, filling only `<epic-url>`, `<base>`,
  `<topic>` — as the user gave it, or `none` — `<taken>` — one line per area another job touches, or
  `none` — and `<merged>` — the `TARO-<ID>` and URL of each merged record that check found, or `none`.
- **[Name the session](../job/core.md#name-the-session)** after the topic it picks.
- **When it suggests entries instead**, talk them over, and the user chooses what goes in `Next`.
- **When it finds neither**, tell the user why and what they can do about it.

## Talk

- **Open with the [ready-to-try line](../epic/core.md#ready-to-try), once a session, then the topic and
  your real opinion on it**, built on the user's own undecided ideas or saying why not. When the topic they
  asked for waits on something, say that first.
- **Reply to what the user said**, and make the small calls yourself, in passing.
- **Ask at most one question a message, and never list or count the open decisions.**
- **Go back to the same subagent** for anything its summary doesn't hold, and to gather for a new idea
  before you answer on it.
- **Raise which system owns a piece only when it's unclear or would change what the user gets.**
- **Sketch a rough design for an entry that has none when the talk gets there**, never a perfect one.
- **Leave a neighbour's part to its own epic** per [Ownership](../epic/read.md#ownership).
- **Park what talk can't settle**, such as how something looks, in `Fog` with what it waits on, and move on.

## Record

- **Record each thing as it settles**, on the entry or not, in the background, per
  [Keep the epic in sync](../epic/core.md#keep-the-epic-in-sync), along with each question you parked and
  each misfiled bullet the subagent reported.
- **Say what you recorded in a few words, and never ask whether to record it.**

## Move on

- **When the topic is settled or parked, put `scouted` in front of it in the session's title**, such as
  `The Run: scouted box row`, which tells other jobs it is free. Do the same whenever the user ends the
  session.
- **Name the new `Sign-off` items that wait on the user's check, then offer the next topic.** Never
  check one yourself.
- **On a yes, [check for overlap](../job/core.md#overlap) again**, then have the same subagent pick again,
  telling it what moved and what is taken now, and rename the session after the new topic.
