---
name: scout
description: Find the topic in a Notion epic's fog most worth clearing, then talk it through until `/build` could pick it up. A topic is the related undecided questions that one idea would settle. It opens with a real opinion, records each decision in the epic as it lands, and carries on to the next topic if you want. No code. Trigger on `/scout <epic>`, `/scout <epic> <topic>`, "clear the fog on <epic>", "what's still foggy in <epic>". `/scout` picks what to talk about where `/jam <epic>` starts from your prompt and can change code; `/build <epic>` wins when the epic already has something buildable, and `/architect` for an ideal-shape audit or greenfield design. User-invoked only.
disable-model-invocation: true
argument-hint: '<epic> [<topic>]'
arguments:
  - name: epic
    description: The Epic Board epic, by name or URL, whose fog gets cleared. Required.
  - name: topic
    description: The foggy part to talk about, in your own words. Without it, the skill picks among the topics talk can settle, first one the current chapter waits on, then the one that blocks the most work.
lastUpdated: 2027-01-01T00:00:00Z
---

Find the [topic](../epic/read.md#fog) of fog most worth clearing, then talk it through with the user
until it's settled: `/build` could pick it up without asking anything the two of you covered. How the
conversation gets there is up to you.

## Args

- **`<epic>`**: a leading URL, or the longest run of leading words that names an epic. →
  [Resolve the epic](../epic/core.md#resolve-the-epic).
- **`<topic>`**: everything after the epic.

## Pick

- **[Start the job](../job/core.md#start).** It never [claims](../job/core.md#claim), so it makes no
  code change, worktree, build record, or PR.
- **Have [the epic agent](../epic/core.md#the-epic-agent) close merged builds in the background.**
- **Dispatch one subagent** with [`topic.md`](./topic.md) verbatim, filling only `<epic-url>`, `<base>`,
  `<topic>` — as the user gave it, or `none` — and `<taken>` — one line per area another job touches, or
  `none`.
- **[Name the session](../job/core.md#name-the-session)** after the topic it picks.
- **When it finds none**, tell the user why and what they can do about it.

## Talk

- **Open with the [ready-to-try line](../epic/core.md#ready-to-try), once a session, then the topic and
  your real opinion on it**, built on the user's own undecided ideas or saying why not. When the topic they
  asked for waits on something, say that first.
- **Reply to what the user said**, and make the small calls yourself, in passing.
- **Ask at most one question a message, and never list or count the open decisions.**
- **Go back to the same subagent** for anything its summary doesn't hold, and to gather for a new idea
  before you answer on it.
- **Raise which system owns a piece only when it's unclear or would change what the user gets**, in plain
  product terms.
- **Send a question about how something looks or moves to a mock**: name the mock, and settle the rest.
- **When the talk also settles how to get there, record that as the design** of its `Next` entry, but never
  hold a topic open for one.
- **Leave a neighbour's part to its own epic** per [Ownership](../epic/read.md#ownership).
- **Park what can't be settled yet** in `Fog` with what it waits on, and move on.

## Record

- **Record each thing as it settles**, in the background, per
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
