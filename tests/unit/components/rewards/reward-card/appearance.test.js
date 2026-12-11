import { describe, test, expect } from 'vite-plus/test'
import { appearanceOf, REWARD_FINISHES } from '@/components/rewards/reward-card/appearance'

describe('appearanceOf', () => {
  test('a session score wears the payout paperclip look', () => {
    expect(appearanceOf('study.score_ladder')).toEqual({ palette: 'teal', finish: 'plain' })
  })

  test('a round clear wears a plain green look', () => {
    expect(appearanceOf('study.round_cleared')).toEqual({ palette: 'green', finish: 'plain' })
  })

  test('REWARD_FINISHES lists only the finishes a reward wears', () => {
    expect(REWARD_FINISHES).toEqual(['plain'])
  })
})
