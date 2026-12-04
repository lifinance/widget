import { type JSX, useMemo } from 'react'
import { getQrCodePath } from '../utils/getQrCodePath.js'

interface QrCodeProps {
  value: string
  label: string
}

export const QrCode = ({ value, label }: QrCodeProps): JSX.Element => {
  const { path, size } = useMemo(() => getQrCodePath(value), [value])

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      width="100%"
      height="100%"
      shapeRendering="crispEdges"
    >
      <path d={path} fill="#000" />
    </svg>
  )
}
