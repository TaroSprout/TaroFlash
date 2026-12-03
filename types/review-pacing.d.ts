type ReviewPacingPreset = {
  id: number
  member_id?: string | null
  name: string
  desired_retention: number
  learning_steps: string[]
  relearning_steps: string[]
  leech_threshold: number
  // null = uncapped (FSRS default max interval)
  max_interval: number | null
  is_system: boolean
  created_at?: string
}

/** The FSRS scheduling params a study session needs, already resolved. */
type ReviewPacingParams = {
  desired_retention: number
  learning_steps: string[]
  relearning_steps: string[]
  max_interval: number
}
