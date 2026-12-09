import { describe, test, expect } from 'vite-plus/test'
import { StudyCardReviewLabels } from '@tests/support/views/study-session/sections/study-card-review-labels/study-card-review-labels.js'

function mountLabels(props = {}) {
  return StudyCardReviewLabels.mount({
    props: { offset: 0, ...props }
  })
}

function isVisible(wrapper, side) {
  return wrapper.label(side).root.classes('review-label--visible')
}

describe('StudyCardReviewLabels', () => {
  test.each([
    [0, false, false],
    [50, false, false],
    [51, true, false],
    [-50, false, false],
    [-51, false, true]
  ])('at offset %i, pass shows %s and fail shows %s', (offset, pass, fail) => {
    const wrapper = mountLabels({ offset })

    expect(isVisible(wrapper, 'pass')).toBe(pass)
    expect(isVisible(wrapper, 'fail')).toBe(fail)
  })

  test('marks the fail label as the danger palette', () => {
    const wrapper = mountLabels()

    expect(wrapper.fail.root.attributes('data-palette')).toBe('danger')
  })
})
