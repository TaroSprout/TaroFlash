import '@/styles/main.css'
import { describe, test, expect } from 'vite-plus/test'
import { computed } from 'vue'
import { PageSkeleton } from '@tests/support/views/reader/sections/page-skeleton/page-skeleton'
import { readerLayoutKey } from '@/views/reader/composables/reader-layout'
import { readerLayout } from '@/utils/reader/layout'

// md, medium: 30px type on a 75px line.
const layout = computed(() =>
  readerLayout({ width: 800, height: 800, screen: 'md', text_size: 'medium' })
)

function mountPage(height) {
  return PageSkeleton.mount({
    props: { height },
    global: { provide: { [readerLayoutKey]: layout } }
  })
}

describe('PageSkeleton', () => {
  test("sets its rows in the reader's type", () => {
    const wrapper = mountPage(300)

    expect(wrapper.classes()).toContain('text-4xl')
  })

  test('fills its height with whole rows only', () => {
    // 4 lines of 75px fill 300px exactly; a fifth would overflow.
    expect(mountPage(300).rows).toHaveLength(4)
    expect(mountPage(299).rows).toHaveLength(3)
  })

  test("leaves a half line between paragraphs, as the reader's paragraphs do", () => {
    // A 4-row paragraph (300px), its half-line gap (37.5px), then one more row (75px).
    const wrapper = mountPage(412.5)

    const paragraphs = wrapper.paragraphs
    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[1].classes()).toContain('mt-[0.5lh]')
    expect(paragraphs[1].rows).toHaveLength(1)
  })

  test("ends a paragraph short, its other rows running the column's width", () => {
    const rows = mountPage(300).rows

    expect(rows.slice(0, 3).map((row) => row.element.style.width)).toEqual(['100%', '100%', '100%'])
    expect(rows[3].element.style.width).toBe('62%')
  })

  test('draws nothing in a height too short for a row', () => {
    expect(mountPage(10).rows).toHaveLength(0)
  })
})
