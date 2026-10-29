import { resolve } from 'node:path'
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test'

const { copyFileSync } = vi.hoisted(() => ({ copyFileSync: vi.fn() }))

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, default: { ...actual, copyFileSync }, copyFileSync }
})

const root = resolve(import.meta.dirname, '../../..')

beforeEach(() => {
  copyFileSync.mockReset()
  vi.resetModules()
})

describe('copy-app-icon', () => {
  test('copies public/app-icon.png into the iOS app icon set', async () => {
    await import('../../../scripts/copy-app-icon.mjs')
    expect(copyFileSync).toHaveBeenCalledTimes(1)
    expect(copyFileSync).toHaveBeenCalledWith(
      resolve(root, 'public/app-icon.png'),
      resolve(root, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
    )
  })
})
