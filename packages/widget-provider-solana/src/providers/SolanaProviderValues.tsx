import { ChainId, ChainType } from '@lifi/sdk'
import { SolanaProvider as SolanaSDKProvider } from '@lifi/sdk-provider-solana'
import { type ConnectOptions, SolanaContext } from '@lifi/widget-provider'
import {
  type FC,
  type PropsWithChildren,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react'
import { useWalletAccount } from '../hooks/useWalletAccount.js'
import type { SolanaProviderConfig } from '../types.js'
import { useSolanaWalletStandard as useWallet } from '../wallet-standard/useSolanaWalletStandard.js'
import { resolveSolanaWalletConnectConfig } from '../walletconnect/config.js'
import {
  getWalletConnectWallet,
  WalletConnectFeature,
} from '../walletconnect/createWalletConnectWallet.js'

interface SolanaProviderValuesProps {
  isExternalContext: boolean
  config?: SolanaProviderConfig
}

export const SolanaProviderValues: FC<
  PropsWithChildren<SolanaProviderValuesProps>
> = ({ children, isExternalContext, config }) => {
  const {
    wallets,
    selectedWallet: currentWallet,
    connect,
    disconnect,
    connected,
    registerWallet,
  } = useWallet()

  // One wallet for each distinct config: a new config object with the same
  // values must not replace the wallet, or the session would be lost.
  const walletConnectWallet = useMemo(() => {
    const walletConnect = resolveSolanaWalletConnectConfig(
      config?.walletConnect
    )
    return walletConnect ? getWalletConnectWallet(walletConnect) : undefined
  }, [config?.walletConnect])

  useEffect(
    () =>
      walletConnectWallet ? registerWallet(walletConnectWallet) : undefined,
    [walletConnectWallet, registerWallet]
  )

  const { address: accountAddress } = useWalletAccount()

  const connector = useMemo(
    () =>
      currentWallet
        ? { name: currentWallet.name, icon: currentWallet.icon }
        : undefined,
    [currentWallet]
  )

  const account = useMemo(
    () =>
      accountAddress
        ? {
            address: accountAddress,
            chainId: ChainId.SOL,
            chainType: ChainType.SVM,
            connector,
            isConnected: connected,
            isConnecting: false,
            isReconnecting: false,
            isDisconnected: false,
            status: 'connected' as const,
          }
        : {
            chainType: ChainType.SVM,
            isConnected: false,
            isConnecting: false,
            isReconnecting: false,
            isDisconnected: true,
            status: 'disconnected' as const,
          },
    [accountAddress, connected, connector]
  )

  const isConnected = account.isConnected

  const walletRef = useRef(currentWallet)
  walletRef.current = currentWallet

  const sdkProvider = useMemo(() => {
    const getWallet = async () => {
      if (!walletRef.current) {
        throw new Error('Wallet not connected')
      }
      return walletRef.current
    }
    if (typeof config?.sdkProvider === 'function') {
      return config.sdkProvider({ getWallet })
    }
    return config?.sdkProvider ?? SolanaSDKProvider({ getWallet })
    // oxlint-disable-next-line react/exhaustive-deps -- of the fields of `config`, the memo reads only `sdkProvider`; it calls `config.sdkProvider(...)` as a method to keep `this`
  }, [config?.sdkProvider])

  // Convert Wallet Standard wallets to a format the UI expects
  const installedWallets = useMemo(
    () =>
      wallets
        .filter((wallet) => wallet.installed && wallet.connectable)
        .map((wallet) => ({
          name: wallet.name,
          icon: wallet.icon,
          wallet: wallet.wallet,
          ...(WalletConnectFeature in wallet.wallet.features && {
            pairsByUri: true,
          }),
        })),
    [wallets]
  )

  const handleConnect = useCallback(
    async (
      walletName: string,
      onSuccess?: (address: string, chainId: number) => void,
      options?: ConnectOptions
    ) => {
      const address = await connect(walletName, options)
      if (address) {
        onSuccess?.(address, ChainId.SOL)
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
      isConnected,
      isExternalContext,
      connect: handleConnect,
      disconnect: handleDisconnect,
    }),
    [
      account,
      sdkProvider,
      installedWallets,
      isConnected,
      isExternalContext,
      handleConnect,
      handleDisconnect,
    ]
  )

  return <SolanaContext value={contextValue}>{children}</SolanaContext>
}
