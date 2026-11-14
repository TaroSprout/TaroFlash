export function computedStyleOf(wrapper, testid) {
  return getComputedStyle(wrapper.find(`[data-testid="${testid}"]`).element)
}
