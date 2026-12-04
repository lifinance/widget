import encodeQR from 'qr'
import { describe, expect, it } from 'vitest'
import { getQrCodePath } from './getQrCodePath.js'

const uri =
  'wc:7f6e504bfad60b485450578e05678ed3e8e8c4751d3c6160be17160d63ec90f9@2?relay-protocol=irn&symKey=587d5484ce2a2a6ee3ba1962fdd7e8588e06200c46823bd18fbd67def96ad303'

describe('getQrCodePath', () => {
  it('draws one square for each dark module of the code', () => {
    const modules = encodeQR(uri, 'raw')
    const dark = modules.flat().filter(Boolean).length

    const { path, size } = getQrCodePath(uri)

    expect(size).toBe(modules.length)
    expect(path.match(/M/g)).toHaveLength(dark)
    // The quiet zone is 2 modules, so the finder pattern starts at 2,2.
    expect(path.startsWith('M2 2h1v1h-1z')).toBe(true)
    for (const [, x, y] of path.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
      expect(modules[Number(y)][Number(x)]).toBe(true)
    }
  })

  it('gives the same path for the same value', () => {
    expect(getQrCodePath(uri)).toEqual(getQrCodePath(uri))
  })

  it('gives another path for another value', () => {
    expect(getQrCodePath(uri).path).not.toBe(getQrCodePath(`${uri}0`).path)
  })
})
