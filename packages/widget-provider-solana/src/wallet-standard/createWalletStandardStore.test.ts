// @vitest-environment happy-dom
import { getWallets } from '@wallet-standard/app'
import type { Wallet, WalletAccount } from '@wallet-standard/base'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createWalletStandardStore } from './createWalletStandardStore.js'

const ADDRESS_A = '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV'
const ADDRESS_B = 'DRpbCBMxVnDK7maPM5tGv6MvB3v1sRMC86PZ8okm21hy'

const account = (address: string): WalletAccount => ({
  address,
  publicKey: new Uint8Array(32),
  chains: ['solana:mainnet'],
  features: [],
})

const fakeWallet = (
  name: string,
  { pairing = false, addresses = [ADDRESS_A] } = {}
) => {
  const output = { accounts: addresses.map(account) }
  const standardConnect = vi.fn(async (_input?: object) => output)
  const pairingConnect = vi.fn(async (_input?: object) => output)
  const disconnect = vi.fn(async () => {})
  const wallet: Wallet = {
    version: '1.0.0',
    name,
    icon: 'data:image/svg+xml;base64,',
    chains: ['solana:mainnet'],
    accounts: [],
    features: {
      'standard:connect': { version: '1.0.0', connect: standardConnect },
      'standard:disconnect': { version: '1.0.0', disconnect },
      'standard:events': { version: '1.0.0', on: () => () => {} },
      ...(pairing && {
        'lifi:walletConnect': { version: '1.0.0', connect: pairingConnect },
      }),
    },
  }
  return { wallet, standardConnect, pairingConnect, disconnect }
}

let prefix = 0
const newStore = (autoConnect = true) =>
  createWalletStandardStore({ namePrefix: `test-${++prefix}`, autoConnect })

/** What a previous page load left in storage for the next store. */
const saveSelection = (selectedWalletName: string, selectedAccount: string) =>
  localStorage.setItem(
    `test-${prefix + 1}-solana-wallets`,
    JSON.stringify({
      state: { selectedWalletName, selectedAccount },
      version: 0,
    })
  )

const names = (store: ReturnType<typeof newStore>) =>
  store.getState().wallets.map((wallet) => wallet.name)

const unregisterFromRegistry: (() => void)[] = []
const registerInRegistry = (wallet: Wallet) => {
  const unregister = getWallets().register(wallet)
  unregisterFromRegistry.push(unregister)
  return unregister
}

afterEach(() => {
  for (const unregister of unregisterFromRegistry.splice(0)) {
    unregister()
  }
  localStorage.clear()
})

describe('registerWallet', () => {
  it('lists a wallet that is not in the Wallet Standard registry', () => {
    const store = newStore()
    const { wallet } = fakeWallet('WalletConnect')

    const unregister = store.getState().registerWallet(wallet)

    expect(names(store)).toEqual(['WalletConnect'])
    expect(store.getState().wallets[0].connectable).toBe(true)
    expect(getWallets().get()).not.toContain(wallet)

    unregister()
    expect(names(store)).toEqual([])
  })

  it('keeps the wallet when the registry changes', () => {
    const store = newStore()
    store.getState().registerWallet(fakeWallet('WalletConnect').wallet)

    const unregister = registerInRegistry(fakeWallet('Phantom').wallet)
    expect(names(store)).toEqual(['Phantom', 'WalletConnect'])

    unregister()
    expect(names(store)).toEqual(['WalletConnect'])
  })

  it('lists a wallet one time until each registration is removed', () => {
    const store = newStore()
    const { wallet } = fakeWallet('WalletConnect')

    const first = store.getState().registerWallet(wallet)
    const second = store.getState().registerWallet(wallet)
    expect(names(store)).toEqual(['WalletConnect'])

    first()
    first()
    expect(names(store)).toEqual(['WalletConnect'])

    second()
    expect(names(store)).toEqual([])
  })

  it('prefers a registry wallet with the same name', () => {
    const store = newStore()
    const registry = fakeWallet('WalletConnect')
    registerInRegistry(registry.wallet)

    store.getState().registerWallet(fakeWallet('WalletConnect').wallet)

    expect(store.getState().wallets.map((info) => info.wallet)).toEqual([
      registry.wallet,
    ])
  })
})

describe('connect', () => {
  it('gives the pairing options to a wallet that can pair by URI', async () => {
    const store = newStore()
    const { wallet, pairingConnect, standardConnect } = fakeWallet(
      'WalletConnect',
      { pairing: true }
    )
    store.getState().registerWallet(wallet)
    const onDisplayUri = () => {}
    const { signal } = new AbortController()

    const address = await store
      .getState()
      .connect('WalletConnect', { onDisplayUri, signal })

    expect(address).toBe(ADDRESS_A)
    expect(pairingConnect).toHaveBeenCalledExactlyOnceWith({
      silent: false,
      onDisplayUri,
      signal,
    })
    expect(standardConnect).not.toHaveBeenCalled()
    expect(store.getState().connected).toBe(true)
  })

  it('gives another wallet only the silent flag', async () => {
    const store = newStore()
    const { wallet, standardConnect } = fakeWallet('Phantom')
    registerInRegistry(wallet)

    await store.getState().connect('Phantom', {
      onDisplayUri: () => {},
      signal: new AbortController().signal,
    })

    expect(standardConnect).toHaveBeenCalledExactlyOnceWith({ silent: false })
  })
})

describe('session restore', () => {
  it('connects silently when the saved wallet is registered', async () => {
    saveSelection('WalletConnect', ADDRESS_B)
    const store = newStore()
    const { wallet, pairingConnect } = fakeWallet('WalletConnect', {
      pairing: true,
      addresses: [ADDRESS_A, ADDRESS_B],
    })

    store.getState().registerWallet(wallet)
    await vi.waitFor(() => expect(store.getState().connected).toBe(true))

    expect(pairingConnect).toHaveBeenCalledExactlyOnceWith({
      silent: true,
      onDisplayUri: undefined,
      signal: undefined,
    })
    expect(store.getState().selectedAccount).toBe(ADDRESS_B)
  })

  it('does not connect when auto-connect is off', () => {
    saveSelection('WalletConnect', ADDRESS_A)
    const store = newStore(false)
    const { wallet, pairingConnect } = fakeWallet('WalletConnect', {
      pairing: true,
    })

    store.getState().registerWallet(wallet)

    expect(pairingConnect).not.toHaveBeenCalled()
  })

  it('does not connect a wallet that is not the saved one', () => {
    saveSelection('Phantom', ADDRESS_A)
    const store = newStore()
    const { wallet, pairingConnect } = fakeWallet('WalletConnect', {
      pairing: true,
    })

    store.getState().registerWallet(wallet)

    expect(pairingConnect).not.toHaveBeenCalled()
  })

  it('forgets the saved wallet when there is no session to restore', async () => {
    saveSelection('WalletConnect', ADDRESS_A)
    const store = newStore()
    const { wallet, pairingConnect } = fakeWallet('WalletConnect', {
      pairing: true,
    })
    pairingConnect.mockRejectedValueOnce(
      new Error('No WalletConnect session to restore.')
    )

    store.getState().registerWallet(wallet)
    await vi.waitFor(() =>
      expect(store.getState().selectedWalletName).toBeNull()
    )

    expect(store.getState().connected).toBe(false)
    expect(store.getState().selectedAccount).toBeNull()
  })

  it('keeps the saved wallet when another wallet leaves the registry first', async () => {
    saveSelection('WalletConnect', ADDRESS_A)
    const store = newStore()
    const leave = registerInRegistry(fakeWallet('Phantom').wallet)

    leave()
    expect(store.getState().selectedWalletName).toBe('WalletConnect')

    store
      .getState()
      .registerWallet(fakeWallet('WalletConnect', { pairing: true }).wallet)
    await vi.waitFor(() => expect(store.getState().connected).toBe(true))
  })
})

describe('a slow session restore', () => {
  /** A WalletConnect wallet whose restore the test settles by hand. */
  const slowWallet = () => {
    const fake = fakeWallet('WalletConnect', { pairing: true })
    let settle!: {
      resolve: (output: { accounts: WalletAccount[] }) => void
      reject: (error: unknown) => void
    }
    fake.pairingConnect.mockImplementationOnce(
      () =>
        new Promise((resolve, reject) => {
          settle = { resolve, reject }
        })
    )
    return { ...fake, settle: () => settle }
  }

  const connectPhantomDuringRestore = async () => {
    saveSelection('WalletConnect', ADDRESS_A)
    const store = newStore()
    registerInRegistry(fakeWallet('Phantom', { addresses: [ADDRESS_B] }).wallet)
    const walletConnect = slowWallet()
    store.getState().registerWallet(walletConnect.wallet)
    await store.getState().connect('Phantom')
    return { store, settle: walletConnect.settle() }
  }

  const expectPhantom = (store: ReturnType<typeof newStore>) => {
    expect(store.getState().selectedWalletName).toBe('Phantom')
    expect(store.getState().selectedAccount).toBe(ADDRESS_B)
    expect(store.getState().connected).toBe(true)
  }

  it('does not disconnect a wallet that the user connected in that time, when the restore fails', async () => {
    const { store, settle } = await connectPhantomDuringRestore()

    settle.reject(new Error('No WalletConnect session to restore.'))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expectPhantom(store)
  })

  it('does not replace a wallet that the user connected in that time, when the restore succeeds', async () => {
    const { store, settle } = await connectPhantomDuringRestore()

    settle.resolve({ accounts: [account(ADDRESS_A)] })
    await new Promise((resolve) => setTimeout(resolve, 0))

    expectPhantom(store)
  })

  it('reports no address for a connect that a newer connect replaced', async () => {
    const store = newStore()
    registerInRegistry(fakeWallet('Phantom', { addresses: [ADDRESS_B] }).wallet)
    const walletConnect = slowWallet()
    store.getState().registerWallet(walletConnect.wallet)

    const replaced = store
      .getState()
      .connect('WalletConnect', { onDisplayUri: () => {} })
    await store.getState().connect('Phantom')
    walletConnect.settle().resolve({ accounts: [account(ADDRESS_A)] })

    expect(await replaced).toBeNull()
    expectPhantom(store)
  })

  it('still reports the error of a connect that a newer connect replaced', async () => {
    const store = newStore()
    registerInRegistry(fakeWallet('Phantom', { addresses: [ADDRESS_B] }).wallet)
    const walletConnect = slowWallet()
    store.getState().registerWallet(walletConnect.wallet)

    const replaced = store
      .getState()
      .connect('WalletConnect', { onDisplayUri: () => {} })
    await store.getState().connect('Phantom')
    walletConnect.settle().reject(new Error('Proposal expired'))

    await expect(replaced).rejects.toThrow('Proposal expired')
    expectPhantom(store)
  })
})
