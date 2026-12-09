import { ChainType } from '@lifi/sdk'
import {
  getStellarNetworkPassphrase,
  StellarProvider as StellarSDKProvider,
  type StellarWallet,
} from '@lifi/sdk-provider-stellar'
import { StellarContext } from '@lifi/widget-provider'
import {
  type FC,
  type PropsWithChildren,
  useCallback,
  useMemo,
  useRef,
} from 'react'
import { createSigningMethods } from '../stellar-kit/createSigningMethods.js'
import {
  getStellarWalletsKitStore,
  useStellarWalletsKit,
} from '../stellar-kit/useStellarWalletsKit.js'
import type { StellarProviderConfig } from '../types.js'

interface StellarProviderValuesProps {
  isExternalContext: boolean
  config?: StellarProviderConfig
}

export const StellarProviderValues: FC<
  PropsWithChildren<StellarProviderValuesProps>
> = ({ children, isExternalContext, config }) => {
  const {
    chainId,
    wallets,
    selectedWallet,
    address,
    connected,
    connecting,
    connect,
    disconnect,
    isWalletReachable,
    getWalletNetwork,
    refreshWallets,
  } = useStellarWalletsKit()

  const connector = useMemo(
    () =>
      selectedWallet
        ? {
            id: selectedWallet.id,
            name: selectedWallet.name,
            icon: selectedWallet.icon,
          }
        : undefined,
    [selectedWallet]
  )

  const account = useMemo(
    () =>
      connected && address
        ? {
            address,
            chainId,
            chainType: ChainType.STL,
            connector,
            isConnected: connected,
            isConnecting: connecting,
            isReconnecting: false,
            isDisconnected: false,
            status: 'connected' as const,
          }
        : {
            chainType: ChainType.STL,
            isConnected: false,
            isConnecting: connecting,
            isReconnecting: false,
            isDisconnected: true,
            status: 'disconnected' as const,
          },
    [address, chainId, connected, connecting, connector]
  )

  const addressRef = useRef(address)
  addressRef.current = address

  const sdkProvider = useMemo(() => {
    const getWallet = async (): Promise<StellarWallet> => {
      const walletAddress = addressRef.current
      if (!walletAddress) {
        throw new Error('Wallet not connected')
      }
      // A restored session can outlive the extension that created it. The probe can
      // also time out on a live wallet, so refuse to sign but never tear the session down.
      if (!(await isWalletReachable())) {
        throw new Error('Wallet not connected')
      }
      // The wallet's own network, so the SDK can refuse to sign a route on
      // another one.
      const networkPassphrase = await getWalletNetwork()
      return {
        address: walletAddress,
        networkPassphrase,
        ...createSigningMethods({ walletAddress, networkPassphrase }),
      }
    }
    if (typeof config?.sdkProvider === 'function') {
      return config.sdkProvider({
        getWallet,
        networkPassphrase: getStellarNetworkPassphrase(chainId),
      })
    }
    return config?.sdkProvider ?? StellarSDKProvider({ getWallet })
    // oxlint-disable-next-line react/exhaustive-deps -- of the fields of `config`, the memo reads only `sdkProvider`; it calls `config.sdkProvider(...)` as a method to keep `this`
  }, [config?.sdkProvider, chainId, isWalletReachable, getWalletNetwork])

  const installedWallets = useMemo(
    () =>
      wallets
        .filter((wallet) => wallet.isAvailable)
        .map((wallet) => ({
          id: wallet.id,
          name: wallet.name,
          icon: wallet.icon,
        })),
    [wallets]
  )

  const handleConnect = useCallback(
    async (
      walletId: string,
      onSuccess?: (address: string, chainId: number) => void
    ) => {
      // Errors propagate so the wallet menu can surface a rejected or failed
      // connection instead of closing as if it succeeded.
      const connectedAddress = await connect(walletId)
      if (connectedAddress) {
        onSuccess?.(
          connectedAddress,
          getStellarWalletsKitStore().getState().chainId
        )
      }
    },
    [connect]
  )

  const handleDisconnect = useCallback(async () => {
    await disconnect()
  }, [disconnect])

  const contextValue = useMemo(
    () => ({
      isEnabled: true,
      account,
      sdkProvider,
      installedWallets,
      isConnected: account.isConnected,
      isExternalContext,
      connect: handleConnect,
      disconnect: handleDisconnect,
      refreshWallets,
    }),
    [
      account,
      sdkProvider,
      installedWallets,
      isExternalContext,
      handleConnect,
      handleDisconnect,
      refreshWallets,
    ]
  )

  return <StellarContext value={contextValue}>{children}</StellarContext>
}
