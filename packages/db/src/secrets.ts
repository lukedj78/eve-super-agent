import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto"

// Secrets kept for a workspace (a model provider's key, H3): AES-256-GCM, a fresh nonce for each one, and the
// workspace and the secret's name as associated data, so a stored value can be opened only where it was saved. The
// key is derived from the server's secret with HKDF; the plain value never leaves the server and is never shown again.

export type SealedSecret = { nonce: string; data: string; tag: string }

function keyFrom(serverSecret: string, purpose: string): Buffer {
  if (!serverSecret || serverSecret.length < 32)
    throw new Error(
      "The server secret is missing or shorter than 32 characters"
    )
  return Buffer.from(
    hkdfSync("sha256", serverSecret, "eve-super-agent", `eve:${purpose}`, 32)
  )
}

/** Seals a value for one workspace and one name (`provider:anthropic`). */
export function sealSecret(
  serverSecret: string,
  purpose: string,
  scope: string,
  value: string
): SealedSecret {
  const nonce = randomBytes(12)
  const cipher = createCipheriv(
    "aes-256-gcm",
    keyFrom(serverSecret, purpose),
    nonce
  )
  cipher.setAAD(Buffer.from(scope))
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  return {
    nonce: nonce.toString("base64"),
    data: data.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  }
}

/** Opens a sealed value; throws when it was saved for another workspace or name, or changed since. */
export function openSecret(
  serverSecret: string,
  purpose: string,
  scope: string,
  sealed: SealedSecret
): string {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    keyFrom(serverSecret, purpose),
    Buffer.from(sealed.nonce, "base64")
  )
  decipher.setAAD(Buffer.from(scope))
  decipher.setAuthTag(Buffer.from(sealed.tag, "base64"))
  return Buffer.concat([
    decipher.update(Buffer.from(sealed.data, "base64")),
    decipher.final(),
  ]).toString("utf8")
}
