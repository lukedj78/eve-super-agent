// What the sign-in pages hand to the code page. Kept in the tab's sessionStorage, never in the address: an email in a
// URL ends up in history, logs and referrers.
const KEY = "eve.sign-in"

export type PendingSignIn =
  | { flow: "in"; email: string }
  // A new account: the name for the greeting and the workspace that becomes theirs once the code is verified.
  | {
      flow: "up"
      email: string
      name: string
      workspace: { name: string; slug: string }
    }
  // An invitation (A5): the code signs the invited address in (making the account, with this name, if it is new),
  // then the invitation is accepted and its workspace becomes the active one.
  | { flow: "invite"; email: string; name?: string; invitationId: string }
  // A lost passkey (A11): the code signs the person in, then the passkey page asks for a new one.
  | { flow: "recover"; email: string }

export function savePending(pending: PendingSignIn) {
  sessionStorage.setItem(KEY, JSON.stringify(pending))
}

export function readPending(): PendingSignIn | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as PendingSignIn) : null
  } catch {
    return null
  }
}

export function clearPending() {
  sessionStorage.removeItem(KEY)
}
