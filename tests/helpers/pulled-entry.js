export function pulledEntry(fields) {
  return {
    seq: 1,
    change_id: crypto.randomUUID(),
    format: 1,
    recorded_at: '2026-12-19T00:00:00Z',
    ...fields
  }
}

export function sentLog(send) {
  let echoed = 0
  let seq = 0

  return (foreign = []) => {
    const sent = send.mock.calls.flatMap(([batch]) => batch)
    const fresh = sent.slice(echoed)
    echoed = sent.length

    return [...fresh, ...foreign].map((entry) => {
      seq += 1
      return pulledEntry({ ...entry, seq })
    })
  }
}
