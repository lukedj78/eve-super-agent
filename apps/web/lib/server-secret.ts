import "server-only"

/**
 * The server's secret that seals what a workspace keeps for its services (a model provider's key, an integration's
 * tokens): its own if set, else Better Auth's. Null when neither is set or it is shorter than 32 characters.
 */
export function serverSecret(): string | null {
  const secret = process.env.EVE_SECRETS_KEY || process.env.BETTER_AUTH_SECRET
  return secret && secret.length >= 32 ? secret : null
}
