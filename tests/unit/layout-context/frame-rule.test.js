import { describe, test, expect } from 'vite-plus/test'
import { frameRule, isSameAnswer } from '@/layout-context/frame-rule'
import { WIDTH_LINES } from '@/utils/width-lines'

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 }

function answerFor(width, insets = {}) {
  return frameRule({ width, insets: { ...NO_INSETS, ...insets } }, WIDTH_LINES)
}

describe('frameRule', () => {
  test.each([
    [1279, 'side-dock'],
    [1280, 'desktop'],
    [1281, 'desktop']
  ])('window width %i picks %s', (width, mode) => {
    expect(answerFor(width).layout_mode).toBe(mode)
  })

  test.each([
    [599, 'bottom-dock'],
    [600, 'side-dock']
  ])('app width %i picks %s', (width, mode) => {
    expect(answerFor(width).layout_mode).toBe(mode)
  })

  test('left inset shrinks the app width below the side-dock line', () => {
    expect(answerFor(610, { left: 20 }).layout_mode).toBe('bottom-dock')
  })

  test('right inset shrinks the app width below the side-dock line', () => {
    expect(answerFor(610, { right: 20 }).layout_mode).toBe('bottom-dock')
  })

  test('both side insets count together', () => {
    expect(answerFor(620, { left: 10, right: 11 }).layout_mode).toBe('bottom-dock')
    expect(answerFor(620, { left: 10, right: 10 }).layout_mode).toBe('side-dock')
  })

  test('top and bottom insets do not shrink the app width', () => {
    expect(answerFor(600, { top: 50, bottom: 50 }).layout_mode).toBe('side-dock')
  })

  test('side insets never turn desktop off', () => {
    expect(answerFor(1280, { left: 400, right: 400 }).layout_mode).toBe('desktop')
  })

  test('side-dock claims the app dock lane', () => {
    expect(answerFor(800).dock_lane).toBe('app')
  })

  test.each([400, 1400])('width %i has no dock lane', (width) => {
    expect(answerFor(width).dock_lane).toBe('none')
  })

  test('the web answer has no status bar and no camera corner', () => {
    expect(answerFor(800)).toMatchObject({ has_top_status_bar: false, camera_corner: 'none' })
  })

  test.each([
    [466, { right: 84, bottom: 34 }, 'side-dock', 'os'],
    [678, { right: 84, bottom: 34 }, 'side-dock', 'os'],
    [466, { right: 83, bottom: 34 }, 'bottom-dock', 'none'],
    [678, { left: 84, right: 0, bottom: 34 }, 'bottom-dock', 'none']
  ])('width %i with insets %j picks %s in the %s lane', (width, insets, mode, lane) => {
    expect(answerFor(width, insets)).toMatchObject({ layout_mode: mode, dock_lane: lane })
  })

  test('a right inset of 84 claims the os lane even when app width is wide enough', () => {
    expect(answerFor(900, { right: 84 })).toMatchObject({
      layout_mode: 'side-dock',
      dock_lane: 'os'
    })
  })

  test('a right inset of 84 never beats desktop', () => {
    expect(answerFor(1280, { right: 84 })).toMatchObject({
      layout_mode: 'desktop',
      dock_lane: 'none'
    })
  })

  test.each([
    [81, false],
    [82, true]
  ])('top inset %i has top status bar %s', (top, expected) => {
    expect(answerFor(678, { top }).has_top_status_bar).toBe(expected)
  })

  test('the top inset leaves the layout mode unchanged', () => {
    expect(answerFor(466, { top: 81 }).layout_mode).toBe('bottom-dock')
    expect(answerFor(466, { top: 82 }).layout_mode).toBe('bottom-dock')
  })

  test.each([
    [83, 'none'],
    [84, 'top-left']
  ])('left inset %i puts the camera at %s', (left, corner) => {
    expect(answerFor(678, { left }).camera_corner).toBe(corner)
  })
})

describe('isSameAnswer', () => {
  const base = {
    layout_mode: 'side-dock',
    dock_lane: 'app',
    has_top_status_bar: false,
    camera_corner: 'none'
  }

  test('a null previous answer is never the same', () => {
    expect(isSameAnswer(null, base)).toBe(false)
  })

  test('equal answers are the same', () => {
    expect(isSameAnswer({ ...base }, base)).toBe(true)
  })

  test.each([
    ['layout_mode', 'desktop'],
    ['dock_lane', 'os'],
    ['has_top_status_bar', true],
    ['camera_corner', 'top-left']
  ])('a differing %s is not the same', (key, value) => {
    expect(isSameAnswer({ ...base, [key]: value }, base)).toBe(false)
  })
})
