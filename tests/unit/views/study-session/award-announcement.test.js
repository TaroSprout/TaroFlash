import { describe, test, expect } from 'vite-plus/test'
import { announcementOf, appearanceOf, labelOf } from '@/views/study-session/award-announcement'

describe('announcementOf', () => {
  test.each([
    [{ kind: 'award-pass-clip', count: 5, recover: false }, 'pass-clip-5'],
    [{ kind: 'award-close-call', ordinal: 2, recover: false }, 'close-call-2'],
    [{ kind: 'award-hot-streak', recover: false }, 'hot-streak']
  ])('announces %o under %s', (effect, key) => {
    expect(announcementOf(effect)).toEqual({ key, kind: effect.kind, amount: 1, step: 0 })
  })

  test('carries its step in the award run', () => {
    const announcement = announcementOf({ kind: 'award-hot-streak', recover: false }, 2)

    expect(announcement.step).toBe(2)
  })

  test.each([
    [{ kind: 'award-pass-clip', count: 5, recover: true }],
    [{ kind: 'award-close-call', ordinal: 2, recover: true }],
    [{ kind: 'award-hot-streak', recover: true }]
  ])('never announces a recovered %o', (effect) => {
    expect(announcementOf(effect)).toBeNull()
  })

  test('gives each pass clip moment its own key', () => {
    const first = announcementOf({ kind: 'award-pass-clip', count: 5, recover: false })
    const second = announcementOf({ kind: 'award-pass-clip', count: 10, recover: false })

    expect(first.key).not.toBe(second.key)
  })
})

describe('appearanceOf', () => {
  test('a pass clip wears the payout paperclip look', () => {
    expect(appearanceOf('award-pass-clip')).toEqual({ palette: 'teal', finish: 'plain' })
  })

  test('a close call wears the paperclip palette in foil', () => {
    expect(appearanceOf('award-close-call')).toEqual({ palette: 'teal', finish: 'foil' })
  })

  test('a hot streak wears the pink palette in foil', () => {
    expect(appearanceOf('award-hot-streak')).toEqual({ palette: 'pink', finish: 'foil' })
  })
})

describe('labelOf', () => {
  test.each([
    ['award-pass-clip', 'study-session.award-announcement.pass-clip-label'],
    ['award-close-call', 'study-session.award-announcement.close-call-label'],
    ['award-hot-streak', 'study-session.award-announcement.hot-streak-label']
  ])('%s reads its own label', (kind, key) => {
    expect(labelOf(kind)).toEqual({ key, params: {} })
  })
})
