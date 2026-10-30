type LessonState = Pick<Lesson, 'status' | 'phase'>

/**
 * Whether a lesson can be opened in the reader. Its sentences exist once
 * transcription is done, so it opens while the later phases (chapters,
 * paragraphs, translations, readings) still run, and stays open if one of
 * those fails; it can't while it is still transcribing.
 */
export function isLessonReadable(lesson: LessonState): boolean {
  if (lesson.status === 'ready') return true

  return !!lesson.phase && lesson.phase !== 'transcribing'
}
