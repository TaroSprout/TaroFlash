import type { SfxRole } from '@/sfx/roles'
import type { CategoryMode } from './category-view'
import { openCategoryOf } from './session-chrome'
import type { SessionPosition } from './session-position'

export type SessionScreenName =
  | 'round'
  | 'resuming'
  | 'hand'
  | 'studying'
  | 'studying-edit'
  | 'payout'
  | 'stats'
  | 'category'
  | 'category-selecting'
  | 'category-editing'

export type SessionPane = 'round' | 'studying' | 'stats' | 'summary-category' | 'payout'

export type SessionHeader = {
  nav: 'close' | 'back' | 'menu'
  center: 'score' | 'swap-title' | 'plain-title'
  end: 'card-menu' | 'pouch' | 'select' | 'none'
  progress: 'shown' | 'reserved' | 'absent'
  group: 'deal' | null
}

export type SessionToolbar = 'deal' | 'begin' | 'flip-done' | 'bulk' | 'close' | 'none'

export type SessionScreen = {
  name: SessionScreenName
  pane: SessionPane
  layer: 'main' | 'payout'
  scene: 'path' | 'hand' | null
  header: SessionHeader
  toolbar: SessionToolbar
  title_key: string | null
  enter_sfx: SfxRole
  full_width: boolean
  chrome: 'shown' | 'hidden'
}

type StudyPosition = Extract<SessionPosition, { phase: 'study' }>

type SummaryPosition = Extract<SessionPosition, { phase: 'summary' }>

type TitleSpec = { key: string } | 'category' | null

type ScreenRow = Omit<SessionScreen, 'name' | 'title_key'> & { title: TitleSpec }

const DEAL_HEADER = { center: 'swap-title', progress: 'reserved', group: 'deal' } as const

const SUMMARY_HEADER = {
  nav: 'back',
  center: 'plain-title',
  progress: 'reserved',
  group: null
} as const

const STUDY_HEADER: SessionHeader = {
  nav: 'menu',
  center: 'score',
  end: 'none',
  progress: 'absent',
  group: null
}

const STUDYING_ROW: ScreenRow = {
  pane: 'studying',
  layer: 'main',
  scene: null,
  header: STUDY_HEADER,
  toolbar: 'none',
  title: null,
  enter_sfx: 'ui.press',
  full_width: false,
  chrome: 'shown'
}

const CATEGORY_ROW: ScreenRow = {
  pane: 'summary-category',
  layer: 'main',
  scene: null,
  header: { ...SUMMARY_HEADER, end: 'select' },
  toolbar: 'close',
  title: 'category',
  enter_sfx: 'dialog.open',
  full_width: false,
  chrome: 'shown'
}

const SCREENS: Record<SessionScreenName, ScreenRow> = {
  round: {
    pane: 'round',
    layer: 'main',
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
    header: {
      nav: 'close',
      center: 'plain-title',
      end: 'card-menu',
      progress: 'shown',
      group: null
    },
    title: { key: 'study-session.round.title' }
  },
  hand: {
    pane: 'round',
    layer: 'main',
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
    layer: 'payout',
    scene: null,
    header: { nav: 'close', center: 'plain-title', end: 'none', progress: 'reserved', group: null },
    toolbar: 'none',
    title: null,
    enter_sfx: 'session.complete',
    full_width: false,
    chrome: 'hidden'
  },
  stats: {
    pane: 'stats',
    layer: 'main',
    scene: null,
    header: { ...SUMMARY_HEADER, end: 'none' },
    toolbar: 'close',
    title: { key: 'session-summary.stats-title' },
    enter_sfx: 'ui.press',
    full_width: false,
    chrome: 'shown'
  },
  category: CATEGORY_ROW,
  'category-selecting': { ...CATEGORY_ROW, toolbar: 'bulk' },
  'category-editing': {
    ...CATEGORY_ROW,
    header: { ...SUMMARY_HEADER, end: 'none' },
    toolbar: 'flip-done'
  }
}

const CATEGORY_SCREENS: Record<CategoryMode['kind'], SessionScreenName> = {
  browsing: 'category',
  selecting: 'category-selecting',
  editing: 'category-editing'
}

export function screenNameOf(position: SessionPosition): SessionScreenName {
  if (position.phase === 'summary') return summaryScreenNameOf(position)

  return studyScreenNameOf(position)
}

function studyScreenNameOf(position: StudyPosition): SessionScreenName {
  if (position.stage === 'hand') return 'hand'
  if (position.stage === 'studying') return position.overlay ? 'studying-edit' : 'studying'

  return position.stage === 'resuming' ? 'resuming' : 'round'
}

function summaryScreenNameOf(position: SummaryPosition): SessionScreenName {
  if (position.view.kind !== 'category') return position.view.kind

  return CATEGORY_SCREENS[position.view.mode.kind]
}

export function screenOf(position: SessionPosition): SessionScreen {
  const name = screenNameOf(position)
  const { title, ...row } = SCREENS[name]
  const title_key = titleKeyOf(title, position)

  return { name, ...row, title_key }
}

function titleKeyOf(title: TitleSpec, position: SessionPosition): string | null {
  if (title === 'category') return `session-summary.category.${openCategoryOf(position)}-title`

  return title?.key ?? null
}
