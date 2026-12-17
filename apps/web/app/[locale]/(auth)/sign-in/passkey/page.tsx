import { PasskeyOffer } from "@/components/auth/passkey-offer"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "passkey.title")

// A9 of the wireframes.
export default function PasskeyPage() {
  return <PasskeyOffer />
}
