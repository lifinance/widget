import { ChainId, ChainType } from '@lifi/sdk'
import { describe, expect, it } from 'vitest'
import { getSolanaAccount } from './getSolanaAccount.js'

const ADDRESS = '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV'
const connector = { name: 'WalletConnect', icon: 'data:image/svg+xml;base64,' }

describe('getSolanaAccount', () => {
  it('reports a connected account', () => {
    expect(
      getSolanaAccount({ address: ADDRESS, connected: true, connector })
    ).toEqual({
      address: ADDRESS,
      chainId: ChainId.SOL,
      chainType: ChainType.SVM,
      connector,
      isConnected: true,
      isConnecting: false,
      isReconnecting: false,
      isDisconnected: false,
      status: 'connected',
    })
  })

  // The store keeps the saved address while a session restore runs. A hook that
  // watches `status` must see a change when the restore finishes.
  it('reports a saved address that is not connected yet as disconnected', () => {
    expect(
      getSolanaAccount({ address: ADDRESS, connected: false, connector })
    ).toEqual({
      chainType: ChainType.SVM,
      isConnected: false,
      isConnecting: false,
      isReconnecting: false,
      isDisconnected: true,
      status: 'disconnected',
    })
  })

  it('reports no address as disconnected', () => {
    expect(
      getSolanaAccount({
        address: null,
        connected: false,
        connector: undefined,
      }).status
    ).toBe('disconnected')
  })
})
