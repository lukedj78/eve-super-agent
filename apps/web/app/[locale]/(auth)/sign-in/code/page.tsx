import { CodeForm } from "@/components/auth/code-form"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "code.title")

// A8 of the wireframes.
export default function CodePage() {
  return <CodeForm />
}
