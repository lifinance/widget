import { describe, expect, it } from 'vitest'
import { WalletTagType } from '../types/walletTagType.js'
import { getConnectorTagType } from './walletTags.js'

describe('getConnectorTagType', () => {
  it.each(['walletConnect', 'WalletConnect-SVM', 'WalletConnect-TVM'])(
    'tags the WalletConnect connector %s as a QR code wallet',
    (connectorId) => {
      expect(getConnectorTagType(connectorId, false)).toBe(WalletTagType.QrCode)
    }
  )

  it('tags a connected WalletConnect connector as connected', () => {
    expect(getConnectorTagType('WalletConnect-SVM', true)).toBe(
      WalletTagType.Connected
    )
  })

  it('tags another wallet as installed', () => {
    expect(getConnectorTagType('Phantom-SVM', false)).toBe(
      WalletTagType.Installed
    )
  })
})
