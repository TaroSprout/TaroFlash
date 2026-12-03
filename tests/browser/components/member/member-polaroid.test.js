import '@/styles/main.css'
import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'
import { MemberPolaroid } from '@tests/support/components/member/member-polaroid/member-polaroid.js'

const { mockLoadAvatarUrl } = vi.hoisted(() => ({ mockLoadAvatarUrl: vi.fn() }))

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

function mountPolaroid(props = {}) {
  return MemberPolaroid.mount({
    props,
    shallow: true,
    global: { stubs: { AvatarImage: AvatarImageStub } }
  })
}

describe('MemberPolaroid', () => {
  beforeEach(() => {
    mockLoadAvatarUrl.mockReset()
  })

  test('renders the polaroid frame and photo placeholder', () => {
    const wrapper = mountPolaroid()
    expect(wrapper.root.exists()).toBe(true)
    expect(wrapper.frame.exists()).toBe(true)
    expect(wrapper.photo.exists()).toBe(true)
  })

  test('passes the avatar prop through to the avatar image', () => {
    const wrapper = mountPolaroid({ avatar: 'panda' })
    expect(wrapper.avatar_image_stub.attributes('data-avatar')).toBe('panda')
  })

  // Mounts the real avatar-image so the placeholder/frog split lands through
  // this surface, not just the component's own tests.
  test('shows the shimmer placeholder rather than the frog while the avatar is unresolved', async () => {
    mockLoadAvatarUrl.mockReturnValue(new Promise(() => {}))
    const wrapper = MemberPolaroid.mount({
      shallow: true,
      props: { avatar: 'panda' },
      global: { stubs: { AvatarImage: false } }
    })
    await nextTick()

    expect(wrapper.avatar_image.exists()).toBe(true)
    expect(wrapper.avatar.placeholder.exists()).toBe(true)
    expect(wrapper.avatar.img.exists()).toBe(false)
  })

  test('the frame stamps the constant data-station="float"', () => {
    const wrapper = mountPolaroid()
    expect(wrapper.frame.attributes('data-station')).toBe('float')
  })

  // ── size prop ────────────────────────────────────────────────

  test('defaults to size "base" and reflects it on the root data-size attribute', () => {
    const wrapper = mountPolaroid()
    expect(wrapper.root.attributes('data-size')).toBe('base')
  })

  test('size="sm" reflects on the root data-size attribute', () => {
    const wrapper = mountPolaroid({ size: 'sm' })
    expect(wrapper.root.attributes('data-size')).toBe('sm')
  })

  // ── root positioning ─────────────────────────────────────────
  // `relative` lives on the inner positioner so the paperclip sibling's `absolute`
  // positions against it; the root itself carries no position utility of its own,
  // so a caller's own `absolute`/`top-*`/`left-*` lands unopposed.

  test('the root positions statically, leaving placement to the caller', () => {
    const wrapper = MemberPolaroid.mount({
      attachTo: document.body,
      global: { stubs: { AvatarImage: AvatarImageStub } }
    })
    const root = wrapper.root.element
    expect(getComputedStyle(root).position).toBe('static')
    wrapper.unmount()
  })

  test('a caller-supplied positioning class takes effect on the root', () => {
    const host = document.createElement('div')
    host.style.position = 'relative'
    document.body.appendChild(host)

    const wrapper = MemberPolaroid.mount({
      attachTo: host,
      attrs: { class: 'absolute top-1 -left-1' },
      global: { stubs: { AvatarImage: AvatarImageStub } }
    })
    const root = wrapper.root.element
    const style = getComputedStyle(root)

    expect(style.position).toBe('absolute')
    expect(Number.parseFloat(style.top)).toBeGreaterThan(0)

    wrapper.unmount()
    host.remove()
  })

  // ── photo slot ─────────────────────────────────────────────────
  // A skeleton borrows this frame's real geometry via the slot instead of
  // hand-rolling a copy of it — the slot content must render inside the same
  // photo container the real avatar occupies, at that container's own size.

  test('falls back to avatar-image when no photo slot content is given', () => {
    const wrapper = MemberPolaroid.mount({ global: { stubs: { AvatarImage: AvatarImageStub } } })
    expect(wrapper.photo_section.avatar_image_stub.exists()).toBe(true)
  })

  test('renders photo slot content inside the real photo container instead of the fallback avatar', () => {
    const wrapper = MemberPolaroid.mount({
      global: { stubs: { AvatarImage: AvatarImageStub } },
      slots: { photo: '<div data-testid="custom-photo"></div>' }
    })
    const photo_container = wrapper.photo_section
    expect(photo_container.custom_photo.exists()).toBe(true)
    expect(photo_container.avatar_image_stub.exists()).toBe(false)
  })

  test('the photo slot content is sized by the real photo container, not by itself', () => {
    const wrapper = MemberPolaroid.mount({
      attachTo: document.body,
      global: { stubs: { AvatarImage: AvatarImageStub } },
      slots: { photo: '<div data-testid="custom-photo" class="h-full w-full"></div>' }
    })
    const photo_container = wrapper.photo.element
    const custom_photo = wrapper.custom_photo.element

    const container_rect = photo_container.getBoundingClientRect()
    const photo_rect = custom_photo.getBoundingClientRect()

    expect(photo_rect.width).toBe(container_rect.width)
    expect(photo_rect.height).toBe(container_rect.height)

    wrapper.unmount()
  })

  // ── photo slot ────────────────────────────────────────────────
  // The photo is a defaulted slot so a skeleton can borrow the frame's real
  // geometry — every existing caller that never fills it still needs its
  // avatar-image fallback, and a caller that does fill it needs the fallback gone.

  test('with no photo slot content, renders the avatar image inside the photo container', () => {
    const wrapper = mountPolaroid({ avatar: 'panda' })
    const photo = wrapper.photo_section
    expect(photo.avatar_image_stub.exists()).toBe(true)
  })

  test('photo slot content overrides the default avatar image', () => {
    const wrapper = MemberPolaroid.mount({
      slots: { photo: '<div data-testid="custom-photo">shimmer</div>' },
      global: { stubs: { AvatarImage: AvatarImageStub } }
    })
    const photo = wrapper.photo_section
    expect(photo.custom_photo.exists()).toBe(true)
    expect(photo.avatar_image_stub.exists()).toBe(false)
  })

  // ── paperclip is an unrotated sibling of the frame ───────────
  // The clip used to sit nested inside the rotated frame and inherit its -12°;
  // now it's a sibling with the combined angle baked into its own class, so the
  // frame can swing on hover without dragging the clip along.

  test('the clip is a sibling of the frame, not nested inside it', () => {
    const wrapper = mountPolaroid()
    const frame = wrapper.frame_section
    expect(frame.clip.exists()).toBe(false)
    expect(wrapper.clip.exists()).toBe(true)
  })

  test.each([
    ['base', { frame: 'w-30 p-2 pb-6', clip: '-top-3 left-12 size-10', origin: '57% 6%' }],
    ['sm', { frame: 'w-24 p-1.5 pb-5', clip: '-top-3 left-11 size-9', origin: '65% 5%' }]
  ])(
    'size=%s reproduces the old geometry algebraically on the frame and the clip',
    (size, expected) => {
      const wrapper = mountPolaroid({ size })
      const frame = wrapper.frame
      const clip = wrapper.clip

      expect(frame.classes()).toContain('-rotate-12')
      for (const cls of expected.frame.split(' ')) expect(frame.classes()).toContain(cls)
      expect(frame.attributes('style')).toContain(`transform-origin: ${expected.origin}`)

      expect(clip.classes()).toContain('rotate-188')
      for (const cls of expected.clip.split(' ')) expect(clip.classes()).toContain(cls)
    }
  )

  // ── interactive prop ─────────────────────────────────────────
  // `interactive` gates the hover swing; decorative call sites leave it off.

  test('interactive defaults to false — no transition, no group-hover swing class', () => {
    const wrapper = mountPolaroid()
    const frame = wrapper.frame
    expect(frame.classes()).not.toContain('group-hover:-rotate-8')
    expect(frame.classes()).not.toContain('transition-transform')
  })

  test('interactive=true adds the group-hover swing class and its transition', () => {
    const wrapper = mountPolaroid({ interactive: true })
    const frame = wrapper.frame
    expect(frame.classes()).toContain('group-hover:-rotate-8')
    expect(frame.classes()).toContain('transition-transform')
    expect(frame.classes()).toContain('duration-150')
  })
})
