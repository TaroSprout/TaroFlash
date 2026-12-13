import { describe, test, expect, vi } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { flushPromises } from '@vue/test-utils'
import { createSessionRunner } from '@/views/study-session/shell/session-runner'

const CARD = { id: 1, deck_id: 1, front_text: 'front 1', review: null }

const CONFIRM_DELETE = { kind: 'confirm-delete', card_ids: [1, 2] }

const PICK_MOVE_TARGET = {
  kind: 'pick-move-target',
  cards: [CARD],
  source_deck_ids: [1],
  current_deck_id: 1
}

function portsWith(prompts = {}) {
  return {
    card: { fling: vi.fn() },
    score: { play: vi.fn() },
    path: { play: vi.fn() },
    covers: { warm: vi.fn() },
    sfx: vi.fn(),
    prompts: {
      confirmDelete: vi.fn().mockResolvedValue(false),
      pickMoveTarget: vi.fn().mockResolvedValue(undefined),
      ...prompts
    }
  }
}

function makeRunner(prompts) {
  const ports = portsWith(prompts)
  const report = vi.fn()
  const runner = createSessionRunner(ports, report)

  return { ports, report, runner }
}

function rewardsRunner() {
  const made = makeRunner()

  made.ports.rewards = { award: vi.fn(), spend: vi.fn(), grant: vi.fn() }

  return made
}

function deferred() {
  let resolve
  const promise = new Promise((settle) => (resolve = settle))

  return { promise, resolve }
}

describe('createSessionRunner', () => {
  test('hands the covers to warm to the covers port', () => {
    const { ports, runner } = makeRunner()

    runner.run([{ kind: 'warm-covers', paths: ['a.png', 'b.png'] }])

    expect(ports.covers.warm).toHaveBeenCalledExactlyOnceWith(['a.png', 'b.png'])
  })

  test('flings the active card with the grade', () => {
    const { ports, runner } = makeRunner()

    runner.run([{ kind: 'fling', grade: Rating.Hard }])

    expect(ports.card.fling).toHaveBeenCalledExactlyOnceWith(Rating.Hard)
  })

  test('hands a score play to the score port', () => {
    const { ports, runner } = makeRunner()
    const play = {
      beat: 'bank',
      from: { points: 0, fortune: 1 },
      to: { points: 4, fortune: 1.1 },
      firings: []
    }

    runner.run([{ kind: 'play-score', play }])

    expect(ports.score.play).toHaveBeenCalledExactlyOnceWith(play)
  })

  test('hands a round path play to the path port', () => {
    const { ports, runner } = makeRunner()

    runner.run([{ kind: 'play-round-path', play: 'glide' }])

    expect(ports.path.play).toHaveBeenCalledExactlyOnceWith('glide')
  })

  test('routes a charge spend to the spend port, not the award port', () => {
    const { ports, runner } = rewardsRunner()
    const effect = {
      kind: 'spend',
      key: 'beginners_luck',
      at: { kind: 'finish' },
      session_id: 's1'
    }

    runner.run([effect])

    expect(ports.rewards.spend).toHaveBeenCalledExactlyOnceWith(effect)
    expect(ports.rewards.award).not.toHaveBeenCalled()
  })

  test('routes a banked score to the award port', () => {
    const { ports, runner } = rewardsRunner()
    const effect = { kind: 'bank-score', key: 'study.score_ladder', clips: 2, session_id: 's1' }

    runner.run([effect])

    expect(ports.rewards.award).toHaveBeenCalledExactlyOnceWith(effect)
    expect(ports.rewards.spend).not.toHaveBeenCalled()
  })

  test('routes a hand play spend to the spend port', () => {
    const { ports, runner } = rewardsRunner()
    const effect = {
      kind: 'spend',
      key: 'draw_again',
      at: { kind: 'play', play: 0, charge: 0 },
      session_id: 's1'
    }

    runner.run([effect])

    expect(ports.rewards.spend).toHaveBeenCalledExactlyOnceWith(effect)
    expect(ports.rewards.award).not.toHaveBeenCalled()
  })

  test('routes a loot drop to the grant port', () => {
    const { ports, runner } = rewardsRunner()
    const effect = { kind: 'grant-loot', key: 'grit', index: 0, session_id: 's1' }

    runner.run([effect])

    expect(ports.rewards.grant).toHaveBeenCalledExactlyOnceWith(effect)
    expect(ports.rewards.award).not.toHaveBeenCalled()
    expect(ports.rewards.spend).not.toHaveBeenCalled()
  })

  test('deals an offer by reporting a roll per offered card', () => {
    const { ports, report, runner } = makeRunner()
    const rolls = [0.1, 0.5, 0.9]
    ports.random = { next: vi.fn(() => rolls.shift()) }

    runner.run([{ kind: 'roll-power-up', key: 'draw_again', card_id: 4, count: 3 }])

    expect(report).toHaveBeenCalledExactlyOnceWith({
      type: 'power-up-rolled',
      key: 'draw_again',
      card_id: 4,
      rolls: [0.1, 0.5, 0.9]
    })
  })

  test('plays a sound effect through the sfx port', () => {
    const { ports, runner } = makeRunner()

    runner.run([{ kind: 'sfx', id: 'nav.page-forward' }])

    expect(ports.sfx).toHaveBeenCalledExactlyOnceWith('nav.page-forward')
  })

  test('a delete prompt asks to confirm with the card count', () => {
    const { ports, runner } = makeRunner()

    runner.run([CONFIRM_DELETE])

    expect(ports.prompts.confirmDelete).toHaveBeenCalledExactlyOnceWith(2)
  })

  test('a confirmed delete reports the confirmed cards', async () => {
    const { report, runner } = makeRunner({ confirmDelete: vi.fn().mockResolvedValue(true) })

    runner.run([CONFIRM_DELETE])
    await flushPromises()

    expect(report).toHaveBeenCalledExactlyOnceWith({ type: 'delete-confirmed', card_ids: [1, 2] })
  })

  test('a dismissed delete prompt reports nothing', async () => {
    const { report, runner } = makeRunner()

    runner.run([CONFIRM_DELETE])
    await flushPromises()

    expect(report).not.toHaveBeenCalled()
  })

  test('a move prompt asks for a target with the prompt', () => {
    const { ports, runner } = makeRunner()

    runner.run([PICK_MOVE_TARGET])

    expect(ports.prompts.pickMoveTarget).toHaveBeenCalledExactlyOnceWith(PICK_MOVE_TARGET)
  })

  test('a picked move target reports the moved cards and their deck', async () => {
    const pickMoveTarget = vi.fn().mockResolvedValue({ deck_id: 9 })
    const { report, runner } = makeRunner({ pickMoveTarget })

    runner.run([PICK_MOVE_TARGET])
    await flushPromises()

    expect(report).toHaveBeenCalledExactlyOnceWith({
      type: 'cards-moved',
      card_ids: [1],
      deck_id: 9
    })
  })

  test('a dismissed move prompt reports nothing', async () => {
    const { report, runner } = makeRunner()

    runner.run([PICK_MOVE_TARGET])
    await flushPromises()

    expect(report).not.toHaveBeenCalled()
  })

  test('a move answered after dispose reports nothing', async () => {
    const answer = deferred()
    const { report, runner } = makeRunner({ pickMoveTarget: vi.fn(() => answer.promise) })
    runner.run([PICK_MOVE_TARGET])

    runner.dispose()
    answer.resolve({ deck_id: 9 })
    await flushPromises()

    expect(report).not.toHaveBeenCalled()
  })

  test('a delete confirmed after dispose reports nothing', async () => {
    const answer = deferred()
    const { report, runner } = makeRunner({ confirmDelete: vi.fn(() => answer.promise) })
    runner.run([CONFIRM_DELETE])

    runner.dispose()
    answer.resolve(true)
    await flushPromises()

    expect(report).not.toHaveBeenCalled()
  })
})

describe('createSessionRunner — round', () => {
  const ROUND = {
    kind: 'record-round',
    session_id: 's1',
    round: { target: 10, score: 12, cleared: true }
  }

  test('records the round through the api port, not the rewards port', () => {
    const { ports, runner } = rewardsRunner()
    ports.api = { recordRound: vi.fn().mockResolvedValue(undefined) }

    runner.run([ROUND])

    expect(ports.api.recordRound).toHaveBeenCalledExactlyOnceWith(ROUND)
    expect(ports.rewards.award).not.toHaveBeenCalled()
  })

  test('a failed round write reports nothing', async () => {
    const { ports, report, runner } = makeRunner()
    ports.api = { recordRound: vi.fn().mockRejectedValue(new Error('offline')) }

    runner.run([ROUND])
    await flushPromises()

    expect(report).not.toHaveBeenCalled()
  })
})

describe('createSessionRunner — bootstrap', () => {
  const FRESH = { stage: 1, tier: 0, moons: [], rounds: [] }

  const ROUND_RECORD = {
    kind: 'record-round',
    session_id: 's1',
    round: { target: 10, score: 4, cleared: false }
  }

  function bootstrapPorts(bootstrap) {
    return {
      ...portsWith(),
      api: { fetchBootstrap: vi.fn().mockResolvedValue(bootstrap) },
      random: { next: () => 0, uuid: () => 'session-1' },
      clock: { now: () => new Date(0) }
    }
  }

  test('the drafted queue deals the pile together with the top-up', async () => {
    const pile = [{ id: 1, deck_id: 1 }]
    const top_up = [
      { id: 7, deck_id: 1 },
      { id: 5, deck_id: 1 }
    ]
    const ports = bootstrapPorts({
      decks: [],
      cards: pile,
      top_up,
      run: { stage: 1, tier: 0, moons: [], rounds: [] }
    })
    const report = vi.fn()
    const runner = createSessionRunner(ports, report)

    runner.run([{ kind: 'fetch-bootstrap', attempt: 1, deck_ids: [1] }])
    await flushPromises()

    const [loaded] = report.mock.calls[0]
    expect(loaded.type).toBe('bootstrap-loaded')
    expect(loaded.draft.cards.map((card) => card.id).sort()).toEqual([1, 5, 7])
  })
  test('waits for a pending round record before it fetches the next bootstrap', async () => {
    const ports = bootstrapPorts({ decks: [], cards: [], top_up: [], run: FRESH })
    const recording = deferred()
    ports.api.recordRound = vi.fn(() => recording.promise)
    const runner = createSessionRunner(ports, vi.fn())

    runner.run([ROUND_RECORD, { kind: 'fetch-bootstrap', attempt: 1, deck_ids: [1] }])
    await flushPromises()

    expect(ports.api.fetchBootstrap).not.toHaveBeenCalled()

    recording.resolve()
    await flushPromises()

    expect(ports.api.fetchBootstrap).toHaveBeenCalledExactlyOnceWith([1])
  })

  test('still fetches the next bootstrap when the round record fails', async () => {
    const ports = bootstrapPorts({ decks: [], cards: [], top_up: [], run: FRESH })
    ports.api.recordRound = vi.fn().mockRejectedValue(new Error('offline'))
    const report = vi.fn()
    const runner = createSessionRunner(ports, report)

    runner.run([ROUND_RECORD, { kind: 'fetch-bootstrap', attempt: 1, deck_ids: [1] }])
    await flushPromises()

    expect(ports.api.fetchBootstrap).toHaveBeenCalledOnce()
    expect(report.mock.calls[0][0].type).toBe('bootstrap-loaded')
  })

  test("the draft carries the run's moons", async () => {
    const run = { ...FRESH, moons: ['eclipse', 'eclipse'] }
    const ports = bootstrapPorts({ decks: [], cards: [], top_up: [], run })
    const report = vi.fn()
    const runner = createSessionRunner(ports, report)

    runner.run([{ kind: 'fetch-bootstrap', attempt: 1, deck_ids: [1] }])
    await flushPromises()

    const [loaded] = report.mock.calls[0]
    expect(loaded.draft.moons).toEqual(['eclipse', 'eclipse'])
  })

  test('the draft carries the run tier', async () => {
    const run = { stage: 4, tier: 1, moons: [], rounds: [] }
    const ports = bootstrapPorts({ decks: [], cards: [], top_up: [], run })
    const report = vi.fn()
    const runner = createSessionRunner(ports, report)

    runner.run([{ kind: 'fetch-bootstrap', attempt: 1, deck_ids: [1] }])
    await flushPromises()

    const [loaded] = report.mock.calls[0]
    expect(loaded.draft.tier).toBe(1)
  })

  test("the load carries the run's stage and finished rounds as its climb", async () => {
    const rounds = [{ stage: 1, score: 120, target: 100 }]
    const run = { stage: 2, tier: 0, moons: [], rounds }
    const ports = bootstrapPorts({ decks: [], cards: [], top_up: [], run })
    const report = vi.fn()
    const runner = createSessionRunner(ports, report)

    runner.run([{ kind: 'fetch-bootstrap', attempt: 1, deck_ids: [1] }])
    await flushPromises()

    const [loaded] = report.mock.calls[0]
    expect(loaded.climb).toEqual({ stage: 2, rounds })
  })
})
