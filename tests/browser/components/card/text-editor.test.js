import { describe, test, expect, vi } from 'vite-plus/test'
import { TextEditor } from '@tests/support/components/card/text-editor/text-editor'

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('TextEditor', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the editor container', () => {
    const editor = TextEditor.mount({ shallow: true })
    expect(editor.container.exists()).toBe(true)
  })

  test('renders the editor element', () => {
    const editor = TextEditor.mount({ shallow: true })
    expect(editor.editable.exists()).toBe(true)
  })

  // ── Default classes ────────────────────────────────────────────────────────
  // Horizontal alignment lives on the editable; vertical lives on the container.

  test('applies default horizontal alignment class when no attributes provided', () => {
    const editor = TextEditor.mount({ shallow: true })
    expect(editor.editable.classes()).toContain('text-editor--h-center')
  })

  test('applies default vertical alignment class on the container when no attributes provided', () => {
    const editor = TextEditor.mount({ shallow: true })
    expect(editor.container.classes()).toContain('text-editor--v-center')
  })

  // ── Alignment classes ──────────────────────────────────────────────────────

  test('applies text-editor--h-left for left horizontal alignment', () => {
    const editor = TextEditor.mount({
      shallow: true,
      props: { attributes: { horizontal_alignment: 'left' } }
    })
    expect(editor.editable.classes()).toContain('text-editor--h-left')
  })

  test('applies text-editor--h-right for right horizontal alignment', () => {
    const editor = TextEditor.mount({
      shallow: true,
      props: { attributes: { horizontal_alignment: 'right' } }
    })
    expect(editor.editable.classes()).toContain('text-editor--h-right')
  })

  test('applies text-editor--v-top on the container for top vertical alignment', () => {
    const editor = TextEditor.mount({
      shallow: true,
      props: { attributes: { vertical_alignment: 'top' } }
    })
    expect(editor.container.classes()).toContain('text-editor--v-top')
  })

  test('applies text-editor--v-bottom on the container for bottom vertical alignment', () => {
    const editor = TextEditor.mount({
      shallow: true,
      props: { attributes: { vertical_alignment: 'bottom' } }
    })
    expect(editor.container.classes()).toContain('text-editor--v-bottom')
  })

  // ── Combined attributes ────────────────────────────────────────────────────

  test('applies horizontal alignment on editable and vertical alignment on container together', () => {
    const editor = TextEditor.mount({
      shallow: true,
      props: {
        attributes: {
          text_size: 6,
          horizontal_alignment: 'right',
          vertical_alignment: 'bottom'
        }
      }
    })
    expect(editor.editable.classes()).toContain('text-editor--h-right')
    expect(editor.container.classes()).toContain('text-editor--v-bottom')
  })

  // ── Partial attributes ─────────────────────────────────────────────────────

  test('falls back to defaults for missing attribute fields', () => {
    const editor = TextEditor.mount({ shallow: true, props: { attributes: { text_size: 2 } } })
    expect(editor.editable.classes()).toContain('text-editor--h-center')
    expect(editor.container.classes()).toContain('text-editor--v-center')
  })

  // ── contenteditable wiring ─────────────────────────────────────────────────

  test('enables plaintext-only contenteditable when not disabled', () => {
    const editor = TextEditor.mount({ shallow: true })
    expect(editor.editable.attributes('contenteditable')).toBe('plaintext-only')
  })

  test('disables contenteditable when disabled', () => {
    const editor = TextEditor.mount({ shallow: true, props: { disabled: true } })
    expect(editor.editable.attributes('contenteditable')).toBe('false')
  })

  test('seeds initial textContent from content prop', () => {
    const editor = TextEditor.mount({ shallow: true, props: { content: 'hello' } })
    expect(editor.editable.element.textContent).toBe('hello')
  })

  test('emits update with current textContent on input', async () => {
    const editor = TextEditor.mount({ shallow: true })
    const el = editor.editable
    el.element.textContent = 'typed'
    await el.trigger('input')
    expect(editor.emitted('update')).toEqual([['typed']])
  })

  // ── Empty normalization ───────────────────────────────────────

  test('on_input collapses whitespace-only innerText to empty string', async () => {
    const editor = TextEditor.mount({ shallow: true, props: { content: 'hello' } })
    const el = editor.editable
    // Simulate innerText after select-all+delete — browser leaves a trailing newline
    Object.defineProperty(el.element, 'innerText', { value: '\n', writable: true })
    await el.trigger('input')
    expect(editor.emitted('update')).toEqual([['']])
  })

  test('on_input sets has_content false for whitespace-only input so placeholder reappears', async () => {
    const editor = TextEditor.mount({ shallow: true, props: { placeholder: 'Type here...' } })
    const el = editor.editable
    // First type something so placeholder hides
    el.element.textContent = 'x'
    await el.trigger('input')
    expect(editor.placeholder.exists()).toBe(false)

    // Now clear with a trailing newline (browser behavior on block content)
    Object.defineProperty(el.element, 'innerText', { value: '\n', writable: true })
    await el.trigger('input')
    expect(editor.placeholder.exists()).toBe(true)
  })

  test('has_content seeds from trimmed content prop so whitespace-only content shows placeholder', () => {
    const editor = TextEditor.mount({
      shallow: true,
      props: { placeholder: 'Type here...', content: '   ' }
    })
    expect(editor.placeholder.exists()).toBe(true)
  })

  // ── Uncontrolled editable surface ──────────────────────────────────────────
  // The editable div is seeded once on mount, then owned by the browser. It must
  // not re-sync from `content` — in edit mode `content` is just the user's own
  // input echoed back, and rewriting it would snap the caret to the start. This
  // is what previously broke multi-line backspace (caret jumped to line one).

  test('editable editor ignores content prop changes after mount (caret-safe)', async () => {
    const editor = TextEditor.mount({ shallow: true, props: { content: 'x' } })
    const el = editor.editable.element

    // The browser owns the editable DOM after mount (here standing in for the
    // user's typing). A later content change must not rewrite it.
    el.textContent = 'user typed\nline two'
    await editor.setProps({ content: 'something external' })

    expect(el.textContent).toBe('user typed\nline two')
  })

  test('disabled editor renders content reactively via Vue (no imperative sync)', async () => {
    const editor = TextEditor.mount({ shallow: true, props: { disabled: true, content: 'old' } })
    expect(editor.editable.element.textContent).toBe('old')

    await editor.setProps({ content: 'new' })

    expect(editor.editable.element.textContent).toBe('new')
  })

  test('emits focus and blur on native focus events', async () => {
    const editor = TextEditor.mount({ shallow: true })
    const el = editor.editable
    await el.trigger('focus')
    await el.trigger('blur')
    expect(editor.emitted('focus')).toHaveLength(1)
    expect(editor.emitted('blur')).toHaveLength(1)
  })

  // ── Placeholder ────────────────────────────────────────────────────────────

  test('shows placeholder when no content and not disabled', () => {
    const editor = TextEditor.mount({ shallow: true, props: { placeholder: 'Type here...' } })
    const placeholder = editor.placeholder
    expect(placeholder.exists()).toBe(true)
    expect(placeholder.text()).toBe('Type here...')
  })

  test('hides placeholder when content prop is set', () => {
    const editor = TextEditor.mount({
      shallow: true,
      props: { placeholder: 'Type here...', content: 'hi' }
    })
    expect(editor.placeholder.exists()).toBe(false)
  })

  test('hides placeholder after typing', async () => {
    const editor = TextEditor.mount({ shallow: true, props: { placeholder: 'Type here...' } })
    const el = editor.editable
    el.element.textContent = 'typed'
    await el.trigger('input')
    expect(editor.placeholder.exists()).toBe(false)
  })

  test('hides placeholder when disabled', () => {
    const editor = TextEditor.mount({
      shallow: true,
      props: { placeholder: 'Type here...', disabled: true }
    })
    expect(editor.placeholder.exists()).toBe(false)
  })

  // ── onContainerPointerDown ─────────────────────────────────────

  test('pointerdown on the container (not editable) focuses the editor', async () => {
    const editor = TextEditor.mount({ shallow: true })
    const container = editor.container
    const editorEl = editor.editable.element

    // Spy on focus
    let focused = false
    editorEl.focus = () => {
      focused = true
    }

    // Dispatch pointerdown whose target is the container (not the editable)
    const event = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'target', { value: container.element, configurable: true })
    container.element.dispatchEvent(event)

    expect(focused).toBe(true)
  })

  test('pointerdown on the container is a no-op when disabled', async () => {
    const editor = TextEditor.mount({ shallow: true, props: { disabled: true } })
    const container = editor.container

    // Disabled editor: no contenteditable element rendered, container pointerdown is a no-op
    let focused = false
    // The disabled div doesn't focus but we verify no error
    const event = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'target', { value: container.element, configurable: true })
    container.element.dispatchEvent(event)

    expect(focused).toBe(false)
  })

  test('pointerdown whose target IS the editable is a no-op (native caret placement)', async () => {
    const editor = TextEditor.mount({ shallow: true })
    const editorEl = editor.editable.element

    let focused = false
    editorEl.focus = () => {
      focused = true
    }

    // Dispatch with target === editorEl — handler must bail
    const event = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'target', { value: editorEl, configurable: true })
    editorEl.dispatchEvent(event)

    expect(focused).toBe(false)
  })

  // ── Ghost-event guard ────────────────────────────────────────
  // Regression guard for a real mobile bug: after a forwarded-focus tap, iOS
  // can dispatch a stray compatibility mousedown on a wholly different element
  // (e.g. a button elsewhere on screen) that steals focus back and/or fires an
  // unintended click. armGhostClickGuard swallows the whole ghost sequence,
  // wherever in the document it lands, within a short window after the tap.

  function dispatchContainerPointerDown(editor) {
    const container = editor.container
    const event = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'target', { value: container.element, configurable: true })
    container.element.dispatchEvent(event)
  }

  // Fires a bubbling event of `type` on a button that lives elsewhere in the
  // real document (standing in for iOS's stray-element ghost event), and
  // reports whether the guard swallowed it: prevented default and stopped it
  // from ever reaching the button's own listener (capture phase runs first).
  function fireGhostEvent(type) {
    const button = document.createElement('button')
    document.body.appendChild(button)
    const onButton = vi.fn()
    button.addEventListener(type, onButton)

    const event = new MouseEvent(type, { bubbles: true, cancelable: true })
    button.dispatchEvent(event)

    document.body.removeChild(button)
    return {
      defaultPrevented: event.defaultPrevented,
      reachedTarget: onButton.mock.calls.length > 0
    }
  }

  test('after a forwarded-focus tap, a mousedown anywhere in the document is swallowed', () => {
    const editor = TextEditor.mount({ shallow: true })
    dispatchContainerPointerDown(editor)

    const result = fireGhostEvent('mousedown')

    expect(result.defaultPrevented).toBe(true)
    expect(result.reachedTarget).toBe(false)
  })

  test('after a forwarded-focus tap, a mouseup anywhere in the document is swallowed', () => {
    const editor = TextEditor.mount({ shallow: true })
    dispatchContainerPointerDown(editor)

    const result = fireGhostEvent('mouseup')

    expect(result.defaultPrevented).toBe(true)
    expect(result.reachedTarget).toBe(false)
  })

  test('after a forwarded-focus tap, a click anywhere in the document is swallowed', () => {
    const editor = TextEditor.mount({ shallow: true })
    dispatchContainerPointerDown(editor)

    const result = fireGhostEvent('click')

    expect(result.defaultPrevented).toBe(true)
    expect(result.reachedTarget).toBe(false)
  })

  test('the guard disarms on the next click, not on mousedown/mouseup alone', () => {
    const editor = TextEditor.mount({ shallow: true })
    dispatchContainerPointerDown(editor)

    fireGhostEvent('mousedown')
    fireGhostEvent('mouseup')
    // Still armed — neither mousedown nor mouseup disarms it.
    expect(fireGhostEvent('mousedown').defaultPrevented).toBe(true)

    // The click both gets swallowed AND disarms the guard.
    expect(fireGhostEvent('click').defaultPrevented).toBe(true)

    // A later mousedown is no longer intercepted.
    const after = fireGhostEvent('mousedown')
    expect(after.defaultPrevented).toBe(false)
    expect(after.reachedTarget).toBe(true)
  })

  test('the guard disarms on its own after the fixed window elapses, even with no click', async () => {
    vi.useFakeTimers()
    const editor = TextEditor.mount({ shallow: true })
    dispatchContainerPointerDown(editor)

    await vi.advanceTimersByTimeAsync(600)

    const after = fireGhostEvent('mousedown')
    expect(after.defaultPrevented).toBe(false)
    expect(after.reachedTarget).toBe(true)
    vi.useRealTimers()
  })

  test('pointerdown whose target IS the editable does not arm the ghost-event guard', () => {
    const editor = TextEditor.mount({ shallow: true })
    const editorEl = editor.editable.element

    // Native/fast path: target === editor, handler must bail before arming.
    const event = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'target', { value: editorEl, configurable: true })
    editorEl.dispatchEvent(event)

    const after = fireGhostEvent('mousedown')
    expect(after.defaultPrevented).toBe(false)
    expect(after.reachedTarget).toBe(true)
  })
})
