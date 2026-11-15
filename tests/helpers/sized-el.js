export function sizedEl(size, property = 'offsetHeight') {
  const el = document.createElement('div')
  Object.defineProperty(el, property, { configurable: true, get: () => size })
  return el
}
