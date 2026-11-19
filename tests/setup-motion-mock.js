import { vi } from 'vite-plus/test'

vi.mock('@/stores/motion', async () => {
  const { motionStoreStub } = await import('@tests/fixtures/motion')
  return { useMotionStore: () => motionStoreStub() }
})
