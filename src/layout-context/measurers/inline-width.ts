export function readInlineWidth(el: Element): number {
  const { width } = el.getBoundingClientRect()

  return Math.ceil(width)
}
