import { describe, expect, it } from 'vitest'
import {
  getSessionAccounts,
  hasSessionMethod,
  SOLANA_MAINNET,
  SOLANA_MAINNET_DEPRECATED,
  solanaOptionalNamespaces,
  type WalletConnectSession,
} from './session.js'

const ADDRESS_A = '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV'
const ADDRESS_B = 'DRpbCBMxVnDK7maPM5tGv6MvB3v1sRMC86PZ8okm21hy'

const session = (
  namespaces: WalletConnectSession['namespaces']
): WalletConnectSession => ({ topic: 'topic', namespaces })

describe('solanaOptionalNamespaces', () => {
  it('proposes both mainnet chain ids, so a wallet that knows only the old one can approve', () => {
    expect(solanaOptionalNamespaces.solana.chains).toEqual([
      'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
      'solana:4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZ',
    ])
  })

  it('proposes the sign methods', () => {
    expect(solanaOptionalNamespaces.solana.methods).toEqual(
      expect.arrayContaining([
        'solana_signTransaction',
        'solana_signAllTransactions',
        'solana_signMessage',
      ])
    )
  })
})

describe('getSessionAccounts', () => {
  it('returns no accounts without a session', () => {
    expect(getSessionAccounts(undefined)).toEqual([])
  })

  it('returns one account on the current chain id when the wallet approved both ids', () => {
    expect(
      getSessionAccounts(
        session({
          solana: {
            accounts: [
              `${SOLANA_MAINNET_DEPRECATED}:${ADDRESS_A}`,
              `${SOLANA_MAINNET}:${ADDRESS_A}`,
            ],
            methods: [],
          },
        })
      )
    ).toEqual([{ address: ADDRESS_A, chainId: SOLANA_MAINNET }])
  })

  it('keeps the old chain id when the wallet approved only that one', () => {
    expect(
      getSessionAccounts(
        session({
          solana: {
            accounts: [`${SOLANA_MAINNET_DEPRECATED}:${ADDRESS_A}`],
            methods: [],
          },
        })
      )
    ).toEqual([{ address: ADDRESS_A, chainId: SOLANA_MAINNET_DEPRECATED }])
  })

  it('ignores accounts on other solana networks', () => {
    expect(
      getSessionAccounts(
        session({
          solana: {
            accounts: [
              `solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1:${ADDRESS_A}`,
              `${SOLANA_MAINNET}:${ADDRESS_B}`,
            ],
            methods: [],
          },
        })
      )
    ).toEqual([{ address: ADDRESS_B, chainId: SOLANA_MAINNET }])
  })

  it('ignores accounts of other namespaces', () => {
    expect(
      getSessionAccounts(
        session({
          eip155: {
            accounts: ['eip155:1:0x0C12f28E1b2B9A9A1bE0B3Cd0A1A0B5C2D270b92'],
            methods: [],
          },
        })
      )
    ).toEqual([])
  })

  it('keeps the order of the session for several addresses', () => {
    expect(
      getSessionAccounts(
        session({
          solana: {
            accounts: [
              `${SOLANA_MAINNET}:${ADDRESS_B}`,
              `${SOLANA_MAINNET}:${ADDRESS_A}`,
            ],
            methods: [],
          },
        })
      ).map((account) => account.address)
    ).toEqual([ADDRESS_B, ADDRESS_A])
  })

  it('ignores a malformed account id', () => {
    expect(
      getSessionAccounts(
        session({ solana: { accounts: [`${SOLANA_MAINNET}:`], methods: [] } })
      )
    ).toEqual([])
  })
})

describe('hasSessionMethod', () => {
  it('reads the methods of the solana namespace only', () => {
    const value = session({
      solana: { accounts: [], methods: ['solana_signTransaction'] },
      eip155: { accounts: [], methods: ['solana_signAllTransactions'] },
    })
    expect(hasSessionMethod(value, 'solana_signTransaction')).toBe(true)
    expect(hasSessionMethod(value, 'solana_signAllTransactions')).toBe(false)
    expect(hasSessionMethod(undefined, 'solana_signTransaction')).toBe(false)
  })
})
