---
lastUpdated: 2026-11-30T00:00:00Z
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

- **Declare every reward as a `defineReward({ key, amount, cap })` constant in
  `shared/rewards/<feature>.ts` and list it in `shared/rewards/index.ts`** — shared holds
  declarations only, never award logic.
- **Mirror every new key and its cap in `award_paperclips`'s cap list** — the server drops a key it
  doesn't list and clamps to its own cap, not the client's.

## Awarding

- **Call `rewards.award(...)` only from the feature's own `use-<feature>-rewards.ts`** — views,
  components, and other composables report moments to it, never award directly.
- **Build the occasion with `occasion(...)` from the ids that make the moment unique** — the same
  reward key and occasion pays once, so an occasion that repeats across moments silently drops a
  payout.
  - Bad: `occasion('session', session_id)` for every card pass in a session.
  - Good: `occasion('session', session_id, 'passes', count)`.
- **Award whole clips within the reward's cap** — an over-cap amount is clamped, not paid in full.

## Balances

- **Read a balance from the paperclips store's `balance`, never sum awards or ledger rows in a
  feature.**
- **Report an unconfirmed balance change through the paperclips store's `contribute`, never patch
  the balance or pause the balance query in a feature.**
