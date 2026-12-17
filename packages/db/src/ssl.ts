/**
 * Neon's connection strings, and those the Neon integration sets on Vercel, say `sslmode=require`. pg 8 already treats
 * it as `verify-full` (encrypted, server certificate checked) and warns that pg 9 will weaken it to libpq's `require`
 * (encrypted, certificate not checked). Asking for `verify-full` keeps today's behaviour without the warning, and keeps
 * it across that upgrade. Other modes, and URLs with no sslmode (a local database), are left as they are.
 */
export function verifiedSsl(url: string): string {
  return url.replace(/([?&]sslmode=)require(?=&|#|$)/, "$1verify-full")
}
