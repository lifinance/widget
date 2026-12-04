import {
  type Address,
  getBase58Decoder,
  getBase58Encoder,
  getBase64Decoder,
  getBase64Encoder,
  getTransactionDecoder,
  getTransactionEncoder,
  type SignatureBytes,
} from '@solana/kit'

export const base64ToBytes = (value: string): Uint8Array =>
  new Uint8Array(getBase64Encoder().encode(value))

export const bytesToBase64 = (bytes: Uint8Array): string =>
  getBase64Decoder().decode(bytes)

export const base58ToBytes = (value: string): Uint8Array =>
  new Uint8Array(getBase58Encoder().encode(value))

export const bytesToBase58 = (bytes: Uint8Array): string =>
  getBase58Decoder().decode(bytes)

export const addSignature = (
  transaction: Uint8Array,
  address: string,
  signature: Uint8Array
): Uint8Array => {
  if (signature.length !== 64) {
    throw new Error('The wallet returned an invalid signature.')
  }
  const decoded = getTransactionDecoder().decode(transaction)
  if (!(address in decoded.signatures)) {
    throw new Error('The wallet account is not a signer of this transaction.')
  }
  return new Uint8Array(
    getTransactionEncoder().encode({
      ...decoded,
      signatures: {
        ...decoded.signatures,
        [address as Address]: signature as SignatureBytes,
      },
    })
  )
}

/**
 * For a transaction that the wallet returned. It can come with the signature
 * in place, or without it and with the signature apart.
 */
export const completeSignature = (
  transaction: Uint8Array,
  address: string,
  signature: Uint8Array | undefined
): Uint8Array => {
  if (!signature) {
    return transaction
  }
  const { signatures } = getTransactionDecoder().decode(transaction)
  return address in signatures && signatures[address as Address] === null
    ? addSignature(transaction, address, signature)
    : transaction
}
