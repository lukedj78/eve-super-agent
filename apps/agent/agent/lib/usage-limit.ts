/** What eve passes for a window of the session's spend (its `TokenUsage`, which the package root does not export). */
type TokenUsage = {
  inputTokens: number
  cacheReadTokens: number
  outputTokens: number
  costUsd?: number | undefined
}

/**
 * When a chat pauses to ask the person whether to go on (B2, "Usage limit reached"). eve checks it before every
 * model call; past it, the turn waits on a budget prompt with Continue and Stop, and Continue opens a new window.
 *
 * The thresholds count only what this window spent since the last Continue: new input (cache reads are history the
 * provider replays, not new work), output, and the cost AI Gateway reports when it reports one. They are the product's
 * defaults, well above an ordinary conversation, so the prompt stops a run that loops rather than a long chat.
 */
export const USAGE_LIMIT = {
  /** New input tokens in one window. */
  inputTokens: 3_000_000,
  /** Generated tokens in one window. */
  outputTokens: 300_000,
  /** US dollars in one window, when the provider reports a cost. */
  costUsd: 5,
} as const

export function usageLimitReached({
  window,
}: {
  total: TokenUsage
  window: TokenUsage
}): boolean {
  return (
    window.inputTokens - window.cacheReadTokens >= USAGE_LIMIT.inputTokens ||
    window.outputTokens >= USAGE_LIMIT.outputTokens ||
    (window.costUsd ?? 0) >= USAGE_LIMIT.costUsd
  )
}
