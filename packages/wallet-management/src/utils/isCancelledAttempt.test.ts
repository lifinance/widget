import { describe, expect, it } from 'vitest'
import { isCancelledAttempt } from './isCancelledAttempt.js'

const abortError = () => new DOMException('Cancelled.', 'AbortError')

const aborted = () => {
  const controller = new AbortController()
  controller.abort()
  return controller.signal
}

describe('isCancelledAttempt', () => {
  it('is true for the abort error of an attempt that the user cancelled', () => {
    expect(isCancelledAttempt(aborted(), abortError())).toBe(true)
  })

  it('is false for an abort error that the connector raised by itself', () => {
    expect(isCancelledAttempt(new AbortController().signal, abortError())).toBe(
      false
    )
  })

  it('is false for another error of an attempt that the user cancelled', () => {
    expect(isCancelledAttempt(aborted(), new Error('User rejected.'))).toBe(
      false
    )
  })

  it('is false for a value that is not an error', () => {
    expect(isCancelledAttempt(aborted(), undefined)).toBe(false)
    expect(isCancelledAttempt(aborted(), 'AbortError')).toBe(false)
  })
})
