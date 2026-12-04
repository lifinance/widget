import { describe, expect, it } from 'vitest'
import { resolveSolanaWalletConnectConfig } from './config.js'

describe('resolveSolanaWalletConnectConfig', () => {
  it('returns undefined when disabled', () => {
    expect(resolveSolanaWalletConnectConfig(undefined)).toBeUndefined()
    expect(resolveSolanaWalletConnectConfig(false)).toBeUndefined()
  })

  it('defaults to the shared project id and the solana storage prefix', () => {
    expect(resolveSolanaWalletConnectConfig(true)).toEqual({
      projectId: '5432e3507d41270bee46b7b85bbc2ef8',
      customStoragePrefix: 'solana',
    })
  })

  it('keeps the project id, metadata and relay url of a config object', () => {
    const metadata = {
      name: 'App',
      description: 'An app',
      url: 'https://app.example',
      icons: ['https://app.example/icon.svg'],
    }
    expect(
      resolveSolanaWalletConnectConfig({
        projectId: 'my-project-id',
        metadata,
        relayUrl: 'wss://relay.example',
      })
    ).toEqual({
      projectId: 'my-project-id',
      metadata,
      relayUrl: 'wss://relay.example',
      customStoragePrefix: 'solana',
    })
  })

  it('uses the default project id when the config object has none', () => {
    expect(resolveSolanaWalletConnectConfig({})?.projectId).toBe(
      '5432e3507d41270bee46b7b85bbc2ef8'
    )
  })

  it('forces the solana storage prefix even when overridden', () => {
    const config = { customStoragePrefix: 'evm' } as never
    expect(resolveSolanaWalletConnectConfig(config)?.customStoragePrefix).toBe(
      'solana'
    )
  })
})
