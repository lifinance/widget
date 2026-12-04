import { getWallets } from '@wallet-standard/app'
import type { Wallet } from '@wallet-standard/base'
import type {
  StandardConnectFeature,
  StandardDisconnectFeature,
  StandardEventsFeature,
} from '@wallet-standard/features'
import { create, type StoreApi } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  WalletConnectFeature,
  type WalletConnectFeatureMethods,
  WalletConnectUnavailableError,
} from '../walletconnect/createWalletConnectWallet.js'
import type {
  SolanaWalletStandardState,
  WalletStandardConfig,
  WalletStandardStore,
} from './types.js'
import { getSolanaWallets, mergeAccounts, toAccountInfo } from './utils.js'

export const createWalletStandardStore = ({
  namePrefix,
  autoConnect,
}: WalletStandardConfig = {}): WalletStandardStore => {
  const storageKey = `${namePrefix || 'li.fi'}-solana-wallets`

  // Wallets that are not in the Wallet Standard registry, with a count for each registration.
  const customWallets = new Map<Wallet, number>()
  const listWallets = () => getSolanaWallets(Array.from(customWallets.keys()))

  // Wallets that ever came through `registerWallet`. A change of the registry
  // must not disconnect one of them.
  const knownCustomWallets = new WeakSet<Wallet>()

  // A connect can wait for a long time (a session restore, a QR code), so
  // connects can overlap. A newer connect that succeeded wins over an older one.
  let connectAttempt = 0
  let lastSuccessfulAttempt = 0
  let pendingConnects = 0

  let onWalletEventUnsubscribe: (() => void) | null = null
  let onRegisterUnsubscribe: (() => void) | null = null
  let onUnregisterUnsubscribe: (() => void) | null = null

  const unsubscribeWalletEvents = () => {
    if (onWalletEventUnsubscribe) {
      onWalletEventUnsubscribe()
      onWalletEventUnsubscribe = null
    }
  }

  const unsubscribeRegistryEvents = () => {
    onRegisterUnsubscribe?.()
    onUnregisterUnsubscribe?.()
    onRegisterUnsubscribe = null
    onUnregisterUnsubscribe = null
  }

  const subscribeToWalletEvents = (
    store: StoreApi<SolanaWalletStandardState>
  ) => {
    unsubscribeWalletEvents()
    const wallet = store.getState().selectedWallet
    if (!wallet) {
      return
    }

    const events = wallet.features['standard:events'] as
      | StandardEventsFeature['standard:events']
      | undefined
    if (!events) {
      return
    }

    onWalletEventUnsubscribe = events.on('change', ({ accounts = [] }) => {
      if (accounts.length === 0) {
        store.setState({
          connected: false,
          accounts: [],
          selectedAccount: null,
        })
        return
      }

      const { connect, selectedWalletName } = store.getState()
      if (selectedWalletName) {
        connect(selectedWalletName, {
          preferredAccount: accounts[0]?.address,
          silent: true,
        })
      }
    })
  }

  const subscribeToRegistryEvents = (
    store: StoreApi<SolanaWalletStandardState>
  ) => {
    if (typeof window === 'undefined') {
      return
    }

    const { on } = getWallets()

    onRegisterUnsubscribe = on('register', () => {
      store.setState({ wallets: listWallets() })
    })

    onUnregisterUnsubscribe = on('unregister', () => {
      const wallets = listWallets()
      const { selectedWallet, selectedWalletName, disconnect } =
        store.getState()

      // Only a registry wallet in use: a saved name can still wait for `registerWallet`.
      if (
        selectedWallet &&
        !knownCustomWallets.has(selectedWallet) &&
        selectedWalletName &&
        !wallets.some((w) => w.name === selectedWalletName)
      ) {
        disconnect()
      }

      store.setState({ wallets })
    })
  }

  const store = create<SolanaWalletStandardState>()(
    persist(
      (set, get, api) => ({
        wallets: listWallets(),
        selectedWallet: null,
        // Persisted separately as some wallet objects contain non-serializable properties
        selectedWalletName: null,
        connected: false,
        connecting: false,
        accounts: [],
        selectedAccount: null,

        connect: async (
          walletName,
          { silent = false, preferredAccount, onDisplayUri, signal } = {}
        ) => {
          if (typeof window === 'undefined') {
            return null
          }

          const wallet = get().wallets.find((w) => w.name === walletName)
          if (!wallet) {
            throw new Error(`Wallet ${walletName} not found`)
          }

          const walletConnect = (
            wallet.wallet.features['standard:connect'] as
              | StandardConnectFeature['standard:connect']
              | undefined
          )?.connect
          if (!walletConnect) {
            throw new Error(`Wallet ${walletName} does not support connect`)
          }
          // A third-party wallet gets only `silent`: its connect can clone the input.
          const pairingConnect = (
            wallet.wallet.features as Partial<WalletConnectFeatureMethods>
          )[WalletConnectFeature]?.connect

          const attempt = ++connectAttempt
          pendingConnects += 1
          let pending = true
          const settle = () => {
            if (pending) {
              pending = false
              pendingConnects -= 1
            }
          }
          set({ connecting: true })
          try {
            const result = pairingConnect
              ? await pairingConnect({ silent, onDisplayUri, signal })
              : await walletConnect({ silent })
            settle()
            if (attempt < lastSuccessfulAttempt) {
              set({ connecting: pendingConnects > 0 })
              return null
            }
            const { selectedWallet: replacedWallet, selectedAccount } = get()
            // A silent connect of the current wallet only refreshes its
            // accounts. It must not win over a pairing that still waits.
            if (!(silent && replacedWallet === wallet.wallet)) {
              lastSuccessfulAttempt = attempt
            }
            const accounts = mergeAccounts(
              wallet.wallet.accounts ?? [],
              result.accounts
            )
            const targetAccount = preferredAccount ?? selectedAccount
            const targetExists = accounts.some(
              (a) => a.address === targetAccount
            )

            const resolvedAccount = targetExists
              ? targetAccount
              : (accounts[0]?.address ?? null)

            set({
              selectedWallet: wallet.wallet,
              selectedWalletName: wallet.name,
              connected: true,
              connecting: pendingConnects > 0,
              accounts,
              selectedAccount: resolvedAccount,
            })

            subscribeToWalletEvents(api)

            // A connector that pairs by URI keeps the current wallet until the
            // new one is approved, so the store ends the replaced wallet.
            if (replacedWallet && replacedWallet !== wallet.wallet) {
              const replacedDisconnect = (
                replacedWallet.features['standard:disconnect'] as
                  | StandardDisconnectFeature['standard:disconnect']
                  | undefined
              )?.disconnect
              // In a promise chain: a wallet that throws here, or that returns
              // no promise, must not undo the new connection.
              void Promise.resolve()
                .then(() => replacedDisconnect?.())
                .catch((error) => {
                  console.warn(
                    'Failed to disconnect the replaced wallet:',
                    error
                  )
                })
            }

            return resolvedAccount
          } catch (e) {
            settle()
            const { selectedWallet, selectedWalletName, selectedAccount } =
              get()
            if (
              (selectedWallet && selectedWallet !== wallet.wallet) ||
              attempt < lastSuccessfulAttempt
            ) {
              // Another wallet, or a newer request of this wallet, is
              // connected: this failure is not about that connection.
              set({ connecting: pendingConnects > 0 })
            } else {
              // WalletConnect did not load: the session can still be there.
              const keepSaved =
                silent &&
                (e as { name?: unknown } | null)?.name ===
                  WalletConnectUnavailableError
              set({
                selectedWallet: null,
                selectedWalletName: keepSaved ? selectedWalletName : null,
                connected: false,
                connecting: pendingConnects > 0,
                accounts: [],
                selectedAccount: keepSaved ? selectedAccount : null,
              })
            }
            if (!silent) {
              throw e
            }
            return null
          }
        },

        disconnect: async () => {
          unsubscribeWalletEvents()
          const wallet = get().selectedWallet
          const walletDisconnect = (
            wallet?.features['standard:disconnect'] as
              | StandardDisconnectFeature['standard:disconnect']
              | undefined
          )?.disconnect

          if (walletDisconnect) {
            await walletDisconnect()
          }

          set({
            selectedWallet: null,
            selectedWalletName: null,
            connected: false,
            accounts: [],
            selectedAccount: null,
          })
        },

        selectAccount: async (address) => {
          const { selectedWallet, accounts } = get()
          if (!selectedWallet) {
            throw new Error('No wallet connected')
          }

          let target = accounts.find((a) => a.address === address)
          if (!target) {
            const walletConnect = (
              selectedWallet.features['standard:connect'] as
                | StandardConnectFeature['standard:connect']
                | undefined
            )?.connect

            if (walletConnect) {
              const res = await walletConnect()
              const refreshed = res.accounts.map(toAccountInfo)
              set({ accounts: refreshed })
              target = refreshed.find((a) => a.address === address)
            }
          }

          if (!target) {
            throw new Error('Account not available')
          }

          set({ selectedAccount: target.address })
        },

        registerWallet: (wallet) => {
          knownCustomWallets.add(wallet)
          customWallets.set(wallet, (customWallets.get(wallet) ?? 0) + 1)
          set({ wallets: listWallets() })

          const {
            selectedWalletName,
            selectedAccount,
            connected,
            connecting,
            connect,
          } = get()
          // The saved wallet did not exist yet when the store read its storage.
          if (
            autoConnect &&
            selectedWalletName === wallet.name &&
            !connected &&
            !connecting
          ) {
            void connect(wallet.name, {
              silent: true,
              preferredAccount: selectedAccount ?? undefined,
            })
          }

          let registered = true
          return () => {
            if (!registered) {
              return
            }
            registered = false
            const count = customWallets.get(wallet) ?? 0
            if (count > 1) {
              customWallets.set(wallet, count - 1)
            } else {
              customWallets.delete(wallet)
            }
            set({ wallets: listWallets() })
          }
        },

        destroy: () => {
          unsubscribeWalletEvents()
          unsubscribeRegistryEvents()
        },
      }),
      {
        name: storageKey,
        version: 0,
        partialize: (state) => ({
          selectedAccount: state.selectedAccount,
          selectedWalletName: state.selectedWalletName,
        }),

        onRehydrateStorage: () => {
          return async (state, error) => {
            if (error || !state || !autoConnect) {
              return
            }

            const {
              selectedAccount: persistedAccount,
              selectedWalletName: persistedWalletName,
            } = state

            if (!persistedWalletName) {
              return
            }

            const wallets = listWallets()
            const targetWallet = wallets.find(
              (w) => w.name === persistedWalletName
            )

            if (targetWallet && !state.connected) {
              await state.connect(persistedWalletName, {
                silent: true,
                preferredAccount: persistedAccount ?? undefined,
              })
            }
          }
        },
      }
    )
  )

  subscribeToRegistryEvents(store)

  return store
}
