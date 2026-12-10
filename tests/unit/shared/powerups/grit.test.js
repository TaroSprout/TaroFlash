import { describe, test, expect } from 'vite-plus/test'
import { gritItem } from '@shared/items'
import {
  GRIT_FORTUNE_PER_STACK,
  GRIT_MAX_STACKS,
  NO_RAISE,
  POWER_UP_BY_KEY,
  POWER_UP_FORTUNE,
  SPENT_IF_FIRED,
  applyChange,
  grit,
  gritStacks
} from '@shared/powerups'
import { passPlay } from '@tests/fixtures/power-up-play'

const HAND_PLAY = { kind: 'hand-play', key: 'draw_again', card_id: 9, picked: 8 }

function entry(passed, hard, card_id = 1) {
  const { answer } = passPlay({ passed, hard })

  return { kind: 'answer', answer: { ...answer, card_id, weight: 1, difficulty_factor: 1 } }
}

const HARD_FAIL = entry(false, true)
const EASY_FAIL = entry(false, false)
const PASS = entry(true, false)

function playAfter(history, facts = {}) {
  return { ...passPlay(facts), history }
}

function boostOf(play) {
  return grit.changes.reduce((sum, change) => applyChange(sum, change, play), NO_RAISE).fortune
}

describe('grit', () => {
  test('is a slotted power-up spent if it fires', () => {
    expect(grit).toMatchObject({ item: gritItem, play: 'slotted', cost: SPENT_IF_FIRED })
  })

  test('raises Fortune a tenth per stack, up to five stacks', () => {
    expect(GRIT_FORTUNE_PER_STACK).toBe(0.1)
    expect(GRIT_MAX_STACKS).toBe(5)
  })

  test('shows the shop its Fortune per stack', () => {
    expect(POWER_UP_FORTUNE.grit).toBe(GRIT_FORTUNE_PER_STACK)
  })

  test('is found by its key among the power-ups', () => {
    expect(POWER_UP_BY_KEY.grit).toBe(grit)
  })

  test('holds no stacks with no history', () => {
    expect(gritStacks(playAfter([]))).toBe(0)
  })

  test('adds a stack for each fail on a tough card', () => {
    expect(gritStacks(playAfter([HARD_FAIL, HARD_FAIL, HARD_FAIL]))).toBe(3)
  })

  test('adds nothing for a fail on an easier card', () => {
    expect(gritStacks(playAfter([EASY_FAIL, HARD_FAIL, EASY_FAIL]))).toBe(1)
  })

  test('caps the stacks at five', () => {
    const fails = Array.from({ length: 8 }, () => HARD_FAIL)

    expect(gritStacks(playAfter(fails))).toBe(GRIT_MAX_STACKS)
  })

  test('resets the stacks on any pass', () => {
    expect(gritStacks(playAfter([HARD_FAIL, HARD_FAIL, PASS, HARD_FAIL]))).toBe(1)
  })

  test('reads straight through a hand play', () => {
    expect(gritStacks(playAfter([HARD_FAIL, HAND_PLAY, HARD_FAIL]))).toBe(2)
  })

  test('fires on a pass after a tough fail', () => {
    expect(grit.fires(playAfter([HARD_FAIL]))).toBe(true)
  })

  test('does not fire on a pass with no stacks', () => {
    expect(grit.fires(playAfter([EASY_FAIL, PASS]))).toBe(false)
  })

  test('does not fire on a fail, whatever the stacks', () => {
    expect(grit.fires(playAfter([HARD_FAIL], { passed: false, hard: true }))).toBe(false)
  })

  test.each([
    [1, 0.1],
    [3, 0.3],
    [5, 0.5],
    [7, 0.5]
  ])('pays %i stacks as %s Fortune', (count, fortune) => {
    const fails = Array.from({ length: count }, () => HARD_FAIL)

    expect(boostOf(playAfter(fails))).toBe(fortune)
  })
})
