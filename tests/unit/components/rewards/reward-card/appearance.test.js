import { describe, test, expect } from 'vite-plus/test'
import { appearanceOf } from '@/components/rewards/reward-card/appearance'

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
