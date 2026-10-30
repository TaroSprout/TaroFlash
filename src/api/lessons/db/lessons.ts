import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'

export async function fetchLessonsByCollection(collection_id: number): Promise<Lesson[]> {
  const { data, error } = await supabase
    .from('lessons')
    .select('*')
    .eq('collection_id', collection_id)
    .order('position', { ascending: true })

  if (error) {
    logger.error(error.message)
    throw error
  }

  return data as Lesson[]
}

export async function fetchLesson(id: number): Promise<Lesson> {
  const row = await fetchLessonRow(id)
  const sentences = await fetchLessonSentences(id)

  return { ...row, sentences }
}

async function fetchLessonRow(id: number): Promise<Lesson> {
  const { data, error } = await supabase.from('lessons').select('*').eq('id', id).single()

  if (error) {
    logger.error(error.message)
    throw error
  }

  return data as Lesson
}

// The API caps a response at this many rows, so a long lesson is read in pages.
const SENTENCE_PAGE_SIZE = 1000

async function fetchLessonSentences(lesson_id: number): Promise<LessonSentenceRow[]> {
  const rows: LessonSentenceRow[] = []

  for (let from = 0; ; from += SENTENCE_PAGE_SIZE) {
    const { data, error } = await supabase
      .from('lesson_sentences')
      .select('*')
      .eq('lesson_id', lesson_id)
      .order('ordinal', { ascending: true })
      .range(from, from + SENTENCE_PAGE_SIZE - 1)

    if (error) {
      logger.error(error.message)
      throw error
    }

    const page = (data ?? []) as LessonSentenceRow[]
    rows.push(...page)

    if (page.length < SENTENCE_PAGE_SIZE) return rows
  }
}

export async function deleteLesson(id: number): Promise<void> {
  // The audio file is cleaned up on its own schedule — nothing to delete here.
  const { error } = await supabase.from('lessons').delete().eq('id', id)

  if (error) {
    logger.error(error.message)
    throw error
  }
}
