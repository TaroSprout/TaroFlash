import { describe, test, expect } from 'vite-plus/test'
import { slotStub } from '@tests/helpers/slot-stub'
import { DialogCardToolbar } from '@tests/support/components/layout-kit/dialog-card/dialog-card-toolbar/dialog-card-toolbar'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

describe('DialogCardToolbar', () => {
  test('renders its slot content inside the toolbar', () => {
    const toolbar = DialogCardToolbar.mount({ slots: { default: slotStub('toolbar-content') } })

    expect(SlotProbe.in(() => toolbar.toolbar, 'toolbar-content').root.exists()).toBe(true)
  })

  test('marks itself so the card can detect a toolbar', () => {
    const toolbar = DialogCardToolbar.mount({ slots: { default: slotStub('toolbar-content') } })

    expect(toolbar.toolbar.attributes('data-dialog-card-toolbar')).toBe('')
  })

  test('sits on the shared foot padding of the card', () => {
    const toolbar = DialogCardToolbar.mount({ slots: { default: slotStub('toolbar-content') } })

    expect(toolbar.toolbar.classes()).toContain('pb-(--dialog-foot-pb)')
  })
})
