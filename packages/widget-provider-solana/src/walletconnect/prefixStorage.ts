/** The storage interface of WalletConnect (`IKeyValueStorage`). */
export interface KeyValueStore {
  getKeys(): Promise<string[]>
  getEntries<T = unknown>(): Promise<[string, T][]>
  getItem<T = unknown>(key: string): Promise<T | undefined>
  setItem<T = unknown>(key: string, value: T): Promise<void>
  removeItem(key: string): Promise<void>
}

/**
 * A view of a shared storage that sees only the keys under `prefix`.
 *
 * All WalletConnect clients of a page share one browser database. Each
 * UniversalProvider keeps some keys without `customStoragePrefix`, and a
 * disconnect of one provider deletes those keys for every provider. The other
 * session then fails on each request after a reload. With this view, the
 * providers cannot see the keys of each other.
 */
export const prefixStorage = (
  storage: KeyValueStore,
  prefix: string
): KeyValueStore => ({
  getKeys: async () =>
    (await storage.getKeys())
      .filter((key) => key.startsWith(prefix))
      .map((key) => key.slice(prefix.length)),
  getEntries: async <T>() =>
    (await storage.getEntries<T>())
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, value]): [string, T] => [key.slice(prefix.length), value]),
  getItem: (key) => storage.getItem(prefix + key),
  setItem: (key, value) => storage.setItem(prefix + key, value),
  removeItem: (key) => storage.removeItem(prefix + key),
})
