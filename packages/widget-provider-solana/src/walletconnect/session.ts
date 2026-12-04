import { base58ToBytes } from './transaction.js'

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

// A wallet can key a namespace by a chain id (`solana:5eykt…`) in place of `solana`.
const getSolanaNamespaces = (
  session: WalletConnectSession | undefined
): { accounts: string[]; methods: string[] }[] =>
  Object.entries(session?.namespaces ?? {})
    .filter(([key]) => key === 'solana' || key.startsWith('solana:'))
    .map(([, namespace]) => namespace)

const isSolanaAddress = (address: string): boolean => {
  try {
    return base58ToBytes(address).length === 32
  } catch {
    return false
  }
}

export const getSessionAccounts = (
  session: WalletConnectSession | undefined
): SessionAccount[] => {
  const accounts = new Map<string, string>()
  for (const account of getSolanaNamespaces(session).flatMap(
    (namespace) => namespace.accounts
  )) {
    const [namespace, reference, address] = account.split(':')
    const chainId = `${namespace}:${reference}`
    // An address that does not decode would make each connect and each restore throw.
    if (
      !address ||
      !mainnetChainIds.includes(chainId) ||
      !isSolanaAddress(address)
    ) {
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
): boolean =>
  getSolanaNamespaces(session).some((namespace) =>
    namespace.methods.includes(method)
  )
