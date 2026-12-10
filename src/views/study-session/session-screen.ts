import type { SfxRole } from '@/sfx/roles'
import type { SessionPosition } from './session-position'

export type SessionScreenName =
  | 'round'
  | 'resuming'
  | 'hand'
  | 'studying'
  | 'studying-edit'
  | 'payout'

export type SessionPane = 'round' | 'studying' | 'payout'

export type SessionHeader = {
  nav: 'close' | 'back' | 'stop'
  center: 'score' | 'swap-title' | 'plain-title'
  end: 'pouch' | 'none'
  group: 'deal' | null
}

export type SessionToolbar = 'deal' | 'begin' | 'flip-done' | 'none'

export type SessionScreen = {
  name: SessionScreenName
  pane: SessionPane
  scene: 'path' | 'hand' | null
  header: SessionHeader
  toolbar: SessionToolbar
  title_key: string | null
  enter_sfx: SfxRole
  full_width: boolean
  chrome: 'shown' | 'hidden'
}

type TitleSpec = { key: string } | null

type ScreenRow = Omit<SessionScreen, 'name' | 'title_key'> & { title: TitleSpec }

const DEAL_HEADER = { center: 'swap-title', group: 'deal' } as const

const STUDY_HEADER: SessionHeader = {
  nav: 'stop',
  center: 'score',
  end: 'pouch',
  group: null
}

const STUDYING_ROW: ScreenRow = {
  pane: 'studying',
  scene: null,
  header: STUDY_HEADER,
  toolbar: 'none',
  title: null,
  enter_sfx: 'ui.press',
  full_width: true,
  chrome: 'shown'
}

const SCREENS: Record<SessionScreenName, ScreenRow> = {
  round: {
    pane: 'round',
    scene: 'path',
    header: { ...DEAL_HEADER, nav: 'close', end: 'none' },
    toolbar: 'deal',
    title: { key: 'study-session.round.title' },
    enter_sfx: 'ui.press',
    full_width: true,
    chrome: 'shown'
  },
  resuming: {
    ...STUDYING_ROW,
    header: { nav: 'close', center: 'plain-title', end: 'none', group: null },
    title: { key: 'study-session.round.title' }
  },
  hand: {
    pane: 'round',
    scene: 'hand',
    header: { ...DEAL_HEADER, nav: 'back', end: 'pouch' },
    toolbar: 'begin',
    title: { key: 'study-session.hand.title' },
    enter_sfx: 'ui.press',
    full_width: true,
    chrome: 'shown'
  },
  studying: STUDYING_ROW,
  'studying-edit': { ...STUDYING_ROW, toolbar: 'flip-done' },
  payout: {
    pane: 'payout',
    scene: null,
    header: { nav: 'close', center: 'plain-title', end: 'none', group: null },
    toolbar: 'none',
    title: null,
    enter_sfx: 'session.complete',
    full_width: false,
    chrome: 'hidden'
  }
}

export function screenNameOf(position: SessionPosition): SessionScreenName {
  if (position.phase === 'summary') return 'payout'
  if (position.stage === 'hand') return 'hand'
  if (position.stage === 'studying')
    return position.overlay?.kind === 'edit' ? 'studying-edit' : 'studying'

  return position.stage === 'resuming' ? 'resuming' : 'round'
}

export function screenOf(position: SessionPosition): SessionScreen {
  const name = screenNameOf(position)
  const { title, ...row } = SCREENS[name]
  const title_key = title?.key ?? null

  return { name, ...row, title_key }
}

export function cameFromOn(
  came_from: SessionPosition | null,
  before: SessionPosition,
  after: SessionPosition
): SessionPosition | null {
  if (screenNameOf(before) === screenNameOf(after)) return came_from

  return before
}
