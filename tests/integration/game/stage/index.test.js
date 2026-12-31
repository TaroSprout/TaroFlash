import { describe, test, expect, beforeAll, beforeEach, vi } from 'vite-plus/test'
import { h } from 'vue'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const Label = {
  props: ['name'],
  render() {
    return h('span', this.name)
  }
}

const HOME = { x: 100, y: 200, tilt: 0, scale: 1, depth: 0 }
const AWAY = { x: 300, y: 400, tilt: 10, scale: 0.5, depth: 0 }

function objectAt(id, placement) {
  return { id, component: Label, props: { name: id }, placement: { ...HOME, ...placement } }
}

function floating(object) {
  return { ...object, is_floating: true }
}

function dimOf(stage) {
  return stage.root.element.style.getPropertyValue('--table-dim')
}

function journeyTo(to) {
  return { to, duration: 0.25, ease: 'none', delay: 0.1, onStart: vi.fn() }
}

function stageOf(...arrangement) {
  return GameStage.mount({ props: { arrangement } })
}

function rearrange(stage, ...arrangement) {
  return stage.setProps({ arrangement })
}

function poseFrom({ x, y, tilt, scale }) {
  return { x, y, tilt, scale }
}

beforeAll(registerMotionEases)

beforeEach(() => {
  motion.prefers_reduced_motion = false
})

describe('game stage', () => {
  test('the first arrangement is already in place, with nothing moving', () => {
    const stage = stageOf(objectAt('box', AWAY))

    expect(stage.pose_of('box')).toEqual(poseFrom(AWAY))
    expect(stage.moves_of('box')).toEqual([])
  })

  test('an object whose place changed moves there in 300ms and the rest stay still', async () => {
    const stage = stageOf(objectAt('box'), objectAt('book'))

    await rearrange(stage, objectAt('box', AWAY), objectAt('book'))

    const [move] = stage.moves_of('box')
    expect(stage.pose_of('box')).toEqual(poseFrom(HOME))
    expect(move.duration()).toBe(0.3)
    expect(move.vars.ease).toBe('out')
    expect(stage.moves_of('book')).toEqual([])

    move.progress(1)
    expect(stage.pose_of('box')).toEqual(poseFrom(AWAY))
  })

  test('a new arrangement mid-move redirects from where the object is', async () => {
    const stage = stageOf(objectAt('box'))
    await rearrange(stage, objectAt('box', AWAY))
    stage.moves_of('box')[0].progress(0.5)
    const midway = stage.pose_of('box')

    await rearrange(stage, objectAt('box', { x: 0 }))

    const moves = stage.moves_of('box')
    expect(midway.x).toBeGreaterThan(HOME.x)
    expect(moves).toHaveLength(1)
    expect(stage.pose_of('box')).toEqual(midway)

    moves[0].progress(1)
    expect(stage.pose_of('box')).toEqual(poseFrom({ ...HOME, x: 0 }))
  })

  test('an object whose placement was edited in place still moves in the next arrangement', async () => {
    const box = objectAt('box')
    const stage = stageOf(box)

    box.placement.x = AWAY.x
    await rearrange(stage, box)

    const [move] = stage.moves_of('box')
    move.progress(1)
    expect(stage.pose_of('box')).toEqual(poseFrom({ ...HOME, x: AWAY.x }))
  })

  test('an arrangement repeating an object mid-move leaves its move running', async () => {
    const stage = stageOf(objectAt('box'))
    await rearrange(stage, objectAt('box', AWAY))
    const [move] = stage.moves_of('box')

    await rearrange(stage, objectAt('box', AWAY))

    expect(stage.moves_of('box')).toEqual([move])
  })

  test('the deepest object comes last on the page, and keeps its element when depths change', async () => {
    const stage = stageOf(objectAt('box', { depth: 2 }), objectAt('book', { depth: 1 }))
    const box = stage.object('box')
    expect(stage.order).toEqual(['book', 'box'])

    await rearrange(stage, objectAt('box', { depth: 0 }), objectAt('book', { depth: 1 }))

    expect(stage.order).toEqual(['box', 'book'])
    expect(stage.object('box')).toBe(box)
    expect(stage.moves_of('box')).toEqual([])
  })

  test('an object that joins later is placed without travelling', async () => {
    const stage = stageOf(objectAt('box'))

    await rearrange(stage, objectAt('box'), objectAt('book', AWAY))

    expect(stage.pose_of('book')).toEqual(poseFrom(AWAY))
    expect(stage.moves_of('book')).toEqual([])
  })

  test('with reduced motion an object lands in its new place without travelling', async () => {
    motion.prefers_reduced_motion = true
    const stage = stageOf(objectAt('box'))

    await rearrange(stage, objectAt('box', AWAY))

    expect(stage.pose_of('box')).toEqual(poseFrom(AWAY))
    expect(stage.moves_of('box')).toEqual([])
  })
})

describe('floating objects', () => {
  test('come after the between layer, with both groups in order of depth', () => {
    const stage = stageOf(
      floating(objectAt('sun', { depth: 2 })),
      objectAt('box', { depth: 9 }),
      floating(objectAt('moon', { depth: 1 })),
      objectAt('book', { depth: 3 })
    )

    expect(stage.layers).toEqual(['book', 'box', 'between', 'moon', 'sun'])
  })

  test('leave the between layer in front of everything while there are none', () => {
    const stage = stageOf(objectAt('box', { depth: 1 }), objectAt('book'))

    expect(stage.layers).toEqual(['book', 'box', 'between'])
  })

  test('dim what is in the between layer for as long as one floats', async () => {
    const between = () => h('p', 'pouch')
    const stage = GameStage.mount({
      props: { arrangement: [objectAt('box')] },
      slots: { between }
    })
    const [pouch, dim] = stage.between.element.children
    expect(pouch.textContent).toBe('pouch')
    expect(dim).toBe(stage.dim.element)
    expect(dimOf(stage)).toBe('0')

    await rearrange(stage, floating(objectAt('box')))
    expect(dimOf(stage)).toBe('1')

    await rearrange(stage, objectAt('box'))
    expect(dimOf(stage)).toBe('0')
  })

  test('keep their elements and their moves as they start and stop floating', async () => {
    const ids = ['box', 'book', 'moon']
    const resting = ids.map((id) => objectAt(id, AWAY))
    const stage = stageOf(...ids.map((id) => objectAt(id)))
    await rearrange(stage, ...resting)
    const els = ids.map((id) => stage.object(id))
    const moves = ids.map((id) => stage.moves_of(id))
    expect(moves.map((running) => running.length)).toEqual([1, 1, 1])

    await rearrange(stage, ...resting.map(floating))
    expect(stage.layers).toEqual(['between', ...ids])
    expect(ids.map((id) => stage.object(id))).toEqual(els)
    expect(ids.map((id) => stage.moves_of(id))).toEqual(moves)

    await rearrange(stage, ...resting)
    expect(stage.layers).toEqual([...ids, 'between'])
    expect(ids.map((id) => stage.object(id))).toEqual(els)
    expect(ids.map((id) => stage.moves_of(id))).toEqual(moves)
  })
})

describe('journeys', () => {
  function travellerAt(placement, journey) {
    return { ...objectAt('box', placement), journey }
  }

  test('a new destination plays its own move, with its cue as it sets off', async () => {
    const first = journeyTo('waiting')
    const journey = journeyTo('current')
    const stage = stageOf(travellerAt(HOME, first))

    await rearrange(stage, travellerAt(AWAY, journey))

    const [move] = stage.moves_of('box')
    expect(move.duration()).toBe(0.25)
    expect(move.delay()).toBe(0.1)
    expect(move.vars.ease).toBe('none')
    expect(journey.onStart).not.toHaveBeenCalled()

    move.progress(1)
    expect(stage.pose_of('box')).toEqual(poseFrom(AWAY))
    expect(journey.onStart).toHaveBeenCalledTimes(1)
    expect(first.onStart).not.toHaveBeenCalled()
  })

  test('an object that leaves before setting off never plays its cue', async () => {
    const leaving = journeyTo('current')
    const staying = journeyTo('current')
    const book = { ...objectAt('book', AWAY), journey: staying }
    const stage = stageOf(travellerAt(HOME, journeyTo('waiting')), objectAt('book'))
    await rearrange(stage, travellerAt(AWAY, leaving), book)

    await rearrange(stage, book)
    await vi.waitFor(() => expect(staying.onStart).toHaveBeenCalledTimes(1))

    expect(leaving.onStart).not.toHaveBeenCalled()
  })

  test.each([
    ['the same destination elsewhere is placed with no cue', false, 'current', 0],
    ['with reduced motion a new destination is placed and still cues', true, 'waiting', 1]
  ])('%s', async (_, reduced, from, cues) => {
    motion.prefers_reduced_motion = reduced
    const journey = journeyTo('current')
    const stage = stageOf(travellerAt(HOME, journeyTo(from)))

    await rearrange(stage, travellerAt(AWAY, journey))

    expect(stage.pose_of('box')).toEqual(poseFrom(AWAY))
    expect(stage.moves_of('box')).toEqual([])
    expect(journey.onStart).toHaveBeenCalledTimes(cues)
  })
})
