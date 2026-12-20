import { describe, test, expect, beforeEach } from 'vite-plus/test'
import { createWriteRegistry } from '@/sync/registry'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'

const apply = async () => []
const addNote = passThroughWrite('add_note', 2, apply)
const addTag = passThroughWrite('add_tag', 1, apply)

let registry

beforeEach(() => {
  registry = createWriteRegistry()
  registry.register([addNote, addTag])
})

describe('the write registry', () => {
  test('finds a write at its own format or an older one', () => {
    expect(registry.find('add_tag', 1)).toEqual({ status: 'found', write: addTag })
    expect(registry.find('add_note', 1)).toEqual({ status: 'found', write: addNote })
  })

  test('reports a newer format with the format it knows, and a name nothing registered', () => {
    expect(registry.find('add_note', 3)).toEqual({ status: 'newer_format', known: 2 })
    expect(registry.find('rename_planet', 1)).toEqual({ status: 'unknown_name' })
  })

  test('throws on a name registered twice', () => {
    const again = passThroughWrite('add_tag', 2, apply)

    expect(() => registry.register([again])).toThrow('write add_tag is registered twice')
  })
})
