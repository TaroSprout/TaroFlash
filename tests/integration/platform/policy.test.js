import { afterEach, describe, expect, test, vi } from 'vite-plus/test'

const platform = vi.hoisted(() => ({ native: false }))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => platform.native },
  registerPlugin: vi.fn(() => ({}))
}))

let fresh = 0

async function load({ native, standalone }) {
  platform.native = native
  vi.stubGlobal('matchMedia', (query) => ({
    media: query,
    matches: query === '(display-mode: standalone)' ? standalone : false
  }))
  fresh += 1
  const [{ policy }, { runtime }] = await Promise.all([
    import(/* @vite-ignore */ `/src/platform/policy.ts?fresh=${fresh}`),
    import(/* @vite-ignore */ `/src/platform/runtime.ts?fresh=${fresh}`)
  ])
  return { policy, runtime: runtime() }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('policy', () => {
  test('the browser pays in-app', async () => {
    const { policy, runtime } = await load({ native: false, standalone: false })
    expect(runtime).toBe('browser')
    expect(policy).toEqual({ payments: 'in-app' })
  })

  test('an installed web app pays in-app', async () => {
    const { policy, runtime } = await load({ native: false, standalone: true })
    expect(runtime).toBe('installed')
    expect(policy).toEqual({ payments: 'in-app' })
  })

  test('the native app pays on the website', async () => {
    const { policy, runtime } = await load({ native: true, standalone: false })
    expect(runtime).toBe('app')
    expect(policy).toEqual({ payments: 'website' })
  })

  test('the native app pays on the website even in standalone display mode', async () => {
    const { policy, runtime } = await load({ native: true, standalone: true })
    expect(runtime).toBe('app')
    expect(policy).toEqual({ payments: 'website' })
  })
})
