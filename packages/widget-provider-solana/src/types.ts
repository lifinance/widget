import type { SDKProvider } from '@lifi/sdk'
import type { SDKProviderFactory } from '@lifi/widget-provider'
import type { Wallet } from '@wallet-standard/base'
import type { SolanaWalletConnectConfig } from './walletconnect/config.js'

export interface SolanaProviderDeps {
  getWallet: () => Promise<Wallet>
}

export interface SolanaProviderConfig {
  walletConnect?: SolanaWalletConnectConfig | boolean
  sdkProvider?: SDKProvider | SDKProviderFactory<SolanaProviderDeps>
}
