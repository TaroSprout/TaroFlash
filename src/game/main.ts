import './main.css'
import App from './App.vue'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { i18n } from '@/i18n'
import { hideStatusBar } from '@/platform/status-bar'
import { installAudioLifecycle } from '@/sfx/lifecycle'
import { setupAudio } from '@/sfx/volume-seam'
import { useMotionStore } from '@/stores/motion'
import logger from '@/utils/logger'
import { createLayoutContext, openPaintGateAfterFirstRender, pickMeasurer } from '@/layout-context'

hideStatusBar()

const measurer = pickMeasurer()
createLayoutContext(measurer)

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(i18n)

const motion = useMotionStore(pinia)
motion.load()

app.mount('#game')

openPaintGateAfterFirstRender()

setupAudio()
  .then(installAudioLifecycle)
  .catch((e: Error) => logger.error(e.message, e))
