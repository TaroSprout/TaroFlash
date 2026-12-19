export function pulledEntry(fields) {
  return {
    seq: 1,
    change_id: crypto.randomUUID(),
    format: 1,
    recorded_at: '2026-12-19T00:00:00Z',
    ...fields
  }
}
