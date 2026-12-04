/**
 * True for the rejection that the cancel of this attempt caused. An abort error
 * that a connector raises by itself is a real failure and must be reported.
 */
export const isCancelledAttempt = (
  signal: AbortSignal,
  error: unknown
): boolean =>
  signal.aborted &&
  (error as { name?: unknown } | null | undefined)?.name === 'AbortError'
