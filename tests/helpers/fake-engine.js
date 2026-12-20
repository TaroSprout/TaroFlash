import { vi } from 'vite-plus/test'

export function fakeEngine(parts = {}) {
  return { writes: {}, reads: {}, startSync: vi.fn(() => vi.fn()), ...parts }
}
