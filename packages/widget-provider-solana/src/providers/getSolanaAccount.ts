import { ChainId, ChainType } from '@lifi/sdk'
import type { Account, WalletConnector } from '@lifi/widget-provider'

interface SolanaAccountState {
  address: string | null
  connected: boolean
  connector: WalletConnector | undefined
}

// The store keeps the saved address while a session restore runs. An address
// alone is not a connection: `status` must change when the restore finishes,
// because consumers watch `status` and not `isConnected`.
export const getSolanaAccount = ({
  address,
  connected,
  connector,
}: SolanaAccountState): Account =>
  address && connected
    ? {
        address,
        chainId: ChainId.SOL,
        chainType: ChainType.SVM,
        connector,
        isConnected: true,
        isConnecting: false,
        isReconnecting: false,
        isDisconnected: false,
        status: 'connected',
      }
    : {
        chainType: ChainType.SVM,
        isConnected: false,
        isConnecting: false,
        isReconnecting: false,
        isDisconnected: true,
        status: 'disconnected',
      }
