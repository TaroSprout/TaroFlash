import { describe, test, expect } from 'vite-plus/test'
import { WelcomeFooter } from '@tests/support/views/welcome/sections/welcome-footer/welcome-footer'

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('WelcomeFooter', () => {
  test('renders the About heading', () => {
    const footer = WelcomeFooter.mount({ shallow: true })
    expect(footer.text()).toContain('About')
  })

  test('renders the Resources heading', () => {
    const footer = WelcomeFooter.mount({ shallow: true })
    expect(footer.text()).toContain('Resources')
  })

  test('renders the Privacy Policy link', () => {
    const footer = WelcomeFooter.mount({ shallow: true })
    const link = footer.privacy_link
    expect(link.exists()).toBe(true)
    expect(link.text()).toContain('Privacy Policy')
  })

  test('renders the Terms of Service link', () => {
    const footer = WelcomeFooter.mount({ shallow: true })
    const link = footer.terms_link
    expect(link.exists()).toBe(true)
    expect(link.text()).toContain('Terms of Service')
  })

  test('renders the footer description text', () => {
    const footer = WelcomeFooter.mount({ shallow: true })
    expect(footer.text()).toContain('TaroFlash')
  })

  test('stamps the constant data-station="panel"', () => {
    const footer = WelcomeFooter.mount({ shallow: true })
    expect(footer.attr('data-station')).toBe('panel')
  })
})
