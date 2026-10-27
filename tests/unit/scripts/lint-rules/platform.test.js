import { join } from 'node:path'
import { Linter } from 'eslint'
import { describe, expect, test } from 'vite-plus/test'
import plugin from '../../../../scripts/lint-rules/platform.js'

const linter = new Linter({ configType: 'flat' })

const config = [
  {
    files: ['**/*.{js,jsx,mjs,ts,cts}'],
    plugins: { platform: plugin },
    rules: { 'platform/only-in-platform': 'error' },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }
  }
]

function lint(source, path = 'src/components/card.js') {
  return linter
    .verify(source, config, { filename: join(process.cwd(), path) })
    .map((m) => m.message)
}

describe('platform/only-in-platform', () => {
  test('flags a static @capacitor import', () => {
    const messages = lint(`import { Haptics } from '@capacitor/haptics'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('Importing @capacitor/haptics')
  })

  test('flags a dynamic @capacitor import', () => {
    const messages = lint(`const m = import('@capacitor/core')`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('Importing @capacitor/core')
  })

  test('flags a named re-export from @capacitor', () => {
    const messages = lint(`export { Capacitor } from '@capacitor/core'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('Importing @capacitor/core')
  })

  test('flags a star re-export from @capacitor', () => {
    const messages = lint(`export * from '@capacitor/app'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('Importing @capacitor/app')
  })

  test('ignores imports from other packages', () => {
    expect(lint(`import { ref } from 'vue'\nexport * from './capacitor'`)).toEqual([])
  })

  test('flags Capacitor.isNativePlatform()', () => {
    const messages = lint(`const native = Capacitor.isNativePlatform()`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('Capacitor.isNativePlatform()')
  })

  test('flags window.open', () => {
    const messages = lint(`window.open('https://example.com', '_blank')`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('window.open')
  })

  test('flags window.open accessed by string key', () => {
    const messages = lint(`window['open']('https://example.com')`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('window.open')
  })

  test('flags bare visualViewport', () => {
    const messages = lint(`const h = visualViewport.height`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('visualViewport is runtime-specific')
  })

  test('flags window.visualViewport once', () => {
    const messages = lint(`const h = window.visualViewport.height`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('window.visualViewport')
  })

  test.each(['mediaSession', 'audioSession', 'share', 'vibrate'])('flags navigator.%s', (api) => {
    const messages = lint(`const x = navigator.${api}`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain(`navigator.${api}`)
  })

  test('flags navigator.share reached through window.navigator', () => {
    const messages = lint(`window.navigator.share({ url })`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('navigator.share')
  })

  test('the message points to src/platform/', () => {
    expect(lint(`window.open(url)`)[0]).toBe(
      'window.open is runtime-specific and belongs in src/platform/. Call the capability from @/platform/<capability> instead.'
    )
  })

  test('ignores unrelated window and navigator members', () => {
    expect(lint(`window.scrollTo(0, 0)\nnavigator.clipboard.writeText(t)\nwin.open()`)).toEqual([])
  })

  test('ignores visualViewport as an object key', () => {
    expect(lint(`const o = { visualViewport: 1 }`)).toEqual([])
  })

  test('ignores visualViewport as a property of something other than window', () => {
    expect(lint(`const v = state.visualViewport`)).toEqual([])
  })

  test('allows every banned use inside src/platform/', () => {
    const source = `
      import { Capacitor } from '@capacitor/core'
      export * from '@capacitor/app'
      Capacitor.isNativePlatform()
      window.open(url)
      visualViewport.height
      window.visualViewport.height
      navigator.mediaSession
      navigator.audioSession
      navigator.share(data)
    `
    expect(lint(source, 'src/platform/share.js')).toEqual([])
  })

  test.each(['card.test.js', 'card.spec.ts', 'card.test.mjs', 'card.spec.cts', 'card.test.jsx'])(
    'allows banned uses in %s',
    (name) => {
      expect(lint(`window.open(url)\nimport '@capacitor/core'`, `src/${name}`)).toEqual([])
    }
  )

  test('still flags a file whose name only mentions test', () => {
    expect(lint(`window.open(url)`, 'src/test-helpers.js')).toHaveLength(1)
  })
})
