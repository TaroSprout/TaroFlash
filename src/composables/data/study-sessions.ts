import { studySessionWrites } from '@/data/study-sessions'
import { memberWrites } from './write-hook'

export const useStudySessionWrites = memberWrites(studySessionWrites)
