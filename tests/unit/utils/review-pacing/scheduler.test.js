import { describe, test, expect } from 'vite-plus/test'
import { SCHEDULER } from '@/utils/review-pacing/scheduler'

describe('SCHEDULER', () => {
  test('schedules with the app fixed pacing', () => {
    expect(SCHEDULER.parameters).toMatchObject({
      request_retention: 0.9,
      learning_steps: ['1m', '10m'],
      relearning_steps: ['10m'],
      maximum_interval: 36500,
      enable_fuzz: true
    })
  })
})
