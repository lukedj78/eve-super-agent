import { teamMember } from "../../../../lib/marketing-team"

// The email marketer (M-9): newsletters and customer emails. It saves each email as a draft first; it sends only with email_send, from the person's own Gmail, after the person's yes to exactly that email.
export default teamMember(
  "Email marketer. Give it a newsletter or customer email to write, the recipients, and any draft id to start from. It writes the email in the brand's voice and saves it as a draft. When the job is to send it and the recipients are given, it sends it from the person's Gmail, which asks the person to approve exactly that email first."
)
