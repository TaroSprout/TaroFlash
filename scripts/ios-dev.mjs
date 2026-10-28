import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { connect, createServer } from 'node:net'

const INTERFACE = 'en0' // The Mac's Wi-Fi interface; its LAN address is the one the iPhone or iPad uses to reach the dev server.
const PORT = 5173 // Keep equal to the port buildRedirectUrl in src/platform/auth.ts hard-codes for dev auth redirects; change both together.
const SUPABASE_URL = 'http://localhost:54321' // Keep 54321 equal to the [api] port in supabase/config.toml; change both together.
const WEB_BUILD = 'dist/index.html' // `cap run` syncs before it runs, and sync fails without a web build in dist/, even with live reload.
const CAP_STOP_TIMEOUT_MS = 10_000 // How long cap gets to restore capacitor.config.json after SIGINT before Vite is stopped anyway.

function fail(message) {
  console.error(message)
  process.exit(1)
}

function readLanAddress() {
  try {
    return execFileSync('ipconfig', ['getifaddr', INTERFACE], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

async function supabaseAnswers() {
  try {
    await fetch(SUPABASE_URL, { signal: AbortSignal.timeout(3000) })
    return true
  } catch {
    return false
  }
}

function somethingAnswers(host) {
  return new Promise((resolve) => {
    const socket = connect({ port: PORT, host })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })
}

function listenSucceeds() {
  return new Promise((resolve) => {
    const server = createServer()
    server.once('error', () => resolve(false))
    server.listen(PORT, () => server.close(() => resolve(true)))
  })
}

async function portIsFree() {
  const answers = await Promise.all(['127.0.0.1', '::1'].map(somethingAnswers))
  if (answers.some(Boolean)) return false
  return listenSucceeds()
}

if (!existsSync(WEB_BUILD)) {
  fail(`No web build at ${WEB_BUILD}. Run \`vp run ios:build\` once, then run ios:dev again.`)
}

const address = readLanAddress()
if (!address) fail(`No LAN address on ${INTERFACE}. Connect the Mac to a network on ${INTERFACE}.`)

if (!(await supabaseAnswers())) {
  fail(`Supabase does not answer at ${SUPABASE_URL}. Start the services, then run ios:dev again.`)
}

if (!(await portIsFree())) {
  fail(`Port ${PORT} is in use. Stop the other dev server, then run ios:dev again.`)
}

const vite = spawn(
  'doppler',
  ['run', '--', 'vp', 'dev', '--host', '--port', String(PORT), '--strictPort'], // Keep --strictPort: `cap run` points the app's live reload at PORT, so Vite must fail rather than fall back to another port.
  { stdio: 'inherit' }
)

const cap = spawn(
  'cap',
  ['run', 'ios', '--live-reload', '--host', address, '--port', String(PORT)],
  { stdio: 'inherit' }
)

let capExited = false
let stopping = false

// `cap run --live-reload` points ios/App/App/capacitor.config.json at this Mac and restores it
// only when it gets SIGINT, so cap must be interrupted and allowed to finish before Vite stops.
function stop(code) {
  if (stopping) return
  stopping = true

  const finish = () => {
    clearTimeout(timer)
    vite.kill('SIGTERM')
    process.exit(code)
  }
  const timer = setTimeout(finish, CAP_STOP_TIMEOUT_MS)

  if (capExited) return finish()
  cap.once('exit', finish)
  cap.kill('SIGINT')
}

cap.on('exit', (code) => {
  capExited = true
  stop(code ?? 0)
})
vite.on('exit', (code) => stop(code ?? 1))
process.on('SIGINT', () => stop(130)) // 128 + SIGINT (2), so the shell reports the script as killed by the signal
process.on('SIGTERM', () => stop(143)) // 128 + SIGTERM (15)
