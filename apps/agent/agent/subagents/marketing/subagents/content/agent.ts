import { teamMember } from "../../../../lib/marketing-team"

// The content writer (M-9): blog posts, site pages and announcements, saved as drafts reviewed against the brand. It publishes a saved draft to the company's CMS (E9, cms_publish) only when the job asks it to, and only after the person's yes on the publication card; without a CMS on the server it has no such tool.
export default teamMember(
  "Content writer. Give it a blog post, a page for the site or an announcement to write or revise, with the goal, the audience, the facts and any draft id or positioning to start from. It writes in the brand's voice, reviews the piece against the brand, saves it as a draft and answers with its id and page. Give it a saved draft's id and ask it to publish, and it publishes that draft to the company's CMS, which asks the person to approve first."
)
