import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { mockWriteFile, mockShare, runtime } = vi.hoisted(() => ({
  mockWriteFile: vi.fn(),
  mockShare: vi.fn(),
  runtime: { native: false }
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => runtime.native },
  registerPlugin: (name) => (name === 'FileShare' ? { share: mockShare } : {})
}))

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: { writeFile: mockWriteFile }
}))

let loads = 0
let anchors = []

async function loadShare(native) {
  runtime.native = native
  return import(/* @vite-ignore */ `/src/platform/share.ts?case=${++loads}`)
}

function makeAnchor() {
  const el = document.createElement('button')
  el.dataset.testid = 'share-anchor'
  Object.assign(el.style, {
    position: 'fixed',
    left: '10px',
    top: '20px',
    width: '30px',
    height: '40px',
    margin: '0',
    padding: '0',
    border: '0'
  })
  document.body.appendChild(el)
  anchors.push(el)
  return el
}

beforeEach(() => {
  mockWriteFile.mockReset()
  mockShare.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
  runtime.native = false
  anchors.forEach((el) => el.remove())
  anchors = []
})

describe('shareFile on the web', () => {
  test('downloads the file and resolves shared', async () => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test-url')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { shareFile } = await loadShare(false)

    const outcome = await shareFile('deck.csv', 'a,b\n1,2', 'text/csv', makeAnchor())

    expect(outcome).toBe('shared')
    const blob = createObjectURL.mock.calls[0][0]
    expect(blob.type).toBe('text/csv')
    expect(await blob.text()).toBe('a,b\n1,2')
    expect(click).toHaveBeenCalledTimes(1)
    const link = click.mock.contexts[0]
    expect(link.download).toBe('deck.csv')
    expect(link.getAttribute('href')).toBe('blob:test-url')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url')
    expect(mockWriteFile).not.toHaveBeenCalled()
    expect(mockShare).not.toHaveBeenCalled()
  })
})

describe('shareFile in the app', () => {
  test('writes the file to the cache and resolves shared when completed', async () => {
    mockWriteFile.mockResolvedValue({ uri: 'file:///cache/deck.csv' })
    mockShare.mockResolvedValue({ completed: true })
    const { shareFile } = await loadShare(true)

    const outcome = await shareFile('deck.csv', 'a,b', 'text/csv', makeAnchor())

    expect(outcome).toBe('shared')
    expect(mockWriteFile).toHaveBeenCalledWith({
      path: 'deck.csv',
      data: 'a,b',
      directory: 'CACHE',
      encoding: 'utf8'
    })
    expect(mockShare).toHaveBeenCalledWith({
      url: 'file:///cache/deck.csv',
      rect: { x: 10, y: 20, width: 30, height: 40 }
    })
  })

  test('resolves dismissed when the sheet is not completed', async () => {
    mockWriteFile.mockResolvedValue({ uri: 'file:///cache/deck.csv' })
    mockShare.mockResolvedValue({ completed: false })
    const { shareFile } = await loadShare(true)

    expect(await shareFile('deck.csv', 'a,b', 'text/csv', makeAnchor())).toBe('dismissed')
  })

  test('passes no rect without an anchor', async () => {
    mockWriteFile.mockResolvedValue({ uri: 'file:///cache/deck.csv' })
    mockShare.mockResolvedValue({ completed: true })
    const { shareFile } = await loadShare(true)

    await shareFile('deck.csv', 'a,b', 'text/csv', null)

    expect(mockShare).toHaveBeenCalledWith({ url: 'file:///cache/deck.csv', rect: undefined })
  })

  test('does not download in the app', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    mockWriteFile.mockResolvedValue({ uri: 'file:///cache/deck.csv' })
    mockShare.mockResolvedValue({ completed: true })
    const { shareFile } = await loadShare(true)

    await shareFile('deck.csv', 'a,b', 'text/csv', null)

    expect(click).not.toHaveBeenCalled()
  })
})
