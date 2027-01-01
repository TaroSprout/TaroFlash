---
lastUpdated: 2027-01-01T00:00:00Z
paths:
  - 'src/game/**'
  - 'src/locales/*.json'
---

# Dealer voice

**Owns how the dealer's lines are drafted.** Reaches you in game code and locale strings; read it by
name before drafting a dealer line in a mock or an epic. Who the dealer is, when they speak, and
what they say live in The Dealer epic (EPIC-96). Shared principles: [`authoring`](./authoring.md).

- **These rules shape the options you offer, never settle a line** — who signs off copy is in
  [`CLAUDE.md`](../../CLAUDE.md).

## Voice

- **Write short, true sentences, with no jokes, hype, teasing, or advice.**
- **Say bad news straight.**
- **Say odd things as if they were ordinary.**
- **Describe animals plainly and moons tenderly.**
- **Give each animal its own line, and never put all 12 in one sentence structure.**
- **Keep a remark to one short line, with nothing to tap through.**

## Who acts

- **Never write "I"** — the cards do the acting: they ask, leave, bring, and keep.
- **Use "you" only to state a move**, never to give the user something or say how they feel.
  - Bad: `There's a moon here for you.`
  - Good: `Two cards, and you keep one.`

## The user

- **Say only things about the user that come from something that happened.**
- **Never make the user feel guilty for time away or for forgetting.**

## Words

- **Never name a category of card**, such as power-up or Minor Arcana.
- **Never write "flashcard".**
- **Call the kinds of card the user studies learning, mature, overdue, and hard**, and never explain
  the rule behind them.
