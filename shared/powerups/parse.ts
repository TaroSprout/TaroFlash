import { isCount, isStoredId } from '@shared/guards.ts'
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

type StoredId = string | number

type StoredHandPlay = { key: HandKey; card_id: StoredId; picked: StoredId }

type StoredFiring = { card_id: StoredId; key: SlottedKey }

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

function isHandPlay(value: unknown): value is StoredHandPlay {
  if (!isObject(value) || !isHandKey(value.key)) return false

  return isStoredId(value.card_id) && isStoredId(value.picked)
}

function handPlayOf({ key, card_id, picked }: StoredHandPlay): HandPlay {
  return { key, card_id: String(card_id), picked: String(picked) }
}

function knownFirings(firings: unknown[]): Firing[] {
  const known = firings.filter(isFiring).map(firingOf)
  const keyed = known.map((firing): [string, Firing] => [`${firing.card_id}:${firing.key}`, firing])
  const unique = new Map(keyed)

  return [...unique.values()]
}

function firingOf({ card_id, key }: StoredFiring): Firing {
  return { card_id: String(card_id), key }
}

function parsedCharges(charges: unknown): HandCharges | undefined {
  if (!isObject(charges) || Array.isArray(charges)) return undefined

  const known = Object.entries(charges).filter(
    (entry): entry is [HandKey, number] => isHandKey(entry[0]) && isCount(entry[1], 0)
  )

  return Object.fromEntries(known)
}

function parsedPending(pending: unknown): PendingChoice | null {
  if (!isObject(pending)) return null

  const { key, kind, card_id, options, open } = pending

  if (!isHandKey(key) || !isChangeKind(kind) || !isStoredId(card_id) || !isIdList(options))
    return null
  if (typeof open !== 'boolean') return null

  return { key, kind, card_id: String(card_id), options: options.map(String), open }
}

function isChangeKind(value: unknown): value is HandChange['kind'] {
  return typeof value === 'string' && Object.hasOwn(HAND_CHANGES, value)
}

function knownKeys(keys: unknown[]): SlottedKey[] {
  const known = keys.filter(isSlottedKey)

  return [...new Set(known)]
}

function isFiring(value: unknown): value is StoredFiring {
  return isObject(value) && isStoredId(value.card_id) && isSlottedKey(value.key)
}

function isIdList(value: unknown): value is StoredId[] {
  return Array.isArray(value) && value.every(isStoredId)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object'
}
