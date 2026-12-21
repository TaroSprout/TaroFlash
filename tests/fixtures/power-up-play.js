export function passPlay(facts = {}) {
  const answer = {
    passed: true,
    before_interval: 14,
    target_retention: 0.9,
    foil: false,
    learning: false,
    overdue: false,
    lapsed: false,
    hard: false,
    ...facts
  }

  return { answer, history: [] }
}
