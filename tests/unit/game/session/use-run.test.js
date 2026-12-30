import { describe, test, expect, vi } from 'vite-plus/test'
import { openRun } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'

const NOW = new Date(2026, 0, 10, 12)

const pass = (card_id) => ({ type: 'answer', card_id, passed: true })
const fail = (card_id) => ({ type: 'answer', card_id, passed: false })

function openRound() {
  const cards = ['a', 'b'].map((id) => ({ id, deck_id: 'deck' }))
  const runEffect = vi.fn()

  return { ...useRun(openRun(), { cards, now: NOW }, runEffect), runEffect }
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
})
