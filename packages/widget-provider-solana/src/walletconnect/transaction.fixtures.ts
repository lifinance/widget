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
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Transaction,
} from '@solana/kit'

const SYSTEM_PROGRAM = address('11111111111111111111111111111111')
const blockhash = {
  blockhash: 'EkSnNWid2cvwEVnVx9aBqawnmiCNiDgp3gUdkDPTKN1N' as Blockhash,
  lastValidBlockHeight: 1n,
}

export interface TestSigner {
  keyPair: CryptoKeyPair
  address: Address
}

export const newSigner = async (): Promise<TestSigner> => {
  const keyPair = await generateKeyPair()
  return {
    keyPair,
    address: await getAddressFromPublicKey(keyPair.publicKey),
  }
}

export const buildTransaction = (
  version: 0 | 'legacy',
  feePayer: Address,
  secondSigner?: Address,
  data: number[] = [1, 2, 3]
): { transaction: Transaction; bytes: Uint8Array } => {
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
          data: new Uint8Array(data),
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
