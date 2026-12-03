import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { StudyCardReviewLabels } from '@tests/support/views/study-session/sections/study-card-review-labels/study-card-review-labels.js'

const RATING_LABELS = {
  [Rating.Again]: 'again label',
  [Rating.Hard]: 'hard label',
  [Rating.Good]: 'good label',
  [Rating.Easy]: 'easy label'
}

function mountLabels(props = {}) {
  return StudyCardReviewLabels.mount({
    props: { offset: 0, drag_rating: Rating.Good, ...props }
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

  test('labels each side with its projected review', () => {
    const wrapper = mountLabels({ rating_labels: RATING_LABELS })

    expect(wrapper.fail.projected_review.text()).toBe('again label')
    expect(wrapper.pass.projected_review.text()).toBe('good label')
  })

  test('with all ratings shown, the pass side follows the drag rating', () => {
    const wrapper = mountLabels({
      show_all_ratings: true,
      drag_rating: Rating.Easy,
      rating_labels: RATING_LABELS
    })

    expect(wrapper.pass.projected_review.text()).toBe('easy label')
  })

  test('renders no projected review without rating labels', () => {
    const wrapper = mountLabels()

    expect(wrapper.fail.projected_review.exists()).toBe(false)
    expect(wrapper.pass.projected_review.exists()).toBe(false)
  })
})
