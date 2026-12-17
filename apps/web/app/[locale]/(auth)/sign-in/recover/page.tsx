import { RecoverForm } from "@/components/auth/recover-form"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "recover.title")

// A11 of the wireframes.
export default function RecoverPage() {
  return <RecoverForm />
}
