import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vite-plus/test'
import { createTestingPinia } from '@pinia/testing'
import { flushPromises } from '@vue/test-utils'
import { h, nextTick } from 'vue'

const member = vi.hoisted(() => ({ id: 'member-a' }))
vi.mock('@/stores/member', () => ({ useMemberStore: () => member }))
vi.mock('@/composables/can', () => ({ useCan: () => ({ useAudioReader: { value: false } }) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ currentRoute: { value: {} } }) }))
vi.mock('@/layout-context', async (importOriginal) => {
  const { viewport } = await import('@tests/helpers/viewport')
  return { ...(await importOriginal()), useViewport: () => viewport }
})

import { createChangeServer } from '@tests/helpers/change-server.js'
import { devicePlugin, openTestDevice, seedCard, seedDeck } from '@tests/helpers/device-engine.js'
import { fakeSync } from '@tests/helpers/fake-sync.js'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { DeckThumbnail } from '@tests/support/components/deck/deck-thumbnail/deck-thumbnail.js'
import { Alert } from '@tests/support/components/ui-kit/alert/alert.js'
import { DropdownButton } from '@tests/support/components/ui-kit/dropdown-button/dropdown-button.js'
import { OverlayHost } from '@tests/support/overlay/host/overlay-host.js'
import { DashboardView } from '@tests/support/views/dashboard/dashboard-view.js'
import { DeckGrid } from '@tests/support/views/dashboard/sections/deck-grid/deck-grid.js'

const GRID_CSS = 'grid-template-columns: 100px 100px 100px; padding: 0; border: 0'
const Host = () => [h(DashboardView.component), h(OverlayHost.component)]
let dir, device, server, sync, view

async function openDevice() {
  sync = fakeSync({ send: server.send('member-a'), pull: server.pull('member-a') })
  const { db, handle } = await openTestDevice({ sync: sync.spec, path: join(dir, 'decks.db') })
  device = { db, engine: handle }
}

async function closeDevice() {
  view.unmount()
  device.engine.close()
  await device.db.close()
}

async function openDashboard(member_id = 'member-a') {
  member.id = member_id
  const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
  view = DashboardView.mount_within(Host, {
    attachTo: document.body,
    global: { plugins: [pinia, devicePlugin(() => device.engine)] },
    stubs: { DashboardActionsPanel: true, DashboardTipCard: true }
  })
  await flushPromises()
}

async function expectAfterReopening(expected) {
  await closeDevice()
  await openDevice()
  await openDashboard()
  expect(titles()).toEqual(expected)
}

async function addDecks(...names) {
  for (const title of names) await seedDeck(device, 'member-a', { title })
}

const thumbnails = () => DeckThumbnail.every(view)
const titles = () => thumbnails().map((deck) => deck.title.text().replace(/\d+ Cards?$/, ''))

async function press(target) {
  await target.trigger('click')
  await flushPromises()
}

async function pickOption(deck_index, label) {
  await press(new DropdownButton(thumbnails()[deck_index]).button)
  const { options } = new DropdownButton(null).popup
  await press(options.find((option) => option.text().endsWith(label)))
}

async function drag(from, to) {
  const start = { button: 0, clientX: 0, clientY: 300, pointerType: 'mouse' }
  await thumbnails()[from].trigger('pointerdown', start)
  const end = { clientX: (to - from) * 100, clientY: 300 }
  for (const type of ['pointermove', 'pointerup']) window.dispatchEvent(new MouseEvent(type, end))
  await nextTick()
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'device-decks-'))
  document.head.innerHTML = `<style>.card-grid { ${GRID_CSS} }</style>`
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300))
  mountOverlayLayers()
  server = createChangeServer()
  await openDevice()
  return async () => {
    await closeDevice()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('lists only the signed-in member decks, with title, cover and card count', async () => {
  const cover_config = { palette: 'green', pattern: 'wave', icon: 'symbol-hearts' }
  const deck_id = await seedDeck(device, 'member-b', { title: 'Kanji', cover_config })
  await seedCard(device, 'member-b', deck_id)
  await addDecks('Not theirs')
  await openDashboard('member-b')
  const [deck] = thumbnails()
  expect(titles()).toEqual(['Kanji'])
  expect(deck.card.props('cover_config')).toEqual(cover_config)
  expect(deck.card_count.text()).toBe('1 Card')
})

test('a new deck lands last and survives reopening', async () => {
  await addDecks('First')
  await openDashboard()
  await press(new DeckGrid(view).new_deck_card)
  expect(titles()).toEqual(['First', 'New Deck'])
  await expectAfterReopening(['First', 'New Deck'])
})

test('a deck goes only once its delete is confirmed, and stays gone', async () => {
  await addDecks('Kept', 'Gone')
  await openDashboard()
  await pickOption(1, 'Delete')
  expect(titles()).toEqual(['Kept', 'Gone'])
  await press(new Alert(null, { from_body: true }).confirm)
  expect(titles()).toEqual(['Kept'])
  await expectAfterReopening(['Kept'])
})

test.each([
  [0, 1, 'BAC'],
  [2, 0, 'CAB'],
  [0, 2, 'BCA']
])('dragging deck %i to %i gives %s and keeps it', async (from, to, order) => {
  await addDecks('A', 'B', 'C')
  await openDashboard()
  await pickOption(0, 'Rearrange')
  await drag(from, to)
  expect(titles()).toEqual(order.split(''))
  await flushPromises()
  await expectAfterReopening(order.split(''))
})

test('a deck pulled from the server appears without a remount', async () => {
  await openDashboard()
  const args = { id: 'pulled', created_at: '2026-12-19', fields: { title: 'Pulled', rank: 'a0' } }
  await server.send('member-a')([pulledEntry({ write_name: 'create_deck', args })])
  await sync.follow('member-a')
  await flushPromises()
  expect(titles()).toEqual(['Pulled'])
})
