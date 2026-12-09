import type { SDKProvider } from '@lifi/sdk'
import type { StellarWallet } from '@lifi/sdk-provider-stellar'
import type { SDKProviderFactory } from '@lifi/widget-provider'

export interface StellarProviderDeps {
  getWallet: () => Promise<StellarWallet>
  /**
   * @deprecated The network of the connected wallet. The SDK provider no
   * longer needs it: it reads and signs on the network of each route's and
   * token's chain.
   */
  networkPassphrase: string
}

export interface StellarProviderConfig {
  sdkProvider?: SDKProvider | SDKProviderFactory<StellarProviderDeps>
}
