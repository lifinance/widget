import encodeQR from 'qr'

/** One SVG path of 1×1 squares, on a grid of `size` modules that includes the quiet zone. */
export const getQrCodePath = (
  value: string
): { path: string; size: number } => {
  const modules = encodeQR(value, 'raw')
  let path = ''
  modules.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) {
        path += `M${x} ${y}h1v1h-1z`
      }
    })
  })
  return { path, size: modules.length }
}
