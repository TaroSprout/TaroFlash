export type DeviceStorage = {
  keys: (prefix: string) => Promise<string[]>
  get: (key: string) => Promise<string | null>
  set: (key: string, value: string) => Promise<void>
  remove: (key: string) => Promise<void>
  watch: (handler: (key: string | null) => void) => () => void
}

const DATABASE = 'taroflash-device'
const STORE = 'kv'
const CHANNEL = 'taroflash-device-storage'

let connection: Promise<IDBDatabase> | undefined
let channel: BroadcastChannel | undefined

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)

    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function forget(opened: IDBDatabase): void {
  opened.close()
  connection = undefined
}

async function connect(): Promise<IDBDatabase> {
  const opened = await openDatabase()

  opened.onversionchange = () => forget(opened)
  opened.onclose = () => forget(opened)

  return opened
}

function database(): Promise<IDBDatabase> {
  if (connection) return connection

  connection = connect()
  connection.catch(() => (connection = undefined))

  return connection
}

function sharedChannel(): BroadcastChannel {
  channel ??= new BroadcastChannel(CHANNEL)

  return channel
}

function commit<Result>(transaction: IDBTransaction, request: IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = () => reject(transaction.error ?? request.error)
    transaction.onabort = () => reject(transaction.error ?? new Error('transaction aborted'))
  })
}

async function run<Result>(
  mode: IDBTransactionMode,
  issue: (store: IDBObjectStore) => IDBRequest<Result>
): Promise<Result> {
  const opened = await database()
  const transaction = opened.transaction(STORE, mode)
  const store = transaction.objectStore(STORE)
  const request = issue(store)

  return commit(transaction, request)
}

async function keys(prefix: string): Promise<string[]> {
  const range = IDBKeyRange.bound(prefix, `${prefix}￿`)
  const found = await run('readonly', (store) => store.getAllKeys(range))

  return found.map(String)
}

async function get(key: string): Promise<string | null> {
  const value: unknown = await run('readonly', (store) => store.get(key))

  return typeof value === 'string' ? value : null
}

async function write(key: string, issue: (store: IDBObjectStore) => IDBRequest): Promise<void> {
  await run('readwrite', issue)

  sharedChannel().postMessage(key)
}

function set(key: string, value: string): Promise<void> {
  return write(key, (store) => store.put(value, key))
}

function remove(key: string): Promise<void> {
  return write(key, (store) => store.delete(key))
}

function watch(handler: (key: string | null) => void): () => void {
  const listening = sharedChannel()

  function onMessage({ data }: MessageEvent<string | null>): void {
    handler(data)
  }

  listening.addEventListener('message', onMessage)

  return () => listening.removeEventListener('message', onMessage)
}

export const webStorage: DeviceStorage = { keys, get, set, remove, watch }
