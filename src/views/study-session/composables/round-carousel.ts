import { onBeforeUnmount, onMounted, ref, type Ref, type ShallowRef } from 'vue'
import { useEventListener } from '@/composables/ui'
import { useMotionStore } from '@/stores/motion'
import { centreLineOf, centredIndexOf, scaleAt } from '../session-round/round-path'

const SCROLL_IDLE_MS = 80
const ALIGN_SLOP = 2

export type RoundCarouselOptions = {
  scroller: Readonly<ShallowRef<HTMLElement | null>>
  initial: number
  onMoveStart: () => void
  onSettle: (index: number, card: HTMLElement) => void
}

export type RoundCarousel = {
  centred: Ref<number>
  centre: (index: number) => void
  realign: () => void
}

export function useRoundCarousel(options: RoundCarouselOptions): RoundCarousel {
  const { scroller, initial, onMoveStart, onSettle } = options

  const motion = useMotionStore()

  const centred = ref(initial)

  const falloff = useRoundCardFalloff(scroller)
  const rest = useCarouselRest(scroller, centred, {
    onMoveStart,
    onSettle,
    onRest: falloff.restyle
  })

  onMounted(() => {
    realign()
    rest.settle()
  })

  function centre(index: number) {
    const el = scroller.value

    if (!el || alignedTo(el, index)) return

    rest.depart()
    glideTo(el, index, { instant: motion.prefers_reduced_motion })
  }

  function realign() {
    const el = scroller.value

    if (el) jumpTo(el, centred.value)
  }

  return { centred, centre, realign }
}

type CarouselRestHandlers = {
  onMoveStart: () => void
  onSettle: (index: number, card: HTMLElement) => void
  onRest: () => void
}

function useCarouselRest(
  scroller: Readonly<ShallowRef<HTMLElement | null>>,
  centred: Ref<number>,
  { onMoveStart, onSettle, onRest }: CarouselRestHandlers
) {
  let settled = false
  let moving = false

  const idle = useScrollRest(scroller, settle)

  usePress(scroller, moveStart, restore)

  useEventListener(scroller, 'scroll', onScroll, { listener: { passive: true } })

  function depart() {
    leave()
    idle.expect()
  }

  function onScroll() {
    if (!resting()) leave()

    idle.expect()
  }

  function restore() {
    if (settled || moving || !resting()) return

    settle()
  }

  function resting(): boolean {
    const el = scroller.value

    return !!el && alignedTo(el, centred.value)
  }

  function leave() {
    moving = true
    moveStart()
  }

  function moveStart() {
    if (!settled) return

    settled = false
    onMoveStart()
  }

  function settle() {
    const el = scroller.value

    if (!el) return

    const list = cardsOf(el)
    const index = nearestCardOf(el, list)
    const card = list[index]

    onRest()

    if (!card) return
    if (settled && index === centred.value) return

    moving = false
    centred.value = index
    settled = true
    onSettle(index, card)
  }

  return { depart, settle }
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

function usePress(
  scroller: Readonly<ShallowRef<HTMLElement | null>>,
  onPress: () => void,
  onRelease: () => void
) {
  let frame: number | undefined

  useEventListener(scroller, 'pointerdown', onPress)
  useEventListener(scroller, 'pointerup', release)
  useEventListener(scroller, 'pointercancel', release)

  onBeforeUnmount(() => {
    if (frame !== undefined) cancelAnimationFrame(frame)
  })

  function release() {
    if (frame !== undefined) cancelAnimationFrame(frame)

    frame = requestAnimationFrame(() => {
      frame = undefined
      onRelease()
    })
  }
}

function useRoundCardFalloff(scroller: Readonly<ShallowRef<HTMLElement | null>>) {
  let frame: number | undefined
  let cards_change: MutationObserver | undefined

  useEventListener(scroller, 'scroll', scheduleRestyle, { listener: { passive: true } })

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

    frame = undefined
    if (el) restyleCards(el)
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

function restyleCards(scroller: HTMLElement) {
  const cards = cardsOf(scroller)
  const centre = snapCentreOf(scroller)
  const pitch = pitchOf(cards, centre)

  cards.forEach((card, index) => {
    const left = leftOf(cards, index, centre)
    const distance = Math.abs(scroller.scrollLeft - left) / pitch
    const scale = scaleAt(distance)

    card.style.setProperty('--round-scale', `${scale}`)
  })
}
