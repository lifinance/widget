// @vitest-environment happy-dom

import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CheckoutConfigGuard } from './CheckoutConfigGuard.js'

const { state } = vi.hoisted(() => ({
  state: { config: {} as Record<string, unknown>, onError: vi.fn() },
}))

vi.mock('@lifi/widget/shared', () => ({
  useWidgetConfig: () => state.config,
}))
vi.mock('@lifi/widget-provider/checkout', () => ({
  useCheckoutConfig: () => ({ onError: state.onError }),
}))
vi.mock('../hooks/useCheckoutToAddress.js', () => ({
  useCheckoutToAddress: () => '0x1',
}))
vi.mock('../hooks/useResolvedCheckoutRecipient.js', () => ({
  useResolvedCheckoutRecipient: () => ({ isUserSettable: false }),
}))

const renderWith = (config: Record<string, unknown>) => {
  state.config = { toChain: 8453, toToken: '0x2', ...config }
  return render(<CheckoutConfigGuard>checkout</CheckoutConfigGuard>)
}

describe('CheckoutConfigGuard API key', () => {
  beforeEach(() => {
    state.onError.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it.each([{}, { apiKey: '   ' }])(
    'blocks the checkout and reports a missing or blank key: %j',
    (config) => {
      const { container } = renderWith(config)

      expect(container.textContent).toContain('Checkout misconfigured')
      expect(state.onError).toHaveBeenCalledWith({
        code: 'INVALID_CONFIG',
        message: expect.stringContaining('Missing required config: apiKey.'),
      })
    }
  )

  it('renders the checkout with a key', () => {
    const { container } = renderWith({ apiKey: 'key' })

    expect(container.textContent).toBe('checkout')
    expect(state.onError).not.toHaveBeenCalled()
  })
})
