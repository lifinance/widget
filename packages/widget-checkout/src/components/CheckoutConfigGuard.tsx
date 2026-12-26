import { useCheckoutConfig } from '@lifi/widget-provider/checkout'
import { Box, Typography } from '@mui/material'
import type { JSX, ReactNode } from 'react'
import { useEffect } from 'react'
import { useCheckoutConfigError } from '../hooks/useCheckoutConfigError.js'

/**
 * Blocks the checkout when required config (apiKey/toAddress/toChain/toToken) is missing,
 * surfacing it via console + `onError` instead of degrading silently.
 */
export function CheckoutConfigGuard({
  children,
}: {
  children: ReactNode
}): JSX.Element {
  const missing = useCheckoutConfigError()
  const { onError } = useCheckoutConfig()
  const hasError = missing.length > 0

  useEffect(() => {
    if (hasError) {
      const message = `[LifiWidgetCheckout] Missing required config: ${missing.join(', ')}. The API key (apiKey), recipient (toAddress) and destination asset (toChain, toToken) must be set for the checkout to run.`
      console.error(message)
      onError?.({ code: 'INVALID_CONFIG', message })
    }
  }, [hasError, missing, onError])

  if (hasError) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="h6" gutterBottom>
          Checkout misconfigured
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Missing required config: {missing.join(', ')}. Set the API key (
          <code>config.apiKey</code>), recipient (<code>config.toAddress</code>)
          and destination asset (<code>config.toChain</code>,{' '}
          <code>config.toToken</code>) to enable checkout.
        </Typography>
      </Box>
    )
  }

  return <>{children}</>
}
