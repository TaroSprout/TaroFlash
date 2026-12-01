import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import RatingButtons from '@/views/study-session/session-studying/rating-buttons/index.vue'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const {
  display_side,
  show_all_ratings,
  show_rating_buttons,
  loading,
  can_start,
  show_button_preview,
  primed
} = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    display_side: ref('cover'),
    show_all_ratings: ref(false),
    show_rating_buttons: ref(true),
    loading: ref(false),
    can_start: ref(true),
    show_button_preview: ref(false),
    primed: ref(null)
  }
})

const rating_times = { value: { bare: {}, label: {} } }
const { mockDispatch } = vi.hoisted(() => ({ mockDispatch: vi.fn() }))

vi.mock('@/views/study-session/composables/session-prefs', () => ({
  useInjectedSessionPrefs: () => ({ show_all_ratings, show_rating_buttons, show_button_preview })
}))

vi.mock('@/views/study-session/composables/study-session-context', () => ({
  useStudySessionContext: () => ({
    view: { display_side, loading, can_start, rating_times, primed },
    dispatch: mockDispatch
  })
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

function mountRatingButtons({
  side = 'cover',
  show_all_ratings: sar = false,
  loading: is_loading = false,
  can_start: startable = !is_loading,
  primed_grade = null,
  show_rating_buttons: srb = true
} = {}) {
  display_side.value = side
  show_all_ratings.value = sar
  loading.value = is_loading
  can_start.value = startable
  show_rating_buttons.value = srb
  primed.value = primed_grade

  return mount(RatingButtons)
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('RatingButtons', () => {
  beforeEach(() => {
    display_side.value = 'cover'
    show_all_ratings.value = false
    loading.value = false
    can_start.value = true
    show_rating_buttons.value = true
    show_button_preview.value = false
    rating_times.value = { bare: {}, label: {} }
    mockDispatch.mockClear()
  })

  // ── show_rating_buttons: footprint preserved, not removed ─────
  // Buttons stay mounted (invisible via class) rather than v-if'd away, so the
  // layout footprint holds steady. Assert via data-testid presence, not the
  // class that drives the visual hiding.

  describe('show_rating_buttons visibility', () => {
    test('the group and its rating buttons stay in the DOM when show_rating_buttons is false', () => {
      const wrapper = mountRatingButtons({ side: 'back', show_rating_buttons: false })
      expect(wrapper.find('[data-testid="rating-buttons__group"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="rating-buttons__again"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="rating-buttons__good"]').exists()).toBe(true)
    })

    test('the group and its rating buttons are present when show_rating_buttons is true', () => {
      const wrapper = mountRatingButtons({ side: 'back', show_rating_buttons: true })
      expect(wrapper.find('[data-testid="rating-buttons__group"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="rating-buttons__again"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="rating-buttons__good"]').exists()).toBe(true)
    })
  })

  // ── side: 'front' ──────────────────────────────────────────────────────────

  describe('when side is "front"', () => {
    let wrapper

    beforeEach(() => {
      wrapper = mountRatingButtons({ side: 'front' })
    })

    test('does not show the start button', () => {
      expect(wrapper.find('[data-testid="rating-buttons__start"]').exists()).toBe(false)
    })
  })

  // ── side: 'back' + show_all_ratings: true → advanced ──────────

  describe('when side is "back" and show_all_ratings is true (advanced)', () => {
    let wrapper

    beforeEach(() => {
      wrapper = mountRatingButtons({ side: 'back', show_all_ratings: true })
    })

    test('renders the advanced rating buttons container', () => {
      expect(wrapper.find('[data-testid="rating-buttons__advanced"]').exists()).toBe(true)
    })

    test('does not render the simple rating buttons container', () => {
      expect(wrapper.find('[data-testid="rating-buttons__simple"]').exists()).toBe(false)
    })

    test('shows the Again button', () => {
      expect(wrapper.find('[data-testid="rating-buttons__again"]').exists()).toBe(true)
    })

    test('does not show the start button', () => {
      expect(wrapper.find('[data-testid="rating-buttons__start"]').exists()).toBe(false)
    })

    test('clicking Again flings the active card with Rating.Again', async () => {
      await wrapper.find('[data-testid="rating-buttons__again"]').trigger('click')

      expect(mockDispatch).toHaveBeenCalledTimes(1)
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'intent',
        intent: { kind: 'grade', grade: Rating.Again }
      })
    })
  })

  // ── side: 'back' + show_all_ratings: false → simple ────────────

  describe('when side is "back" and show_all_ratings is false (simple)', () => {
    let wrapper

    beforeEach(() => {
      wrapper = mountRatingButtons({ side: 'back', show_all_ratings: false })
    })

    test('renders the simple rating buttons container', () => {
      expect(wrapper.find('[data-testid="rating-buttons__simple"]').exists()).toBe(true)
    })

    test('does not render the advanced rating buttons container', () => {
      expect(wrapper.find('[data-testid="rating-buttons__advanced"]').exists()).toBe(false)
    })

    test('shows the Again button', () => {
      expect(wrapper.find('[data-testid="rating-buttons__again"]').exists()).toBe(true)
    })

    test('shows the Good button', () => {
      expect(wrapper.find('[data-testid="rating-buttons__good"]').exists()).toBe(true)
    })

    test('clicking Again flings the active card with Rating.Again', async () => {
      await wrapper.find('[data-testid="rating-buttons__again"]').trigger('click')

      expect(mockDispatch).toHaveBeenCalledTimes(1)
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'intent',
        intent: { kind: 'grade', grade: Rating.Again }
      })
    })

    test('clicking Good flings the active card with Rating.Good', async () => {
      await wrapper.find('[data-testid="rating-buttons__good"]').trigger('click')

      expect(mockDispatch).toHaveBeenCalledTimes(1)
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'intent',
        intent: { kind: 'grade', grade: Rating.Good }
      })
    })
  })

  // ── side: 'back' default (show_all_ratings defaults to false) ──────────────

  describe('when side is "back" without show_all_ratings prop', () => {
    test('defaults to simple mode (show_all_ratings=false by default)', () => {
      const wrapper = mountRatingButtons({ side: 'back' })
      expect(wrapper.find('[data-testid="rating-buttons__simple"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="rating-buttons__advanced"]').exists()).toBe(false)
    })
  })

  // ── side: 'cover' ──────────────────────────────────────────────────────────

  describe('when side is "cover"', () => {
    let wrapper

    beforeEach(() => {
      wrapper = mountRatingButtons({ side: 'cover' })
    })

    test('shows the start button', () => {
      expect(wrapper.find('[data-testid="rating-buttons__start"]').exists()).toBe(true)
    })

    test('does not show the Again button', () => {
      expect(wrapper.find('[data-testid="rating-buttons__again"]').exists()).toBe(false)
    })

    test('clicking the start button dispatches the start intent', async () => {
      await wrapper.find('[data-testid="rating-buttons__start"]').trigger('click')

      expect(mockDispatch).toHaveBeenCalledTimes(1)
      expect(mockDispatch).toHaveBeenCalledWith({ type: 'intent', intent: { kind: 'start' } })
    })

    test('start button shown regardless of show_all_ratings', () => {
      const w = mountRatingButtons({ side: 'cover', show_all_ratings: true })
      expect(w.find('[data-testid="rating-buttons__start"]').exists()).toBe(true)
    })

    test('does NOT render the advanced subcomponent on cover side', () => {
      expect(wrapper.find('[data-testid="rating-buttons__advanced"]').exists()).toBe(false)
    })

    test('does NOT render the simple subcomponent on cover side', () => {
      expect(wrapper.find('[data-testid="rating-buttons__simple"]').exists()).toBe(false)
    })
  })

  // ── side: 'cover' + loading prop ───────────────────────────────

  describe('when side is "cover" and loading is true', () => {
    test('clicking the start button does NOT dispatch start while loading', async () => {
      const wrapper = mountRatingButtons({ side: 'cover', loading: true })
      await wrapper.find('[data-testid="rating-buttons__start"]').trigger('click')

      expect(mockDispatch).not.toHaveBeenCalled()
    })

    test('the start button is disabled while loading', () => {
      const wrapper = mountRatingButtons({ side: 'cover', loading: true })
      expect(
        wrapper.find('[data-testid="rating-buttons__start"]').attributes('aria-disabled')
      ).toBe('true')
    })
  })

  describe('when side is "cover" and the load failed', () => {
    test('the start button is disabled without a loading spinner', () => {
      const wrapper = mountRatingButtons({ side: 'cover', loading: false, can_start: false })
      const start = wrapper.find('[data-testid="rating-buttons__start"]')

      expect(start.attributes('aria-disabled')).toBe('true')
      expect(start.find('[data-src="loading-dots"]').exists()).toBe(false)
    })

    test('clicking the start button does NOT dispatch start', async () => {
      const wrapper = mountRatingButtons({ side: 'cover', loading: false, can_start: false })
      await wrapper.find('[data-testid="rating-buttons__start"]').trigger('click')

      expect(mockDispatch).not.toHaveBeenCalled()
    })
  })

  describe('when side is "cover" and loading is false', () => {
    test('clicking the start button dispatches start when not loading', async () => {
      const wrapper = mountRatingButtons({ side: 'cover', loading: false })
      await wrapper.find('[data-testid="rating-buttons__start"]').trigger('click')

      expect(mockDispatch).toHaveBeenCalledWith({ type: 'intent', intent: { kind: 'start' } })
    })

    test('the start button is not disabled when not loading', () => {
      const wrapper = mountRatingButtons({ side: 'cover', loading: false })
      expect(
        wrapper.find('[data-testid="rating-buttons__start"]').attributes('aria-disabled')
      ).toBeUndefined()
    })
  })

  // ── primed_grade prop forwarding ──────────────────────────────

  describe('primed_grade forwarding to advanced-rating-buttons', () => {
    test('primed_grade=Rating.Again marks again button active in advanced mode', () => {
      const wrapper = mountRatingButtons({
        side: 'back',
        show_all_ratings: true,
        primed_grade: Rating.Again
      })
      expect(wrapper.find('[data-testid="rating-buttons__again"]').attributes('data-active')).toBe(
        'true'
      )
    })

    test('primed_grade=null leaves again button inactive in advanced mode', () => {
      const wrapper = mountRatingButtons({
        side: 'back',
        show_all_ratings: true,
        primed_grade: null
      })
      expect(
        wrapper.find('[data-testid="rating-buttons__again"]').attributes('data-active')
      ).toBeUndefined()
    })
  })

  describe('primed_grade forwarding to simple-rating-buttons', () => {
    test('primed_grade=Rating.Again marks again button active in simple mode', () => {
      const wrapper = mountRatingButtons({
        side: 'back',
        show_all_ratings: false,
        primed_grade: Rating.Again
      })
      expect(wrapper.find('[data-testid="rating-buttons__again"]').attributes('data-active')).toBe(
        'true'
      )
    })

    test('primed_grade=Rating.Good marks good button active in simple mode', () => {
      const wrapper = mountRatingButtons({
        side: 'back',
        show_all_ratings: false,
        primed_grade: Rating.Good
      })
      expect(wrapper.find('[data-testid="rating-buttons__good"]').attributes('data-active')).toBe(
        'true'
      )
    })

    test('primed_grade=null leaves both buttons inactive in simple mode', () => {
      const wrapper = mountRatingButtons({
        side: 'back',
        show_all_ratings: false,
        primed_grade: null
      })
      expect(
        wrapper.find('[data-testid="rating-buttons__again"]').attributes('data-active')
      ).toBeUndefined()
      expect(
        wrapper.find('[data-testid="rating-buttons__good"]').attributes('data-active')
      ).toBeUndefined()
    })
  })
})
