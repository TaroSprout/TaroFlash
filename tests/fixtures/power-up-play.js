export function passPlay(facts = {}) {
  const answer = {
    passed: true,
    is_new: false,
    before_interval: 0,
    target_retention: 0.9,
    foil: false,
    overdue: false,
    lapsed: false,
    hard: false,
    ...facts
  }

  return { answer, history: [] }
}
