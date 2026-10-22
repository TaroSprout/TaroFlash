// Tests for the phase state machine in worker.ts — the orchestration the DB
// chain drives one step at a time. The per-step cores (Whisper, translate,
// transliterate) have their own tests; here we use phases whose work short-
// circuits without a network call (empty sentences, or a download that fails)
// where possible, and a stubbed fetch where a phase genuinely needs a
// populated response to prove its write lands on the right column.

import { assertEquals } from '@std/assert'
import { processLessonPhase } from './worker.ts'

type LoadResult = { data: unknown; error: unknown }
type SentenceRow = Record<string, unknown> & { ordinal: number }

// Minimal fake of the supabase-js client surface worker.ts touches:
//   from('lessons').select(...).eq(...).single()          -> loadLesson
//   from('lessons').update(patch).eq(...)                 -> update / settleFailed
//   from('lesson_sentences').select(...).eq/gte/lt/not/order/limit
//                                                         -> loadSentences / loadSlice
//   rpc(name, args)                                        -> upsert/set_lesson_*
//   storage.from(bucket).download(path)                   -> downloadAudio
// Records every update patch and rpc call, and lets a test force a write to error.
// `sentences` is a shared mutable store so a replayed phase call sees whatever
// the previous call upserted — the shape idempotency needs to prove itself against.
function makeAdmin(opts: {
  load: LoadResult
  download?: { data: unknown; error: unknown }
  sentences?: SentenceRow[]
  failUpdate?: (patch: Record<string, unknown>) => boolean
  failRpc?: (name: string) => boolean
}) {
  const updates: Record<string, unknown>[] = []
  const rpcCalls: { name: string; args: Record<string, unknown> }[] = []
  const sentences: SentenceRow[] = opts.sentences ?? []

  // Every lesson_sentences read, as the rows it returned — so a test can prove an
  // enrichment phase read only its slice (plus context), not the whole transcript.
  const sentenceReads: SentenceRow[][] = []
  const trims: number[] = []

  // A chainable, awaitable stand-in for a lesson_sentences select: applies the
  // ordinal range / not-null / order / limit filters the worker chains on.
  function sentenceQuery() {
    const filters: ((s: SentenceRow) => boolean)[] = []
    let descending = false
    let limit = Infinity
    // deno-lint-ignore no-explicit-any
    const query: any = {
      eq: () => query,
      gte: (col: string, v: number) => (filters.push((s) => (s[col] as number) >= v), query),
      lt: (col: string, v: number) => (filters.push((s) => (s[col] as number) < v), query),
      not: (col: string) => (filters.push((s) => s[col] != null), query),
      order: (_col: string, o?: { ascending?: boolean }) => (
        (descending = o?.ascending === false),
        query
      ),
      limit: (n: number) => ((limit = n), query),
      then(resolve: (r: LoadResult) => unknown, reject?: (e: unknown) => unknown) {
        const data = sentences
          .filter((s) => filters.every((f) => f(s)))
          .sort((a, b) => (descending ? b.ordinal - a.ordinal : a.ordinal - b.ordinal))
          .slice(0, limit)
        sentenceReads.push(data)
        return Promise.resolve({ data, error: null }).then(resolve, reject)
      }
    }
    return query
  }

  // deno-lint-ignore no-explicit-any
  const admin: any = {
    from(table: string) {
      if (table === 'lesson_sentences')
        return {
          select: () => sentenceQuery(),
          // The transcribe phase's trim: drop every row past the last one it wrote.
          delete: () => ({
            eq: () => ({
              gt: (_col: string, ordinal: number) => {
                trims.push(ordinal)
                for (let i = sentences.length - 1; i >= 0; i--)
                  if (sentences[i].ordinal > ordinal) sentences.splice(i, 1)
                return Promise.resolve({ error: null })
              }
            })
          })
        }
      return {
        select: () => ({ eq: () => ({ single: () => Promise.resolve(opts.load) }) }),
        update: (patch: Record<string, unknown>) => ({
          eq: () => {
            updates.push(patch)
            return Promise.resolve({ error: opts.failUpdate?.(patch) ? { message: 'boom' } : null })
          }
        })
      }
    },
    rpc(name: string, args: Record<string, unknown>) {
      rpcCalls.push({ name, args })
      if (opts.failRpc?.(name)) return Promise.resolve({ error: { message: 'rpc boom' } })

      if (name === 'upsert_lesson_sentences') {
        const rows = args.p_sentences as SentenceRow[]
        for (const row of rows) {
          const i = sentences.findIndex((s) => s.ordinal === row.ordinal)
          if (i >= 0) sentences[i] = { ...sentences[i], ...row }
          else sentences.push({ ...row })
        }
      }
      if (name === 'set_lesson_chapters') {
        // Mirrors the RPC: clear marks only within [from, to), then stamp the new ones.
        const from = args.p_from_ordinal as number
        const to = args.p_to_ordinal as number
        for (const s of sentences) if (s.ordinal >= from && s.ordinal < to) delete s.chapter_title
        const marks = args.p_chapters as { ordinal: number; title: string }[]
        for (const mark of marks) {
          const row = sentences.find((s) => s.ordinal === mark.ordinal)
          if (row) row.chapter_title = mark.title
        }
      }
      if (name === 'set_lesson_translations') {
        const patch = args.p_translations as { ordinal: number; translation: string }[]
        for (const p of patch) {
          const row = sentences.find((s) => s.ordinal === p.ordinal)
          if (row) row.translation = p.translation
        }
      }
      if (name === 'set_lesson_readings') {
        const patch = args.p_readings as { ordinal: number; readings: (string | null)[] }[]
        for (const p of patch) {
          const row = sentences.find((s) => s.ordinal === p.ordinal)
          if (row) row.readings = p.readings
        }
      }

      return Promise.resolve({ error: null })
    },
    storage: {
      from: () => ({
        download: () => Promise.resolve(opts.download ?? { data: null, error: { message: 'gone' } })
      })
    }
  }
  return { admin, updates, rpcCalls, sentences, sentenceReads, trims }
}

const row = (over: Record<string, unknown>) => ({
  data: {
    id: 1,
    status: 'processing',
    phase: null,
    audio_path: 'm/a.mp3',
    script: 'original',
    lang: null,
    chunks: null,
    chunk_cursor: null,
    ...over
  },
  error: null
})

// Swap globalThis.fetch for a queue of responses, returning a restore fn.
function stubFetch(make: () => Response) {
  const original = globalThis.fetch
  globalThis.fetch = () => Promise.resolve(make())
  return () => {
    globalThis.fetch = original
  }
}

const anthropicOk = (body: Record<string, unknown>) =>
  new Response(
    JSON.stringify({ content: [{ text: JSON.stringify(body) }], stop_reason: 'end_turn' }),
    { status: 200 }
  )

Deno.test('skips a row that is no longer processing (idempotent re-delivery)', async () => {
  const { admin, updates } = makeAdmin({ load: row({ status: 'ready', phase: null }) })
  await processLessonPhase(admin, 1)
  assertEquals(updates.length, 0)
})

Deno.test('skips when the row is missing', async () => {
  const { admin, updates } = makeAdmin({ load: { data: null, error: { message: 'no row' } } })
  await processLessonPhase(admin, 1)
  assertEquals(updates.length, 0)
})

Deno.test('transcribe phase: a failed audio download settles failed/audio_unavailable', async () => {
  const { admin, updates } = makeAdmin({
    load: row({ phase: 'transcribing' }),
    download: { data: null, error: { message: 'gone' } }
  })
  await processLessonPhase(admin, 1)
  assertEquals(updates.length, 1)
  assertEquals(updates[0].status, 'failed')
  assertEquals(updates[0].error_code, 'audio_unavailable')
})

Deno.test('settleFailed leaves phase and chunk_cursor untouched so a retry can resume from them', async () => {
  const { admin, updates } = makeAdmin({
    load: row({ phase: 'transcribing', chunk_cursor: 3 }),
    download: { data: null, error: { message: 'gone' } }
  })
  await processLessonPhase(admin, 1)
  assertEquals(updates.length, 1)
  assertEquals(updates[0].status, 'failed')
  assertEquals('phase' in updates[0], false)
  assertEquals('chunk_cursor' in updates[0], false)
})

// A whisper-1-style response for punctuated text spoken from chunk-local `t0`: one
// segment carrying the punctuation, bare word tokens one per `step` seconds.
const whisperSpeech = (text: string, t0 = 0, step = 0.5) => {
  const words = text
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => ({
      word: w.replace(/[^\p{L}\p{N}']/gu, ''),
      start: t0 + i * step,
      end: t0 + i * step + step * 0.8
    }))
  return new Response(
    JSON.stringify({
      text,
      language: 'en',
      segments: [{ start: t0, end: words.at(-1)!.end, text: ` ${text}` }],
      words
    }),
    { status: 200 }
  )
}

// Swap globalThis.fetch for one response per call, in order.
function stubFetchSequence(responses: (() => Response)[]) {
  const original = globalThis.fetch
  let call = 0
  globalThis.fetch = () => Promise.resolve(responses[Math.min(call++, responses.length - 1)]())
  return () => {
    globalThis.fetch = original
  }
}

Deno.test('transcribe phase: a replayed chunk upserts by ordinal — no duplicate rows', async () => {
  const audioFile = new File(['audio'], 'a.mp3')
  const restore = stubFetch(() => whisperSpeech('Hi there. How are you?'))
  try {
    const { admin, sentences, rpcCalls } = makeAdmin({
      load: row({
        phase: 'transcribing',
        chunks: [{ path: 'm/a.mp3', offset: 0 }],
        chunk_cursor: 0
      }),
      download: { data: audioFile, error: null }
    })

    // First delivery: no sentences stored yet, so both sentences land as new rows.
    await processLessonPhase(admin, 1)
    assertEquals(
      sentences.map((s) => [s.ordinal, s.text]),
      [
        [0, 'Hi there.'],
        [1, 'How are you?']
      ]
    )
    const before = structuredClone(sentences)

    // A duplicate delivery of the SAME cursor (the lessons-row update hasn't been
    // observed yet by the caller) re-transcribes the identical chunk. Its words are
    // already stored, so it writes nothing: the rows stay exactly as they were.
    const upsertCallsBefore = rpcCalls.filter((c) => c.name === 'upsert_lesson_sentences').length
    await processLessonPhase(admin, 1)
    assertEquals(sentences, before)
    assertEquals(
      rpcCalls.filter((c) => c.name === 'upsert_lesson_sentences').length,
      upsertCallsBefore
    )
  } finally {
    restore()
  }
})

Deno.test('transcribe phase: rows past the rebuilt tail are trimmed', async () => {
  const audioFile = new File(['audio'], 'a.mp3')
  const restore = stubFetch(() => whisperSpeech('Hi there. How are you?'))
  try {
    const { admin, sentences, trims } = makeAdmin({
      load: row({
        phase: 'transcribing',
        chunks: [{ path: 'm/a.mp3', offset: 0 }],
        chunk_cursor: 0
      }),
      download: { data: audioFile, error: null }
    })
    await processLessonPhase(admin, 1)

    // The rows written run to ordinal 1, so everything past it is dropped.
    assertEquals(trims, [1])
    assertEquals(
      sentences.map((s) => s.ordinal),
      [0, 1]
    )
  } finally {
    restore()
  }
})

Deno.test('transcribe phase: a sentence crossing the chunk seam is rewritten whole at its ordinal', async () => {
  const audioFile = new File(['audio'], 'a.mp3')
  // Chunk 0 (offset 0) ends mid-sentence at 2.9 s; chunk 1 (offset 1.5) starts
  // inside its tail and hears the sentence through ("five" at 1.5 + 0.5 = 2 s).
  const restore = stubFetchSequence([
    () => whisperSpeech('One two. Three four five six'),
    () => whisperSpeech('five six seven. Eight nine.', 0.5)
  ])
  try {
    const store = makeAdmin({
      load: row({
        phase: 'transcribing',
        chunks: [
          { path: 'm/0.mp3', offset: 0 },
          { path: 'm/1.mp3', offset: 1.5 }
        ],
        chunk_cursor: 0
      }),
      download: { data: audioFile, error: null }
    })
    await processLessonPhase(store.admin, 1)
    assertEquals(
      store.sentences.map((s) => s.text),
      ['One two.', 'Three four five six']
    )

    const next = makeAdmin({
      load: row({
        phase: 'transcribing',
        chunks: [
          { path: 'm/0.mp3', offset: 0 },
          { path: 'm/1.mp3', offset: 1.5 }
        ],
        chunk_cursor: 1
      }),
      download: { data: audioFile, error: null },
      sentences: store.sentences
    })
    await processLessonPhase(next.admin, 1)

    assertEquals(
      next.sentences.map((s) => [s.ordinal, s.text]),
      [
        [0, 'One two.'],
        [1, 'Three four five six seven.'],
        [2, 'Eight nine.']
      ]
    )
    // Every word sits under its own sentence, and the displays rebuild the text.
    for (const s of next.sentences) {
      const words = s.words as { display: string }[]
      assertEquals(words.map((w) => w.display).join(''), `${s.text} `)
    }
    assertEquals(next.updates.at(-1)?.phase, 'chaptering')
  } finally {
    restore()
  }
})

Deno.test('transcribe phase: only the last chunk releases the chunk media', async () => {
  const audioFile = new File(['audio'], 'a.mp3')
  const restore = stubFetch(() => whisperSpeech('Hello.'))
  try {
    const chunks = [
      { path: 'm/0.mp3', offset: 0 },
      { path: 'm/1.mp3', offset: 600 }
    ]
    const first = makeAdmin({
      load: row({ phase: 'transcribing', chunks, chunk_cursor: 0 }),
      download: { data: audioFile, error: null }
    })
    await processLessonPhase(first.admin, 1)
    assertEquals(
      first.rpcCalls.some((c) => c.name === 'release_lesson_chunk_media'),
      false
    )

    const last = makeAdmin({
      load: row({ phase: 'transcribing', chunks, chunk_cursor: 1 }),
      download: { data: audioFile, error: null }
    })
    await processLessonPhase(last.admin, 1)
    const release = last.rpcCalls.find((c) => c.name === 'release_lesson_chunk_media')
    assertEquals(release?.args, { p_lesson_id: 1 })
  } finally {
    restore()
  }
})

Deno.test('transcribe phase: a failed media release is logged, never fails the lesson', async () => {
  const audioFile = new File(['audio'], 'a.mp3')
  const restore = stubFetch(() => whisperSpeech('Hello.'))
  try {
    const { admin, updates } = makeAdmin({
      load: row({ phase: 'transcribing', chunk_cursor: 0 }),
      download: { data: audioFile, error: null },
      failRpc: (name) => name === 'release_lesson_chunk_media'
    })
    await processLessonPhase(admin, 1)
    assertEquals(updates.length, 1)
    assertEquals(updates[0].phase, 'chaptering')
    assertEquals(
      updates.some((u) => u.status === 'failed'),
      false
    )
  } finally {
    restore()
  }
})

// Contiguous 0..n-1 sentence rows, the shape transcription leaves behind.
const book = (n: number): SentenceRow[] =>
  Array.from({ length: n }, (_, i) => ({
    ordinal: i,
    start_seconds: i * 10,
    end_seconds: i * 10 + 8,
    text: `s${i}`,
    words: []
  }))

// Swap globalThis.fetch for a responder that also records each request's prompt
// and system text, so a test can see what context a window was given.
function captureFetch(make: (call: number) => Response) {
  const original = globalThis.fetch
  const requests: { system: string; prompt: string }[] = []
  globalThis.fetch = (_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body))
    requests.push({ system: body.system, prompt: body.messages[0].content })
    return Promise.resolve(make(requests.length - 1))
  }
  return {
    requests,
    restore: () => {
      globalThis.fetch = original
    }
  }
}

Deno.test('chapter phase: writes only the chapter column, marks mapped straight to ordinals', async () => {
  const restore = stubFetch(() =>
    anthropicOk({
      chapters: [
        { title: 'One', start_index: 0 },
        { title: 'Two', start_index: 2 }
      ]
    })
  )
  try {
    const { admin, updates, rpcCalls, sentences } = makeAdmin({
      load: row({ phase: 'chaptering', chunk_cursor: 0 }),
      sentences: book(3)
    })
    await processLessonPhase(admin, 1)

    // The window's indices map to the rows' ordinals, and the write is scoped to
    // exactly the window's ordinal range.
    const chapterCall = rpcCalls.find((c) => c.name === 'set_lesson_chapters')
    assertEquals(chapterCall?.args, {
      p_lesson_id: 1,
      p_chapters: [
        { ordinal: 0, title: 'One' },
        { ordinal: 2, title: 'Two' }
      ],
      p_from_ordinal: 0,
      p_to_ordinal: 3
    })
    assertEquals(sentences.find((s) => s.ordinal === 0)?.chapter_title, 'One')
    assertEquals(sentences.find((s) => s.ordinal === 2)?.chapter_title, 'Two')

    // No other phase's column was touched by this write.
    assertEquals(
      rpcCalls.some((c) => c.name === 'set_lesson_translations'),
      false
    )
    assertEquals(
      rpcCalls.some((c) => c.name === 'set_lesson_readings'),
      false
    )
    assertEquals(sentences.find((s) => s.ordinal === 0)?.translation, undefined)
    assertEquals(sentences.find((s) => s.ordinal === 0)?.readings, undefined)

    // One window covers the whole lesson, so the phase advances.
    assertEquals(updates.length, 1)
    assertEquals(updates[0].phase, 'paragraphing')
    assertEquals(updates[0].chunk_cursor, 0)
  } finally {
    restore()
  }
})

Deno.test('chapter phase: a one-chapter lesson keeps its single mark at ordinal 0', async () => {
  const restore = stubFetch(() => anthropicOk({ chapters: [{ title: 'Whole', start_index: 0 }] }))
  try {
    const { admin, rpcCalls, sentences } = makeAdmin({
      load: row({ phase: 'chaptering', chunk_cursor: 0 }),
      sentences: book(4)
    })
    await processLessonPhase(admin, 1)
    const chapterCall = rpcCalls.find((c) => c.name === 'set_lesson_chapters')
    assertEquals(chapterCall?.args.p_chapters, [{ ordinal: 0, title: 'Whole' }])
    assertEquals(
      sentences.filter((s) => s.chapter_title).map((s) => s.ordinal),
      [0]
    )
  } finally {
    restore()
  }
})

Deno.test('chapter phase: walks a long book window by window, reading only each window', async () => {
  const sentences = book(700)
  const { requests, restore } = captureFetch((call) =>
    anthropicOk({
      chapters: [[{ title: 'One', start_index: 0 }], [{ title: 'Two', start_index: 5 }], []][call]
    })
  )
  try {
    // Window 1 — [0, 300): opens the book, so it may (and must) open at 0.
    const first = makeAdmin({ load: row({ phase: 'chaptering', chunk_cursor: 0 }), sentences })
    await processLessonPhase(first.admin, 1)
    // Read [0, 310): the window plus its tail context — never the whole book.
    assertEquals(first.sentenceReads.length, 1)
    assertEquals(first.sentenceReads[0].length, 310)
    assertEquals(first.rpcCalls[0].args.p_from_ordinal, 0)
    assertEquals(first.rpcCalls[0].args.p_to_ordinal, 300)
    assertEquals(first.updates[0].chunk_cursor, 300)
    assertEquals(first.updates[0].phase, undefined)
    assertEquals(requests[0].system.includes('opens the book'), true)

    // Window 2 — [300, 600): continues mid-chapter, told the running title and
    // given the lead context, so it marks only the real new chapter at 305.
    const second = makeAdmin({ load: row({ phase: 'chaptering', chunk_cursor: 300 }), sentences })
    await processLessonPhase(second.admin, 1)
    const window = second.sentenceReads.find((r) => r.length > 1)!
    assertEquals(window[0].ordinal, 290)
    assertEquals(window[window.length - 1].ordinal, 609)
    assertEquals(requests[1].system.includes('"One"'), true)
    assertEquals(requests[1].prompt.includes('s299'), true)
    assertEquals(second.rpcCalls[0].args, {
      p_lesson_id: 1,
      p_chapters: [{ ordinal: 305, title: 'Two' }],
      p_from_ordinal: 300,
      p_to_ordinal: 600
    })
    assertEquals(second.updates[0].chunk_cursor, 600)

    // Window 3 — [600, 700): the short last window opens no chapter and finishes.
    const third = makeAdmin({ load: row({ phase: 'chaptering', chunk_cursor: 600 }), sentences })
    await processLessonPhase(third.admin, 1)
    assertEquals(third.rpcCalls[0].args.p_chapters, [])
    assertEquals(third.updates[0].phase, 'paragraphing')
    assertEquals(third.updates[0].chunk_cursor, 0)

    assertEquals(
      sentences.filter((s) => s.chapter_title).map((s) => [s.ordinal, s.chapter_title]),
      [
        [0, 'One'],
        [305, 'Two']
      ]
    )
  } finally {
    restore()
  }
})

Deno.test('chapter phase: a replayed window replaces only its own range', async () => {
  const sentences = book(400)
  sentences[0].chapter_title = 'One'
  sentences[320].chapter_title = 'Stale'
  const restore = stubFetch(() => anthropicOk({ chapters: [{ title: 'Two', start_index: 10 }] }))
  try {
    const { admin } = makeAdmin({
      load: row({ phase: 'chaptering', chunk_cursor: 300 }),
      sentences
    })
    await processLessonPhase(admin, 1)
    await processLessonPhase(admin, 1)
    assertEquals(
      sentences.filter((s) => s.chapter_title).map((s) => [s.ordinal, s.chapter_title]),
      [
        [0, 'One'],
        [310, 'Two']
      ]
    )
  } finally {
    restore()
  }
})

Deno.test('chapter phase: a failed window writes nothing but still advances', async () => {
  const restore = stubFetch(() => new Response('upstream boom', { status: 500 }))
  try {
    const sentences = book(400)
    sentences[0].chapter_title = 'One'
    const { admin, updates, rpcCalls } = makeAdmin({
      load: row({ phase: 'chaptering', chunk_cursor: 0 }),
      sentences
    })
    await processLessonPhase(admin, 1)
    assertEquals(
      rpcCalls.some((c) => c.name === 'set_lesson_chapters'),
      false
    )
    assertEquals(sentences[0].chapter_title, 'One')
    assertEquals(updates.length, 1)
    assertEquals(updates[0].status, undefined)
    assertEquals(updates[0].chunk_cursor, 300)
  } finally {
    restore()
  }
})

Deno.test('chapter phase: no sentences advance straight to paragraphing', async () => {
  const { admin, updates, rpcCalls } = makeAdmin({ load: row({ phase: 'chaptering' }) })
  await processLessonPhase(admin, 1)
  assertEquals(rpcCalls.length, 0)
  assertEquals(updates[0].phase, 'paragraphing')
})

Deno.test('translate phase: reads only its slice plus context, by ordinal range', async () => {
  // The translator batches the 80-sentence slice internally as 25 + 25 + 25 + 5.
  const { restore } = captureFetch((call) =>
    anthropicOk({ translations: Array(call < 3 ? 25 : 5).fill('t') })
  )
  try {
    const { admin, sentenceReads, rpcCalls, updates } = makeAdmin({
      load: row({ phase: 'translating', chunk_cursor: 80 }),
      sentences: book(500)
    })
    await processLessonPhase(admin, 1)
    // [80 - 5, 80 + 80 + 5): the slice and its context, not all 500 rows.
    assertEquals(sentenceReads.length, 1)
    assertEquals(sentenceReads[0][0].ordinal, 75)
    assertEquals(sentenceReads[0][sentenceReads[0].length - 1].ordinal, 164)
    const patch = rpcCalls[0].args.p_translations as { ordinal: number }[]
    assertEquals(patch[0].ordinal, 80)
    assertEquals(patch[patch.length - 1].ordinal, 159)
    assertEquals(updates[0].chunk_cursor, 160)
  } finally {
    restore()
  }
})

Deno.test('transliterate phase: a slice ending exactly at the last sentence settles ready', async () => {
  const { admin, updates, sentenceReads } = makeAdmin({
    load: row({ phase: 'transliterating', chunk_cursor: 30 }),
    sentences: book(60)
  })
  await processLessonPhase(admin, 1)
  // No context either side; the one-row lookahead finds nothing past 59.
  assertEquals(sentenceReads[0].length, 30)
  assertEquals(sentenceReads[0][0].ordinal, 30)
  assertEquals(updates[0].status, 'ready')
})

Deno.test('paragraph phase: empty sentences advance straight to translating', async () => {
  const { admin, updates } = makeAdmin({ load: row({ phase: 'paragraphing' }) })
  await processLessonPhase(admin, 1)
  assertEquals(updates.length, 1)
  assertEquals(updates[0].phase, 'translating')
  assertEquals(updates[0].chunk_cursor, 0)
})

Deno.test('paragraph phase: writes only the strengths the model scored, cursor advances to done', async () => {
  const restore = stubFetch(() => anthropicOk({ strengths: [0.1, 'unscored', 0.8] }))
  try {
    const { admin, updates, rpcCalls, sentences } = makeAdmin({
      load: row({ phase: 'paragraphing', chunk_cursor: 0 }),
      sentences: [
        { ordinal: 0, text: 'A', words: [] },
        { ordinal: 1, text: 'B', words: [] },
        { ordinal: 2, text: 'C', words: [] }
      ]
    })
    await processLessonPhase(admin, 1)

    // The null-strength middle entry is filtered out of the RPC patch — its
    // break_strength is left untouched rather than written as null.
    const strengthsCall = rpcCalls.find((c) => c.name === 'set_lesson_break_strengths')
    assertEquals(strengthsCall?.args.p_strengths, [
      { ordinal: 0, strength: 0.1 },
      { ordinal: 2, strength: 0.8 }
    ])
    const patch = strengthsCall?.args.p_strengths as { ordinal: number }[] | undefined
    assertEquals(
      patch?.some((p) => p.ordinal === 1),
      false
    )

    assertEquals(
      rpcCalls.some((c) => c.name === 'set_lesson_translations'),
      false
    )
    assertEquals(sentences.find((s) => s.ordinal === 0)?.translation, undefined)

    // All 3 sentences fit in one slice (well under PARAGRAPH_SEG_BATCH), so the
    // cursor is done and the phase advances.
    assertEquals(updates.length, 1)
    assertEquals(updates[0].phase, 'translating')
    assertEquals(updates[0].chunk_cursor, 0)
  } finally {
    restore()
  }
})

Deno.test('paragraph phase: a slice not yet covering every sentence advances the cursor, not the phase', async () => {
  const restore = stubFetch(() => anthropicOk({ strengths: Array(40).fill(0.5) }))
  try {
    const sentences = Array.from({ length: 121 }, (_, i) => ({
      ordinal: i,
      text: `s${i}`,
      words: []
    }))
    const { admin, updates } = makeAdmin({
      load: row({ phase: 'paragraphing', chunk_cursor: 0 }),
      sentences
    })
    await processLessonPhase(admin, 1)

    // Cursor 0 over 121 sentences only reaches PARAGRAPH_SEG_BATCH (120), one
    // sentence short of the end — the cursor advances but the phase does not.
    assertEquals(updates.length, 1)
    assertEquals(updates[0].chunk_cursor, 120)
    assertEquals(updates[0].phase, undefined)
  } finally {
    restore()
  }
})

Deno.test('paragraph phase: a failed detection still advances the cursor, never fails the lesson', async () => {
  const restore = stubFetch(() => new Response('upstream boom', { status: 500 }))
  try {
    const { admin, updates, rpcCalls } = makeAdmin({
      load: row({ phase: 'paragraphing', chunk_cursor: 0 }),
      sentences: [
        { ordinal: 0, text: 'A', words: [] },
        { ordinal: 1, text: 'B', words: [] }
      ]
    })
    await processLessonPhase(admin, 1)

    assertEquals(
      rpcCalls.some((c) => c.name === 'set_lesson_break_strengths'),
      false
    )
    assertEquals(updates.length, 1)
    assertEquals(updates[0].status, undefined)
    assertEquals(updates[0].phase, 'translating')
  } finally {
    restore()
  }
})

Deno.test('translate phase: empty segments advance to transliterating', async () => {
  const { admin, updates } = makeAdmin({ load: row({ phase: 'translating' }) })
  await processLessonPhase(admin, 1)
  assertEquals(updates.length, 1)
  assertEquals(updates[0].phase, 'transliterating')
})

Deno.test('translate phase: writes only the translation column', async () => {
  const restore = stubFetch(() => anthropicOk({ translations: ['Bonjour', 'Monde'] }))
  try {
    const { admin, updates, rpcCalls, sentences } = makeAdmin({
      load: row({ phase: 'translating', chunk_cursor: 0 }),
      sentences: [
        { ordinal: 0, text: 'Hello', words: [] },
        { ordinal: 1, text: 'World', words: [] }
      ]
    })
    await processLessonPhase(admin, 1)

    const translateCall = rpcCalls.find((c) => c.name === 'set_lesson_translations')
    assertEquals(translateCall?.args.p_translations, [
      { ordinal: 0, translation: 'Bonjour' },
      { ordinal: 1, translation: 'Monde' }
    ])
    assertEquals(sentences.find((s) => s.ordinal === 0)?.translation, 'Bonjour')

    assertEquals(
      rpcCalls.some((c) => c.name === 'set_lesson_chapters'),
      false
    )
    assertEquals(
      rpcCalls.some((c) => c.name === 'set_lesson_readings'),
      false
    )

    assertEquals(updates.length, 1)
    assertEquals(updates[0].phase, 'transliterating')
  } finally {
    restore()
  }
})

Deno.test('translate phase: resuming over an already-translated slice overwrites in place, adding no rows', async () => {
  let call = 0
  const restore = stubFetch(() =>
    anthropicOk({ translations: call++ === 0 ? ['Bonjour', 'Monde'] : ['Salut', 'Monde-2'] })
  )
  try {
    const { admin, sentences } = makeAdmin({
      load: row({ phase: 'translating', chunk_cursor: 0 }),
      sentences: [
        { ordinal: 0, text: 'Hello', words: [] },
        { ordinal: 1, text: 'World', words: [] }
      ]
    })

    // First run translates the slice. A resumed retry re-runs the SAME cursor
    // (the row died before the cursor advanced), which must overwrite the same
    // two rows rather than appending duplicates.
    await processLessonPhase(admin, 1)
    assertEquals(sentences.length, 2)
    await processLessonPhase(admin, 1)

    assertEquals(sentences.length, 2)
    assertEquals(sentences.find((s) => s.ordinal === 0)?.translation, 'Salut')
    assertEquals(sentences.find((s) => s.ordinal === 1)?.translation, 'Monde-2')
  } finally {
    restore()
  }
})

Deno.test('transliterate phase: empty words settle the row to ready', async () => {
  const { admin, updates } = makeAdmin({ load: row({ phase: 'transliterating' }) })
  await processLessonPhase(admin, 1)
  assertEquals(updates.length, 1)
  assertEquals(updates[0].status, 'ready')
  assertEquals(updates[0].phase, null)
  assertEquals(updates[0].error_code, null)
})

Deno.test('transliterate phase: writes only the readings column', async () => {
  const restore = stubFetch(() => anthropicOk({ readings: ['に', 'ほん'] }))
  try {
    const { admin, updates, rpcCalls, sentences } = makeAdmin({
      load: row({ phase: 'transliterating', chunk_cursor: 0, lang: 'ja' }),
      sentences: [
        {
          ordinal: 0,
          text: '日本',
          words: [{ word: '日' }, { word: '本' }]
        }
      ]
    })
    await processLessonPhase(admin, 1)

    const readingsCall = rpcCalls.find((c) => c.name === 'set_lesson_readings')
    assertEquals(readingsCall?.args.p_readings, [{ ordinal: 0, readings: ['に', 'ほん'] }])
    assertEquals(sentences.find((s) => s.ordinal === 0)?.readings, ['に', 'ほん'])

    assertEquals(
      rpcCalls.some((c) => c.name === 'set_lesson_chapters'),
      false
    )
    assertEquals(
      rpcCalls.some((c) => c.name === 'set_lesson_translations'),
      false
    )

    assertEquals(updates.length, 1)
    assertEquals(updates[0].status, 'ready')
  } finally {
    restore()
  }
})

Deno.test('transliterate phase: resuming over an already-read slice overwrites in place, adding no rows', async () => {
  let call = 0
  const restore = stubFetch(() =>
    anthropicOk({ readings: call++ === 0 ? ['に', 'ほん'] : ['ニ', 'ホン'] })
  )
  try {
    const { admin, sentences } = makeAdmin({
      load: row({ phase: 'transliterating', chunk_cursor: 0, lang: 'ja' }),
      sentences: [{ ordinal: 0, text: '日本', words: [{ word: '日' }, { word: '本' }] }]
    })

    // Same reasoning as the translate resume case: a resumed retry re-runs the
    // same cursor, so the readings write must replace the row, not duplicate it.
    await processLessonPhase(admin, 1)
    assertEquals(sentences.length, 1)
    await processLessonPhase(admin, 1)

    assertEquals(sentences.length, 1)
    assertEquals(sentences.find((s) => s.ordinal === 0)?.readings, ['ニ', 'ホン'])
  } finally {
    restore()
  }
})

Deno.test('every write stamps updated_at (the reaper heartbeat)', async () => {
  const { admin, updates } = makeAdmin({ load: row({ phase: 'transliterating' }) })
  await processLessonPhase(admin, 1)
  assertEquals(typeof updates[0].updated_at, 'string')
})

Deno.test('a failed phase write is not swallowed — it settles the row failed', async () => {
  // Fail only the success write (status: 'ready'); the recovery write succeeds.
  const { admin, updates } = makeAdmin({
    load: row({ phase: 'transliterating' }),
    failUpdate: (patch) => patch.status === 'ready'
  })
  await processLessonPhase(admin, 1)
  assertEquals(updates.length, 2)
  assertEquals(updates[0].status, 'ready') // attempted, threw
  assertEquals(updates[1].status, 'failed') // settleFailed caught it
  assertEquals(updates[1].error_code, 'unknown')
})
