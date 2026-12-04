import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded'
import { Box, Button, Skeleton, Typography } from '@mui/material'
import { type JSX, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getQrCodePath } from '../utils/getQrCodePath.js'

interface WalletConnectPairingProps {
  /** Not set while the connector prepares the pairing: the view shows a placeholder. */
  uri?: string
}

export const WalletConnectPairing = ({
  uri,
}: WalletConnectPairingProps): JSX.Element => {
  const { t } = useTranslation()
  const qrCode = useMemo(() => (uri ? getQrCodePath(uri) : undefined), [uri])
  const [copied, setCopied] = useState(false)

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
    }
  }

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
        {qrCode ? (
          <svg
            role="img"
            aria-label={t('title.scanQrCode')}
            viewBox={`0 0 ${qrCode.size} ${qrCode.size}`}
            width="100%"
            height="100%"
            shapeRendering="crispEdges"
          >
            <path d={qrCode.path} fill="#000" />
          </svg>
        ) : (
          <Skeleton
            variant="rectangular"
            width="100%"
            height="100%"
            // The box is white in every theme, so the theme color can be too light.
            sx={{ bgcolor: 'rgba(0, 0, 0, 0.11)' }}
          />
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
    </Box>
  )
}
