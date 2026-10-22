import { describe, test, expect } from 'vite-plus/test'
import { isLessonReadable } from '@/utils/lesson/status'

describe('isLessonReadable', () => {
  test('a ready lesson is readable', () => {
    expect(isLessonReadable({ status: 'ready', phase: null })).toBe(true)
  })

  test('a lesson still transcribing is not', () => {
    expect(isLessonReadable({ status: 'processing', phase: 'transcribing' })).toBe(false)
  })

  test('a processing lesson with no phase yet is not', () => {
    expect(isLessonReadable({ status: 'processing', phase: null })).toBe(false)
    expect(isLessonReadable({ status: 'processing' })).toBe(false)
  })

  test.each(['chaptering', 'paragraphing', 'translating', 'transliterating'])(
    'a lesson processing past transcription (%s) is readable',
    (phase) => {
      expect(isLessonReadable({ status: 'processing', phase })).toBe(true)
    }
  )

  test('a lesson that failed after transcription is readable', () => {
    expect(isLessonReadable({ status: 'failed', phase: 'translating' })).toBe(true)
  })

  test('a lesson that failed while transcribing, or with no phase, is not', () => {
    expect(isLessonReadable({ status: 'failed', phase: 'transcribing' })).toBe(false)
    expect(isLessonReadable({ status: 'failed', phase: null })).toBe(false)
  })
})
