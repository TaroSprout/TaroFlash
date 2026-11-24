declare const shape: unique symbol

export type Payload<Shape> = { readonly [shape]: Shape }

export function payload<Shape>(): Payload<Shape> {
  return {} as Payload<Shape>
}
