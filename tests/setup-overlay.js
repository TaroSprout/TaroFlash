import { beforeEach } from 'vite-plus/test'
import { config } from '@vue/test-utils'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

beforeEach(() => {
  config.global.provide = { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
})
