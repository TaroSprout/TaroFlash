import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { onScopeDispose, shallowRef } from 'vue'
import { useGame } from '@/game/use-game'
import { withSetup } from '@tests/helpers/mount-composable'
import { spies } from '@tests/helpers/spies'

const { useCrackle, moveTo } = vi.hoisted(() => {
  const moveTo = vi.fn()

  return { moveTo, useCrackle: vi.fn(() => ({ moveTo })) }
})

vi.mock('@/game/music/use-crackle', () => ({ useCrackle }))

const TABLE = { at: 'table' }
const BOX = { at: 'box', box_id: 'spanish' }
const SESSION = { at: 'session', box_id: 'spanish' }

function studying() {
  return { kind: 'studying', run: spies('flip', 'pass', 'fail') }
}

function sceneOffering(action_set) {
  return { arrangement: shallowRef([]), action_set }
}

function sceneWithRow(row) {
  return { arrangement: shallowRef([]), row }
}

function sceneAt(place) {
  return { arrangement: shallowRef([]), place }
}

function rowOf() {
  return { track: {}, lookAt: vi.fn() }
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

beforeEach(() => {
  useCrackle.mockClear()
  moveTo.mockClear()
})

describe('useGame', () => {
  test('sets the crackle up once, and tells it each place in order', () => {
    const { goTo } = openGame()
    goTo(BOX)
    goTo(SESSION)

    expect(useCrackle).toHaveBeenCalledTimes(1)
    expect(moveTo.mock.calls).toEqual([[TABLE], [BOX], [SESSION]])
  })

  test('says where the user is, and which box they are in', () => {
    const { place, goTo } = openGame()
    expect(place.value).toEqual(TABLE)

    goTo(BOX)

    expect(place.value).toEqual(BOX)
  })

  test('follows the place a scene says it is at, without opening it again', () => {
    const at = shallowRef(TABLE)
    const { place, onClose } = openGame({ table: sceneAt(at) })
    expect(place.value).toEqual(TABLE)

    at.value = BOX

    expect(place.value).toEqual(BOX)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('ignores the place of a scene the user has left', () => {
    const at = shallowRef(TABLE)
    const { place, goTo } = openGame({ table: sceneAt(at) })
    goTo(SESSION)

    at.value = BOX

    expect(place.value).toEqual(SESSION)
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

  test('has no row when the place offers none, or nothing is made for it', () => {
    const { row, goTo } = openGame({ table: { arrangement: shallowRef([]) } })
    expect(row.value).toBeNull()

    goTo(BOX)

    expect(row.value).toBeNull()
  })

  test('swaps to the next place’s row at once, whatever the last one offers', () => {
    const table_row = shallowRef(rowOf())
    const box_row = shallowRef(rowOf())
    const scenes = { table: sceneWithRow(table_row), box: sceneWithRow(box_row) }
    const { row, goTo } = openGame(scenes)
    expect(row.value).toBe(table_row.value)

    goTo(BOX)
    expect(row.value).toBe(box_row.value)

    table_row.value = rowOf()
    expect(row.value).toBe(box_row.value)

    box_row.value = null
    expect(row.value).toBeNull()
  })
})
