import Callback from '@/views/auth/callback.vue'
import { View } from '@tests/support/vtu/view'
import { AUTH_CALLBACK } from './selectors.js'

export class CallbackView extends View {
  static map = AUTH_CALLBACK
  static component = Callback
}
