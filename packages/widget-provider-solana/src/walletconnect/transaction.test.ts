import { getTransactionDecoder, signBytes, verifySignature } from '@solana/kit'
import { describe, expect, it } from 'vitest'
import { buildTransaction, newSigner } from './transaction.fixtures.js'
import {
  addSignature,
  base58ToBytes,
  base64ToBytes,
  bytesToBase58,
  bytesToBase64,
  completeSignature,
} from './transaction.js'

describe('addSignature', () => {
  it.each([0, 'legacy'] as const)(
    'puts the signature in the slot of the signer (%s transaction)',
    async (version) => {
      const signer = await newSigner()
      const { transaction, bytes } = buildTransaction(version, signer.address)
      const signature = await signBytes(
        signer.keyPair.privateKey,
        transaction.messageBytes
      )

      const signed = getTransactionDecoder().decode(
        addSignature(bytes, signer.address, signature)
      )

      expect(signed.messageBytes).toEqual(transaction.messageBytes)
      expect(
        await verifySignature(
          signer.keyPair.publicKey,
          signed.signatures[signer.address]!,
          signed.messageBytes
        )
      ).toBe(true)
    }
  )

  it('leaves the slot of another signer as it was', async () => {
    const feePayer = await newSigner()
    const other = await newSigner()
    const { transaction, bytes } = buildTransaction(
      0,
      feePayer.address,
      other.address
    )
    const signature = await signBytes(
      other.keyPair.privateKey,
      transaction.messageBytes
    )

    const signed = getTransactionDecoder().decode(
      addSignature(bytes, other.address, signature)
    )

    expect(Object.keys(signed.signatures)).toEqual([
      feePayer.address,
      other.address,
    ])
    expect(signed.signatures[feePayer.address]).toBeNull()
    expect(signed.signatures[other.address]).toEqual(signature)
  })

  it('rejects an account that is not a signer of the transaction', async () => {
    const signer = await newSigner()
    const stranger = await newSigner()
    const { bytes } = buildTransaction(0, signer.address)

    expect(() =>
      addSignature(bytes, stranger.address, new Uint8Array(64))
    ).toThrow('The wallet account is not a signer of this transaction.')
  })

  it('rejects a signature that is not 64 bytes', async () => {
    const signer = await newSigner()
    const { bytes } = buildTransaction(0, signer.address)

    expect(() =>
      addSignature(bytes, signer.address, new Uint8Array(63))
    ).toThrow('The wallet returned an invalid signature.')
  })
})

describe('completeSignature', () => {
  it('fills the signer slot of a transaction that the wallet returned without the signature', async () => {
    const signer = await newSigner()
    const { transaction, bytes } = buildTransaction(0, signer.address)
    const signature = await signBytes(
      signer.keyPair.privateKey,
      transaction.messageBytes
    )

    const signed = getTransactionDecoder().decode(
      completeSignature(bytes, signer.address, signature)
    )

    expect(signed.signatures[signer.address]).toEqual(signature)
  })

  it('keeps a signature that the transaction already has', async () => {
    const signer = await newSigner()
    const { transaction, bytes } = buildTransaction(0, signer.address)
    const signature = await signBytes(
      signer.keyPair.privateKey,
      transaction.messageBytes
    )
    const signedBytes = addSignature(bytes, signer.address, signature)

    expect(
      completeSignature(signedBytes, signer.address, new Uint8Array(64))
    ).toEqual(signedBytes)
  })

  it('returns the transaction as it is when there is no signature to add', async () => {
    const signer = await newSigner()
    const { bytes } = buildTransaction(0, signer.address)

    expect(completeSignature(bytes, signer.address, undefined)).toEqual(bytes)
  })

  it('returns the transaction as it is when the account is not one of its signers', async () => {
    const signer = await newSigner()
    const stranger = await newSigner()
    const { bytes } = buildTransaction(0, signer.address)

    expect(
      completeSignature(bytes, stranger.address, new Uint8Array(64))
    ).toEqual(bytes)
  })
})

describe('encoding helpers', () => {
  it('round-trips base64', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255])
    expect(bytesToBase64(bytes)).toBe('AAEC+v8=')
    expect(base64ToBytes('AAEC+v8=')).toEqual(bytes)
  })

  it('round-trips base58', () => {
    const bytes = new Uint8Array([0, 0, 1, 2, 3])
    expect(base58ToBytes(bytesToBase58(bytes))).toEqual(bytes)
    expect(bytesToBase58(new Uint8Array(32))).toBe(
      '11111111111111111111111111111111'
    )
  })
})
