import { vi } from 'vite-plus/test'
import { createEventHook } from '@/utils/event-hook'

function neverCalled() {
  return Promise.reject(new Error('idle sync never reaches the server'))
}

export function idleSync() {
  return {
    remote: { send: neverCalled, pull: neverCalled },
    current_member: () => null,
    wake: [],
    onHalt: () => {}
  }
}

export function fakeSync(options = {}) {
  const { send, pull, online = () => true } = options
  const wake = createEventHook()
  const target = new EventTarget()
  const halts = vi.fn()
  let followed = null
  const member = options.member ?? (() => followed)

  const spec = {
    remote: { send, pull },
    current_member: member,
    wake: [wake.on],
    onHalt: halts,
    env: { target, online }
  }

  function follow(member_id) {
    followed = member_id
    return wake.emit()
  }

  return { spec, pass: () => wake.emit(), follow, halts, target }
}

export function startFakeSync(engine, options = {}) {
  const fake = fakeSync(options)
  const stop = engine.startSync(fake.spec)

  return { ...fake, stop }
}
