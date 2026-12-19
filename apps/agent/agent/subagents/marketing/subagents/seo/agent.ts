import { teamMember } from "../../../../lib/marketing-team"

// The SEO reviewer (M-9): reads a draft by its id and saves a revised version with the search review. It reads no outside site and changes nothing else.
export default teamMember(
  "SEO reviewer. Give it the id of a saved draft and the search terms that matter. It reviews the title, headings and text for those terms without breaking the brand's voice, saves the improved version of the same draft and answers with what it changed."
)
