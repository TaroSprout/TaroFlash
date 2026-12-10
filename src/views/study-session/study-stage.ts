import type { SessionPosition } from './session-position'

type StudyPosition = Extract<SessionPosition, { phase: 'study' }>

type SummaryPosition = Extract<SessionPosition, { phase: 'summary' }>

export function isStage(
  position: SessionPosition,
  stage: StudyPosition['stage']
): position is StudyPosition {
  return position.phase === 'study' && position.stage === stage
}

export function isSummaryView(
  position: SessionPosition,
  view: SummaryPosition['view']['kind']
): position is SummaryPosition {
  return position.phase === 'summary' && position.view.kind === view
}

export function isBareStage(position: SessionPosition, stage: StudyPosition['stage']): boolean {
  return isStage(position, stage) && position.overlay === null
}
