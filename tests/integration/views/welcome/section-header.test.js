import { describe, test, expect } from 'vite-plus/test'
import { SectionHeader } from '@tests/support/views/welcome/sections/section-header/section-header'

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SectionHeader', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the header container', () => {
    const header = SectionHeader.mount({ shallow: true, props: { heading: 'Heading' } })
    expect(header.exists).toBe(true)
  })

  test('renders heading text', () => {
    const header = SectionHeader.mount({ shallow: true, props: { heading: 'Big Title Here' } })
    expect(header.heading.text()).toBe('Big Title Here')
  })

  test('renders the decorative rule', () => {
    const header = SectionHeader.mount({ shallow: true, props: { heading: 'H' } })
    expect(header.rule.exists()).toBe(true)
  })

  // ── Subtitle conditional rendering ────────────────────────────────────────

  test('renders subtitle when subtitle prop is provided', () => {
    const header = SectionHeader.mount({
      shallow: true,
      props: { heading: 'H', subtitle: 'Some subtitle text' }
    })
    const subtitle = header.subtitle
    expect(subtitle.exists()).toBe(true)
    expect(subtitle.text()).toBe('Some subtitle text')
  })

  test('does not render subtitle when subtitle prop is absent', () => {
    const header = SectionHeader.mount({ shallow: true, props: { heading: 'H' } })
    expect(header.subtitle.exists()).toBe(false)
  })

  test('does not render subtitle when subtitle is empty string', () => {
    const header = SectionHeader.mount({ shallow: true, props: { heading: 'H', subtitle: '' } })
    expect(header.subtitle.exists()).toBe(false)
  })
})
