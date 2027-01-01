---
name: jam
description: Open-ended working conversation about one Notion epic — reads the epic, looks at whatever code and mocks the prompt touches, works through the prompt with the user, and writes each decision to the epic as it is made. The prompt can ask for anything — a question, a rethink, a new mock, a code change, which gets its own worktree so it runs beside other jobs. Trigger on `/jam <epic> <prompt>`, "jam on <epic>", "let's talk about <epic>". `/scout <epic>` wins when the skill should pick what to talk about from the epic's fog, where here the user brings the prompt and the talk has no set end; `/build <epic>` wins when the ask is to scope and ship the epic's next build, `/refactor <epic>` when it is to find the best refactor of what the epic has built, and `/architect` for an ideal-shape audit or greenfield design. User-invoked only.
disable-model-invocation: true
argument-hint: '<epic> [<prompt>]'
arguments:
  - name: epic
    description: The Epic Board epic, by name or URL, to work on and keep up to date. Required.
  - name: prompt
    description: What to work on — anything. Without it, the skill reads the epic and asks.
lastUpdated: 2027-01-01T00:00:00Z
---

## Args

- **`<epic>`**: a leading URL, or the longest run of leading words that names an epic. →
  [Resolve the epic](../epic/core.md#resolve-the-epic).
- **`<prompt>`**: everything after the epic. When there is none, read the epic, then ask what to work
  on.

## Start

1. **[Start the job](../job/core.md#start)**, naming the session after the prompt.
2. **Read the epic** per [`read.md`](../epic/read.md) and
   [`epic-authoring`](../../rules/epic-authoring.md).
3. **Read the code and mocks the prompt touches**, and none when the epic alone answers it.
4. **Give the [ready-to-try line](../epic/core.md#ready-to-try), then answer the prompt.**

## The conversation

- **Do what each message asks**
- **Read more code or mocks whenever the conversation reaches something you haven't read.**
- **Read [`mock-authoring`](../../rules/mock-authoring.md) before making or changing a mock.**
- **Say so when a message conflicts with the epic**, naming the item, before acting on it.
- **Change a neighbour's part only when a message asks for it** — the one exception to
  [Ownership](../epic/read.md#ownership) — and name the epic that owns it first.
- **Never ask whether to record something in the epic** — record what is settled and relevant, and say so
  in a few words at most.
- **Ask for a decision only when it is in scope for what you are working on and the work can't move on
  without it.** Make smaller calls yourself and state them. Never end a reply with a list of open
  decisions. A question found [before changing code](#changing-code) is the exception to all three.
- **The conversation has no fixed end** — no sign-off steps, and no PR until the user asks for one.

## Changing code

**Before the first code change on an epic, find the change's
[rules and gaps](../epic/read.md#rules-and-gaps)**, and ask about each gap that is a question there,
numbered and with a recommended answer. Build nothing it bears on until the user answers it.

[Claim](../job/core.md#claim) right before the first code change: a record of kind `Jam`, its title
what the change does, its lines what the conversation agreed. Talk and mocks need no claim. Have the
epic agent update the record's title, lines, and `Touches` when the work moves past them. Give the
[running link](../job/core.md#running-link) whenever there is something to try.

## Shipping code

When the user asks for a PR of code the conversation changed, split code that changes parts of more
than one epic into one PR per owning epic, stacking a PR on another it needs. Cut each extra branch in the
job's own worktree. For each PR:

1. **Give it one record**: the claimed one for the first, a new one from
   [the epic agent](../epic/core.md#the-epic-agent) for each other. Its `Epic` is the one that owns
   what the PR changes, and its `Delivers` and `Reshapes` hold only that epic's lines.
2. **[Open the PR](../job/core.md#open-a-pr)**, with that record.

The job [closes](../job/core.md#close) once every PR it opened has merged or closed. Code changed after
one PR opens and not meant for it goes on a new branch with its own record.

## Keep the epic up to date

Follow [Keep the epic in sync](../epic/core.md#keep-the-epic-in-sync) for the whole
conversation. Send these as settled lines too:

- **A new mock, or one newly marked `Ready for dev`**, with each piece the user says isn't ready.
- **A changed value of a `Ready for dev` mock.**
- **How to get to an outcome, once the user agrees**, as the design of its `Next` entry.
- **An in-scope question the conversation raises and leaves open**, marked as open.
