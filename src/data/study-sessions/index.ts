import { closeSessionWrite, recordRoundWrite, startSessionWrite } from './writes'

export { studySessions } from './table'
export type { RecordRoundInput } from './writes'

export const studySessionWrites = {
  startSession: startSessionWrite,
  closeSession: closeSessionWrite,
  recordRound: recordRoundWrite
}
