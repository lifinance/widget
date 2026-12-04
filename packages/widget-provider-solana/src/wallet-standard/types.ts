import type { Wallet, WalletAccount } from '@wallet-standard/base'
import type { StoreApi, UseBoundStore } from 'zustand'

export interface WalletInfo {
  wallet: Wallet
  name: string
  icon?: string
  installed: boolean
  connectable: boolean
}

export interface AccountInfo {
  address: string
  icon?: string
  raw: WalletAccount
}

export interface WalletStandardConfig {
  namePrefix?: string
  autoConnect?: boolean
}

export interface SolanaWalletStandardProps {
  wallets: WalletInfo[]
  selectedWallet: Wallet | null
  selectedWalletName: string | null
  connected: boolean
  connecting: boolean
  accounts: AccountInfo[]
  selectedAccount: string | null
}

export interface SelectOptions {
  silent?: boolean
  preferredAccount?: string
  /** Receives the pairing URI of a wallet that has no modal of its own. */
  onDisplayUri?: (uri: string) => void
  signal?: AbortSignal
}

export interface SolanaWalletStandardActions {
  connect: (
    walletName: string,
    options?: SelectOptions
  ) => Promise<string | null>
  disconnect: () => Promise<void>
  selectAccount: (address: string) => Promise<void>
  /** Lists a wallet that is not in the Wallet Standard registry. Returns the function that removes it. */
  registerWallet: (wallet: Wallet) => () => void
  destroy: () => void
}

export type SolanaWalletStandardState = SolanaWalletStandardProps &
  SolanaWalletStandardActions

export type WalletStandardStore = UseBoundStore<
  StoreApi<SolanaWalletStandardState>
>
