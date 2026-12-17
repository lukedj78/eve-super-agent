import { SignInForm } from "@/components/auth/sign-in-form"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "signIn.title")

// A1 of the wireframes.
export default function SignInPage() {
  return <SignInForm />
}
