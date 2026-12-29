import './main.css'
import App from './App.vue'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { i18n } from '@/i18n'
import { useMotionStore } from '@/stores/motion'
import { createLayoutContext, openPaintGateAfterFirstRender, pickMeasurer } from '@/layout-context'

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
