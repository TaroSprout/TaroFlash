export function createChangeServer() {
  const logs = new Map()
  let offline = false

  function logFor(member_id) {
    if (!logs.has(member_id)) logs.set(member_id, [])
    return logs.get(member_id)
  }

  function append(member_id, batch) {
    const log = logFor(member_id)
    for (const change of batch) {
      if (log.some((entry) => entry.change_id === change.change_id)) continue
      log.push({ ...change, seq: log.length + 1 })
    }
    return batch.map(({ change_id }) => ({ change_id }))
  }

  return {
    setOffline: (value) => (offline = value),
    entries: (member_id) => logFor(member_id),
    send: (member_id) => async (batch) => {
      if (offline) throw new Error('offline')
      return append(member_id, batch)
    },
    pull: (member_id) => async (after, limit) => {
      const fresh = logFor(member_id).filter((entry) => entry.seq > after)
      return { entries: fresh.slice(0, limit), has_more: fresh.length > limit }
    }
  }
}
