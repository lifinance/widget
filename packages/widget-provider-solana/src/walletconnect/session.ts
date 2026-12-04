export const SOLANA_MAINNET = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'
// Some wallets (Fireblocks) approve only the id that WalletConnect deprecated.
export const SOLANA_MAINNET_DEPRECATED =
  'solana:4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZ'

const mainnetChainIds: readonly string[] = [
  SOLANA_MAINNET,
  SOLANA_MAINNET_DEPRECATED,
]

export interface SolanaNamespaceProposal {
  chains: string[]
  methods: string[]
  events: string[]
}

// The list that AppKit proposes, which is what wallets are tested against.
export const solanaOptionalNamespaces: { solana: SolanaNamespaceProposal } = {
  solana: {
    chains: [SOLANA_MAINNET, SOLANA_MAINNET_DEPRECATED],
    methods: [
      'solana_signMessage',
      'solana_signTransaction',
      'solana_requestAccounts',
      'solana_getAccounts',
      'solana_signAllTransactions',
      'solana_signAndSendTransaction',
    ],
    events: ['accountsChanged', 'chainChanged'],
  },
}

export interface WalletConnectSession {
  topic: string
  namespaces: Record<string, { accounts: string[]; methods: string[] }>
}

export interface SessionAccount {
  address: string
  chainId: string
}

export const getSessionAccounts = (
  session: WalletConnectSession | undefined
): SessionAccount[] => {
  const accounts = new Map<string, string>()
  for (const account of session?.namespaces.solana?.accounts ?? []) {
    const [namespace, reference, address] = account.split(':')
    const chainId = `${namespace}:${reference}`
    if (!address || !mainnetChainIds.includes(chainId)) {
      continue
    }
    if (accounts.get(address) !== SOLANA_MAINNET) {
      accounts.set(address, chainId)
    }
  }
  return Array.from(accounts, ([address, chainId]) => ({ address, chainId }))
}

export const hasSessionMethod = (
  session: WalletConnectSession | undefined,
  method: string
): boolean => session?.namespaces.solana?.methods.includes(method) ?? false
