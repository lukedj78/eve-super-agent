import { SignUpForm } from "@/components/auth/sign-up-form"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "signUp.title")

// A3 of the wireframes.
export default function SignUpPage() {
  return <SignUpForm />
}
