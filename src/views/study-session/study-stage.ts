import type { SessionPosition } from './session-position'

type StudyPosition = Extract<SessionPosition, { phase: 'study' }>

export function isStage(
  position: SessionPosition,
  stage: StudyPosition['stage']
): position is StudyPosition {
  return position.phase === 'study' && position.stage === stage
}

export function isBareStage(position: SessionPosition, stage: StudyPosition['stage']): boolean {
  return isStage(position, stage) && position.overlay === null
}
