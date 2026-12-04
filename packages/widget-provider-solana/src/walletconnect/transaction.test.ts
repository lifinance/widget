import {
  AccountRole,
  type Address,
  address,
  appendTransactionMessageInstruction,
  type Blockhash,
  compileTransaction,
  createTransactionMessage,
  generateKeyPair,
  getAddressFromPublicKey,
  getTransactionDecoder,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  signBytes,
  verifySignature,
} from '@solana/kit'
import { describe, expect, it } from 'vitest'
import {
  addSignature,
  base58ToBytes,
  base64ToBytes,
  bytesToBase58,
  bytesToBase64,
} from './transaction.js'

const SYSTEM_PROGRAM = address('11111111111111111111111111111111')
const blockhash = {
  blockhash: 'EkSnNWid2cvwEVnVx9aBqawnmiCNiDgp3gUdkDPTKN1N' as Blockhash,
  lastValidBlockHeight: 1n,
}

const buildTransaction = async (
  version: 0 | 'legacy',
  feePayer: Address,
  secondSigner?: Address
) => {
  const message = pipe(
    createTransactionMessage({ version }),
    (m) => setTransactionMessageFeePayer(feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) =>
      appendTransactionMessageInstruction(
        {
          programAddress: SYSTEM_PROGRAM,
          accounts: secondSigner
            ? [{ address: secondSigner, role: AccountRole.READONLY_SIGNER }]
            : [],
          data: new Uint8Array([1, 2, 3]),
        },
        m
      )
  )
  const transaction = compileTransaction(message)
  return {
    transaction,
    bytes: new Uint8Array(getTransactionEncoder().encode(transaction)),
  }
}

const newSigner = async () => {
  const keyPair = await generateKeyPair()
  return {
    keyPair,
    address: await getAddressFromPublicKey(keyPair.publicKey),
  }
}

describe('addSignature', () => {
  it.each([0, 'legacy'] as const)(
    'puts the signature in the slot of the signer (%s transaction)',
    async (version) => {
      const signer = await newSigner()
      const { transaction, bytes } = await buildTransaction(
        version,
        signer.address
      )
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
    const { transaction, bytes } = await buildTransaction(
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
    const { bytes } = await buildTransaction(0, signer.address)

    expect(() =>
      addSignature(bytes, stranger.address, new Uint8Array(64))
    ).toThrow('The wallet account is not a signer of this transaction.')
  })

  it('rejects a signature that is not 64 bytes', async () => {
    const signer = await newSigner()
    const { bytes } = await buildTransaction(0, signer.address)

    expect(() =>
      addSignature(bytes, signer.address, new Uint8Array(63))
    ).toThrow('The wallet returned an invalid signature.')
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
