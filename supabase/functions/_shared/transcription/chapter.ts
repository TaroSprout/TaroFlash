// Chapter detection for the audio reader, one WINDOW of the transcript at a time.
// Given a window of consecutive sentences, asks Claude where new chapters start
// inside it — spotting spoken chapter cues ("Chapter One", a title read aloud)
// and, failing those, clear topic/scene shifts. The worker walks the whole book
// window by window (so a long book never overflows one call), handing each window
// the title of the chapter it opens inside and a few sentences of lead/tail
// context, so the model continues that chapter rather than re-opening it at the
// window edge. Best-effort: returns null on any failure so the lesson still
// completes (just without chapters in that window), like the other enrichers.

import { requestStructured } from './anthropic.ts'

// Chaptering is a reasoning task — decide where the story turns — so it runs on
// Sonnet, not the Haiku the per-batch enrichers use.
const MODEL = 'claude-sonnet-4-6'

// The model returns the window index each new chapter starts on (chosen from the
// indices we hand it). The schema can't pin indices to the valid range, so we
// validate every one below.
const RESULT_SCHEMA = {
  type: 'object',
  properties: {
    chapters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          start_index: { type: 'integer' }
        },
        required: ['title', 'start_index'],
        additionalProperties: false
      }
    }
  },
  required: ['chapters'],
  additionalProperties: false
}

const SYSTEM_PROMPT =
  'You split an audiobook transcript into chapters, one window of it at a time. ' +
  'You are given numbered TARGET segments, possibly with unnumbered CONTEXT ' +
  'segments before and after them (context only — never return their positions). ' +
  'Decide where a NEW chapter begins inside the TARGET segments — prefer explicit ' +
  'spoken markers (e.g. "Chapter One", a heading read aloud) and otherwise clear ' +
  'topic or scene shifts. Return the new chapters in order, each with a short ' +
  "human-readable title in the transcript's own language and the index of the " +
  'TARGET segment it starts on. Indices must strictly increase and every index must ' +
  'be one of the given TARGET numbers.'

// Opening the book: segment 0 is always the start of the first chapter.
const OPENING_RULE =
  'This window opens the book: the first chapter must start at index 0. If the ' +
  'window is one continuous piece with no real chapter breaks, return exactly one ' +
  'chapter starting at index 0.'

// Mid-book: the window opens inside a running chapter, so index 0 is only a new
// chapter if a real break lands there, and "no new chapters" is a valid answer.
const continuingRule = (previousTitle: string | null) =>
  'This window continues the book mid-chapter' +
  (previousTitle ? ` — the chapter in progress is titled "${previousTitle}"` : '') +
  '. Do NOT start a chapter just because the window begins; only mark a real new ' +
  'chapter. If no new chapter starts inside these TARGET segments, return an ' +
  'empty list.'

/** A chapter that opens inside the window: the WINDOW-relative index of the
 * sentence it starts on, and its title. */
export type ChapterStart = { index: number; title: string }

export type ChapterWindow = {
  /** The window's sentences, in order — the only ones the model may mark. */
  sentences: { start: number; text: string }[]
  /** True for the window that opens the book (always opens a chapter at 0). */
  opensBook: boolean
  /** Title of the chapter the window opens inside, when known (mid-book only). */
  previousTitle?: string | null
  /** Read-only neighbour sentences just before / after the window. */
  lead?: string[]
  tail?: string[]
}

type RawChapter = { title?: unknown; start_index?: unknown }

/** Detect where chapters start inside one window. Returns the starts in order
 * (empty when a mid-book window opens no new chapter), or null on any failure. */
export async function detectChapters({
  sentences,
  opensBook,
  previousTitle = null,
  lead = [],
  tail = []
}: ChapterWindow): Promise<ChapterStart[] | null> {
  if (sentences.length === 0) return null

  const numbered = sentences.map((s, i) => `${i}\t[${formatClock(s.start)}] ${s.text}`).join('\n')
  const prompt =
    contextBlock('CONTEXT before (already chaptered)', lead) +
    `TARGET segments (${sentences.length}), one per line as "index<TAB>[mm:ss] text":\n` +
    numbered +
    (tail.length ? `\n\nCONTEXT after (next window):\n${tail.join('\n')}` : '')

  const raw = await requestStructured({
    model: MODEL,
    system: `${SYSTEM_PROMPT} ${opensBook ? OPENING_RULE : continuingRule(previousTitle)}`,
    prompt,
    schema: RESULT_SCHEMA
  })
  if (raw === null) return null

  let chapters: unknown
  try {
    chapters = (JSON.parse(raw) as { chapters?: unknown }).chapters
  } catch {
    console.error('Unparseable chapter response', raw)
    return null
  }
  if (!Array.isArray(chapters)) return null

  // Keep each model-chosen index that's in range and strictly after the previous
  // one, with a non-empty title.
  const result: ChapterStart[] = []
  for (const c of chapters as RawChapter[]) {
    const index = Math.trunc(Number(c?.start_index))
    const last = result.at(-1)?.index ?? -1
    if (!Number.isFinite(index) || index <= last || index < 0 || index >= sentences.length) continue
    const title = typeof c?.title === 'string' ? c.title.trim() : ''
    if (!title) continue
    result.push({ index, title })
  }

  if (opensBook) {
    if (result.length === 0) return null
    // The first chapter always covers from the very start, whatever index the
    // model picked, so the reader's first chapter opens on the first sentence.
    result[0] = { ...result[0], index: 0 }
    return result
  }

  // Mid-book guard: a "chapter" at the window's first sentence carrying the
  // running chapter's own title is the model re-opening it at the edge, not a
  // real break — drop it.
  if (result[0]?.index === 0 && sameTitle(result[0].title, previousTitle)) result.shift()
  return result
}

function sameTitle(a: string, b: string | null): boolean {
  return b !== null && a.trim().toLowerCase() === b.trim().toLowerCase()
}

/** A labelled lead-context block, or '' for the book's first window, so the
 * model never sees a dangling header. */
function contextBlock(label: string, lines: string[]): string {
  if (lines.length === 0) return ''
  return `${label}:\n${lines.join('\n')}\n\n`
}

function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}
