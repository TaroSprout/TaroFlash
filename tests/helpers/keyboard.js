export function keydownEvent(key, options = {}) {
  return new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
}

export function pressKey(key, options) {
  const event = keydownEvent(key, options)
  const target = document.activeElement ?? document.body
  target.dispatchEvent(event)

  return event
}
