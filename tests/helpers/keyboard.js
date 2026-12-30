export function pressKey(key, options = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
  const target = document.activeElement ?? document.body
  target.dispatchEvent(event)

  return event
}
