import {
  applyChange,
  NO_RAISE,
  type Firing,
  type HistoryEntry,
  type PayoutFiring,
  type ScoredAnswerFacts,
  type ScoredAnswerPlay,
  type SlottedPowerUp
} from './define.ts'
import {
  HAND_CHANGES,
  type ChangeStep,
  type PendingChoice,
  type PlayContext,
  type Roll,
  type Swap
} from './changes.ts'
import {
  HAND_POWER_UPS,
  loadoutOf,
  POWER_UP_BY_KEY,
  type HandCharges,
  type HandKey,
  type PowerUpKey,
  type SlottedKey
} from './registry.ts'

export type PowerUpState = {
  equipped: readonly SlottedKey[]
  charges: HandCharges
  played: readonly HandKey[]
  firings: readonly Firing[]
  history: readonly HistoryEntry[]
  pending: PendingChoice | null
}

export type PlayAct =
  | { kind: 'play'; key: HandKey }
  | { kind: 'rolled'; key: HandKey; card_id: number; rolls: readonly number[] }
  | { kind: 'choose'; option: number }
  | { kind: 'dismiss' }

export type SpendAt = { kind: 'finish' } | { kind: 'play'; play: number; charge: number }

export type Spend = { key: PowerUpKey; at: SpendAt }

export type PlayOutcome = {
  state: PowerUpState
  roll?: Roll
  swap?: Swap
  served?: number
  spends: readonly Spend[]
}

export type AnswerOutcome = {
  state: PowerUpState
  firings: readonly PayoutFiring[]
}

type Fired = { firings: readonly Firing[]; payout: readonly PayoutFiring[] }

const TENTHS = 10

export function startPowerUps(equipped: readonly SlottedKey[], charges: HandCharges): PowerUpState {
  return { equipped, charges, played: [], firings: [], history: [], pending: null }
}

export function answer(state: PowerUpState, scored: ScoredAnswerFacts): AnswerOutcome {
  const answerPlay: ScoredAnswerPlay = { answer: scored, history: state.history }
  const start: Fired = { firings: state.firings, payout: [] }
  const fired = loadoutOf(state.equipped).reduce(
    (next, powerUp) => fire(next, powerUp, answerPlay),
    start
  )
  const entry: HistoryEntry = { kind: 'answer', answer: scored }
  const history = [...state.history, entry]

  return { state: { ...state, firings: fired.firings, history }, firings: fired.payout }
}

export function play(state: PowerUpState, act: PlayAct, ctx: PlayContext): PlayOutcome {
  switch (act.kind) {
    case 'play':
      return opened(state, act.key, ctx)
    case 'rolled':
      return resolved(state, act, ctx)
    case 'choose':
      return chosen(state, act.option, ctx)
    case 'dismiss':
      return dismissed(state, ctx)
  }
}

export function finish(state: PowerUpState): Spend[] {
  const firedKeys = state.firings.map(({ key }) => key)
  const keys = [...new Set(firedKeys)]
  const spentAtFinish = keys.filter((key) => POWER_UP_BY_KEY[key].cost.spent === 'on-finish')

  return spentAtFinish.map((key) => ({ key, at: { kind: 'finish' } }))
}

export function canPlay(state: PowerUpState, key: HandKey, ctx: PlayContext): boolean {
  if (ctx.card_id === null || pendingOf(state, ctx)) return false
  if (ctx.pool.length === 0) return false

  return leftOf(state, key) >= POWER_UP_BY_KEY[key].cost.charges
}

export function chargesLeft(state: PowerUpState): HandCharges {
  const left = HAND_POWER_UPS.map(({ item }) => [item.key, leftOf(state, item.key)])

  return Object.fromEntries(left)
}

export function pendingOf(state: PowerUpState, ctx: PlayContext): PendingChoice | null {
  const pending = storedOf(state, ctx)

  return pending?.open ? pending : null
}

function storedOf({ pending }: PowerUpState, ctx: PlayContext): PendingChoice | null {
  if (!pending || pending.card_id !== ctx.card_id) return null

  return pending.options.every((id) => ctx.pool.includes(id)) ? pending : null
}

function leftOf(state: PowerUpState, key: HandKey): number {
  const plays = state.played.filter((playedKey) => playedKey === key).length

  return (state.charges[key] ?? 0) - plays * POWER_UP_BY_KEY[key].cost.charges
}

function opened(state: PowerUpState, key: HandKey, ctx: PlayContext): PlayOutcome {
  const { card_id } = ctx

  if (card_id === null || !canPlay(state, key, ctx)) return withState(state)

  const stored = storedOf(state, ctx)

  if (stored?.key === key) return withState({ ...state, pending: { ...stored, open: true } })

  const { change } = POWER_UP_BY_KEY[key]
  const step = HAND_CHANGES[change.kind].open({ change, key, card_id, ctx })

  return stepped(state, step)
}

function resolved(
  state: PowerUpState,
  { key, card_id, rolls }: Extract<PlayAct, { kind: 'rolled' }>,
  ctx: PlayContext
): PlayOutcome {
  if (ctx.card_id !== card_id || pendingOf(state, ctx)) return withState(state)

  const { change } = POWER_UP_BY_KEY[key]
  const step = HAND_CHANGES[change.kind].resolve({ change, key, card_id, ctx, rolls })

  return stepped(state, step)
}

function chosen(state: PowerUpState, option: number, ctx: PlayContext): PlayOutcome {
  const pending = pendingOf(state, ctx)

  if (!pending) return withState(state)

  const { key } = pending
  const { cost } = POWER_UP_BY_KEY[key]
  const step = HAND_CHANGES[pending.kind].choose(pending, option)

  if (!step?.entry || leftOf(state, key) < cost.charges) return withState(state)

  const played = [...state.played, key]
  const history = [...state.history, step.entry]
  const spends = chargeSpends(key, played.length - 1, cost.charges)
  const paid = { ...state, played, history, pending: null }

  return { ...stepped(paid, { swap: step.swap, served: step.served }), spends }
}

function dismissed(state: PowerUpState, ctx: PlayContext): PlayOutcome {
  const pending = pendingOf(state, ctx)

  if (!pending) return withState(state)

  return withState({ ...state, pending: { ...pending, open: false } })
}

function chargeSpends(key: HandKey, playIndex: number, charges: number): Spend[] {
  return Array.from({ length: charges }, (_, charge) => ({
    key,
    at: { kind: 'play', play: playIndex, charge }
  }))
}

function stepped(state: PowerUpState, step: ChangeStep | null): PlayOutcome {
  if (!step) return withState(state)

  const { pending, roll, swap, served } = step
  const next = pending ? { ...state, pending } : state

  return {
    state: next,
    spends: [],
    ...(roll && { roll }),
    ...(swap && { swap }),
    ...(served !== undefined && { served })
  }
}

function fire(
  fired: Fired,
  powerUp: SlottedPowerUp<SlottedKey>,
  answerPlay: ScoredAnswerPlay
): Fired {
  const firing: Firing = { card_id: answerPlay.answer.card_id, key: powerUp.item.key }

  if (!powerUp.fires(answerPlay) || hasFired(fired.firings, firing)) return fired

  const raised = powerUp.changes.reduce(
    (sum, change) => applyChange(sum, change, answerPlay),
    NO_RAISE
  )
  const payout: PayoutFiring = {
    key: firing.key,
    fortune: toTenths(raised.fortune),
    points: raised.points
  }

  return { firings: [...fired.firings, firing], payout: [...fired.payout, payout] }
}

function hasFired(firings: readonly Firing[], { card_id, key }: Firing): boolean {
  return firings.some((firing) => firing.card_id === card_id && firing.key === key)
}

function toTenths(value: number): number {
  return Math.round(value * TENTHS) / TENTHS
}

function withState(state: PowerUpState): PlayOutcome {
  return { state, spends: [] }
}
