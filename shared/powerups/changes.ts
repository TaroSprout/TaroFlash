import type { HandChange } from './define.ts'
import type { HandKey } from './registry.ts'

export type PlayContext = {
  card_id: number | null
  pool: readonly number[]
}

export type PendingChoice = {
  key: HandKey
  kind: HandChange['kind']
  card_id: number
  options: readonly number[]
  open: boolean
}

export type Roll = { key: HandKey; card_id: number; count: number }

export type Swap = { from: number; to: number }

export type HandPlay = { key: HandKey; card_id: number; picked: number }

export type ChangeStep = {
  pending?: PendingChoice
  roll?: Roll
  swap?: Swap
  served?: number
  played?: HandPlay
}

export type Opening<Change extends HandChange> = {
  change: Change
  key: HandKey
  card_id: number
  ctx: PlayContext
}

export type Resolving<Change extends HandChange> = Opening<Change> & {
  rolls: readonly number[]
}

export type HandChangeRule<Change extends HandChange> = {
  open: (opening: Opening<Change>) => ChangeStep | null
  resolve: (resolving: Resolving<Change>) => ChangeStep | null
  choose: (pending: PendingChoice, option: number) => ChangeStep | null
}

type HandChangeRules = {
  readonly [Kind in HandChange['kind']]: HandChangeRule<Extract<HandChange, { kind: Kind }>>
}

type TradeCard = Extract<HandChange, { kind: 'trade-card' }>

function offered({ key, card_id }: Opening<TradeCard>, options: readonly number[]): ChangeStep {
  return { pending: { key, kind: 'trade-card', card_id, options, open: true } }
}

function drawn(pool: readonly number[], rolls: readonly number[]): number[] {
  const left = [...pool]

  return rolls.flatMap((roll) => {
    const scaled = Math.floor(roll * left.length)
    const index = Math.min(scaled, left.length - 1)

    return left.length === 0 ? [] : left.splice(index, 1)
  })
}

const TRADE_CARD: HandChangeRule<TradeCard> = {
  open: (opening) => {
    const { change, key, card_id, ctx } = opening

    if (ctx.pool.length <= change.offers) return offered(opening, ctx.pool)

    return { roll: { key, card_id, count: change.offers } }
  },
  resolve: (resolving) => {
    const options = drawn(resolving.ctx.pool, resolving.rolls)

    return options.length === 0 ? null : offered(resolving, options)
  },
  choose: ({ key, card_id, options }, option) => {
    if (!options.includes(option)) return null

    return {
      swap: { from: card_id, to: option },
      served: option,
      played: { key, card_id, picked: option }
    }
  }
}

export const HAND_CHANGES: HandChangeRules = {
  'trade-card': TRADE_CARD
}
