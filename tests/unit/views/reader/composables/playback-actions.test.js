import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

import { playbackActions } from '@/views/reader/composables/playback-actions'

function makePlayer(playing = false) {
  return { is_playing: ref(playing), play: vi.fn(), pause: vi.fn(), skip: vi.fn() }
}

beforeEach(() => {
  mockEmitSfx.mockClear()
})

describe('playbackActions', () => {
  test('toggle plays a paused player with a press sound', () => {
    const player = makePlayer(false)

    playbackActions(player).toggle()

    expect(player.play).toHaveBeenCalledOnce()
    expect(player.pause).not.toHaveBeenCalled()
    expect(mockEmitSfx).toHaveBeenCalledOnce()
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })

  test('toggle pauses a playing player with a dialog sound', () => {
    const player = makePlayer(true)

    playbackActions(player).toggle()

    expect(player.pause).toHaveBeenCalledOnce()
    expect(player.play).not.toHaveBeenCalled()
    expect(mockEmitSfx).toHaveBeenCalledOnce()
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.open')
  })

  test('toggle follows the player state at the moment it is pressed', () => {
    const player = makePlayer(false)
    const { toggle } = playbackActions(player)

    player.is_playing.value = true
    toggle()

    expect(player.pause).toHaveBeenCalledOnce()
  })

  test('skipForward jumps ten seconds ahead with one press sound', () => {
    const player = makePlayer()

    playbackActions(player).skipForward()

    expect(player.skip).toHaveBeenCalledWith(10)
    expect(mockEmitSfx).toHaveBeenCalledOnce()
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })

  test('skipBack jumps ten seconds back with one press sound', () => {
    const player = makePlayer()

    playbackActions(player).skipBack()

    expect(player.skip).toHaveBeenCalledWith(-10)
    expect(mockEmitSfx).toHaveBeenCalledOnce()
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })
})
