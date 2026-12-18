const ID_BYTES = 16
const TIME_BYTES = 6
const RANDOM_BYTES = ID_BYTES - TIME_BYTES
const BYTE = 256
const VERSION_BYTE = 6
const VARIANT_BYTE = 8
const LOW_NIBBLE = 0x0f
const VERSION_7 = 0x70
const LOW_SIX_BITS = 0x3f
const VARIANT_RFC = 0x80
const HEX = 16
const UUID_GROUPS = /^(.{8})(.{4})(.{4})(.{4})(.{12})$/

function timeBytes(now: number) {
  const bytes = new Uint8Array(TIME_BYTES)
  let rest = Math.floor(now)

  for (let index = TIME_BYTES - 1; index >= 0; index -= 1) {
    bytes[index] = rest % BYTE
    rest = Math.floor(rest / BYTE)
  }

  return bytes
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(HEX).padStart(2, '0')).join('')
}

export function newDeviceId(now = Date.now()): string {
  const bytes = new Uint8Array(ID_BYTES)
  const time = timeBytes(now)
  const random_bytes = new Uint8Array(RANDOM_BYTES)
  const random = crypto.getRandomValues(random_bytes)

  bytes.set(time, 0)
  bytes.set(random, TIME_BYTES)
  bytes[VERSION_BYTE] = VERSION_7 | (bytes[VERSION_BYTE] & LOW_NIBBLE)
  bytes[VARIANT_BYTE] = VARIANT_RFC | (bytes[VARIANT_BYTE] & LOW_SIX_BITS)

  const hex = toHex(bytes)

  return hex.replace(UUID_GROUPS, '$1-$2-$3-$4-$5')
}
