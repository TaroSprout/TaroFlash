let next_pointer_id = 1

function send(target, type, { x, y }, { pointerId, button = 0 }) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button
  })

  target.dispatchEvent(Object.assign(event, { pointerId }))
}

export function pointerDown(target, at = { x: 0, y: 0 }, { button = 0 } = {}) {
  const pointerId = next_pointer_id++
  send(target, 'pointerdown', at, { pointerId, button })

  return {
    move(to) {
      at = to
      send(document, 'pointermove', at, { pointerId })
    },
    up: () => send(document, 'pointerup', at, { pointerId, button }),
    cancel: () => send(document, 'pointercancel', at, { pointerId })
  }
}

export function dragBy(target, by) {
  const pointer = pointerDown(target)
  pointer.move(by)

  return pointer
}
