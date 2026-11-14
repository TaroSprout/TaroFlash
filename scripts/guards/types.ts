export type Violation = {
  file: string
  line: number
  message: string
}

export type GuardCheck = {
  id: string
  description: string
  run: () => Violation[] | Promise<Violation[]>
  update?: () => string[] | Promise<string[]>
}
