const MEMBER = 'member-a'
const CREATED = '2026-12-18T10:00:00.000Z'
const DUE = '2026-12-18T11:00:00.000Z'

export const DECK_A = '0193b3a0-0000-7000-8000-00000000000a'
export const DECK_B = '0193b3a0-0000-7000-8000-00000000000b'
export const CARD_A1 = '0193b3a0-0000-7000-8000-0000000000a1'
export const CARD_A2 = '0193b3a0-0000-7000-8000-0000000000a2'
export const CARD_B1 = '0193b3a0-0000-7000-8000-0000000000b1'

export const TWO_DECK_CARDS = [CARD_A1, CARD_A2, CARD_B1]

export function insertRow(db, table, row) {
  const columns = Object.keys(row)
  const slots = columns.map(() => '?').join(', ')

  return db.exec(
    `insert into ${table} (${columns.join(', ')}) values (${slots})`,
    Object.values(row)
  )
}

export function insertDeck(db, id, member_id = MEMBER, fields = { rank: 'a0' }) {
  return insertRow(db, 'decks', { id, member_id, created_at: CREATED, ...fields })
}

export function insertCard(db, id, deck_id, member_id = MEMBER) {
  return insertRow(db, 'cards', { id, deck_id, member_id, created_at: CREATED, rank: 'a0' })
}

export function insertReview(db, card_id, member_id = MEMBER) {
  return insertRow(db, 'reviews', { card_id, member_id, created_at: CREATED })
}

export function insertSession(db, id, member_id = MEMBER) {
  return insertRow(db, 'study_sessions', { id, member_id, created_at: CREATED })
}

export function insertRun(db, member_id = MEMBER) {
  return insertRow(db, 'runs', { member_id, updated_at: CREATED })
}

export function insertMod(db, id, card_id, { member_id = MEMBER, key = 'foil' } = {}) {
  return insertRow(db, 'card_mods', {
    id,
    card_id,
    member_id,
    created_at: CREATED,
    key,
    temporary: 0
  })
}

export async function seedCardHistory(db, card_id, tag) {
  await insertReview(db, card_id)
  await insertRow(db, 'review_logs', {
    id: `log-${tag}`,
    card_id,
    member_id: MEMBER,
    created_at: CREATED,
    rating: 3,
    state: 2,
    due: DUE,
    review: CREATED
  })
  await insertMod(db, `mod-${tag}`, card_id)
}

export async function seedTwoDecks(db, addDeck = (id) => insertDeck(db, id)) {
  await addDeck(DECK_A)
  await addDeck(DECK_B)
  await insertCard(db, CARD_A1, DECK_A)
  await insertCard(db, CARD_A2, DECK_A)
  await insertCard(db, CARD_B1, DECK_B)
}
