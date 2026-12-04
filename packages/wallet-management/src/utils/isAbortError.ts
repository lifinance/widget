export const isAbortError = (error: unknown): boolean =>
  (error as { name?: unknown } | null | undefined)?.name === 'AbortError'
