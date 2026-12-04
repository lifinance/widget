export interface SolanaWalletConnectMetadata {
  name: string
  description: string
  url: string
  icons: string[]
}

export interface SolanaWalletConnectConfig {
  projectId?: string
  metadata?: SolanaWalletConnectMetadata
  relayUrl?: string
}

export interface ResolvedSolanaWalletConnectConfig extends SolanaWalletConnectConfig {
  projectId: string
  customStoragePrefix: 'solana'
}

// Shared with the EVM and Tron providers so `walletConnect: true` works with no setup.
const defaultProjectId = '5432e3507d41270bee46b7b85bbc2ef8'

export const resolveSolanaWalletConnectConfig = (
  walletConnect: SolanaWalletConnectConfig | boolean | undefined
): ResolvedSolanaWalletConnectConfig | undefined => {
  if (!walletConnect) {
    return undefined
  }
  const config = walletConnect === true ? undefined : walletConnect
  return {
    ...config,
    projectId: config?.projectId ?? defaultProjectId,
    // Forced last: isolates Solana's WC session from the EVM and Tron ones (shared project id).
    customStoragePrefix: 'solana',
  }
}
