import {
  getTransactionDecoder,
  type ReadonlyUint8Array,
  signBytes,
  verifySignature,
} from '@solana/kit'
import type { Wallet, WalletAccount } from '@wallet-standard/base'
import type {
  StandardConnectFeature,
  StandardDisconnectFeature,
  StandardEventsFeature,
} from '@wallet-standard/features'
import { describe, expect, it, vi } from 'vitest'
import type { ResolvedSolanaWalletConnectConfig } from './config.js'
import {
  createWalletConnectWallet,
  getWalletConnectWallet,
  type WalletConnectFeatureMethods,
  type WalletConnectProvider,
} from './createWalletConnectWallet.js'
import {
  SOLANA_MAINNET,
  SOLANA_MAINNET_DEPRECATED,
  solanaOptionalNamespaces,
  type WalletConnectSession,
} from './session.js'
import {
  buildTransaction,
  newSigner,
  type TestSigner,
} from './transaction.fixtures.js'
import {
  addSignature,
  base58ToBytes,
  bytesToBase58,
  bytesToBase64,
} from './transaction.js'

const config: ResolvedSolanaWalletConnectConfig = {
  projectId: 'project-id',
  customStoragePrefix: 'solana',
}

const ADDRESS_A = '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV'
const ADDRESS_B = 'DRpbCBMxVnDK7maPM5tGv6MvB3v1sRMC86PZ8okm21hy'
const ALL_METHODS = solanaOptionalNamespaces.solana.methods

const solanaSession = (
  addresses: string[],
  {
    chainId = SOLANA_MAINNET,
    methods = ALL_METHODS,
    topic = 'topic',
  }: { chainId?: string; methods?: string[]; topic?: string } = {}
): WalletConnectSession => ({
  topic,
  namespaces: {
    solana: {
      accounts: addresses.map((address) => `${chainId}:${address}`),
      methods,
    },
  },
})

const evmSession: WalletConnectSession = {
  topic: 'evm-topic',
  namespaces: {
    eip155: {
      accounts: ['eip155:1:0x0C12f28E1b2B9A9A1bE0B3Cd0A1A0B5C2D270b92'],
      methods: ['personal_sign'],
    },
  },
}

type Listener = (...args: any[]) => void

const createFakeProvider = (...storedSessions: WalletConnectSession[]) => {
  const listeners = new Map<string, Set<Listener>>()
  /** What the sign client has in storage. The provider uses the first one. */
  const sessions = [...storedSessions]
  const pending: {
    resolve: (session: WalletConnectSession | undefined) => void
    reject: (error: unknown) => void
  }[] = []
  const emit = (event: string, ...args: unknown[]) => {
    for (const listener of listeners.get(event) ?? []) {
      listener(...args)
    }
  }
  const remove = (topic: string | undefined) => {
    const index = sessions.findIndex((session) => session.topic === topic)
    if (index >= 0) {
      sessions.splice(index, 1)
    }
  }
  const provider = {
    session: sessions[0] as WalletConnectSession | undefined,
    client: {
      on: (event: string, listener: Listener) => {
        listeners.set(
          `client:${event}`,
          (listeners.get(`client:${event}`) ?? new Set()).add(listener)
        )
      },
      session: { getAll: () => [...sessions] },
      disconnect: vi.fn(async ({ topic }: { topic: string }) => {
        remove(topic)
      }),
    },
    connect: vi.fn(
      () =>
        new Promise<WalletConnectSession | undefined>((resolve, reject) => {
          pending.push({ resolve, reject })
        })
    ),
    disconnect: vi.fn(async () => {
      remove(provider.session?.topic)
      provider.session = undefined
    }),
    request: vi.fn(),
    on: (event: string, listener: Listener) => {
      listeners.set(event, (listeners.get(event) ?? new Set()).add(listener))
    },
  }
  return {
    provider: provider as typeof provider & WalletConnectProvider,
    sessions,
    emit,
    /** Settles the oldest proposal the wallet has not answered yet. */
    approve: (session: WalletConnectSession) => {
      sessions.push(session)
      provider.session = session
      pending.shift()!.resolve(session)
    },
    reject: (error: unknown) => pending.shift()!.reject(error),
  }
}

type Features = StandardConnectFeature &
  StandardDisconnectFeature &
  StandardEventsFeature &
  WalletConnectFeatureMethods & {
    'solana:signTransaction': {
      signTransaction: (
        ...inputs: { account: WalletAccount; transaction: Uint8Array }[]
      ) => Promise<{ signedTransaction: Uint8Array }[]>
    }
    'solana:signMessage': {
      signMessage: (
        ...inputs: { account: WalletAccount; message: Uint8Array }[]
      ) => Promise<{ signedMessage: Uint8Array; signature: Uint8Array }[]>
    }
  }

const features = (wallet: Wallet) => wallet.features as unknown as Features

const setup = (...storedSessions: WalletConnectSession[]) => {
  const fake = createFakeProvider(...storedSessions)
  const loadProvider = vi.fn(async () => fake.provider)
  const wallet = createWalletConnectWallet(config, loadProvider)
  const connect = features(wallet)['lifi:walletConnect'].connect
  return { ...fake, loadProvider, wallet, connect }
}

/** Lets the wallet reach `provider.connect` before the test answers it. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const connected = async (session: WalletConnectSession) => {
  const context = setup()
  const result = context.connect({ onDisplayUri: () => {} })
  await flush()
  context.approve(session)
  await result
  return context
}

describe('createWalletConnectWallet', () => {
  it('describes a Solana wallet and loads nothing until it connects', () => {
    const { wallet, loadProvider } = setup()

    expect(wallet.name).toBe('WalletConnect')
    expect(wallet.version).toBe('1.0.0')
    expect(wallet.chains).toEqual(['solana:mainnet'])
    expect(wallet.icon.startsWith('data:image/svg+xml;base64,')).toBe(true)
    expect(wallet.accounts).toEqual([])
    expect(Object.keys(wallet.features)).toEqual(
      expect.arrayContaining([
        'standard:connect',
        'standard:disconnect',
        'standard:events',
        'solana:signTransaction',
        'solana:signMessage',
        'lifi:walletConnect',
      ])
    )
    expect(loadProvider).not.toHaveBeenCalled()
  })

  it('returns one wallet for each distinct config', () => {
    const other = { ...config, projectId: 'other-project-id' }
    expect(getWalletConnectWallet(config)).toBe(
      getWalletConnectWallet({ ...config })
    )
    expect(getWalletConnectWallet(config)).not.toBe(
      getWalletConnectWallet(other)
    )
  })
})

describe('silent connect', () => {
  it('restores the stored session without a new proposal', async () => {
    const { connect, provider, wallet } = setup(solanaSession([ADDRESS_A]))

    const { accounts } = await connect({ silent: true })

    expect(accounts.map((account) => account.address)).toEqual([ADDRESS_A])
    expect(wallet.accounts).toEqual(accounts)
    expect(provider.connect).not.toHaveBeenCalled()
  })

  it('rejects when there is no stored session, and proposes nothing', async () => {
    const { connect, provider } = setup()
    const onDisplayUri = vi.fn()

    await expect(connect({ silent: true, onDisplayUri })).rejects.toThrow(
      'No WalletConnect session to restore.'
    )
    expect(provider.connect).not.toHaveBeenCalled()
    expect(onDisplayUri).not.toHaveBeenCalled()
  })

  it('deletes a stored session that has no Solana account', async () => {
    const { connect, provider } = setup(evmSession)

    await expect(connect({ silent: true })).rejects.toThrow(
      'No WalletConnect session to restore.'
    )
    expect(provider.disconnect).toHaveBeenCalledOnce()
  })

  it('does not restore when storage holds more than one session, because it is not known which one the user means', async () => {
    const { connect, provider, sessions, wallet } = setup(
      solanaSession([ADDRESS_A], { topic: 'old' }),
      solanaSession([ADDRESS_B], { topic: 'new' })
    )

    await expect(connect({ silent: true })).rejects.toThrow(
      'No WalletConnect session to restore.'
    )

    expect(sessions).toEqual([])
    expect(wallet.accounts).toEqual([])
    expect(provider.connect).not.toHaveBeenCalled()
  })

  it('tells a restore that could not load WalletConnect apart from a restore that found no session', async () => {
    const loadProvider = vi
      .fn<() => Promise<WalletConnectProvider>>()
      .mockRejectedValue(new Error('Chunk failed to load.'))
    const wallet = createWalletConnectWallet(config, loadProvider)

    await expect(
      features(wallet)['lifi:walletConnect'].connect({ silent: true })
    ).rejects.toMatchObject({
      name: 'WalletConnectUnavailableError',
      cause: new Error('Chunk failed to load.'),
    })
  })

  it('goes through standard:connect too', async () => {
    const { wallet } = setup(solanaSession([ADDRESS_A]))

    const { accounts } = await features(wallet)['standard:connect'].connect({
      silent: true,
    })

    expect(accounts.map((account) => account.address)).toEqual([ADDRESS_A])
  })
})

describe('connect', () => {
  it('fails at once when the host cannot show the pairing URI', async () => {
    const { connect, loadProvider } = setup()

    await expect(connect()).rejects.toThrow('@lifi/wallet-management')
    expect(loadProvider).not.toHaveBeenCalled()
  })

  it('proposes the Solana namespace as optional and reports the pairing URI', async () => {
    const { connect, provider, emit, approve, wallet } = setup()
    const onDisplayUri = vi.fn()

    const result = connect({ onDisplayUri })
    await flush()
    emit('display_uri', 'wc:pairing-uri')
    approve(solanaSession([ADDRESS_A]))
    const { accounts } = await result

    expect(provider.connect).toHaveBeenCalledExactlyOnceWith({
      optionalNamespaces: solanaOptionalNamespaces,
    })
    expect(onDisplayUri).toHaveBeenCalledExactlyOnceWith('wc:pairing-uri')
    expect(accounts).toHaveLength(1)
    expect(accounts[0].address).toBe(ADDRESS_A)
    expect(accounts[0].publicKey).toEqual(base58ToBytes(ADDRESS_A))
    expect(accounts[0].chains).toEqual(['solana:mainnet'])
    expect(accounts[0].features).toEqual([
      'solana:signTransaction',
      'solana:signMessage',
    ])
    expect(wallet.accounts).toEqual(accounts)
  })

  it('returns the connected accounts without a new proposal', async () => {
    const { connect, provider } = await connected(solanaSession([ADDRESS_A]))

    const { accounts } = await connect({ onDisplayUri: () => {} })

    expect(accounts.map((account) => account.address)).toEqual([ADDRESS_A])
    expect(provider.connect).toHaveBeenCalledOnce()
  })

  it('uses the session that a restore found while the explicit connect waited for the provider', async () => {
    const fake = createFakeProvider(solanaSession([ADDRESS_A]))
    let load!: (provider: WalletConnectProvider) => void
    const loadProvider = vi.fn(
      () =>
        new Promise<WalletConnectProvider>((resolve) => {
          load = resolve
        })
    )
    const wallet = createWalletConnectWallet(config, loadProvider)
    const { connect } = features(wallet)['lifi:walletConnect']
    const onDisplayUri = vi.fn()

    const restored = connect({ silent: true })
    const explicit = connect({ onDisplayUri })
    load(fake.provider)

    expect((await restored).accounts[0].address).toBe(ADDRESS_A)
    expect((await explicit).accounts[0].address).toBe(ADDRESS_A)
    expect(fake.provider.connect).not.toHaveBeenCalled()
    expect(fake.provider.disconnect).not.toHaveBeenCalled()
    expect(onDisplayUri).not.toHaveBeenCalled()
  })

  it('passes the error on when WalletConnect does not load for an explicit connect', async () => {
    const loadProvider = vi
      .fn<() => Promise<WalletConnectProvider>>()
      .mockRejectedValue(new Error('Chunk failed to load.'))
    const wallet = createWalletConnectWallet(config, loadProvider)

    await expect(
      features(wallet)['lifi:walletConnect'].connect({ onDisplayUri: () => {} })
    ).rejects.toThrow('Chunk failed to load.')
  })

  it('pairs anew when a session is in storage, and ends that session first', async () => {
    const { connect, provider, sessions, approve } = setup(
      solanaSession([ADDRESS_A], { topic: 'stored' })
    )
    const onDisplayUri = vi.fn()

    const result = connect({ onDisplayUri })
    await flush()
    expect(sessions).toEqual([])
    expect(provider.connect).toHaveBeenCalledOnce()
    approve(solanaSession([ADDRESS_B], { topic: 'fresh' }))
    const { accounts } = await result

    expect(accounts.map((account) => account.address)).toEqual([ADDRESS_B])
  })

  it('does not give the old session back after a disconnect that failed on the relay', async () => {
    const { connect, provider, approve, wallet } = await connected(
      solanaSession([ADDRESS_A], { topic: 'first' })
    )
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    // The relay is down: the session stays in the provider and in storage.
    provider.disconnect.mockRejectedValueOnce(new Error('Relay is down.'))
    await features(wallet)['standard:disconnect'].disconnect()
    expect(provider.session?.topic).toBe('first')

    const onDisplayUri = vi.fn()
    const result = connect({ onDisplayUri })
    await flush()
    expect(provider.connect).toHaveBeenCalledTimes(2)
    approve(solanaSession([ADDRESS_B], { topic: 'second' }))
    const { accounts } = await result

    expect(accounts.map((account) => account.address)).toEqual([ADDRESS_B])
    warn.mockRestore()
  })

  it('ends another stored session after a connect, so that a reload cannot restore the wrong one', async () => {
    const { connect, provider, sessions, approve } = setup()

    const result = connect({ onDisplayUri: () => {} })
    await flush()
    // A session that this wallet never learned of (an old pairing URI that a wallet approved late).
    sessions.push(solanaSession([ADDRESS_A], { topic: 'unknown' }))
    approve(solanaSession([ADDRESS_B], { topic: 'approved' }))
    await result
    await flush()

    expect(provider.client.disconnect).toHaveBeenCalledExactlyOnceWith({
      topic: 'unknown',
      reason: { code: 6000, message: 'User disconnected.' },
    })
    expect(sessions.map((session) => session.topic)).toEqual(['approved'])
  })

  it('rejects a session without a Solana account and deletes it', async () => {
    const { connect, provider, approve, wallet } = setup()

    const result = connect({ onDisplayUri: () => {} })
    await flush()
    approve(evmSession)

    await expect(result).rejects.toThrow(
      'The wallet did not share a Solana account.'
    )
    expect(provider.disconnect).toHaveBeenCalledOnce()
    expect(wallet.accounts).toEqual([])
  })

  it('passes the error of a rejected proposal on', async () => {
    const { connect, reject } = setup()

    const result = connect({ onDisplayUri: () => {} })
    await flush()
    reject(new Error('User rejected.'))

    await expect(result).rejects.toThrow('User rejected.')
  })

  it('can load the provider again after a failed load', async () => {
    const fake = createFakeProvider(solanaSession([ADDRESS_A]))
    const loadProvider = vi
      .fn<() => Promise<WalletConnectProvider>>()
      .mockRejectedValueOnce(new Error('Chunk failed to load.'))
      .mockResolvedValue(fake.provider)
    const wallet = createWalletConnectWallet(config, loadProvider)
    const connect = features(wallet)['lifi:walletConnect'].connect

    await expect(connect({ silent: true })).rejects.toMatchObject({
      name: 'WalletConnectUnavailableError',
    })
    const { accounts } = await connect({ silent: true })

    expect(accounts).toHaveLength(1)
    expect(loadProvider).toHaveBeenCalledTimes(2)
  })
})

describe('cancel', () => {
  it('rejects with the abort reason when the signal is already aborted', async () => {
    const { connect, loadProvider } = setup()
    const controller = new AbortController()
    controller.abort()

    await expect(
      connect({ onDisplayUri: () => {}, signal: controller.signal })
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(loadProvider).not.toHaveBeenCalled()
  })

  it('rejects an aborted signal in a browser without AbortSignal.throwIfAborted', async () => {
    const { connect, loadProvider } = setup()
    const signal = {
      aborted: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as AbortSignal

    await expect(
      connect({ onDisplayUri: () => {}, signal })
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(loadProvider).not.toHaveBeenCalled()
  })

  it('rejects when the signal aborts, and drops a session that the wallet approves later', async () => {
    const { connect, provider, approve, wallet } = setup()
    const controller = new AbortController()

    const result = connect({
      onDisplayUri: () => {},
      signal: controller.signal,
    })
    await flush()
    controller.abort()
    await expect(result).rejects.toMatchObject({ name: 'AbortError' })

    approve(solanaSession([ADDRESS_A]))
    await flush()

    expect(provider.disconnect).toHaveBeenCalledOnce()
    expect(wallet.accounts).toEqual([])
  })

  it('does not report the pairing URI of a cancelled attempt', async () => {
    const { connect, emit } = setup()
    const controller = new AbortController()
    const onDisplayUri = vi.fn()

    const result = connect({ onDisplayUri, signal: controller.signal })
    await flush()
    controller.abort()
    await expect(result).rejects.toMatchObject({ name: 'AbortError' })
    emit('display_uri', 'wc:late-uri')

    expect(onDisplayUri).not.toHaveBeenCalled()
  })

  it('shows the same pairing URI again when the user comes back to a pending proposal', async () => {
    const { connect, provider, emit, approve, wallet } = setup()
    const controller = new AbortController()
    const secondUri = vi.fn()

    const first = connect({
      onDisplayUri: () => {},
      signal: controller.signal,
    })
    await flush()
    emit('display_uri', 'wc:pairing-uri')
    controller.abort()
    await expect(first).rejects.toMatchObject({ name: 'AbortError' })

    const second = connect({ onDisplayUri: secondUri })
    await flush()
    expect(secondUri).toHaveBeenCalledExactlyOnceWith('wc:pairing-uri')
    approve(solanaSession([ADDRESS_B]))
    const { accounts } = await second

    // The relay cannot cancel a proposal. A second one would leave the first
    // open: a wallet could approve it, and this wallet would never know.
    expect(provider.connect).toHaveBeenCalledOnce()
    expect(accounts.map((account) => account.address)).toEqual([ADDRESS_B])
    expect(provider.disconnect).not.toHaveBeenCalled()
    expect(wallet.accounts).toEqual(accounts)
  })

  it('lets a new attempt take over a pending one', async () => {
    const { connect, provider, emit, approve } = setup()
    const firstUri = vi.fn()
    const secondUri = vi.fn()

    const first = connect({ onDisplayUri: firstUri })
    await flush()
    const second = connect({ onDisplayUri: secondUri })
    await expect(first).rejects.toMatchObject({ name: 'AbortError' })
    await flush()
    emit('display_uri', 'wc:pairing-uri')
    approve(solanaSession([ADDRESS_A]))
    await second

    expect(provider.connect).toHaveBeenCalledOnce()
    expect(firstUri).not.toHaveBeenCalled()
    expect(secondUri).toHaveBeenCalledExactlyOnceWith('wc:pairing-uri')
  })

  it('starts a new proposal when the pending one is near its expiry', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const { connect, provider, emit, approve } = setup()
      const controller = new AbortController()
      const secondUri = vi.fn()

      const first = connect({
        onDisplayUri: () => {},
        signal: controller.signal,
      })
      await flush()
      emit('display_uri', 'wc:old-uri')
      controller.abort()
      await expect(first).rejects.toMatchObject({ name: 'AbortError' })

      vi.setSystemTime(Date.now() + 4 * 60 * 1000 + 1)
      const second = connect({ onDisplayUri: secondUri })
      await flush()
      emit('display_uri', 'wc:new-uri')
      approve(solanaSession([ADDRESS_A]))
      approve(solanaSession([ADDRESS_A]))
      await second

      expect(provider.connect).toHaveBeenCalledTimes(2)
      expect(secondUri).toHaveBeenCalledExactlyOnceWith('wc:new-uri')
    } finally {
      vi.useRealTimers()
    }
  })

  it('starts a new proposal after the pending one failed', async () => {
    const { connect, provider, emit, approve, reject } = setup()
    const secondUri = vi.fn()

    const first = connect({ onDisplayUri: () => {} })
    await flush()
    emit('display_uri', 'wc:expired-uri')
    reject(new Error('Proposal expired'))
    await expect(first).rejects.toThrow('Proposal expired')

    const second = connect({ onDisplayUri: secondUri })
    await flush()
    emit('display_uri', 'wc:new-uri')
    approve(solanaSession([ADDRESS_A]))
    await second

    expect(provider.connect).toHaveBeenCalledTimes(2)
    expect(secondUri).toHaveBeenCalledExactlyOnceWith('wc:new-uri')
  })

  it('drops a pending proposal that the wallet approves after a disconnect', async () => {
    const { connect, provider, approve, wallet } = setup()

    const result = connect({ onDisplayUri: () => {} })
    await flush()
    await features(wallet)['standard:disconnect'].disconnect()
    await expect(result).rejects.toMatchObject({ name: 'AbortError' })
    approve(solanaSession([ADDRESS_A]))
    await flush()

    expect(provider.disconnect).toHaveBeenCalledOnce()
    expect(wallet.accounts).toEqual([])
  })
})

describe('session events', () => {
  it('clears the accounts when the wallet ends the session', async () => {
    const { wallet, emit } = await connected(solanaSession([ADDRESS_A]))
    const onChange = vi.fn()
    features(wallet)['standard:events'].on('change', onChange)

    emit('session_delete', { topic: 'topic' })

    expect(wallet.accounts).toEqual([])
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ accounts: [] })
  })

  it('reports the new accounts when the wallet updates the session', async () => {
    const { wallet, emit, provider } = await connected(
      solanaSession([ADDRESS_A])
    )
    const onChange = vi.fn()
    features(wallet)['standard:events'].on('change', onChange)

    provider.session = solanaSession([ADDRESS_B])
    emit('session_update', { topic: 'topic' })

    expect(wallet.accounts.map((account) => account.address)).toEqual([
      ADDRESS_B,
    ])
    expect(onChange).toHaveBeenCalledExactlyOnceWith({
      accounts: wallet.accounts,
    })
  })

  it('clears the accounts when the session expires', async () => {
    const { wallet, emit } = await connected(
      solanaSession([ADDRESS_A], { topic: 'live' })
    )
    const onChange = vi.fn()
    features(wallet)['standard:events'].on('change', onChange)

    emit('client:session_expire', { topic: 'other' })
    expect(wallet.accounts).toHaveLength(1)

    emit('client:session_expire', { topic: 'live' })
    expect(wallet.accounts).toEqual([])
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ accounts: [] })
  })

  it('stops reporting to a listener that unsubscribed', async () => {
    const { wallet, emit } = await connected(solanaSession([ADDRESS_A]))
    const onChange = vi.fn()
    const off = features(wallet)['standard:events'].on('change', onChange)

    off()
    emit('session_delete', { topic: 'topic' })

    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('disconnect', () => {
  it('ends the session and clears the accounts', async () => {
    const { wallet, provider } = await connected(solanaSession([ADDRESS_A]))

    await features(wallet)['standard:disconnect'].disconnect()

    expect(provider.disconnect).toHaveBeenCalledOnce()
    expect(wallet.accounts).toEqual([])
  })

  it('clears the accounts even when the relay call fails', async () => {
    const { wallet, provider } = await connected(solanaSession([ADDRESS_A]))
    provider.disconnect.mockRejectedValueOnce(new Error('Relay is down.'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await features(wallet)['standard:disconnect'].disconnect()

    expect(wallet.accounts).toEqual([])
    warn.mockRestore()
  })

  it('does not load the provider when the wallet never connected', async () => {
    const { wallet, loadProvider } = setup()

    await features(wallet)['standard:disconnect'].disconnect()

    expect(loadProvider).not.toHaveBeenCalled()
  })
})

describe('solana:signTransaction', () => {
  const connectedSigner = async (
    options?: Parameters<typeof solanaSession>[1]
  ) => {
    const signer = await newSigner()
    const context = await connected(solanaSession([signer.address], options))
    return {
      ...context,
      signer,
      account: context.wallet.accounts[0],
      signTransaction: features(context.wallet)['solana:signTransaction']
        .signTransaction,
    }
  }

  const sign = async (signer: TestSigner, messageBytes: ReadonlyUint8Array) =>
    bytesToBase58(await signBytes(signer.keyPair.privateKey, messageBytes))

  it('asks the wallet to sign and puts a detached signature into the transaction', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner()
    const { transaction, bytes } = buildTransaction(0, signer.address)
    provider.request.mockResolvedValueOnce({
      signature: await sign(signer, transaction.messageBytes),
    })

    const [output] = await signTransaction({ account, transaction: bytes })

    expect(provider.request).toHaveBeenCalledExactlyOnceWith(
      {
        method: 'solana_signTransaction',
        params: { transaction: bytesToBase64(bytes), pubkey: signer.address },
      },
      SOLANA_MAINNET
    )
    const signed = getTransactionDecoder().decode(output.signedTransaction)
    expect(
      await verifySignature(
        signer.keyPair.publicKey,
        signed.signatures[signer.address]!,
        signed.messageBytes
      )
    ).toBe(true)
  })

  it('uses the transaction that the wallet returns, which the wallet can have changed', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner()
    const { bytes } = buildTransaction(0, signer.address)
    const changed = buildTransaction(0, signer.address, undefined, [9, 9])
    const signature = await sign(signer, changed.transaction.messageBytes)
    const signedChanged = addSignature(
      changed.bytes,
      signer.address,
      base58ToBytes(signature)
    )
    provider.request.mockResolvedValueOnce({
      signature,
      transaction: bytesToBase64(signedChanged),
    })

    const [output] = await signTransaction({ account, transaction: bytes })

    expect(output.signedTransaction).toEqual(signedChanged)
  })

  it('adds the signature to a returned transaction that does not have it', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner()
    const { bytes } = buildTransaction(0, signer.address)
    const changed = buildTransaction(0, signer.address, undefined, [9, 9])
    provider.request.mockResolvedValueOnce({
      signature: await sign(signer, changed.transaction.messageBytes),
      transaction: bytesToBase64(changed.bytes),
    })

    const [output] = await signTransaction({ account, transaction: bytes })

    const signed = getTransactionDecoder().decode(output.signedTransaction)
    expect(signed.messageBytes).toEqual(changed.transaction.messageBytes)
    expect(
      await verifySignature(
        signer.keyPair.publicKey,
        signed.signatures[signer.address]!,
        signed.messageBytes
      )
    ).toBe(true)
  })

  it('sends the request on the old chain id when the wallet approved only that one', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner({ chainId: SOLANA_MAINNET_DEPRECATED })
    const { transaction, bytes } = buildTransaction(0, signer.address)
    provider.request.mockResolvedValueOnce({
      signature: await sign(signer, transaction.messageBytes),
    })

    await signTransaction({ account, transaction: bytes })

    expect(provider.request.mock.calls[0][1]).toBe(SOLANA_MAINNET_DEPRECATED)
  })

  it('signs several transactions in one request when the wallet supports it', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner()
    const first = buildTransaction(0, signer.address, undefined, [1])
    const second = buildTransaction(0, signer.address, undefined, [2])
    const signedFirst = buildTransaction(0, signer.address, undefined, [3])
    const signedSecond = buildTransaction(0, signer.address, undefined, [4])
    provider.request.mockResolvedValueOnce({
      transactions: [
        bytesToBase64(signedFirst.bytes),
        bytesToBase64(signedSecond.bytes),
      ],
    })

    const outputs = await signTransaction(
      { account, transaction: first.bytes },
      { account, transaction: second.bytes }
    )

    expect(provider.request).toHaveBeenCalledExactlyOnceWith(
      {
        method: 'solana_signAllTransactions',
        params: {
          transactions: [
            bytesToBase64(first.bytes),
            bytesToBase64(second.bytes),
          ],
        },
      },
      SOLANA_MAINNET
    )
    expect(outputs.map((output) => output.signedTransaction)).toEqual([
      signedFirst.bytes,
      signedSecond.bytes,
    ])
  })

  it('rejects when the wallet returns a different number of transactions', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner()
    const { bytes } = buildTransaction(0, signer.address)
    provider.request.mockResolvedValueOnce({
      transactions: [bytesToBase64(bytes)],
    })

    await expect(
      signTransaction(
        { account, transaction: bytes },
        { account, transaction: bytes }
      )
    ).rejects.toThrow('The wallet returned an invalid response.')
  })

  it('signs several transactions one by one when the wallet cannot sign them together', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner({ methods: ['solana_signTransaction'] })
    const first = buildTransaction(0, signer.address, undefined, [1])
    const second = buildTransaction(0, signer.address, undefined, [2])
    provider.request
      .mockResolvedValueOnce({
        signature: await sign(signer, first.transaction.messageBytes),
      })
      .mockResolvedValueOnce({
        signature: await sign(signer, second.transaction.messageBytes),
      })

    const outputs = await signTransaction(
      { account, transaction: first.bytes },
      { account, transaction: second.bytes }
    )

    expect(
      provider.request.mock.calls.map(([args]) => [
        args.method,
        args.params.transaction,
      ])
    ).toEqual([
      ['solana_signTransaction', bytesToBase64(first.bytes)],
      ['solana_signTransaction', bytesToBase64(second.bytes)],
    ])
    expect(
      outputs.map(
        (output) =>
          getTransactionDecoder().decode(output.signedTransaction).messageBytes
      )
    ).toEqual([first.transaction.messageBytes, second.transaction.messageBytes])
  })

  it('rejects before a request when the session does not allow the method', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner({ methods: ['solana_signMessage'] })
    const { bytes } = buildTransaction(0, signer.address)

    await expect(
      signTransaction({ account, transaction: bytes })
    ).rejects.toThrow('solana_signTransaction')
    expect(provider.request).not.toHaveBeenCalled()
  })

  it('rejects an account that is not in the session', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner()
    const { bytes } = buildTransaction(0, signer.address)

    await expect(
      signTransaction({
        account: { ...account, address: ADDRESS_B },
        transaction: bytes,
      })
    ).rejects.toThrow('The account is not part of the WalletConnect session.')
    expect(provider.request).not.toHaveBeenCalled()
  })

  it('rejects a response that has no signature and no transaction', async () => {
    const { provider, signer, account, signTransaction } =
      await connectedSigner()
    const { bytes } = buildTransaction(0, signer.address)
    provider.request.mockResolvedValueOnce({})

    await expect(
      signTransaction({ account, transaction: bytes })
    ).rejects.toThrow('The wallet returned an invalid response.')
  })

  it('rejects when the wallet is not connected', async () => {
    const { wallet } = setup()
    const { bytes } = buildTransaction(0, (await newSigner()).address)

    await expect(
      features(wallet)['solana:signTransaction'].signTransaction({
        account: { address: ADDRESS_A } as WalletAccount,
        transaction: bytes,
      })
    ).rejects.toThrow('WalletConnect is not connected.')
  })

  it('returns nothing for no inputs', async () => {
    const { provider, signTransaction } = await connectedSigner()

    expect(await signTransaction()).toEqual([])
    expect(provider.request).not.toHaveBeenCalled()
  })
})

describe('solana:signMessage', () => {
  it('asks the wallet to sign the message as base58', async () => {
    const { wallet, provider } = await connected(solanaSession([ADDRESS_A]))
    const message = new TextEncoder().encode('Sign in to the app')
    const signature = new Uint8Array(64).fill(7)
    provider.request.mockResolvedValueOnce({
      signature: bytesToBase58(signature),
    })

    const [output] = await features(wallet)['solana:signMessage'].signMessage({
      account: wallet.accounts[0],
      message,
    })

    expect(provider.request).toHaveBeenCalledExactlyOnceWith(
      {
        method: 'solana_signMessage',
        params: { message: bytesToBase58(message), pubkey: ADDRESS_A },
      },
      SOLANA_MAINNET
    )
    expect(output.signedMessage).toEqual(message)
    expect(output.signature).toEqual(signature)
  })

  it('rejects before a request when the session does not allow the method', async () => {
    const { wallet, provider } = await connected(
      solanaSession([ADDRESS_A], { methods: ['solana_signTransaction'] })
    )

    await expect(
      features(wallet)['solana:signMessage'].signMessage({
        account: wallet.accounts[0],
        message: new Uint8Array([1]),
      })
    ).rejects.toThrow('solana_signMessage')
    expect(provider.request).not.toHaveBeenCalled()
  })
})
