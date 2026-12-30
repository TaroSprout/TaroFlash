import { describe, test, expect, vi } from 'vite-plus/test'
import { onScopeDispose, shallowRef } from 'vue'
import { useGame } from '@/game/use-game'
import { withSetup } from '@tests/helpers/mount-composable'
import { spies } from '@tests/helpers/spies'

const TABLE = { at: 'table' }
const BOX = { at: 'box', box_id: 'spanish' }

function studying() {
  return { kind: 'studying', run: spies('flip', 'pass', 'fail') }
}

function sceneOffering(action_set) {
  return { arrangement: shallowRef([]), action_set }
}

function openGame(scenes = {}) {
  const onClose = vi.fn()

  function openScene(place) {
    onScopeDispose(() => onClose(place))

    return scenes[place.at] ?? null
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

  test('has no action set when the place offers none', () => {
    const { action_set, goTo } = openGame({ table: { arrangement: shallowRef([]) } })
    expect(action_set.value).toBeNull()

    goTo(BOX)

    expect(action_set.value).toBeNull()
  })

  test('swaps to the next place’s action set at once, whatever the last one offers', () => {
    const table_set = shallowRef(studying())
    const box_set = shallowRef(studying())
    const scenes = { table: sceneOffering(table_set), box: sceneOffering(box_set) }
    const { action_set, goTo } = openGame(scenes)
    expect(action_set.value).toBe(table_set.value)

    goTo(BOX)
    expect(action_set.value).toBe(box_set.value)

    table_set.value = studying()
    expect(action_set.value).toBe(box_set.value)
  })
})
