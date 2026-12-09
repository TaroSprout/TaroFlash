import { mountElement } from '@tests/fixtures/dom'

export function styledEl(css, tag = 'div') {
  const el = mountElement(tag)
  el.style.cssText = css

  return el
}
