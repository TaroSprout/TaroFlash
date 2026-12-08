import { onBeforeUnmount, onMounted, ref, type Ref, type ShallowRef } from 'vue'
import { useEventListener } from '@/composables/ui'
import { useMotionStore } from '@/stores/motion'
import { centredIndexOf, opacityAt, scaleAt } from '../session-round/round-path'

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
}

export function useRoundCarousel(options: RoundCarouselOptions): RoundCarousel {
  const { scroller, initial, onMoveStart, onSettle } = options

  const motion = useMotionStore()

  const centred = ref(initial)

  let settled = false

  const falloff = useRoundCardFalloff(scroller, cardList)
  const rest = useScrollRest(scroller, settle)

  useEventListener(scroller, 'scroll', onScroll, { listener: { passive: true } })

  onMounted(() => {
    const el = scroller.value

    if (!el) return

    const list = cardList()

    el.scrollLeft = leftOf(el, list, centred.value)
    settle()
  })

  function cardList(): HTMLElement[] {
    const children = scroller.value?.children ?? []

    return Array.from(children) as HTMLElement[]
  }

  function centre(index: number) {
    const el = scroller.value

    if (!el) return

    const list = cardList()
    const left = leftOf(el, list, index)

    if (Math.abs(el.scrollLeft - left) <= ALIGN_SLOP) return

    moveStart()
    el.scrollTo({ left, behavior: motion.prefers_reduced_motion ? 'instant' : 'smooth' })
    rest.expect()
  }

  function onScroll() {
    const el = scroller.value

    if (!el) return

    const list = cardList()
    const rest_left = leftOf(el, list, centred.value)
    const resting = Math.abs(el.scrollLeft - rest_left) <= ALIGN_SLOP

    if (!resting) moveStart()

    rest.expect()
  }

  function moveStart() {
    if (!settled) return

    settled = false
    onMoveStart()
  }

  function settle() {
    const el = scroller.value

    if (!el) return

    const list = cardList()
    const index = nearestCardOf(el, list)
    const card = list[index]

    falloff.restyle()

    if (!card) return
    if (settled && index === centred.value) return

    centred.value = index
    settled = true
    onSettle(index, card)
  }

  return { centred, centre }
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
  cardList: () => HTMLElement[]
) {
  let frame: number | undefined

  useEventListener(scroller, 'scroll', scheduleRestyle, { listener: { passive: true } })

  onBeforeUnmount(() => {
    if (frame !== undefined) cancelAnimationFrame(frame)
  })

  function scheduleRestyle() {
    if (frame !== undefined) return

    frame = requestAnimationFrame(restyle)
  }

  function restyle() {
    const el = scroller.value
    const list = cardList()

    frame = undefined
    if (el) restyleCards(el, list)
  }

  return { restyle }
}

function leftOf(scroller: HTMLElement, cards: HTMLElement[], index: number): number {
  const card = cards[index]

  if (!card) return 0

  return card.offsetLeft + card.offsetWidth / 2 - scroller.clientWidth / 2
}

function pitchOf(scroller: HTMLElement, cards: HTMLElement[]): number {
  if (cards.length < 2) return 1

  return leftOf(scroller, cards, 1) - leftOf(scroller, cards, 0)
}

function nearestCardOf(scroller: HTMLElement, cards: HTMLElement[]): number {
  const offset = scroller.scrollLeft - leftOf(scroller, cards, 0)
  const pitch = pitchOf(scroller, cards)

  return centredIndexOf(offset, pitch, cards.length)
}

function restyleCards(scroller: HTMLElement, cards: HTMLElement[]) {
  const pitch = pitchOf(scroller, cards)

  cards.forEach((card, index) => {
    const left = leftOf(scroller, cards, index)
    const distance = Math.abs(scroller.scrollLeft - left) / pitch
    const scale = scaleAt(distance)
    const opacity = opacityAt(distance)

    card.style.setProperty('--round-scale', `${scale}`)
    card.style.setProperty('--round-opacity', `${opacity}`)
  })
}
