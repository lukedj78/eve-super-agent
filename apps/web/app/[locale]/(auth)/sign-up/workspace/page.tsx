import { WorkspaceForm } from "@/components/auth/workspace-form"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "workspace.title")

// Fallback of A3: a signed-in person with no workspace names one.
export default function WorkspacePage() {
  return <WorkspaceForm />
}
