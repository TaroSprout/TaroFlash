---
lastUpdated: 2026-12-02T00:00:00Z
paths:
  - 'shared/rewards/**'
  - 'src/stores/rewards/**'
  - 'src/stores/paperclips/**'
  - 'src/views/**/use-*-rewards.ts'
---

# Rewards

**Owns how a feature declares and pays a paperclip reward.** Reaches you editing a reward
declaration, the reward or paperclips store, or a feature's `use-<feature>-rewards.ts`.

## Declaring

- **Declare every reward as a `defineReward({ key, ...rate fields })` constant in
  `shared/rewards/<feature>.ts` and list it in `shared/rewards/index.ts`.**
- **Keep `shared/rewards/` to declarations, occasion builders, and pure payout math** — never a
  network call or a store read.
- **Key a reward's `<reward>Occasion()` builder on the ids that make the moment unique** — the same
  reward key and occasion pays once, so an occasion that repeats across moments silently drops a
  payout.
- **Mirror every new key and its `clips_per_pass` in `award_paperclips`'s `VALUES` row** —
  `tests/unit/shared/rewards/server-parity.test.js` fails until the two match.

## Awarding

- **Call `rewards.award(...)` only from the feature's own `use-<feature>-rewards.ts`** — views,
  components, and other composables report moments to it, never award directly.
- **Build the occasion with the reward's own `<reward>Occasion()` from
  `shared/rewards/<feature>.ts`, never an inline `occasion(...)`.**
  - Bad: `occasion('session', session_id, 'score')` in `use-study-rewards.ts`.
  - Good: `sessionScoreOccasion(session_id)`.

## Balances

- **Read a balance from the paperclips store's `balance`, never sum awards or ledger rows in a
  feature.**
- **Report an unconfirmed balance change through the paperclips store's `contribute`, never patch
  the balance or pause the balance query in a feature.**
