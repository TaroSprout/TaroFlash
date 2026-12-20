import { vi } from 'vite-plus/test'

function settledWith(status) {
  if (status === 'opening') return new Promise(() => {})

  return Promise.resolve(status)
}

export function fakeDevice({ status = 'ready', writes = {}, watch = vi.fn(() => vi.fn()) } = {}) {
  let current = 'opening'
  const settled = settledWith(status).then((terminal) => (current = terminal))

  return {
    status: { now: () => current, settled },
    writes,
    reads: { watch },
    close: vi.fn()
  }
}
