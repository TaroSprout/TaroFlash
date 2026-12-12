import { onBeforeUnmount, onMounted, ref, type Ref, type ShallowRef } from 'vue'
import { useEventListener } from '@/composables/ui'
import { useMotionStore } from '@/stores/motion'
import { TRAVEL } from '@/utils/motion/vocabulary'
import {
  LIFT_DISTANCE,
  centreLineOf,
  centredIndexOf,
  liftAt,
  scaleAt
} from '../session-round/round-path'

const SCROLL_IDLE_MS = 80
const ALIGN_SLOP = 2

export type RoundCarouselOptions = {
  scroller: Readonly<ShallowRef<HTMLElement | null>>
  line: Readonly<ShallowRef<HTMLElement | null>>
  initial: number
  onNearest: (index: number) => void
  onSettle?: (index: number) => void
}

export type RoundCarousel = {
  centred: Ref<number>
  centre: (index: number) => void
  realign: () => void
}

type Nearest = { index: number; lift: number }

export function useRoundCarousel(options: RoundCarouselOptions): RoundCarousel {
  const { scroller, line, initial, onNearest, onSettle } = options

  const motion = useMotionStore()

  const centred = ref(initial)

  const falloff = useRoundCardFalloff(scroller, line, onNearest)
  const rest = useCarouselRest(scroller, centred, { onRest: falloff.restyle, onSettle })

  onMounted(() => {
    realign()
    rest.settle()
  })

  function centre(index: number) {
    const el = scroller.value

    if (!el || alignedTo(el, index)) return

    rest.expect()
    glideTo(el, index, { instant: motion.prefers_reduced_motion })
  }

  function realign() {
    const el = scroller.value

    if (!el) return

    jumpTo(el, centred.value)
    falloff.restyle()
  }

  return { centred, centre, realign }
}

type CarouselRestHandlers = {
  onRest: () => void
  onSettle?: (index: number) => void
}

function useCarouselRest(
  scroller: Readonly<ShallowRef<HTMLElement | null>>,
  centred: Ref<number>,
  { onRest, onSettle }: CarouselRestHandlers
) {
  const idle = useScrollRest(scroller, settle)

  useEventListener(scroller, 'scroll', idle.expect, { listener: { passive: true } })

  function settle() {
    const el = scroller.value

    if (!el) return

    const cards = cardsOf(el)

    onRest()
    centred.value = nearestCardOf(el, cards)
    onSettle?.(centred.value)
  }

  return { expect: idle.expect, settle }
}

function useScrollRest(scroller: Readonly<ShallowRef<HTMLElement | null>>, onRest: () => void) {
  let has_scrollend = false
  let idle_timer: ReturnType<typeof setTimeout> | undefined

  useEventListener(scroller, 'scrollend', onRest)

  onMounted(() => (has_scrollend = 'onscrollend' in window))

  onBeforeUnmount(() => clearTimeout(idle_timer))

  function expect() {
    if (has_scrollend) return

    clearTimeout(idle_timer)
    idle_timer = setTimeout(onRest, SCROLL_IDLE_MS)
  }

  return { expect }
}

function useRoundCardFalloff(
  scroller: Readonly<ShallowRef<HTMLElement | null>>,
  line: Readonly<ShallowRef<HTMLElement | null>>,
  onNearest: (index: number) => void
) {
  let frame: number | undefined
  let cards_change: MutationObserver | undefined

  useEventListener(scroller, 'scroll', scheduleRestyle, { listener: { passive: true } })
  useEventListener(window, 'resize', scheduleRestyle)

  onMounted(() => {
    const el = scroller.value

    if (!el) return

    cards_change = new MutationObserver(scheduleRestyle)
    cards_change.observe(el, { childList: true })
  })

  onBeforeUnmount(() => {
    cards_change?.disconnect()
    if (frame !== undefined) cancelAnimationFrame(frame)
  })

  function scheduleRestyle() {
    if (frame !== undefined) return

    frame = requestAnimationFrame(restyle)
  }

  function restyle() {
    const el = scroller.value

    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined

    if (!el) return

    const nearest = restyleCards(el)

    if (!nearest) return

    if (line.value) restyleLine(line.value, nearest.lift)
    onNearest(nearest.index)
  }

  return { restyle }
}

function leftOf(cards: HTMLElement[], index: number, centre: number): number {
  const card = cards[index]

  if (!card) return 0

  return card.offsetLeft + card.offsetWidth / 2 - centre
}

function snapCentreOf(scroller: HTMLElement): number {
  const style = getComputedStyle(scroller)
  const pad_start = pixelsOf(style.scrollPaddingLeft)
  const pad_end = pixelsOf(style.scrollPaddingRight)

  return centreLineOf(scroller.clientWidth, pad_start, pad_end)
}

function pixelsOf(value: string): number {
  const pixels = Number.parseFloat(value)

  return Number.isFinite(pixels) ? pixels : 0
}

function cardsOf(scroller: HTMLElement): HTMLElement[] {
  return Array.from(scroller.children) as HTMLElement[]
}

function alignedTo(scroller: HTMLElement, index: number): boolean {
  const cards = cardsOf(scroller)
  const centre = snapCentreOf(scroller)
  const left = leftOf(cards, index, centre)

  return Math.abs(scroller.scrollLeft - left) <= ALIGN_SLOP
}

function jumpTo(scroller: HTMLElement, index: number) {
  const cards = cardsOf(scroller)
  const centre = snapCentreOf(scroller)

  scroller.scrollLeft = leftOf(cards, index, centre)
}

function glideTo(scroller: HTMLElement, index: number, { instant }: { instant: boolean }) {
  const cards = cardsOf(scroller)
  const centre = snapCentreOf(scroller)
  const left = leftOf(cards, index, centre)
  const behavior = instant ? 'instant' : 'smooth'

  scroller.scrollTo({ left, behavior })
}

function pitchOf(cards: HTMLElement[], centre: number): number {
  if (cards.length < 2) return 1

  return leftOf(cards, 1, centre) - leftOf(cards, 0, centre)
}

function nearestCardOf(scroller: HTMLElement, cards: HTMLElement[]): number {
  const centre = snapCentreOf(scroller)
  const offset = scroller.scrollLeft - leftOf(cards, 0, centre)
  const pitch = pitchOf(cards, centre)

  return centredIndexOf(offset, pitch, cards.length)
}

function restyleCards(scroller: HTMLElement): Nearest | null {
  const cards = cardsOf(scroller)
  const centre = snapCentreOf(scroller)
  const pitch = pitchOf(cards, centre)

  if (cards.length === 0 || pitch <= 0) return null

  const lifts = cards.map((card, index) => {
    const left = leftOf(cards, index, centre)
    const distance = Math.abs(scroller.scrollLeft - left) / pitch

    return restyleCard(card, distance)
  })
  const index = nearestCardOf(scroller, cards)

  return { index, lift: lifts[index] ?? 0 }
}

function restyleCard(card: HTMLElement, distance: number): number {
  const lift = liftAt(distance)
  const scale = scaleAt(distance)
  const raise = card.firstElementChild

  card.style.setProperty('--round-scale', `${scale}`)

  if (raise instanceof HTMLElement) {
    raise.style.setProperty('--round-lift', `${lift}`)
    raise.style.translate = `0 ${-LIFT_DISTANCE * lift}px`
  }

  return lift
}

function restyleLine(line: HTMLElement, lift: number) {
  line.style.opacity = `${lift}`
  line.style.translate = `0 ${TRAVEL[8] * (1 - lift)}px`
}
