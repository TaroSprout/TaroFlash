import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { signInAsTestUser, adminClient } from '../setup.js'
import {
  fetchMemberLessonCollections,
  fetchLessonCollection,
  createLessonCollection,
  setCollectionProgress,
  deleteLessonCollection
} from '@/api/lessons/db/collections'
import { fetchLesson, fetchLessonsByCollection } from '@/api/lessons/db/lessons'

let session

beforeEach(async () => {
  session = await signInAsTestUser()
})

afterEach(async () => {
  await session?.cleanup()
  session = null
})

// Helper: create a lesson collection using the authenticated user client so the
// set_member_id trigger picks up auth.uid() correctly.
async function createCollectionDirect(client, overrides = {}) {
  const { data, error } = await client
    .from('lesson_collections')
    .insert({ title: 'Contract Test Collection', ...overrides })
    .select()
    .single()
  if (error) throw error
  return data
}

// Helper: create a lesson the way a member really does, through
// create_pending_lesson. Members can't insert lessons directly (an insert starts
// paid processing), so the caller is made an admin holding the audio_reader
// grant, and the audio path sits under their own folder. The row is then
// settled to ready so the processing chain leaves it alone.
async function createLessonDirect(collectionId, overrides = {}) {
  await grantLessonAudio()

  const { data, error } = await session.client
    .rpc('create_pending_lesson', {
      p_collection_id: collectionId,
      p_title: overrides.title ?? 'Contract Lesson',
      p_audio_path: `${session.userId}/contract-test.mp3`
    })
    .single()
  if (error) throw error

  const { data: settled, error: settleError } = await adminClient
    .from('lessons')
    .update({ status: 'ready', phase: null })
    .eq('id', data.id)
    .select()
    .single()
  if (settleError) throw settleError
  return settled
}

// can_read_lesson_audio needs the admin role and a live audio_reader capability.
// A targeted state lights it only for granted members, so other tests are untouched.
async function grantLessonAudio() {
  const { data: capability } = await adminClient
    .from('capabilities')
    .select('state')
    .eq('key', 'audio_reader')
    .maybeSingle()
  if (capability?.state !== 'on') {
    const { error } = await adminClient
      .from('capabilities')
      .upsert({ key: 'audio_reader', state: 'targeted' })
    if (error) throw error
  }

  const { error: grantError } = await adminClient
    .from('capability_grants')
    .upsert({ key: 'audio_reader', member_id: session.userId })
  if (grantError) throw grantError

  const { error: roleError } = await adminClient
    .from('members')
    .update({ role: 'admin' })
    .eq('id', session.userId)
  if (roleError) throw roleError
}

describe('fetchMemberLessonCollections (contract)', () => {
  test('returns an array for a member with no collections', async () => {
    const result = await fetchMemberLessonCollections()
    expect(Array.isArray(result)).toBe(true)
  })

  test('includes collections owned by the member', async () => {
    await createCollectionDirect(session.client, { title: 'My Book' })
    const result = await fetchMemberLessonCollections()
    expect(result.some((c) => c.title === 'My Book')).toBe(true)
  })

  test("returns only the current member's own collections (not other members)", async () => {
    // Create two collections for this member to confirm the filter works correctly.
    await createCollectionDirect(session.client, { title: 'My First Book' })
    await createCollectionDirect(session.client, { title: 'My Second Book' })

    const result = await fetchMemberLessonCollections()

    // All returned rows must belong to the session user.
    expect(result.every((c) => c.member_id === session.userId)).toBe(true)
  })

  test('returned rows include id, title, and lesson_count fields', async () => {
    await createCollectionDirect(session.client, { title: 'Shape Check' })
    const result = await fetchMemberLessonCollections()
    const row = result.find((c) => c.title === 'Shape Check')
    expect(row).toBeDefined()
    expect(typeof row.id).toBe('number')
    expect(typeof row.title).toBe('string')
    expect(typeof row.lesson_count).toBe('number')
  })
})

describe('fetchLessonCollection (contract)', () => {
  test('returns the collection by id', async () => {
    const created = await createCollectionDirect(session.client, { title: 'Fetch Me' })
    const result = await fetchLessonCollection(created.id)
    expect(result.id).toBe(created.id)
    expect(result.title).toBe('Fetch Me')
  })

  test('throws on a non-existent id', async () => {
    await expect(fetchLessonCollection(999999999)).rejects.toBeDefined()
  })
})

describe('createLessonCollection (contract)', () => {
  test('creates a collection owned by the caller and returns it', async () => {
    const result = await createLessonCollection('New Collection')
    expect(typeof result.id).toBe('number')
    expect(result.title).toBe('New Collection')
  })
})

describe('setCollectionProgress (contract)', () => {
  test('writes last_lesson_id and last_position_seconds to the collection row', async () => {
    const collection = await createCollectionDirect(session.client)
    const lesson = await createLessonDirect(collection.id)

    await setCollectionProgress(collection.id, lesson.id, 37)

    const { data, error } = await adminClient
      .from('lesson_collections')
      .select('last_lesson_id, last_position_seconds')
      .eq('id', collection.id)
      .single()
    if (error) throw error

    expect(data.last_lesson_id).toBe(lesson.id)
    expect(data.last_position_seconds).toBe(37)
  })

  test('defaults position_seconds to 0 when caller omits it', async () => {
    // First set a non-zero position, then call without position_seconds to confirm it resets to 0.
    const collection = await createCollectionDirect(session.client)
    const lesson = await createLessonDirect(collection.id)

    // Set a non-zero value first so we can confirm the default resets it.
    await setCollectionProgress(collection.id, lesson.id, 99)
    await setCollectionProgress(collection.id, lesson.id)

    const { data, error } = await adminClient
      .from('lesson_collections')
      .select('last_position_seconds')
      .eq('id', collection.id)
      .single()
    if (error) throw error

    expect(data.last_position_seconds).toBe(0)
  })

  test('updating a non-existent collection id silently affects 0 rows (RLS boundary)', async () => {
    // A non-existent collection id either belongs to another member (blocked by RLS)
    // or does not exist — either way setCollectionProgress must not throw.
    await expect(setCollectionProgress(999999999, 999999999, 50)).resolves.toBeUndefined()
  })
})

describe('fetchLessonsByCollection (contract)', () => {
  test('returns the lessons belonging to the collection', async () => {
    const collection = await createCollectionDirect(session.client)
    const lesson = await createLessonDirect(collection.id, { title: 'Chapter 1' })

    const result = await fetchLessonsByCollection(collection.id)

    expect(result.some((l) => l.id === lesson.id)).toBe(true)
  })
})

describe('fetchLesson (contract)', () => {
  test('carries the lesson_sentences rows the worker stored, in order', async () => {
    const collection = await createCollectionDirect(session.client)
    const lesson = await createLessonDirect(collection.id)

    // Only the service-role worker writes sentence rows (see 20260911214555)
    const { error } = await adminClient.from('lesson_sentences').insert([
      {
        lesson_id: lesson.id,
        ordinal: 0,
        start_seconds: 0,
        end_seconds: 1,
        text: 'Hello',
        words: [{ word: 'Hello', start: 0, end: 1 }],
        paragraph_gap: 0
      }
    ])
    if (error) throw error

    const result = await fetchLesson(lesson.id)

    expect(result.sentences).toHaveLength(1)
    expect(result.sentences[0].text).toBe('Hello')
    expect(result.sentences[0].words).toHaveLength(1)
  })

  test('carries no sentences for a lesson with no sentence rows', async () => {
    const collection = await createCollectionDirect(session.client)
    const lesson = await createLessonDirect(collection.id)

    const result = await fetchLesson(lesson.id)

    expect(result.sentences).toEqual([])
  })
})

describe('deleteLessonCollection (contract)', () => {
  test('removes the collection row', async () => {
    const collection = await createCollectionDirect(session.client)

    await deleteLessonCollection(collection.id)

    const { data } = await adminClient
      .from('lesson_collections')
      .select('id')
      .eq('id', collection.id)
      .single()

    expect(data).toBeNull()
  })
})
