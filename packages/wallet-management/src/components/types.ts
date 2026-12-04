import type { WalletConnector } from '@lifi/widget-provider'
import type { WalletTagType } from '../types/walletTagType.js'

export interface WalletListItemButtonProps {
  ecosystemSelection?: boolean
  tagType?: WalletTagType
  connector: WalletConnector
  onNotInstalled?(connector: WalletConnector): void
  onConnected?(): void
  /** `cancel` stops the attempt when the connector supports it. */
  onConnecting?(cancel?: () => void): void
  onDisplayUri?(uri: string): void
  onError?(error: unknown): void
}
