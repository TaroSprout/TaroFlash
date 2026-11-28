import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PHONE, resetViewport, setViewport } from '@tests/helpers/viewport'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import ReaderView from '@/views/reader/index.vue'
import ReaderDock from '@/views/reader/dock.vue'
import ReaderSettings from '@/views/reader/reader-settings.vue'
import PageStrip from '@/views/reader/page-strip.vue'
import BookMeasure from '@/views/reader/book-measure.vue'
import ReaderSkeleton from '@/views/reader/skeleton.vue'
import ReaderPage from '@/views/reader/page.vue'
import TermSheet from '@/views/reader/term-popover/term-sheet.vue'
import TranslationBand from '@/views/reader/translation-band.vue'

const PageStripSlotStub = defineComponent({
  setup(_props, { slots }) {
    return () =>
      h('div', {}, [
        slots.default?.({ pageIndex: 0, primary: true }),
        slots.default?.({ pageIndex: 1, primary: false })
      ])
  }
})

const ReaderDockStub = defineComponent({
  props: ReaderDock.props,
  emits: ['open-settings', 'close-settings'],
  setup(_props, { emit }) {
    return () =>
      h('div', [
        h('button', {
          'data-testid': 'dock-stub__open-settings',
          onClick: () => emit('open-settings')
        }),
        h('button', {
          'data-testid': 'dock-stub__close-settings',
          onClick: () => emit('close-settings')
        })
      ])
  }
})

function makeBookMeasureStub(bandHeightAt) {
  return defineComponent({
    props: BookMeasure.props,
    setup(_props, { expose }) {
      expose({ bandHeightAt })
      return () => h('div')
    }
  })
}

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const {
  mockUseLessonReader,
  mockUseReaderProgress,
  mockUsePagination,
  mockUsePageAudioSync,
  mockUseWordSelection,
  mockUseResizeFreeze,
  mockUseDockDeclaration
} = vi.hoisted(() => ({
  mockUseLessonReader: vi.fn(),
  mockUseReaderProgress: vi.fn(),
  mockUsePagination: vi.fn(),
  mockUsePageAudioSync: vi.fn(),
  mockUseWordSelection: vi.fn(),
  mockUseResizeFreeze: vi.fn(),
  mockUseDockDeclaration: vi.fn()
}))

vi.mock('@/composables/dock/declarations', async (importOriginal) => ({
  ...(await importOriginal()),
  useDockDeclaration: mockUseDockDeclaration
}))

const { layoutContext } = vi.hoisted(() => ({
  layoutContext: { answer: { value: null }, insets: { value: null } }
}))

vi.mock('@/views/reader/composables/lesson-reader', () => ({
  useLessonReader: mockUseLessonReader,
  lessonReaderKey: Symbol('lessonReader')
}))

vi.mock('@/views/reader/composables/reader-progress', () => ({
  useReaderProgress: mockUseReaderProgress
}))

vi.mock('@/views/reader/composables/pagination', () => ({
  usePagination: mockUsePagination
}))

vi.mock('@/views/reader/composables/reader-sync', () => ({
  usePageAudioSync: mockUsePageAudioSync
}))

vi.mock('@/views/reader/composables/resize-freeze', () => ({
  useResizeFreeze: mockUseResizeFreeze
}))

vi.mock('@/composables/audio-reader/word-selection', () => ({
  useWordSelection: mockUseWordSelection
}))

const { is_wide } = vi.hoisted(() => ({ is_wide: { value: false } }))

vi.mock('@/layout-context/column-width', async () => {
  const { computed } = await import('vue')
  const column = () => ({
    width: { value: 0 },
    atLeast: () => computed(() => is_wide.value)
  })
  return { useColumnWidth: column, provideColumn: column }
})

vi.mock('@/layout-context', async (importOriginal) => {
  const { viewport } = await import('@tests/helpers/viewport')
  return {
    ...(await importOriginal()),
    useViewport: () => viewport,
    useLayoutContext: () => ({ answer: layoutContext.answer }),
    useSafeInsets: () => layoutContext.insets
  }
})

vi.mock('@/utils/animations/overlay', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    playEnter: vi.fn(() => completingAnimation()),
    playLeave: vi.fn(() => completingAnimation())
  }
})

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makePlayer(overrides = {}) {
  return {
    current_time: ref(0),
    duration: ref(120),
    is_playing: ref(false),
    playback_rate: ref(1),
    loaded: ref(true),
    play: vi.fn(),
    pause: vi.fn(),
    seek: vi.fn(),
    resumeAt: vi.fn(),
    skip: vi.fn(),
    setPlaybackRate: vi.fn(),
    playClip: vi.fn(),
    ...overrides
  }
}

function makeReader(overrides = {}) {
  return {
    lesson: ref({ id: 1 }),
    paragraphs: ref([]),
    sentences: ref([]),
    matches: ref(new Map()),
    audio_url: ref('https://example.test/audio.mp3'),
    active_word: ref(-1),
    selection: ref(null),
    popover_open: ref(false),
    target_lang: 'English',
    selected_term_decks: ref([]),
    openTerm: vi.fn(),
    closeTerm: vi.fn(),
    playFromHere: vi.fn(),
    playClip: vi.fn(),
    seekToWord: vi.fn(),
    player: makePlayer(),
    ...overrides
  }
}

function mountReader({
  reader = makeReader(),
  restored = true,
  page_count = 3,
  pages = [],
  footprints = [],
  pageIndexOfWord = () => 0,
  spreadKeyOf = () => undefined,
  spread_keys = [],
  bandHeightAt = () => 0,
  onTurn = vi.fn(),
  stubs = {},
  resize = { viewport_width: ref(1000), viewport_height: ref(800), stage: ref('idle') },
  wordSelection
} = {}) {
  mockUseLessonReader.mockReturnValue(reader)
  mockUseReaderProgress.mockReturnValue({ restored: ref(restored) })
  mockUseResizeFreeze.mockReturnValue(resize)
  mockUsePagination.mockReturnValue({
    pages: ref(pages),
    page_count: ref(page_count),
    anchor_page: ref(0),
    pageFootprints: ref(footprints),
    spread_keys: ref(spread_keys),
    pageIndexOfWord,
    spreadKeyOf
  })
  mockUsePageAudioSync.mockReturnValue({ onTurn })
  mockUseWordSelection.mockReturnValue(
    wordSelection ?? {
      onPointerDown: vi.fn(),
      onPointerMove: vi.fn(),
      onPointerUp: vi.fn(),
      onPointerLeave: vi.fn(),
      onPointerCancel: vi.fn()
    }
  )

  const wrapper = shallowMount(ReaderView, {
    props: { collectionId: '1', lessonId: '2' },
    attachTo: document.body,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
      stubs: {
        Teleport: false,
        transition: false,
        Layer: false,
        SettingsSheet: false,
        BookMeasure: makeBookMeasureStub(bandHeightAt),
        ReaderDock: ReaderDockStub,
        ...stubs
      }
    }
  })
  mounted.push(wrapper)
  return wrapper
}

const mounted = []
const settingsSheet = () => document.querySelector('[data-testid="settings-sheet__panel"]')

beforeEach(() => {
  layoutContext.answer = ref({ layout_mode: 'bottom-dock' })
  layoutContext.insets = ref({ top: 0, right: 0, bottom: 0, left: 0 })
  is_wide.value = false
  resetViewport()
  setViewport(PHONE)
  mountOverlayLayers()
  vi.clearAllMocks()
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  removeOverlayLayers()
})

describe('ReaderView', () => {
  test('declares no dock of its own — the reader dock does', () => {
    mountReader()

    expect(mockUseDockDeclaration).not.toHaveBeenCalled()
  })

  test('keeps the full controls row in the page on a bottom-dock window', () => {
    const wrapper = mountReader()

    expect(wrapper.findComponent(ReaderDock).props('controls')).toBe('full')
  })

  test('leaves only the scrubber in the page on a side-dock window', () => {
    layoutContext.answer.value = { layout_mode: 'side-dock' }
    const wrapper = mountReader()

    expect(wrapper.findComponent(ReaderDock).props('controls')).toBe('scrubber')
  })

  test('renders the reader root and viewport', () => {
    const wrapper = mountReader()

    expect(wrapper.find('[data-testid="reader"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="reader__viewport"]').exists()).toBe(true)
  })

  test('shows the skeleton while the lesson has not loaded', () => {
    const wrapper = mountReader({ reader: makeReader({ lesson: ref(null) }) })

    expect(wrapper.findComponent(ReaderSkeleton).exists()).toBe(true)
  })

  test('shows the skeleton while progress has not been restored yet', () => {
    const wrapper = mountReader({ restored: false })

    expect(wrapper.findComponent(ReaderSkeleton).exists()).toBe(true)
  })

  test('shows the skeleton while pagination has not produced any pages yet', () => {
    const wrapper = mountReader({ page_count: 0 })

    expect(wrapper.findComponent(ReaderSkeleton).exists()).toBe(true)
  })

  test('hides the skeleton once the lesson is loaded, restored, and paginated', () => {
    const wrapper = mountReader({
      restored: true,
      page_count: 3,
      pages: [{ word_start_index: 0, word_end_index: 5, footprint: 0, empty: false }]
    })

    expect(wrapper.findComponent(ReaderSkeleton).exists()).toBe(false)
  })

  test('keeps the skeleton while the resume page is still the last page measured', () => {
    const wrapper = mountReader({
      restored: true,
      page_count: 1,
      pages: [{ word_start_index: 0, word_end_index: 5, footprint: 0, empty: false }]
    })

    expect(wrapper.findComponent(ReaderSkeleton).exists()).toBe(true)
  })

  test('a resize covers the re-layout with its snapshot, not the skeleton', async () => {
    const stage = ref('resizing')
    const wrapper = mountReader({
      page_count: 0,
      resize: { viewport_width: ref(1000), viewport_height: ref(800), stage }
    })
    expect(wrapper.findComponent(ReaderSkeleton).exists()).toBe(false)

    stage.value = 'committed'
    await nextTick()
    expect(wrapper.findComponent(ReaderSkeleton).exists()).toBe(false)
  })

  test('binds the audio element src to the reader audio_url', () => {
    const reader = makeReader({ audio_url: ref('https://example.test/lesson.mp3') })
    const wrapper = mountReader({ reader })

    expect(wrapper.find('[data-testid="reader__audio"]').attributes('src')).toBe(
      'https://example.test/lesson.mp3'
    )
  })

  test('opening settings from the controls shows the settings sheet, closing it hides it', async () => {
    const wrapper = mountReader()

    expect(settingsSheet()).toBeNull()

    await wrapper.find('[data-testid="dock-stub__open-settings"]').trigger('click')
    await flushPromises()
    expect(settingsSheet()).not.toBeNull()

    await wrapper.findComponent(ReaderSettings).vm.$emit('close')
    await flushPromises()
    expect(settingsSheet()).toBeNull()
  })

  test('on desktop the settings open in the controls, not the sheet', async () => {
    is_wide.value = true
    const wrapper = mountReader()

    await wrapper.find('[data-testid="dock-stub__open-settings"]').trigger('click')

    expect(wrapper.findComponent(ReaderDock).props('settingsOpen')).toBe(true)
    expect(settingsSheet()).toBeNull()

    await wrapper.find('[data-testid="dock-stub__close-settings"]').trigger('click')
    expect(wrapper.findComponent(ReaderDock).props('settingsOpen')).toBe(false)
  })

  test('forwards a page-strip turn to the onTurn handler by its spread key', async () => {
    const onTurn = vi.fn()
    const wrapper = mountReader({ onTurn })

    await wrapper.findComponent(PageStrip).vm.$emit('turn', 24)

    expect(onTurn).toHaveBeenCalledWith(24)
  })

  test('shows the strip at the reading position, its spreads keyed by their first word', async () => {
    const wrapper = mountReader()
    const strip = wrapper.findComponent(PageStrip)
    expect(strip.props('position')).toBe(0)

    const { locate } = mockUsePageAudioSync.mock.calls.at(-1)[0]
    locate(42)
    await nextTick()

    expect(strip.props('position')).toBe(42)
    expect(strip.props('spreadKeys')).toEqual([])
  })

  test('passes the lesson paragraphs through to book-measure', () => {
    const paragraphs = ref([{ index: 0, sentence: 'hi', start: 0, end: 1, words: [] }])
    const wrapper = mountReader({ reader: makeReader({ paragraphs }) })

    expect(wrapper.findComponent(BookMeasure).props('paragraphs')).toEqual(paragraphs.value)
  })

  test('measures first around the paragraph the sync locates the reading position in', async () => {
    const paragraphs = ref([
      { index: 0, sentence: 'a', start: 0, end: 1, words: [{ display: 'a', start: 0, index: 0 }] },
      { index: 1, sentence: 'b', start: 1, end: 2, words: [{ display: 'b', start: 1, index: 5 }] }
    ])
    const wrapper = mountReader({ reader: makeReader({ paragraphs }) })
    expect(wrapper.findComponent(BookMeasure).props('anchorParagraph')).toBe(0)

    const { locate } = mockUsePageAudioSync.mock.calls.at(-1)[0]
    locate(5)
    await nextTick()

    expect(wrapper.findComponent(BookMeasure).props('anchorParagraph')).toBe(1)
  })

  test('folds the pages from the located word when it lands off every laid-out page', async () => {
    mountReader({
      pages: [{ word_start_index: 0, word_end_index: 5, footprint: 0, empty: false }],
      pageIndexOfWord: (word) => (word <= 5 ? 0 : -1),
      spreadKeyOf: (word) => (word <= 5 ? 0 : undefined)
    })
    const { anchor_word } = mockUsePagination.mock.calls.at(-1)[0]
    const { locate } = mockUsePageAudioSync.mock.calls.at(-1)[0]

    locate(3)
    await nextTick()
    expect(anchor_word()).toBe(0)

    locate(40)
    await nextTick()
    expect(anchor_word()).toBe(40)
  })

  test('passes the pagination page_count through to page-strip', () => {
    const wrapper = mountReader({ page_count: 5 })

    expect(wrapper.findComponent(PageStrip).props('pageCount')).toBe(5)
  })

  test('forwards the popover selection and open state to the term sheet', () => {
    const selection = ref({ term: 'hi', word_index: 0, word_end_index: 0 })
    const reader = makeReader({ selection, popover_open: ref(true) })
    const wrapper = mountReader({ reader })

    const sheet = wrapper.findComponent(TermSheet)
    expect(sheet.props('selection')).toEqual(selection.value)
    expect(sheet.props('open')).toBe(true)
  })

  test('pressing the overlay surface outside the settings panel closes the sheet', async () => {
    const wrapper = mountReader()

    await wrapper.find('[data-testid="dock-stub__open-settings"]').trigger('click')
    await flushPromises()
    expect(settingsSheet()).not.toBeNull()

    document.querySelector('[data-testid="overlay-layer"]').click()
    await flushPromises()

    expect(settingsSheet()).toBeNull()
    expect(wrapper.findComponent(ReaderDock).props('settingsOpen')).toBe(false)
  })

  test("hands the sync pagination's spread key lookup", () => {
    const spreadKeyOf = vi.fn(() => 30)
    mountReader({ spreadKeyOf })

    const sync = mockUsePageAudioSync.mock.calls.at(-1)[0]
    expect(sync.spreadKeyOf(34)).toBe(30)
    expect(spreadKeyOf).toHaveBeenCalledWith(34)
  })

  test('on desktop a press on the page closes the settings popover and selects nothing', async () => {
    is_wide.value = true
    const onPointerDown = vi.fn()
    const wrapper = mountReader({
      wordSelection: {
        onPointerDown,
        onPointerMove: vi.fn(),
        onPointerUp: vi.fn(),
        onPointerLeave: vi.fn(),
        onPointerCancel: vi.fn()
      }
    })
    await wrapper.find('[data-testid="dock-stub__open-settings"]').trigger('click')

    await wrapper.find('[data-testid="reader__viewport"]').trigger('pointerdown')

    expect(wrapper.findComponent(ReaderDock).props('settingsOpen')).toBe(false)
    expect(onPointerDown).not.toHaveBeenCalled()
  })

  test('closes the open word popover as soon as the page strip starts to move', async () => {
    const at_rest = ref(true)
    const MovingStripStub = defineComponent({
      setup(_props, { expose }) {
        expose({ at_rest, displayed_spread: ref(0) })
        return () => h('div')
      }
    })
    const reader = makeReader({ popover_open: ref(true) })
    mountReader({
      reader,
      pages: [{ word_start_index: 0, word_end_index: 5, footprint: 0, empty: false }],
      stubs: { PageStrip: MovingStripStub }
    })

    at_rest.value = false
    await nextTick()

    expect(reader.closeTerm).toHaveBeenCalledOnce()
  })

  test('forwards viewport pointer events to the word-selection handlers', async () => {
    const onPointerDown = vi.fn()
    const onPointerMove = vi.fn()
    const onPointerUp = vi.fn()
    const onPointerLeave = vi.fn()
    const onPointerCancel = vi.fn()

    const wrapper = mountReader({
      wordSelection: {
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerLeave,
        onPointerCancel
      }
    })
    const viewport = wrapper.find('[data-testid="reader__viewport"]')

    await viewport.trigger('pointerdown')
    await viewport.trigger('pointermove')
    await viewport.trigger('pointerup')
    await viewport.trigger('pointerleave')
    await viewport.trigger('pointercancel')

    expect(onPointerDown).toHaveBeenCalledOnce()
    expect(onPointerMove).toHaveBeenCalledOnce()
    expect(onPointerUp).toHaveBeenCalledOnce()
    expect(onPointerLeave).toHaveBeenCalledOnce()
    expect(onPointerCancel).toHaveBeenCalledOnce()
  })

  test('lays the pages and the dock out from the layout spec', () => {
    // Every breakpoint query matches: below sm, a phone, which never splits.
    const wrapper = mountReader({ stubs: { PageStrip: PageStripSlotStub } })

    const primary = wrapper.find('[data-testid="reader__primary-page"]').element.style
    expect(primary.paddingTop).toBe('32px')
    expect(primary.paddingLeft).toBe('20px')
    expect(primary.paddingRight).toBe('20px')
    expect(primary.paddingBottom).toBe(
      'calc(32px + calc(var(--reader-controls-h) + var(--reader-controls-foot) + var(--reader-feather) + 0px))'
    )
    expect(wrapper.find('[data-testid="reader__dock"]').attributes('style')).toContain(
      'width: 1000px'
    )
    expect(wrapper.find('[data-testid="reader"]').attributes('style')).toContain(
      '--reader-feather: 20px'
    )
  })

  test("measures at the layout's column width once the viewport size settles", async () => {
    const viewport_width = ref(1000)
    const viewport_height = ref(800)
    const wrapper = mountReader({
      resize: { viewport_width, viewport_height, stage: ref('idle') }
    })
    await flushPromises()
    // Every breakpoint query matches: one phone page, less its 20px margins.
    expect(wrapper.findComponent(BookMeasure).props('width')).toBe(960)

    viewport_width.value = 1100
    await flushPromises()

    expect(wrapper.findComponent(BookMeasure).props('width')).toBe(1060)
  })

  test("hands pagination the layout's page heights", async () => {
    mountReader()
    await flushPromises()

    const options = mockUsePagination.mock.calls[0][0]
    expect(options.full_height()).toBe(736)
    expect(options.reduced_height()).toBe(656)
    expect(options.band_max()).toBe(308)
  })

  test('keys the measure by the layout it measures at, without remounting it', async () => {
    const wrapper = mountReader()
    await flushPromises()

    const measure = wrapper.findComponent(BookMeasure)
    expect(measure.props('layoutKey')).toBe('960|text-3xl leading-[2.5]|text-sm|-mx-[0.1em]')
  })

  test('renders no hidden frame probes', () => {
    const wrapper = mountReader()

    expect(wrapper.find('[data-testid="reader__frame-full"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="reader__frame-reduced"]').exists()).toBe(false)
  })

  test('slicesForPage returns no slices for an empty page', () => {
    const paragraphs = ref([
      { index: 0, sentence: 's', start: 0, end: 1, words: [{ display: 'hi', start: 0, index: 3 }] }
    ])
    const wrapper = mountReader({
      reader: makeReader({ paragraphs }),
      pages: [
        { word_start_index: 0, word_end_index: -1, footprint: 0, empty: true },
        { word_start_index: 3, word_end_index: 3, footprint: 0, empty: false }
      ],
      stubs: { PageStrip: PageStripSlotStub }
    })

    const pages = wrapper.findAllComponents(ReaderPage)
    expect(pages[0].props('slices')).toEqual([])
  })

  test('slicesForPage returns the real slice for a populated page', () => {
    const paragraphs = ref([
      { index: 0, sentence: 's', start: 0, end: 1, words: [{ display: 'hi', start: 0, index: 3 }] }
    ])
    const wrapper = mountReader({
      reader: makeReader({ paragraphs }),
      pages: [
        { word_start_index: 0, word_end_index: -1, footprint: 0, empty: true },
        { word_start_index: 3, word_end_index: 3, footprint: 0, empty: false }
      ],
      stubs: { PageStrip: PageStripSlotStub }
    })

    const pages = wrapper.findAllComponents(ReaderPage)
    expect(pages[1].props('slices')).toEqual([
      {
        paragraph_index: 0,
        translation: undefined,
        words: [{ display: 'hi', start: 0, index: 3 }]
      }
    ])
  })

  describe('translation band', () => {
    // Sentence i covers words [3i, 3i + 2].
    const sentences = [0, 1, 2].map((i) => ({
      index: i,
      sentence: `s${i}`,
      translation: `t${i}`,
      start: i,
      end: i + 1,
      words: [0, 1, 2].map((k) => ({ display: `w${3 * i + k}`, start: i, index: 3 * i + k }))
    }))

    function mountOnPage(active_word, options = {}) {
      return mountReader({
        reader: makeReader({ sentences: ref(sentences), active_word: ref(active_word) }),
        pages: [{ word_start_index: 6, word_end_index: 8, footprint: 80, empty: false }],
        footprints: [80],
        stubs: { PageStrip: PageStripSlotStub },
        ...options
      })
    }

    const pinnedBand = (wrapper) => wrapper.findComponent(ReaderDock).props('band')

    test('translates the sentence the audio is on, even from a page that does not hold it', () => {
      expect(pinnedBand(mountOnPage(1)).translation).toBe('t0')
    })

    test('with no playhead yet, translates the sentence the page opens on', () => {
      expect(pinnedBand(mountOnPage(-1)).translation).toBe('t2')
    })

    test('pins the band in the dock at the page footprint, not inside the pages', () => {
      const wrapper = mountOnPage(-1)

      expect(pinnedBand(wrapper).height).toBe(80)
      expect(wrapper.find('[data-testid="reader__dock"]').exists()).toBe(true)
      expect(wrapper.findAllComponents(TranslationBand)).toHaveLength(0)
    })

    test('reserves the footprint under the primary page as bottom padding', () => {
      const wrapper = mountOnPage(-1)

      const primary = wrapper.find('[data-testid="reader__primary-page"]').element.style
      expect(primary.paddingBottom).toBe(
        'calc(32px + calc(var(--reader-controls-h) + var(--reader-controls-foot) + var(--reader-feather) + 80px))'
      )
    })

    test('is capped when the sentence measures taller than the height given', async () => {
      const wrapper = mountOnPage(-1, { bandHeightAt: () => 120 })
      await nextTick()

      expect(pinnedBand(wrapper).capped).toBe(true)
    })

    test('is not capped when the sentence fits the height given', async () => {
      const wrapper = mountOnPage(-1, { bandHeightAt: () => 80 })
      await nextTick()

      expect(pinnedBand(wrapper).capped).toBe(false)
    })

    test('follows the spread the strip is heading for, as soon as it is detected', async () => {
      const destination = ref(0)
      const HeadingStripStub = defineComponent({
        setup(_props, { expose }) {
          expose({ at_rest: ref(true), destination })
          return () => h('div')
        }
      })
      const wrapper = mountReader({
        reader: makeReader({ sentences: ref(sentences), active_word: ref(-1) }),
        pages: [
          { word_start_index: 0, word_end_index: 2, footprint: 10, empty: false },
          { word_start_index: 6, word_end_index: 8, footprint: 80, empty: false }
        ],
        footprints: [10, 80],
        spread_keys: [0, 6],
        stubs: { PageStrip: HeadingStripStub }
      })

      expect(pinnedBand(wrapper).height).toBe(10)

      destination.value = 6
      await nextTick()
      expect(pinnedBand(wrapper)).toMatchObject({ height: 80, translation: 't2' })

      destination.value = 0
      await nextTick()
      expect(pinnedBand(wrapper)).toMatchObject({ height: 10, translation: 't0' })
    })
  })

  test('matchRangeAt returns the matched span for a word carrying one', () => {
    const matches = new Map([[3, { lo: 3, hi: 4, deck_ids: [] }]])
    mountReader({ reader: makeReader({ matches: ref(matches) }) })

    const { matchRangeAt } = mockUseWordSelection.mock.calls.at(-1)[0]
    expect(matchRangeAt(3)).toEqual({ lo: 3, hi: 4 })
  })

  test('matchRangeAt is null for a word with no match', () => {
    mountReader({ reader: makeReader({ matches: ref(new Map()) }) })

    const { matchRangeAt } = mockUseWordSelection.mock.calls.at(-1)[0]
    expect(matchRangeAt(3)).toBeNull()
  })
})
