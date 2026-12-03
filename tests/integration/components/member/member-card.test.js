import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'
import { MemberCard } from '@tests/support/components/member/member-card/member-card.js'
import { MEMBER_CARD_COVER_DEFAULTS } from '@/utils/member/defaults'
import { motionStoreStub } from '@tests/fixtures/motion'
import { echoT } from '@tests/helpers/echo-t'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const { mockLoadAvatarUrl } = vi.hoisted(() => ({ mockLoadAvatarUrl: vi.fn() }))

vi.mock('gsap', () => {
  const fakeTween = () => ({
    then: (cb) => Promise.resolve().then(() => cb?.()),
    eventCallback: () => {},
    timeScale: () => {}
  })
  return {
    gsap: {
      to: vi.fn((_el, opts) => {
        opts?.onComplete?.()
        return fakeTween()
      }),
      fromTo: vi.fn((_el, _from, to) => {
        to?.onComplete?.()
        return fakeTween()
      }),
      context: () => ({ add: (build) => build(), revert: () => {} }),
      globalTimeline: { timeScale: () => 1 }
    }
  }
})

vi.mock('@/components/member/avatars', () => ({
  loadAvatarUrl: mockLoadAvatarUrl
}))

vi.mock('@/assets/avatars/frog.svg?url', () => ({
  default: '/mock/frog.svg'
}))

const AvatarImageStub = defineComponent({
  name: 'AvatarImage',
  props: { avatar: { type: String, default: undefined } },
  setup(props) {
    return () => h('div', { 'data-testid': 'avatar-image-stub', 'data-avatar': props.avatar ?? '' })
  }
})

function mountCard(props = {}) {
  return MemberCard.mount({
    props: { createdAt: '2024-04-15T00:00:00Z', cardTitle: 'Apprentice', ...props },
    shallow: true,
    global: { stubs: { AvatarImage: AvatarImageStub }, mocks: { $t: echoT } }
  })
}

describe('MemberCard', () => {
  beforeEach(() => {
    mockLoadAvatarUrl.mockReset()
  })

  test('renders the card root', () => {
    const wrapper = mountCard()
    expect(wrapper.root.exists()).toBe(true)
  })

  test('stamps the constant data-station="panel"', () => {
    const wrapper = mountCard()
    expect(wrapper.root.attributes('data-station')).toBe('panel')
  })

  test('applies cover-derived data-palette on the body', () => {
    const wrapper = mountCard({
      cover: { palette: 'red', pattern: 'wave' }
    })
    const body = wrapper.body
    expect(body.attributes('data-palette')).toBe('red')
    expect(body.classes()).toContain('pattern-mask')
  })

  test('falls back to MEMBER_CARD_COVER_DEFAULTS when cover omitted', () => {
    const wrapper = mountCard()
    const body = wrapper.body
    expect(body.attributes('data-palette')).toBe(MEMBER_CARD_COVER_DEFAULTS.palette)
    expect(body.classes()).toContain('pattern-mask')
  })

  test('renders displayName in the header', () => {
    const wrapper = mountCard({ displayName: 'Nina' })
    expect(wrapper.header.text()).toContain('Nina')
  })

  test('shows the name-placeholder fallback when displayName is omitted', () => {
    const wrapper = mountCard()
    expect(wrapper.name.text()).toBe('Member Name')
  })

  test('shows the name-placeholder fallback when displayName is an empty string', () => {
    const wrapper = mountCard({ displayName: '' })
    expect(wrapper.name.text()).toBe('Member Name')
  })

  test('renders displayName as-is when provided, not the fallback', () => {
    const wrapper = mountCard({ displayName: 'Nina' })
    expect(wrapper.name.text()).toBe('Nina')
  })

  test('renders cardComment when provided', () => {
    const wrapper = mountCard({ cardComment: 'Hello there' })
    expect(wrapper.comment.text()).toContain('Hello there')
  })

  test('falls back to description-fallback when cardComment omitted', () => {
    const wrapper = mountCard()
    expect(wrapper.comment.text().length).toBeGreaterThan(0)
  })

  test('renders the formatted registration date in the registration row', () => {
    const wrapper = mountCard({ createdAt: '2024-04-15T00:00:00Z' })
    const row = wrapper.registration.text()
    expect(row).toMatch(/\d{4}|\d{1,2}/)
  })

  test('body never carries a border style — memberCoverBindings enforces border:false', () => {
    const wrapper = mountCard({ cover: { palette: 'red', pattern: 'saw' } })
    const style = wrapper.body.attributes('style') ?? ''
    expect(style).not.toContain('border:')
  })

  test('still applies cover-derived bindings via memberCoverBindings after extraction refactor', () => {
    const wrapper = mountCard({
      cover: { palette: 'teal', pattern: 'aztec' }
    })
    const body = wrapper.body
    expect(body.attributes('data-palette')).toBe('teal')
    expect(body.classes()).toContain('pattern-mask')
  })

  test('forwards cover.avatar to avatar-image', () => {
    const wrapper = mountCard({ cover: { palette: 'teal', pattern: 'aztec', avatar: 'panda' } })
    expect(wrapper.avatar_image_stub.attributes('data-avatar')).toBe('panda')
  })

  // Mounts the real avatar-image so the placeholder/frog split lands through
  // this surface, not just the component's own tests.
  test('shows the shimmer placeholder rather than the frog while the cover avatar is unresolved', async () => {
    mockLoadAvatarUrl.mockReturnValue(new Promise(() => {}))
    const wrapper = MemberCard.mount({
      shallow: true,
      props: {
        createdAt: '2024-04-15T00:00:00Z',
        cardTitle: 'Apprentice',
        cover: { palette: 'teal', pattern: 'aztec', avatar: 'panda' }
      },
      global: {
        stubs: { AvatarImage: false },
        mocks: { $t: echoT }
      }
    })
    await nextTick()

    expect(wrapper.avatar_image.exists()).toBe(true)
    expect(wrapper.avatar.placeholder.exists()).toBe(true)
    expect(wrapper.avatar.image.exists()).toBe(false)
  })

  // ── name truncation title ──────────────────────────────────────────────────

  describe('name truncation title', () => {
    test('exposes the full displayName via the title attribute', () => {
      const wrapper = mountCard({ displayName: 'An Extremely Long Member Display Name' })
      expect(wrapper.name.attributes('title')).toBe('An Extremely Long Member Display Name')
    })

    test('omits the title attribute when displayName is absent', () => {
      const wrapper = mountCard()
      expect(wrapper.name.attributes('title')).toBeUndefined()
    })
  })

  // ── editable / edit-avatar ────────────────────────────────────

  describe('editable', () => {
    test('the avatar-edit button is absent when editable is unset', () => {
      const wrapper = mountCard()
      expect(wrapper.avatar_edit.exists()).toBe(false)
    })

    test('the avatar-edit button is absent when editable is explicitly false', () => {
      const wrapper = mountCard({ editable: false })
      expect(wrapper.avatar_edit.exists()).toBe(false)
    })

    test('the avatar-edit button renders when editable is true', () => {
      const wrapper = mountCard({ editable: true })
      expect(wrapper.avatar_edit.exists()).toBe(true)
    })

    test('pressing the avatar-edit button emits edit-avatar', async () => {
      const wrapper = MemberCard.mount({
        props: { createdAt: '2024-04-15T00:00:00Z', cardTitle: 'Apprentice', editable: true },
        global: { stubs: { AvatarImage: AvatarImageStub } }
      })

      await wrapper.avatar_edit.trigger('click')

      expect(wrapper.emitted('edit-avatar')).toHaveLength(1)
    })
  })
})
