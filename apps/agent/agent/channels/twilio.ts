import { type TwilioChannelEvents, twilioChannel } from "eve/channels/twilio"

import { call } from "eve/events"

import { approvalOf } from "../lib/channels/contract"
import { phoneProof, textSignIn, textsAuth } from "../lib/channels/people"
import { wordsFor } from "../lib/channels/words"

// Text messages (I4). Each person has their own agent number (G6), from the numbers the deployment's Twilio account
// owns; they text it from the phone they saved in their context (G3) and proved with a code, and Eve answers as them, with the same identity
// as on the web. A text from any other phone, or to a number with texts off, gets nothing back: the number alone does
// not say who wrote. Whatever Eve needs the person to decide (an approval, a question, a sign-in) is never answered in
// the thread: Eve texts a link to the same conversation on the web, where the person is signed in, and confirms in the
// thread once it is decided there. Calls are turned away for now. Nothing here runs until the account's keys are on
// the server (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN).

const appUrl = () => (process.env.BETTER_AUTH_URL ?? "").replace(/\/+$/, "")

/** "14:05" in the person's zone from the profile, else UTC with its name. */
function clock(timezone: unknown, at = new Date()): string {
  const zone = typeof timezone === "string" && timezone ? timezone : undefined
  try {
    const time = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: zone ?? "UTC",
    }).format(at)
    return zone ? time : `${time} UTC`
  } catch {
    return clock(undefined, at)
  }
}

// A request opens on the web, never as a reply in the thread: a payment or a secret is decided where the person is
// signed in. eve's own texts list a request's options to answer by number, from the line handler (`committed`) that
// keeps the queue of open requests; that handler is replaced with one that does nothing, so no option ever goes out by
// text and a reply of "1" is only a message.
const events: TwilioChannelEvents & { committed: () => void } = {
  committed: () => {},
  async "interaction.opened"(event, ctx) {
    const words = wordsFor("en")
    // The approval's own title when the tool gave one ("Refund order #4821"), else what eve asks.
    const { subject, request } = event.data
    const asked =
      "callId" in subject
        ? approvalOf(call(ctx.view, subject.callId)?.input)
        : null
    await ctx.channel.twilio.sendMessage(
      [
        asked?.title || request.title || request.prompt || words.webLink,
        `${appUrl()}/s/${encodeURIComponent(ctx.session.id)}`,
        words.webLinkNote,
      ].join("\n")
    )
  },
  async "interaction.settled"(event, ctx) {
    const { outcome } = event.data
    if (outcome !== "accepted" && outcome !== "declined") return
    const words = wordsFor("en")
    const time = clock(ctx.session.auth.current?.attributes.timezone)
    await ctx.channel.twilio.sendMessage(
      outcome === "accepted"
        ? words.approvedOnWeb(time)
        : words.declinedOnWeb(time)
    )
  },
}

export default twilioChannel({
  // Any number may text; who it is gets decided in onText, against the number's owner and their saved phone.
  allowFrom: "*",
  ...(process.env.TWILIO_API_BASE_URL
    ? { api: { apiBaseUrl: process.env.TWILIO_API_BASE_URL } }
    : {}),
  async onText(ctx, message) {
    // A sign-in for the web (A4) is answered here and starts no turn: the text carries a code, not a request.
    const signIn = await textSignIn(message.to, message.from, message.body)
    if (signIn) {
      const words = wordsFor("en")
      await ctx.twilio.sendMessage(
        signIn.status === "approved"
          ? words.signInApproved(clock(signIn.timezone))
          : signIn.status === "blocked"
            ? words.signInBlocked
            : words.signInUnknown
      )
      return null
    }
    const auth = await textsAuth(message.to, message.from)
    if (auth) return { auth }
    // Not proved yet: the text may be the code from the agent number page (T6 defect). Only the phone being proved
    // hears back; anyone else gets nothing, as before.
    const proof = await phoneProof(message.to, message.from, message.body)
    if (proof)
      await ctx.twilio.sendMessage(
        proof.status === "verified"
          ? wordsFor("en").phoneProved
          : wordsFor("en").phoneCodeWrong
      )
    return null
  },
  onVoice: () => null,
  events,
})
