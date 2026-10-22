// One-phase-per-invocation worker for async lesson transcription. The DB chain
// trigger (see migrations 20260606000003 + 20260627000000) fires this once per
// step via pg_net: each call runs EXACTLY ONE unit of work, persists its result,
// and advances a state-machine pointer — and that write fires the next call. The
// final step settles the row to 'ready'; any thrown error settles it to 'failed'
// with a machine-readable code.
//
// The phase order is:
//   transcribing (looped over the audio chunks) -> chaptering -> paragraphing
//   -> translating -> transliterating -> ready
// Paragraphing and every phase after it is best-effort enrichment, same as
// chaptering — a failure or an unscored sentence never fails the lesson.
// 'transcribing' is itself a LOOP: long audio is split client-side into ordered,
// overlapping chunks, and each invocation transcribes the chunk at `chunk_cursor`,
// appends its sentences to the lesson_sentences rows by their time offset, and
// advances the cursor (which re-fires the chain). Only the LAST chunk advances
// `phase`.
//
// Each sentence lives in its own lesson_sentences row rather than one accumulating
// transcript blob: transcription seeds a row's timing / text / words, and each
// later phase writes only its own column of that row through a targeted RPC, so a
// stage never rewrites another's slice and a replayed step is idempotent.
//
// Because every call returns after a single chunk/step, no isolate ever carries
// the whole pipeline's wall-clock (so we need no EdgeRuntime.waitUntil), and a row
// can only ever be 'processing' between two short, self-contained invocations —
// where the stall reaper can still rescue it if one is hard-killed.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { transcribeAudioFile, TranscribeError } from './transcribe.ts'
import { translateSentences } from '../_shared/transcription/translate.ts'
import { readSentences } from '../_shared/transcription/transliterate.ts'
import { type ChapterStart, detectChapters } from '../_shared/transcription/chapter.ts'
import { detectBreakStrengths } from '../_shared/transcription/paragraph.ts'
import { type TargetScript } from '../_shared/transcription/script.ts'
import type { SentenceRow } from '../_shared/transcription/transcript.ts'
import { sentenceRowsForChunk, type StoredSentence } from './transcript-shapers.ts'

// Interlinear translations are English-only in admin v1 (matches the term
// popover's target). A per-member target language can replace this later.
const TARGET_LANG = 'English'
const BUCKET = 'audio-lessons'

// Like transcription, the enrichment phases process the sentences a SLICE at a
// time per invocation (advancing chunk_cursor, which re-fires the chain) so a
// long book's hundreds of Claude calls never pile into one isolate — which would
// blow the edge wall-clock and the stall reaper's heartbeat. Transliteration is
// the heavier call per sentence (one reading per word), so it takes a smaller bite.
const TRANSLATE_SEG_BATCH = 80
const TRANSLITERATE_SEG_BATCH = 30

// Paragraph scoring returns just one number per sentence, so a slice can be
// larger than translation's — it batches internally to stay under max_tokens.
const PARAGRAPH_SEG_BATCH = 120

// Sentences either side of a translate slice handed to the translator as read-only
// context, so a sentence at the slice boundary isn't translated context-starved.
const TRANSLATE_CONTEXT_SEG = 5

// The same read-only neighbour context for a paragraph-scoring slice, so a break
// at the slice edge is judged against its surroundings.
const PARAGRAPH_CONTEXT_SEG = 5

// Chaptering reads a WINDOW of sentences per Sonnet call. ~300 sentences is
// ~10–20k input tokens (well inside the 200k context) and the reply is a short
// list of starts (far under the 4096 max_tokens), so one call stays comfortably
// inside the 60s request timeout while still giving the model a long enough
// stretch of story to judge where it turns.
const CHAPTER_SEG_BATCH = 300

// Neighbour context for a chapter window: enough lead for the model to see the
// running chapter's tail (so it doesn't re-open it at the window edge) and a little
// tail so a heading on the window's last sentence is read in context.
const CHAPTER_CONTEXT_SEG = 10

// One audio slice in the lesson's chunk manifest (see migration 20260627000000).
type Chunk = { path: string; offset: number }

// The slice of the lesson row a phase needs. Sentences no longer live on the row —
// they're in lesson_sentences — so this carries only the state-machine fields plus
// the audio inputs transcription reads.
type LessonRow = {
  id: number
  status: string
  phase: string | null
  audio_path: string
  script: TargetScript
  lang: string | null
  chunks: Chunk[] | null
  chunk_cursor: number | null
}

// A stored sentence read back for an enrichment phase: its ordinal (the RPC key),
// its text (translate/chapter context), and its words (transliteration input).
type SentenceReadback = { ordinal: number; text: string; words: { word: string }[] }

// A stored sentence read back for chaptering: its ordinal, plus the start time and
// text the model sees for it.
type ChapterReadback = { ordinal: number; start_seconds: number; text: string }

// Service-role client for the internal `process` step. It bypasses RLS because
// the worker writes rows on behalf of the owner after the DB trigger (not a
// signed-in member) invoked it.
export function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
}

// Run the one phase the row is currently on, then return. On a handled error,
// settle the row to 'failed' so the FE shows it (rather than leaving it for the
// reaper). An unhandled crash leaves the row 'processing' for the reaper.
export async function processLessonPhase(admin: SupabaseClient, lessonId: number): Promise<void> {
  const lesson = await loadLesson(admin, lessonId)
  // Idempotency: a duplicate/late trigger delivery (or a reaper that already
  // settled the row) must never re-run a phase on a non-processing row.
  if (!lesson || lesson.status !== 'processing') return

  try {
    if (lesson.phase === 'transcribing') return await runTranscribe(admin, lesson)
    if (lesson.phase === 'chaptering') return await runChapter(admin, lesson)
    if (lesson.phase === 'paragraphing') return await runParagraph(admin, lesson)
    if (lesson.phase === 'translating') return await runTranslate(admin, lesson)
    if (lesson.phase === 'transliterating') return await runTransliterate(admin, lesson)
  } catch (error) {
    const code = error instanceof TranscribeError ? error.code : 'unknown'
    console.error(`Lesson ${lessonId} phase ${lesson.phase} failed:`, code, error)
    await settleFailed(admin, lessonId, code)
  }
}

async function loadLesson(admin: SupabaseClient, id: number): Promise<LessonRow | null> {
  const { data, error } = await admin
    .from('lessons')
    .select('id, status, phase, audio_path, script, lang, chunks, chunk_cursor')
    .eq('id', id)
    .single<LessonRow>()

  if (error) {
    console.error(`Lesson ${id} load failed:`, error.message)
    return null
  }
  return data
}

// The lesson's sentences in playback order — the whole transcript. Only
// transcription's stitch reads this; enrichment reads just its slice through
// loadSlice, so a book's total reads stay linear in its length.
async function loadSentences<T>(
  admin: SupabaseClient,
  lessonId: number,
  columns: string
): Promise<T[]> {
  const { data, error } = await admin
    .from('lesson_sentences')
    .select(columns)
    .eq('lesson_id', lessonId)
    .order('ordinal', { ascending: true })

  if (error) throw new Error(`lesson ${lessonId} sentences load failed: ${error.message}`)
  return (data ?? []) as T[]
}

// One enrichment slice: the sentences [cursor, cursor + batch) plus up to
// `context` read-only neighbours either side, where the slice ends, and whether
// it's the lesson's last.
type Slice<T> = { lead: T[]; slice: T[]; tail: T[]; end: number; done: boolean }

// Load ONLY the rows an enrichment slice needs, by ordinal range (ordinals are
// 0..n-1, contiguous), rather than the whole transcript — so each invocation's
// read is bounded by the batch and a book's total reads grow linearly, not with
// the square of its length. The range runs one row past the tail context: that
// lookahead row's presence is how we know more sentences remain, with no separate
// count query.
async function loadSlice<T extends { ordinal: number }>(
  admin: SupabaseClient,
  lessonId: number,
  columns: string,
  cursor: number,
  batch: number,
  context: number
): Promise<Slice<T>> {
  const stop = cursor + batch
  const { data, error } = await admin
    .from('lesson_sentences')
    .select(columns)
    .eq('lesson_id', lessonId)
    .gte('ordinal', Math.max(0, cursor - context))
    .lt('ordinal', stop + Math.max(context, 1))
    .order('ordinal', { ascending: true })

  if (error) throw new Error(`lesson ${lessonId} sentences load failed: ${error.message}`)
  const rows = (data ?? []) as unknown as T[]

  const slice = rows.filter((r) => r.ordinal >= cursor && r.ordinal < stop)
  const after = rows.filter((r) => r.ordinal >= stop)
  return {
    lead: rows.filter((r) => r.ordinal < cursor),
    slice,
    tail: after.slice(0, context),
    end: slice.length ? slice[slice.length - 1].ordinal + 1 : cursor,
    done: after.length === 0
  }
}

// The title of the chapter running into a window that starts at `before` — the
// latest mark stored ahead of it. Best-effort prompt context: a failed read is
// just "unknown", never a failed lesson.
async function chapterInProgress(
  admin: SupabaseClient,
  lessonId: number,
  before: number
): Promise<string | null> {
  if (before <= 0) return null
  const { data, error } = await admin
    .from('lesson_sentences')
    .select('chapter_title')
    .eq('lesson_id', lessonId)
    .lt('ordinal', before)
    .not('chapter_title', 'is', null)
    .order('ordinal', { ascending: false })
    .limit(1)

  if (error) return null
  return (data?.[0] as { chapter_title?: string } | undefined)?.chapter_title ?? null
}

// Phase 1 — Whisper, ONE chunk per invocation. Transcribes the chunk at
// `chunk_cursor`, shifts its local timestamps by the chunk's offset, splices its
// words onto the ones already stored at the seam (rewriting the stored sentence
// the seam falls in, at its existing ordinal), and either advances the cursor
// (more chunks left, re-firing the chain) or, on the last chunk, advances `phase`
// to chaptering and releases the transcription slices.
async function runTranscribe(admin: SupabaseClient, lesson: LessonRow): Promise<void> {
  const chunks = lesson.chunks?.length ? lesson.chunks : [{ path: lesson.audio_path, offset: 0 }]
  const cursor = lesson.chunk_cursor ?? 0
  const chunk = chunks[cursor] ?? chunks[chunks.length - 1]

  const file = await downloadAudio(admin, chunk.path)
  const result = await transcribeAudioFile(file, lesson.script)

  const offset = chunk.offset ?? 0
  const incoming = {
    segments: result.segments.map((s) => ({
      start: s.start + offset,
      end: s.end + offset,
      text: s.text
    })),
    words: result.words.map((w) => ({ word: w.word, start: w.start + offset, end: w.end + offset }))
  }

  const existing = await loadSentences<StoredSentence>(
    admin,
    lesson.id,
    'start_seconds, end_seconds, text, words'
  )
  const rows = sentenceRowsForChunk(existing, incoming, offset)
  if (rows.length) {
    await upsertSentences(admin, lesson.id, rows)
    // The rows always run to the end of the transcript, so a seam rebuild that
    // merged sentences leaves stored rows past the last one: drop them.
    await trimSentencesAfter(admin, lesson.id, rows[rows.length - 1].ordinal)
  }

  const isLast = cursor >= chunks.length - 1

  // Keep the FIRST chunk's detected language — it's the most representative and
  // a later chunk could mis-detect on a short or music-only slice.
  await update(admin, lesson.id, {
    lang: lesson.lang ?? result.lang ?? null,
    // Last chunk advances the phase and resets the cursor (the enrichment phases
    // reuse it as a per-phase sentence counter); earlier chunks just advance it.
    // Exactly one field changes per write, so the trigger fires exactly once.
    ...(isLast ? { phase: 'chaptering', chunk_cursor: 0 } : { chunk_cursor: cursor + 1 })
  })

  // Only after the phase has moved on: a failed write above leaves the cursor on
  // this chunk for a retry, which still needs its slice.
  if (isLast) await releaseChunkMedia(admin, lesson.id)
}

async function trimSentencesAfter(
  admin: SupabaseClient,
  lessonId: number,
  lastOrdinal: number
): Promise<void> {
  const { error } = await admin
    .from('lesson_sentences')
    .delete()
    .eq('lesson_id', lessonId)
    .gt('ordinal', lastOrdinal)
  if (error) throw new Error(`lesson ${lessonId} sentence trim failed: ${error.message}`)
}

// Drop the transcription slices once every chunk is transcribed. Best-effort: a
// leftover slice only costs storage, so a failure is logged, never fatal.
async function releaseChunkMedia(admin: SupabaseClient, lessonId: number): Promise<void> {
  try {
    const { error } = await admin.rpc('release_lesson_chunk_media', { p_lesson_id: lessonId })
    if (error) console.error(`Lesson ${lessonId} chunk media release failed:`, error.message)
  } catch (error) {
    console.error(`Lesson ${lessonId} chunk media release failed:`, error)
  }
}

// Phase 2 — mark where chapters start, one WINDOW of sentences per invocation,
// advancing the cursor until every sentence is covered, then advance to
// paragraphing. The first window always opens a chapter at ordinal 0; each later
// window gets the running chapter's title and its lead context so the model only
// marks real new chapters inside it. Each window's write replaces the marks in
// exactly [cursor, end), so a replayed window is idempotent. Best-effort: a failed
// window writes nothing but still advances. A book that comes out as one chapter
// keeps the single mark at ordinal 0, as before.
async function runChapter(admin: SupabaseClient, lesson: LessonRow): Promise<void> {
  const cursor = lesson.chunk_cursor ?? 0
  const { lead, slice, tail, end, done } = await loadSlice<ChapterReadback>(
    admin,
    lesson.id,
    'ordinal, start_seconds, text',
    cursor,
    CHAPTER_SEG_BATCH,
    CHAPTER_CONTEXT_SEG
  )

  if (slice.length) {
    const opensBook = cursor === 0
    const starts = await detectChapters({
      sentences: slice.map((r) => ({ start: r.start_seconds, text: r.text })),
      opensBook,
      previousTitle: opensBook ? null : await chapterInProgress(admin, lesson.id, cursor),
      lead: lead.map((r) => r.text),
      tail: tail.map((r) => r.text)
    })

    if (starts) {
      const { error } = await admin.rpc('set_lesson_chapters', {
        p_lesson_id: lesson.id,
        p_chapters: chapterMarks(starts, slice),
        p_from_ordinal: cursor,
        p_to_ordinal: end
      })
      // Best-effort like the detection itself: log and move on.
      if (error) console.error(`Lesson ${lesson.id} chapter write failed:`, error.message)
    }
  }

  await update(
    admin,
    lesson.id,
    done ? { phase: 'paragraphing', chunk_cursor: 0 } : { chunk_cursor: end }
  )
}

// Phase 3 — score a SLICE of sentences' paragraph-break strengths per invocation,
// advancing the cursor until every sentence is scored, then advance to translating.
// Best-effort: a failed slice leaves those sentences unscored (break_strength stays
// null) but still advances, so the pass never fails a lesson.
async function runParagraph(admin: SupabaseClient, lesson: LessonRow): Promise<void> {
  const cursor = lesson.chunk_cursor ?? 0
  // Neighbour sentences just outside this slice come back as read-only lead/tail
  // context, so a sentence at the slice edge is scored against its surroundings.
  const { lead, slice, tail, end, done } = await loadSlice<{ ordinal: number; text: string }>(
    admin,
    lesson.id,
    'ordinal, text',
    cursor,
    PARAGRAPH_SEG_BATCH,
    PARAGRAPH_CONTEXT_SEG
  )
  const strengths = await detectBreakStrengths(
    slice.map((s) => s.text),
    lead.map((s) => s.text),
    tail.map((s) => s.text)
  )

  if (strengths) {
    // Only sentences the model gave a usable score for are written; a null entry
    // is left out so its break_strength stays null — "scored later or not at all".
    const patch = slice
      .map((s, i) => ({ ordinal: s.ordinal, strength: strengths[i] }))
      .filter((p) => p.strength !== null)
    if (patch.length)
      await admin.rpc('set_lesson_break_strengths', { p_lesson_id: lesson.id, p_strengths: patch })
  }

  await update(
    admin,
    lesson.id,
    done ? { phase: 'translating', chunk_cursor: 0 } : { chunk_cursor: end }
  )
}

// Phase 4 — translate a SLICE of sentences per invocation, advancing the cursor
// until every sentence is done, then advance to transliterating. Best-effort: a
// failed batch leaves that slice untranslated but still advances. The per-slice
// write is also the reaper heartbeat.
async function runTranslate(admin: SupabaseClient, lesson: LessonRow): Promise<void> {
  const cursor = lesson.chunk_cursor ?? 0
  // Neighbour sentences just outside this slice come back as read-only lead/tail
  // context, so a sentence at the slice edge is translated with its surroundings.
  const { lead, slice, tail, end, done } = await loadSlice<{ ordinal: number; text: string }>(
    admin,
    lesson.id,
    'ordinal, text',
    cursor,
    TRANSLATE_SEG_BATCH,
    TRANSLATE_CONTEXT_SEG
  )
  const translations = await translateSentences(
    slice.map((s) => s.text),
    TARGET_LANG,
    lead.map((s) => s.text),
    tail.map((s) => s.text)
  )

  if (translations) {
    const patch = slice.map((s, i) => ({ ordinal: s.ordinal, translation: translations[i] }))
    await admin.rpc('set_lesson_translations', { p_lesson_id: lesson.id, p_translations: patch })
  }

  await update(
    admin,
    lesson.id,
    done ? { phase: 'transliterating', chunk_cursor: 0 } : { chunk_cursor: end }
  )
}

// Phase 5 — read the words of a SLICE of sentences per invocation, advancing the
// cursor until every sentence is done, then settle the row to 'ready'. Best-effort:
// a failed batch leaves that slice unread but still advances.
async function runTransliterate(admin: SupabaseClient, lesson: LessonRow): Promise<void> {
  const cursor = lesson.chunk_cursor ?? 0
  const { slice, end, done } = await loadSlice<SentenceReadback>(
    admin,
    lesson.id,
    'ordinal, text, words',
    cursor,
    TRANSLITERATE_SEG_BATCH,
    0
  )

  const patch = await readingsForSlice(slice, lesson.lang ?? undefined)
  if (patch.length)
    await admin.rpc('set_lesson_readings', { p_lesson_id: lesson.id, p_readings: patch })

  await update(
    admin,
    lesson.id,
    done ? { status: 'ready', phase: null, error_code: null } : { chunk_cursor: end }
  )
}

async function upsertSentences(
  admin: SupabaseClient,
  lessonId: number,
  rows: SentenceRow[]
): Promise<void> {
  const { error } = await admin.rpc('upsert_lesson_sentences', {
    p_lesson_id: lessonId,
    p_sentences: rows
  })
  if (error) throw new Error(`lesson ${lessonId} sentence upsert failed: ${error.message}`)
}

// Every write stamps updated_at — that's the heartbeat the reaper reads to tell
// a live phase-in-progress from a dead one. Unlike the old worker, a failed
// write THROWS (caught by processLessonPhase → settleFailed) rather than being
// silently swallowed, so a row never advances on a write that didn't land.
// Trap: the reaper strands healthy slow jobs
async function update(
  admin: SupabaseClient,
  id: number,
  patch: Record<string, unknown>
): Promise<void> {
  const { error } = await admin
    .from('lessons')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) throw new Error(`lesson ${id} update failed: ${error.message}`)
}

// Best-effort terminal write. If even this fails there's nothing more to do —
// the row stays 'processing' and the reaper settles it later. Phase and
// chunk_cursor are left as-is so retry can resume from where the phase died.
async function settleFailed(admin: SupabaseClient, id: number, code: string): Promise<void> {
  const { error } = await admin
    .from('lessons')
    .update({
      status: 'failed',
      error_code: code,
      updated_at: new Date().toISOString()
    })
    .eq('id', id)

  if (error) console.error(`Lesson ${id} settle-failed write failed:`, error.message)
}

async function downloadAudio(admin: SupabaseClient, path: string): Promise<File> {
  const { data, error } = await admin.storage.from(BUCKET).download(path)
  if (error || !data) throw new TranscribeError('audio_unavailable')

  // Whisper detects format from the filename extension, so preserve the stored
  // object's name (e.g. `<uid>.m4a`) rather than a generic blob name.
  const name = path.split('/').pop() ?? 'audio'
  return new File([data], name, { type: data.type })
}

// Map the window-relative chapter starts the model chose straight to the ordinal
// of the window sentence each opens on (detectChapters already range-checks the
// indices, so every start lands on a row).
function chapterMarks(
  starts: ChapterStart[],
  window: { ordinal: number }[]
): { ordinal: number; title: string }[] {
  return starts.flatMap(({ index, title }) =>
    window[index] ? [{ ordinal: window[index].ordinal, title }] : []
  )
}

// Best-effort readings for a slice of sentences: group each sentence's own words
// under it so the model reads them in context, then split the flat send-order
// readings back per sentence, index-aligned to that sentence's words. A slice with
// no words (or no detected language) yields no patch, leaving those rows unread.
async function readingsForSlice(
  slice: SentenceReadback[],
  lang: string | undefined
): Promise<{ ordinal: number; readings: (string | null)[] }[]> {
  const sentences = slice
    .filter((s) => s.words.length > 0)
    .map((s) => ({ text: s.text, words: s.words.map((w) => w.word) }))
  if (!lang || sentences.length === 0) return []

  const readings = await readSentences(sentences, lang)

  let cursor = 0
  const patch: { ordinal: number; readings: (string | null)[] }[] = []
  for (const sentence of slice) {
    if (sentence.words.length === 0) continue
    const slot = readings.slice(cursor, cursor + sentence.words.length)
    cursor += sentence.words.length
    patch.push({ ordinal: sentence.ordinal, readings: slot.map((r) => r || null) })
  }

  return patch
}
