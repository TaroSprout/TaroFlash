import { describe, test, expect, vi } from 'vite-plus/test'
import { motionStoreStub } from '@tests/fixtures/motion'
import { windowLayoutKey } from '@/components/layout-kit/paged-window/layout'
import { DirectoryPage } from '@tests/support/components/layout-kit/paged-window/directory-page/directory-page'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))
vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const groups = [
  {
    key: 'appearance',
    heading: 'Appearance',
    entries: [
      { value: 'design', label: 'Design', icon: 'paint-brush' },
      { value: 'danger-zone', label: 'Danger Zone', icon: 'delete', danger: true }
    ]
  },
  {
    key: 'review',
    heading: 'Review',
    entries: [{ value: 'review-pacing', label: 'Review Pacing' }]
  }
]

function mountPage(props = {}, options = {}) {
  return DirectoryPage.mount({
    props: { groups, ...props },
    ...options
  })
}

describe('DirectoryPage', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the directory-page root', () => {
    const page = mountPage()
    expect(page.root.exists()).toBe(true)
  })

  test('renders one nav-group section per group, keyed by group.key', () => {
    const page = mountPage()
    expect(page.nav_group('appearance').exists()).toBe(true)
    expect(page.nav_group('review').exists()).toBe(true)
  })

  test('renders each group heading', () => {
    const page = mountPage()
    expect(page.text()).toContain('Appearance')
    expect(page.text()).toContain('Review')
  })

  test('renders every entry across all groups as an options-panel card', () => {
    const page = mountPage()
    const cards = page.cards
    expect(cards).toHaveLength(3)
    expect(cards.map((c) => c.attributes('data-value'))).toEqual([
      'design',
      'danger-zone',
      'review-pacing'
    ])
  })

  // ── navigate emit ──────────────────────────────────────────────────────────

  test('clicking an entry emits navigate with its value', async () => {
    const page = mountPage()
    await page.card('design').trigger('click')
    expect(page.emitted('navigate')).toEqual([['design']])
  })

  test('clicking a danger entry still emits navigate like any other entry', async () => {
    const page = mountPage()
    await page.card('danger-zone').trigger('click')
    expect(page.emitted('navigate')).toEqual([['danger-zone']])
  })

  // ── entry fallback ────────────────────────────────────────────

  test('an entry value with no matching page in the registry renders its raw value as label', () => {
    const page = mountPage({
      groups: [
        {
          key: 'orphan',
          heading: 'Orphan',
          entries: [{ value: 'ghost-page', label: 'ghost-page' }]
        }
      ]
    })
    const card = page.card('ghost-page')
    expect(card.text()).toContain('ghost-page')
  })

  // ── footer slot ────────────────────────────────────────────────────────────

  test('renders footer slot content when provided', () => {
    const page = mountPage(
      {},
      {
        slots: { footer: '<div data-testid="footer-content">Save</div>' }
      }
    )
    expect(SlotProbe.in(page, 'footer-content').root.exists()).toBe(true)
  })

  test('omits footer slot content when not provided', () => {
    const page = mountPage()
    expect(SlotProbe.in(page, 'footer-content').root.exists()).toBe(false)
  })

  // ── padding class keyed off injected layout_mode ──────────────────────────

  test('applies the phone padding class when injected layout_mode is "phone"', () => {
    const page = DirectoryPage.mount({
      props: { groups },
      global: { provide: { [windowLayoutKey]: { value: 'phone' } } }
    })
    const classes = page.root.classes()
    expect(classes).toContain('px-(--window-px)')
    expect(classes).toContain('pb-(--window-px)')
  })

  test('omits the phone padding class when injected layout_mode is not "phone"', () => {
    const page = DirectoryPage.mount({
      props: { groups },
      global: { provide: { [windowLayoutKey]: { value: 'desktop' } } }
    })
    const classes = page.root.classes()
    expect(classes).not.toContain('px-(--window-px)')
  })

  test('does not throw when no layout_mode is injected (standalone render)', () => {
    expect(() => mountPage()).not.toThrow()
  })
})
