import { execFileSync, spawn } from 'node:child_process'
import { connect, createServer } from 'node:net'

const INTERFACE = 'en0' // The Mac's Wi-Fi interface; its LAN address is the one the iPhone or iPad uses to reach the dev server.
const PORT = 5173 // Keep equal to the port buildRedirectUrl in src/platform/auth.ts hard-codes for dev auth redirects; change both together.
const SUPABASE_URL = 'http://localhost:54321' // Keep 54321 equal to the [api] port in supabase/config.toml; change both together.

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

function stop(code) {
  vite.kill('SIGTERM')
  process.exit(code)
}

vite.on('exit', (code) => process.exit(code ?? 1))
process.on('SIGINT', () => stop(130)) // 128 + SIGINT (2), so the shell reports the script as killed by the signal
process.on('SIGTERM', () => stop(143)) // 128 + SIGTERM (15)

const cap = spawn(
  'cap',
  ['run', 'ios', '--live-reload', '--host', address, '--port', String(PORT)],
  { stdio: 'inherit' }
)
cap.on('exit', (code) => stop(code ?? 0))
