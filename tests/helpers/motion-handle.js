import { vi } from 'vite-plus/test'

export function resolvedHandle() {
  return {
    mark: vi.fn(() => Promise.resolve()),
    done: Promise.resolve(),
    cancel: vi.fn(),
    finish: vi.fn()
  }
}
