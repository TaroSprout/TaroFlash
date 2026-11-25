import type { Id, IdKind } from '@shared/rewards/keys/index.ts'

declare const shape: unique symbol

export type FieldKind = 'id' | 'string' | 'number'

export type PayloadFields<Shape> = {
  readonly [Field in keyof Shape]: Shape[Field] extends Id<IdKind>
    ? 'id'
    : Shape[Field] extends number
      ? 'number'
      : 'string'
}

export type Payload<Shape> = { readonly [shape]: Shape; readonly fields: PayloadFields<Shape> }

export function payload<Shape>(fields: PayloadFields<Shape>): Payload<Shape> {
  return { fields } as Payload<Shape>
}
