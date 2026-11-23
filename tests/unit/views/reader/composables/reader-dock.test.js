import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'

const { mockUseDockDeclaration, mockEmitSfx } = vi.hoisted(() => ({
  mockUseDockDeclaration: vi.fn(),
  mockEmitSfx: vi.fn()
}))

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key) => key })
}))

vi.mock('@/composables/dock/declarations', () => ({
  useDockDeclaration: mockUseDockDeclaration
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

import { slotOfKind } from '@tests/helpers/dock-slots'
import { READER_SETTINGS_POPOVER, useReaderDock } from '@/views/reader/composables/reader-dock'

function makePlayer(playing = false) {
  return { is_playing: ref(playing), play: vi.fn(), pause: vi.fn(), skip: vi.fn() }
}

function declare(player = makePlayer()) {
  useReaderDock(player)

  return { player, declaration: mockUseDockDeclaration.mock.calls.at(-1)[0]() }
}

beforeEach(() => {
  mockUseDockDeclaration.mockClear()
  mockEmitSfx.mockClear()
})

describe('useReaderDock', () => {
  test('declares the back key and no bottom dock', () => {
    const { declaration } = declare()

    expect(declaration.back_key).toBe(true)
    expect(declaration.bottom_dock).toBeNull()
  })

  test('the side dock holds the phone on top', () => {
    const { declaration } = declare()

    expect(declaration.side_dock.top).toEqual([{ kind: 'taro-phone' }])
  })

  test('the foot orders skip back, skip forward, settings, then play', () => {
    const { declaration } = declare()

    expect(declaration.side_dock.foot.map((slot) => slot.kind)).toEqual([
      'key',
      'key',
      'key',
      'key'
    ])
    expect(declaration.side_dock.foot.map((slot) => slot.key.id)).toEqual([
      'reader-skip-back',
      'reader-skip-forward',
      undefined,
      'reader-play'
    ])
  })

  test('the settings key opens the reader settings popover', () => {
    const { declaration } = declare()

    const settings = declaration.side_dock.foot[2]
    expect(settings.key.popover).toBe(READER_SETTINGS_POPOVER)
    expect(READER_SETTINGS_POPOVER).toBe('reader-settings')
  })

  test('the play key is the main brand key, labelled for the player state', () => {
    const { declaration } = declare(makePlayer(false))

    const play = slotOfKind(declaration.side_dock.foot.slice(3), 'key')
    expect(play.main).toBe(true)
    expect(play.key).toMatchObject({
      icon: 'play',
      label: 'audio-reader.dock.play-label',
      palette: 'brand'
    })
  })

  test('the play key reads pause while the player is playing', () => {
    const { declaration } = declare(makePlayer(true))

    expect(declaration.side_dock.foot[3].key).toMatchObject({
      icon: 'pause',
      label: 'audio-reader.dock.pause-label'
    })
  })

  test('the play key flips when the player starts, under a stable id', () => {
    const player = makePlayer(false)
    const { declaration } = declare(player)
    const idle_id = declaration.side_dock.foot[3].key.id

    player.is_playing.value = true
    const playing = mockUseDockDeclaration.mock.calls.at(-1)[0]()

    expect(playing.side_dock.foot[3].key.icon).toBe('pause')
    expect(playing.side_dock.foot[3].key.id).toBe(idle_id)
  })

  test('the skip keys carry their own icons and labels', () => {
    const { declaration } = declare()

    expect(declaration.side_dock.foot[0].key).toMatchObject({
      icon: 'skip-backward-10',
      label: 'audio-reader.dock.skip-back-label'
    })
    expect(declaration.side_dock.foot[1].key).toMatchObject({
      icon: 'skip-forward-10',
      label: 'audio-reader.dock.skip-forward-label'
    })
  })

  test('pressing the play key plays a paused player, once, with one sound', () => {
    const { declaration, player } = declare(makePlayer(false))

    declaration.side_dock.foot[3].key.onPress()

    expect(player.play).toHaveBeenCalledOnce()
    expect(mockEmitSfx).toHaveBeenCalledOnce()
  })

  test('pressing the play key pauses a playing player', () => {
    const { declaration, player } = declare(makePlayer(true))

    declaration.side_dock.foot[3].key.onPress()

    expect(player.pause).toHaveBeenCalledOnce()
  })

  test('the skip keys skip the player ten seconds either way, one sound each', () => {
    const { declaration, player } = declare()

    declaration.side_dock.foot[0].key.onPress()
    declaration.side_dock.foot[1].key.onPress()

    expect(player.skip).toHaveBeenNthCalledWith(1, -10)
    expect(player.skip).toHaveBeenNthCalledWith(2, 10)
    expect(mockEmitSfx).toHaveBeenCalledTimes(2)
  })
})
