import { computed, onScopeDispose, ref, shallowRef, toValue, useTemplateRef, watch } from 'vue'
import type { InjectionKey, MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import { emitSfx } from '@/sfx/bus'
import { useNoticeStore } from '@/stores/notice-store'
import { useLessonQuery, useLessonAudioUrlQuery, useLessonCollectionQuery } from '@/api/lessons'
import { clearNowPlaying, setAudioMode, setNowPlaying, setPosition } from '@/platform/audio'
import { useMemberCardIndexQuery } from '@/api/cards'
import { useMemberDecksQuery } from '@/api/decks'
import { useAudioPlayer } from './audio-player'
import { useTranscriptSync } from './transcript-sync'
import { useReaderPrefs } from './reader-prefs'
import {
  groupSentencesIntoParagraphs,
  mergeSentencesToParagraph,
  PARAGRAPH_DENSITY_TARGET_LENGTHS
} from '@/utils/transcript'
import type { SentenceWords } from '@/utils/transcript'
import { chapterStarts, sameSentences, sentencesFromRows } from '@/utils/lesson/transcript'
import {
  buildCardTermMap,
  decksForTerm,
  matchCardsInWords,
  matchesByWord,
  type CardMatch
} from '@/utils/transcript-match'

// Translate into the app language. A per-member target language can replace this
// later; admin-only v1 is English.
const TARGET_LANG = 'English'
// Seek a hair past a word's start: the audio element keeps fewer digits of the time
// than a word's start has, so a seek to the start itself can land a fraction before
// it, on the word before.
const WORD_SEEK_NUDGE_S = 0.001
// How often to refetch a lesson the worker is still adding translations,
// readings, paragraphs and chapters to.
const ENRICH_POLL_MS = 5000
// The Now Playing card's artwork, the app icon.
const NOW_PLAYING_ARTWORK = '/app-icon.png'
// The lock-screen skip buttons' step, matching the reader's own.
const SKIP_SECONDS = 10

/** Whether two sets hold the same values. */
function sameSet(a: ReadonlySet<number>, b: ReadonlySet<number>): boolean {
  return a.size === b.size && [...a].every((value) => b.has(value))
}

/** Whether `next` carries the same span/palette per word as `prev`, so a refetch that changed nothing can be skipped. */
function sameMatches(prev: Map<number, CardMatch>, next: Map<number, CardMatch>): boolean {
  if (prev.size !== next.size) return false

  for (const [k, v] of next) {
    const p = prev.get(k)
    if (!p || p.lo !== v.lo || p.hi !== v.hi || p.palette !== v.palette) return false
  }

  return true
}

/**
 * Orchestrate a lesson for reading: fetch it, shape its transcript into
 * paragraphs, stream the audio, sync the active word to playback, and hold the
 * term-translation popover state. The view binds the returned values to its
 * template and otherwise stays presentation-only.
 *
 * Binds the audio element by name — the host template must declare `ref="audio"`.
 */
export function useLessonReader(id: MaybeRefOrGetter<number>) {
  const { t } = useI18n()
  const notice = useNoticeStore()

  const lesson_id = computed(() => toValue(id))
  const { data: lesson, error, refetch } = useLessonQuery(lesson_id)

  // The sentences, built straight from the stored rows. Held in a shallowRef that
  // only takes a refetch which changed something, so polling a lesson still being
  // enriched doesn't re-lay the book out every few seconds.
  const sentences = shallowRef<SentenceWords[]>([])
  const chapter_starts = shallowRef<Set<number>>(new Set())
  // Bumped each time a loaded lesson's content changes under the reader — new
  // translations, readings, paragraph scores or chapters landing. The layout
  // keeps the page on screen through it rather than starting over.
  const revision = ref(0)
  let shown_lesson: number | undefined

  watch(
    () => lesson.value?.sentences ?? [],
    (rows) => {
      const same_lesson = shown_lesson === lesson.value?.id
      shown_lesson = lesson.value?.id
      const next = sentencesFromRows(rows)
      const next_chapters = chapterStarts(rows)
      const unchanged =
        sameSentences(sentences.value, next) && sameSet(chapter_starts.value, next_chapters)
      if (unchanged) return

      if (same_lesson && sentences.value.length && next.length) revision.value++
      sentences.value = next
      chapter_starts.value = next_chapters
    },
    { immediate: true }
  )

  // Flat, in book order: a word's index is its position here.
  const words = computed(() => sentences.value.flatMap((sentence) => sentence.words))

  // While the worker is still enriching the lesson, refetch it so its
  // translations, readings, paragraphs and chapters appear as they land.
  let poll_timer: ReturnType<typeof setInterval> | undefined
  watch(
    () => lesson.value?.status === 'processing',
    (enriching) => {
      clearInterval(poll_timer)
      if (enriching) poll_timer = setInterval(() => refetch(), ENRICH_POLL_MS)
    },
    { immediate: true }
  )
  onScopeDispose(() => clearInterval(poll_timer))

  const { paragraph_density, playback_rate: saved_playback_rate } = useReaderPrefs()

  // Group sentences into paragraphs at the member's chosen density and fold each
  // group into one rendered block. A chapter's first sentence always begins a
  // fresh paragraph, so its heading keeps landing on its own block. Regroups live
  // when the density ref changes, with no refetch — the sentences are in hand.
  const paragraphs = computed(() => {
    const target_length = PARAGRAPH_DENSITY_TARGET_LENGTHS[paragraph_density.value]
    const groups = groupSentencesIntoParagraphs(
      sentences.value,
      target_length,
      chapter_starts.value
    )
    return groups.map(mergeSentencesToParagraph)
  })

  // The member-wide card index, mapped to normalized term → decks. Fetched once
  // and reused across lessons; absent until it loads, so matches start empty.
  const { data: card_index } = useMemberCardIndexQuery()
  const card_terms = computed(() => buildCardTermMap(card_index.value ?? []))

  // Decks are already in cache for this page (the add-card control reads them);
  // reuse them to colour each highlight by its owning deck's cover.
  const { data: decks } = useMemberDecksQuery()

  const flat_words = computed(() => paragraphs.value.flatMap((p) => p.words))

  // Word scan: only re-runs when card_index changes (not on every deck refetch).
  // matchCardsInWords is O(words × MAX_SPAN_WORDS) — expensive on large lessons.
  const raw_matches = computed(() => matchCardsInWords(flat_words.value, card_terms.value))

  // Theme application: re-runs when decks changes, but only over the ~N matched
  // words — O(matches × decks) instead of O(words × MAX_SPAN_WORDS). Pinia
  // Colada refetches decks each time add-card-control mounts (every tap), so
  // separating these two computeds keeps per-tap cost proportional to match count,
  // not total word count.
  const themed_matches = computed(() => raw_matches.value.map(themeMatch))

  // Stable shallowRef: only emits a new Map when the match content actually
  // changes. Guards against same-content refetch arrays producing a new Map
  // reference that would retrigger painting matched words across the full
  // transcript.
  const matches = shallowRef<Map<number, CardMatch>>(new Map())
  watch(
    () => matchesByWord(themed_matches.value),
    (next) => {
      if (sameMatches(matches.value, next)) return
      matches.value = next
    },
    { immediate: true }
  )

  const audio_path = computed(() => lesson.value?.audio_path)
  const { data: audio_url } = useLessonAudioUrlQuery(audio_path)

  const audio_el = useTemplateRef<HTMLAudioElement>('audio')
  const player = useAudioPlayer(audio_el)
  const { active_index: active_word } = useTranscriptSync(words, player.current_time)

  // Speed persists across lessons: seed the player from the saved rate, write changes back.
  player.setPlaybackRate(saved_playback_rate.value)
  watch(player.playback_rate, (rate) => (saved_playback_rate.value = rate))

  // The Now Playing card: the lesson's title over its collection's name. The
  // platform layer owns the media session; the reader only hands it the state.
  const { data: collection } = useLessonCollectionQuery(() => lesson.value?.collection_id ?? 0)
  watch(
    () => [lesson.value?.title, collection.value?.title] as const,
    ([title, artist]) => {
      if (!title) return
      setNowPlaying({
        title,
        artist: artist ?? '',
        artwork: NOW_PLAYING_ARTWORK,
        handlers: {
          play: () => player.play(),
          pause: () => player.pause(),
          seekBy: (delta) => player.skip(delta > 0 ? SKIP_SECONDS : -SKIP_SECONDS),
          seekTo: (seconds) => player.seek(seconds)
        }
      })
    },
    { immediate: true }
  )

  watch(
    () =>
      [
        player.is_playing.value,
        player.playback_rate.value,
        player.duration.value,
        player.seeked.value
      ] as const,
    () =>
      setPosition({
        duration: player.duration.value,
        position: player.current_time.value,
        rate: player.playback_rate.value
      }),
    { immediate: true }
  )

  // Playing asks the OS for playback audio (through the silent switch, on the
  // lock screen); otherwise the sound effects follow the switch.
  watch(player.is_playing, (playing) => setAudioMode(playing ? 'playback' : 'ambient'), {
    immediate: true
  })

  onScopeDispose(() => {
    setAudioMode('ambient')
    clearNowPlaying()
  })

  const selection = ref<TermSelection | null>(null)
  const popover_open = ref(false)

  // The decks already holding the open term — empty when it isn't a card yet.
  // Drives the term panel's add-button state regardless of how the term was
  // selected (tapping a highlight or hand-selecting a range that happens to match).
  const selected_term_decks = computed(() =>
    selection.value ? decksForTerm(card_terms.value, selection.value.term) : []
  )

  watch(error, (err) => {
    if (err) notice.error(t('lesson-reader.load-error'))
  })

  // Colour a match by the cover of the first of its decks in the member's list:
  // a single-deck term gets that deck, a multi-deck term a deterministic home.
  function themeMatch(match: CardMatch): CardMatch {
    const ids = new Set(match.deck_ids)
    const cover = decks.value?.find((deck) => ids.has(deck.id))?.cover_config
    return { ...match, palette: cover?.palette }
  }

  /**
   * Show the translation for a tapped/selected term. Pauses playback so the term
   * holds still while it's read. Stores the standing selection and opens — the
   * view decides where it surfaces (rect-anchored popover on desktop, in the
   * footer in place of the toolbar on mobile).
   */
  function openTerm(next: TermSelection) {
    emitSfx('dialog.open')
    player.pause()

    selection.value = next
    popover_open.value = true
  }

  function closeTerm() {
    popover_open.value = false
  }

  /** Seek to the desktop popover's term and resume — its standing selection. */
  function playFromHere() {
    if (selection.value) playFromWord(selection.value.word_index)
  }

  /** Play just the desktop popover's term — its standing selection. */
  function playClip() {
    if (selection.value) playWordRange(selection.value.word_index, selection.value.word_end_index)
  }

  // Seek to a word's start time, resume playback, and dismiss the open term
  // surface (popover on desktop, footer card on mobile).
  function playFromWord(word_index: number) {
    const start = words.value[word_index]?.start
    if (start === undefined) return

    player.seek(start + WORD_SEEK_NUDGE_S)
    player.play()
    closeTerm()
  }

  function seekToWord(word_index: number) {
    const start = firstStartFrom(word_index)
    if (start === undefined) return
    player.seek(start + WORD_SEEK_NUDGE_S)
  }

  function firstStartFrom(word_index: number): number | undefined {
    for (let i = word_index; i < words.value.length; i++) {
      const start = words.value[i]?.start
      if (start !== undefined) return start
    }
    return undefined
  }

  // Play only the selected phrase — its first word's start to its last word's end
  // — then stop. Leaves the term surface open so its translation stays readable.
  function playWordRange(first_index: number, last_index: number) {
    const start = words.value[first_index]?.start
    const end = words.value[last_index]?.end
    if (start === undefined || end === undefined) return

    player.playClip(start, end)
  }

  return {
    lesson,
    words,
    sentences,
    paragraphs,
    revision,
    matches,
    audio_url,
    active_word,
    selection,
    selected_term_decks,
    popover_open,
    target_lang: TARGET_LANG,
    openTerm,
    closeTerm,
    playFromHere,
    playClip,
    seekToWord,
    player
  }
}

export type LessonReader = ReturnType<typeof useLessonReader>

// The lesson view calls useLessonReader once and provides the bundle so the paged
// layout and its deep children (page, controls, term sheet) read one source of
// truth instead of drilling a dozen props.
export const lessonReaderKey = Symbol('lessonReader') as InjectionKey<LessonReader>
