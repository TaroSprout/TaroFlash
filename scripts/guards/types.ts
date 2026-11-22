export type Violation = {
  file: string
  line: number
  message: string
}

export type GuardCheck = {
  id: string
  description: string
  why: string
  fix: string
  run: () => Violation[] | Promise<Violation[]>
  update?: () => string[] | Promise<string[]>
}
