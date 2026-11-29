import { describe, test, expect } from 'vite-plus/test'
import { announcementOf, appearanceOf, labelOf } from '@/views/study-session/award-announcement'

describe('announcementOf', () => {
  test.each([
    [{ kind: 'award-pass-clip', count: 5, recover: false }, 'pass-clip-5', 'study.pass_clip'],
    [{ kind: 'award-close-call', ordinal: 2, recover: false }, 'close-call-2', 'study.close_call'],
    [{ kind: 'award-hot-streak', recover: false }, 'hot-streak', 'study.hot_streak']
  ])('announces %o under %s', (effect, key, reward) => {
    expect(announcementOf(effect)).toEqual({ key, reward, amount: 1, step: 0 })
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
    expect(appearanceOf('study.pass_clip')).toEqual({ palette: 'teal', finish: 'plain' })
  })

  test('a close call wears the paperclip palette in foil', () => {
    expect(appearanceOf('study.close_call')).toEqual({ palette: 'teal', finish: 'foil' })
  })

  test('a hot streak wears the pink palette in foil', () => {
    expect(appearanceOf('study.hot_streak')).toEqual({ palette: 'pink', finish: 'foil' })
  })
})

describe('labelOf', () => {
  test.each([
    ['study.pass_clip', 'study-session.award-announcement.pass-clip-label'],
    ['study.close_call', 'study-session.award-announcement.close-call-label'],
    ['study.hot_streak', 'study-session.award-announcement.hot-streak-label']
  ])('%s reads its own label', (reward, key) => {
    expect(labelOf(reward)).toEqual({ key, params: {} })
  })
})
