import { describe, test, expect, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { usePassClips } from '@/views/study-session/composables/use-pass-clips'

function recordAll(clips, card_ids) {
  return card_ids.map((card_id) => clips.record(card_id))
}

function ids(count, from = 1) {
  return Array.from({ length: count }, (_, index) => index + from)
}

describe('usePassClips', () => {
  let session_id
  let clips

  beforeEach(() => {
    session_id = ref('s1')
    clips = usePassClips(session_id)
  })

  test('starts with no clips earned', () => {
    expect(clips.earned.value).toBe(0)
    expect(clips.thresholds.value).toEqual([])
  })

  test('a pass reports the count only when it reaches a seeded threshold', () => {
    const reached = recordAll(clips, ids(11)).filter((count) => count !== undefined)

    expect(reached).toEqual([5, 11])
  })

  test('counts each threshold reached', () => {
    recordAll(clips, ids(24))

    expect(clips.earned.value).toBe(4)
    expect(clips.thresholds.value).toEqual([5, 11, 17, 24])
  })

  test('knows which cards have passed', () => {
    clips.record(3)

    expect(clips.has(3)).toBe(true)
    expect(clips.has(4)).toBe(false)
  })

  test('follows the live session id', () => {
    session_id.value = 's2'

    recordAll(clips, ids(7))

    expect(clips.thresholds.value).toEqual([7])
  })

  test('restore rebuilds the same thresholds from the passed cards, ignoring duplicates', () => {
    clips.restore([...ids(12), 1, 2])

    expect(clips.thresholds.value).toEqual([5, 11])
    expect(clips.has(12)).toBe(true)
  })

  test('snapshot lists the passed cards in order', () => {
    recordAll(clips, [3, 1, 2])

    expect(clips.snapshot()).toEqual([3, 1, 2])
  })

  test('the next pass after a restore continues the count', () => {
    clips.restore(ids(4))

    expect(clips.record(50)).toBe(5)
  })
})
