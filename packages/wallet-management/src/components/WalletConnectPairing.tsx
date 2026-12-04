import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded'
import { Box, Button, Skeleton, Typography } from '@mui/material'
import { type JSX, lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

// The QR encoder loads with this view, not with the wallet menu.
const QrCode = lazy(() =>
  import('./QrCode.js').then((module) => ({ default: module.QrCode }))
)

interface WalletConnectPairingProps {
  /** Not set while the connector prepares the pairing: the view shows a placeholder. */
  uri?: string
}

export const WalletConnectPairing = ({
  uri,
}: WalletConnectPairingProps): JSX.Element => {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)

  useEffect(() => {
    if (!copied) {
      return
    }
    const timeout = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timeout)
  }, [copied])

  const handleCopy = async () => {
    if (!uri) {
      return
    }
    try {
      await navigator.clipboard.writeText(uri)
      setCopied(true)
    } catch (error) {
      console.error('Failed to copy the WalletConnect link:', error)
      // For example an iframe without clipboard access: show the link to select.
      setCopyFailed(true)
    }
  }

  const placeholder = (
    <Skeleton
      variant="rectangular"
      width="100%"
      height="100%"
      // The box is white in every theme, so the theme color can be too light.
      sx={{ bgcolor: 'rgba(0, 0, 0, 0.11)' }}
    />
  )

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        px: 1,
      }}
    >
      <Box
        sx={{
          width: '100%',
          // On a short screen, the copy button below must stay in view.
          maxWidth: 'min(280px, 36vh)',
          aspectRatio: '1',
          borderRadius: '12px',
          overflow: 'hidden',
          // A scanner needs dark modules on a light ground in every theme.
          backgroundColor: '#fff',
        }}
      >
        {uri ? (
          <Suspense fallback={placeholder}>
            <QrCode value={uri} label={t('title.scanQrCode')} />
          </Suspense>
        ) : (
          placeholder
        )}
      </Box>
      <Typography
        variant="body2"
        sx={{
          pt: 2,
          fontSize: '16px',
          lineHeight: '24px',
          fontWeight: 500,
          textAlign: 'center',
        }}
      >
        {t('message.scanQrCode')}
      </Typography>
      <Button
        variant="text"
        startIcon={<ContentCopyRounded />}
        onClick={handleCopy}
        disabled={!uri}
        sx={{ mt: 2 }}
      >
        {copied ? t('button.linkCopied') : t('button.copyLink')}
      </Button>
      {copyFailed && uri ? (
        <Box
          component="input"
          readOnly
          value={uri}
          aria-label={t('button.copyLink')}
          onFocus={(event: React.FocusEvent<HTMLInputElement>) =>
            event.currentTarget.select()
          }
          sx={{
            mt: 2,
            width: '100%',
            padding: 1,
            font: 'inherit',
            fontSize: '12px',
            color: 'text.primary',
            backgroundColor: 'transparent',
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
          }}
        />
      ) : null}
    </Box>
  )
}
