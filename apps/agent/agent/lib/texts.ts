// A text Eve sends on her own, outside a conversation (C-7: a watch's alert), through the deployment's Twilio account:
// the same account and API the texts channel uses (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_API_BASE_URL in
// tests). Nothing goes out without the account's keys. A reply to it is an ordinary text to the person's agent number.

/** Whether this deployment can send texts. */
export function textsReady(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
  )
}

/** Sends one text; false when it did not go (no keys, or Twilio refused it). */
export async function sendText(message: {
  from: string
  to: string
  body: string
}): Promise<boolean> {
  const sid = process.env.TWILIO_ACCOUNT_SID
  const token = process.env.TWILIO_AUTH_TOKEN
  if (!sid || !token) return false
  const base = (
    process.env.TWILIO_API_BASE_URL ?? "https://api.twilio.com"
  ).replace(/\/+$/, "")
  const response = await fetch(
    `${base}/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
    {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        From: message.from,
        To: message.to,
        Body: message.body.slice(0, 1_500),
      }).toString(),
      signal: AbortSignal.timeout(10_000),
    }
  )
  return response.ok
}
