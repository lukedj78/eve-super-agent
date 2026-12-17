// The boards are a design tool: they answer in development, or in a deployment that sets EVE_BOARDS=1.
export function boardsEnabled() {
  return process.env.NODE_ENV !== "production" || process.env.EVE_BOARDS === "1"
}
