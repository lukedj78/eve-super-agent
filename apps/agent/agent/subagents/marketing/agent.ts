import { teamMember } from "../../lib/marketing-team"

// The marketing lead (M-9, after T18): it reads the ask, hands each part to the specialist whose job it is, passes saved
// drafts on by their id, and reports back. It writes nothing and sends nothing itself: it has no tools but its team.
export default teamMember(
  "The marketing team's lead. Give it a marketing job (a launch, a campaign, a blog post, a newsletter, social posts, a page for the site, SEO for a page, positioning) with everything it needs: the goal, the audience, dates, links and any draft ids. It splits the job among its specialists (product, content, social, SEO, email), and answers with what each one did: drafts saved with their ids and pages, and anything sent or published after a person's yes. To publish a saved draft to the company's CMS, give its id."
)
