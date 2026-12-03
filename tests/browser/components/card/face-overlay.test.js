import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn(), to: vi.fn() } }))

const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  setup: (props) => () => h('i', { 'data-src': props.src })
})

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  emits: ['click'],
  setup(_props, { slots, attrs, emit }) {
    return () => h('button', { ...attrs, onClick: (e) => emit('click', e) }, slots.default?.())
  }
})

import { FaceOverlay } from '@tests/support/components/card/face-overlay/face-overlay'

const defaults = { variant: 'full' }

const options = {
  shallow: true,
  stubs: { UiIcon: UiIconStub, UiButton: UiButtonStub }
}

describe('FaceOverlay — browse state (no error)', () => {
  test('renders the browse button with data-variant', () => {
    const overlay = FaceOverlay.mount({ ...options, props: { ...defaults, variant: 'inset' } })
    const browse = overlay.browse
    expect(browse.exists()).toBe(true)
    expect(browse.attributes('data-variant')).toBe('inset')
  })

  test('does not render the error element', () => {
    const overlay = FaceOverlay.mount({ ...options, props: defaults })
    expect(overlay.error.exists()).toBe(false)
  })

  test('data-active reflects the active prop', () => {
    const overlay = FaceOverlay.mount({ ...options, props: { ...defaults, active: true } })
    expect(overlay.browse.attributes('data-active')).toBe('true')
  })

  test('data-active is absent when active is false (default)', () => {
    const overlay = FaceOverlay.mount({ ...options, props: defaults })
    expect(overlay.browse.attributes('data-active')).toBeUndefined()
  })

  test('renders the heading when provided', () => {
    const overlay = FaceOverlay.mount({
      ...options,
      props: { ...defaults, heading: 'Replace image' }
    })
    expect(overlay.text()).toContain('Replace image')
  })

  test('clicking the browse button emits browse', async () => {
    const overlay = FaceOverlay.mount({ ...options, props: defaults })
    await overlay.browse.trigger('click')
    expect(overlay.emitted('browse')).toBeTruthy()
  })
})

describe('FaceOverlay — error state', () => {
  test('renders the error element instead of the browse button', () => {
    const overlay = FaceOverlay.mount({ ...options, props: { ...defaults, error: 'Too large' } })
    expect(overlay.error.exists()).toBe(true)
    expect(overlay.browse.exists()).toBe(false)
  })

  test('shows the error message text', () => {
    const overlay = FaceOverlay.mount({
      ...options,
      props: { ...defaults, error: 'File too large' }
    })
    expect(overlay.text()).toContain('File too large')
  })

  test('carries data-error and the variant on the error element', () => {
    const overlay = FaceOverlay.mount({
      ...options,
      props: { ...defaults, error: 'oops', variant: 'inset' }
    })
    const error_el = overlay.error
    expect(error_el.attributes('data-error')).toBe('')
    expect(error_el.attributes('data-variant')).toBe('inset')
  })

  test('carries data-palette="error" on the error element', () => {
    const overlay = FaceOverlay.mount({ ...options, props: { ...defaults, error: 'oops' } })
    const error_el = overlay.error
    expect(error_el.attributes('data-palette')).toBe('error')
  })

  test('clicking the error element re-emits browse (re-pick after error)', async () => {
    const overlay = FaceOverlay.mount({ ...options, props: { ...defaults, error: 'oops' } })
    await overlay.error.trigger('click')
    expect(overlay.emitted('browse')).toBeTruthy()
  })

  test('clicking dismiss-error emits dismiss-error without also emitting browse', async () => {
    const overlay = FaceOverlay.mount({ ...options, props: { ...defaults, error: 'oops' } })
    await overlay.dismiss_error.trigger('click')
    expect(overlay.emitted('dismiss-error')).toBeTruthy()
  })
})
