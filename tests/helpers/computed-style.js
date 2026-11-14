import { testidEl } from './testid-el'

export function computedStyleOf(wrapper, testid) {
  return getComputedStyle(testidEl(wrapper, testid).element)
}
