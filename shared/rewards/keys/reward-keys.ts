import type { Id, IdKind } from './ids.ts'

export const KEY_SEPARATOR = ':'

export const KEYS = {
  session: ['session'],
  cardPass: ['session', 'card']
} as const satisfies Record<string, readonly IdKind[]>

export type KeyName = keyof typeof KEYS

declare const brand: unique symbol

type Shape<Name extends KeyName> = (typeof KEYS)[Name]

type Joined<Parts extends readonly IdKind[]> = Parts extends readonly [
  infer Head extends IdKind,
  ...infer Rest extends readonly IdKind[]
]
  ? Rest extends readonly []
    ? `${Head}:${string}`
    : `${Head}:${string}:${Joined<Rest>}`
  : never

export type KeyParts<Name extends KeyName> = { [Part in Shape<Name>[number]]: Id<Part> }

export type Key<Name extends KeyName> = Joined<Shape<Name>> & { readonly [brand]: Name }

export type RewardKey = { [Name in KeyName]: Key<Name> }[KeyName]

const KEY_SHAPES = Object.values(KEYS).map((parts) => {
  const segments = parts.map((part) => `${part}${KEY_SEPARATOR}[^${KEY_SEPARATOR}]+`)

  return segments.join(KEY_SEPARATOR)
})

const KEY_PATTERN = new RegExp(`^(?:${KEY_SHAPES.join('|')})$`)

export function key<Name extends KeyName>(name: Name, parts: KeyParts<Name>): Key<Name> {
  const shape: readonly Shape<Name>[number][] = KEYS[name]
  const segments = shape.map((part) => `${part}${KEY_SEPARATOR}${parts[part]}`)

  return segments.join(KEY_SEPARATOR) as Key<Name>
}

export function isRewardKey(value: string): value is RewardKey {
  return KEY_PATTERN.test(value)
}
