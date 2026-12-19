import "server-only"

// Reading a link added as a document (N2): the reader with its network checks lives with the knowledge base, so the
// agent's source sync (F6) reads pages the same way.
export { isPublicUrl, readLink } from "@eve-super-agent/db"
