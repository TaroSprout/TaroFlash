import { LOADOUT_SLOTS, type Firing, type HandChange } from './define.ts'
import type { PowerUpState } from './engine.ts'
import { HAND_CHANGES, type HandPlay, type PendingChoice } from './changes.ts'
import {
  isHandKey,
  isSlottedKey,
  type HandCharges,
  type HandKey,
  type SlottedKey
} from './registry.ts'

export function parsePowerUps(powerups: unknown): PowerUpState | undefined {
  if (!isObject(powerups) || !Array.isArray(powerups.played)) return undefined

  const charges = parsedCharges(powerups.charges)

  if (!charges) return undefined

  const { equipped, firings, pending } = powerups

  return {
    equipped: Array.isArray(equipped) ? knownKeys(equipped).slice(0, LOADOUT_SLOTS) : [],
    charges,
    played: powerups.played.filter(isHandPlay).map(handPlayOf),
    firings: Array.isArray(firings) ? knownFirings(firings) : [],
    pending: parsedPending(pending)
  }
}

function isHandPlay(value: unknown): value is HandPlay {
  return isObject(value) && isHandKey(value.key) && isId(value.card_id) && isId(value.picked)
}

function handPlayOf({ key, card_id, picked }: HandPlay): HandPlay {
  return { key, card_id, picked }
}

function knownFirings(firings: unknown[]): Firing[] {
  const known = firings.filter(isFiring).map(({ card_id, key }): Firing => ({ card_id, key }))
  const keyed = known.map((firing): [string, Firing] => [`${firing.card_id}:${firing.key}`, firing])
  const unique = new Map(keyed)

  return [...unique.values()]
}

function parsedCharges(charges: unknown): HandCharges | undefined {
  if (!isObject(charges) || Array.isArray(charges)) return undefined

  const known = Object.entries(charges).filter(
    (entry): entry is [HandKey, number] => isHandKey(entry[0]) && isCount(entry[1])
  )

  return Object.fromEntries(known)
}

function parsedPending(pending: unknown): PendingChoice | null {
  if (!isObject(pending)) return null

  const { key, kind, card_id, options, open } = pending

  if (!isHandKey(key) || !isChangeKind(kind) || !isId(card_id) || !isIdList(options)) return null
  if (typeof open !== 'boolean') return null

  return { key, kind, card_id, options, open }
}

function isChangeKind(value: unknown): value is HandChange['kind'] {
  return typeof value === 'string' && Object.hasOwn(HAND_CHANGES, value)
}

function isCount(value: unknown): value is number {
  return isId(value) && value >= 0
}

function isId(value: unknown): value is number {
  return Number.isInteger(value)
}

function knownKeys(keys: unknown[]): SlottedKey[] {
  const known = keys.filter(isSlottedKey)

  return [...new Set(known)]
}

function isFiring(value: unknown): value is Firing {
  return isObject(value) && Number.isInteger(value.card_id) && isSlottedKey(value.key)
}

function isIdList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(Number.isInteger)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object'
}
