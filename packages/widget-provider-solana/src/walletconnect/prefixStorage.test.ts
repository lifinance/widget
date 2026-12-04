import { describe, expect, it } from 'vitest'
import { type KeyValueStore, prefixStorage } from './prefixStorage.js'

const memoryStorage = (initial: Record<string, unknown> = {}) => {
  const items = new Map<string, unknown>(Object.entries(initial))
  const storage: KeyValueStore = {
    getKeys: async () => [...items.keys()],
    getEntries: async <T>() => [...items.entries()] as [string, T][],
    getItem: async <T>(key: string) => items.get(key) as T | undefined,
    setItem: async (key, value) => {
      items.set(key, value)
    },
    removeItem: async (key) => {
      items.delete(key)
    },
  }
  return { items, storage }
}

// What `UniversalProvider.cleanupStorage` does when its client has no session left.
const cleanupProviderKeys = async (storage: KeyValueStore) => {
  for (const key of await storage.getKeys()) {
    if (key.startsWith('wc@2:universal_provider:')) {
      await storage.removeItem(key)
    }
  }
}

describe('prefixStorage', () => {
  it('keeps each key under the prefix in the shared storage', async () => {
    const { items, storage } = memoryStorage()
    const solana = prefixStorage(storage, 'solana:')

    await solana.setItem('wc@2:client:0.3//session', [{ topic: 'a' }])

    expect([...items.keys()]).toEqual(['solana:wc@2:client:0.3//session'])
    expect(await solana.getItem('wc@2:client:0.3//session')).toEqual([
      { topic: 'a' },
    ])
    expect(await solana.getItem('missing')).toBeUndefined()
  })

  it('lists only its own keys and entries, without the prefix', async () => {
    const { storage } = memoryStorage({
      'wc@2:universal_provider:/namespacesEvm': { eip155: {} },
      'solana:wc@2:universal_provider:/namespacesSol': { solana: {} },
    })
    const solana = prefixStorage(storage, 'solana:')

    expect(await solana.getKeys()).toEqual([
      'wc@2:universal_provider:/namespacesSol',
    ])
    expect(await solana.getEntries()).toEqual([
      ['wc@2:universal_provider:/namespacesSol', { solana: {} }],
    ])
  })

  it('removes only its own key', async () => {
    const { items, storage } = memoryStorage({
      key: 'evm',
      'solana:key': 'solana',
    })

    await prefixStorage(storage, 'solana:').removeItem('key')

    expect([...items.entries()]).toEqual([['key', 'evm']])
  })

  it('keeps the provider keys of each side when the other side cleans up', async () => {
    const { items, storage } = memoryStorage({
      'wc@2:universal_provider:/namespacesEvm': { eip155: {} },
      'solana:wc@2:universal_provider:/namespacesSol': { solana: {} },
    })
    const solana = prefixStorage(storage, 'solana:')

    await cleanupProviderKeys(solana)
    expect([...items.keys()]).toEqual([
      'wc@2:universal_provider:/namespacesEvm',
    ])

    await solana.setItem('wc@2:universal_provider:/namespacesSol', {})
    await cleanupProviderKeys(storage)
    expect([...items.keys()]).toEqual([
      'solana:wc@2:universal_provider:/namespacesSol',
    ])
  })
})
