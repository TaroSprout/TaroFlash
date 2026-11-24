export const ID_KINDS = ['session', 'card'] as const

export type IdKind = (typeof ID_KINDS)[number]

declare const brand: unique symbol

export type Id<Kind extends IdKind> = string & { readonly [brand]: Kind }

export function id<Kind extends IdKind>(_kind: Kind, raw: string): Id<Kind> {
  return raw as Id<Kind>
}
