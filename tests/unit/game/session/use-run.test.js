import { describe, test, expect, vi } from 'vite-plus/test'
import { openRun } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'

const NOW = new Date(2026, 0, 10, 12)
const CARDS = ['a', 'b'].map((id) => ({ id, deck_id: 'deck' }))
const DEAL = { cards: CARDS, now: NOW }

const pass = (card_id) => ({ type: 'answer', card_id, passed: true })
const fail = (card_id) => ({ type: 'answer', card_id, passed: false })

function openRound() {
  const runEffect = vi.fn()

  return { ...useRun(openRun(), DEAL, runEffect), runEffect }
}

describe('useRun', () => {
  test('opens on the dealt round and moves on with each input', () => {
    const { session, send } = openRound()
    expect(session.value.phase).toBe('dealt')

    send({ type: 'start' })
    expect(session.value.phase).toBe('studying')

    send({ type: 'flip' })
    expect(session.value.face.side).toBe('answer')
  })

  test('hands over each review and the round result once, in order', () => {
    const { session, send, runEffect } = openRound()

    send({ type: 'start' })
    send(pass('a'))
    send(fail('b'))

    const effects = runEffect.mock.calls.map(([effect]) => effect)
    expect(effects).toEqual([
      { kind: 'save-review', card_id: 'a', passed: true },
      { kind: 'save-review', card_id: 'b', passed: false },
      { kind: 'record-round', ...session.value.result }
    ])
  })

  test('an ignored input changes nothing and hands over nothing', () => {
    const { session, send, runEffect } = openRound()
    const before = session.value

    send(pass('a'))

    expect(session.value).toBe(before)
    expect(runEffect).not.toHaveBeenCalled()
  })

  test('two rounds with a deal between them hand over every review and result once', () => {
    const { session, send, runEffect } = openRound()

    for (const input of [{ type: 'start' }, pass('a'), pass('b')]) send(input)
    const first_result = session.value.result
    send({ type: 'deal', ...DEAL })
    for (const input of [{ type: 'start' }, fail('a'), fail('b')]) send(input)

    const effects = runEffect.mock.calls.map(([effect]) => effect)
    expect(effects).toEqual([
      { kind: 'save-review', card_id: 'a', passed: true },
      { kind: 'save-review', card_id: 'b', passed: true },
      { kind: 'record-round', ...first_result },
      { kind: 'save-review', card_id: 'a', passed: false },
      { kind: 'save-review', card_id: 'b', passed: false },
      { kind: 'record-round', ...session.value.result }
    ])
  })

  test('the next run is set by the time the round result is handed over', () => {
    const { live, send, runEffect } = openRound()
    const stages = []
    runEffect.mockImplementation(({ kind }) => {
      if (kind === 'record-round') stages.push(live.value.next_run?.stage)
    })

    for (const input of [{ type: 'start' }, pass('a'), pass('b')]) send(input)

    expect(stages).toEqual([2])
  })
})
