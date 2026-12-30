export type StudyAction = 'flip' | 'pass' | 'fail'

export type ActionSet = { kind: 'studying'; run: Readonly<Record<StudyAction, () => void>> }
