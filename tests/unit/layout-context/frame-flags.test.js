import { describe, test, expect } from 'vite-plus/test'
import { frameFlags } from '@/layout-context/frame-flags'

const answer = {
  layout_mode: 'side-dock',
  dock_lane: 'app',
  has_top_status_bar: false,
  camera_corner: 'none'
}

describe('frameFlags', () => {
  test('a null answer sets no flags', () => {
    expect(frameFlags(null)).toEqual({})
  })

  test('omits the status bar and camera flags when absent', () => {
    expect(frameFlags(answer)['data-top-status-bar']).toBeUndefined()
    expect(frameFlags(answer)['data-camera-corner']).toBeUndefined()
  })

  test('a top status bar sets the flag to "true"', () => {
    expect(frameFlags({ ...answer, has_top_status_bar: true })['data-top-status-bar']).toBe('true')
  })

  test.each(['top-left', 'bottom-right'])('camera corner %s is passed through', (corner) => {
    expect(frameFlags({ ...answer, camera_corner: corner })['data-camera-corner']).toBe(corner)
  })

  test.each(['bottom-dock', 'side-dock', 'desktop'])('mode %s is passed through', (mode) => {
    expect(frameFlags({ ...answer, layout_mode: mode })['data-layout-mode']).toBe(mode)
  })

  test.each(['none', 'app', 'os'])('lane %s is passed through', (lane) => {
    expect(frameFlags({ ...answer, dock_lane: lane })['data-dock-lane']).toBe(lane)
  })
})
