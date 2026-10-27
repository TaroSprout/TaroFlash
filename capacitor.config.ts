import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.tarosprout.taroflash',
  appName: 'TaroFlash',
  webDir: 'dist',
  plugins: {
    Keyboard: {
      resize: 'none'
    }
  }
}

export default config
