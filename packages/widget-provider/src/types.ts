import type { ChainType, ExtendedChain, SDKProvider } from '@lifi/sdk'

export type SDKProviderFactory<TDeps> = (deps: TDeps) => SDKProvider

export type WalletConnector = {
  name: string
  id?: string
  uid?: string
  displayName?: string
  icon?: string
  /** The connector has no modal of its own: `connect` reports a pairing URI through `onDisplayUri`. */
  pairsByUri?: boolean
}

export interface Account {
  id?: string
  name?: string
  address?: string
  addresses?: readonly string[]
  chainId?: number
  chainType: ChainType
  connector?: WalletConnector
  isConnected: boolean
  isConnecting: boolean
  isDisconnected: boolean
  isReconnecting: boolean
  status: 'connected' | 'reconnecting' | 'connecting' | 'disconnected'
}

export interface ConnectOptions {
  /** Receives the pairing URI of a connector that has no modal of its own. */
  onDisplayUri?: (uri: string) => void
  /** Stops a pending connection. */
  signal?: AbortSignal
}

export type WidgetProviderContext = {
  isEnabled: boolean
  isExternalContext: boolean
  isConnected: boolean
  account?: Account
  sdkProvider?: SDKProvider
  installedWallets: WalletConnector[]
  connect: (
    connectorIdOrName: string,
    onSuccess?: (address: string, chainId: number) => void,
    options?: ConnectOptions
  ) => Promise<void>
  disconnect: () => Promise<void>
  refreshWallets?: () => Promise<void>
}

// EVM-specific context extensions
export type EthereumProviderContext = WidgetProviderContext & {
  getBytecode?: (
    chainId: number,
    address: string
  ) => Promise<string | undefined>
  getTransactionCount?: (
    chainId: number,
    address: string
  ) => Promise<number | undefined>
  isDelegationDesignatorCode?: (code?: string) => boolean | undefined
  disableMessageSigning?: boolean
}

export interface WidgetProviderProps {
  forceInternalWalletManagement?: boolean
  isExternalContext?: boolean
  chains: ExtendedChain[]
}
