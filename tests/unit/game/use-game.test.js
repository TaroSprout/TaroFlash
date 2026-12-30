import { describe, test, expect, vi } from 'vite-plus/test'
import { onScopeDispose } from 'vue'
import { useGame } from '@/game/use-game'
import { withSetup } from '@tests/helpers/mount-composable'

const TABLE = { at: 'table' }
const BOX = { at: 'box', box_id: 'spanish' }

function openGame() {
  const onClose = vi.fn()

  function openScene(place) {
    onScopeDispose(() => onClose(place))

    return null
  }

  const { result, unmount } = withSetup(() => useGame(TABLE, openScene))

  return { ...result, onClose, unmount }
}

describe('useGame', () => {
  test('says where the user is, and which box they are in', () => {
    const { place, goTo } = openGame()
    expect(place.value).toEqual(TABLE)

    goTo(BOX)

    expect(place.value).toEqual(BOX)
  })

  test('closes a place when the user leaves it, and the last one with the game', () => {
    const { goTo, onClose, unmount } = openGame()
    expect(onClose).not.toHaveBeenCalled()

    goTo(BOX)
    expect(onClose.mock.calls).toEqual([[TABLE]])

    unmount()
    expect(onClose.mock.calls).toEqual([[TABLE], [BOX]])
  })
})
