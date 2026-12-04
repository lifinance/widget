import { describe, expect, it } from 'vitest'
import { walletMenuReducer, type WalletMenuState } from './walletMenuReducer.js'

const withError: WalletMenuState = {
  view: 'wallet-list',
  error: { walletName: 'Varial', message: 'm' },
}

describe('walletMenuReducer', () => {
  it('keeps the connecting view while a request is pending', () => {
    // viem keeps "already pending" in message only; shortMessage is generic.
    const pending = Object.assign(
      new Error("Request of type 'wallet_requestPermissions' already pending"),
      { shortMessage: 'Requested resource not available.' }
    )

    expect(
      walletMenuReducer(
        { view: 'connecting', selectedWalletId: 'metaMask' },
        {
          type: 'HANDLE_ERROR',
          id: 'metaMask',
          walletName: 'MetaMask',
          error: pending,
        }
      )
    ).toEqual({ view: 'connecting', selectedWalletId: 'metaMask' })
  })

  it('returns to the list with the error', () => {
    expect(
      walletMenuReducer(
        { view: 'connecting', selectedWalletId: 'varial' },
        {
          type: 'HANDLE_ERROR',
          id: 'varial',
          walletName: 'Varial',
          error: { code: -4, message: 'The user rejected this request.' },
        }
      )
    ).toEqual({
      view: 'wallet-list',
      selectedWalletId: 'varial',
      error: {
        walletName: 'Varial',
        message: 'The user rejected this request.',
      },
    })
  })

  it('ignores an error from a wallet the user left for another wallet', () => {
    const connecting: WalletMenuState = {
      view: 'connecting',
      selectedWalletId: 'xbull',
    }

    expect(
      walletMenuReducer(connecting, {
        type: 'HANDLE_ERROR',
        id: 'varial',
        walletName: 'Varial',
        error: { code: -4, message: 'The user rejected this request.' },
      })
    ).toBe(connecting)
  })

  it('shows the error of the first request after a second click is pending', () => {
    const pending = new Error(
      "Request of type 'wallet_requestPermissions' already pending"
    )
    const afterSecondClick = walletMenuReducer(
      { view: 'connecting', selectedWalletId: 'metaMask' },
      {
        type: 'HANDLE_ERROR',
        id: 'metaMask',
        walletName: 'MetaMask',
        error: pending,
      }
    )

    expect(
      walletMenuReducer(afterSecondClick, {
        type: 'HANDLE_ERROR',
        id: 'metaMask',
        walletName: 'MetaMask',
        error: new Error('User rejected the request.'),
      })
    ).toEqual({
      view: 'wallet-list',
      selectedWalletId: 'metaMask',
      error: { walletName: 'MetaMask', message: 'User rejected the request.' },
    })
  })

  it('shows an error that arrives on the wallet list', () => {
    expect(
      walletMenuReducer(
        { view: 'wallet-list' },
        {
          type: 'HANDLE_ERROR',
          id: 'varial',
          walletName: 'Varial',
          error: new Error('Closed'),
        }
      ).error
    ).toEqual({ walletName: 'Varial', message: 'Closed' })
  })

  it('stores no message when the error has none', () => {
    expect(
      walletMenuReducer(
        { view: 'connecting' },
        { type: 'HANDLE_ERROR', id: 'x', walletName: 'X', error: {} }
      ).error
    ).toEqual({ walletName: 'X', message: undefined })
  })

  it('clears the error on a new connect', () => {
    expect(
      walletMenuReducer(withError, { type: 'SHOW_CONNECTING', id: 'xbull' })
        .error
    ).toBeUndefined()
  })

  it('clears the error on the ecosystem view', () => {
    expect(
      walletMenuReducer(withError, {
        type: 'SHOW_MULTI_ECOSYSTEM',
        id: 'phantom',
      }).error
    ).toBeUndefined()
  })

  it('keeps the error when it only shows the list', () => {
    expect(
      walletMenuReducer(withError, { type: 'SHOW_WALLET_LIST' }).error
    ).toEqual({ walletName: 'Varial', message: 'm' })
  })

  describe('pairing by URI', () => {
    const connecting: WalletMenuState = {
      view: 'connecting',
      selectedWalletId: 'walletConnect',
      pairing: true,
    }
    const pairing: WalletMenuState = { ...connecting, pairingUri: 'wc:uri' }

    it('marks the connecting view of a connector that pairs by URI, so the view can show a placeholder before the URI comes', () => {
      expect(
        walletMenuReducer(
          { view: 'wallet-list' },
          { type: 'SHOW_CONNECTING', id: 'walletConnect', pairing: true }
        )
      ).toEqual(connecting)
    })

    it('does not mark the connecting view of another connector', () => {
      expect(
        walletMenuReducer(
          { view: 'wallet-list' },
          { type: 'SHOW_CONNECTING', id: 'metaMask' }
        )
      ).toEqual({ view: 'connecting', selectedWalletId: 'metaMask' })
    })

    it('shows the pairing URI of the wallet that is connecting', () => {
      expect(
        walletMenuReducer(connecting, {
          type: 'SHOW_PAIRING_URI',
          id: 'walletConnect',
          uri: 'wc:uri',
        })
      ).toEqual(pairing)
    })

    it('ignores the pairing URI of a wallet the user left for another wallet', () => {
      expect(
        walletMenuReducer(
          { view: 'connecting', selectedWalletId: 'metaMask' },
          { type: 'SHOW_PAIRING_URI', id: 'walletConnect', uri: 'wc:uri' }
        )
      ).toEqual({ view: 'connecting', selectedWalletId: 'metaMask' })
    })

    it.each(['wallet-list', 'multi-ecosystem'] as const)(
      'ignores a pairing URI that arrives on the %s view',
      (view) => {
        const state: WalletMenuState = {
          view,
          selectedWalletId: 'walletConnect',
        }
        expect(
          walletMenuReducer(state, {
            type: 'SHOW_PAIRING_URI',
            id: 'walletConnect',
            uri: 'wc:uri',
          })
        ).toBe(state)
      }
    )

    // The view that closes stays on screen for the animation: it must not change.
    it('keeps the pairing view while it closes on Back to the list', () => {
      expect(walletMenuReducer(pairing, { type: 'SHOW_WALLET_LIST' })).toEqual({
        ...pairing,
        view: 'wallet-list',
      })
    })

    it('keeps the pairing view while it closes on Back to the ecosystem view', () => {
      expect(
        walletMenuReducer(pairing, {
          type: 'SHOW_MULTI_ECOSYSTEM',
          id: 'walletConnect',
        })
      ).toEqual({ ...pairing, view: 'multi-ecosystem' })
    })

    it('keeps the pairing view while it closes on an error', () => {
      expect(
        walletMenuReducer(pairing, {
          type: 'HANDLE_ERROR',
          id: 'walletConnect',
          walletName: 'WalletConnect',
          error: new Error('Proposal expired'),
        })
      ).toEqual({
        ...pairing,
        view: 'wallet-list',
        error: { walletName: 'WalletConnect', message: 'Proposal expired' },
      })
    })

    it('does not show the pairing URI of an earlier attempt on a new one', () => {
      const closed = walletMenuReducer(pairing, { type: 'SHOW_WALLET_LIST' })
      expect(
        walletMenuReducer(closed, {
          type: 'SHOW_CONNECTING',
          id: 'walletConnect',
          pairing: true,
        })
      ).toEqual(connecting)
    })

    it('shows the usual connecting view for another wallet after a pairing view', () => {
      const closed = walletMenuReducer(pairing, { type: 'SHOW_WALLET_LIST' })
      expect(
        walletMenuReducer(closed, { type: 'SHOW_CONNECTING', id: 'metaMask' })
      ).toEqual({ view: 'connecting', selectedWalletId: 'metaMask' })
    })
  })
})
