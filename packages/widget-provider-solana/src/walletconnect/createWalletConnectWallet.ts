import type { Wallet, WalletAccount } from '@wallet-standard/base'
import type {
  StandardConnectFeature,
  StandardConnectOutput,
  StandardDisconnectFeature,
  StandardEventsFeature,
  StandardEventsListeners,
} from '@wallet-standard/features'
import type { ResolvedSolanaWalletConnectConfig } from './config.js'
import { walletConnectIcon } from './icon.js'
import { prefixStorage } from './prefixStorage.js'
import {
  getSessionAccounts,
  hasSessionMethod,
  type SessionAccount,
  type SolanaNamespaceProposal,
  solanaOptionalNamespaces,
  type WalletConnectSession,
} from './session.js'
import {
  addSignature,
  base58ToBytes,
  base64ToBytes,
  bytesToBase58,
  bytesToBase64,
  completeSignature,
} from './transaction.js'

export const WalletConnectFeature = 'lifi:walletConnect'

/**
 * The `name` of the error of a silent connect that could not load WalletConnect.
 * It does not mean that the session is gone, so the caller can try again later.
 */
export const WalletConnectUnavailableError = 'WalletConnectUnavailableError'

export interface WalletConnectConnectInput {
  silent?: boolean
  /** Receives the pairing URI. The wallet has no modal of its own. */
  onDisplayUri?: (uri: string) => void
  signal?: AbortSignal
}

export type WalletConnectFeatureMethods = {
  readonly [WalletConnectFeature]: {
    readonly version: '1.0.0'
    readonly connect: (
      input?: WalletConnectConnectInput
    ) => Promise<StandardConnectOutput>
  }
}

/** The part of `UniversalProvider` that the wallet uses. */
export interface WalletConnectProvider {
  /** The session that requests use. At load, it is the first session in storage. */
  session?: WalletConnectSession
  client: {
    on(event: string, listener: (...args: any[]) => void): void
    session: { getAll(): WalletConnectSession[] }
    disconnect(params: {
      topic: string
      reason: { code: number; message: string }
    }): Promise<void>
  }
  connect(params: {
    optionalNamespaces: { solana: SolanaNamespaceProposal }
  }): Promise<WalletConnectSession | undefined>
  disconnect(): Promise<void>
  request<T>(
    args: { method: string; params: object },
    chain: string
  ): Promise<T>
  on(event: string, listener: (...args: unknown[]) => void): void
}

export type LoadWalletConnectProvider = (
  config: ResolvedSolanaWalletConnectConfig
) => Promise<WalletConnectProvider>

interface SignTransactionInput {
  readonly account: WalletAccount
  readonly transaction: Uint8Array
}

interface SignTransactionOutput {
  readonly signedTransaction: Uint8Array
}

interface SignMessageInput {
  readonly account: WalletAccount
  readonly message: Uint8Array
}

interface SignMessageOutput {
  readonly signedMessage: Uint8Array
  readonly signature: Uint8Array
  readonly signatureType: 'ed25519'
}

type WalletConnectWalletFeatures = StandardConnectFeature &
  StandardDisconnectFeature &
  StandardEventsFeature &
  WalletConnectFeatureMethods & {
    readonly 'solana:signTransaction': {
      readonly version: '1.0.0'
      readonly supportedTransactionVersions: readonly ['legacy', 0]
      readonly signTransaction: (
        ...inputs: SignTransactionInput[]
      ) => Promise<SignTransactionOutput[]>
    }
    readonly 'solana:signMessage': {
      readonly version: '1.0.0'
      readonly signMessage: (
        ...inputs: SignMessageInput[]
      ) => Promise<SignMessageOutput[]>
    }
  }

// The only references to the WalletConnect packages: they load on the first connect.
const loadUniversalProvider: LoadWalletConnectProvider = async ({
  projectId,
  metadata,
  relayUrl,
  customStoragePrefix,
}) => {
  const [{ UniversalProvider }, { KeyValueStorage }] = await Promise.all([
    import('@walletconnect/universal-provider'),
    import('@walletconnect/keyvaluestorage'),
  ])
  return UniversalProvider.init({
    projectId,
    metadata,
    relayUrl,
    customStoragePrefix,
    storage: prefixStorage(new KeyValueStorage(), `${customStoragePrefix}:`),
  })
}

const toWalletAccount = ({ address }: SessionAccount): WalletAccount => ({
  address,
  publicKey: base58ToBytes(address),
  chains: ['solana:mainnet'],
  features: ['solana:signTransaction', 'solana:signMessage'],
})

const abortError = (): Error =>
  new DOMException('The connection request was cancelled.', 'AbortError')

const userDisconnected = { code: 6000, message: 'User disconnected.' }

const invalidResponse = (): Error =>
  new Error('The wallet returned an invalid response.')

interface Attempt {
  onDisplayUri: (uri: string) => void
  cancel: (reason?: unknown) => void
}

interface Proposal {
  session: Promise<WalletConnectSession | undefined>
  uri?: string
  createdAt: number
}

// The relay keeps a proposal for 5 minutes. Past this age, a QR code has too little time left.
const PROPOSAL_REUSE_MS = 4 * 60 * 1000

export const createWalletConnectWallet = (
  config: ResolvedSolanaWalletConnectConfig,
  loadProvider: LoadWalletConnectProvider = loadUniversalProvider
): Wallet => {
  let providerPromise: Promise<WalletConnectProvider> | undefined
  let provider: WalletConnectProvider | undefined
  let sessionTopic: string | undefined
  let sessionAccounts: SessionAccount[] = []
  let accounts: readonly WalletAccount[] = []
  let attempt: Attempt | undefined
  let proposal: Proposal | undefined
  const listeners = new Set<StandardEventsListeners['change']>()

  const setSession = (
    session: WalletConnectSession | undefined,
    notify: boolean
  ) => {
    sessionTopic = session?.topic
    sessionAccounts = getSessionAccounts(session)
    accounts = sessionAccounts.map(toWalletAccount)
    if (notify) {
      for (const listener of listeners) {
        listener({ accounts })
      }
    }
  }

  const getProvider = (): Promise<WalletConnectProvider> => {
    providerPromise ??= loadProvider(config).then(
      (loaded) => {
        provider = loaded
        loaded.on('display_uri', (uri) => {
          if (proposal) {
            proposal.uri = uri as string
          }
          attempt?.onDisplayUri(uri as string)
        })
        loaded.on('session_delete', () => setSession(undefined, true))
        loaded.on('session_update', () => setSession(loaded.session, true))
        // The provider does not report an expiry: without this, an expired
        // session would stay shown as connected until each request fails.
        loaded.client.on('session_expire', ({ topic }: { topic: string }) => {
          if (topic === sessionTopic) {
            setSession(undefined, true)
          }
        })
        return loaded
      },
      (error) => {
        providerPromise = undefined
        throw error
      }
    )
    return providerPromise
  }

  const endSession = async (loaded: WalletConnectProvider) => {
    try {
      await loaded.disconnect()
    } catch (error) {
      console.warn('Failed to end the WalletConnect session:', error)
    }
  }

  // The provider restores the first session in storage. A second one (a failed
  // disconnect, or an old pairing URI that a wallet approved late) could come
  // back in place of the one the user means, so only one may stay.
  const endOtherSessions = async (loaded: WalletConnectProvider) => {
    for (const { topic } of loaded.client.session.getAll()) {
      if (topic === loaded.session?.topic) {
        continue
      }
      try {
        await loaded.client.disconnect({ topic, reason: userDisconnected })
      } catch (error) {
        console.warn('Failed to end a stale WalletConnect session:', error)
      }
    }
  }

  const endAllSessions = async (loaded: WalletConnectProvider) => {
    if (loaded.session) {
      await endSession(loaded)
    }
    await endOtherSessions(loaded)
  }

  const isProposalFresh = (): boolean =>
    proposal !== undefined &&
    Date.now() - proposal.createdAt <= PROPOSAL_REUSE_MS

  // The relay cannot cancel a proposal, and a second one would leave the first
  // open: a wallet could still approve it, and this wallet would never know.
  // So a pending proposal is used again until it is near its expiry.
  const getProposal = (loaded: WalletConnectProvider): Proposal => {
    if (proposal && isProposalFresh()) {
      return proposal
    }
    const started: Proposal = {
      session: loaded.connect({ optionalNamespaces: solanaOptionalNamespaces }),
      createdAt: Date.now(),
    }
    proposal = started
    const settle = () => {
      if (proposal === started) {
        proposal = undefined
      }
    }
    started.session.then((session) => {
      settle()
      // The wallet approved after the user left the QR code. Do not keep that session.
      if (!attempt && session && !accounts.length) {
        void endSession(loaded)
      }
    }, settle)
    return started
  }

  const restore = async (): Promise<StandardConnectOutput> => {
    const loaded = await getProvider().catch((cause) => {
      throw Object.assign(new Error('WalletConnect did not load.', { cause }), {
        name: WalletConnectUnavailableError,
      })
    })
    if (loaded.client.session.getAll().length > 1) {
      // It is not known which session the user means, so none is restored.
      await endAllSessions(loaded)
      setSession(undefined, false)
      throw new Error('No WalletConnect session to restore.')
    }
    setSession(loaded.session, false)
    if (!accounts.length) {
      // A session that this wallet cannot use must not come back on each reload.
      if (loaded.session) {
        await endSession(loaded)
      }
      throw new Error('No WalletConnect session to restore.')
    }
    return { accounts }
  }

  const connect = async ({
    silent = false,
    onDisplayUri,
    signal,
  }: WalletConnectConnectInput = {}): Promise<StandardConnectOutput> => {
    // Not `throwIfAborted()`: Safari before 15.4 does not have it.
    if (signal?.aborted) {
      throw signal.reason ?? abortError()
    }
    if (silent) {
      return restore()
    }
    if (accounts.length) {
      return { accounts }
    }
    if (!onDisplayUri) {
      throw new Error(
        'WalletConnect has no view for the pairing URI. Update @lifi/wallet-management to a version that shows it.'
      )
    }

    let cancelled = false
    let rejectCancellation!: (reason: unknown) => void
    const cancellation = new Promise<never>((_, reject) => {
      rejectCancellation = reject
    })
    cancellation.catch(() => {})
    const current: Attempt = {
      onDisplayUri: (uri) => {
        if (!cancelled) {
          onDisplayUri(uri)
        }
      },
      cancel: (reason = abortError()) => {
        cancelled = true
        if (attempt === current) {
          attempt = undefined
        }
        rejectCancellation(reason)
      },
    }
    // One attempt at a time: a new one takes over the pending proposal.
    attempt?.cancel()
    attempt = current
    const onAbort = () => current.cancel(signal?.reason)
    signal?.addEventListener('abort', onAbort, { once: true })

    try {
      const loaded = await Promise.race([getProvider(), cancellation])
      // A restore can finish while this connect waits for the provider.
      if (accounts.length) {
        return { accounts }
      }
      // An explicit connect always pairs anew: a stored session can be one that
      // the user disconnected while the relay did not answer. Not while a
      // proposal is pending: to end a session also expires each pairing.
      if (!isProposalFresh()) {
        await Promise.race([endAllSessions(loaded), cancellation])
      }
      const pending = getProposal(loaded)
      if (pending.uri) {
        current.onDisplayUri(pending.uri)
      }
      setSession(await Promise.race([pending.session, cancellation]), false)
      if (!accounts.length) {
        await endSession(loaded)
        throw new Error('The wallet did not share a Solana account.')
      }
      void endOtherSessions(loaded)
      return { accounts }
    } finally {
      signal?.removeEventListener('abort', onAbort)
      if (attempt === current) {
        attempt = undefined
      }
    }
  }

  const disconnect = async (): Promise<void> => {
    attempt?.cancel()
    if (provider?.session) {
      await endSession(provider)
    }
    setSession(undefined, accounts.length > 0)
  }

  const requireSession = () => {
    if (!provider?.session || !sessionAccounts.length) {
      throw new Error('WalletConnect is not connected.')
    }
    return { loaded: provider, session: provider.session }
  }

  const requireSigner = ({ address }: WalletAccount): SessionAccount => {
    const signer = sessionAccounts.find(
      (account) => account.address === address
    )
    if (!signer) {
      throw new Error('The account is not part of the WalletConnect session.')
    }
    return signer
  }

  const requireMethod = (session: WalletConnectSession, method: string) => {
    if (!hasSessionMethod(session, method)) {
      throw new Error(
        `The wallet does not support ${method} over WalletConnect.`
      )
    }
  }

  const signTransaction = async (
    ...inputs: SignTransactionInput[]
  ): Promise<SignTransactionOutput[]> => {
    if (!inputs.length) {
      return []
    }
    const { loaded, session } = requireSession()
    const signers = inputs.map(({ account }) => requireSigner(account))
    const [first] = signers

    if (
      inputs.length > 1 &&
      hasSessionMethod(session, 'solana_signAllTransactions') &&
      signers.every(({ address }) => address === first.address)
    ) {
      const result = await loaded.request<{ transactions?: string[] }>(
        {
          method: 'solana_signAllTransactions',
          params: {
            transactions: inputs.map(({ transaction }) =>
              bytesToBase64(transaction)
            ),
          },
        },
        first.chainId
      )
      if (result?.transactions?.length !== inputs.length) {
        throw invalidResponse()
      }
      return result.transactions.map((transaction) => ({
        signedTransaction: base64ToBytes(transaction),
      }))
    }

    requireMethod(session, 'solana_signTransaction')
    const outputs: SignTransactionOutput[] = []
    for (const [index, { transaction }] of inputs.entries()) {
      const { address, chainId } = signers[index]
      const result = await loaded.request<{
        signature?: string
        transaction?: string
      }>(
        {
          method: 'solana_signTransaction',
          params: { transaction: bytesToBase64(transaction), pubkey: address },
        },
        chainId
      )
      // A custody wallet can change the transaction before it signs (durable
      // nonce), so its transaction wins over a signature for the bytes we sent.
      if (result?.transaction) {
        outputs.push({
          signedTransaction: completeSignature(
            base64ToBytes(result.transaction),
            address,
            result.signature ? base58ToBytes(result.signature) : undefined
          ),
        })
      } else if (result?.signature) {
        outputs.push({
          signedTransaction: addSignature(
            transaction,
            address,
            base58ToBytes(result.signature)
          ),
        })
      } else {
        throw invalidResponse()
      }
    }
    return outputs
  }

  const signMessage = async (
    ...inputs: SignMessageInput[]
  ): Promise<SignMessageOutput[]> => {
    if (!inputs.length) {
      return []
    }
    const { loaded, session } = requireSession()
    const signers = inputs.map(({ account }) => requireSigner(account))
    requireMethod(session, 'solana_signMessage')

    const outputs: SignMessageOutput[] = []
    for (const [index, { message }] of inputs.entries()) {
      const { address, chainId } = signers[index]
      const result = await loaded.request<{ signature?: string }>(
        {
          method: 'solana_signMessage',
          params: { message: bytesToBase58(message), pubkey: address },
        },
        chainId
      )
      if (!result?.signature) {
        throw invalidResponse()
      }
      outputs.push({
        signedMessage: message,
        signature: base58ToBytes(result.signature),
        signatureType: 'ed25519',
      })
    }
    return outputs
  }

  const features: WalletConnectWalletFeatures = {
    'standard:connect': {
      version: '1.0.0',
      connect: (input) => connect({ silent: input?.silent }),
    },
    'standard:disconnect': { version: '1.0.0', disconnect },
    'standard:events': {
      version: '1.0.0',
      on: (_event, listener) => {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      },
    },
    'solana:signTransaction': {
      version: '1.0.0',
      supportedTransactionVersions: ['legacy', 0],
      signTransaction,
    },
    'solana:signMessage': { version: '1.0.0', signMessage },
    [WalletConnectFeature]: { version: '1.0.0', connect },
  }

  return {
    version: '1.0.0',
    name: 'WalletConnect',
    icon: walletConnectIcon,
    chains: ['solana:mainnet'],
    features,
    get accounts() {
      return accounts
    },
  }
}

const wallets = new Map<string, Wallet>()

/** One wallet for each distinct config, so that a re-render keeps the session. */
export const getWalletConnectWallet = (
  config: ResolvedSolanaWalletConnectConfig
): Wallet => {
  const key = JSON.stringify(config)
  let wallet = wallets.get(key)
  if (!wallet) {
    wallet = createWalletConnectWallet(config)
    wallets.set(key, wallet)
  }
  return wallet
}
