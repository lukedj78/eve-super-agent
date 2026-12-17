import { notFound } from "next/navigation"

// An address the app does not have: the locale's not-found page answers, with the theme and the language.
export default function UnknownPage() {
  notFound()
}
