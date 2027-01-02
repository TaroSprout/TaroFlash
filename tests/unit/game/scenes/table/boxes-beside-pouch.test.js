import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { effectScope, shallowRef } from 'vue'
import { pouchObstacle } from '@/game/fixture-places'
import { useBoxRow } from '@/game/scenes/table/box-row'
import { clearRows } from '@/game/stage/clear-rows'
import { motionStoreStub } from '@tests/fixtures/motion'
import { clearsCorner, reachOf } from '@tests/support/game/stage/reach'

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => motionStoreStub({ prefers_reduced_motion: false })
}))

const BODY = { width: 230, height: 445.87 }
const BODY_PARTS = reachOf(BODY.width, BODY.height)
const RAISED_LID = { right: 106.38, top: -(BODY.height / 2 + 328.27) }
const OPENED_PARTS = [...BODY_PARTS, RAISED_LID]
const POUCH_GAP = 8
const AT_REST = { down: 0, seconds: 0 }

const DUO_CLOSED = { width: 466, height: 678, sidebar: 84 }
const SHORT_PHONE = { width: 320, height: 568, sidebar: 0 }
const SIDEWAYS_PHONE = { width: 844, height: 390, sidebar: 0 }

const MOCKS = [
  ['desktop', { width: 1440, height: 900, sidebar: 0 }, [230, 168, 291.4]],
  ['the Duo in portrait', { width: 669, height: 951, sidebar: 0 }, [210, 148, 278.8]],
  ['mobile', { width: 390, height: 844, sidebar: 0 }, [180, 126, 226.4]],
  ['the Duo in landscape', { width: 951, height: 669, sidebar: 0 }, [162, 120, 221]],
  ['the closed Duo', DUO_CLOSED, [138.4, 104.3, 200]]
]

const SCREENS = [DUO_CLOSED, SHORT_PHONE, SIDEWAYS_PHONE]

for (let width = 320; width <= 1920; width += 40) {
  for (let height = 320; height <= 1360; height += 40) SCREENS.push({ width, height, sidebar: 0 })
}

const EVERYWHERE = Array.from({ length: 101 }, (_, index) => index / 20 - 2)

let scope, space, ids, boxes

beforeEach(() => {
  scope = effectScope()
  space = shallowRef(DUO_CLOSED)
  ids = shallowRef(['spanish', 'french', 'biology'])
  boxes = scope.run(() =>
    useBoxRow({ ids: () => ids.value, space, opens_at: { at: 'table', box_id: 'spanish' } })
  )
})

afterEach(() => scope.stop())

function rowsOn(screen) {
  space.value = screen
  const own = boxes.row.value
  const obstacle = pouchObstacle(screen, AT_REST)
  const cleared = clearRows({ now: () => ({ ...obstacle, slid: 0 }) }).clear(own)

  return { own, cleared }
}

function looksOn(screen) {
  const { lookAt } = rowsOn(screen).cleared

  return {
    onTable: (steps) => lookAt(0, { x: -steps, y: 0 }),
    opened: lookAt(1, { x: 1, y: 1 }),
    away: [0, 2].map((stop) => lookAt(stop, { x: 1, y: 1 }))
  }
}

function cornerWithGap({ width, sidebar }) {
  return { left: width - 81 - POUCH_GAP, bottom: (sidebar > 0 ? 209 : 123) + POUCH_GAP }
}

function shrinkOfTable(screen) {
  const { own, cleared } = rowsOn(screen)
  const at = { x: 0, y: 0 }

  return cleared.lookAt(0, at).scale / own.lookAt(0, at).scale
}

function isTableClear(screen) {
  const { onTable } = looksOn(screen)
  const corner = cornerWithGap(screen)

  return EVERYWHERE.every((steps) => clearsCorner(corner, onTable(steps), BODY_PARTS))
}

describe('the boxes beside the pouch', () => {
  test.each(MOCKS)('keep their mocked sizes on %s', (_, screen, mocked) => {
    const { onTable, opened } = looksOn(screen)
    const looks = [onTable(0), onTable(1), opened]

    looks.forEach(({ scale }, index) => expect(scale * BODY.width).toBeCloseTo(mocked[index]))
  })

  test('an opened box is 213px wide on a 375px phone', () => {
    const { opened } = looksOn({ width: 375, height: 812, sidebar: 0 })

    expect(opened.scale * BODY.width).toBeCloseTo(212.96)
  })

  test.each([1, 6])('are 57%% of their size on a phone held sideways, with %i of them', (count) => {
    ids.value = Array.from({ length: count }, (_, index) => `box-${index}`)

    expect(shrinkOfTable(SIDEWAYS_PHONE)).toBeCloseTo(0.5666)
  })

  test('on the table, keep 8px from it wherever the row is, on every screen', () => {
    expect(SCREENS.filter((screen) => !isTableClear(screen))).toEqual([])
  })

  test('opened, keeps 8px from it, with every other box off the top, on every screen', () => {
    const too_close = SCREENS.filter(
      (screen) => !clearsCorner(cornerWithGap(screen), looksOn(screen).opened, OPENED_PARTS)
    )
    const still_showing = SCREENS.filter((screen) =>
      looksOn(screen).away.some(({ y, scale }) => y + (BODY.height / 2) * scale > 0)
    )

    expect(too_close).toEqual([])
    expect(still_showing).toEqual([])
  })

  test('keep their full size on the shortest phone, and are still clear', () => {
    expect(shrinkOfTable(SHORT_PHONE)).toBe(1)
    expect(isTableClear(SHORT_PHONE)).toBe(true)
  })

  test('never jump in size as the screen changes by a pixel', () => {
    function scalesAt(size) {
      const { onTable, opened } = looksOn({ width: size, height: size * 0.8, sidebar: 0 })

      return [onTable(0), onTable(1), opened].map(({ scale }) => scale)
    }

    for (let size = 400; size < 1500; size += 1) {
      const before = scalesAt(size)
      scalesAt(size + 1).forEach((scale, index) =>
        expect(Math.abs(scale - before[index])).toBeLessThan(0.01)
      )
    }
  })
})
