import { copyFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

copyFileSync(
  resolve(root, 'public/app-icon.png'),
  resolve(root, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png') // Must match the `filename` in AppIcon.appiconset/Contents.json; rename both together.
)
