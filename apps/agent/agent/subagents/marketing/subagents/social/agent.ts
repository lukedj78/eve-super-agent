import { teamMember } from "../../../../lib/marketing-team"

// The social writer (M-9): posts and threads for social networks, saved as drafts. It posts nowhere: no social network is connected.
export default teamMember(
  "Social media writer. Give it what to announce or a draft id to adapt, and the networks. It writes posts or threads in the brand's voice, one draft per network, reviews them against the brand and answers with their ids and pages. It posts nothing."
)
